import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {paintPerson,paintRoom} from './libraryArt';
import {labels,type Chat,type Transfer} from './Chats';
import './common.css';

const action={research:'Изучает',build:'Файлы',validate:'Проверяет'};
const active=(c:Chat)=>c.status==='running'||c.status==='waiting';
const keyFor=(m:Transfer)=>[m.sender,m.target,m.at,m.kind].join('/');
const category=(m:Transfer)=>m.kind==='result'?'result':
 ['spawnagent','followuptask'].includes(m.kind)?'task':
 ['sendinput','sendmessage'].includes(m.kind)?'message':'';
const clock=(m:Transfer)=>new Date(m.at*1000).toLocaleTimeString('ru-RU');
function Portrait({id}:{id:string}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>paintPerson(ref.current!,Array.from(id).reduce((a,c)=>(a*31+c.charCodeAt(0))%997,0),0),[id]);
 return <canvas ref={ref} width={14} height={17}/>;
}
function Shelves({index}:{index:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>paintRoom(ref.current!,index%4),[index]);
 return <canvas className="shelves" ref={ref} width={240} height={100}/>;
}
type Props={items:Chat[];moves:Transfer[];selected:string;choose:(id:string)=>void;online:boolean;playback?:Transfer;provider?:string};
export function CommonRoom({items,moves,selected,choose,online,playback,provider="Codex"}:Props){
 const scene=useRef<HTMLDivElement>(null);
 const [manual,setReplay]=useState<Transfer|null>(null);
 const replay=playback??manual;
 const [now,setNow]=useState(()=>Date.now()/1000);
 const [lines,setLines]=useState<{key:string;category:string;x:number;y:number;dx:number;dy:number}[]>([]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()/1000),1000);return ()=>clearInterval(timer)},[]);
 const byId=new Map(items.map(c=>[c.id,c]));
 const teams=new Map<string,Chat[]>();
 for(const c of items){
   let root=c;
   const visited=new Set<string>();
   while(root.parent&&byId.has(root.parent)&&!visited.has(root.id)){
     visited.add(root.id);root=byId.get(root.parent)!;
   }
   if(!teams.has(root.id))teams.set(root.id,[root]);
   if(c.id!==root.id)teams.get(root.id)!.push(c);
 }
 const groups=[...teams.values()].filter(team=>team.some(c=>active(c)||(c.id===selected&&(c.status!=='index'||c.agents.length||c.parent))||
   moves.some(m=>now-m.at<90&&(m.sender===c.id||m.target===c.id))||
   (['done','error','stale','stopped'].includes(c.status)&&now-c.at<90)||
   c.id===replay?.sender||c.id===replay?.target)).sort(([a],[b])=>a.id.localeCompare(b.id));
 const people=groups.flat();
 const ids=new Set(people.map(c=>c.id));
 const recent=moves.filter(m=>ids.has(m.sender)&&ids.has(m.target));
 const team=groups.find(g=>g.some(c=>c.id===selected));
 const relevant=recent.filter(m=>category(m)&&team?.some(c=>c.id===m.sender||c.id===m.target));
 const latest=replay??relevant[0]??recent.find(category);
 const flying=replay?[replay]:recent.filter(m=>category(m)&&online&&now-m.at<6&&now>=m.at-1);
 const signature=JSON.stringify([people.map(c=>c.id),flying.map(keyFor)]);
 useLayoutEffect(()=>{
   const node=scene.current;
   if(!node)return;
   function measure(){
     const box=node!.getBoundingClientRect();
     const seats=new Map([...node!.querySelectorAll<HTMLElement>('[data-seat]')].map(el=>[el.dataset.seat,el.getBoundingClientRect()]));
     setLines(flying.flatMap(m=>{
       const a=seats.get(m.sender),b=seats.get(m.target);
       if(!a||!b)return [];
       const x=a.left+a.width/2,y=a.top+a.height*.46;
       return [{key:keyFor(m),category:category(m),x:x-box.left-node!.clientLeft,y:y-box.top-node!.clientTop,dx:b.left+b.width/2-x,dy:b.top+b.height*.46-y}];
     }));
   }
   measure();
   const resize=new ResizeObserver(measure);resize.observe(node);
   return ()=>resize.disconnect();
 },[signature]);
 useEffect(()=>{if(!manual)return;const t=setTimeout(()=>setReplay(null),4000);return ()=>clearTimeout(t)},[manual]);
 const name=(id:string)=>byId.get(id)?.title??'Агент';
 const caption=(id:string)=>byId.get(id)?.parent?name(id):provider;
 const teamName=(id:string)=>groups.find(g=>g.some(c=>c.id===id))?.[0]?.title;
 function show(m:Transfer){
   setReplay({...m});choose(m.target);
   const recipient=[...scene.current?.querySelectorAll<HTMLElement>('[data-seat]')??[]].find(el=>el.dataset.seat===m.target);
   recipient?.scrollIntoView({block:'nearest'});
 }
 return <div className="commons">
   <div className="hall-summary"><h2>Общий зал</h2><b>Активные чаты · {groups.filter(team=>team.some(active)).length}</b><span>За столами · {people.length}</span></div>
   {!online&&<p>Связь прервана. Показаны последние данные.</p>}
   {people.filter(c=>c.status==='waiting'||c.status==='error').map(c=><button key={c.id} className={'urgent '+c.status} onClick={()=>choose(c.id)}>{labels[c.status]} · {c.parent?teamName(c.id)+' · ':''}{c.title}</button>)}
   {!people.some(active)&&<p>Сейчас нет подтверждённой активности. Можно выбрать чат в списке.</p>}
   {latest&&<button className={'latest-transfer '+category(latest)} onClick={()=>show(latest)} title="Повторить передачу">
     <time>{clock(latest)}</time>
     <b>{latest.label}</b>
     <span>{caption(latest.sender)} → {caption(latest.target)}</span>
     <small>{replay?'Повтор':'Повторить'} ↻</small>
   </button>}
   <div className={'reading-floor'+(people.length>5?' multiple':'')} ref={scene}>
    {groups.flatMap((team,i)=>{
      const root=team[0];
      const ordered=[root,...team.slice(1).sort((a,b)=>a.id.localeCompare(b.id))];
      return Array.from({length:Math.ceil(team.length/5)},(_,part)=>{
        const seats=ordered.slice(part*5,part*5+5);
        return <div className="bay" key={root.id+part}>
         <button className="bay-name" onClick={()=>choose(root.id)} title={root.title}>
           <small>{String(i+1).padStart(2,'0')}{part?' · ещё':''}</small><b>{root.title}</b><small>{root.project}</small>
         </button>
         <div className="bay-scene">
          <Shelves index={i}/>
          {seats.map((c,k)=>{
            const seat=[[],[2],[1,3],[0,2,4],[0,1,3,4],[0,1,2,3,4]][seats.length][k];
            const caption=c.id===root.id?provider:c.title;
            const state=c.status==='running'?action[c.activity]:labels[c.status];
            return <button key={c.id} className={'occupant '+c.status} data-seat={c.id} style={{left:(seat*20+10)+'%'}}
              title={[c.title,c.role,state,c.action].filter(Boolean).join(' · ')} onClick={()=>choose(c.id)} aria-pressed={selected===c.id}>
              <Portrait id={c.id}/><b>{caption}</b><small>{state}</small>
            </button>
          })}
         </div>
         <div className="bench-log">{seats.filter(c=>c.action&&c.status==='running').map(c=><button key={c.id} onClick={()=>choose(c.id)} title={c.action}>
          <b>{c.id===root.id?provider:c.title}</b><span>{c.status==='running'?c.action||action[c.activity]:labels[c.status]}</span>
         </button>)}</div>
        </div>
      });
    })}
    {lines.map(l=><div key={l.key} className={'mail-route '+l.category} aria-hidden style={{left:l.x,top:l.y,width:Math.hypot(l.dx,l.dy),transform:'rotate('+Math.atan2(l.dy,l.dx)+'rad)'}}><i/></div>)}
   </div>
   <div className="dispatch">
    <h2>Передачи и связь</h2>
    {!recent.length&&<p>Для этого источника нет записанных передач.</p>}
    {recent.slice(0,12).map(m=>{
      const transfer=category(m);
      return <button key={keyFor(m)} className={transfer} onClick={()=>transfer?show(m):choose(m.target)}>
        <small>{clock(m)}</small>
        <span>{byId.get(m.sender)?.parent?teamName(m.sender)+' · ':''}{name(m.sender)} {transfer?'→':'·'} {name(m.target)}</span>
        <b>{m.label}{transfer?' ↻':''}</b>
      </button>
    })}
   </div>
 </div>
}
