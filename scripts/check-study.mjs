import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({...(process.env.CI?{}:{channel:'msedge'}),headless:true});
try {
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.setDefaultTimeout(10000);
 p.on('pageerror',console.error);
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.goto('http://127.0.0.1:5173/#/study');
 const click=name=>p.getByRole('button',{name}).first().click();
 await expect(p.locator('.staff button')).toHaveCount(20);
 await click('Сначала');
 await expect(p.locator('.owner').first()).toHaveText('Лея');
 await click('Следующая передача');
 await expect(p.locator('.owner').first()).toHaveText('Ника');
 await expect(p.locator('aside')).toContainText('Исполнитель · Ника');
 await expect(p.locator('.parcel')).toHaveCount(1);
 await p.locator('.handoffs button').nth(4).click();
 await expect(p.locator('.owner').first()).toHaveText('Ева');
 await p.locator('.reader').nth(2).click();
 await expect(p.locator('aside')).toContainText('Саша · Мастерская');
 await click('Сначала');
 await click('Продолжить');
 await expect(p.locator('.walking')).toHaveCount(1);
 await click('Пауза');
 await p.locator('input[type=range]').fill('2.5');
 await expect(p.locator('.lib-tools small')).toHaveText('2 / 42 с');
 await p.locator('.lib-heading').first().click();
 await p.evaluate(()=>window.scrollTo(0,0));
 await p.screenshot({path:'output/library.png'});
 for(const width of [390,1280,1440]){
   await p.setViewportSize({width,height:900});
   expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
 await click(/Заблокировано/);
 await click(/Причина блокировки/);
 await expect(p.locator('aside')).toContainText('ISBN');
 await p.screenshot({path:'output/study-demo.png'});
 await click('Показать список');
 await expect(p.locator('.ledger .staff button')).toHaveCount(20);
 const slider=p.locator('input[type=range]');
 await slider.fill('26');
 await click('Ошибка проверки · Каталог v3');
 await expect(p.locator('aside')).toContainText('Проверка не пройдена');
 await slider.fill('35');
 await expect(p.locator('aside')).toContainText('Завершено');
 await expect(p.locator('aside')).toContainText('Не проверено');
 await expect(p.locator('aside')).toContainText('v4');
 await click('Показать офис');
 await expect(p.locator('.owner').first()).toHaveText('Ян');
 await slider.fill('37');
 await expect(p.locator('aside')).toContainText('Проверка пройдена');
 await slider.fill('26');
 await expect(p.locator('aside')).toContainText('v3');
 await expect(p.locator('aside')).toContainText('Проверка не пройдена');
 await slider.fill('0');
 await expect(p.locator('.signals button')).toHaveCount(3);
 await click('Начать исследование');
 for(let code=1;code<=4;code++){
  await click('Согласен участвовать');
  for(let block=0;block<2;block++){
   const b=(code>2)!==Boolean(block);
   await click('Начать задание');
   await expect(p.locator('.reader,.ledger .staff button')).toHaveCount(8);
   await expect(p.locator('.signals')).toHaveCount(0);
   await expect(p.getByRole('button',{name:'Пропустить'})).toBeDisabled();
   await expect(p.getByRole('button',{name:'Пропустить'})).toBeEnabled({timeout:10000});
   await p.locator('.lib-heading,.chat-name').filter({hasText:b?'Фильтры':'Поиск'}).click();
   await click('Выбрать эту задачу');
   await click('Начать задание');
   await click(b?/Лев/:/Ира/);
   await click(/Открыть/);
   for(const [k,v] of ['Завершено',b?'Свежие данные':'Нет свежих данных','Не проверено'].entries()) await p.locator('select').nth(k).selectOption({label:v});
   await click('Ответить');
   await click('Начать задание');
   await expect(p.locator('.publication')).toContainText('v2',{timeout:10000});
   await click(b?/Борис/:/Иван/);
   await click(/Открыть/);
   await click(b?'Проверка не пройдена':'Проверка пройдена');
   await click('6');
  }
  const session=JSON.parse(decodeURIComponent((await p.locator('a[download]').getAttribute('href')).split(',')[1]));
  expect(session.rows).toHaveLength(6);
  expect(session.rows.every(r=>r.correct)).toBe(true);
  expect(session.practice).toBe(true);
  expect(session.rows[0].view).not.toBe(session.rows[3].view);
  console.log(session.order,'OK');
  await click('Следующий участник');
 }
} finally {await browser.close()}
