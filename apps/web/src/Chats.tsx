import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {CommonRoom} from './CommonRoom';
import './chats.css';

export const labels={running:'В работе',done:'Ответ готов',waiting:'Нужен ответ',error:'Ошибка',stopped:'Остановлено',stale:'Нет свежих данных',index:'Только в индексе',unknown:'Статус неизвестен',installed:'Установлена',loaded:'В памяти'};
export type Chat={id:string;title:string;project:string;updated:number;at:number;status:keyof typeof labels;activity:'research'|'build'|'validate';agents:string[];parent?:string;role?:string;action?:string};
export type Transfer={at:number;sender:string;target:string;kind:string;label:string};
type Frame={items:Chat[];transfers?:Transfer[];selected:string;question:string;answer:string;events:{at:number;label:string}[]};
const stamp=(at:number)=>new Date(at*1000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
export function Chats(){
 const [frame,setFrame]=useState<Frame>({items:[],selected:'',events:[],answer:'',question:''});
 const [connection,setConnection]=useState('Подключение…');
 const [search,query]=useState('');
 const [project,setProject]=useState('');
 const [filter,setFilter]=useState('');
 const [params]=useSearchParams();
 const desktop=params.get('desktop')||sessionStorage.getItem('officeDesktop');
 if(params.get('desktop'))sessionStorage.setItem('officeDesktop',desktop!);
 const providers={codex:'Codex',claude:'Claude Code',ollama:'Ollama'};
 const [provider,switchTo]=useState<keyof typeof providers>('codex');
 const [prompt,edit]=useState('');
 const [reply,respond]=useState('');
 const [busy,working]=useState(false);
 const [pinned,pin]=useState(params.get('team')||'');
 const autoReplay=useRef(params.has('replay'));
 const [queue,setQueue]=useState<Transfer[]>([]);
 const [total,setTotal]=useState(0);
 const [paused,pause]=useState(false);
 const playing=queue[0];
 useEffect(()=>{
   if(!playing||paused)return;
   const timer=setTimeout(()=>setQueue(previous=>previous.slice(1)),3200);
   return ()=>clearTimeout(timer);
 },[playing,paused]);
 const socket=useRef<WebSocket|null>(null);
 const chosen=useRef(pinned);
 useEffect(()=>{
   let closed=false,timer:number,last=Date.now();
   function connect(){
     const ws=new WebSocket(desktop?'ws://'+location.host+'/watch/'+provider:'ws://127.0.0.1:8000/api/v1/codex/watch');
     socket.current=ws;last=Date.now();
     ws.onopen=()=>{if(desktop)ws.send(desktop);if(chosen.current)ws.send(desktop?JSON.stringify({selected:chosen.current}):chosen.current)};
     ws.onmessage=e=>{
       if(closed)return;
       const data=JSON.parse(e.data);
       last=Date.now();
       if('reply' in data){working(false);respond(data.model+' · '+data.reply);return}
       if(data.error){setConnection(data.error);working(false);return}
       if(!data.pulse){setFrame(data);setConnection('Синхронизация включена')}
     };
     ws.onclose=()=>{if(!closed){working(false);setConnection('Нет связи · повторное подключение');timer=window.setTimeout(connect,2000)}};
   }
   connect();
   const watchdog=setInterval(()=>{if(Date.now()-last>10000)socket.current?.close()},3000);
   return ()=>{closed=true;clearInterval(watchdog);clearTimeout(timer);socket.current?.close()};
 },[provider,desktop]);
 function choose(id:string){
   chosen.current=id;pin(id);
   if(socket.current?.readyState===WebSocket.OPEN)socket.current.send(desktop?JSON.stringify({selected:id}):id);
 }
 const {items,events,selected,question,answer}=frame;
 const all=items.filter(c=>!c.parent);
 const current=items.find(c=>c.id===selected);
 const visible=all.filter(c=>(!project||c.project===project)&&(!filter||c.status===filter)&&
   (c.title+' '+c.project).toLowerCase().includes(search.toLowerCase()));
 const related=items.filter(c=>c.id===current?.parent||current?.agents.includes(c.id));
 function team(id:string){
   const seen=new Set<string>();
   let node=items.find(c=>c.id===id);
   while(node?.parent&&!seen.has(node.id)){
     seen.add(node.id);
     node=items.find(c=>c.id===node?.parent);
   }
   return node?.id;
 }
 const root=team(selected);
 const history=(frame.transfers??[]).filter(m=>team(m.sender)===root&&team(m.target)===root&&
   ['spawnagent','sendmessage','sendinput','followuptask','result'].includes(m.kind)).reverse();
 function replay(){
   choose(selected);
   setQueue(history);setTotal(history.length);pause(false);
 }
 useEffect(()=>{
   if(autoReplay.current&&history.length&&selected===chosen.current){
     autoReplay.current=false;
     replay();
   }
 },[selected,history.length]);
 const display=(id:string)=>{const c=items.find(x=>x.id===id);return c?.parent?c.title:'Codex'};
 return <main className="study watch">
   <header><Link to="/study">‹ Библиотека</Link><strong>{providers[provider]}</strong>{!desktop&&<Link to="/runs">Отдельные запуски</Link>}<small role="status">{connection}</small></header>
   {desktop&&<div className="providers">
    {(Object.keys(providers) as (keyof typeof providers)[]).map(k=><button key={k} disabled={busy} aria-pressed={provider===k} onClick={()=>{
      if(k===provider)return;
      setQueue([]);setFrame({items:[],events:[],answer:'',question:'',selected:''});setConnection('Подключение…');
      query('');setFilter('');setProject('');pin('');chosen.current='';respond('');switchTo(k);
    }}>{providers[k]}</button>)}
    <p>{provider==='ollama'?'Выберите установленную модель. Видны запросы из этого окна.':provider==='claude'?'Чтение локальных журналов Claude Code. Запустите задачу в Claude Code.':'Чтение локальных чатов. Задания и разрешения остаются в Codex.'}</p>
   </div>}
   {desktop&&provider==='ollama'&&current&&<form className="providers" onSubmit={e=>{e.preventDefault();if(!busy&&prompt.trim()&&socket.current?.readyState===WebSocket.OPEN){working(true);respond('');choose(selected);socket.current.send(JSON.stringify({selected,prompt}))}}}>
     <textarea required maxLength={6000} aria-label="Задача Ollama" placeholder="Например, напиши функцию на Python" value={prompt} onChange={e=>edit(e.target.value)}/>
     <button disabled={busy||connection!=='Синхронизация включена'}>{busy?'В работе…':'Отправить · '+current.title}</button>
     {reply&&<pre>{reply}</pre>}
   </form>}
   {desktop&&!items.length&&<p>Нет доступных данных. <Link to="/study">Открыть демо без подключения</Link></p>}
   <div className="study-title"><h1>Работа команды</h1>
     {!playing&&history.length>0&&<button onClick={replay}>Повторить передачи · {history.length}</button>}
     <button aria-pressed={!pinned} onClick={()=>choose('')}>Следить за активным чатом</button>
   </div>
   {playing&&<div className={'team-playback'+(paused?' paused':'')}>
     <small>Повтор · {total-queue.length+1} из {total} · {new Date(playing.at*1000).toLocaleTimeString('ru-RU')}</small>
     <strong>{display(playing.sender)} → {display(playing.target)} · {playing.label}</strong>
     <button onClick={()=>pause(!paused)}>{paused?'Продолжить':'Пауза'}</button>
     <button onClick={()=>setQueue([])}>Завершить повтор</button>
   </div>}
   <div className="watch-layout">
     <CommonRoom items={items} moves={frame.transfers??[]} selected={selected} choose={choose} online={connection==='Синхронизация включена'} playback={playing} provider={providers[provider]}/>
     <div className="watch-panel">
     <details open={!pinned}><summary>Все чаты · {all.length}</summary>
     <div>
       <input aria-label="Поиск чатов" placeholder="Поиск по чатам и проектам" value={search} onChange={e=>query(e.target.value)}/>
       <div className="watch-filters">
        <select aria-label="Проект" value={project} onChange={e=>setProject(e.target.value)}><option value="">Все проекты</option>{[...new Set(all.map(c=>c.project))].filter(Boolean).sort().map(p=><option key={p}>{p}</option>)}</select>
        <select aria-label="Состояние" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Все чаты · {all.length}</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v} · {all.filter(c=>c.status===k).length}</option>)}</select>
       </div>
       <nav className="watch-list" aria-label="Чаты">
         {visible.map(c=><button key={c.id} aria-pressed={selected===c.id||current?.parent===c.id} onClick={()=>choose(c.id)}>
           <small>{c.project} · {stamp(c.updated)}</small>
           <b>{c.title}</b><span className={c.status}>{labels[c.status]}{c.agents.length?' · Агентов '+c.agents.length:''}</span>
         </button>)}
         {!visible.length&&<p>Нет подходящих чатов</p>}
       </nav>
     </div>
     </details>
     {current&&<div className="watch-detail">
       <div><span className={current.status}>{labels[current.status]}</span><h2>{current.title}</h2></div>
       {!!related.length&&<div>{related.map(c=><button key={c.id} onClick={()=>choose(c.id)}>{current.parent===c.id?'↑ Чат':'Агент'} · {c.title} · {labels[c.status]}</button>)}</div>}
       {current.status==='index'?<p>В индексе есть название и дата. Локальный журнал этого чата недоступен.</p>:<>
         {question&&<article><small>Задание</small><p>{question}</p></article>}
         {answer&&<article><small>Последний ответ</small><p>{answer}</p></article>}
         <h2>Последние события</h2>
         {events.slice().reverse().map((e,i)=><div className="watch-event" key={events.length-i}><small>{new Date(e.at*1000).toLocaleTimeString('ru-RU')}</small>{e.label}</div>)}
       </>}
     </div>}
     </div>
   </div>
 </main>
}
