"""Local Ollama runner. Launch from the CLI, independently of the observer."""
import asyncio
import json
import time
from pathlib import Path
from uuid import uuid4

import httpx

MODEL = 'qwen3.5:4b'
from checks import check
import sys

JOBS = [
    dict(title='Ограничение диапазона', prompt='clamp(x, low, high) возвращает x в границах от low до high. Используй min и max.', function='clamp', args=['x','low','high'], cases=[([-2,0,9],0),([12,0,9],9),([5,0,9],5),([0,0,9],0),([4,4,4],4)]),
    dict(title='Пагинация', prompt='pages(total, size) возвращает число страниц для total элементов при размере страницы size. total >= 0, size > 0. Округляй вверх с помощью //.', function='pages', args=['total','size'], cases=[([0,10],0),([1,10],1),([10,10],1),([11,10],2),([98,7],14)]),
]
ROOT = Path(__file__).resolve().parents[2] / 'work' / 'live'
RUN = uuid4().hex
events = []


def emit(kind, **fields):
    events.append(dict(schemaVersion=1, projectId='local', seq=len(events)+1,
                       id=uuid4().hex, at=time.time(), type=kind, **fields))
    data = dict(run=RUN, model=MODEL, source='', sources={str(i):job['prompt'] for i,job in enumerate(JOBS)}, events=events)
    tmp = ROOT / (RUN + '.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False), encoding='utf8')
    tmp.replace(ROOT / 'runs' / (RUN + '.json'))
    tmp.write_text(json.dumps(data, ensure_ascii=False), encoding='utf8')
    tmp.replace(ROOT / 'latest.json')
    print(kind, flush=True)


async def generate(agent, prompt, schema):
    async with httpx.AsyncClient(timeout=180, trust_env=False) as client:
        request = asyncio.create_task(client.post('http://127.0.0.1:11434/api/generate', json={
            'model': MODEL, 'prompt': prompt, 'stream': False, 'think': False,
            'format': schema, 'options': {'temperature': 0, 'num_predict': 400, 'num_ctx': 2048},
        }))
        while not request.done():
            await asyncio.wait([request], timeout=8)
            if not request.done():
                emit('heartbeat', agentId=agent)
        response = await request
        response.raise_for_status()
        return json.loads(response.json()['response'])


def schema(**fields):
    return {'type':'object', 'properties':{k:{'type':v} for k,v in fields.items()},
            'required':list(fields), 'additionalProperties':False}


async def process(index, job):
    task, title, source = str(index), job['title'], job['prompt']
    author, editor = [('Ника','Ева'),('Марк','Лея'),('Ян','Саша'),('Ира','Лев')][index]
    code = 'function' in job
    writer_id, reviewer_id = task+'-writer', task+'-reviewer'
    def activity(agent, status):
        writer = agent == writer_id
        emit('agent.activity', taskId=task, agentId=agent, name=author if writer else editor,
             activity='build' if writer else 'validate', status=status)

    emit('task.created', taskId=task, title=title, assignee=writer_id)
    activity(writer_id, 'running')
    activity(reviewer_id, 'blocked')
    agent = writer_id
    try:
        if code:
            signature = job['function']+'('+', '.join(job['args'])+')'
            prompt = (source+'\nЗаверши функцию Python: def '+signature+': return ...\n'
                      'В поле expression запиши только выражение вместо многоточия с указанными переменными. '
                      'Без def и return. Разрешены +, -, *, //, %, min, max, abs. Без условий.')
            draft = await generate(agent, prompt, schema(expression='string'))
            card = 'def '+signature+':\n    return '+draft['expression'].strip().removeprefix('return ')
        else:
            draft = await generate(agent, 'Выполни задание на русском языке. '+source, schema(result='string'))
            card = draft['result'].strip()
        if not card:
            raise ValueError('empty result')
        filename = job['function']+'.py' if code else 'result.txt'
        emit('artifact.created', taskId=task, artifactId=task, revision=1, name=filename, content=card)
        activity(agent, 'completed')
        agent = reviewer_id
        emit('handoff', taskId=task, **{'from':writer_id}, to=agent, label='Результат на проверку')
        activity(agent, 'running')
        review = await generate(agent, 'Проверь результат по заданию. passed=true если всё верно. Объясни кратко по-русски в reason. '
                                f'Задание: {source}\nРезультат: {card}', schema(passed='boolean', reason='string'))
        if type(review['passed']) is not bool or not review['reason'].strip():
            raise ValueError('invalid review')
        if code:
            passed, report = check(card, job['function'], job['args'], job['cases'])
            review['reason'] = report+'\n'+review['reason']
            review['passed'] = passed and review['passed']
        emit('artifact.created', taskId=task, artifactId=task+'-review', revision=1, name='review.txt', content=review['reason'])
        emit('validation.finished', artifactId=task, revision=1, result='passed' if review['passed'] else 'failed')
        activity(agent, 'completed')
        emit('task.status', taskId=task, status='completed')
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as error:
        emit('tool.failed', taskId=task, agentId=agent, message='Ошибка Ollama · '+type(error).__name__)
        activity(agent, 'failed')
        emit('task.status', taskId=task, status='failed')
        return False
    return True


async def main():
    archive = ROOT / 'runs'
    archive.mkdir(exist_ok=True, parents=True)
    latest = ROOT / 'latest.json'
    if latest.exists():
        previous = json.loads(latest.read_text(encoding='utf8'))
        from uuid import UUID
        saved = archive / (UUID(previous['run']).hex + '.json')
        if not saved.exists():
            saved.write_bytes(latest.read_bytes())
    results = await asyncio.gather(*(process(i, job) for i, job in enumerate(JOBS)))
    if not all(results):
        raise SystemExit(1)


if __name__ == '__main__':
    if len(sys.argv)>1:
        JOBS = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
        if isinstance(JOBS,list) and any(isinstance(j,dict) and set(j)-{'title','prompt'} for j in JOBS):
            raise SystemExit('Поддерживаются только поля title и prompt')
    if not isinstance(JOBS,list) or not 1<=len(JOBS)<=4 or any(not isinstance(j,dict) or not all(isinstance(j.get(k),str) and j[k].strip() for k in ('title','prompt')) for j in JOBS):
        raise SystemExit('Ожидается список из 1–4 задач с полями title и prompt')
    asyncio.run(main())
