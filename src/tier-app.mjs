import {clean} from './domain.mjs';
import {lane,fmt} from './tier-render.mjs';
import {sampleFloor,tiers} from './tier-domain.mjs';
const $=id=>document.getElementById(id);
const root=$('ranking'),board=$('board'),lookup=$('rank-search'),status=$('rank-status'),note=$('rank-note'),focus=$('focus-mode');
const buttons=[...document.querySelectorAll('[data-mode]')];
const fetches=new Map();
let current=null,mode='steam',term='',pages=tiers.map(()=>0),columns=2,generation=0,timer;

function widthToCols(width){
 if(width>=1520)return 8;
 if(width>=1190)return 6;
 if(width>=880)return 5;
 if(width>=650)return 4;
 if(width>=520)return 3;
 return 2;
}
const foldImages=()=>{for(const img of board.querySelectorAll('img'))if(img.complete&&!img.naturalWidth)img.hidden=true;};
board.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement)event.target.hidden=true;},true);
foldImages();

function searchHit(g){
 const q=clean([g.t,g.o,g.i].filter(Boolean).join(' '));
 return !term||term.split(' ').every(p=>q.includes(p));
}
function render(focusInfo){
 const cols=widthToCols(root.getBoundingClientRect().width);
 if(cols!==columns){columns=cols;pages=pages.map(p=>Math.floor(p/cols)*cols);}
 root.style.setProperty('--cols',columns);
 if(!current)return;
 const visible=current.groups.map(g=>g.filter(searchHit));
 for(let i=0;i<visible.length;i++)pages[i]=Math.min(pages[i],Math.max(0,Math.floor((visible[i].length-1)/columns)*columns));
 board.innerHTML=visible.map((g,i)=>lane(i,g,mode,pages[i],columns)).join('');
 foldImages();
 const matched=visible.reduce((n,g)=>n+g.length,0);
 status.textContent=(term?'找到 '+fmt(matched)+' 款 · ':'')+fmt(current.counts.ranked)+' 款上榜'+(mode==='steam'?' · ≥'+sampleFloor+' 条评价':' · PC 媒体分');
 note.textContent=mode==='steam'?'直接按 Steam 好评率分档，同分评价多的在前。'+fmt(current.counts.unrated)+' 款无分、'+fmt(current.counts.small)+' 款样本不足，不参与分档。':'直接按 PC 媒体参考分分档，不和 Steam 百分比混算。'+fmt(current.counts.unrated)+' 款无分，不参与分档。';
 for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
 if(focusInfo){
  const el=board.querySelector('[data-lane="'+focusInfo.i+'"]');
  (el.querySelector('[data-step="'+focusInfo.step+'"]:enabled')??el.querySelector('[data-step]:enabled')??el.querySelector('.rank-tile'))?.focus({preventScroll:true});
 }
}
async function select(target,initial=false){
 if(target===mode&&current)return;
 if(!['steam','media'].includes(target))return;
 const attempt=++generation;
 for (const b of buttons)b.disabled=true;
 try {
  if(!fetches.has(target))fetches.set(target,fetch(new URL('./data/rank/'+target+'.json',import.meta.url)).then(async r=>{if(!r.ok)throw Error(r.status);return r.json();}));
  const next=await fetches.get(target);
  if(!next||next.mode!==target||next.groups.length!==tiers.length)throw Error('invalid data');
  if(attempt!==generation)return;
  mode=target;current=next;pages=tiers.map(()=>0);
  const params=new URLSearchParams(location.search);
  if(mode==='media')params.set('source','media');else params.delete('source');
  if(!initial||params.has('source'))history.replaceState(null,'',location.pathname+(params.size?'?'+params:''));
  render();document.documentElement.dataset.rank='ready';
  lookup.disabled=false;focus.disabled=false;
 }catch{
  fetches.delete(target);
  if(attempt===generation){
   status.textContent=current?'另一评分榜暂未加载，当前榜单仍可用。点击重试。':'完整榜暂未加载，下面是预览；点击评分按钮可重试。';
  }
 }finally{if(attempt===generation)for (const b of buttons)b.disabled=false;}
}
for(const button of buttons)button.addEventListener('click',()=>select(button.dataset.mode));
lookup.addEventListener('input',()=>{
 clearTimeout(timer);timer=setTimeout(()=>{term=clean(lookup.value);pages=tiers.map(()=>0);render();},90);
});
board.addEventListener('click',e=>{
 const button=e.target.closest('[data-step]');
 if(!button||!current)return;
 const i=Number(button.closest('[data-lane]').dataset.lane),step=Number(button.dataset.step);
 pages[i]=Math.max(0,pages[i]+step*columns);
 render({i,step});
});
function focusUI(active){
 root.classList.toggle('focus-mode',active);
 focus.setAttribute('aria-pressed',String(active));
 focus.textContent=active?'✕ 退出满屏':'⛶ 满屏';
}
focus.addEventListener('click',async()=>{
 const active=focus.getAttribute('aria-pressed')==='true';
 if(active){
  if(document.fullscreenElement)try{await document.exitFullscreen();}catch{}
  focusUI(false);return;
 }
 focusUI(true);
 if(root.requestFullscreen)try{await root.requestFullscreen({navigationUI:'hide'});}catch{}
});
document.addEventListener('fullscreenchange',()=>focusUI(document.fullscreenElement===root));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)focusUI(false);});
let rq=0;
window.addEventListener('resize',()=>{cancelAnimationFrame(rq);rq=requestAnimationFrame(()=>{if(widthToCols(root.getBoundingClientRect().width)!==columns)render();});});
select(new URLSearchParams(location.search).get('source')==='media'?'media':'steam',true);
