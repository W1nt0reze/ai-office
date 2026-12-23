import {chromium,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 const urls=[];
 page.on('websocket',s=>urls.push(s.url()));
 await page.goto('http://127.0.0.1:5173/#/runs');
 const status=page.getByRole('status');
 await expect(status).toHaveText('Сервер подключён');
 if(process.argv.includes('--run')){
   const child=spawn('.venv/Scripts/python.exe',['apps/api/agents.py'],{stdio:'inherit'});
   const exited=new Promise(resolve=>child.once('exit',resolve));
   await expect(page.locator('.live-grid article').first()).toContainText('В работе',{timeout:15000});
   expect(await exited).toBe(0);
 }
 await expect(page.locator('details')).toContainText('Ника → Ева');
 await expect(page.locator('details')).toContainText('Задача · Завершено');
 const count=await page.locator('details p').count();
 await page.context().setOffline(true);
 await expect(status).toContainText('Нет связи',{timeout:10000});
 await page.context().setOffline(false);
 await expect(status).toHaveText('Сервер подключён',{timeout:10000});
 expect(urls.at(-1)).toMatch(/after=[1-9]/);
 await expect(page.locator('details p')).toHaveCount(count);
 console.log('Resume OK',count);
 await page.screenshot({path:'output/live.png',fullPage:true});
}finally{await browser.close()}
