"""Offline, repeatable build of the public release snapshot, without API keys."""
import argparse, collections as C, csv, datetime as dt, hashlib, html, json, pathlib, re, shutil, tempfile
from zoneinfo import ZoneInfo

REV='3466fde01ee75553ad9cfa3f67a84f3969ae7694'
DATASET='https://huggingface.co/datasets/FronkonGames/steam-games-dataset'
CSV_HASH='7a55eeb8ac47044029c1095c26a21a98d97a44722a747bf5f70e3b6bbcdb89d6'
GAME_GENRES={'Action','Adventure','Casual','Indie','Massively Multiplayer','Racing','RPG','Simulation','Sports','Strategy','Free To Play','Early Access'}
GAME_CATS={'Single-player','Multi-player','PvP','Co-op','MMO','Online PvP','Online Co-op','Steam Achievements'}
TERMINAL_MARKER=re.compile(r'(?:\b(?:demo|playtest|play test|soundtrack|dlc|prologue|trial version|test server)\s*$|\b(?:demo version|original soundtrack)\b|(?:试玩版|测试服|序章)$)',re.I)
DATE_TEXT=re.compile(r'search_released[^>]*>([^<]*)')
DATE_ORD={m:i for i,m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(),1)}
SCORE=re.compile(r'([0-9]{1,3})% of (?:the )?([\d,]+) user reviews?')
csv.field_size_limit(100_000_000)

def date(s):
    if (m:=re.fullmatch(r'([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})',s.strip())) and m[1] in DATE_ORD:
        try:return dt.date(int(m[3]),DATE_ORD[m[1]],int(m[2]))
        except ValueError:return None
    return None

def steam_rows(paths):
    out={}
    for p in sorted(paths):
        obj=json.loads(p.read_text())
        for b in re.findall(r'<a href="https://store\.steampowered\.com/app/[^"]+"[\s\S]*?</a>',obj['results_html']):
            m=re.search(r'data-ds-appid="(\d+)"',b)
            t=re.search(r'class="title">([^<]+)',b)
            dates=DATE_TEXT.findall(b)
            if not(m and t and dates and (d:=date(dates[0]))):continue
            i=int(m[1]); r={'i':i,'t':html.unescape(t[1]).strip(),'d':str(d),'v':'store'}
            if (h:=SCORE.search(html.unescape(b))) and 0<=int(h[1])<=100 and int(h[2].replace(',',''))>0:
                r['s']=[int(h[1]),int(h[2].replace(',',''))]
            out[i]=r
    return out

def atomic_snapshot(tmp,p):
    p.mkdir(parents=True,exist_ok=True)
    for f in tmp.glob('*.json'):
        if f.name!='manifest.json':f.replace(p/f.name)
    (tmp/'manifest.json').replace(p/'manifest.json')
    keep=set(json.loads((p/'manifest.json').read_text())['chunkPaths'])
    for f in p.glob('rows-*.json'):
        if f.name not in keep:f.unlink()

