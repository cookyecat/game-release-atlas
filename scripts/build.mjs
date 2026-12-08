import {mkdir,rm,readFile,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {DETAILS_BUCKETS,safeTrailer} from '../src/game-details.mjs';
import {buildTier} from './tier-build.mjs';
import {compare} from '../src/domain.mjs';
import {esc,row,zhGenre} from '../src/render.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const manifest=await read('data/manifest.json'), report=await read('data/coverage.json');
const files=manifest.chunkPaths;
const groups=await Promise.all(files.map(f=>read('data/'+f)));
const games=groups.flat();
if(manifest.dataMode!=='verified'||manifest.year!==2026||games.length!==manifest.rowCount||games.length<1000||new Set(games.map(g=>g.i)).size!==games.length||games.filter(g=>g.m?.length).length!==manifest.mediaCount)throw Error('Invalid production manifest');
const iso=/^2026-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
for(const g of games){
 const d=new Date(g.d);
 if(!Number.isSafeInteger(g.i)||g.i<=0||!g.t?.trim()||!iso.test(g.d)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==g.d||g.d>manifest.asOfDate||g.r&&(!g.r.slice(0,2).every(x=>Number.isSafeInteger(x)&&x>=0)||!['steam','all'].includes(g.r[2]))||g.s&&(!Number.isInteger(g.s[0])||g.s[0]<0||g.s[0]>100||!Number.isInteger(g.s[1])||g.s[1]<1)||g.m?.some(x=>!Number.isInteger(x[1])||x[1]<0||x[1]>100||!/^https:\/\/(www\.metacritic\.com|opencritic\.com)\//.test(x[2])))throw Error('Invalid row '+g.i);
}
await rm('dist',{recursive:true,force:true});await mkdir('dist/data',{recursive:true});
for(const f of files)await copyFile('data/'+f,'dist/data/'+f);
for(const f of ['manifest.json','coverage.json'])await copyFile('data/'+f,'dist/data/'+f);
for(const f of ['domain.mjs','render.mjs','game-details.mjs'])await copyFile('src/'+f,'dist/'+f);
const assetNames={};
for(const f of ['app.mjs','style.css']){
 const bytes=await readFile('src/'+f), dot=f.lastIndexOf('.');
 const path=f.slice(0,dot)+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+f.slice(dot);
 assetNames[f]=path;await writeFile('dist/'+path,bytes);
}
const detailsMeta=await read('data/details/manifest.json');
if(detailsMeta.buckets!==DETAILS_BUCKETS||detailsMeta.rowCount!==games.length)throw Error('Details snapshot mismatch');
const ids=new Set(games.map(g=>g.i));
let introCount=0,trailerLinks=0;
await mkdir('dist/data/details');await mkdir('dist/vendor');
for(let i=0;i<DETAILS_BUCKETS;i++){
 const name=i+'.json';const shard=await read('data/details/'+name);
 for(const [id,item] of Object.entries(shard)){
  if(!ids.has(Number(id))||Number(id)%DETAILS_BUCKETS!==i)throw Error('Orphaned game detail '+id);
  if(item.b){if(typeof item.b!=='string'||Array.from(item.b).length>135)throw Error('Invalid intro '+id);introCount++;}
  if(item.u){if(!safeTrailer(Number(id),item.u))throw Error('Unauthorized trailer link '+id);trailerLinks++;}
 }
 await copyFile('data/details/'+name,'dist/data/details/'+name);
}
if(introCount!==detailsMeta.introCount||trailerLinks!==detailsMeta.trailerLinks)throw Error('Details counts do not match');
await copyFile('data/details/manifest.json','dist/data/details/manifest.json');
await copyFile('node_modules/hls.js/dist/hls.light.min.js','dist/vendor/hls.light.min.js');
await copyFile('node_modules/hls.js/LICENSE','dist/vendor/hls.LICENSE');
console.log('Game detail coverage:',introCount,'intro excerpts,',trailerLinks,'Steam trailer links');

await writeFile('dist/.nojekyll','');
const fmt=n=>new Intl.NumberFormat('zh-CN').format(n);
const genres=manifest.genres.map(x=>'<label><input type="checkbox" name="genre" value="'+esc(x)+'"> '+esc(zhGenre[x]??x)+'</label>').join('');
const stamp=manifest.asOfDate;
const defaultRows=[...games].sort(compare('steam')).slice(0,24);
const artManifest=await read('data/art/manifest.json');
await mkdir('dist/data/art');
await copyFile('data/art/manifest.json','dist/data/art/manifest.json');
for(const group of artManifest.groups)await copyFile('data/art/'+group+'.json','dist/data/art/'+group+'.json');
const artMaps=new Map();
for(const n of new Set(defaultRows.map(g=>Math.floor(g.i/100000)))){
 if(artManifest.groups.includes(n))artMaps.set(n,await read('data/art/'+n+'.json'));
}
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#10131c"><meta name="description" content="2026 年 Steam 发售目录，搜索游戏、对照评分，并在本机标记玩过与想玩。"><title>2026 Steam 游戏发售一览</title><script>try{if(localStorage.getItem("game-release-atlas:covers:v1")==="off")document.documentElement.classList.add("no-art")}catch{}</script><link rel="stylesheet" href="./${assetNames['style.css']}"></head><body>
<header class="mast"><div class="wrap mast-inner"><div class="wordmark"><span class="atlas-mark" aria-hidden="true">◈</span><div class="eyebrow">GAME RELEASE ATLAS</div><a class="edition" href="#coverage">STEAM EDITION <span aria-hidden="true">↗</span></a></div>
<div class="headline"><div><p class="kicker"><span></span> 年度发售档案 <span class="issue">/ 01</span></p><h1><span>2026</span> <span class="title-text">Steam 游戏发售一览</span></h1><p class="deck">看今年出了什么，也记下下一款想玩的。</p></div>
<div class="meta"><span><b>${fmt(manifest.rowCount)}</b><em>收录游戏</em></span><span><b>${fmt(report.steamRated)}</b><em>Steam 有评</em></span><span><b>${fmt(manifest.mediaCount)}</b><em>媒体有分</em></span></div></div>
</div></header>
<main class="wrap"><div class="directory-top"><h2><span aria-hidden="true">01</span> 发售目录</h2><div class="directory-links"><a class="go-rank" href="./rank/">▥ 从夯到拉</a><a href="#coverage">截至 ${stamp} <span aria-hidden="true">↘</span></a></div></div><section class="controls" aria-label="筛选目录">
<label class="search"><span class="sr">搜索游戏名或 Steam AppID</span><span aria-hidden="true">⌕</span><input id="search" placeholder="搜索游戏名或 Steam AppID" type="search" maxlength="150" autocomplete="off" disabled></label>
<div class="tabs" role="group" aria-label="目录视图"><button type="button" data-view="all" aria-pressed="true" disabled>全部发售</button><button type="button" data-view="picks" aria-pressed="false" disabled>社区精选</button></div>
<div class="filterline"><label>平台 <select id="platform" disabled><option value="steam">Steam · PC</option></select></label><details id="genrebox"><summary>类型</summary><div class="genre-options">${genres}</div></details>
<label class="check"><input type="checkbox" id="first" disabled>仅 2026 首发</label>
<label class="selectlabel"><span class="sr">个人状态</span><select id="personal" disabled><option value="all">个人状态：全部</option><option value="unplayed">隐藏已玩</option><option value="played">只看已玩</option><option value="wishlist">只看想玩</option></select></label>
<label class="selectlabel"><span class="sr">排序</span><select id="sort" disabled><option value="steam">Steam 口碑</option><option value="media">媒体分</option><option value="date">发售时间</option></select></label>
<button id="dir" type="button" disabled aria-label="切换排序方向">↓ 降序</button><button id="covers" type="button" aria-pressed="true" aria-label="显示游戏封面"><span class="cover-icon" aria-hidden="true">▧</span> <span class="cover-label">封面开</span></button></div>
</section><div class="resultbar"><span id="results" role="status" aria-live="polite">正在加载完整目录…</span><span id="storage" role="status"></span><button id="clear" hidden>清除筛选</button><button id="retry" hidden>重试加载</button></div>
<noscript><p class="notice">当前显示预渲染的 24 条。开启 JavaScript 可查询完整目录并在本机标记。</p></noscript>
<div class="tablebox"><table><caption class="sr">2026 Steam 已发售游戏</caption><thead><tr><th scope="col" data-header="date"><button type="button" data-sort="date" disabled>游戏名 · 发售日期 <span></span></button></th><th scope="col" data-header="media"><button type="button" data-sort="media" disabled>媒体原分 <span></span></button></th><th scope="col" data-header="steam" aria-sort="descending"><button type="button" data-sort="steam" disabled>Steam 口碑 <span>↓</span></button></th><th scope="col">个人标记</th><th scope="col">商店</th></tr></thead><tbody id="rows">${defaultRows.map(g=>row(g,{},false,true,artMaps.get(Math.floor(g.i/100000))?.[g.i])).join('')}</tbody></table></div>
<nav class="pager" aria-label="目录分页" id="pager" hidden><button id="prev">上一页</button><span id="page"></span><button id="next">下一页</button></nav>
<div class="toast" id="toast" role="status" hidden><span></span><button id="undo">撤销</button></div>
<aside class="coverage" id="coverage"><h2>来源与覆盖</h2><p>Steam 美区公开游戏列表与 FronkonGames 日期快照按 AppID 对账。此站只覆盖 Steam 的 2026 发行事件，不等于全球首发或所有平台；也不保证覆盖已下架、地区限定、资料不足的作品。</p><p>Steam 原页有百分比就照录；只对单独核验的汇总显示确切口径。无分显示空白，不等于零。媒体分仅显示 Steam 商店或日期快照所载、附原链接的 PC 评分；OpenCritic、主机及社区推荐缺证据则留空。个人标记不上传。封面按需从 Steam 读取， 封面关掉或加载失败时不影响目录。</p><p><a href="./data/coverage.json">查看 12 个月覆盖报告（JSON）</a> · <a href="https://huggingface.co/datasets/FronkonGames/steam-games-dataset">日期快照</a> · <a href="https://store.steampowered.com/search/?category1=998&sort_by=Released_DESC">Steam 目录</a></p></aside>
<footer>GAME RELEASE ATLAS <span>先有目录，再有榜。</span></footer></main><script type="module" src="./${assetNames['app.mjs']}"></script></body></html>`;
await writeFile('dist/index.html',html);
await buildTier(games,manifest,artManifest);
console.log('Built real catalog:',games.length,'reviews:',report.steamRated,'media:',manifest.mediaCount,'HTML bytes:',Buffer.byteLength(html));
