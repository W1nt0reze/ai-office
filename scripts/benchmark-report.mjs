import {readFileSync,writeFileSync} from 'node:fs';
const dir='output/benchmark/';
const read=f=>JSON.parse(readFileSync(dir+f+'.json','utf8'));
const rows=read('agents'),layout=read('layout'),t=read('trace');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const table=(heads,lines)=>'<table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+lines.map(l=>'<tr>'+l.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const groups=[...new Set(layout.map(x=>x.width))].map(w=>['Офис','Список'].map(view=>layout.filter(x=>x.view===view&&x.width===w)));
const avg=(a,k)=>Math.round(10*a.reduce((sum,r)=>sum+r[k],0)/a.length)/10;
const fmt=x=>String(x).replace('.',',');
const lines=groups.map(([o,l])=>[o[0].width+' × '+o[0].height,avg(o,'visible'),avg(l,'visible'),avg(o,'scroll'),avg(l,'scroll')]);
const controls=read('controls');
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><title>ИИ-офис · Технический эксперимент</title>
<style>body{font:16px/1.5 system-ui;background:#f6efdf;color:#392d25;margin:3% auto;padding:0 4%;max-width:980px}h1,h2{font-family:Georgia;color:#542e24;line-height:1.15}h1{font-size:38px}h2{margin-top:32px}strong,small{color:#245747}table{width:100%;border-collapse:collapse;background:#fffbef;font-size:14px}th,td{text-align:left;padding:8px;border-bottom:1px solid #d5c6ae}th{background:#324f42;color:white}section{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}article{padding:14px;background:#fffaf0;border-top:4px solid #925035}b{display:block;font: bold 28px Georgia}button{float:right;padding:8px}@media print{button{display:none}body{font-size:12px;padding:0;background:white}th{color:black}table{font-size:11px}tr,h2{break-inside:avoid}h2{break-after:avoid}.page{break-before:page}}@media(max-width:680px){section{grid-template-columns:1fr 1fr}table{font-size:11px}td,th{padding:3px}}</style>
<button onclick="print()">Сохранить в PDF</button><small>ИИ-ОФИС / ТЕХНИЧЕСКИЙ ЭКСПЕРИМЕНТ</small>
<h1>Как следить за параллельной работой агентов</h1>
<p>Разбор одной записи Codex, измерение размещения 20 агентов в браузере и проверка маршрутов локальной моделью. Каждый опыт отвечает на отдельный вопрос. Люди в этих опытах не участвовали.</p>
<h2>1. Сколько взаимодействий приходится отслеживать?</h2>
<p>В обезличенной записи проекта scenarios/codex-review.json координатор подключает трёх агентов. Роли в демонстрации — события, интерфейс и тесты. Анализ использует только время, отправителя, получателя и тип события.</p>
<section><article><b>${fmt(t.duration)} с</b>длина записи</article><article><b>${t.delegations}</b>делегирования</article><article><b>${t.messages}</b>сообщений</article><article><b>${t.peer}</b>между помощниками</article></section>
<p>За минуту происходило в среднем ${fmt(Math.round((t.messages+t.delegations)*600/t.duration)/10)} событий. В наиболее плотном десятисекундном окне их было ${t.peak}. Доля сообщений между помощниками — ${Math.round(100*t.peer/t.messages)}%. Одного журнала прямых контактов координатора было бы недостаточно для просмотра этой части переписки.</p>
<p><strong>Условная оценка.</strong> Если сообщения доступны только у отправителя и читать их по порядку, потребуется ${t.switches} переходов между отправителями, включая назначения. При цене перехода 0,5 / 1 / 2 с это ${[.5,1,2].map(n=>fmt(n*t.switches)).join(' / ')} с навигации. Это иллюстрация для раздельных чатов. Общий список тоже может убрать эти переходы. Фактических замеров времени человека нет.</p>
<h2>2. Сколько агентов видно сразу?</h2>
<p>Playwright открыл локальную демоверсию docs/index.html в Edge. В каждом окне измерены 15 состояний от 0 до 42 с с шагом 3 с. Всего ${layout.length} замеров геометрии. Для библиотеки учитывается нижняя граница персонажа и подписи, для списка — строки агента. Прокрутка показывает расстояние до нижней границы последнего участника в CSS-пикселях.</p>
${table(['Окно','Офис, видно','Список, видно','Офис, прокрутка','Список, прокрутка'],lines)}
<p>При 1440 × 900 библиотека показывает ещё ${lines[2][1]-lines[2][2]} агентов. При 1366 × 768 разница составляет ${lines[1][1]-lines[1][2]}. Уместно проверить компактную компоновку на ноутбуках. Видимость подписи не гарантирует, что человек заметит ошибку. В списке дополнительно показан текст роли. Повторные кадры не являются независимыми наблюдениями.</p>
<h2 class="page">3. Может ли агент найти нужный объект?</h2>
<p>В начале сценария четыре чата и 20 агентов. Модель получает текст задачи, подписи кнопок и содержимое боковой панели. Она выбирает номер кнопки, Playwright выполняет клик и возвращает обновлённый текст. Панель предупреждений, история и перемотка исключены из доступных действий. Доступны и элементы ниже границы окна. Изображение модели не передавалось.</p>
<p>Критерии успеха — открыть вопрос, перейти от заблокированной задачи к причине с упоминанием ISBN, открыть содержимое catalog-preview.html. На маршрут даётся до четырёх выборов кнопок. Для каждого сочетания выполнена одна попытка прохождения, температура 0, seed 42. Qwen3.5 4B всегда начинала с офиса. Порядок не сбалансирован.</p>
${table(['Модель','Задание','Вид','Выборы кнопок','Итог'],rows.map(r=>[r.model,r.kind,r.view,r.steps.map(s=>s.label).join(' → '),r.ok?'Успех':'Не пройдено']))}
<p>${['Офис','Список'].map(view=>{const a=rows.filter(r=>r.view===view);return view+' — '+a.filter(r=>r.ok).length+' из '+a.length+' успешно, всего выборов '+a.reduce((n,r)=>n+r.steps.length,0)}).join('. ')}. Задержка генерации зависит от загрузки модели и оборудования. Она исключена из сравнения интерфейсов.</p>
<h2>4. Проверка обходных путей</h2>
<p>Контрольный скрипт Playwright с известным маршрутом выполнил ${controls.length} проверок. Во всех случаях проверялось содержимое открытой панели. Первые две задачи запускались в начале записи, файл — на 26-й секунде при ошибке проверки. Установка времени и выбор интерфейса в число кликов не входят.</p>
${table(['Вид','Задача','Через интерфейс','Через предупреждение'],controls.filter(c=>!c.useAlert).map(c=>[c.view,c.task,c.actions.length,controls.find(a=>a.useAlert&&a.task===c.task&&a.view===c.view).actions.length]))}
<p>В обоих вариантах можно решить все три задания через предупреждения, минуя поиск по комнате или списку. В сравнительном тесте панель стоит скрыть, в рабочем режиме — сохранить. Для проверки файла при ошибке она экономит один клик. Зацикливание на «Сводке» при доступной причине блокировки указывает на ошибку выбора модели.</p>
<p><strong>Граница вывода.</strong> Тест проверяет доступность маршрутов по текстовым подсказкам. По нему нельзя судить о скорости визуального поиска, переносить проценты на пользователей или проверять гипотезу о выигрыше 20%. Для этого нужен отдельный пилот с людьми.</p>
<small>Исходные измерения находятся рядом с отчётом в agents.json, controls.json, layout.json и trace.json. Воспроизведение из корня проекта через node scripts/layout-benchmark.mjs, node scripts/agent-benchmark.mjs, node scripts/control-benchmark.mjs и node scripts/benchmark-report.mjs.</small></html>`;
writeFileSync(dir+'report.html',html);
