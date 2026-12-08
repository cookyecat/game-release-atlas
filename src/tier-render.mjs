import {coverSource,esc} from './render.mjs';
import {band,modes,tiers} from './tier-domain.mjs';

export const fmt=n=>new Intl.NumberFormat('zh-CN').format(n);
export function tile(item,mode){
 const title=esc(item.t);
 const value=esc(item.v)+modes[mode].suffix;
 const caption=mode==='steam'?fmt(item.n)+' 条':(item.m??'媒体原分');
 const img=coverSource(item.i,item.a);
 return '<a class="rank-tile" href="../?q='+item.i+'#game-'+item.i+'" aria-label="'+title+'，'+value+'，'+esc(caption)+'，查看目录详情" data-app="'+item.i+'"><div class="tile-art" aria-hidden="true"><span class="tile-fallback">'+esc([...item.t].slice(0,2).join('').toUpperCase())+'</span>'+(img?'<img alt="" src="'+img+'" width="231" height="87" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')+'</div><span class="tile-title" title="'+title+'">'+title+'</span><span class="tile-score"><b>'+value+'</b><small>'+esc(caption)+'</small></span></a>';
}
export function lane(i,list,mode,start=0,capacity=6){
 const t=tiers[i],end=Math.min(start+capacity,list.length);
 const pageText=list.length?fmt(start+1)+'–'+fmt(end)+' / '+fmt(list.length):'0 款';
 return '<section class="rank-lane" data-lane="'+i+'" style="--accent:'+t.tone+'" aria-labelledby="tier-'+i+'"><header class="lane-label"><span class="grade" aria-hidden="true">'+t.stamp+'</span><h2 id="tier-'+i+'">'+t.name+'</h2><span class="band">'+band(mode,i)+'</span><span class="lane-count">'+fmt(list.length)+' 款</span></header><div class="lane-track">'+
  (list.length?list.slice(start,end).map(x=>tile(x,mode)).join(''):'<p class="empty-lane">本档暂没有符合条件的游戏</p>')+
  '</div><nav class="lane-nav" aria-label="'+t.name+'档分页"><button type="button" data-step="-1" aria-label="'+t.name+'档上一组" '+(start===0?'disabled':'')+'>‹</button><span aria-live="polite">'+pageText+'</span><button type="button" data-step="1" aria-label="'+t.name+'档下一组" '+(end>=list.length?'disabled':'')+'>›</button></nav></section>';
}
