import {memo,useEffect,useRef,useState} from 'react';
import {Pause,Play,RotateCcw,SkipForward} from 'lucide-react';
import {largeTeam,libraryAt,transfers,duration,timeline} from './studyData';
import {paintPerson,paintRoom} from './libraryArt';
import './library.css';

const {agents,tasks}=largeTeam;
export const roles={research:'Поиск материалов',build:'Разработка',validate:'Проверка',human:'Ждёт ответа'};
const flags={waiting_human:'?',failed:'!',blocked:'Ⅱ',running:'',completed:'✓'};

const Background=memo(function Background({room}:{room:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>paintRoom(ref.current!,room),[room]);
  return <canvas aria-hidden ref={ref} width={240} height={100}/>;
});
const Person=memo(function Person({id,stride}:{id:string;stride:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>paintPerson(ref.current!,Number(id.slice(1)),stride),[id,stride]);
  return <canvas aria-hidden ref={ref} width={14} height={17}/>;
});

export function useLibraryClock(enabled:boolean,autoplay=true){
  const [time,setTime]=useState(0);
  const [running,setRunning]=useState(()=>autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    if(!running||!enabled)return;
    const id=setInterval(()=>{if(!document.hidden)setTime(t=>t>=duration?0:Math.round(t*10+1)/10)},100);
    return ()=>clearInterval(id);
  },[running,enabled]);
  function seek(t:number){setTime(t);setRunning(false)}
  return {time,running,seek,toggle:()=>setRunning(!running)};
}
export function TransferInfo({time,selected}:{time:number;selected:string}){
  const relevant=transfers.filter(e=>!selected||e.taskId===selected);
  const next=relevant.find(e=>e.at>time);
  const last=relevant.filter(e=>e.at<=time).at(-1);
  const event=next&&next.at-time<=3.8?next:(last??next);
  if(!event)return null;
  return <article>
    <small>{tasks[event.taskId].title} · {time>=event.at?'Передано':event.at-time<=3.8?'В пути':'Далее'}</small>
    <h2>{agents[event.from].name} → {agents[event.to].name}</h2>
    <p>{event.label}</p>
    <strong>Исполнитель · {agents[time>=event.at?event.to:event.from].name}</strong>
  </article>
}
type Playback={clock:ReturnType<typeof useLibraryClock>;choose:(id:string,person?:string)=>void};
export function Controls({clock,choose}:Playback){
  const {time,running,seek,toggle}=clock;
  function show(e:typeof transfers[number]){choose(e.taskId,e.to);seek(e.at)}
  return <div className="library">
    <div className="lib-tools">
      <button aria-label={running?'Пауза':'Продолжить'} onClick={toggle}>{running?<Pause/>:<Play/>}<span className="demo-label">{running?'Пауза':'Сценарий'}</span></button>
      <button aria-label="Сначала" onClick={()=>seek(0)}><RotateCcw/></button>
      <input aria-label="Время демонстрации" type="range" min={0} max={duration} step={0.1} value={time} onChange={e=>seek(Number(e.target.value))}/>
      <small>{Math.floor(time)} / {duration} с</small>
      <button aria-label="Следующая передача" onClick={()=>show(transfers.find(e=>e.at>time)??transfers[0])}><SkipForward/></button>
    </div>
  </div>
}
type Experiment={publication:boolean;state:typeof largeTeam;label:(id:string)=>string};
export function Library({clock,selected,person,choose,status,experiment}:Playback & {selected:string;person:string;status:Record<string,string>;experiment?:Experiment}){
  const {time,seek}=clock;
  const {agents,tasks}=experiment?.state??libraryAt(time);
  const rooms=Object.values(tasks);
  function show(e:typeof transfers[number]){choose(e.taskId,e.to);seek(e.at)}
  const focus=agents[person]?.taskId===selected?agents[person]:undefined;
  return <div className="library">
    <div className="stacks">{rooms.map((room,n)=>{
      const people=Object.values(agents).filter(a=>a.taskId===room.id);
      const handoffs=experiment?[]:transfers.filter(e=>e.taskId===room.id);
      const moving=handoffs.find(e=>time>=e.at-3.8&&time<e.at+2);
      const current=handoffs.filter(e=>e.at<=time).at(-1);
      const owner=room.assignee??handoffs[0]?.from;
      const delta=moving?time-moving.at:0;
      const start=people.findIndex(a=>a.id===moving?.from),end=people.findIndex(a=>a.id===moving?.to);
      const travel=Math.max(0,Math.min(1,(delta+3.8)/3,(2-delta)/1.8));
      const distance=(end-start)*20;
      const shift=(distance-10)*travel;
      const packet=delta<0?shift+5:distance+5;
      return <section key={room.id} className={selected===room.id?'picked':''}>
        <button className="lib-heading" onClick={()=>choose(room.id)}>{room.title}<small>{status[room.status]}</small>{experiment?.publication&&room.id==='t0'&&<small className="publication">{experiment.state.artifacts.preview.name} · v{experiment.state.artifacts.preview.revision}</small>}</button>
        <div className="staff stage">
          <Background room={n}/>
          {people.map((a,i)=>{
            const walking=moving?.from===a.id;
            const seat=experiment?30+i*40:10+i*20;
            const x=seat+(walking?shift:0);
            const bounce=walking&&travel>0&&travel<1?Math.floor(time*6)%2:0;
            const y=walking?Math.min(1,travel*5)*10+bounce:0;
            const title=a.name+' · '+roles[a.activity]+' · '+(experiment?experiment.label(a.id):status[a.status]);
            return <div key={a.id}>
              <button title={title} aria-label={title} aria-pressed={focus?.id===a.id}
                onClick={()=>choose(room.id,a.id)} style={{left:x+'%',bottom:40+y+'%'}}
                className={'reader '+a.status+(walking?' walking':'')}>
                <Person id={a.id} stride={walking&&travel>0&&travel<1?bounce+1:0}/>
                {flags[a.status]&&<em>{flags[a.status]}</em>}
              </button>
              <span className={a.status+(owner===a.id?' owner':'')} style={{left:seat+'%'}}>{a.name}</span>
            </div>
          })}
          {moving&&<div className="parcel" aria-hidden style={{left:(10+start*20+packet)+'%',bottom:delta<0?(42+Math.min(1,travel*5)*10)+'%':'43%'}}/>}
        </div>
        {experiment?<div className="experiment-info">{people.map(a=><button key={a.id} className={a.status} onClick={()=>choose(room.id,a.id)}><b>{a.name} · {roles[a.activity]}</b>{experiment.label(a.id)}</button>)}</div>:
        <div className="job">{room.status==='completed'?<><b>Каталог v{libraryAt(time).artifacts.preview.revision}</b>{libraryAt(time).artifacts.preview.validation==='passed'?'Проверка пройдена':'Не проверено'}</>:moving&&delta<0?
          <><b>{agents[moving.from].name} → {agents[moving.to].name}</b>{moving.label}</>:
          <><b>{agents[owner].name}</b>{current?.label??roles[agents[owner].activity]}</>}</div>}
      </section>
    })}</div>
    {!experiment&&<><section className="lib-history">
      <h2>Версии каталога</h2>
      {timeline.map(e=>{
        const label=e.type==='validation.finished'?(e.result==='passed'?'Проверка пройдена':'Ошибка проверки'):
          e.type==='artifact.created'?'Новая версия':e.type==='task.status'&&e.status==='completed'?'Задача завершена':null;
        if(!label)return null;
        return <button key={e.id} onClick={()=>{choose('catalog');seek(e.at)}}>
          <small>{e.at} с</small><b>Версия {libraryAt(e.at).artifacts.preview.revision}</b>{label}
        </button>
      })}
    </section>
    <section className="lib-history handoffs">
      <h2>Передача заданий</h2>
      <small>Демонстрация · выберите запись, чтобы увидеть момент передачи</small>
      {transfers.map(e=><button key={e.id} aria-current={e.at<=time&&time<e.at+5} onClick={()=>show(e)}>
        <small>{e.at} с</small><b>{agents[e.from].name} → {agents[e.to].name}</b>{e.label}
      </button>)}
    </section></>}
  </div>
}
