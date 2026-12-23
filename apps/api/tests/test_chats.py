import json
import sqlite3
from datetime import datetime, timezone
from app.chats import Observer


def test_incremental(tmp_path):
    logs = tmp_path/'sessions'
    logs.mkdir()
    path = logs/'a.jsonl'
    db = sqlite3.connect(tmp_path/'state_5.sqlite')
    db.executescript("""
      create table threads(id,name,title,cwd,rollout_path,updated_at,recency_at,agent_nickname,agent_role,source,archived);
      create table thread_spawn_edges(parent_thread_id,child_thread_id);
      insert into thread_spawn_edges values('main','sub');
    """)
    def insert(key):
        db.execute("insert into threads values(?,?,?,'project',?,0,0,null,null,'vscode',0)",
                   (key,key,key,str(path if key=='main' else logs/'missing.jsonl')))
        db.commit()

    def event(kind,**attrs):
        return json.dumps(dict(type='event_msg',timestamp=datetime.now(timezone.utc).isoformat(),
                               payload=dict(type=kind,**attrs)))+'\n'
    insert('main')
    path.write_text(event('task_started')+event('item_completed',item=dict(type='CommandExecution',
                    command=['pytest'],exit_code=0,aggregated_output='PRIVATE')),encoding='utf8')
    reader=Observer(tmp_path)
    first=reader.snapshot()
    assert first['items'][0]['activity']=='validate' and first['items'][0]['status']=='running'
    assert 'PRIVATE' not in str(first)
    insert('sub')
    last=event('task_complete',last_agent_message='ok')
    with path.open('a',encoding='utf8') as f:
        f.write(last[:18])
    assert reader.snapshot()['items'][0]['status']=='running'
    with path.open('a',encoding='utf8') as f:
        f.write(last[18:])
    update=reader.snapshot('main')
    assert update['answer']=='ok' and update['items'][0]['agents']==['sub']
    assert update==reader.snapshot('main')
    assert reader.snapshot('sub')['events']==[]
    def collab(tool,status='completed',**kwargs):
        return event('item_completed',item=dict(type='CollabAgentToolCall',sender_thread_id='main',
            receiver_thread_ids=['sub'],status=status,tool=tool,prompt='PRIVATE',**kwargs))
    with path.open('a',encoding='utf8') as f:
        f.write(collab('spawn_agent'))
        f.write(collab('send_input','failed'))
        f.write(collab('wait',agents_states={'sub':{'status':'completed'}}))
    frame=reader.snapshot()
    assert {(e['sender'],e['target'],e['kind']) for e in frame['transfers']}=={
        ('main','sub','spawnagent'),('sub','main','result')}
    assert 'PRIVATE' not in str(frame)
    assert reader.snapshot()['transfers']==frame['transfers']
    def collaboration(kind,target):
        return event('item_completed',item=dict(type='SubAgentActivity',kind=kind,agent_thread_id=target))
    with path.open('a', encoding='utf8') as f:
        f.write(collaboration('started','sub'))
        f.write(collaboration('completed','sub'))
    update=reader.snapshot()
    assert next(x for x in update['items'] if x['id']=='sub')['status']=='done'
    assert sum(m['kind']=='result' for m in update['transfers'])==1
    meta=json.dumps(dict(type='session_meta',payload=dict(agent_path='/root/test',subagent_history_start_ordinal=2)))
    child=logs/'missing.jsonl'
    child.write_text(meta+'\n'+collaboration('started','main')+event('agent_message',message='PRIVATE')
                     +event('task_started')+collaboration('interacted','main'),encoding='utf8')
    update=reader.snapshot('sub')
    sub=next(x for x in update['items'] if x['id']=='sub')
    assert sub['path']=='/root/test' and sub['status']=='running'
    assert 'PRIVATE' not in str(update)
    outgoing=[m['kind'] for m in update['transfers'] if m['sender']=='sub']
    assert sorted(outgoing)==['result','sendmessage']
    db.close()
