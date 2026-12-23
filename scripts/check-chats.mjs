import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 page.setDefaultTimeout(5000);
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 await page.goto('http://127.0.0.1:5173/#/live');
 await expect(page.getByRole('status')).toHaveText('Синхронизация включена');
 const list=page.locator('.watch-list button');
 console.log('Chats',await list.count());
 await expect(page.locator('.reading-floor')).toBeVisible();
 await expect(page.locator('.watch-event').first()).toBeVisible();
 await page.getByLabel('Состояние').selectOption('index');
 await list.first().click();
 await expect(page.locator('.watch-detail')).toContainText('недоступен');
 await page.getByText('Следить за активным чатом').click();
 await expect(page.locator('.reading-floor')).toBeVisible();
 await page.getByLabel('Состояние').selectOption('');
 for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
 await page.locator('.spine').getByText('История').click();
 await page.getByText('Отдельные запуски').click();
 await expect(page.locator('.live-task').first()).toBeVisible();
 console.log('Automatic tracking and runs OK');
}finally{await browser.close()}
