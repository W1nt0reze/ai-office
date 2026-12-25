import {chromium,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({...(process.env.CI?{}:{channel:'msedge'})});
try{
 const p=await browser.newPage({offline:true});
 p.setDefaultTimeout(10000);
 const click=name=>p.getByRole('button',{name}).first().click();
 const data=[];
 for(let code=1;code<=4;code++){
  await p.goto(pathToFileURL('output/participant.html').href);
  await p.getByRole('spinbutton').fill(String(code));
  await click('Согласен участвовать');
  for(let block=0;block<2;block++){
   const b=(code>2)!==Boolean(block);
   await click('Начать задание');
   await expect(p.locator('.signals')).toHaveCount(0);
   await expect(p.getByRole('button',{name:'Пропустить'})).toBeDisabled();
   await expect(p.getByRole('button',{name:'Пропустить'})).toBeEnabled({timeout:10000});
   await p.locator('.lib-heading,.chat-name').filter({hasText:b?'Фильтры':'Поиск'}).click();
   await click('Выбрать эту задачу');
   await click('Начать задание');
   await click(b?/Лев/:/Ира/);
   await click(/Открыть/);
   for(const [k,v] of ['Завершено',b?'Свежие данные':'Нет свежих данных','Не проверено'].entries()) await p.locator('select').nth(k).selectOption({label:v});
   await click('Ответить');
   await click('Начать задание');
   await expect(p.locator('.publication')).toContainText('v2',{timeout:10000});
   await click(b?/Борис/:/Иван/);
   await click(/Открыть/);
   await click(b?'Проверка не пройдена':'Проверка пройдена');
   await click('6');
  }
  const s=JSON.parse(decodeURIComponent((await p.locator('a[download]').getAttribute('href')).split(',')[1]));
  expect(s.rows.every(r=>r.correct)).toBe(true);
  expect(s.practice).toBe(false);
  expect(s.rows.every(r=>Number.isFinite(r.reaction)&&r.reaction>=0&&r.reaction<=r.seconds)).toBe(true);
  expect(s.rows.filter(r=>r.step!==2).every(r=>r.delayMs>=3000)).toBe(true);
  for(const r of s.rows)r.seconds=r.view==='Офис'?40:50;
  data.push(s,{...s,code:code+4});
 }
 await p.goto(pathToFileURL('research/report.html').href);
 const load=rows=>p.locator('#files').setInputFiles({name:'sessions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});
 await load([...data,data[0],{practice:true},{}]);
 await expect(p.locator('#out')).toContainText('Оба практических порога достигнуты');
 await expect(p.locator('#out')).toContainText('20,0%');
 await expect(p.locator('#out')).toContainText('[20,0 … 20,0]');
 await expect(p.locator('#out')).toContainText('Первая реакция');
 await load([{...data[0],protocol:1}]);
 await expect(p.locator('#out')).toContainText('Нет полных');
 data[0].rows[0].correct=false;
 data[1].rows[1].correct=false;
 await load(data);
 await expect(p.locator('#out')).toContainText('не подтверждена');
 await load([{practice:true}]);
 await expect(p.locator('#out')).toContainText('Нет полных');
 console.log('Offline study and report OK');
}finally{await browser.close()}
