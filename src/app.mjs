import {compare, key, matches, migrate, readQuery, searchable, stateKey, writeQuery} from './domain.mjs';
import {row} from './render.mjs';
const $=id=>document.getElementById(id), nf=new Intl.NumberFormat('zh-CN'), PAGE=24;
const body=$('rows'), results=$('results'), search=$('search'), filters=$('personal'), sort=$('sort'), dir=$('dir');
const views=[...document.querySelectorAll('[data-view]')], toggles=[...document.querySelectorAll('[data-sort]')], genres=[...document.querySelectorAll('input[name=genre]')];
const gate=[search,filters,sort,dir,$('first'),...views,...toggles,...genres];
for(const el of gate)el.disabled=true;
let all=[], ordered=[], shown=[], manifest,marks=Object.create(null),f,page=0,lastOrder,storage=true,timer,undo,toastTimer;
const expanded=new Set();
function warn(){storage=false;$('storage').textContent='本地存储不可用，标记只保留在本次打开期间。';}
function loadMarks(){
  try{ const v=JSON.parse(localStorage.getItem(stateKey)??'null');marks=migrate(v?.version===1?v.marks:{},manifest.idAliases); }
  catch{warn();}
  save();
}
function save(){if(storage)try{localStorage.setItem(stateKey,JSON.stringify({version:1,marks}));}catch{warn();}}
function updateURL(){
  const q=writeQuery(f);
  history.replaceState({},'',location.pathname+(q?'?'+q:'')+location.hash);
}
function syncControls(){
  search.value=f.q;sort.value=f.sort;filters.value=f.mark;$('first').checked=f.first;
  for(const v of views)v.setAttribute('aria-pressed',String((v.dataset.view==='picks')===f.picks));
  for(const g of genres)g.checked=f.genres.includes(g.value);
  dir.textContent=f.asc?'↑ 升序':'↓ 降序';
  for(const b of toggles){
    const th=b.closest('th'),sel=b.dataset.sort===f.sort;
    if(sel)th.setAttribute('aria-sort',f.asc?'ascending':'descending');else th.removeAttribute('aria-sort');
    b.querySelector('span').textContent=sel?(f.asc?'↑':'↓'):'';
  }
}
function focusRow(i,selector,fallback){
  const item=body.querySelector('[data-id="'+i+'"] '+selector);
  (item??fallback)?.focus({preventScroll:true});
}
function render({focus}={}){
  const order=f.sort+f.asc;
  if(order!==lastOrder){ordered=[...all].sort(compare(f.sort,f.asc));lastOrder=order;}
  shown=ordered.filter(g=>matches(g,f,marks));
  const pages=Math.ceil(shown.length/PAGE);
  page=Math.min(page,Math.max(0,pages-1));
  const rows=shown.slice(page*PAGE,(page+1)*PAGE);
  body.innerHTML=rows.length?rows.map(g=>row(g,marks,expanded.has(g.i))).join(''):'<tr class="detail"><td colspan="5">'+(f.picks?'当前筛选没有足够证据的社区精选。可切回全部发售。':'没有符合条件的游戏，可以清除筛选再试。')+'</td></tr>';
  results.textContent='当前筛出 '+nf.format(shown.length)+' 款'+(f.first?'（仅含已核实最早发行的条目）':'');
  $('pager').hidden=pages<=1;$('prev').disabled=page===0;$('next').disabled=page+1>=pages;
  $('page').textContent='第 '+nf.format(page+1)+' / '+nf.format(pages)+' 页';
  $('clear').hidden=!(f.q||f.picks||f.first||f.genres.length||f.mark!=='all');
  if(focus)focusRow(...focus);
}
function filterPatch(p){Object.assign(f,p);page=0;updateURL();render();}
function setSort(s,column){
  const asc=s===f.sort&&column?!f.asc:false;
  Object.assign(f,{sort:s,asc});syncControls();filterPatch({});
}
function showUndo(i,before){
  undo={i,before};const bar=$('toast');bar.hidden=false;bar.querySelector('span').textContent='已标为玩过，已从当前筛选隐藏。';
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{bar.hidden=true;undo=null;},7500);
}
body.addEventListener('click',e=>{
  if(!f)return;
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.expand){
    const i=Number(button.dataset.expand); expanded.has(i)?expanded.delete(i):expanded.add(i);
    render({focus:[i,'[data-expand]',search]});return;
  }
  if(button.dataset.mark){
    const i=Number(button.closest('tr').dataset.id), id='steam:'+i, before=marks[id], v=button.dataset.mark;
    const state=before?.state===v?'unmarked':v;
    marks[id]={state,updatedAt:Date.now()};save();
    const hiding=f.mark==='unplayed'&&state==='played';
    if(hiding)showUndo(i,before);
    render({focus:[i,'[data-mark="'+v+'"]',hiding?$('undo'):filters]});
  }
});
$('undo').addEventListener('click',()=>{
 if(!undo)return;const {i,before}=undo;marks['steam:'+i]={state:before?.state??'unmarked',updatedAt:Date.now()};save();
 $('toast').hidden=true;undo=null;render({focus:[i,'[data-mark="played"]',search]});
});
search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>filterPatch({q:search.value}),150);});
sort.addEventListener('change',()=>setSort(sort.value,false));
dir.addEventListener('click',()=>{f.asc=!f.asc;syncControls();filterPatch({});});
filters.addEventListener('change',()=>filterPatch({mark:filters.value}));
$('first').addEventListener('change',()=>filterPatch({first:$('first').checked}));
for(const b of views)b.addEventListener('click',()=>{f.picks=b.dataset.view==='picks';syncControls();filterPatch({});});
for(const b of toggles)b.addEventListener('click',()=>setSort(b.dataset.sort,true));
for(const g of genres)g.addEventListener('change',()=>filterPatch({genres:genres.filter(x=>x.checked).map(x=>x.value)}));
$('clear').addEventListener('click',()=>{clearTimeout(timer);f=readQuery('',manifest.genres);syncControls();filterPatch({});search.focus();});
$('prev').addEventListener('click',()=>{page--;render();focusRow(shown[page*PAGE].i,'[data-expand]',search);});
$('next').addEventListener('click',()=>{page++;render();focusRow(shown[page*PAGE].i,'[data-expand]',search);});
window.addEventListener('popstate',()=>{if(f){const mark=f.mark;f=readQuery(location.search,manifest.genres);f.mark=mark;syncControls();page=0;render();}});
const json=async p=>{
  const res=await fetch(new URL('./data/'+p,import.meta.url));
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
};
async function start(){
  $('retry').hidden=true;results.textContent='正在加载完整目录…';
  try{
    manifest=await json('manifest.json');
    const buffers=await Promise.all(manifest.chunkPaths.map(json));all=buffers.flat();
    if(all.length!==manifest.rowCount)throw Error('catalog size mismatch');
    for(const g of all)g.search=searchable(g);
    f=readQuery(location.search,manifest.genres); loadMarks();syncControls();
    for(const el of gate)el.disabled=false;
    document.documentElement.dataset.catalog='ready';render();
  }catch{
    f=undefined;for(const el of gate)el.disabled=true;
    results.textContent='完整目录暂未加载，仍可查阅下方首批记录。';$('retry').hidden=false;
  }
}
$('retry').addEventListener('click',start);
if(document.readyState==='complete')setTimeout(start,0);else addEventListener('load',()=>setTimeout(start,0),{once:true});
