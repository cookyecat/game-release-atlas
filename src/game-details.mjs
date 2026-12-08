export const DETAILS_BUCKETS=127;
export function safeTrailer(id,source){
 if(!Number.isSafeInteger(id)||id<=0||typeof source!=='string')return null;
 try{
  const u=new URL(source);
  const expected=new RegExp('^/store_trailers/'+id+'/\\d+/[a-f0-9]{40}/\\d+/hls_264_master\\.m3u8$');
  if(u.protocol!=='https:'||!['video.akamai.steamstatic.com','video.fastly.steamstatic.com'].includes(u.host)||u.username||u.password||u.search||u.hash||!expected.test(u.pathname))return null;
  return u.href;
 }catch{return null;}
}
const files=new Map(), active=new Map();
let playerLib;
const el=(tag,cls,text)=>{
 const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x;
};
function getPlayer(){
 if(window.Hls)return Promise.resolve(window.Hls);
 if(!playerLib)playerLib=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=new URL('./vendor/hls.light.min.js',import.meta.url);
   script.onload=()=>window.Hls?resolve(window.Hls):reject(Error('HLS module not available'));
   script.onerror=()=>reject(Error('HLS module download failed'));
   document.head.append(script);
 }).catch(e=>{playerLib=undefined;throw e;});
 return playerLib;
}
function loadData(bucket){
 if(!files.has(bucket))files.set(bucket,fetch(new URL('./data/details/'+bucket+'.json',import.meta.url))
   .then(r=>{if(!r.ok)throw Error(r.status);return r.json();})
   .catch(e=>{files.delete(bucket);throw e;}));
 return files.get(bucket);
}
export function cleanupDetails(){
 for(const [v,h] of active)if(!v.isConnected){h?.destroy();v.removeAttribute('src');v.load();active.delete(v);}
}
function connectVideo(button,slot,link){
 button.addEventListener('click',async()=>{
  button.disabled=true;
  for(const v of active.keys())if(!v.paused)v.pause();
  const video=el('video','detail-video');
  video.controls=true;video.playsInline=true;video.preload='metadata';
  video.setAttribute('aria-label','Steam 官方游戏预告片');
  const msg=el('p','video-status','正在连接 Steam 视频…');
  msg.setAttribute('role','status');
  slot.replaceChildren(video,msg);
  const fail=()=>{
    if(!video.isConnected)return;
    active.get(video)?.destroy();active.delete(video);
    video.pause();video.removeAttribute('src');
    video.remove();msg.textContent='这条预告片暂时无法在此播放，可到 Steam 商店观看。';
    const retry=el('button','detail-play','重试站内播放');
    retry.type='button';slot.append(retry);
    retry.addEventListener('click',()=>{button.disabled=false;button.click();},{once:true});
  };
  let streaming=false;
  const play=()=>video.play().catch(err=>{
    if(!video.isConnected)return;
    if(err.name==='NotAllowedError')msg.textContent='点播放器里的播放键开始观看。';
    else if(err.name!=='AbortError')fail();
  });
  video.addEventListener('playing',()=>{streaming=true;msg.textContent='';});
  video.addEventListener('loadedmetadata',()=>{if(!streaming)msg.textContent='';});
  video.addEventListener('error',fail,{once:true});
  active.set(video,null);
  try{
    if(video.canPlayType('application/vnd.apple.mpegurl')){
      video.src=link;await play();
    }else{
      const Hls=await getPlayer();
      if(!video.isConnected)return;
      if(!Hls.isSupported())throw Error('HLS playback unavailable');
      const h=new Hls({capLevelToPlayerSize:true,maxBufferLength:12,maxMaxBufferLength:24});
      active.set(video,h);
      h.on(Hls.Events.ERROR,(_e,data)=>{if(data.fatal)fail();});
      h.on(Hls.Events.MANIFEST_PARSED,play);
      h.loadSource(link);h.attachMedia(video);
    }
  }catch{fail();}
 },{once:false});
}

export async function mountDetails(root){
 if(root.dataset.loadState)return;
 root.dataset.loadState='loading';root.setAttribute('aria-busy','true');
 const id=Number(root.dataset.gameDetails);
 const storeUrl='https://store.steampowered.com/app/'+id+'/';
 const article=el('div','intro-panel');
 try{
   const data=await loadData(id%DETAILS_BUCKETS);
   if(!root.isConnected)return;
   const record=data[id];
   article.append(el('h3',null,'游戏简介'));
   article.append(el('p','intro-text',record?.b??'这款游戏暂没有可展示的简介。'));
   const source=el('a','intro-source',record?.b?'Steam 商店简介节选 · 看完整原文 ↗':'前往 Steam 商店查看 ↗');
   source.href=storeUrl;source.target='_blank';source.rel='noopener noreferrer';article.append(source);
   const clip=safeTrailer(id,record?.u);
   const mediaPanel=el('div','trailer-panel');
   mediaPanel.append(el('h3',null,'官方预告片'));
   if(clip){
      const open=el('button','detail-play','▶ 在本页播放');open.type='button';
      const action=el('div','detail-actions');
      const outgoing=el('a','intro-source','在 Steam 看 ↗');outgoing.href=storeUrl;outgoing.target='_blank';outgoing.rel='noopener noreferrer';
      action.append(open,outgoing);
      const slot=el('div','video-slot');
      mediaPanel.append(action,slot);connectVideo(open,slot,clip);
   }else{
      mediaPanel.append(el('p','intro-text','暂未收录可在本站播放的链接。'));
      const a=el('a','intro-source','到 Steam 查看预告片 ↗');a.href=storeUrl;a.target='_blank';a.rel='noopener noreferrer';mediaPanel.append(a);
   }
   root.replaceChildren(article,mediaPanel);root.dataset.loadState='ready';
 }catch{
   if(!root.isConnected)return;
   root.dataset.loadState='error';
   const text=el('p','intro-text','简介暂未加载。');
   const b=el('button','detail-play','重试');b.type='button';
   b.addEventListener('click',()=>{delete root.dataset.loadState;mountDetails(root);},{once:true});
   const a=el('a','intro-source','到 Steam 查看 ↗');a.href=storeUrl;a.target='_blank';a.rel='noopener noreferrer';
   root.replaceChildren(text,b,a);
 }finally{root.removeAttribute('aria-busy');}
}
