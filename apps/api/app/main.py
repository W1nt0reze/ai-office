"""Read-only API for replay and local agent observation."""
from fastapi import WebSocket, WebSocketDisconnect
from .chats import router as chat_router
import asyncio
from copy import deepcopy
import json
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[3]
SCENARIO = json.loads((ROOT / 'scenarios' / 'team-day.json').read_text(encoding='utf-8'))


class Event(BaseModel):
    model_config = ConfigDict(extra='allow')
    schemaVersion: Literal[1]
    projectId: str
    id: str
    seq: int = Field(ge=1)
    at: int = Field(ge=0)
    type: Literal['task.created', 'task.status', 'agent.activity', 'heartbeat',
                  'attention.requested', 'attention.resolved', 'artifact.created',
                  'validation.finished', 'handoff', 'tool.failed', 'agent.log']


EVENTS = [Event.model_validate(e).model_dump() for e in SCENARIO['events']]
app = FastAPI(title='ИИ-офис', version='0.2.0', description='Read-only replay and local Ollama events.')
app.include_router(chat_router)
app.add_middleware(CORSMiddleware, allow_origins=['http://127.0.0.1:5173', 'http://localhost:5173'], allow_methods=['GET'], allow_headers=['Last-Event-ID'])


def require_project(project_id: str):
    if project_id != 'p1':
        raise HTTPException(404, detail='Project not found')


def project_state(at: int) -> dict:
    s = {'tasks': {}, 'agents': {}, 'artifacts': {}, 'attention': {}, 'cursor': 0}
    for e in EVENTS:
        if e['at'] > at:
            break
        s['cursor'] = e['seq']
        kind = e['type']
        if kind == 'task.created':
            s['tasks'][e['taskId']] = {'id': e['taskId'], 'title': e['title'], 'status': 'running'}
        elif kind == 'task.status':
            s['tasks'][e['taskId']]['status'] = e['status']
        elif kind == 'agent.activity':
            s['agents'][e['agentId']] = {'id': e['agentId'], 'name': e['name'], 'taskId': e['taskId'], 'activity': e['activity'], 'status': e['status'], 'lastSeen': e['at']}
        elif kind == 'heartbeat' and e['agentId'] in s['agents']:
            s['agents'][e['agentId']]['lastSeen'] = e['at']
        elif kind == 'attention.requested':
            s['attention'][e['requestId']] = {'id': e['requestId'], 'taskId': e['taskId'], 'agentId': e['agentId'], 'question': e['question'], 'resolved': False}
        elif kind == 'attention.resolved':
            s['attention'][e['requestId']]['resolved'] = True
        elif kind == 'artifact.created':
            old = s['artifacts'].get(e['artifactId'])
            if not old or e['revision'] > old['revision']:
                s['artifacts'][e['artifactId']] = {'id': e['artifactId'], 'taskId': e['taskId'], 'name': e['name'], 'revision': e['revision'], 'validation': 'not_checked', 'content': e['content']}
        elif kind == 'validation.finished':
            artifact = s['artifacts'].get(e['artifactId'])
            if artifact and artifact['revision'] == e['revision']:
                artifact['validation'] = e['result']
    return s


@app.get('/health')
def health():
    return {'status': 'ok', 'mode': 'replay-and-local'}


@app.get('/api/v1/projects')
def projects():
    return {'items': [{'id': 'p1', 'name': 'Исследование', 'source': 'synthetic'},
                      {'id': 'local', 'name': 'Карточка книги', 'source': 'ollama'}]}


LIVE = ROOT / 'work' / 'live' / 'latest.json'


@app.get('/api/v1/projects/local/runs')
def runs():
    items = []
    for path in (LIVE.parent / 'runs').glob('*.json'):
        data = json.loads(path.read_text(encoding='utf8'))
        log = data['events']
        if not log:
            continue
        items.append(dict(run=data['run'], started=log[0]['at'],
                          titles=[e['title'] for e in log if e['type']=='task.created']))
    return sorted(items, key=lambda item:item['started'], reverse=True)


