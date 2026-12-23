import {expect,it} from 'vitest';
import {analyze,summary,snapshot,largeTeam,type Session} from '../apps/web/src/studyData';
import {isStale} from '../packages/domain/reducer';
import {libraryAt,transfers,duration} from '../apps/web/src/studyData';
it('projects every handoff at its timestamp and restores the sender on rewind',()=>{
  expect(transfers).toHaveLength(8);
  for(const e of transfers){
    expect(libraryAt(e.at).tasks[e.taskId].assignee).toBe(e.to);
    expect(libraryAt(e.at-0.1).tasks[e.taskId].assignee).toBe(e.from);
  }
  for(let t=0;t<=duration;t++){
    expect(Object.values(libraryAt(t).agents).some(a=>isStale(a.lastSeen,20+t))).toBe(false);
  }
});

function session(code:number):Session{
  return {code,practice:false,agents:8,ratings:[5,6],rows:['Офис','Список'].flatMap((view,i)=>
    [1,2,3].map(step=>({view,step,seconds:i?50:40,correct:true,actions:3,answer:'',set:i?'B':'A'})))};
}
it('excludes practice sessions, duplicates and incomplete pairs',()=>{
  const sessions=Array.from({length:8},(_,i)=>session(i+1));
  expect(analyze([...sessions,session(1),{...session(9),practice:true},{...session(10),rows:[]}]))
    .toEqual({n:8,median:20,accuracy:0,met:true});
  sessions[0].rows[0].correct=false;
  sessions[1].rows[1].correct=false;
  expect(summary(sessions[0].rows,'Офис').total).toBe(200);
  expect(analyze(sessions).met).toBe(false);
});
it('keeps task completion, validation and freshness independent',()=>{
  for(const i of [0,1]){
    const s=snapshot(i);
    expect(s.tasks.t3.status).toBe('completed');
    expect(s.artifacts.report.validation).toBe('not_checked');
    expect(s.artifacts.preview.validation).toBe(i?'failed':'passed');
    expect(isStale(s.agents.a4.lastSeen,45)).toBe(!i);
  }
  expect(largeTeam.tasks.report.status).toBe('blocked');
  expect(largeTeam.tasks.import.status).toBe('failed');
});
