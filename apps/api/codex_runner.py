"""Local Codex CLI bridge. Only the desktop launcher starts processes."""
import argparse
import asyncio
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT / 'work' / 'live'


def clean(text):
    text = re.sub(r'(?i)(bearer\s+|(?:password|token|api[_-]?key)\s*[=:]\s*)\S+', r'\1•••', text)
    return re.sub(r'\bsk-[\w-]{15,}', '•••', text)


def activity(event):
    item = event.get('item', {})
    kind = item.get('type')
    done = event.get('type') == 'item.completed'
    if event.get('type') not in ('item.started','item.completed'):
        return
    if kind == 'command_execution':
        cmd = item.get('command','').split(' -Command ',1)[-1].strip("'")
        code = item.get('exit_code')
        verb = f'Код {code}' if done else 'Команда'
        area = 'validate' if re.search(r'\b(test|pytest|vitest|check|unittest)\b',cmd) else 'research'
        return area, f'{verb} · {clean(cmd)[:300]}'
    if kind == 'file_change' and done:
        return 'build', 'Файлы · '+', '.join(c['path'] for c in item.get('changes',[]))
    if kind == 'agent_message' and done and item.get('phase') == 'commentary':
        return 'research', clean(item['text'])[:500]
    if kind in ('web_search','mcp_tool_call','tool_call') and not done:
        tool = item.get('tool',kind)
        if tool != 'exec':
            return 'build' if 'patch' in tool else 'research', 'Инструмент · '+tool


class Run:
    def __init__(self, jobs, store=STORE):
        self.store = store
        (store/'runs').mkdir(exist_ok=True,parents=True)
        self.data = dict(run=uuid4().hex,model='Codex CLI',source='',events=[],
                         sources={str(i):clean(j['prompt']) for i,j in enumerate(jobs)})

    def emit(self, kind, **fields):
        events = self.data['events']
        events.append(dict(schemaVersion=1,projectId='local',seq=len(events)+1,
                           id=uuid4().hex,at=time.time(),type=kind,**fields))
        tmp = self.store/(self.data['run']+'.tmp')
        encoded = json.dumps(self.data,ensure_ascii=False)
        for dest in [self.store/'runs'/(self.data['run']+'.json'),self.store/'latest.json']:
            tmp.write_text(encoded,encoding='utf8')
            tmp.replace(dest)

    async def execute(self, i, job, stop=None):
        task = str(i)
        agent = 'codex-'+task
        mode = 'workspace-write' if job.get('write') else 'read-only'
        self.emit('task.created',taskId=task,title=clean(job['prompt'].splitlines()[0][:64]),assignee=agent)
        def mark(status,area='research'):
            self.emit('agent.activity',agentId=agent,taskId=task,name='Codex '+str(i+1),activity=area,status=status)
        def log(message):
            self.emit('agent.log',agentId=agent,taskId=task,message=message)
        mark('running')
        log(f"{job['path']} · {mode}")
        process = None
        success = False
        answer = ''
        error = ''
        try:
            process = await asyncio.create_subprocess_exec(
                shutil.which('codex') or 'codex','exec','--json','--ephemeral','--no-subagents',
                '--sandbox',mode,'--skip-git-repo-check','-C',str(job['path']),'-',
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,limit=16*1024*1024,
                creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            process.stdin.write(job['prompt'].encode('utf8'))
            await process.stdin.drain()
            process.stdin.close()
            pulse = time.monotonic()
            while True:
                if stop and stop.is_set():
                    raise RuntimeError('Остановлено пользователем')
                try:
                    line = await asyncio.wait_for(process.stdout.readline(),0.5)
                except asyncio.TimeoutError:
                    if time.monotonic()-pulse>=8:
                        self.emit('heartbeat',agentId=agent)
                        pulse=time.monotonic()
                    continue
                if not line:
                    break
                event = json.loads(line)
                item = event.get('item',{})
                detail = activity(event)
                if detail:
                    mark('running',detail[0])
                    log(detail[1])
                if event['type']=='item.completed' and item.get('type')=='agent_message' and item.get('phase') in ('final_answer',None):
                    answer=clean(item['text'])
                if event['type']=='turn.completed':
                    success=True
                if event['type'] in ('turn.failed','error'):
                    error=clean(event.get('error',{}).get('message') or event.get('message',''))[:400]
            if await process.wait()!=0 or not success or not answer:
                raise RuntimeError(error or 'Codex не вернул ответ. Проверьте codex login status и доступ к папке.')
            self.emit('artifact.created',taskId=task,artifactId=task,revision=1,name='codex-'+str(i+1)+'.md',content=answer)
            mark('completed')
            self.emit('task.status',taskId=task,status='completed')
            return True
        except (OSError,ValueError,RuntimeError,KeyError) as exc:
            self.emit('tool.failed',taskId=task,agentId=agent,message=clean(str(exc))[:500])
            mark('failed')
            self.emit('task.status',taskId=task,status='failed')
            return False
        finally:
            if process and process.returncode is None:
                if sys.platform=='win32':
                    subprocess.run(['taskkill','/T','/F','/PID',str(process.pid)],creationflags=subprocess.CREATE_NO_WINDOW,capture_output=True)
                else:
                    process.terminate()
                await process.wait()


async def run(jobs,stop=None):
    if not 1<=len(jobs)<=4:
        raise ValueError('Выберите от одной до четырёх задач')
    for i,job in enumerate(jobs):
        path=Path(job['path']).resolve()
        if not path.is_dir() or not job['prompt'].strip():
            raise ValueError('Укажите задачу и существующую папку')
        for other in jobs[:i]:
            p=Path(other['path']).resolve()
            if (job.get('write') or other.get('write')) and (p.is_relative_to(path) or path.is_relative_to(p)):
                raise ValueError('Для параллельной работы с записью выберите отдельные папки')
    session=Run(jobs)
    return all(await asyncio.gather(*(session.execute(i,j,stop) for i,j in enumerate(jobs))))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('prompt')
    parser.add_argument('--folder',type=Path,required=True)
    parser.add_argument('--write',action='store_true')
    args=parser.parse_args()
    sys.exit(0 if asyncio.run(run([dict(path=args.folder.resolve(),prompt=args.prompt,write=args.write)])) else 1)
