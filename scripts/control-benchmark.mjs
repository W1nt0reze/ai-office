import {chromium,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='output/benchmark';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
const checks=[];
try{
 for(const list of [false,true]){
 for(const useAlert of [false,true]){
 for(const task of ['Запрос','Блокировка','Файл']){
 await p.goto(pathToFileURL('docs/index.html').href);await p.reload();
 await p.getByRole('button',{name:'Сначала'}).click();
 if(list)await p.getByRole('button',{name:'Показать список'}).click();
 const actions=[];
 const press=async b=>{actions.push((await b.innerText()).replace(/\s+/g,' '));await b.click()};
 const heading=p.locator('.lib-heading,.chat-name');
 const alerts=p.locator('.signals button');
 if(task==='Файл'){
 await p.locator('input[type=range]').fill('26');
 await press(useAlert?alerts.filter({hasText:'Ошибка проверки'}):heading.filter({hasText:'Каталог книг'}));
 if(!useAlert)await press(p.locator('aside button').filter({hasText:'Открыть catalog-preview.html'}));
 await expect(p.locator('aside article b')).toContainText('catalog-preview.html · v3');
 }else{
 await press((useAlert?alerts:heading).filter({hasText:task==='Запрос'?'Нужен ответ':'Заблокировано'}));
 if(task==='Блокировка')await press(p.locator('aside button').filter({hasText:'Причина блокировки'}));
 await expect(p.locator('aside')).toContainText(task==='Запрос'?'спрашивает':'ISBN');
 }
 checks.push({view:list?'Список':'Офис',task,useAlert,actions});
 }
 }
 }
}finally{await browser.close()}
writeFileSync(dir+'/controls.json',JSON.stringify(checks,null,2));
console.log(checks.length);