def write(path,thing):
    path.write_text(json.dumps(thing,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--csv',type=pathlib.Path,required=True)
    ap.add_argument('--as-of',default='2026-12-08')
    ap.add_argument('--snapshot-date',default='2026-12-06')
    ap.add_argument('--snapshot-revision',default=REV)
    ap.add_argument('--store',type=pathlib.Path,default=pathlib.Path('.cache/search'))
    ap.add_argument('--audit',type=pathlib.Path,default=pathlib.Path('data/input/official-audit.json'))
    x=ap.parse_args()
    cutoff=dt.date.fromisoformat(x.as_of); snapshot_date=dt.date.fromisoformat(x.snapshot_date)
    old=pathlib.Path('data/manifest.json')
    sha=hashlib.file_digest(x.csv.open('rb'),'sha256').hexdigest()
    if x.snapshot_revision==REV and CSV_HASH and sha!=CSV_HASH:raise ValueError('Pinned CSV SHA-256 mismatch')
    store_evidence=pathlib.Path('data/input/store-search.json')
    cached=list(x.store.glob('*.json'))
    if cached:
        store=steam_rows(cached)
        store_evidence.parent.mkdir(parents=True,exist_ok=True)
        write(store_evidence,{'pages':len(cached),'rows':list(store.values())})
    else:
        captured=json.loads(store_evidence.read_text())
        store={g['i']:g for g in captured['rows']}
    store_pages=len(cached) if cached else captured['pages']
    audit=json.loads(x.audit.read_text()) if x.audit.exists() else {}
    monthly=C.defaultdict(CounterGeneric); excluded=C.Counter(); pending=[]; rows={}
    def hold(i,t,d,reason):
        excluded[reason]+=1
        if d.month in range(1,13):monthly[d.month][reason]+=1
        if reason not in ('future_or_after_snapshot','duplicate_appid'):
            pending.append({'appid':i,'title':t,'date':str(d),'reason':reason})
    with x.csv.open(encoding='utf-8-sig',newline='') as f:
        for o in csv.DictReader(f):
            t=o['Name'].strip(); i=int(o['AppID']); d=date(o['Release date'])
            if not d:
                if '2026' in o['Release date']:excluded['unparsed_2026_date']+=1
                continue
            if d.year!=2026:continue
            official=store.get(i); check=audit.get(str(i),{}).get('store',{})
            genres=set(filter(None,map(str.strip,o['Genres'].split(','))))
            cats=set(o['Categories'].split(','))
            if check and (check['type']!='game' or check['release'].get('coming_soon') is not False):
                hold(i,t,d,'official_non_game_or_unreleased');continue
            if check.get('genres') and not set(check['genres']) & GAME_GENRES:
                hold(i,t,d,'official_non_play_genre');continue
            exact=date(check.get('release',{}).get('date',''))
            if (exact and exact!=d) or (official and official['d']!=str(d)):
                hold(i,t,d,'date_conflict');continue
            if d>cutoff or (d>snapshot_date and not official and not exact):
                hold(i,t,d,'future_or_after_snapshot');continue
            if not t or TERMINAL_MARKER.search(t):
                hold(i,t,d,'possible_demo_dlc_or_prologue');continue
            if not (official or exact or (genres & GAME_GENRES and cats & GAME_CATS)):
                hold(i,t,d,'insufficient_game_type_evidence');continue
            if i in rows:
                hold(i,t,d,'duplicate_appid');continue
            g={'i':i,'t':t,'d':str(d),'v':'official+snapshot' if official or exact else 'snapshot'}
            playable=sorted(genres & GAME_GENRES-{'Early Access'})
            if playable:g['g']=playable
            if 'Early Access' in genres:g['e']='early_access'
            if official and 's' in official:g['s']=official['s']
            if check and check.get('mc'):
                m=check['mc']; score=m.get('score'); url=m.get('url','').split('?')[0]
                if isinstance(score,int) and 0<score<=100 and url.startswith('https://www.metacritic.com/game/pc/'):
                    g['m']=[['Metacritic',score,url,'pc','steam:'+str(i)]]
            if 'm' not in g and not check.get('mc'):
                url=o['Metacritic url'].split('?')[0].strip()
                try:score=int(o['Metacritic score'] or 0)
                except ValueError:score=0
                if 0<score<=100 and re.fullmatch(r'https://www\.metacritic\.com/game/pc/[A-Za-z0-9_-]+/?',url):
                    g['m']=[['Metacritic',score,url,'pc','steam:'+str(i),'snapshot']]
            if (r:=audit.get(str(i),{}).get('reviews')) is not None:g['r']=r
            rows[i]=g
    for i,g in store.items():
        d=dt.date.fromisoformat(g['d'])
        if i in rows or d.year!=2026 or d>cutoff or any(p['appid']==i for p in pending):continue
        if TERMINAL_MARKER.search(g['t']):
            hold(i,g['t'],d,'possible_demo_dlc_or_prologue');continue
        # The search list provides both platform type (category1=998) and published store date.
        rows[i]=g
    if old.exists():
        before=json.loads(old.read_text())
        # Refuse to overwrite good data with an unexpectedly partial audit/snapshot.
        if len(rows)<before['rowCount']*.95:raise ValueError('Unexplained coverage drop; keeping previous snapshot')
    if len(rows)<25000 or len({v['d'][:7] for v in rows.values()})!=12:
        raise ValueError('Expected a real twelve-month snapshot of 25,000+ releases')
    for g in rows.values():
        m=monthly[int(g['d'][5:7])]
        m.update({'games':1,'releaseEvents':1,g['v']:1,'steamScored':int(bool(g.get('s')) or bool(sum(g.get('r',[0,0])[:2]))),
                  'verifiedZeroSteamReviews':int('r' in g and sum(g['r'][:2])==0),'mediaMissing':int('m' not in g)})
    now=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
    def evidence(i):
        g=rows.get(i); e=audit.get(str(i),{})
        return {'appid':i,'title':g and g['t'],'date':g and g['d'],'officialStore':e.get('store'),
                'inOfficialSearchSample':i in store,'officialReviews':e.get('reviews'),'url':f'https://store.steampowered.com/app/{i}/'}
    steam_rated=sum(bool(g.get('r') and sum(g['r'][:2])) or bool(g.get('s') and 'r' not in g) for g in rows.values())
    report={'rowCount':len(rows),'steamRated':steam_rated,'generatedAt':now,'asOfDate':x.as_of,
        'monthly':{f'2026-{m:02}':dict(monthly[m]) for m in range(1,13)},'excluded':dict(excluded),'pending':pending,
        'audit':{'checkedAppDetails':sum(bool(e.get('store')) for e in audit.values()),'exactOfficialReviewSummaries':sum('r' in g for g in rows.values()),'storeSearchPages':store_pages,'januaryAndNovemberExamples':[evidence(i) for i in [3503880,5329810,4259360,342940]],'notes':'Public search samples are not a complete official AppID audit; collection stopped on Steam rate limiting.'},
        'limitations':['Steam only; third-party MIT date snapshot, Steam public US-market spot checks and additions only.','Rows without usable proof or with conflicting dates stay pending; first public release unknown is not guessed.','Official Steamworks app list key, complete historical delistings, console releases, and OpenCritic not included. No affiliate or community data.','Early Access is the snapshot label where present; full historical stage events not established.','Rounded Steam search values are identified as such, not reverse engineered into exact counts. Missing review source is not zero.'],
        'sources':[{'id':'fronkon','url':f'{DATASET}/tree/{x.snapshot_revision}','date':str(snapshot_date),'license':'MIT (source dataset)','market':'source capture market not stated','sha256':sha},
                   {'id':'steam-search','url':'https://store.steampowered.com/search/?category1=998&sort_by=Released_DESC','market':'US','checkedAt':now},
                   {'id':'steam-review','url':'https://partner.steamgames.com/doc/store/getreviews','checkedAt':now},
                   {'id':'steam-metacritic','url':'https://store.steampowered.com/','notes':'PC values from audited Steam detail records or the MIT Steam snapshot, with original-score links.'}]}
    manifest={'schemaVersion':1,'scoreVersion':'wilson-1.96-v1-with-store-rounding-bound','year':2026,'asOfDate':x.as_of,'generatedAt':now,'dataMode':'verified',
              'coverage':{'stores':['steam'],'platforms':['pc'],'snapshotDate':str(snapshot_date),'officialStoreSampleMarket':'US','report':'coverage.json'},
              'rowCount':len(rows),'mediaCount':sum('m' in g for g in rows.values()),'idAliases':{},'genres':sorted({z for g in rows.values() for z in g.get('g',[])})}
    ordered=sorted(rows.values(),key=lambda g:(g['d'],g['i']),reverse=True)
    with tempfile.TemporaryDirectory(dir='.') as td:
        tmp=pathlib.Path(td); files=[]
        for n in range(0,len(ordered),2500):
            f=f'rows-{sha[:8]}-{n//2500:02}.json'; files.append(f);write(tmp/f,ordered[n:n+2500])
        manifest['chunkPaths']=files;write(tmp/'coverage.json',report);write(tmp/'manifest.json',manifest);atomic_snapshot(tmp,pathlib.Path('data'))
    print(json.dumps({k:report[k] for k in ['rowCount','steamRated','excluded']},ensure_ascii=False),manifest['mediaCount'])
def CounterGeneric():return C.Counter()
if __name__=='__main__':main()
