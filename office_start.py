import time
import subprocess
import urllib.request
import webbrowser
from pathlib import Path

ROOT=Path(__file__).resolve().parent
URL='http://127.0.0.1:5173/'
API='http://127.0.0.1:8000/health'

def available(url):
    try:
        with urllib.request.urlopen(url,timeout=0.6) as response:
            return response.status==200
    except OSError:
        return False


def office(route="#/live"):
    py=ROOT/'.venv/Scripts/python.exe'
    for url,cmd in [(API,[str(py),'-m','uvicorn','app.main:app','--app-dir','apps/api']),
                    (URL,['node',str(ROOT/'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--strictPort'])]:
        if not available(url):
            proc=subprocess.Popen(cmd,cwd=ROOT if url==API else ROOT/'apps/web',
                                  creationflags=subprocess.CREATE_NO_WINDOW,
                                  stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            for _ in range(40):
                time.sleep(.25)
                if available(url):
                    break
                if proc.poll() is not None:
                    raise RuntimeError('Не удалось запустить '+url)
            else:
                raise RuntimeError('Нет ответа от '+url)
    webbrowser.open(URL+route)


