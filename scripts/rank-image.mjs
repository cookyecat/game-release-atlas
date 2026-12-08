import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=new URL(process.argv[2]??'http://localhost:8000/rank/');
const mode=process.argv[3]==='media'?'media':'steam';
base.searchParams.set('source',mode);
await mkdir('exports',{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROME||undefined});
try{
 for(const [width,height,label] of [[2560,1440,'desktop'],[390,844,'phone']]){
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:label==='phone'?2:1});
  await p.goto(base.href);
  await p.waitForSelector('html[data-rank=ready]');
  await p.evaluate(async()=>{const timeout=new Promise(r=>setTimeout(r,5000));await Promise.race([timeout,Promise.all([...document.querySelectorAll('.rank-tile img')].map(i=>i.decode().catch(()=>{})))]);});
  const outfile='exports/atlas-2026-'+mode+'-'+label+'.png';
  await p.screenshot({path:outfile});
  console.log(outfile);await p.close();
 }
}finally{await b.close();}
