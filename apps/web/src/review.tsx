import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createRoot} from 'react-dom/client';
import {Study} from './Study';
import {paintPerson,paintRoom} from './libraryArt';
import log from '../../../research/codex-five/events.json';
import fitlog from '../../../scenarios/fitlog.json';
import './styles.css';
import './review.css';

const roles=['coordinator','web','mobile','qa'];
const appUrl='https://w1nt0reze.github.io/fitlog-ai/';
function recording(fit:boolean){
const logData=fit?fitlog.map(([date,a,b,k])=>[date,roles.indexOf(a),roles.indexOf(b),k]):log;
const names=fit?['Координатор','Веб','Телефон','Тесты']:['Координатор','Диагностика','Вёрстка','Автотест','Методика','Приёмка'];
const tasks=fit?['','Сделать журнал, поиск и статистику для компьютера и телефона.','Добавить установку на телефон и работу без интернета.','Проверить создание, изменение и удаление тренировок в двух размерах окна.']:[
 'Собрать результаты проверки и обновить демо.',
 'Измерить, почему на ноутбуках видно только десять агентов из двадцати.',
 'Освободить место для второго ряда, сохранив пропорции комнат.',
 'Воспроизвести обрезку подписей в автоматическом тесте.',
 'Проверить, достаточно ли измерять нижнюю границу подписи.',
 'Повторить проверку после сборки и найти перекрытия при движении.'
];
const summaries=fit?[
 '', '', 'Согласование установки и путей к файлам приложения.','Веб передаёт структуру страницы и точки подключения мобильной версии.',
 'Согласованы поля тренировки и раздельное хранение личных и демонстрационных данных.',
 'Оболочка прошла предварительную проверку. Нужен повторный тест с готовым интерфейсом.', '',
 'Тестировщик уточняет сценарии проверки формы.','Веб передаёт готовую форму для проверки.','Можно проверять автономный режим с настоящим журналом.',
 'Обзор, история и статистика собраны.','Началась повторная проверка в мобильном окне.',
 'Идёт прогон сценариев. Отмечен риск при вводе слишком ранней даты.',
 'Без сети удалось сохранить тренировку на 42 минуты и прочитать её после перезагрузки.',
 'Разработчику передан результат автономной проверки.', '',
 'Проверены узкие экраны и переход между годами. Добавлена нижняя граница даты.',
 'Проверки прошли при 390 × 844 и 1440 × 900.','Результаты проверки переданы веб-разработчику.', '', ''
]:[
 '', '', '', 'Передача замеров шапки и величины обрезки разработчику.',
 'На двух размерах окна за нижним краем остаются 84 и 100 пикселей.', '',
 'На исходной странице тест воспроизводит обрезку подписей.', '',
 'На двух ноутбучных разрешениях видны 10 агентов, на двух больших экранах все 20.', '',
 'Разработчик уменьшил отступы над комнатами и в заголовках.', '',
 '', '', '', 'На 37,2 с один персонаж перекрывает центр кнопки другого.', '', '',
 'Все 20 подписей помещаются в окне. При движении Вера перекрывает Олега.', ''
];
const active=new Set<number>();
const events=logData.map((entry,i)=>{
 const [stamp,from,to,kind]=entry as [string,number,number,'start'|'send'|'finish'];
 const late=kind==='send'&&to!==0&&!active.has(to);
 if(kind==='start')active.add(to);
 if(kind==='finish')active.delete(from);
 const time=((Date.parse(stamp)-Date.parse(String(logData[0][0])))/1000).toFixed(1).replace('.',',');
 const title=late?'Адресат завершил работу':kind==='start'?'Назначение':kind==='finish'?'Завершение':'Сообщение';
 const text=late?'Попытка отправки после завершения задания. Получение сообщения не подтверждено.':
   kind==='start'?tasks[to]:kind==='finish'?'Агент завершил работу над поручением. Это событие не подтверждает успешную проверку.':summaries[i];
 return {from,to,kind,time,late,title,text,working:new Set(active)};
});
const positions=fit?[[50,81],[10,37],[50,37],[90,37]]:[[50,81],[10,37],[30,37],[50,37],[70,37],[90,37]];
return {names,positions,events};
}
const five=recording(false),diary=recording(true);
function Scene({step,playing,data,still=false}:{step:number;playing:boolean;data:typeof five;still?:boolean}){
 const {names,positions,events}=data;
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
    style={{'--x':x+'%','--y':y+'%','--u':u+'%','--v':v+'%','--mid':((y+v+2*cy)/4)+'%','--q1':((9*y+6*cy+v)/16)+'%','--q3':((y+6*cy+9*v)/16)+'%',animationDelay:still?'-0.8s':undefined,animationPlayState:playing?'running':'paused'} as CSSProperties}/>
 </div>;
}
function Trace({fit}:{fit:boolean}){
 const data=fit?diary:five;
 const {names,events}=data;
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
   <h1>{fit?'Как создавали FitLog AI':'Как уместить 20 агентов на экране ноутбука'}</h1></div>
   <strong>В работе {e.working.size} из {names.length-1}</strong>
  </div>
  {fit&&<div className="fit-links"><a href={appUrl} target="_blank" rel="noopener" onClick={()=>toggle(false)}>Открыть FitLog AI ↗</a><a href="#compare">Сравнить с чатом</a><a href="https://github.com/W1nt0reze/fitlog-ai/blob/main/docs/experiment.md" target="_blank" rel="noopener">Отчёт о разработке ↗</a></div>}
  <div className="trace-columns">
   <div>
    <Scene data={data} step={step} playing={play}/>
    <div className="bar">
     <button onClick={()=>{if(!play&&last)seek(0);toggle(!play)}}>{play?'Пауза':last?'Сначала':'Продолжить'}</button>
     <button disabled={!step} onClick={()=>go(step-1)}>Назад</button>
     <input aria-label="Номер события" type="range" min={1} max={events.length} value={step+1} onChange={ev=>go(Number(ev.target.value)-1)}/>
     <button disabled={last} onClick={()=>go(step+1)}>Далее</button>
    </div>
    <div className={'trace-caption'+(e.late?' late':'')} aria-live="polite">
     <small>{e.title} · {e.time} с от старта · {step+1} из {events.length}</small>
     <h2>{names[e.from]} → {names[e.to]}</h2><p>{e.text}</p>
     {last&&fit&&<p>Веб и мобильный режим готовы к пилоту. На физических телефонах установку ещё не проверяли.</p>}
     {last&&!fit&&<p>После запуска координатор поправил траекторию. На 1280 × 720 полностью видны все 20 персонажей с подписями. До правки помещались 10.</p>}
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
  <p className="trace-note">{fit?'Три агента (веб, мобильная PWA и тесты) работали над дневником 7 мин 49 с. Показаны основные этапы и пересказы сообщений.':'Пять агентов работали в две волны.'} Время и направления взяты из журнала Codex. Подписи кратко описывают работу. Анимация условная, каждый шаг длится 3,6 секунды. Конверт обозначает попытку передачи, прочтение не отслеживается.</p>
 </main>
}
const trials=[
 {step:10,question:'Сколько агентов ещё работают?',answers:['Один','Два','Три'],correct:2},
 {step:17,question:'Сколько агентов ещё работают?',answers:['Один','Два','Три'],correct:1},
 {step:14,question:'Кто отправил последнее сообщение?',answers:['Веб','Телефон','Тесты'],correct:1},
 {step:18,question:'Кто отправил последнее сообщение?',answers:['Веб','Телефон','Тесты'],correct:2}
];
type Result={office:boolean;seconds:number;correct:boolean};
function Compare(){
 const [order,setOrder]=useState(0);
 const [rows,save]=useState<Result[]>([]);
 const [start,begin]=useState<number|null>(null);
 const n=rows.length;
 const office=(n===0||n===3)===(order%2===0);
 const task=trials[n^(order>=2?1:0)];
 const summary=(v:boolean)=>{
   const a=rows.filter(r=>r.office===v);
   return a.filter(r=>r.correct).length+' из 2 верно · '+a.reduce((s,r)=>s+r.seconds,0).toFixed(1)+' с';
 };
 return <main className="study trace comparison">
 <h1>Один проект, три способа работы</h1>
 <p>В FitLog код писали агенты Codex. Офис показывал события. Отдельных запусков вручную и с одним помощником не было.</p>
 <div className="compare-grid">
 <article><h2>Самостоятельно</h2><p>Разработчик сам пишет код, проверяет изменения и устраняет ошибки. Время и число дефектов для этого проекта не измеряли.</p></article>
 <article><h2>Чат с Codex</h2><p>Можно по очереди ставить задачи и проверять ответы. При параллельной работе ход выполнения приходится восстанавливать по сообщениям. Время одиночной разработки с Codex неизвестно.</p></article>
 <article><h2>Команда и офис</h2><p>Три сессии заняли 7 мин 49 с от старта первой до конца последней. Все три пересекались 4 мин 26 с. Сцена показывает исполнителей и связи. Время координатора за пределами сессий сюда не входит.</p></article>
 </div>
 <h2>Что удалось проверить</h2>
 <p>В журнале 21 событие, включая 15 отправок сообщений. Семь из них между помощниками. Автотесты проверили операции с тренировкой на двух размерах окна. В отдельной проверке запись сохранилась после перезагрузки без сети. Пять тестов Java прошли отдельно. Устойчивость на реальных телефонах и частота ошибок в эксплуатации неизвестны.</p>
 <p>Если бы у вас был только журнал прямого общения координатора, вы бы увидели 8 из 15 отправок. Остальные 7 (47%) прошли между исполнителями. Общая хронология и офис показывают все 15. Это различие в доступе к событиям, а не выигрыш в скорости.</p>
 <p>Для оценки скорости разработки нужен повтор с одинаковым заданием и критериями приёмки. Здесь можно отдельно проверить, как быстро вы ориентируетесь в одной и той же работе по хронологии и по сцене.</p>
 <section className="trial" ref={el=>{if(el&&start!==null)el.scrollIntoView({block:"start"})}}>
 {task?<><small>Проба {n+1} из 4 · {office?'Библиотека':'Журнал чата'}</small><h2>{task.question}</h2>
 {start===null?<><p>После запуска появятся события и варианты ответа. Отсчёт закончится при выборе. Учитывайте только трёх помощников, без координатора.</p>
 {!n&&<label>Порядок показа <select value={order} onChange={e=>setOrder(Number(e.target.value))}>{['Офис первым · A','Журнал первым · A','Офис первым · B','Журнал первым · B'].map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>}
 <button onClick={()=>begin(performance.now())}>Начать пробу</button></>:<>
 <div className="trial-options">{task.answers.map((a,i)=><button key={i} onClick={()=>{
 save([...rows,{office,correct:i===task.correct,seconds:(performance.now()-start)/1000}]);begin(null);
 }}>{a}</button>)}</div>
 {office?<Scene still step={task.step} playing={false} data={diary}/>:<div className="transcript" ref={el=>{if(el)el.scrollTop=el.scrollHeight}}>
 {diary.events.slice(0,task.step+1).map((e,i)=><p key={i}><small>{e.time} с · {e.title}</small><br/><b>{diary.names[e.from]} → {diary.names[e.to]}</b> · {e.text}</p>)}</div>}
 </>}</>:<><h2>Ваш результат</h2><p>Библиотека · {summary(true)}</p><p>Журнал чата · {summary(false)}</p>
 <p>Время суммируется по двум ответам каждого вида, включая ошибки. Это личная проба на разных моментах одной записи. Она не доказывает превосходства способа разработки. Ответы не отправляются.</p>
 <button onClick={()=>{save([]);setOrder((order+1)%4)}}>Попробовать другой порядок</button></>}
 </section>
 <div className="fit-links"><a href="#fitlog">К записи FitLog</a><a href="https://github.com/W1nt0reze/ai-office/blob/main/research/fitlog.md">Методика сравнения ↗</a></div>
 </main>
}
function Review(){
 const [hash,show]=useState(location.hash);
 useEffect(()=>{
  const update=()=>{show(location.hash);window.scrollTo(0,0)};
  window.addEventListener('hashchange',update);
  return ()=>window.removeEventListener('hashchange',update);
 },[]);
 const [key,reset]=useState(0);
 return <><div className="review-bar">{[['','Демо · 20 агентов'],['#five','Запись Codex · 5 агентов'],['#fitlog','Разработка FitLog AI'],['#compare','Сравнение']].map(([id,label])=>
 <button key={id} aria-pressed={hash===id} onClick={()=>{location.hash=id;show(id);reset(key+1)}}>{label}</button>)}</div>
 {hash==='#compare'?<Compare/>:hash==='#fitlog'||hash==='#five'?<Trace key={hash} fit={hash==='#fitlog'}/>:<Study key={key} review/>}</>
}
createRoot(document.getElementById('root')!).render(<Review/>);
