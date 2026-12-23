from fastapi.testclient import TestClient
from app.main import app, project_state

client = TestClient(app)


def test_completion_is_not_validation():
    s = client.get('/api/v1/projects/p1/snapshot').json()
    assert s['tasks']['t3']['status'] == 'completed'
    assert s['artifacts']['a2']['validation'] == 'not_checked'


def test_revision_invalidates_old_check():
    assert project_state(76)['artifacts']['a1']['validation'] == 'passed'
    assert project_state(86)['artifacts']['a1']['validation'] == 'not_checked'


def test_cursor_tail_is_contiguous():
    s = client.get('/api/v1/projects/p1/snapshot?at=46').json()
    tail = client.get(f"/api/v1/projects/p1/events?after={s['cursor']}").json()
    assert tail[0]['seq'] == s['cursor'] + 1
    assert [e['seq'] for e in tail] == list(range(s['cursor'] + 1, 31))


def test_errors_and_resolution():
    assert client.get('/api/v1/projects/unknown/snapshot').status_code == 404
    assert client.get('/api/v1/projects/p1/snapshot?at=-1').status_code == 422
    assert client.get('/api/v1/projects/p1/stream', headers={'Last-Event-ID': 'bad'}).status_code == 400
    assert client.get('/api/v1/projects/p1/attention?at=20').json()['items']
    assert client.get('/api/v1/projects/p1/attention?at=66').json()['items'] == []
