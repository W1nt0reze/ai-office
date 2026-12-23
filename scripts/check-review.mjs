import {chromium,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({channel:'msedge',headless:true});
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
 await expect(page.locator('.staff button')).toHaveCount(8);
 await click(/Запись Codex/);await click('Пауза');await click('Далее');
 await expect(page.locator('main')).toContainText('из 28');
 await page.screenshot({path:'output/review-check.png'});
 expect(errors).toHaveLength(0);
 console.log(url||'Offline OK');
}finally{await browser.close()}
