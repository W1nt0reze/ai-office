import json
from fastapi.testclient import TestClient
from app import main


def test_rejoin_and_reset(tmp_path, monkeypatch):
    file = tmp_path / 'latest.json'
    monkeypatch.setattr(main, 'LIVE', file)
    def write(run, count):
        file.write_text(json.dumps(dict(run=run, source='fixture', model='test',
                                        events=[dict(seq=i+1) for i in range(count)])))
    path = '/api/v1/projects/local/ws'
    with TestClient(main.app) as client:
        with client.websocket_connect(path) as ws:
            assert ws.receive_json()['events'] == []
        write('one', 3)
        with client.websocket_connect(path+'?run=one&after=2') as ws:
            assert ws.receive_json()['events'] == [{'seq':3}]
            write('two', 1)
            packet = ws.receive_json()
            assert packet['after'] == 0 and packet['run'] == 'two'
            assert packet['events'] == [{'seq':1}]

