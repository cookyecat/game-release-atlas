import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]??'http://127.0.0.1:8766/';
const browser=await chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROME||undefined});
try {
 for(const [width,height,columns] of [[390,844,2],[1440,900,6],[2560,1440,8]]){
  const context=await browser.newContext({viewport:{width,height}});
  const p=await context.newPage(),err=[];
  p.on('pageerror',e=>err.push(e.stack));
  const site=await p.goto(base);
  assert.equal(site.status(),200);
  await p.getByRole('link',{name:'从夯到拉'}).click();
  await p.waitForSelector('html[data-rank=ready]');
  assert.equal(await p.locator('.rank-lane').count(),5);
  assert.equal(await p.locator('[data-lane="0"] .rank-tile').count(),columns);
  const geo=await p.evaluate(()=>({width:document.documentElement.scrollWidth,bottom:Math.round(document.querySelector('[data-lane="4"]').getBoundingClientRect().bottom),height:innerHeight}));
  assert.equal(geo.width,width);assert.ok(geo.bottom<=geo.height,JSON.stringify(geo));
  const from=await p.locator('[data-lane="0"] .rank-tile').first().getAttribute('data-app');
  await p.getByRole('button',{name:'夯档下一组'}).click();
  const later=await p.locator('[data-lane="0"] .rank-tile').first().getAttribute('data-app');assert.notEqual(later,from);
  await p.locator('#rank-search').fill(later);
  await p.waitForFunction(id=>document.querySelectorAll('.rank-tile').length===1&&document.querySelector('.rank-tile').dataset.app===id,later);
  await p.locator('#rank-search').fill('');
  await p.getByRole('button',{name:'媒体评分'}).click();
  await p.waitForURL(u=>u.searchParams.get('source')==='media');
  assert.match(await p.locator('#rank-status').innerText(),/29 款上榜/);
  const ranked=await p.locator('.rank-tile').first().getAttribute('data-app');
  assert.match(await p.locator('.rank-tile').first().innerText(),/Metacritic/);
  await p.locator('#focus-mode').click();
  await p.waitForFunction(()=>document.querySelector('#focus-mode').getAttribute('aria-pressed')==='true');
  await p.locator('#focus-mode').click();
  await p.waitForFunction(()=>document.querySelector('#focus-mode').getAttribute('aria-pressed')==='false');
  await p.locator('.rank-tile').first().click();
  await p.waitForURL(u=>u.searchParams.get('q')===ranked);
  await p.locator('tr.game[data-id="'+ranked+'"]').waitFor();
  assert.deepEqual(err,[]);
  console.log(JSON.stringify({width,height,columns,bottom:geo.bottom,modes:true,perTierPaging:true,search:true,fullscreen:true,catalogLink:true}));
  await context.close();
 }
}finally{await browser.close();}
