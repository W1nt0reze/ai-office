import {useEffect,useRef,useState,useMemo} from 'react';
import {Link} from 'react-router-dom';
import {emptyState,applyEvent,isStale,replay} from '../../../packages/domain/reducer';
import type {OfficeEvent,Agent} from '../../../packages/domain/types';
import {paintPerson,paintRoom} from './libraryArt';
import './study.css';
import './library.css';

const names={running:'В работе',blocked:'Ждёт результат',completed:'Завершено',failed:'Ошибка',waiting_human:'Нужен ответ'};
const api='http://127.0.0.1:8000/api/v1/projects/local';
const initial={run:'',model:'',source:'',sources:{} as Record<string,string>,events:[] as OfficeEvent[],state:emptyState()};
function useObserver(){
  const [data,setData]=useState(initial);
  const [online,setOnline]=useState(false);
  const [now,setNow]=useState(()=>Date.now()/1000);
  useEffect(()=>{
    let current=initial,closed=false,retry:number,socket:WebSocket,last=Date.now();
    function connect(){
      last=Date.now();
      const ws=new WebSocket('ws://127.0.0.1:8000/api/v1/projects/local/ws?run='+encodeURIComponent(current.run)+'&after='+current.state.cursor);
      socket=ws;
      ws.onmessage=message=>{
        if(closed||ws!==socket)return;
        try{
          const batch=JSON.parse(message.data);
          const base=batch.run===current.run&&batch.after!==0?current:initial;
          if(batch.after!==base.state.cursor)throw Error('Missing events');
          if(batch.events.length||batch.run!==current.run){
            current={run:batch.run,model:batch.model,source:batch.source,sources:batch.sources??{},
              events:[...base.events,...batch.events],state:batch.events.reduce(applyEvent,base.state)};
            setData(current);
          }
          last=Date.now();setOnline(true);
        }catch{current=initial;ws.close()}
      };
      ws.onclose=()=>{if(!closed){setOnline(false);retry=window.setTimeout(connect,1500)}};
    }
    connect();
    const timer=setInterval(()=>{
      setNow(Date.now()/1000);
      if(Date.now()-last>5000){setOnline(false);socket.close()}
    },1000);
    return ()=>{closed=true;clearTimeout(retry);clearInterval(timer);socket.close()};
  },[]);
  return {...data,online,now};
}
function Studio({pair,index,age}:{pair:Agent[];index:number;age:number}){
  const room=useRef<HTMLCanvasElement>(null);
  const writer=useRef<HTMLCanvasElement>(null);
  const reviewer=useRef<HTMLCanvasElement>(null);
  const moving=age>=0&&age<3;
  const offset=moving?Math.min(1,age,3-age):0;
  const solo=pair.length===1;
  const desk=pair[0]?.activity==='validate'?65:pair[0]?.activity==='build'?45:25;
  const stride=offset>0&&offset<1?1+Math.floor(age*6)%2:0;
  useEffect(()=>{
    paintRoom(room.current!,index);
    paintPerson(reviewer.current!,index*3+4,0);
  },[index]);
  useEffect(()=>paintPerson(writer.current!,index*3+2,stride),[index,stride]);
  return <div className="live-room stage" aria-hidden>
    <canvas ref={room} width={240} height={100}/>
    <canvas ref={writer} width={14} height={17} style={{left:(solo?desk:25+offset*30)+'%',bottom:40+offset*13+'%',transition:solo?'left .65s steps(10)':'none'}}/>
    <canvas ref={reviewer} width={14} height={17} style={{display:solo?'none':'block'}}/>
    {moving&&<div className="parcel" style={{left:age<1.5?35+offset*30+'%':'75%',bottom:age<1.5?44+offset*13+'%':'44%'}}/>}
    <b style={{left:solo?desk+5+'%':undefined}}>{pair[0]?.name}</b><b>{pair[1]?.name}</b>
  </div>
}
type Entry={run:string;started:number;titles:string[]};
type RecordData=Omit<typeof initial,'state'>;
const date=(t:number)=>new Date(t*1000).toLocaleString('ru-RU');

