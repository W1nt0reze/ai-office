import {chromium} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
const dir='output/benchmark';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
const tasks=[
 ['Запрос','Открой задачу, где команда ждёт ответа человека.',/спрашивает/],
 ['Блокировка','Открой заблокированную задачу, затем перейди из неё к причине блокировки.',/ISBN/],
 ['Файл','Открой файл catalog-preview.html версии 3 в каталоге книг.',/catalog-preview\.html · v3\s*\n.*\n.*Не проверено/s]
];
const rows=[];
try{
for(const model of ['qwen3.5:4b']){
 for(const [kind,goal,pattern] of tasks){
 for(const list of (model.endsWith('4b')?[false,true]:[true,false])){
 await p.goto(pathToFileURL('docs/index.html').href);await p.reload();
 await p.getByRole('button',{name:'Сначала'}).click();
 if(list)await p.getByRole('button',{name:'Показать список'}).click();
 const row={model,kind,view:list?'Список':'Офис',steps:[],ok:false};
 rows.push(row);
 const start=Date.now();
 for(let i=0;i<4;i++){
 const controls=p.locator('.lib-heading,.chat-name,.staff button,aside button');
 const labels=await controls.evaluateAll(bs=>bs.map(b=>(b.getAttribute('aria-label')||b.innerText).replace(/\s+/g,' ')));
 const detail=await p.locator('aside').innerText();
 const prompt=goal+' Выбери одну следующую кнопку. Верни номер начиная с 1. Уже нажато: '+row.steps.map(s=>s.label).join(', ')+'\nПанель: '+detail+'\nКнопки:\n'+labels.map((v,k)=>(k+1)+' '+v).join('\n');
 const res=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',body:JSON.stringify({model,prompt,think:false,stream:false,format:{type:'object',properties:{button:{type:'integer'}},required:['button']},options:{temperature:0,seed:42,num_predict:32,num_ctx:2048}})});
 const out=await res.json();if(!res.ok)throw Error(out.error);
 const n=JSON.parse(out.response).button-1;
 row.steps.push({label:labels[n]??'Недопустимый номер',n:n+1,ms:Math.round(out.total_duration/1e6)});
 if(!labels[n])break;
 await controls.nth(n).click({timeout:4000});
 const panel=await p.locator('aside').innerText();
 row.ok=kind==='Файл'?await p.locator('aside article b').filter({hasText:'catalog-preview.html'}).count()>0:pattern.test(panel)&&(kind!=='Блокировка'||labels[n].includes('Причина блокировки'));
 if(row.ok)break;
 }
 row.ms=Date.now()-start;
 console.log(model,kind,row.view,row.ok,row.steps.map(s=>s.label));
 writeFileSync(dir+'/agents.json',JSON.stringify(rows,null,2));
 }
 }
}
}finally{await browser.close()}
