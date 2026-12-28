import {chromium, expect} from '@playwright/test';
import {pathToFileURL} from 'node:url';

const browser = await chromium.launch(process.env.CI ? {} : {channel: 'msedge'});
try {
  const page = await browser.newPage({offline: true});
  await page.goto(pathToFileURL('docs/index.html').href);
  await page.getByRole('button', {name: 'Сначала'}).click();
  const failures = [];
  for (const [width, height] of [[1280,720], [1366,768], [1440,900], [1920,1080], [390,844]]) {
    await page.setViewportSize({width, height});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('input[type=range]').fill('37.2');
    const readers = page.locator('.reader');
    await expect(readers).toHaveCount(20);
    const result = await readers.evaluateAll(elements => {
      function fits(el) {
        if (!el || !el.checkVisibility({opacityProperty:true, visibilityProperty:true})) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 &&
          r.right <= innerWidth && r.bottom <= innerHeight;
      }
      const visible = elements.filter(el => fits(el.querySelector('canvas')) &&
        fits(el.parentElement.querySelector('span'))).length;
      const reachable=elements.filter(el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }).length;
      return {visible, reachable, overflow: document.documentElement.scrollWidth - innerWidth};
    });
    const label = `${width}×${height}: ${result.visible}/20 visible, overflow ${result.overflow}px`;
    console.log(label);
    if (result.overflow > 0 || (width >= 1280 && (result.visible !== 20 || result.reachable !== 20))) failures.push(label);
  }
  await page.locator('input[type=range]').fill('0');
  await page.getByRole('button', {name: /Заблокировано · Сводка/}).click();
  const details = page.locator('aside');
  await details.getByRole('button', {name: /Причина блокировки/}).click();
  await expect(details).toContainText('ISBN');
  expect(failures).toEqual([]);
} finally {
  await browser.close();
}