export function Live(){
  const live=useObserver();
  const [history,setHistory]=useState<Entry[]>([]);
  const [archive,setArchive]=useState<RecordData|null>(null);
  const [error,setError]=useState('');
  const [selected,setSelected]=useState('');
  const [position,setPosition]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false);
  const [now,setNow]=useState(()=>Date.now()/1000);
  const {events:log,model,run,sources,source}=archive??live;
  const start=log[0]?.at??0;
  const duration=Math.max(0,(log.at(-1)?.at??start)-start)+3;
  const clock=position===null?now:start+position;
  const count=position===null?log.length:log.filter(e=>e.at<=clock).length;
  const events=useMemo(()=>log.slice(0,count),[log,count]);
  const state=useMemo(()=>events.length===live.events.length&&!archive?live.state:replay(events,Infinity),[events,live.state,archive]);
  const tasks=Object.values(state.tasks);
  const task=state.tasks[selected]??tasks[0];
  const id=task?.id;
  const files=Object.values(state.artifacts).filter(a=>a.taskId===id);
  const handoffs=events.filter(e=>e.type==='handoff');
  const stamp=useRef(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(api+'/runs',{signal:controller.signal}).then(r=>r.json()).then(setHistory)
      .catch(()=>{if(!controller.signal.aborted)setError('История временно недоступна')});
    return ()=>controller.abort();
  },[live.run,live.online,live.events.length]);
  useEffect(()=>{
    if(!archive){setPosition(null);setPlaying(false);setSelected('')}
  },[live.run,archive]);
  useEffect(()=>{
    const timer=setInterval(()=>{
      setNow(Date.now()/1000);
      if(playing)setPosition(t=>Math.min(duration,(t??0)+0.1));
    },100);
    return ()=>clearInterval(timer);
  },[playing,duration]);
  useEffect(()=>{if(position!==null&&position>=duration)setPlaying(false)},[position,duration]);
  async function open(key:string){
    const token=++stamp.current;
    setError('');
    try{
      const data=key?await fetch(api+'/runs/'+key).then(r=>{if(!r.ok)throw Error();return r.json()}):null;
      if(token!==stamp.current)return;
      setArchive(data);setPlaying(false);setPosition(data?data.events.at(-1).at-data.events[0].at+3:null);setSelected('');
    }catch{setError('Не удалось открыть журнал')}
  }
  function seek(t:number){setPosition(t);setPlaying(false)}
  function describe(e:OfficeEvent){
    switch(e.type){
      case 'task.created':return e.title;
      case 'task.status':return 'Задача · '+names[e.status];
      case 'agent.activity':return model==='Codex CLI'&&e.status==='running'?'':e.name+' · '+names[e.status];
      case 'handoff':return state.agents[e.from].name+' → '+state.agents[e.to].name+' · '+e.label;
      case 'artifact.created':return e.name;
      case 'validation.finished':return e.result==='passed'?'Проверка пройдена':'Проверка не пройдена';
      case 'agent.log':case 'tool.failed':return e.message;
      default:return '';
    }
  }
  const elapsed=position??Math.min(duration,Math.max(0,now-start));
  return <main className="study live">
    <header><Link to="/live">‹ Чаты Codex</Link><strong>Команда · {model||'Агенты'}</strong>
      <b role="status">{live.online?'Сервер подключён':'Нет связи · повторное подключение'}</b></header>
    <div className="study-title"><h1>{archive?'История запусков':'Последний запуск'}</h1>
      <select aria-label="История запусков" value={archive?.run??''} onChange={e=>open(e.target.value)}>
        <option value="">Текущий поток · {live.model}</option>
        {history.map(h=><option key={h.run} value={h.run}>{date(h.started)} · {h.titles.join(' / ')}</option>)}
      </select>
    </div>
    {error&&<p>{error}</p>}
    {log.length>0&&<div className="library"><div className="lib-tools">
      <button onClick={()=>{if(position===null||position>=duration)setPosition(0);setPlaying(!playing)}}>{playing?'Пауза':position===null||position>=duration?'Повторить':'Продолжить'}</button>
      <input type="range" min={0} step="any" max={duration} value={elapsed} aria-label="Перемотка запуска" onChange={e=>seek(Number(e.target.value))}/>
      <span>{Math.floor(elapsed)} с</span>
      <button onClick={()=>open('')}>К потоку</button>
    </div></div>}
    <div className="live-grid">
      <div>
        {tasks.map((t,i)=>{
          const pair=Object.values(state.agents).filter(a=>a.taskId===t.id);
          const handoff=handoffs.find(h=>h.taskId===t.id);
          const age=handoff?clock-handoff.at:-1;
          return <div className="live-task" key={t.id}>
            <button className="task-choice" aria-pressed={t.id===id} onClick={()=>setSelected(t.id)}>{t.title}<small>{names[t.status]}</small></button>
            <Studio index={i} pair={pair} age={age}/>
            <article>{pair.map(a=><b key={a.id}>{a.name} · {a.status==='running'&&((!live.online&&position===null)||isStale(a.lastSeen,clock))?'Нет свежих данных':a.status==='running'&&model==='Codex CLI'?({research:'Изучает проект',build:'Работает с файлами',validate:'Проверяет',human:'Ждёт ответа'})[a.activity]:names[a.status]}</b>)}</article>
          </div>
        })}
      </div>
      <div>
        {task&&<article><h2>{task.title}</h2><small>{model} · {date(start)}</small></article>}
        {task&&<section><h2>Задание</h2><p>{sources?.[id]??source}</p></section>}
        {model==='Codex CLI'&&task&&<article><b>{task.status==='failed'?'Ошибка':'Последнее действие'}</b><p>{events.filter(e=>(e.type==='agent.log'||e.type==='tool.failed')&&e.taskId===id).map(describe).at(-1)}</p></article>}
        {files.map(f=><section key={f.id}>
          <h2>{f.name}</h2><pre className={f.name.endsWith('.py')?'python-result':''}>{f.content}</pre>
          <a style={{float:'right'}} download={f.name} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(f.content)}>Скачать</a>
          {f.name!=='review.txt'&&<strong>{f.validation==='passed'?'Проверка пройдена':f.validation==='failed'?'Проверка не пройдена':'Не проверено'}</strong>}
        </section>)}
        {log.filter(e=>e.type==='handoff'&&e.taskId===id).map(e=><button key={e.seq} onClick={()=>{setPosition(e.at-start);setPlaying(true)}}>Показать передачу</button>)}
        <details open><summary>Журнал запуска</summary>
          {events.filter(e=>describe(e)&&('taskId' in e?e.taskId===id:'artifactId' in e&&state.artifacts[e.artifactId]?.taskId===id)).reverse().map(e=><p key={e.seq}><time>{new Date(e.at*1000).toLocaleTimeString('ru-RU')}</time> {describe(e)}</p>)}
        </details>
        <section><h2>Новая задача Codex</h2><p>Откройте «Задачи Codex.pyw» в папке проекта. Выберите рабочую папку и укажите задание. По умолчанию доступно только чтение.</p>
        <small>Запуски Ollama доступны через apps/api/agents.py</small></section>
      </div>
    </div>
  </main>
}

