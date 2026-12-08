"""Project only Steam CDN image paths. Never download or rehost artwork."""
import csv, html, json, pathlib, re, sys
from urllib.parse import urlsplit
csv.field_size_limit(100_000_000)
root=pathlib.Path('data')
art=root/'art'
manifest=json.loads((root/'manifest.json').read_text())
ids={g['i'] for name in manifest['chunkPaths'] for g in json.loads((root/name).read_text())}
covers={}
def take(i,raw):
    if i not in ids or not raw:return
    u=urlsplit(html.unescape(raw))
    if u.scheme!='https' or u.netloc not in ('shared.akamai.steamstatic.com','shared.fastly.steamstatic.com'):return
    m=re.fullmatch(rf'/store_item_assets/steam/apps/{i}/((?:[a-f0-9]{{40}}/)?(?:header(?:_alt_assets_\d+)?|capsule_231x87)\.jpg)',u.path)
    if m:covers[i]=m[1]
with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
    for row in csv.DictReader(f):take(int(row['AppID']),row['Header image'])
for p in pathlib.Path('.cache/search').glob('*.json'):
    for b in re.findall(r'<a href="https://store\.steampowered\.com/app/[^"]+"[\s\S]*?</a>',json.loads(p.read_text())['results_html']):
        i=re.search(r'data-ds-appid="(\d+)"',b)
        u=re.search(r'<img src="([^"]+)"',b)
        if i and u:take(int(i[1]),u[1])
art.mkdir(exist_ok=True)
groups={}
for i,path in sorted(covers.items()):groups.setdefault(i//100000,{})[i]=path
for k,g in groups.items():(art/f'{k}.json').write_text(json.dumps(g,separators=(',',':'))+'\n')
(root/'art'/'manifest.json').write_text(json.dumps({'groupSize':100000,'groups':sorted(groups),'coverCount':len(covers),'source':'FronkonGames Header image and Steam storefront search capsules'},ensure_ascii=False)+'\n')
print('Artwork references',len(covers),'of',len(ids))
