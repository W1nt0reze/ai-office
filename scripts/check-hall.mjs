import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:950}});
 const now=Date.now()/1000;
 const items=Array.from({length:20},(_,i)=>{
   const j=i%5,root=i-j;
   return {id:String(i),parent:j?String(root):undefined,agents:j?[]:[1,2,3,4].map(n=>String(root+n)),project:'Демо',updated:now,at:now,
     title:j?['','Лея','Марк','Ева','Ян'][j]:['Каталог книг','Поиск по автору','Импорт данных','Сводка'][i/5],
     activity:['research','build','validate'][i%3],status:i===7?'waiting':i===18?'error':'running'};
 });
 const transfers=[{sender:'0',target:'3',at:now,kind:'spawnagent',label:'Назначена задача'},{sender:'6',target:'9',at:now,kind:'sendmessage',label:'Сообщение'}];
 await page.routeWebSocket('**/api/v1/codex/watch',ws=>{
   function send(selected){ws.send(JSON.stringify({items,transfers,selected,events:[],answer:'',question:'Синтетический сценарий · 20 участников'}))}
   ws.onMessage(id=>send(id||'0'));send('0');
 });
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 await page.goto('http://127.0.0.1:5173/#/live');
 await expect(page.locator('.occupant')).toHaveCount(20);
 await expect(page.locator('.mail-route')).toHaveCount(2);
 await page.locator('[data-seat="12"]').click();
 await expect(page.locator('[data-seat="12"]')).toHaveAttribute('aria-pressed','true');
 await page.screenshot({path:'output/hall-20.png',fullPage:true});
 for(const width of [390,1280,1440]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
 console.log('20 participants OK');
}finally{await browser.close()}
