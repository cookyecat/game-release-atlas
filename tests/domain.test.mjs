import assert from 'node:assert/strict';
import test from 'node:test';
import {compare,matches,migrate,media,readQuery,writeQuery,pct,searchable} from '../src/domain.mjs';
import {coverSource,row} from '../src/render.mjs';
const game=(i,r,ex={})=>({i,t:'Atlas '+i,d:'2026-01-09',r,...ex});
test('Wilson ranks meaningful sample above tiny perfect score; no score follows real scores',()=>{
  const xs=[game(1,[10,0,'steam']),game(2,[950,50,'steam']),game(3),game(4,[0,0,'steam'])];
  assert.equal(pct(xs[0]),100);
  assert.deepEqual(xs.sort(compare('steam')).map(x=>x.i),[2,1,3,4]);
  assert.match(row(xs[3]),/暂无评价/);
});
test('media averages only compatible edition and scope; retains raw rating and missing stays last',()=>{
  const mc=['Metacritic',88,'https://www.metacritic.com/game/pc/sample','pc','edition'];
  const oc=['OpenCritic',84,'https://opencritic.com/game/1/sample','pc','edition'];
  assert.deepEqual(media(game(1,null,{m:[mc,oc]})),['媒体综合',86]);
  assert.deepEqual(media(game(1,null,{m:[mc,[...oc.slice(0,3),'multi','edition']]})),['Metacritic',88]);
  const a=game(1,null,{m:[mc]}),b=game(2);
  assert.deepEqual([b,a].sort(compare('media',true)).map(g=>g.i),[1,2]);
});
test('normalized search and independent personal/genre filters; personal state never in URL',()=>{
  const g=game(13,null,{a:['山 海'],g:['RPG']});
  const f=readQuery('?q=ＡＴＬＡＳ%20１３&sort=media&genre=RPG&mark=wishlist',['RPG']);
  assert.equal(f.mark,'all');assert.ok(matches(g,f));
  f.mark='wishlist';assert.ok(!matches(g,f));assert.ok(matches(g,f,{'steam:13':{state:'wishlist'}}));assert.ok(!writeQuery(f).includes('wishlist'));
  assert.match(searchable(g),/山 海/);
});
test('newest local operation wins after aliases; game titles never execute as HTML',()=>{
  assert.equal(migrate({old:{state:'wishlist',updatedAt:1},new:{state:'unmarked',updatedAt:2}},{old:'new'}).new.state,'unmarked');
  assert.doesNotMatch(row(game(13,null,{t:'<img src=x onerror=alert(1)>'})),/<img src=x/);
});
test('missing early-release evidence does not imply first release; purchase metadata irrelevant',()=>{
  const g=game(240,null,{offers:[{commission:9}]});
  const f=readQuery('?first=1',[]);assert.ok(!matches(g,f));
  assert.equal(compare('date')(g,{...g,offers:[]}),0);
});

test('art uses only Steam AppID and has a text fallback; artwork can be removed',()=>{
 const g=game(240,null,{t:'Atlas Game'});
 assert.match(row(g,{},false,true,'capsule_231x87.jpg'),/steamstatic\.com\/store_item_assets\/steam\/apps\/240\/capsule_231x87\.jpg/);
 assert.match(row(g,{},false,true,'capsule_231x87.jpg'),/loading="lazy"/);
 assert.doesNotMatch(row(g,{},false,false,'capsule_231x87.jpg'),/<img/);
 assert.equal(coverSource(240,'../../image.jpg'),null);
});

test('tier coordinates preserve source, inclusive boundaries and deterministic ranking',async()=>{
 const {buildTierData,tierOf,band}=await import('../src/tier-domain.mjs');
 const equal=[game(12,[95,5,'steam']),game(13,[950,50,'steam'])];
 const list=[...equal,game(14,[10,0,'steam']),game(15),game(16,[0,0,'steam']),game(17,[10,10,'steam'],{m:[['Metacritic',90,'https://www.metacritic.com/game/pc/sample','pc','edition']]})];
 const out=buildTierData(list,()=>undefined);
 assert.deepEqual(out.boards.steam[0].map(g=>g.i),[13,12]);
 assert.equal(out.boards.steam[3][0].i,17);
 assert.deepEqual(out.boards.media[0].map(g=>g.i),[17]);
 assert.deepEqual(out.counts.steam,{unrated:2,small:1,ranked:3});
 assert.equal(tierOf(94.999,'steam'),1);
 assert.equal(tierOf(90,'media'),0);
 assert.equal(band('steam',2),'70–<85%');
});

test('video links require a matching AppID, Steam CDN and HLS manifest',async()=>{
 const {safeTrailer}=await import('../src/game-details.mjs');
 const s='https://video.akamai.steamstatic.com/store_trailers/3224600/1562473296/b9066a549ac5456e8b418193d6aac9f04f5f2d62/1795799920/hls_264_master.m3u8';
 assert.equal(safeTrailer(3224600,s),s);
 assert.equal(safeTrailer(22,s),null);
 assert.equal(safeTrailer(3224600,s.replace('steamstatic.com','example.com')),null);
 assert.equal(safeTrailer(3224600,s+'?anything=1'),null);
 assert.equal(safeTrailer(3224600,'javascript:alert(1)'),null);
});
