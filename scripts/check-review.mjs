import {chromium,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({...(process.env.CI?{}:{channel:'msedge'}),headless:true});
try{
 const url=process.argv[2];
 const page=await browser.newPage({offline:!url,viewport:{width:1369,height:920}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 page.on('request',r=>{if(!r.url().startsWith('file:')&&r.url()!==url)errors.push(r.url())});
 await page.goto(url||pathToFileURL('output/review/ИИ-офис.html').href);
 await expect(page.locator('.reader')).toHaveCount(20);
 await expect(page.locator('.study')).toHaveCSS('background-color','rgb(37, 29, 26)');
 await expect(page.locator('.stacks')).toHaveCSS('display','grid');
 await expect(page.locator('.reader').first()).toHaveCSS('position','absolute');
 for(const width of [1369,390]){
   await page.setViewportSize({width,height:920});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
   expect(await page.locator('.reader').evaluateAll(nodes=>nodes.every(el=>{
     const a=el.getBoundingClientRect(),b=el.closest('.stage').getBoundingClientRect();
     return b.width>280&&a.top>=b.top&&a.bottom<=b.bottom&&a.left>=b.left&&a.right<=b.right;
   }))).toBe(true);
   await page.screenshot({path:'output/demo-'+width+'.png'});
 }
 await page.locator('.signals .failed').click();
 await expect(page.locator('aside')).toBeVisible();
 await expect(page.locator('aside')).toContainText('ISBN');
 await page.setViewportSize({width:1369,height:920});
 const click=name=>page.getByRole('button',{name}).first().click();
 await click('Показать список');await click('Показать офис');
 await page.locator('input[type=range]').fill('26');
 await click('Ошибка проверки · Каталог v3');
 await expect(page.locator('aside')).toContainText('Проверка не пройдена');
 await click('Пробное исследование');await click('Согласен участвовать');await click('Начать задание');
 await expect(page.locator('.reader')).toHaveCount(8);
 await click(/Запись Codex/);await click('Пауза');await click('Далее');
 await expect(page.locator('main')).toContainText('2 из 20');
 const range=page.getByRole('slider',{name:'Номер события'});
 await expect(page.locator('.trace-desk')).toHaveCount(6);
 await range.fill('4');
 await expect(page.locator('.trace-caption')).toContainText('Диагностика → Вёрстка');
 await expect(page.locator('.trace-head')).toContainText('В работе 3 из 5');
 await page.screenshot({path:'output/review-desktop.png'});
 const late=[];
 for(let i=1;i<=20;i++){
  await range.fill(String(i));
  if(await page.locator('.trace-caption.late').count())late.push(i);
 }
 expect(late).toEqual([12,15,17]);
 await expect(page.locator('.trace-head')).toContainText('В работе 0 из 5');
 await click('Сначала');
 await expect(range).toHaveValue('1');
 await click('Пауза');
 await range.fill('15');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await page.screenshot({path:'output/review-check.png'});
 await click('Разработка FitLog AI');
 await expect(page.locator('.trace-desk')).toHaveCount(4);
 await expect(range).toHaveAttribute('max','21');
 await range.fill('11');
 await expect(page.locator('.trace-head')).toContainText('В работе 3 из 3');
 await expect(page.locator('.fit-links a').first()).toHaveAttribute('href','https://w1nt0reze.github.io/fitlog-ai/');
 await range.fill('21');
 await expect(page.locator('.trace-head')).toContainText('В работе 0 из 3');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await page.locator('a[href="#compare"]').click();
 for(let i=0;i<4;i++){
   await page.locator('.trial select').selectOption(String(i));
   for(let j=0;j<4;j++){
     await click('Начать пробу');
     const q=j^(i>=2?1:0);
     const who=['Три','Два','Телефон','Тесты'][q];
     await page.locator('.trial-options button').filter({hasText:who}).click();
   }
   await expect(page.locator('.trial p').filter({hasText:'2 из 2 верно'})).toHaveCount(2);
   await click('Попробовать другой порядок');
 }
 expect(errors).toHaveLength(0);
 console.log(url||'Offline OK');
}finally{await browser.close()}
