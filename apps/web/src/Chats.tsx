import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams,useNavigate,useLocation} from 'react-router-dom';
import {CommonRoom} from './CommonRoom';
import './chats.css';
import {Study} from './Study';
import {Live} from './Live';
import {BookOpen, ListChecks, Users, Bell, Files, History, Plug, FlaskConical, Settings} from 'lucide-react';
const tabs=[
 ['/live','Библиотека',BookOpen],['/tasks','Задачи',ListChecks],['/agents','Агенты',Users],['/attention','Внимание',Bell],['/results','Результаты',Files],['/events','История',History],['/connections','Подключения',Plug],['/study','Исследование',FlaskConical],['/settings','Настройки',Settings]
] as const;
const defaults={codex:'',claude:'',port:11434,theme:'dark',motion:true,provider:'codex',enabled:true};


export const labels={running:'В работе',done:'Ответ готов',waiting:'Нужен ответ',error:'Ошибка',stopped:'Остановлено',stale:'Нет свежих данных',index:'Только в индексе',unknown:'Статус неизвестен',installed:'Установлена',loaded:'В памяти'};
export type Chat={id:string;title:string;project:string;updated:number;at:number;status:keyof typeof labels;activity:'research'|'build'|'validate';agents:string[];parent?:string;role?:string;hasAnswer?:boolean;action?:string};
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
 const navigate=useNavigate();
 const {pathname}=useLocation();
 const page=tabs.find(t=>t[0]===pathname)??tabs[0];
 const home=page[0]==='/live';
 const [prefs,save]=useState(defaults),[draft,setDraft]=useState(defaults);
 const [notice,setNotice]=useState('');
 const [ready,setReady]=useState(!desktop);
 const [revision,reconnect]=useState(0);
 useEffect(()=>{
   if(!desktop)return;
   fetch('/preferences',{headers:{'X-Office':desktop}}).then(r=>r.json()).then(data=>{
     if(!data.provider)throw Error();
     save(data);setDraft(data);switchTo(data.provider);setReady(true);
   }).catch(()=>setConnection('Перезапустите приложение'));
 },[desktop]);
 useEffect(()=>{document.documentElement.dataset.theme=prefs.theme},[prefs.theme]);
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
   if(!ready||!prefs.enabled)return;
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
 },[provider,desktop,ready,prefs.enabled,revision]);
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
 async function apply(data:typeof prefs){
   try{
     if(desktop){
       const r=await fetch('/preferences',{method:'POST',headers:{'X-Office':desktop,'Content-Type':'application/json'},body:JSON.stringify(data)});
       if(!r.ok){setNotice((await r.json()).detail||'Проверьте порт и папки');return}
     }
     setNotice('Сохранено');save(data);setDraft(data);
     if(data.provider!==provider||data.enabled!==prefs.enabled||data.port!==prefs.port||data.claude!==prefs.claude||data.codex!==prefs.codex){
       setQueue([]);setFrame({items:[],events:[],answer:'',question:'',selected:''});setConnection(data.enabled?'Подключение…':'Отключено');
       query('');setFilter('');setProject('');pin('');chosen.current='';respond('');switchTo(data.provider as keyof typeof providers);reconnect(n=>n+1);
     }
   }catch{setNotice('Не удалось сохранить настройки')}
 }
 const alerts=items.filter(c=>['error','waiting','stale'].includes(c.status));
 const rows=pathname==='/attention'?alerts:pathname==='/results'?items.filter(c=>c.hasAnswer||c.status==='done'):pathname==='/agents'?items.filter(c=>c.parent||c.status!=='index'):all;
 const display=(id:string)=>{const c=items.find(x=>x.id===id);return c?.parent?c.title:'Codex'};
 return <div className={'study shell'+(prefs.motion?'':' still')}>
   <div className="spine"><h2>ИИ-офис</h2>{tabs.map(([url,label,Icon])=><Link key={url} to={url} aria-current={page[0]===url?'page':undefined} onClick={()=>setNotice('')}><Icon size={17}/>{label}{url==='/attention'&&alerts.length>0&&<b>{alerts.length}</b>}</Link>)}</div>
   <div className="pages">
   {pathname==='/study'?<Study/>:pathname==='/runs'&&!desktop?<Live/>:<main className="study watch">
   <header><strong>{page[1]}</strong><Link to="/connections">{providers[provider]}</Link><small role="status">{connection}</small></header>
   {pathname==='/connections'||pathname==='/settings'?<div className="sheet">
     {pathname==='/connections'?<>
      <h2>Источник событий</h2>
      <p>Выберите источник для всех вкладок. Задания Codex и Claude Code остаются в их клиентах.</p>
      <div className="providers">{(Object.keys(providers) as (keyof typeof providers)[]).map(k=><button key={k} disabled={busy||(!desktop&&k!=='codex')} aria-pressed={provider===k} onClick={()=>apply({...prefs,provider:k,enabled:true})}>{providers[k]}</button>)}</div>
      {desktop?<>{provider==='ollama'?<label>Порт Ollama · 127.0.0.1<input type="number" min="1" max="65535" value={draft.port||''} onChange={e=>setDraft({...draft,port:Number(e.target.value)})}/></label>:
      <label>{provider==='codex'?'Папка Codex с индексом и sessions':'Папка projects с журналами Claude Code'}<input value={draft[provider]} placeholder={provider==='codex'?'Автоматически · ~/.codex':'Автоматически · ~/.claude/projects'} onChange={e=>setDraft({...draft,[provider]:e.target.value})}/></label>}
      <p>Оставьте поле пути пустым для автоматического поиска. Кабинет читает локальные данные текущего пользователя.</p></>:<p>Для настройки путей и подключения Claude Code или Ollama используйте установленное приложение.</p>}
      <label><input type="checkbox" checked={draft.enabled} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Подключаться к источнику</label>
      <p>{connection} · Записей {items.length}</p>
     </>:<>
      <h2>Оформление библиотеки</h2>
      <label>Тема<select value={draft.theme} onChange={e=>setDraft({...draft,theme:e.target.value})}><option value="dark">Тёмная</option><option value="light">Светлая</option></select></label>
      <label><input type="checkbox" checked={draft.motion} onChange={e=>setDraft({...draft,motion:e.target.checked})}/> Анимации в общем зале</label>
     </>}
     <div className="providers"><button disabled={busy||!ready} onClick={()=>apply(draft)}>Сохранить</button><button disabled={busy||!prefs.enabled} onClick={()=>{setConnection('Подключение…');reconnect(n=>n+1)}}>Переподключить</button><Link to="/live">В библиотеку</Link></div><p>{notice}</p>
   </div>:<>
   {home&&<>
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
   </>}
   <div className="watch-layout">
     {home?<>
     <CommonRoom items={items} moves={frame.transfers??[]} selected={selected} choose={choose} online={connection==='Синхронизация включена'} playback={playing} provider={providers[provider]}/>
     </>:<div className="records">
       <input placeholder="Поиск по названию или проекту" value={search} onChange={e=>query(e.target.value)}/>
       {pathname==='/events'&&history.length>0&&<button onClick={()=>{replay();navigate('/live')}}>Повторить передачи</button>}
       {pathname==='/events'&&!desktop&&<Link to="/runs">Отдельные запуски</Link>}
       {pathname==='/results'&&reply&&<pre>{reply}</pre>}
       {rows.length===0&&<p>{pathname==='/attention'?'Нет запросов и ошибок':'Нет доступных записей'}</p>}
       {rows.filter(c=>(c.project+' '+c.title).toLowerCase().includes(search.toLowerCase())).map(c=><button key={c.id} aria-pressed={selected===c.id} onClick={()=>choose(c.id)}><small>{c.project} · {stamp(c.updated)}</small><b>{c.title}</b><span className={c.status}>{labels[c.status]}</span></button>)}
     </div>}
     <div className="watch-panel">
     {home&&<>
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
     </details></>}
     {current&&(home||rows.some(c=>c.id===selected))?<div className="watch-detail">
       <div><span className={current.status}>{labels[current.status]}</span><h2>{current.title}</h2></div>
       {!!related.length&&<div>{related.map(c=><button key={c.id} onClick={()=>choose(c.id)}>{current.parent===c.id?'↑ Чат':'Агент'} · {c.title} · {labels[c.status]}</button>)}</div>}
       {current.status==='index'?<p>В индексе есть название и дата. Локальный журнал этого чата недоступен.</p>:<>
         {question&&<article><small>Задание</small><p>{question}</p></article>}
         {answer&&<article><small>Последний ответ</small><p>{answer}</p></article>}
         <h2>Последние события</h2>
         {events.slice().reverse().map((e,i)=><div className="watch-event" key={events.length-i}><small>{new Date(e.at*1000).toLocaleTimeString('ru-RU')}</small>{e.label}</div>)}
       </>}
     </div>:<p>Выберите запись, чтобы увидеть подробности.</p>}
     </div>
   </div>
   </>}
 </main>}
 </div></div>
}
