import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createRoot} from 'react-dom/client';
import {Study} from './Study';
import {paintPerson,paintRoom} from './libraryArt';
import log from '../../../research/codex-five/events.json';
import './styles.css';
import './review.css';

const names=['Координатор','Диагностика','Вёрстка','Автотест','Методика','Приёмка'];
const tasks=[
 'Собрать результаты проверки и обновить демо.',
 'Измерить, почему на ноутбуках видно только десять агентов из двадцати.',
 'Освободить место для второго ряда, сохранив пропорции комнат.',
 'Воспроизвести обрезку подписей в автоматическом тесте.',
 'Проверить, достаточно ли измерять нижнюю границу подписи.',
 'Повторить проверку после сборки и найти перекрытия при движении.'
];
const summaries=[
 '', '', '', 'Передача замеров шапки и величины обрезки разработчику.',
 'На двух размерах окна за нижним краем остаются 84 и 100 пикселей.', '',
 'На исходной странице тест воспроизводит обрезку подписей.', '',
 'На двух ноутбучных разрешениях видны 10 агентов, на двух больших экранах все 20.', '',
 'Разработчик уменьшил отступы над комнатами и в заголовках.', '',
 '', '', '', 'На 37,2 с один персонаж перекрывает центр кнопки другого.', '', '',
 'Все 20 подписей помещаются в окне. При движении Вера перекрывает Олега.', ''
];
const active=new Set<number>();
const events=log.map((entry,i)=>{
 const [stamp,from,to,kind]=entry as [string,number,number,'start'|'send'|'finish'];
 const late=kind==='send'&&to!==0&&!active.has(to);
 if(kind==='start')active.add(to);
 if(kind==='finish')active.delete(from);
 const time=((Date.parse(stamp)-Date.parse(String(log[0][0])))/1000).toFixed(1).replace('.',',');
 const title=late?'Адресат завершил работу':kind==='start'?'Назначение':kind==='finish'?'Завершение':'Сообщение';
 const text=late?'Попытка отправки после завершения задания. Получение сообщения не подтверждено.':
   kind==='start'?tasks[to]:kind==='finish'?'Агент завершил работу над поручением. Это событие не подтверждает успешную проверку.':summaries[i];
 return {from,to,kind,time,late,title,text,working:new Set(active)};
});
const positions=[[50,81],[10,37],[30,37],[50,37],[70,37],[90,37]];
function Scene({step,playing}:{step:number;playing:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 const e=events[step];
 useEffect(()=>{
  const canvas=ref.current!,ctx=canvas.getContext('2d')!;
  const room=document.createElement('canvas');
  room.width=240;room.height=100;
  paintRoom(room,1);
  ctx.drawImage(room,0,0,240,78,0,0,240,78);
  ctx.fillStyle='#452a22';ctx.fillRect(1,79,238,53);
  ctx.fillStyle='#ae7043';ctx.fillRect(0,78,240,1);
  ctx.fillStyle='#281c1a';ctx.fillRect(0,79,240,17);
  for(let y=96;y<132;y+=7)ctx.drawImage(room,0,36,240,3,0,y,240,7);
  ctx.drawImage(room,52,60,40,15,100,112,40,15);
 },[]);
 const [x,y]=positions[e.from],[u,v]=positions[e.to];
 const cy=y===v?9:(y+v)/2;
 const path='M '+x+' '+y+' Q '+(x+u)/2+' '+cy+' '+u+' '+v;
 return <div className="trace-scene">
  <canvas ref={ref} width={240} height={132} aria-hidden/>
  {names.map((name,i)=>{
    const state=!i?'Codex':e.working.has(i)?'В работе':events.slice(0,step+1).some(r=>r.to===i&&r.kind==='start')?'Завершено':'В ожидании';
    const focus=e.from===i?'origin':e.to===i?(e.late?'absent':'target'):'';
    return <div key={i} className={'trace-desk '+focus} style={{left:positions[i][0]+'%',top:positions[i][1]+'%'}}>
     <canvas aria-hidden ref={c=>{if(c)paintPerson(c,i,0)}} width={14} height={17} style={{opacity:i===0||e.working.has(i)||e.from===i?1:.4}}/>
     <div><b>{name}</b><span>{state}</span></div>
    </div>;
  })}
  <svg className="flight" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   <path d={path} fill="none" stroke={e.late?'#ff8b79':'#ffdf89'} strokeWidth=".7" strokeDasharray="1.5 1"/>
  </svg>
  <div key={step} className={'packet'+(e.late?' undelivered':'')} aria-hidden
    style={{'--x':x+'%','--y':y+'%','--u':u+'%','--v':v+'%','--mid':((y+v+2*cy)/4)+'%','--q1':((9*y+6*cy+v)/16)+'%','--q3':((y+6*cy+9*v)/16)+'%',animationPlayState:playing?'running':'paused'} as CSSProperties}/>
 </div>;
}
function Trace(){
 const [step,seek]=useState(0);
 const [play,toggle]=useState(!matchMedia('(prefers-reduced-motion: reduce)').matches);
 const list=useRef<HTMLDivElement>(null);
 const e=events[step],last=step===events.length-1;
 function go(n:number){toggle(false);seek(n)}
 useEffect(()=>{
  const root=list.current,btn=root?.querySelector<HTMLButtonElement>('[aria-current=true]');
  if(root&&btn)root.scrollTop=btn.offsetTop-(root.clientHeight-btn.offsetHeight)/2;
  if(!play)return;
  const timer=setTimeout(()=>{if(last)toggle(false);else seek(step+1)},3600);
  return ()=>clearTimeout(timer);
 },[play,step,last]);
 return <main className="study trace">
  <div className="trace-head"><div><small>28 декабря 2026 · Запись эксперимента</small>
   <h1>Как уместить 20 агентов на экране ноутбука</h1></div>
   <strong>В работе {e.working.size} из 5</strong>
  </div>
  <div className="trace-columns">
   <div>
    <Scene step={step} playing={play}/>
    <div className="bar">
     <button onClick={()=>{if(!play&&last)seek(0);toggle(!play)}}>{play?'Пауза':last?'Сначала':'Продолжить'}</button>
     <button disabled={!step} onClick={()=>go(step-1)}>Назад</button>
     <input aria-label="Номер события" type="range" min={1} max={events.length} value={step+1} onChange={ev=>go(Number(ev.target.value)-1)}/>
     <button disabled={last} onClick={()=>go(step+1)}>Далее</button>
    </div>
    <div className={'trace-caption'+(e.late?' late':'')} aria-live="polite">
     <small>{e.title} · {e.time} с от старта · {step+1} из {events.length}</small>
     <h2>{names[e.from]} → {names[e.to]}</h2><p>{e.text}</p>
     {last&&<p>После запуска координатор поправил траекторию. На 1280 × 720 полностью видны все 20 персонажей с подписями. До правки помещались 10.</p>}
    </div>
   </div>
   <section className="trace-log">
    <h2>Ход работы</h2>
    <div ref={list}>{events.map((event,i)=>
     <button key={i} aria-current={step===i} onClick={()=>go(i)}>
      <time>{event.time} с</time><span>{names[event.from]} → {names[event.to]}<small className={event.late?'late':''}>{event.title}</small></span>
     </button>)}</div>
   </section>
  </div>
  <p className="trace-note">Пять агентов работали в две волны. Время и направления взяты из журнала Codex. Подписи кратко описывают работу. Анимация условная, каждый шаг длится 3,6 секунды. Конверт обозначает попытку передачи, прочтение не отслеживается.</p>
 </main>
}
function Review(){
 const [trace,show]=useState(location.hash==='#five');
 useEffect(()=>{
  const update=()=>show(location.hash==='#five');
  window.addEventListener('hashchange',update);
  return ()=>window.removeEventListener('hashchange',update);
 },[]);
 const [key,reset]=useState(0);
 return <><div className="review-bar"><button aria-pressed={!trace} onClick={()=>{location.hash="";show(false);reset(key+1)}}>Демо · 20 агентов</button>
 <button aria-pressed={trace} onClick={()=>{location.hash="five";show(true)}}>Запись Codex · 5 агентов</button></div>
 {trace?<Trace/>:<Study key={key} review/>}</>
}
createRoot(document.getElementById('root')!).render(<Review/>);
