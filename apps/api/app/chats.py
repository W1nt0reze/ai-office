"""Read the local Codex index and tail public activity. No writes to Codex home."""
from collections import deque
from datetime import datetime
import asyncio
import json
import os
from pathlib import Path
import re
import sqlite3
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()
HOME = Path(os.environ.get('CODEX_HOME', Path.home()/'.codex')).resolve()


def short(value, limit=180):
    text = ' '.join(str(value or '').split())
    text = re.sub(r'(?i)(bearer\s+|(?:password|token|api[_-]?key)\s*[=:]\s*)\S+',r'\1•••',text)
    return re.sub(r'\bsk-[\w-]{15,}', '•••', text)[:limit]


def message(item):
    return ' '.join(x.get('text','') for x in item.get('content',[]) if isinstance(x,dict) and x.get('type') in ('text','input_text','output_text'))


class Tail:
    def __init__(self):
        self.offset = 0
        self.signature = None
        self.events = deque(maxlen=50)
        self.transfers = deque(maxlen=32)
        self.action = ''
        self.started = 0
        self.skip_history = 0
        self.agent_path = ''
        self.status = 'unknown'
        self.at = 0
        self.question = ''
        self.answer = ''
        self.activity = 'research'

    def read(self, path):
        stat = path.stat()
        signature = (stat.st_ino,stat.st_size,stat.st_mtime_ns)
        if self.signature == signature:
            return
        if self.signature and (self.signature[0]!=stat.st_ino or stat.st_size<=self.offset):
            self.__init__()
        with path.open('rb') as stream:
            if not self.offset:
                # Forked rollouts replay parent rows with rewritten timestamps.
                # The ordinal counts records after session_meta.
                line=stream.readline()
                if line.endswith(b'\n'):
                    try:
                        first=json.loads(line)
                        if first.get('type')=='session_meta':
                            meta=first['payload']
                            self.agent_path=short(meta.get('agent_path'),80)
                            self.skip_history=int(meta.get('subagent_history_start_ordinal') or 0)
                            self.offset=stream.tell()
                    except (ValueError,TypeError,KeyError,AttributeError):
                        pass
                while self.skip_history>0:
                    line=stream.readline()
                    if not line.endswith(b'\n'):
                        break
                    self.offset=stream.tell()
                    self.skip_history-=1
            if not self.signature and not self.skip_history and stat.st_size-self.offset>2_000_000:
                stream.seek(stat.st_size-2_000_000)
                stream.readline()
                self.offset=stream.tell()
            stream.seek(self.offset)
            for line in iter(stream.readline,b''):
                if not line.endswith(b'\n'):
                    break
                self.offset=stream.tell()
                if self.skip_history>0:
                    self.skip_history-=1
                    continue
                if len(line)>4_000_000:
                    continue
                try:
                    self.push(json.loads(line))
                except (ValueError,TypeError,KeyError,AttributeError,IndexError):
                    continue
        self.signature=signature

    def push(self, obj):
        if obj.get('type')!='event_msg':
            return
        event=obj['payload']
        kind=event.get('type')
        ts=datetime.fromisoformat(obj['timestamp']).timestamp()
        label=''
        if kind=='task_started':
            self.started=ts
            self.action=''
            self.status='running'
            self.activity='research'
            self.question=self.answer=''
            label='Получено задание'
        elif kind=='task_complete':
            self.status='done'
            self.answer=short(event.get('last_agent_message') or self.answer,4000)
            label='Ответ готов'
        elif kind in ('turn_aborted','task_failed','task_aborted'):
            self.status='error' if kind=='task_failed' else 'stopped'
            label='Ошибка выполнения' if self.status=='error' else 'Выполнение остановлено'
        elif kind in ('request_user_input','exec_approval_request','apply_patch_approval_request'):
            self.status='waiting'
            label='Нужен ответ в Codex'
        elif kind=='item_completed':
            item=event['item']
            name=item.get('type')
            if name=='UserMessage':
                text=message(item).split('## My request:')[-1].strip()
                if text and not text.startswith(('<environment_context','<permissions','<app-context')):
                    self.question=short(text,600)
                    label='Сообщение пользователя'
            elif name=='AgentMessage':
                if item.get('phase')=='final_answer':
                    self.answer=short(message(item),4000)
                    label='Подготовлен ответ'
                else:
                    label=short(message(item),260)
            elif name=='CommandExecution':
                cmd=item.get('command',[])
                command=' '.join(cmd) if isinstance(cmd,list) else str(cmd)
                test=bool(re.search(r'\b(pytest|vitest|unittest|npm(?:\.cmd)? (?:run )?(?:test|check))\b',command))
                self.activity='validate' if test else 'research'
                code=item.get('exit_code')
                label=('Проверка' if test else 'Команда')+(' · код '+str(code) if code is not None else ' · '+short(item.get('status')))
            elif name=='FileChange':
                self.activity='build'
                changes=item.get('changes',{})
                files=[Path(k if isinstance(k,str) else k['path']).name for k in changes]
                label='Файлы · '+short(', '.join(files))+' · '+short(item.get('status'))
            elif name in ('CollabAgentToolCall','collabAgentToolCall','SubAgentActivity','subAgentActivity'):
                def field(key):
                    return item.get(key) or item.get(re.sub(r'_([a-z])',lambda m:m[1].upper(),key))
                tool=str(item.get('tool') or item.get('kind')).lower().replace('_','')
                label='Работа с агентами'
                self.activity='research'
                if name.lower()=='subagentactivity':
                    target=field('agent_thread_id')
                    if target and tool in ('started','completed','interacted'):
                        label={'started':'Назначена задача','completed':'Агент завершил работу','interacted':'Связь с агентом'}[tool]
                        transfer={'started':'spawnagent','interacted':'sendmessage','completed':'completed'}[tool]
                        self.transfers.append(dict(at=ts,sender=None,target=target,kind=transfer,label=label))
                elif str(item.get('status')).lower()=='completed':
                    sender=field('sender_thread_id')
                    states=field('agents_states') or {}
                    for target in field('receiver_thread_ids') or []:
                        if tool in ('spawnagent','followuptask','sendinput','sendmessage'):
                            label={'spawnagent':'Назначена задача','followuptask':'Дополнительная задача',
                                   'sendinput':'Переданы данные','sendmessage':'Сообщение'}[tool]
                            self.transfers.append(dict(at=ts,sender=sender,target=target,kind=tool,label=label))
                        elif tool in ('wait','waitagent') and str(states.get(target,{}).get('status')).lower()=='completed':
                            label='Получен результат'
                            self.transfers.append(dict(at=ts,sender=target,target=sender,kind='result',label=label))
            elif name in ('WebSearch','McpToolCall'):
                self.activity='research'
                label={'WebSearch':'Поиск источников','McpToolCall':'Вызов инструмента','CollabAgentToolCall':'Работа с агентами'}[name]
            if label and self.status=='waiting':
                self.status='running'
            if label and name not in ('UserMessage','AgentMessage'):
                self.action=label
            if label and self.status=='unknown':
                self.status='running'
        elif kind=='agent_message':
            label=short(event.get('message'))
        # No tool output, prompts from the runtime, or internal reasoning.
        if label:
            self.events.append(dict(at=ts,label=label))
        if label or kind=='token_count':
            self.at=ts

    def summary(self):
        stale=self.status=='running' and time.time()-self.at>120
        return dict(status='stale' if stale else self.status,activity=self.activity,at=self.at,
                    action=self.action,started=self.started,path=self.agent_path)


