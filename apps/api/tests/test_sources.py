import json
from app.sources import Claude, Ollama


def test_claude(tmp_path):
    folder=tmp_path/'project'
    folder.mkdir()
    path=folder/'session.jsonl'
    def add(role, content, stop=None):
        with path.open('a') as f:
            f.write(json.dumps(dict(type=role,timestamp='2026-01-01T10:00:00Z',
                                    message=dict(content=content,stop_reason=stop)))+'\n')
    reader=Claude(tmp_path)
    add('user','Check')
    add('assistant',[dict(type='tool_use',name='Edit',input='PRIVATE')])
    frame=reader.snapshot('')
    assert frame['items'][0]['activity']=='build'
    assert 'PRIVATE' not in str(frame)
    add('assistant',[dict(type='text',text='OK')],'end_turn')
    frame=reader.snapshot('')
    assert frame['answer']=='OK' and frame['items'][0]['status']=='done'


def test_models(monkeypatch):
    reader=Ollama()
    monkeypatch.setattr(reader,'models',lambda endpoint:{'first'} if endpoint=='ps' else {'first','second'})
    assert {i['id']:i['status'] for i in reader.snapshot('')['items']}=={'first':'loaded','second':'installed'}
