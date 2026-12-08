"""Small official review/metadata audit. Stop if Steam requests a backoff."""
import csv, datetime as dt, json, pathlib, sys, time
from urllib.parse import urlencode
from urllib.request import urlopen
from urllib.error import HTTPError
csv.field_size_limit(100000000)
def fetch(url):
 with urlopen(url,timeout=9) as f:return json.load(f)
def main():
 p=pathlib.Path('.cache/audit.json')
 out=json.loads(p.read_text()) if p.exists() else {}
 seed={}
 with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
  for r in csv.DictReader(f):
   try:
    d=dt.datetime.strptime(r['Release date'],'%b %d, %Y').date()
    if d.year!=2026 or d>dt.date(2026,12,7):continue
   except ValueError:continue
   seed[int(r['AppID'])]=(d,int(r['Positive'] or 0)+int(r['Negative'] or 0),r['Price']=='0.0' or 'Free To Play' in r['Genres'],int(r['Metacritic score'] or 0)>0)
 # Cover high-volume samples from both Steam and the snapshot, and include January / November long tails.
 ids=set([4259360,1062090,2059170,1566200,979710,3503880,5329810,4592950,5367660])
 ids.update(sorted(seed,key=lambda i:seed[i][1],reverse=True)[:18])
 ids.update(i for i,v in seed.items() if v[3])
 for i in sorted(ids,key=lambda i:(i not in [4259360,1062090,2059170,1566200,979710,3503880,5329810,5367660],-seed.get(i,(None,0))[1],i)):
  if i in out or str(i) in out:continue
  entry={}
  try:
   d=fetch('https://store.steampowered.com/api/appdetails?'+urlencode(dict(appids=i,cc='us',l='english'))).get(str(i),{})
   if d.get('success'):
    s=d['data']; rr=s.get('release_date',{})
    entry['store']={'type':s.get('type'),'is_free':s.get('is_free'),'release':rr,'mc':s.get('metacritic'),'genres':[x['description'] for x in s.get('genres',[])],'name':s.get('name')}
    out[str(i)]=entry;p.write_text(json.dumps(out,ensure_ascii=False))
    if s.get('type')=='game' and rr.get('coming_soon') is False:
     scope='all' if s.get('is_free') else 'steam'
     rev=fetch(f'https://store.steampowered.com/appreviews/{i}?'+urlencode(dict(json=1,filter='all',language='all',purchase_type=scope,filter_offtopic_activity=1,num_per_page=1))).get('query_summary',{})
     if all(isinstance(rev.get(k),int) for k in ['total_positive','total_negative','total_reviews']) and rev['total_positive']+rev['total_negative']==rev['total_reviews']:
      entry['reviews']=[rev['total_positive'],rev['total_negative'],scope]
   out[str(i)]=entry;p.write_text(json.dumps(out,ensure_ascii=False))
   print(i,entry.get('store',{}).get('name'),entry.get('store',{}).get('type'),entry.get('reviews'),flush=True)
   time.sleep(1.3)
  except HTTPError as e:
   print('Steam HTTP',e.code,'stopping audit',flush=True);break
  except (OSError,ValueError,KeyError) as e:
   print(i,type(e).__name__,flush=True)
if __name__=='__main__':main()
