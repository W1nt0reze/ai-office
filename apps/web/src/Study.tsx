import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {isStale} from '../../../packages/domain/reducer';
import {libraryAt,promptFor,snapshot,summary,analyze,type Trial,type Session} from './studyData';
import './study.css';
import {Controls,Library,TransferInfo,useLibraryClock} from './Library';

const stages={running:'В работе',completed:'Завершено',failed:'Ошибка',blocked:'Заблокировано',waiting_human:'Нужен ответ'};
const checks={passed:'Проверка пройдена',failed:'Проверка не пройдена',running:'Проверяется',not_checked:'Не проверено'};
const areas={research:'Архив',build:'Мастерская',validate:'Проверка',human:'Стойка вопросов'};
const samples=[snapshot(0),snapshot(1)];
const conditions=['Офис A → Список B','Список A → Офис B','Офис B → Список A','Список B → Офис A'];

function Results(){
  const sessions:Session[]=Object.keys(localStorage).filter(k=>k.startsWith('office-study-'))
    .map(k=>JSON.parse(localStorage.getItem(k)!)).sort((a,b)=>b.savedAt-a.savedAt);
  const {n,median,accuracy,met}=analyze(sessions);
  return <details><summary>Результаты на этом устройстве · {n}</summary>
    <p>Учитывается последняя полная сессия каждого номера без пробных запусков. Ошибка или пропуск дают 120 секунд.</p>
    {n>0&&<p>Медианная экономия времени в офисе {median.toFixed(1)}%. Разница точности с офисом относительно списка {accuracy.toFixed(1)} п. п.</p>}
    <p>{n<8?'Для оценки нужно минимум 8 участников.':met?'Оба порога достигнуты.':'Критерии не выполнены.'} Цель — экономия от 20% при снижении точности максимум на 5 п. п.</p>
    {sessions.length>0&&<a download="sessions.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(sessions))}>Скачать все сессии</a>}
  </details>
}

export function Study({review=false}:{review?:boolean}){
  const [phase,setPhase]=useState<'demo'|'setup'|'ready'|'active'|'rating'|'end'>('demo');
  const [code,setCode]=useState(1);
  const [practice,setPractice]=useState(true);
  const [list,setList]=useState(false);
  const [rows,setRows]=useState<Trial[]>([]);
  const [ratings,setRatings]=useState<number[]>([]);
  const [start,setStart]=useState(0);
  const [elapsed,setElapsed]=useState(0);
  const [actions,setActions]=useState(0);
  const [selected,setSelected]=useState('');
  const [person,setPerson]=useState('');
  const [file,setFile]=useState('');
  const [answers,setAnswers]=useState(['','','']);
  const group=(code-1)%4;
  const block=Number(rows.length>=3);
  const step=rows.length%3;
  const index=(Number(group>=2)+block)%2;
  const demo=phase==='demo';
  const clock=useLibraryClock(demo,!review);
  const office=demo?!list:group%2===block;
  const view=office?'Офис':'Список';
  const state=demo?libraryAt(clock.time):samples[index];
  const member=state.agents[person];
  const agents=Object.values(state.agents);
  const tasks=Object.values(state.tasks);
  const spatial=office&&!demo;
  const groups=spatial
    ? Object.entries(areas).map(([id,title])=>({id,title,people:agents.filter(a=>a.activity===id)}))
    : tasks.map(t=>({...t,people:agents.filter(a=>a.taskId===t.id)}));
  const task=state.tasks[selected];
  const artifact=state.artifacts[file];
  const question=Object.values(state.attention).find(q=>q.taskId===selected&&!q.resolved);
  const label=(id:string)=>{
    const a=state.agents[id];
    return a.status!=='completed'&&isStale(a.lastSeen,demo?20+clock.time:45)?'Нет свежих данных':stages[a.status];
  };
  function choose(id:string,agentId=''){setSelected(id);setPerson(agentId);setFile('')}
  function begin(){
    choose('');setAnswers(['','','']);setElapsed(0);setActions(0);
    setStart(performance.now());setPhase('active');
  }
  function finish(answer:string,correct:boolean){
    const duration=(performance.now()-start)/1000;
    const timeout=duration>=120;
    const trial={view,set:index?'B':'A',step:step+1,seconds:Math.min(duration,120),correct:correct&&!timeout,
      actions:actions+(timeout?0:1),answer:timeout?'Лимит времени':answer};
    setRows([...rows,trial]);setPhase(step===2?'rating':'ready');
  }
  useEffect(()=>{
    if(phase!=='active')return;
    const timer=setInterval(()=>{
      const now=(performance.now()-start)/1000;
      if(now>=120){clearInterval(timer);finish('',false)}
      else setElapsed(Math.floor(now));
    },250);
    return ()=>clearInterval(timer);
  },[phase,start,actions]);
  const session={code,practice,order:conditions[group],agents:8,rows,ratings};
  function rate(score:number){
    const next=[...ratings,score];
    setRatings(next);
    if(next.length===2){
      if(!review)localStorage.setItem('office-study-'+crypto.randomUUID(),JSON.stringify({...session,ratings:next,savedAt:Date.now()}));
      setPhase('end');
    }else setPhase('ready');
  }
  const download='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(session,null,2));
  function setup(){
    setRows([]);setRatings([]);setPhase('setup');
  }
  const form=phase==='setup'||phase==='ready'||phase==='rating'||phase==='end';
  return <main className="study">
    <header>{review?<small>ИИ-офис · Демо</small>:<Link to="/">‹ ИИ-офис</Link>}<strong>{demo?'Библиотека команды':'Сравнение интерфейсов'}</strong>
      {demo&&<>{!review&&<Link to="/live">Чаты Codex</Link>}<button onClick={setup}>{review?'Пробное исследование':'Начать исследование'}</button></>}</header>
    {form?<article className="protocol">
      {phase==='setup'&&<>
        <h1>Наблюдение за командой</h1>
        <p>Выполните по три задания в двух интерфейсах. На каждое даётся две минуты. После каждого блока оцените понятность интерфейса.</p>
        <p>{review?'Это пробный проход. Ответы не отправляются и не сохраняются после закрытия страницы.':'Участие добровольное. Сохраняются код, ответы, время, число действий и оценки на этом устройстве. Выйти можно по ссылке «ИИ-офис».'}</p>
        <label>Номер участника <input type="number" min="1" value={code||''} onChange={e=>setCode(Number(e.target.value))}/></label>
        {!review&&<label><input type="checkbox" checked={practice} onChange={e=>setPractice(e.target.checked)}/> Пробная сессия</label>}
        <p>{conditions[group]}</p>
        <button disabled={!Number.isSafeInteger(code)||code<1} onClick={()=>setPhase('ready')}>Согласен участвовать</button>
        {!review&&<Results/>}
      </>}
      {phase==='ready'&&<><p>{view} · Задание {step+1} из 3</p><h1>{promptFor(index,step)}</h1><button onClick={begin}>Начать задание</button></>}
      {phase==='rating'&&<><h1>Насколько понятен интерфейс «{rows.at(-1)?.view}»?</h1><p>1 — совсем непонятен, 7 — полностью понятен</p>
        <div>{[1,2,3,4,5,6,7].map(n=><button key={n} onClick={()=>rate(n)}>{n}</button>)}</div></>}
      {phase==='end'&&<><h1>Сессия завершена</h1>
        {['Офис','Список'].map(v=>{const s=summary(rows,v);return <p key={v}>{v} · {s.correct} из 3 верно · {s.total.toFixed(1)} с с учётом ошибок</p>})}
        <a download={'office-'+code+'.json'} href={download}>Скачать ответы JSON</a>
        <button onClick={()=>{setCode(code+1);setup()}}>Следующий участник</button></>}
    </article>:<>
      {demo?<div className="study-title"><h1>4 чата · 20 агентов</h1><button onClick={()=>{clock.seek(clock.time);setList(!list)}}>{office?'Показать список':'Показать офис'}</button></div>:
        <div className="study-title"><h2>{promptFor(index,step)}</h2><strong>{120-elapsed} с</strong><button onClick={()=>finish('Пропуск',false)}>Пропустить</button></div>}
      <div onClickCapture={e=>{if((e.target as HTMLElement).closest('button,select'))setActions(n=>n+1)}}>
        <div className="signals">{agents.filter(a=>['failed','blocked','waiting_human'].includes(a.status)).map(a=>
          <button key={a.id} className={a.status} onClick={()=>choose(a.taskId,a.id)}>{stages[a.status]} · {state.tasks[a.taskId].title} · {a.name}</button>)}
          {demo&&state.artifacts.preview.validation==='failed'&&<button className="failed" onClick={()=>{choose('catalog');setFile('preview')}}>Ошибка проверки · Каталог v3</button>}
          {demo&&clock.time>=22&&state.artifacts.preview.validation!=='failed'&&<p>Нет открытых запросов, ошибок и блокировок</p>}
        </div>
        <div className="study-layout">
          <div style={{minWidth:0}}>
          {demo&&<Controls clock={clock} choose={choose}/>}
          {demo&&office?<Library clock={clock} selected={selected} person={person} choose={choose} status={stages}/>:<div className={office?'hall':'ledger'}>
            {groups.map(t=><section key={t.id}>
              {spatial?<h2 className="chat-name">{t.title}</h2>:<button className="chat-name" onClick={()=>choose(t.id)}>{t.title}<small>{stages[state.tasks[t.id].status]}</small></button>}
              <div className="staff">{t.people.map(a=>
                <button key={a.id} onClick={()=>choose(a.taskId,a.id)} aria-pressed={selected===a.taskId} className={a.status}>
                  {office&&<i aria-hidden="true"/>}<b>{a.name}{demo&&state.tasks[a.taskId].assignee===a.id?' · Исполнитель':''}</b><small>{spatial?state.tasks[a.taskId].title+' · '+stages[state.tasks[a.taskId].status]:areas[a.activity]}</small><span>{label(a.id)}</span>
                </button>)}</div>
            </section>)}
          </div>}
          </div>
          <aside data-empty={!task}><h2>{task?.title??'Подробности'}</h2>
            {demo&&member&&<strong>{member.name} · {areas[member.activity]} · {stages[member.status]}</strong>}
            {demo&&!list&&!task&&<p>Золотая метка показывает, у кого сейчас задание. Конверт движется вместе с отправителем.</p>}
            {!task&&<p>Выберите задачу или участника.</p>}
            {task&&<p>{stages[task.status]}</p>}
            {selected==='import'&&<p>{task.status==='failed'?'Марк обнаружил пропуск ISBN в строке 42. Вадим ждёт импорт для сводки.':'ISBN в строке 42 исправлен. Импорт возобновлён.'}</p>}
            {selected==='report'&&task.status==='blocked'&&<button onClick={()=>choose('import')}>Причина блокировки · Импорт книг</button>}
            {question&&<p>{state.agents[question.agentId].name} спрашивает<br/>{question.question}</p>}
            {demo&&<TransferInfo time={clock.time} selected={selected}/>}
            {task&&!demo&&step===0&&<button onClick={()=>finish(selected,selected==='t1'&&!!question)}>Выбрать эту задачу</button>}
            {Object.values(state.artifacts).filter(a=>a.taskId===selected).map(a=><button key={a.id} onClick={()=>setFile(a.id)}>Открыть {a.name} · v{a.revision}</button>)}
            {demo&&selected==='catalog'&&!artifact&&<strong>{checks[state.artifacts.preview.validation]}</strong>}
            {artifact&&<article><b>{artifact.name} · v{artifact.revision}</b><p>{artifact.content}</p><strong>{checks[artifact.validation]}</strong></article>}
            {!demo&&step===1&&<>
              {[[stages.completed,stages.running,stages.failed],['Свежие данные','Нет свежих данных'],[checks.passed,checks.failed,checks.not_checked]].map((options,k)=>
                <label key={k}>{['Задача','Данные агента','Проверка файла'][k]}<select value={answers[k]} onChange={e=>setAnswers(answers.map((a,j)=>j===k?e.target.value:a))}>
                  <option value="">Выберите</option>{options.map(o=><option key={o}>{o}</option>)}</select></label>)}
              <button disabled={answers.includes('')} onClick={()=>finish(answers.join(', '),answers.join('|')===[stages[state.tasks.t3.status],isStale(state.agents.a4.lastSeen,45)?'Нет свежих данных':'Свежие данные',checks[state.artifacts.report.validation]].join('|'))}>Ответить</button>
            </>}
            {!demo&&step===2&&artifact&&<>{[checks.passed,checks.failed,checks.not_checked].map(o=>
              <button key={o} onClick={()=>finish(file+' '+o,file==='preview'&&o===checks[artifact.validation])}>{o}</button>)}</>}
          </aside>
        </div>
      </div>
    </>}
  </main>
}
