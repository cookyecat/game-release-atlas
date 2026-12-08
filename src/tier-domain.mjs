import {media,sample,pct} from './domain.mjs';

export const tiers=[
 {key:'s',name:'夯',stamp:'S',tone:'#fa8790'},
 {key:'a',name:'顶',stamp:'A',tone:'#ffbd82'},
 {key:'b',name:'稳',stamp:'B',tone:'#f2df86'},
 {key:'c',name:'普',stamp:'C',tone:'#9ee0bd'},
 {key:'d',name:'拉',stamp:'D',tone:'#9fb5f7'},
];
export const modes={steam:{label:'Steam 好评率',suffix:'%',bounds:[95,85,70,50,0]},media:{label:'媒体评分',suffix:'',bounds:[90,80,70,60,0]}};
export const sampleFloor=20;
export function tierOf(score,source){
 if(!Number.isFinite(score)||score<0||score>100)return -1;
 return modes[source].bounds.findIndex(x=>score>=x);
}
export function band(source,i){
 const low=modes[source].bounds[i],high=modes[source].bounds[i-1];
 return i===0?'≥'+low+(source==='steam'?'%':''):(i===4?'<'+high+(source==='steam'?'%':''):low+'–<'+high+(source==='steam'?'%':''));
}
export function buildTierData(games,artPath,options={}){
 const out={steam:tiers.map(()=>[]),media:tiers.map(()=>[])};
 const counts={steam:{unrated:0,small:0},media:{unrated:0,small:0}};
 for(const g of games){
  const m=media(g);
  const candidates={steam:{n:sample(g),score:g.r&&sample(g)?100*g.r[0]/sample(g):pct(g)},media:{n:0,score:m?.[1],source:m?.[0]}};
  for(const mode of Object.keys(out)){
   const c=candidates[mode], tier=tierOf(c.score,mode);
   if(tier<0||mode==='steam'&&!c.n){counts[mode].unrated++;continue;}
   if(mode==='steam'&&c.n<sampleFloor){counts.steam.small++;continue;}
   const text=c.score%1===0?String(c.score):c.score.toFixed(2).replace(/0$/,'');
   out[mode][tier].push({i:g.i,t:g.z??g.t,o:g.z&&g.z!==g.t?g.t:undefined,s:c.score,v:text,n:mode==='steam'?c.n:undefined,m:c.source,a:artPath(g.i)});
  }
 }
 for(const mode of Object.keys(out)){
  for(const rows of out[mode])rows.sort((a,b)=>b.s-a.s||(b.n??0)-(a.n??0)||a.i-b.i);
  counts[mode].ranked=out[mode].reduce((n,r)=>n+r.length,0);
 }
 return {asOfDate:options.asOfDate,total:games.length,counts,boards:out};
}
