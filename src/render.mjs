import {key,media,pct,sample} from './domain.mjs';
export const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
export const zhGenre={Action:'动作',Adventure:'冒险',Casual:'休闲',Indie:'独立',RPG:'角色扮演',Simulation:'模拟',Strategy:'策略',Racing:'竞速',Sports:'体育','Massively Multiplayer':'大型多人','Free To Play':'免费游玩'};
const type={early_access:'抢先体验',full_release:'1.0 正式版',platform_launch:'平台新上架',first:'2026 首发'};
const dash='<span class="missing" aria-label="未取得数据">—</span>';
const num=new Intl.NumberFormat('zh-CN');
const url=g=>'https://store.steampowered.com/app/'+g.i+'/';
export function row(g,marks={},open=false){
  const name=esc(g.z??g.t), original=g.z&&g.z!==g.t?'<span class="original">'+esc(g.t)+'</span>':'',date=esc(g.d.length===10?g.d.slice(5):g.d);
  const m=media(g),steamN=sample(g),p=pct(g),mark=marks[key(g)]?.state;
  const button=(value,caption)=>'<button class="mark" type="button" aria-pressed="'+(mark===value)+'" data-mark="'+value+'" aria-label="'+name+'：'+caption+'"><span aria-hidden="true">'+(mark===value?'✓ ':'')+'</span>'+caption+'</button>';
  const early=g.e?'<span class="badge">'+esc(type[g.e]??g.e)+'</span>':'';
  const mediaHtml=m?'<strong>'+Math.round(m[1])+'</strong> <span>'+esc(m[0])+'</span>':dash;
  const mediaRaw=(g.m??[]).map(it=>'<span>'+esc(it[0])+' '+esc(it[1])+' · '+esc(it[3]==='pc'?'PC':it[3]==='multi'?'跨平台':'平台未知')+'</span>').join('');
  const steamHtml=steamN>0?'<strong>'+p+'%</strong> <span>'+num.format(steamN)+' 条</span>'+(steamN<20?'<small>样本少</small>':''):steamN===0?'<span class="missing">暂无评价</span>':dash;
  return '<tr class="game" data-id="'+g.i+'" id="game-'+g.i+'"><td class="title-cell"><button class="title-button" data-expand="'+g.i+'" aria-controls="detail-'+g.i+'" aria-expanded="'+open+'">'+name+'</button>'+original+
    '<div class="sub"><time datetime="'+esc(g.d)+'">'+date+'</time><span>PC / Steam</span>'+early+'</div></td>'+
    '<td class="rating media"><span class="mobile-label">媒体</span>'+mediaHtml+'<span class="raw">'+mediaRaw+'</span>'+(g.pick?'<span class="badge">社区精选</span>':'')+'</td>'+
    '<td class="rating steam"><span class="mobile-label">Steam</span>'+steamHtml+'</td>'+
    '<td class="marks">'+button('played','玩过')+button('wishlist','想玩')+'</td>'+
    '<td class="store"><a href="'+url(g)+'" target="_blank" rel="noopener noreferrer">Steam <span aria-hidden="true">↗</span><span class="sr"> 商店</span></a></td></tr>'+
    (open?'<tr class="detail" id="detail-'+g.i+'"><td colspan="5"><div><b>发行记录</b> · '+esc(g.d)+' · Steam（PC、美区目录口径）'+(g.e?' · '+esc(type[g.e]??g.e):'')+
    ' · <a href="'+url(g)+'" target="_blank" rel="noopener noreferrer">Steam AppID '+g.i+'</a> · '+(g.v==='snapshot'?'FronkonGames 日期快照':'Steam 公开商店记录')+'</div>'+(g.first?'<div>已核实最早发行：'+esc(g.first)+'</div>':'')+(g.g?.length?'<div>类型：'+g.g.map(x=>esc(zhGenre[x]??x)).join('、')+'</div>':'')+
    (steamN!==undefined?'<div><a href="'+url(g)+'#app_reviews_hash" target="_blank" rel="noopener noreferrer">Steam 评价来源</a> · '+(g.r?'官方汇总（'+(g.r[2]==='all'?'免费游戏可计全部':'Steam 购买')+'、全语言，排除题外评测）':'Steam 商店搜索显示值（美区英语页面，非 API 精确正负计数）')+'</div>':'')+
    (g.m??[]).map(it=>/^https:\/\/www\.metacritic\.com\/|^https:\/\/opencritic\.com\//.test(it[2])?'<div><a href="'+esc(it[2])+'" target="_blank" rel="noopener noreferrer">'+esc(it[0])+'</a> · '+esc(it[1])+' / 100 · '+esc(it[3]==='pc'?'PC':it[3])+(it[5]==='snapshot'?' · 日期快照所载分数':' · Steam 商店所列分数')+'</div>':'').join('')+
    (g.pick?'<div>社区精选：'+esc(g.pick.reason)+'</div>':'')+'</td></tr>':'');
}
