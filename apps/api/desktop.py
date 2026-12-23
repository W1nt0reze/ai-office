import asyncio
import json
import os
import secrets
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request
from fastapi.staticfiles import StaticFiles
from app.sources import Ollama, Claude
from app.chats import Observer

app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
token=secrets.token_urlsafe(24)
origin=''
base=Path(getattr(sys,'_MEIPASS',Path(__file__).resolve().parents[2]/'apps/web/dist'))
last=time.monotonic()


@app.post('/alive')
def alive(request:Request):
    global last
    if secrets.compare_digest(request.headers.get('x-office',''),token):
        last=time.monotonic()
    return {}


def generate(model,prompt):
    body=json.dumps(dict(model=model,prompt=prompt,stream=False,think=False,options={'num_predict':768})).encode()
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    req=urllib.request.Request('http://127.0.0.1:11434/api/generate',data=body,headers={'Content-Type':'application/json'})
    with client.open(req,timeout=240) as r:
        return json.load(r)['response']


@app.websocket('/watch/{source}')
async def watch(ws:WebSocket,source:str):
    global last
    readers={'codex':Observer,'claude':Claude,'ollama':Ollama}
    if ws.headers.get('origin')!=origin or ws.headers.get('host')!=origin[7:] or source not in readers:
        await ws.close()
        return
    await ws.accept()
    reader=readers[source]()
    selected=''
    prior=None
    pending=None
    model=''
    try:
        if not secrets.compare_digest(await asyncio.wait_for(ws.receive_text(),5),token):
            await ws.close()
            return
        while True:
            last=time.monotonic()
            try:
                frame=await asyncio.to_thread(reader.snapshot,selected)
                if pending:
                    entry=next((x for x in frame['items'] if x['id']==model),None)
                    if entry and not pending.done():
                        entry.update(status='running',action='Генерация ответа')
                    if pending.done():
                        try:
                            await ws.send_json(dict(reply=pending.result(),model=model))
                        except Exception:
                            await ws.send_json(dict(reply='Ошибка генерации. Проверьте доступность локальной модели.',model=model))
                        pending=None
            except Exception:
                frame={'error':{'codex':'Нет доступного индекса Codex','claude':'Не удалось прочитать журналы Claude Code','ollama':'Нет связи с Ollama на порту 11434'}[source]}
            await ws.send_json(frame if prior!=frame else {'pulse':True})
            prior=frame
            try:
                cmd=json.loads(await asyncio.wait_for(ws.receive_text(),1.5))
                selected=str(cmd.get('selected',''))[:256]
                if source=='ollama' and not pending and cmd.get('prompt') and selected in [i['id'] for i in frame.get('items',[])]:
                    model=selected
                    pending=asyncio.create_task(asyncio.to_thread(generate,model,cmd['prompt'][:6000]))
            except asyncio.TimeoutError:
                pass
    except (WebSocketDisconnect,ValueError,asyncio.TimeoutError):
        pass


app.mount('/',StaticFiles(directory=base,html=True),name='assets')


def main():
    global origin
    sock=socket.socket()
    sock.bind(('127.0.0.1',0))
    origin='http://127.0.0.1:'+str(sock.getsockname()[1])
    server=uvicorn.Server(uvicorn.Config(app,log_config=None,access_log=False,loop='asyncio',http='h11',ws='websockets-sansio'))
    def launch():
        while not server.started:
            time.sleep(.1)
        url=origin+'/#/live?desktop='+token
        if '--smoke' in sys.argv and os.environ.get('AI_OFFICE_TEST_DIR'):
            with (Path(os.environ['AI_OFFICE_TEST_DIR'])/'endpoint.txt').open('x') as out:
                out.write(url)
        else:
            webbrowser.open(url)
        while time.monotonic()-last<90:
            time.sleep(3)
        server.should_exit=True
    threading.Thread(target=launch,daemon=True).start()
    server.run(sockets=[sock])


if __name__=='__main__':
    main()
