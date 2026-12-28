import {readFileSync,writeFileSync} from 'node:fs';
const dir='research/codex-five/';
const read=name=>JSON.parse(readFileSync(dir+name+'.json','utf8'));
const events=read('events'),data=read('comparison');
const names=['Координатор','Диагностика','Вёрстка','Автотест','Методика','Приёмка'];
const base=Date.parse(events[0][0]);
const end=Date.parse(events.at(-1)[0])-base;
const fmt=n=>(n/1000).toFixed(1).replace('.',',');
const active=new Set(),counts=[0,0,0,0,0];
let prev=0,late=0;
const lines=events.map(([stamp,a,b,k])=>{
 const t=Date.parse(stamp)-base;
 counts[active.size]+=t-prev;prev=t;
 const idle=k==='send'&&b&&!active.has(b);
 if(idle)late++;
 if(k==='start')active.add(b);
 if(k==='finish')active.delete(a);
 return '<tr><td>'+fmt(t)+'</td><td>'+names[a]+'</td><td>'+({start:'Поручение',finish:'Завершение',send:idle?'Попытка после завершения адресата':'Сообщение'})[k]+'</td><td>'+names[b]+'</td></tr>';
}).join('');
const chart=names.slice(1).map((name,i)=>{
 const start=Date.parse(events.find(e=>e[2]===i+1&&e[3]==='start')[0])-base;
 const stop=Date.parse(events.find(e=>e[1]===i+1&&e[3]==='finish')[0])-base;
 return '<div class="row">'+name+'<div class="track"><div style="margin-left:'+100*start/end+'%;width:'+100*(stop-start)/end+'%"></div></div>'+fmt(stop-start)+' с</div>';
}).join('');
const table=[1280,1366,1440,1920].map(w=>{
 const rows=data.filter(x=>x.w===w);
 const cell=(view,key)=>['before','after'].map(version=>{const a=rows.filter(x=>x.version===version&&x.view===view);return (key==='scroll'?Math.max:Math.min)(...a.map(r=>r[key]))}).join(' → ');
 return '<tr><td>'+w+' × '+rows[0].h+'</td><td>'+cell('office','visible')+'</td><td>'+cell('list','visible')+'</td><td>'+cell('office','scroll')+'</td><td>'+cell('office','clickable')+'</td></tr>';
}).join('');
const img=v=>'data:image/png;base64,'+readFileSync(dir+v+'.png').toString('base64');
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Пять агентов Codex · ИИ-офис</title>
<style>body{max-width:920px;margin:4% auto;padding:0 4%;background:#fbf4e5;color:#38251e;font:17px/1.5 system-ui}h1,h2{font-family:Georgia;line-height:1.13}h1{font-size:clamp(32px,5vw,52px)}h2{margin-top:36px}b,a{color:#24584c}button{background:#285544;color:white;border:0;padding:10px;cursor:pointer}img{width:100%;margin-top:10px}.row{display:grid;grid-template-columns:115px 1fr 64px;gap:12px;align-items:center;font-size:15px;margin-top:8px}.track{background:#eadcc6}.track div{height:20px;background:#316454}.row:nth-child(even) .track div{background:#934638}table{width:100%;border-collapse:collapse;font-size:15px}th,td{text-align:left;padding:9px;border-bottom:1px solid #d5c6ae}section{overflow:auto}summary{cursor:pointer}small{display:block;margin:10px 0}@media print{body{font-size:12px}button{display:none}tr{break-inside:avoid}h2{break-after:avoid}}</style>
<b>ИИ-ОФИС &nbsp; / &nbsp; 28 ДЕКАБРЯ 2026</b>
<h1>Пять агентов Codex исправляют одну проблему</h1>
<p>На ноутбуке с окном 1280 × 720 нижний ряд библиотеки уходил за край экрана. До правки полностью помещались 10 персонажей с подписями. После правки видны все 20. При проверке обнаружилась и вторая проблема — во время передачи задания один персонаж перекрывал другого.</p>
<button onclick="shot.src=before.src">До правки</button> <button onclick="shot.src=after.src">После правки</button> <button onclick="print()">Печать</button>
<img id="shot" alt="Библиотека при 1280 × 720"><div hidden><img id="before" src="${img('before')}"><img id="after" src="${img('after')}"></div><script>shot.src=after.src</script>
<h2>Как распределилась работа</h2>
<p>Координатор запустил пять отдельных агентов. От первого поручения до последнего завершения прошло <b>${fmt(end)} с</b>. Минимум два агента имели открытые задания в течение ${fmt(counts.slice(2).reduce((a,b)=>a+b))} с, три — ${fmt(counts[3])} с. Полосы показывают время жизни заданий, включая ожидание. Сборка, окончательная доработка траектории и публикация координатором в это время не входят.</p>
${chart}
<p>Диагностика передала разработчику размеры шапки и величину обрезки. Автотест воспроизвёл дефект до правки. Разработчик уменьшил вертикальные отступы в обоих представлениях. Рецензент и приёмщик независимо обнаружили перекрытие Веры и Олега. Координатор поднял траекторию движения и конверт с 10% до 28% высоты комнаты и повторил проверку.</p>
<p>Зафиксировано 10 вызовов отправки сообщений. Из пяти обращений между помощниками ${late} пришлись на время после окончания задания получателя. В двух случаях адресат ещё работал. Это аргумент в пользу отдельной отметки о доступности исполнителя. Вызов отправки не доказывает прочтение сообщения.</p>
<details><summary>Журнал 20 событий · время от старта в секундах</summary><section><table><tr><th>Секунды</th><th>Откуда</th><th>Событие</th><th>Кому</th></tr>${lines}</table></section></details>
<h2>Что изменилось на экране</h2>
<p>В таблице слева от стрелки исходное значение, справа — итоговое. Приведены минимальные количества и максимальная необходимая прокрутка по 17 кадрам каждого размера.</p>
<section><table><tr><th>Окно</th><th>Офис, видно</th><th>Список, видно</th><th>Офис, прокрутка (px)</th><th>Доступные центры кнопок в офисе</th></tr>${table}</table></section>
<p>На отметке 37,2 с проверка в окне 1440 × 900 до исправления насчитала 20 персонажей в границах окна, но только 19 центров кнопок принимали нажатие. После изменения траектории доступны все 20. Для телефонов проверены отсутствие горизонтальной прокрутки и переход к причине блокировки при 390 × 844.</p>
<h2>Методика и ограничения</h2>
<p>Edge и Playwright, Windows. Две версии × два представления × четыре размера × 17 моментов = ${data.length} измерений. Сценарий из четырёх чатов остановлен на 0–42 с с шагом 3 с, дополнительно на 26 и 37,2 с. Окно прокручено к началу. Проверены границы кнопки и подписи, а также попадание в центр кнопки через elementFromPoint. Прокрутка — расстояние от края окна до нижней границы последнего элемента.</p>
<p>Пять агентов меняли код. Двадцать персонажей на экране принадлежат синтетическому сценарию. Измерения характеризуют конкретную версию демо. Они не показывают, насколько быстрее человек понимает состояние команды. Повторные кадры не являются независимыми участниками исследования.</p>
<a href="https://github.com/W1nt0reze/ai-office/tree/main/research/codex-five">Данные, снимки и инструкции по воспроизведению</a></html>`;
writeFileSync('docs/five.html',html);
console.log(counts,late);
