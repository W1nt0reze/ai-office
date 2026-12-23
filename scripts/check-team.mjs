// Inspect live Codex activity without logging titles, prompts, agent IDs or responses.
// Optional: TEAM_THREAD_ID to select a specific chat, --require-team for a group check.
import {chromium} from '@playwright/test';

const browser = await chromium.launch({channel:'msedge', headless:true});
let stage = 'connect';
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  let frame;
  page.on('websocket',ws=>{
    if(!ws.url().endsWith('/api/v1/codex/watch'))return;
    ws.on('framereceived',({payload})=>{
      const data=JSON.parse(payload);
      if(Array.isArray(data.items))frame=data;
    });
  });
  await page.goto('http://127.0.0.1:5173/#/live');
  await page.locator('.watch-list button').first().waitFor({state:'attached',timeout:10000});
  await page.waitForTimeout(1700);
  stage='identify team';
  const byId=new Map(frame.items.map(item=>[item.id,item]));
  let root=byId.get(process.env.TEAM_THREAD_ID||frame.selected);
  const visited=new Set();
  while(root?.parent&&!visited.has(root.id)){
    visited.add(root.id);
    root=byId.get(root.parent);
  }
  if(!root)throw Error();
  const team=new Set([root.id]);
  for(const id of team)for(const child of byId.get(id)?.agents||[])team.add(child);
  const moves=(frame.transfers||[]).filter(m=>team.has(m.sender)&&team.has(m.target));
  const kinds=['spawnagent','followuptask','sendinput','sendmessage','result','started','completed','interacted'];
  const counts=Object.fromEntries(kinds.map(kind=>[kind,moves.filter(m=>m.kind===kind).length]));
  const seats=await page.locator('[data-seat]').evaluateAll(nodes=>nodes.map(el=>el.dataset.seat));
  const visible=seats.filter(id=>team.has(id));
  console.log(JSON.stringify({team:team.size,seated:visible.length,
    running:[...team].filter(id=>byId.get(id)?.status==='running').length,
    noJournal:[...team].filter(id=>byId.get(id)?.status==='index').length,
    moves:counts,allTransferRows:await page.locator('.dispatch button').count()}));
  stage='render seats';
  if(visible.length!==team.size||new Set(visible).size!==team.size)throw Error();
  for(const width of [1440,390]){
    stage='layout '+width;
    await page.setViewportSize({width,height:900});
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error();
  }
  if(process.argv.includes('--require-team')){
    stage='team activity';
    if(team.size<2||!moves.length)throw Error();
    for(const width of [390,1440]){
      stage='replay '+width;
      await page.setViewportSize({width,height:900});
      const latest=page.locator('.latest-transfer');
      await latest.click({timeout:4000});
      await page.locator('.mail-route').first().waitFor({state:'visible',timeout:2500});
      await page.waitForTimeout(300);
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error();
      const valid=await latest.evaluate(el=>Boolean(el.querySelector('time')?.textContent&&el.querySelector('span')?.textContent.includes('→')));
      if(!valid)throw Error();
    }
    stage='team replay';
    await page.getByRole('button',{name:/^Повторить передачи/}).click();
    const controls=page.locator('.team-playback');
    await controls.getByText('Пауза').click();
    await controls.getByText('Продолжить').click();
    await controls.getByText('Завершить повтор').click();
    await controls.waitFor({state:'hidden'});
    console.log('Replay and layout OK');
  }
} catch {
  console.error('Failed at '+stage);
  process.exitCode=1;
} finally {
  await browser.close();
}
