import {useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Study} from './Study';
import {paintPerson,paintRoom} from './libraryArt';
import log from '../../../scenarios/codex-review.json';
import './styles.css';
import './review.css';

const names=['Codex','События','Интерфейс','Тесты'];
function Trace(){
 const ref=useRef<HTMLCanvasElement>(null);
 const [step,seek]=useState(0);
 const [play,toggle]=useState(true);
 const [ts,a,b,kind]=log[step] as [number,number,number,string];
 const x=[10,30,70,90];
 useEffect(()=>{
  const canvas=ref.current!;
  paintRoom(canvas,0);
  const context=canvas.getContext('2d')!;
  context.imageSmoothingEnabled=false;
  x.forEach((v,i)=>{
    const actor=document.createElement('canvas');
    actor.width=14;actor.height=17;
    paintPerson(actor,2+i,0);
    context.drawImage(actor,Math.round(v*2.4)-11,33,22,26);
  });
 },[]);
 useEffect(()=>{
  if(!play)return;
  const timer=setTimeout(()=>{if(step===log.length-1)toggle(false);else seek(step+1)},2300);
  return ()=>clearTimeout(timer);
 },[play,step]);
 return <main className="study trace">
  <h1>Как команда дорабатывала ИИ-офис</h1>
  <p>Запись одного запуска Codex. Основной чат поручил трём агентам обработку событий, доработку интерфейса и проверку в браузере.</p>
  <p>Из журнала взяты порядок, время и направление взаимодействий. Имена заменены ролями, интервалы сокращены. Содержание сообщений скрыто.</p>
  <div className="trace-scene">
   <canvas ref={ref} width={240} height={100}/>
   {names.map((n,i)=><b key={i} style={{left:x[i]+'%'}}>{n}</b>)}
   <i key={step} style={{left:Math.min(x[a],x[b])+'%',width:Math.abs(x[b]-x[a])+'%',transform:a>b?'rotate(180deg)':'none',animationPlayState:play?'running':'paused'}}/>
  </div>
  <h2>{names[a]} → {names[b]} · {kind==='spawnagent'?'Назначение задачи':'Связь между участниками'}</h2>
  <p>Событие {step+1} из {log.length} · Через {ts} с после первого назначения</p>
  <div className="bar"><button onClick={()=>{if(step===log.length-1)seek(0);toggle(!play)}}>{play?'Пауза':step===log.length-1?'Сначала':'Продолжить'}</button>
   <input aria-label="Номер события" type="range" min={0} max={log.length-1} value={step} onChange={e=>{toggle(false);seek(+e.target.value)}}/>
   <button onClick={()=>{toggle(false);seek(Math.min(log.length-1,step+1))}}>Далее</button></div>
 </main>
}
function Review(){
 const [trace,show]=useState(false);
 const [key,reset]=useState(0);
 return <><div className="review-bar"><button aria-pressed={!trace} onClick={()=>{show(false);reset(key+1)}}>Демо · 20 агентов</button>
 <button aria-pressed={trace} onClick={()=>show(true)}>Запись Codex · 3 агента</button></div>
 {trace?<Trace/>:<Study key={key} review/>}</>
}
createRoot(document.getElementById('root')!).render(<Review/>);