class Observer:
    def __init__(self,home=HOME):
        self.home=home.resolve()
        self.cache={}

    def snapshot(self,selected=''):
        db=self.home/'state_5.sqlite'
        conn=sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=.5)
        conn.row_factory=sqlite3.Row
        try:
            rows=conn.execute("""SELECT t.id,t.name,substr(t.title,1,160) title,t.cwd,t.rollout_path,
                t.updated_at,t.recency_at,t.agent_nickname,t.agent_role,e.parent_thread_id,t.source
                FROM threads t LEFT JOIN thread_spawn_edges e ON t.id=e.child_thread_id
                WHERE t.archived=0 ORDER BY t.recency_at DESC""").fetchall()
        finally:
            conn.close()
        chats={}
        children=[]
        for row in rows:
            src=row['source'] or ''
            if '"guardian"' in src:
                continue
            parent=row['parent_thread_id']
            if src.startswith('{') and not parent:
                spawn=json.loads(src).get('subagent',{}).get('thread_spawn',{})
                parent=spawn.get('parent_thread_id')
                if not parent and '"subagent"' in src:
                    continue
            key=row['id']
            info=dict(id=key,title=short(row['agent_nickname'] or row['name'] or row['title'] or 'Без названия',100),
                      role=short(row['agent_role'],40),
                      project=short(Path(row['cwd'] or '').name),updated=row['recency_at'] or row['updated_at'],
                      status='index',activity='research',at=0,agents=[])
            try:
                path=Path(row['rollout_path'].removeprefix('\\\\?\\')).resolve()
                if path.suffix=='.jsonl' and path.is_relative_to(self.home/'sessions'):
                    tail=self.cache.setdefault(key,Tail())
                    tail.read(path)
                    info.update(tail.summary())
                    info['updated']=max(info['updated'],tail.at)
            except OSError:
                self.cache.pop(key,None)
            chats[key]=info
            if parent:
                children.append((parent,key))
        for parent,key in children:
            if parent in chats and key!=parent:
                chats[parent]['agents'].append(key)
                chats[key]['parent']=parent
        transfers={}
        for key,tail in self.cache.items():
            if key not in chats:
                continue
            for move in tail.transfers:
                sender=move['sender'] or key
                target=move['target'] or key
                if sender==target or sender not in chats or target not in chats:
                    continue
                finished=sender if move['kind']=='result' else target
                if move['kind'] in ('completed','result') and chats[finished]['status']=='index':
                    chats[finished].update(status='done',at=move['at'],action='Журнал агента недоступен')
                if move['kind'] in ('started','spawnagent') and not chats[target].get('parent') and not chats[sender].get('parent')==target:
                    chats[sender]['agents'].append(target)
                    chats[target]['parent']=sender
                transfers[(sender,target,move['at'],move['kind'])]={**move,'sender':sender,'target':target}
        order={'waiting':0,'running':1,'error':2}
        items=sorted(chats.values(),key=lambda x:(order.get(x['status'],3),-x['updated']))
        if selected not in chats:
            selected=next((x['id'] for x in items if x['status'] in ('running','waiting')),items[0]['id'] if items else '')
        detail=self.cache.get(selected) if selected in chats else None
        return dict(items=items,selected=selected,events=list(detail.events) if detail else [],
                    transfers=sorted(transfers.values(),key=lambda m:m['at'],reverse=True)[:100],
                    question=detail.question if detail else '',answer=detail.answer if detail else '')


@router.websocket('/api/v1/codex/watch')
async def watch(ws:WebSocket):
    if ws.headers.get('origin') not in ('http://127.0.0.1:5173','http://localhost:5173') or ws.headers.get('host') not in ('127.0.0.1:8000','localhost:8000'):
        await ws.close(code=1008)
        return
    await ws.accept()
    reader=Observer()
    selected=''
    prior=None
    try:
        while True:
            try:
                frame=await asyncio.to_thread(reader.snapshot,selected)
            except (OSError,sqlite3.Error,ValueError):
                frame={'error':'Не удалось прочитать локальный индекс Codex'}
            await ws.send_json(frame if prior!=frame else {'pulse':True})
            prior=frame
            try:
                selected=(await asyncio.wait_for(ws.receive_text(),1.5))[:64]
            except asyncio.TimeoutError:
                pass
    except WebSocketDisconnect:
        pass
