import {chromium,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>console.log(e.message));
 await page.goto(readFileSync(process.argv[2],'utf8').trim());
 await expect(page.locator('.watch-list button').first()).toBeVisible();
 console.log('Codex connected');
 const tab=async name=>page.locator('.spine').getByText(name,{exact:true}).click();
 for(const name of ['Задачи','Агенты','Результаты','История','Настройки','Подключения']){
   await tab(name);
   await expect(page.locator('.watch header strong')).toHaveText(name);
 }
 await page.getByRole('button',{name:'Claude Code',exact:true}).click();
 await tab('Библиотека');
 await expect(page.locator('.watch-detail')).toContainText('Claude fixture');
 console.log('Claude fixture OK');
 await tab('Подключения');
 await page.getByRole('button',{name:'Ollama',exact:true}).click();
 await tab('Библиотека');
 await page.locator('.watch-list button').filter({hasText:'qwen3.5:4b'}).first().click();
 await page.getByLabel('Задача Ollama').fill('Return only the number 42.');
 await page.getByRole('button',{name:/Отправить · qwen3.5:4b/}).click();
 await expect(page.locator('.providers pre')).toContainText('42',{timeout:120000});
 console.log('Ollama generation OK');
 await tab('Исследование');
 await expect(page.locator('.reader')).toHaveCount(20);
 console.log('Demo OK');
}finally{await browser.close()}
