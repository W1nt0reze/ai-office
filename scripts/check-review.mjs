import {chromium,expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:960}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
 await page.goto(pathToFileURL('output/review/ИИ-офис.html').href);
 await expect(page.locator('.reader')).toHaveCount(20);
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
 console.log('Offline OK');
}finally{await browser.close()}
