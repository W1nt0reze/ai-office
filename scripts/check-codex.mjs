import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());
 await page.goto('http://127.0.0.1:5173/#/runs');
 await expect(page.locator('.live-task')).toHaveCount(2);
 await expect(page.locator('pre')).toContainText('sum.py');
 await page.locator('.task-choice').last().click();
 await expect(page.locator('pre')).toHaveText('42');
 await expect(page.locator('details')).toContainText('Код 0');
 await page.screenshot({path:'output/codex-live.png',fullPage:true});
 const history=page.locator('select');
 await history.selectOption({index:2});
 await expect(page.locator('details')).toContainText('Файлы');
 await page.locator('input[type=range]').fill('0');
 await expect(page.locator('pre')).toHaveCount(0);
 await page.getByText('К потоку').click();
 await expect(page.locator('.live-task')).toHaveCount(2);
 console.log('Codex runs OK');
}finally{await browser.close()}
