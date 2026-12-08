export const clean = value => String(value ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
export const stateKey = 'game-release-atlas:user-state:v1';
export const key = g => 'steam:' + g.i;
export const pct = g => g.r ? Math.round(100*g.r[0]/(g.r[0]+g.r[1])) : g.s?.[0];
export const sample = g => g.r ? g.r[0]+g.r[1] : g.s?.[1];
export function wilson(positive, n) {
  if (!n) return -1;
  const p=positive/n,z=1.96,z2=z*z;
  return (p+z2/(2*n)-z*Math.sqrt(p*(1-p)/n+z2/(4*n*n)))/(1+z2/n);
}
export function steamRank(g) {
  const n=sample(g);
  if (!n) return -1;
  // Steam Search supplies a rounded percentage. Use its lower rounding bound,
  // and never manufacture or display an exact positive count for that summary.
  const p=g.r ? g.r[0] : n*Math.max(0,pct(g)-.5)/100;
  return wilson(p,n);
}
export function media(g) {
  const comparable=(g.m??[]).filter(m=>m[3]==='pc');
  const mc=comparable.find(m=>m[0]==='Metacritic');
  const oc=comparable.find(m=>m[0]==='OpenCritic');
  if (mc&&oc&&mc[4]&&mc[4]===oc[4]) return ['媒体综合',(mc[1]+oc[1])/2];
  return oc ? [oc[0],oc[1]] : mc ? [mc[0],mc[1]] : null;
}
export function dateCmp(a,b,asc=false) {
  const precision=(b.d.length===10)-(a.d.length===10);
  return precision || (a.d.length===10&&asc?1:-1)*a.d.localeCompare(b.d) || a.i-b.i;
}
export function compare(sort,asc=false) {
  return (a,b)=>{
    if (sort==='date') return dateCmp(a,b,asc);
    const l=sort==='media'?media(a)?.[1]??-1:steamRank(a),r=sort==='media'?media(b)?.[1]??-1:steamRank(b);
    return (l<0)-(r<0) || (asc?1:-1)*(l-r) || (sort==='steam'?(sample(b)??0)-(sample(a)??0):0) || dateCmp(a,b);
  };
}
export const searchable=g=>clean([g.t,g.z,...(g.a??[]),g.i].filter(Boolean).join(' '));
export function matches(g,f,marks={}) {
  const s=marks[key(g)]?.state;
  return (!f.q||clean(f.q).split(' ').every(w=>(g.search??searchable(g)).includes(w))) &&
    (!f.picks||g.pick) && (!f.first||g.first?.startsWith('2026')) &&
    (!f.genres.length||f.genres.some(x=>g.g?.includes(x))) &&
    (f.mark==='all'||f.mark==='unplayed'&&s!=='played'||f.mark===s);
}
export function migrate(marks,aliases) {
  const result=Object.create(null);
  for(const [id,m] of Object.entries(marks??{})) {
    if(!m||!['played','wishlist','unmarked'].includes(m.state)||!Number.isFinite(m.updatedAt)) continue;
    let target=id; const seen=new Set();
    while(Object.hasOwn(aliases??{},target)&&!seen.has(target)){seen.add(target);target=aliases[target];}
    if(!result[target]||result[target].updatedAt<m.updatedAt)result[target]=m;
  }
  return result;
}
export function readQuery(search,genres) {
  const p=new URLSearchParams(search);
  const sort=['media','date'].includes(p.get('sort'))?p.get('sort'):'steam';
  return {q:(p.get('q')??'').slice(0,150),sort,asc:p.get('dir')==='asc',picks:p.get('view')==='picks',first:p.get('first')==='1',
    genres:p.getAll('genre').filter((x,i,a)=>genres.includes(x)&&a.indexOf(x)===i),mark:'all'};
}
export function writeQuery(f) {
  const p=new URLSearchParams();
  if(f.q.trim())p.set('q',f.q.trim());
  if(f.sort!=='steam')p.set('sort',f.sort);
  if(f.asc)p.set('dir','asc');
  if(f.picks)p.set('view','picks');
  if(f.first)p.set('first','1');
  for(const g of f.genres)p.append('genre',g);
  return p.toString();
}
