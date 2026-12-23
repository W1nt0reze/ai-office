import {it,expect} from 'vitest';
import {replay,isStale} from './reducer';
import type {OfficeEvent} from './types';
import day from '../../scenarios/team-day.json';
import load from '../../scenarios/four-chats.json';

const events=day.events as OfficeEvent[];
const at=(t:number)=>replay(events,t);
it('E1 parallel work and recoverable error',()=>{
  expect(Object.keys(at(5).agents).sort()).toEqual(['analyst','dev','research','writer']);
  expect(events[7]).toMatchObject({type:'tool.failed',taskId:'t2',agentId:'dev'});
  expect(at(15).tasks.t2.status).toBe('running');
  expect(at(15).cursor).toBe(8);
});
it('E2 request lifecycle and independent work',()=>{
  const s=at(20);
  expect(Object.values(s.attention)).toEqual([{id:'q1',agentId:'analyst',taskId:'t1',question:'Какой рынок исследуем: Россия или весь мир?',resolved:false}]);
  expect(s.tasks.t1.status).toBe('waiting_human');
  expect(s.agents.research.status).toBe('running');
  expect(at(65).attention.q1.resolved).toBe(true);
  expect(at(65).tasks.t1.status).toBe('running');
});
it('E3 handoff and completion',()=>{
  expect(at(38).agents.review).toMatchObject({taskId:'t1',activity:'validate'});
  expect(at(42).tasks.t3.status).toBe('completed');
  expect(at(42).artifacts.a2).toMatchObject({revision:1,validation:'not_checked'});
});
it('E4 freshness boundary and recovery',()=>{
  for (const [t,expected] of [[33,false],[34,true],[70,false]] as const){
    const a=at(t).agents.dev;
    expect(isStale(a.lastSeen,t)).toBe(expected);
    expect(a.status).toBe('running');
  }
});
it('E5 validation belongs to one revision',()=>{
  for(const [t,revision,validation] of [[50,1,'failed'],[75,1,'passed'],[85,2,'not_checked'],[95,2,'passed']] as const)
    expect(at(t).artifacts.a1).toMatchObject({revision,validation});
});
it('E6 duplicate and gap',()=>{
  expect(replay([events[0],events[0]],0)).toEqual(replay([events[0]],0));
  expect(()=>replay([events[0],events[2]],0)).toThrow('Event gap');
});
it('E7 four chats, one failure, one blocked dependency and one question',()=>{
  const s=replay(load.events as OfficeEvent[],20);
  expect(Object.keys(s.agents)).toHaveLength(20);
  for (const id of ['catalog','search','import','report'])
    expect(Object.values(s.agents).filter(a=>a.taskId===id)).toHaveLength(5);
  expect(Object.values(s.agents).filter(a=>a.status==='running')).toHaveLength(17);
  expect(s.agents.a13.status).toBe('failed');
  expect(s.agents.a18.status).toBe('blocked');
  expect(s.agents.a08.status).toBe('waiting_human');
  expect(Object.values(s.attention)).toMatchObject([{agentId:'a08',taskId:'search',resolved:false}]);
  expect(s.artifacts.preview).toMatchObject({taskId:'catalog',revision:3,validation:'not_checked'});
  expect(replay(load.events as OfficeEvent[],10).attention).toEqual({});
});