@app.get('/api/v1/projects/local/runs/{run_id}')
def saved_run(run_id: str):
    import re
    if not re.fullmatch('[a-f0-9]{32}', run_id):
        raise HTTPException(404)
    path = LIVE.parent / 'runs' / (run_id+'.json')
    if not path.is_file():
        raise HTTPException(404)
    return json.loads(path.read_text(encoding='utf8'))


@app.websocket('/api/v1/projects/local/ws')
async def observe(ws: WebSocket, after: int = Query(0, ge=0), run: str = ''):
    if ws.headers.get('origin') not in ('http://127.0.0.1:5173', 'http://localhost:5173', None):
        await ws.close(code=1008)
        return
    await ws.accept()
    try:
        while True:
            try:
                data = json.loads(LIVE.read_text(encoding='utf8'))
            except FileNotFoundError:
                data = {'run':'', 'model':'', 'source':'', 'events':[]}
            events = data['events']
            if run != data['run'] or after > len(events):
                run, after = data['run'], 0
            await ws.send_json(dict(run=run, model=data['model'], source=data['source'], sources=data.get('sources',{}),
                                    after=after, events=events[after:]))
            after = len(events)
            await asyncio.sleep(0.5)
    except WebSocketDisconnect:
        return


@app.get('/api/v1/projects/{project_id}/snapshot')
def snapshot(project_id: str, at: int = Query(46, ge=0, le=100)):
    require_project(project_id)
    return project_state(at)


@app.get('/api/v1/projects/{project_id}/tasks')
def tasks(project_id: str, at: int = Query(46, ge=0, le=100)):
    require_project(project_id)
    return {'items': list(project_state(at)['tasks'].values())}


@app.get('/api/v1/projects/{project_id}/agents')
def agents(project_id: str, at: int = Query(46, ge=0, le=100)):
    require_project(project_id)
    return {'items': list(project_state(at)['agents'].values())}


@app.get('/api/v1/projects/{project_id}/attention')
def attention(project_id: str, at: int = Query(46, ge=0, le=100)):
    require_project(project_id)
    return {'items': [a for a in project_state(at)['attention'].values() if not a['resolved']]}


@app.get('/api/v1/projects/{project_id}/artifacts')
def artifacts(project_id: str, at: int = Query(46, ge=0, le=100)):
    require_project(project_id)
    return {'items': list(project_state(at)['artifacts'].values())}


@app.get('/api/v1/projects/{project_id}/events', response_model=list[Event])
def events(project_id: str, after: int = Query(0, ge=0), at: int = Query(100, ge=0, le=100)):
    require_project(project_id)
    return [e for e in EVENTS if e['seq'] > after and e['at'] <= at]


@app.get('/api/v1/scenarios')
def scenarios():
    return {'items': [{k: v for k, v in SCENARIO.items() if k != 'events'}]}


@app.get('/api/v1/scenarios/{scenario_id}')
def scenario(scenario_id: str):
    if scenario_id != SCENARIO['id']:
        raise HTTPException(404, detail='Scenario not found')
    return deepcopy(SCENARIO)


@app.get('/api/v1/projects/{project_id}/stream')
async def stream(project_id: str, request: Request, after: int = Query(0, ge=0), last_event_id: str | None = Header(None)):
    require_project(project_id)
    try:
        cursor = max(after, int(last_event_id)) if last_event_id is not None else after
    except ValueError:
        raise HTTPException(400, detail='Last-Event-ID must be an integer')
    if cursor < 0 or cursor > len(EVENTS):
        raise HTTPException(409, detail='Cursor outside retained stream; request a fresh snapshot')

    async def generate():
        for e in EVENTS:
            if e['seq'] > cursor:
                if await request.is_disconnected():
                    return
                yield f"id: {e['seq']}\nevent: office\ndata: {json.dumps(e, ensure_ascii=False)}\n\n"
                await asyncio.sleep(0.05)
        while not await request.is_disconnected():
            yield ': ping\n\n'
            await asyncio.sleep(15)

    return StreamingResponse(generate(), media_type='text/event-stream', headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no'})
