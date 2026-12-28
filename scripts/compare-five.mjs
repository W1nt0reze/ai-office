import {chromium} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
const path='research/codex-five/';
const browser=await chromium.launch(process.env.CI?{}:{channel:'msedge'});
const p=await browser.newPage({offline:true});
const rows=[];
try{
 for(const version of ['before','after']){
 const html=version==='before'?execFileSync('git',['show','7dbfbdc:docs/index.html'],{encoding:'utf8'}):readFileSync('docs/index.html','utf8');
 await p.setContent(html);
 await p.getByRole('button',{name:'Сначала'}).click();
 for(const view of ['office','list']){
 if(view==='list')await p.getByRole('button',{name:'Показать список'}).click();
 for(const [w,h] of [[1280,720],[1366,768],[1440,900],[1920,1080]]){
 await p.setViewportSize({width:w,height:h});
 for(const t of [...Array.from({length:15},(_,i)=>i*3),26,37.2]){
 await p.locator('input[type=range]').fill(String(t));
 await p.evaluate(()=>scrollTo(0,0));
 const result=await p.locator('.reader,.ledger .staff button').evaluateAll(nodes=>{
 const rects=nodes.map(b=>[b,...(b.closest('.stage')?[b.parentElement.querySelector('span')]:[])].map(el=>{
 const {top,left,right,bottom,width,height}=el.getBoundingClientRect();
 return {bottom,ok:el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&width>0&&height>0&&left>=0&&right<=innerWidth&&top>=0&&bottom<=innerHeight}
 }));
 if(nodes.length!==20)throw Error('agent count');
 return {clickable:nodes.filter(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).length,visible:rects.filter(a=>a.every(r=>r.ok)).length,scroll:Math.max(0,Math.ceil(Math.max(...rects.flat().map(r=>r.bottom))-innerHeight))};
 });
 rows.push({version,view,w,h,t,...result});
 if(t===0&&w===1280&&view==='office')await p.screenshot({path:path+version+'.png'});
 }
 }
 }
 }
}finally{await browser.close()}
writeFileSync(path+'comparison.json',JSON.stringify(rows,null,2));
for(const key of new Set(rows.map(r=>[r.version,r.view,r.w].join(' ')))){
 const a=rows.filter(r=>[r.version,r.view,r.w].join(' ')===key);
 console.log(key,Math.min(...a.map(r=>r.visible)),Math.max(...a.map(r=>r.scroll)));
}
