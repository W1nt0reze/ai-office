import asyncio
import queue
import shutil
import subprocess
import sys
import threading
import time
import tkinter as tk
import urllib.request
import webbrowser
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT / 'apps/api'))
from codex_runner import run

URL='http://127.0.0.1:5173/'
API='http://127.0.0.1:8000/health'
stop=threading.Event()
results=queue.Queue()
jobs=[]
busy=False


from office_start import office

def worker(batch):
    try:
        office("#/runs")
        if batch and not stop.is_set():
            ok=asyncio.run(run(batch,stop))
            results.put('Остановлено' if stop.is_set() else 'Запуск завершён' if ok else 'Ошибка выполнения. См. журнал в офисе.')
        else:
            results.put('Офис открыт')
    except Exception as exc:
        results.put(str(exc))


def poll():
    global busy
    if not results.empty():
        result=results.get()
        status.set(result)
        if result=='Запуск завершён':
            jobs.clear()
            listing.delete(0,'end')
        busy=False
        for button in controls:
            button.configure(state='normal')
        cancel.configure(state='disabled')
    root.after(250,poll)


def choose():
    directory=filedialog.askdirectory(mustexist=True)
    if directory:
        folder.set(directory)


def add():
    text=prompt.get('1.0','end').strip()
    if not text or not folder.get() or not Path(folder.get()).is_dir() or len(jobs)>=4:
        messagebox.showwarning('Задача','Укажите папку и задание. В одном запуске до четырёх задач.')
        return False
    jobs.append(dict(path=folder.get(),prompt=text,write=write.get()))
    listing.insert('end',('Запись' if write.get() else 'Чтение')+'  ·  '+Path(folder.get()).name+'  ·  '+text.splitlines()[0][:55])
    prompt.delete('1.0','end')
    write.set(False)
    return True


def remove():
    for index in reversed(listing.curselection()):
        listing.delete(index)
        jobs.pop(index)


def start(execute=True):
    global busy
    if busy:
        return
    if execute:
        if prompt.get('1.0','end').strip() and not add():
            return
        if not jobs:
            status.set('Введите задание для Codex')
            return
        if not shutil.which('codex'):
            messagebox.showerror('Codex','Не найден codex.exe в PATH')
            return
        paths=[j['path'] for j in jobs if j['write']]
        if paths and not messagebox.askokcancel('Изменение файлов','Разрешить Codex изменять файлы в папках?\n\n'+'\n'.join(paths)):
            return
    stop.clear()
    busy=True
    for button in controls:
        button.configure(state='disabled')
    cancel.configure(state='normal' if execute else 'disabled')
    status.set('Выполняется…' if execute else 'Открываем офис…')
    threading.Thread(target=worker,args=(jobs.copy() if execute else [],),daemon=True).start()


def close():
    if busy:
        if messagebox.askyesno('Codex','Остановить выполнение и закрыть окно?'):
            stop.set()
            def wait():
                if busy:
                    root.after(200,wait)
                else:
                    root.destroy()
            wait()
    else:
        root.destroy()


root=tk.Tk()
root.title('ИИ-офис  /  Задачи Codex')
root.geometry('750x690')
root.minsize(630,630)
root.configure(bg='#fbf3e5',padx=24,pady=16)
root.option_add('*Font','{Segoe UI} 11')
folder=tk.StringVar()
write=tk.BooleanVar()
status=tk.StringVar(value='Готово к запуску')
controls=[]


def label(text):
    tk.Label(root,text=text,bg='#fbf3e5',fg='#553a2c').pack(anchor='w',pady=4)


def button(parent,text,command):
    b=ttk.Button(parent,text=text,command=command)
    b.pack(side='left',padx=(0,8))
    controls.append(b)
    return b


def row():
    frame=tk.Frame(root,bg='#fbf3e5')
    frame.pack(fill='x',pady=5)
    return frame


tk.Label(root,text='Задачи Codex',font=('Georgia',21,'bold'),bg='#fbf3e5',fg='#542b29').pack(anchor='w')
label('Рабочая папка')
line=row()
button(line,'Выбрать…',choose)
ttk.Entry(line,textvariable=folder).pack(fill='x',expand=True)
label('Что нужно сделать?')
prompt=tk.Text(root,height=5,wrap='word',padx=10,pady=8,undo=True)
prompt.pack(fill='both',expand=True)
tk.Checkbutton(root,text='Разрешить изменения в рабочей папке',variable=write,bg='#fbf3e5').pack(anchor='w')
line=row()
button(line,'Добавить в очередь',add)
button(line,'Убрать выбранное',remove)
listing=tk.Listbox(root,height=4,exportselection=False)
listing.pack(fill='x')
label('До 4 задач параллельно. Для записи выбирайте разные папки.')
label('Codex использует ваш аккаунт. Задания, команды и ответы сохраняются локально.')
line=row()
button(line,'Запустить очередь',start)
button(line,'Открыть офис',lambda:start(False))
cancel=ttk.Button(line,text='Остановить',command=stop.set,state='disabled')
cancel.pack(side='right')
tk.Label(root,textvariable=status,bg='#fbf3e5',fg='#82353c',wraplength=660).pack(anchor='w')
root.protocol('WM_DELETE_WINDOW',close)
poll()
if '--test' in sys.argv:
    root.after(100,root.destroy)
root.mainloop()
