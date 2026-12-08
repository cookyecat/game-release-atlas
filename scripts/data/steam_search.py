"""Capture Steam's public, US-market game-only release search. No credentials."""
import concurrent.futures as cf
import datetime as dt
import json, pathlib, re, time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE='https://store.steampowered.com/search/results/?'
PARAMS={'query':'','count':100,'category1':998,'hidepreorder':1,'sort_by':'Released_DESC','ignore_preferences':1,'infinite':1,'cc':'us','l':'english'}
CACHE=pathlib.Path('.cache/search')
DATE=re.compile(r'search_released[^>]*>([^<]*)')
def get(offset):
    p=CACHE/f'{offset}.json'
    if p.exists():return json.loads(p.read_text())
    for attempt in range(4):
        try:
            url=BASE+urlencode(dict(PARAMS,start=offset))
            with urlopen(Request(url,headers={'User-Agent':'GameReleaseAtlas/1.0 (public catalog audit)'}),timeout=22) as r:
                obj=json.load(r)
            if obj.get('success')!=1 or not obj.get('results_html'):raise ValueError('empty result')
            p.write_text(json.dumps(obj,ensure_ascii=False))
            return obj
        except Exception:
            if attempt==3: raise
            time.sleep(4*(attempt+1))
def main():
    CACHE.mkdir(parents=True,exist_ok=True)
    with cf.ThreadPoolExecutor(max_workers=3) as pool:
        for lo in range(0,45000,600):
            batch=list(pool.map(get, range(lo,lo+600,100)))
            d=[dt.datetime.strptime(x.strip(),'%b %d, %Y').date() for obj in batch for x in DATE.findall(obj['results_html']) if re.fullmatch(r'[A-Za-z]+ \d+, \d{4}',x.strip())]
            if not d:raise ValueError(f'missing dates at {lo}')
            if lo%3000==0:print(lo,d[0],d[-1],flush=True)
            if max(d)<dt.date(2026,1,1):
                print('past January boundary:',lo+600,flush=True);return
            time.sleep(.5)
    raise ValueError('did not reach January boundary')
if __name__=='__main__':main()
