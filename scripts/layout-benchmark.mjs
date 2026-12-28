import {chromium} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
const dir='output/benchmark';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({offline:true});
const rows=[];
try{
 await p.goto(pathToFileURL('docs/index.html').href);
 await p.getByRole('button',{name:'Сначала'}).click();
 for(const list of [false,true]){
 if(list)await p.getByRole('button',{name:'Показать список'}).click();
 for(const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080]]){
 await p.setViewportSize({width,height});
 for(const t of [0,3,6,9,12,15,18,21,24,27,30,33,36,39,42]){
 await p.locator('input[type=range]').fill(String(t));
 await p.evaluate(()=>scrollTo(0,0));
 const boxes=await p.locator('.reader,.ledger .staff button').evaluateAll(bs=>bs.map(b=>{
 const a=b.getBoundingClientRect(),c=b.closest('.stage')?b.parentElement.querySelector('span').getBoundingClientRect():a;
 return Math.max(a.bottom,c.bottom);
 }));
 if(boxes.length!==20)throw Error('agent count');
 rows.push({view:list?'Список':'Офис',width,height,t,visible:boxes.filter(y=>y<=height).length,scroll:Math.max(0,Math.ceil(Math.max(...boxes)-height))});
 }
 }
 }
}finally{await browser.close()}
writeFileSync(dir+'/layout.json',JSON.stringify(rows,null,2));
console.log(rows.filter(r=>!r.t));
const events=JSON.parse(readFileSync('scenarios/codex-review.json','utf8'));
const msg=events.filter(e=>e[3]==='sendmessage');
const stats={duration:events.at(-1)[0],delegations:events.length-msg.length,messages:msg.length,peer:msg.filter(e=>e[1]&&e[2]).length,links:new Set(msg.map(e=>e.slice(1,3).join('-'))).size,peak:Math.max(...events.map(([t])=>events.filter(([s])=>s>=t&&s<t+10).length)),switches:events.slice(1).filter((e,i)=>events[i][1]!==e[1]).length};
console.log(stats);writeFileSync(dir+'/trace.json',JSON.stringify(stats,null,2));
