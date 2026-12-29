import {chromium,expect} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const dir='output/screencast';
mkdirSync(dir,{recursive:true});
const film=process.argv.includes('--film');
const browser=await chromium.launch({channel:'msedge'});
const size={width:1600,height:1000};
const p=await browser.newPage({viewport:size,offline:false,...(film?{recordVideo:{dir,size}}:{})});
p.setDefaultTimeout(5000);
const names=['Лея','Иван','Саша','Ира','Вера','Лев','Марк','Ева','Олег','Аня','Ника','Ян','Дима','Лиза','Борис','Пётр','Рита','Кира','Вадим','Артём'];
const tasks=['Журнал','Статистика','Импорт','Мобильная версия'];
const actions=['Верстает форму','Изучает код','Проверяет ввод','Читает описание','Пишет тесты'];
let count=10,selected='c0',alerts=false,moves=[],socket;
function send(){
 const now=Date.now()/1000;
 const items=tasks.flatMap((title,k)=>{
 const ids=names.slice(k*5,Math.min(count,k*5+5)).map((_,j)=>String(k*5+j));
 if(!ids.length)return [];
 const root='c'+k;
 const base={project:'FitLog',updated:now,at:now,activity:'build',status:'running'};
 return [{...base,id:root,title,agents:ids},...ids.map((id,j)=>({...base,id,parent:root,title:names[+id],agents:[],activity:['build','research','validate','research','validate'][j],action:actions[j],status:alerts&&id==='6'?'waiting':alerts&&id==='12'?'error':'running'}))];
 });
 const question=selected==='6'?'Считать неделю с понедельника или за последние семь дней?':selected==='12'?'Импорт остановлен. В строке 42 пропущена дата тренировки.':'Проверить дневник тренировок FitLog.';
 socket.send(JSON.stringify({items,selected,transfers:moves,events:[{at:now,label:question}],question,answer:''}));
}
await p.route('http://localhost:5173/**',r=>r.fulfill({path:resolve('apps/web/dist'+(new URL(r.request().url()).pathname==='/'?'/index.html':new URL(r.request().url()).pathname))}));
await p.route('http://localhost:5173/replay.html',r=>r.fulfill({path:resolve('docs/index.html')}));
await p.route('https://fonts.googleapis.com/**',r=>r.abort());
await p.routeWebSocket('**/api/v1/codex/watch',ws=>{socket=ws;ws.onMessage(s=>{selected=s||'c0';send()});send()});
const pause=ms=>p.waitForTimeout(ms);
async function caption(label){
 await p.evaluate(label=>{
 let bar=document.getElementById('subtitle');
 if(!bar){
 bar=document.createElement('div');bar.id='subtitle';
 bar.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:9999;background:#191511;color:#fff4d8;border-top:3px solid #e8ab57;font:600 24px Segoe UI;padding:16px 3%;pointer-events:none;text-align:center';
 document.body.append(bar)}
 bar.textContent=label;
 },label)
}
const checks=[];
setInterval(()=>{if(socket&&!p.isClosed()&&p.url().includes('#/live'))socket.send(JSON.stringify({pulse:true}))},5000).unref();
try{
 await p.goto('http://localhost:5173/#/live');
 await expect(p.locator(".occupant")).toHaveCount(12);
 for(count of [10,15,20]){
 send();
 await expect(p.locator('.occupant')).toHaveCount(count+count/5);
 await caption('ИИ-офис   /   Синтетический сценарий FitLog     •     '+count+' агентов и '+count/5+' чата с координаторами');
 await pause(film?3400:300);
 if(film&&count>10){
   await p.locator('.bay').last().evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'center'}));
   await pause(2400);
   await p.evaluate(()=>scrollTo({top:0,behavior:'smooth'}));
   await pause(1000);
 }
 await p.screenshot({path:dir+'/'+count+'.png'});
 if(!film){
 for(const width of [390,1280,1600]){
 await p.setViewportSize({width,height:1000});
 const metrics=await p.evaluate(()=>{const a=[...document.querySelectorAll('[data-seat]')].filter(e=>!e.dataset.seat.startsWith('c'));
 return {visible:a.filter(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}).length,overflow:document.documentElement.scrollWidth-innerWidth}});
 checks.push({count,width,...metrics});
 for(let i=0;i<count;i++){
 const seat=p.locator('[data-seat="'+i+'"]');
 await seat.click();await expect(p.locator('.watch-detail h2').first()).toHaveText(names[i]);await expect(seat).toHaveAttribute('aria-pressed','true');
 }
 await p.evaluate(()=>scrollTo(0,0));
 }
 }
 }
 alerts=true;send();
 await expect(p.locator('.urgent')).toHaveCount(2);
 await caption('Из 20 агентов двоим нужно внимание. Марк ждёт ответа, у Димы ошибка импорта.');
 await pause(film?4000:200);
 for(const [id,title] of [['6','Марк уточняет, за какой период считать статистику.'],['12','Дима нашёл причину сбоя. В строке 42 пропущена дата тренировки.']]){
 await p.locator('.urgent').filter({hasText:names[+id]}).click();
 await expect(p.locator('.watch-detail h2').first()).toHaveText(names[+id]);
 await caption(title);await pause(film?2700:200);
 if(film){
 await p.locator('[data-seat="'+id+'"]').evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'center'}));
 await pause(2000);await p.evaluate(()=>scrollTo({top:0,behavior:'smooth'}));await pause(900);
 }
 }
 alerts=false;selected='c0';send();await p.evaluate(()=>scrollTo(0,0));
 for(const [sender,target,kind,label] of [['c0','2','spawnagent','Координатор поручает Саше проверить ввод.'],['2','6','sendmessage','Саша передаёт Марку сообщение в соседний чат.']]){
 moves.unshift({sender,target,kind,at:Date.now()/1000,label});send();
 await expect(p.locator('.mail-route').first()).toBeAttached();
 await caption(label);await pause(film?4200:250);
 }
 if(!film)writeFileSync(dir+'/checks.json',JSON.stringify(checks,null,2));
 if(film){
 await caption('Проверено 135 выборов агентов на трёх размерах окна. Все 135 открыли нужную карточку.');
 await pause(4000);
 await p.goto('http://localhost:5173/replay.html#fitlog');
 await expect(p.locator('.trace-desk')).toHaveCount(4);
 await caption('Запись реального проекта FitLog AI   /   Три агента Codex и координатор');
 await pause(7400);
 await p.getByRole('slider').fill('11');
 await caption('На 252-й секунде все три агента работают параллельно.');
 await pause(3800);
 await p.getByRole('slider').fill('21');
 await caption('Работа завершена. Открываем готовый дневник прямо из библиотеки.');
 await pause(3200);
 await p.locator('a[href*="github.io/fitlog-ai"]').evaluate(a=>a.target='_self');
 await p.locator('a[href*="github.io/fitlog-ai"]').click();
 await expect(p.locator('#analyze')).toBeAttached();
 await caption('Результат   /   FitLog AI. В дневнике можно добавить тренировку и сравнить недели.');
 await pause(5000);
 }
 console.log(checks);
}finally{
 const video=p.video();await p.close();
 if(video) await video.saveAs(dir+'/office.webm');await browser.close();
}

