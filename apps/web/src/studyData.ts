import type {OfficeEvent} from '../../../packages/domain/types';
import {applyEvent,replay} from '../../../packages/domain/reducer';
import load from '../../../scenarios/four-chats.json';

const offset=20;
const stream=load.events as OfficeEvent[];
export const largeTeam = replay(stream,offset);
export const duration=load.duration-offset;
export const timeline=stream.filter(e=>e.at>offset).map(e=>({...e,at:e.at-offset}));
export const transfers=timeline.filter(e=>e.type==='handoff');
const frames=[largeTeam];
for(const event of stream.slice(largeTeam.cursor)) frames.push(applyEvent(frames[frames.length-1],event));
export function libraryAt(time:number){
  const next=timeline.findIndex(e=>e.at>time);
  return frames[next<0?timeline.length:next];
}
export const sets = [
  {titles:['Каталог книг','Поиск','Импорт','Сводка'], names:['Лея','Иван','Марк','Ника','Ян','Саша','Ира','Вера'],
   question:'Искать по описанию или только по названию и автору?', file:'catalog.html', report:'summary.md', content:'Каталог книг. Добавлен фильтр по жанру.'},
  {titles:['Афиша','Фильтры','Расписание','Отчёт'], names:['Лиза','Борис','Ева','Дима','Аня','Пётр','Лев','Олег'],
   question:'Учитывать время начала или только дату показа?', file:'poster.html', report:'report.md', content:'Афиша. Добавлен фильтр по площадке.'},
];

export function snapshot(index:number,beforeStep?:number) {
  const data=sets[index];
  const events:OfficeEvent[]=[];
  function add(event:OfficeEvent){
    const seq=events.length+1;
    events.push({...event,seq,id:String(seq)});
  }
  const base={projectId:'study',schemaVersion:1,seq:0,id:'',at:0} as const;
  const order=index?[2,3,1,0]:[0,1,2,3];
  for(const id of order) add({...base,type:'task.created',taskId:'t'+id,title:data.titles[id]});
  const activities=['build','validate','human','research','build','validate','research','build'] as const;
  const stale=index?5:4;
  for(const n of [stale,0,1,2,3,9-stale,6,7]){
    add({...base,at:n===stale?2:35,type:'agent.activity',agentId:'a'+n,taskId:'t'+Math.floor(n/2),
      name:data.names[n],activity:n===2&&beforeStep===0?'research':activities[n],status:n===2&&beforeStep!==0?'waiting_human':n>=6?'completed':'running'});
  }
  if(beforeStep!==0){
  add({...base,at:36,type:'attention.requested',requestId:'q',agentId:'a2',taskId:'t1',question:data.question});
  add({...base,at:36,type:'task.status',taskId:'t1',status:'waiting_human'});
  }
  if(beforeStep!==2){
  add({...base,at:37,type:'artifact.created',taskId:'t0',artifactId:'preview',revision:2,name:data.file,content:data.content});
  add({...base,at:38,type:'validation.finished',artifactId:'preview',revision:2,result:index?'failed':'passed'});
  }else add({...base,at:37,type:'artifact.created',taskId:'t0',artifactId:'preview',revision:1,name:data.file,content:'Черновик'});
  add({...base,at:39,type:'artifact.created',taskId:'t3',artifactId:'report',revision:1,name:data.report,content:'Подготовлена сводка за неделю.'});
  add({...base,at:40,type:'task.status',taskId:'t3',status:'completed'});
  return replay(events,45);
}

export const tasks=['Дождитесь появления вопроса и откройте запрос, на который команда ждёт вашего ответа.',
  'Определите состояние задачи «Сводка» и статус проверки её файла. Отдельно укажите, свежие ли данные у Яна.',
  'Дождитесь публикации, откройте вторую версию catalog.html и укажите результат проверки.'];
export function promptFor(index:number,n:number){
  return tasks[n].replace('Сводка',sets[index].titles[3]).replace('Яна',index?'Ани':'Яна').replace('catalog.html',sets[index].file);
}
export type Trial={view:string;set:string;step:number;seconds:number;correct:boolean;actions:number;answer:string};
export function summary(rows:Trial[],view:string){
  const trials=rows.filter(r=>r.view===view);
  return {correct:trials.filter(r=>r.correct).length,total:trials.reduce((sum,r)=>sum+(r.correct?r.seconds:120),0)};
}

export type Session={code:number;practice:boolean;rows:Trial[];agents:number;ratings:number[]};
export function analyze(sessions:Session[]){
  const seen=new Set<number>();
  const gains:number[]=[];
  let delta=0;
  for(const s of sessions){
    if(s.practice!==false||s.agents!==8||seen.has(s.code)||s.rows.length!==6||s.ratings.length!==2)continue;
    if(!['Офис','Список'].every(view=>[1,2,3].every(step=>s.rows.some(r=>r.view===view&&r.step===step))))continue;
    const office=summary(s.rows,'Офис'),list=summary(s.rows,'Список');
    if(!list.total)continue;
    seen.add(s.code);
    gains.push(100*(list.total-office.total)/list.total);
    delta+=office.correct-list.correct;
  }
  gains.sort((a,b)=>a-b);
  const n=gains.length;
  const median=n?(gains[Math.floor((n-1)/2)]+gains[Math.floor(n/2)])/2:0;
  const accuracy=n?100*delta/(3*n):0;
  return {n,median,accuracy,met:n>=8&&median>=20&&accuracy>=-5};
}
