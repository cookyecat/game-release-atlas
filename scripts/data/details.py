"""Build linked game-intro sidecars from the same pinned CSV and optional Steam checks.

No images, streams or full store descriptions are mirrored.
"""
import collections, csv, html, json, pathlib, re, sys
from urllib.parse import urlsplit, urlunsplit
BUCKETS=127
ROOT=pathlib.Path('data')
OUT=ROOT/'details'
SRC=pathlib.Path('.cache/details')
steam_host=re.compile(r'video\.(?:akamai|fastly)\.steamstatic\.com')
def video_for(i,u):
    try:p=urlsplit(u.strip())
    except ValueError:return None
    if p.scheme!='https' or not steam_host.fullmatch(p.netloc):return None
    if not re.fullmatch(rf'/store_trailers/{i}/\d+/[a-f0-9]{{40}}/\d+/hls_264_master\.m3u8',p.path):return None
    return urlunsplit(('https',p.netloc,p.path,'',''))

def excerpt(raw):
    # Never publish source HTML or an entire long vendor description.
    s=html.unescape(html.unescape(raw or ''))
    s=re.sub(r'</?(?:br|p|div|li|h\d)[^>]*>', ' ',s,flags=re.I)
    s=re.sub(r'</?[A-Za-z][^<>]{0,220}>',' ',s)
    s=re.sub(r'\s+',' ',s).strip(' \t·—')
    s=re.sub(r'^about (?:the|this) game\s*[:.·-]*\s*','',s,flags=re.I)
    if len(s)<12 or not re.search(r'\w',s):return ''
    han=len(re.findall(r'[\u3400-\u9fff]',s))
    if han>=6 and han*5>=min(len(s),100):
        cap=50; sample=s[:cap]
        cut=max(sample.rfind(x) for x in '。！？；')
        return sample[:cut+1] if cut>=19 else sample.rstrip('，、 ')+'…' if len(s)>cap else sample
    tokens=s.split()
    cap=17
    segment=' '.join(tokens[:cap])[:134]
    end=max(segment.rfind('. '),segment.rfind('! '),segment.rfind('? '))
    if end>=55 and len(s)>len(segment):return segment[:end+1]
    return segment.rstrip(' ,;–—')+('…' if len(s)>len(segment) else '')

def write(path,z):
    path.write_text(json.dumps(z,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')

def main():
    csv.field_size_limit(100_000_000)
    version=json.loads((ROOT/'manifest.json').read_text())
    valid={g['i'] for file in version['chunkPaths'] for g in json.loads((ROOT/file).read_text())}
    source={}
    with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            i=int(r['AppID'])
            if i not in valid:continue
            raw=r.get('About the game','')
            desc=excerpt(raw)
            vid=next((x for u in r.get('Movies','').split(',') if (x:=video_for(i,u))),None)
            if desc or vid:source[i]={'b':desc or None,'u':vid}
    checks_file=ROOT/'input'/'official-details.json'
    checks=json.loads(checks_file.read_text()) if checks_file.exists() else {}
    for file in SRC.glob('*.json'):
        i=int(file.stem)
        if i not in valid:continue
        data=json.loads(file.read_text()).get(str(i),{}).get('data',{})
        if data.get('steam_appid')!=i or data.get('type')!='game':continue
        intro=excerpt(data.get('short_description',''))
        movies=[m for m in data.get('movies',[]) if isinstance(m,dict)]
        movies.sort(key=lambda m:not m.get('highlight'))
        vid=next((w for m in movies if (w:=video_for(i,m.get('hls_h264','')))),None)
        if intro or vid:checks[str(i)]={'b':intro or None,'u':vid}
    write(checks_file,checks)
    for identifier,r in checks.items():
        i=int(identifier)
        if i not in valid:continue
        a=source.setdefault(i,{'b':None,'u':None})
        if r.get('b'):a.update(b=r['b'],c=True)
        if (v:=video_for(i,r.get('u') or '')):a['u']=v
    shards=collections.defaultdict(dict)
    for i,o in sorted(source.items()):
        shards[i%BUCKETS][str(i)]={k:v for k,v in o.items() if v}
    OUT.mkdir(exist_ok=True)
    for n,rows in shards.items():write(OUT/f'{n}.json', rows)
    meta={'schemaVersion':1,'buckets':BUCKETS,'rowCount':len(valid),'introCount':sum(bool(x.get('b')) for x in source.values()),
          'trailerLinks':sum(bool(x.get('u')) for x in source.values()),'steamChecks':len(checks),
          'source':'FronkonGames pinned data and Steam shop details; trailers linked, not mirrored',
          'snapshotDate':version['coverage']['snapshotDate']}
    write(OUT/'manifest.json',meta);print(json.dumps(meta,ensure_ascii=False))
if __name__=='__main__':main()
