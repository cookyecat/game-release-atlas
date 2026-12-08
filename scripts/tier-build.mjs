import {mkdir,copyFile,writeFile,readFile} from 'node:fs/promises';
import {buildTierData,tiers} from '../src/tier-domain.mjs';
import {lane,fmt} from '../src/tier-render.mjs';
export async function buildTier(games,manifest,artManifest){
  await mkdir('dist/rank',{recursive:true});
  await mkdir('dist/data/rank',{recursive:true});
  const maps=new Map();
  for(const group of artManifest.groups)maps.set(group,JSON.parse(await readFile('data/art/'+group+'.json','utf8')));
  const data=buildTierData(games,id=>maps.get(Math.floor(id/100000))?.[id],manifest);
  for(const mode of ['steam','media']){
    if(data.counts[mode].ranked+data.counts[mode].small+data.counts[mode].unrated!==games.length)throw Error('ranking coverage mismatch: '+mode);
    await writeFile('dist/data/rank/'+mode+'.json',JSON.stringify({mode,asOfDate:data.asOfDate,total:data.total,counts:data.counts[mode],groups:data.boards[mode]}));
  }
  for(const f of ['tier-domain.mjs','tier-render.mjs','tier-app.mjs','tier.css'])await copyFile('src/'+f,'dist/'+f);
  const n=data.counts.steam;
  await writeFile('dist/rank/index.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#101722"><title>从夯到拉 · 2026 Steam 游戏发售一览</title><link rel="stylesheet" href="../tier.css"></head>
<body><main id="ranking" class="rank-shell"><header class="board-header"><div class="brandline"><a href="../">‹ 返回发售目录</a><span>GAME RELEASE ATLAS <b> / 2026</b></span><button id="focus-mode" type="button" aria-pressed="false" disabled>⛶ 满屏</button></div>
<div class="board-title"><div><p class="kicker">2026 STEAM · TIER BOARD</p><h1>从<span class="title-hot">夯</span>到<span class="title-cold">拉</span></h1></div><div class="board-controls"><div class="score-tabs" role="group" aria-label="评分口径"><button data-mode="steam" aria-pressed="true" disabled>Steam 好评率</button><button data-mode="media" aria-pressed="false" disabled>媒体评分</button></div><input id="rank-search" type="search" maxlength="120" aria-label="查榜内游戏" placeholder="查榜内游戏" disabled></div></div>
<div class="board-meta"><span id="rank-status" aria-live="polite">${fmt(n.ranked)} 款上榜 · 至少 20 条 Steam 评价</span><span class="date">数据截至 ${data.asOfDate}</span></div></header>
<div class="axis"><span>档位 ↓</span><span>组内排名 · 分数由高到低 →</span><span>翻组查看更多</span></div>
<div id="board" aria-label="评分分层坐标图">${tiers.map((_,i)=>lane(i,data.boards.steam[i],'steam')).join('')}</div>
<footer class="board-foot"><span id="rank-note">Steam 直接用好评率分档。没有评分与样本少的游戏仍可在原目录查看。</span><a href="../#coverage">评分与数据口径 ↗</a></footer>
<noscript><p class="board-foot">这里显示预渲染的每档前 6 款；开启 JavaScript 可翻页、切换评分和搜索。</p></noscript>
</main><script type="module" src="../tier-app.mjs"></script></body></html>`);
  console.log('Tier coverage:',JSON.stringify(data.counts));
}
