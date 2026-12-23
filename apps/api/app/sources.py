from pathlib import Path
import json
import os
import sqlite3
import time
import urllib.request
from datetime import datetime
from .chats import Observer, short


def frame(items, selected, details):
    items.sort(key=lambda i:(i['status']!='running',-i['updated']))
    if selected not in details:
        selected=items[0]['id'] if items else ''
    return dict(items=items, selected=selected, transfers=[], **details.get(selected,dict(question='',answer='',events=[])))


class Claude:
    def __init__(self, base=None):
        self.base=base or Path(os.environ.get('CLAUDE_CONFIG_DIR',Path.home()/'.claude'))/'projects'
        self.cache={}

    def parse(self,path):
        stat=path.stat()
        if path in self.cache and self.cache[path][0]==stat.st_mtime_ns:
            return self.cache[path][1]
        question=answer=''
        status='unknown'
        area='research'
        events=[]
        ts=stat.st_mtime
        project=path.parent.name
        with path.open('rb') as f:
            if stat.st_size>2_000_000:
                f.seek(-2_000_000,2)
                f.readline()
            for line in f:
                try:
                    row=json.loads(line)
                    role=row.get('type')
                    if role not in ('user','assistant') or row.get('isMeta'):
                        continue
                    content=row['message']['content']
                    if isinstance(content,str):
                        content=[dict(type='text',text=content)]
                    ts=datetime.fromisoformat(row['timestamp']).timestamp()
                    project=Path(row.get('cwd') or project).name
                    for part in content:
                        kind=part.get('type')
                        if kind=='text' and role=='user':
                            question=short(part['text'],600)
                            answer=''
                            status='running'
                            label='Новое задание'
                        elif kind=='text' and role=='assistant':
                            answer=short(part['text'],4000)
                            status='done' if row['message'].get('stop_reason') in ('end_turn','stop_sequence') else 'unknown'
                            label='Ответ Claude'
                        elif kind=='tool_use':
                            tool=short(part['name'],60)
                            area='build' if tool in ('Edit','Write','MultiEdit') else 'research'
                            label='Инструмент · '+tool
                            status='running'
                        elif kind=='tool_result':
                            status='error' if part.get('is_error') else 'running'
                            label='Ошибка инструмента' if status=='error' else 'Получен результат инструмента'
                        else:
                            continue
                        events.append(dict(at=ts,label=label))
                except (KeyError,AttributeError,ValueError,TypeError):
                    continue
        data=dict(id=path.stem,title=question[:64] or 'Claude Code',project=short(project),activity=area,
                  status=status,at=ts,updated=ts,agents=[],action=events[-1]['label'] if events else '')
        detail=dict(question=question,answer=answer,events=events[-50:])
        self.cache[path]=(stat.st_mtime_ns,(data,detail))
        return data,detail

    def snapshot(self,selected):
        items=[]
        details={}
        for path in self.base.glob('*/*.jsonl'):
            if not path.resolve().is_relative_to(self.base.resolve()):
                continue
            try:
                entry,detail=self.parse(path)
            except OSError:
                continue
            if not detail['events']:
                continue
            info=entry.copy()
            if info['status']=='running' and time.time()-info['at']>120:
                info['status']='stale'
            items.append(info)
            details[info['id']]=detail
        return frame(items,selected,details)


class Ollama:
    def __init__(self,port=11434):
        self.port=port
        self.changed={}
        self.client=urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def models(self,key):
        with self.client.open(f'http://127.0.0.1:{self.port}/api/'+key,timeout=2) as response:
            return {m['name'] for m in json.load(response)['models']}

    def snapshot(self,selected):
        loaded=self.models('ps')
        entries=self.models('tags') | loaded
        items=[]
        details={}
        for name in sorted(entries):
            status='loaded' if name in loaded else 'installed'
            if self.changed.get(name,[None])[0]!=status:
                self.changed[name]=(status,time.time())
            ts=self.changed[name][1]
            message='Модель загружена в память' if status=='loaded' else 'Модель установлена'
            items.append(dict(id=name,title=name,project='Ollama',status=status,activity='research',at=ts,updated=ts,agents=[],action=message))
            details[name]=dict(question='',answer='',events=[dict(at=ts,label=message)])
        return frame(items,selected,details)

