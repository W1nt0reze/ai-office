import {chromium,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>console.log(e.message));
 await page.goto(readFileSync(process.argv[2],'utf8').trim());
 await expect(page.locator('.watch-list button').first()).toBeVisible();
 console.log('Codex connected');
 await page.getByRole('button',{name:'Claude Code',exact:true}).click();
 await expect(page.locator('.watch-detail')).toContainText('Claude fixture');
 console.log('Claude fixture OK');
 await page.getByRole('button',{name:'Ollama',exact:true}).click();
 await page.locator('.watch-list button').filter({hasText:'qwen3.5:4b'}).first().click();
 await page.getByLabel('Задача Ollama').fill('Return only the number 42.');
 await page.getByRole('button',{name:/Отправить · qwen3.5:4b/}).click();
 await expect(page.locator('.providers pre')).toContainText('42',{timeout:120000});
 console.log('Ollama generation OK');
 await page.getByRole('link',{name:/Библиотека/}).click();
 await expect(page.locator('.reader')).toHaveCount(20);
 console.log('Demo OK');
}finally{await browser.close()}
