import {chromium, expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const browser = await chromium.launch({channel: 'msedge', headless: true});
const page = await browser.newPage({viewport: {width: 1440, height: 1000}, deviceScaleFactor: 1});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const base = process.env.OFFICE_PREVIEW_URL ?? 'http://127.0.0.1:5173';
await mkdir('docs/design/screens', {recursive: true});
try {
  await page.goto(base, {waitUntil: 'domcontentloaded'});
  await expect(page.getByRole('heading', {name: 'Команда в работе'})).toBeVisible();
  await page.getByRole('navigation').getByRole('link', {name: 'Задачи', exact: true}).click();
  await page.getByPlaceholder('Поиск по названию задачи').fill('Сводный');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', {name: 'Сводный отчёт', exact: false}).first().click();
  await expect(page.getByLabel('Подробности задачи').getByRole('heading', {name: 'Сводный отчёт'})).toBeVisible();
  await page.getByRole('navigation').getByRole('link', {name: 'Результаты', exact: true}).click();
  await page.getByRole('button', {name: /summary.md.*Открыть результат/}).click();
  await expect(page.getByRole('dialog')).toContainText('Не проверено');
  await page.getByRole('button', {name: 'Закрыть результат'}).click();
  await page.getByRole('button', {name: 'В начало'}).click();
  await expect(page.getByRole('main')).toContainText('Результаты ещё не созданы');
  await page.getByLabel('Время сценария').fill('86');
  await page.getByRole('button', {name: /market-notes.md.*Открыть результат/}).click();
  await expect(page.getByRole('dialog')).toContainText('Версия 2');
  await expect(page.getByRole('dialog')).toContainText('Не проверено');
  await page.getByRole('button', {name: 'Закрыть результат'}).click();
  await page.getByLabel('Время сценария').fill('46');
  await page.getByRole('navigation').getByRole('link', {name: 'Задачи', exact: true}).click();
  await page.getByPlaceholder('Поиск по названию задачи').fill('');
  await page.getByRole('button', {name: 'Обзор рынка', exact: false}).first().click();
  const screens = [['office','/','Команда в работе'],['tasks','/tasks','Задачи'],['agents','/agents','Агенты'],['attention','/attention','Ваше внимание'],['results','/results','Результаты'],['events','/events','События'],['scenarios','/scenarios','Сценарии и проигрывание'],['settings','/settings','Настройки'],['blueprint','/blueprint','Карта экранов']];
  for (const theme of ['dark', 'light']) {
    if (await page.locator('html').getAttribute('data-theme') !== theme) await page.getByRole('button', {name: 'Переключить тему'}).click();
    for (const [name, path, heading] of screens) {
      await page.goto(`${base}/#${path}`, {waitUntil:'domcontentloaded'});
      await expect(page.getByRole('heading', {name: heading, exact:true, level:1})).toBeVisible();
      await page.screenshot({path:`docs/design/screens/${name}-${theme}.png`,fullPage:true});
    }
  }
  await page.setViewportSize({width:390,height:844});
  for (const [name,path] of screens) {
    await page.goto(`${base}/#${path}`, {waitUntil:'domcontentloaded'});
    await expect(page.locator('main')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) throw new Error(`Horizontal overflow on ${name} at 390px`);
  }
  await page.goto(`${base}/#/`,{waitUntil:'domcontentloaded'});
  await page.screenshot({path:'docs/design/screens/office-mobile.png',fullPage:true});
  if(errors.length) throw new Error(errors.join('\n'));
  console.log('PASS: navigation, search, task selection, preview, replay, 9 screens × 2 themes, mobile width; no page errors.');
} finally {await browser.close()}
