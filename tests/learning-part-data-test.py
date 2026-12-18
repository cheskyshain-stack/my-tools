import gzip,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(path):return json.loads(path.read_text())
def mapping(route):return json.loads(re.search(r'<script type="application/json" id="progress-map">(.*?)</script>',(ROOT/route/'index.html').read_text(),re.S)[1])
canonical={}
for date in read(ROOT/'rambam/texts/index.json')['files']:
 for u in read(ROOT/'rambam/texts'/f'{date}.json')['units']:
  m=re.fullmatch(r'Mishneh Torah, (.+) (\d+)',u['ref'])
  if m:canonical.setdefault(m[1],set()).add(u['ref'])
books={}
for row in json.loads(gzip.decompress((ROOT/'kitzur/sources/sefaria-texts.json.gz').read_bytes())):
 d=row['data']
 for i,chapter in enumerate(d['he']):books[d['sections'][0]+i]=set(map(str,range(1,len(chapter)+1)))
for route in ['rambam','rambam/one','kitzur','chok']:
 p=ROOT/route;model=mapping(route);schedule=read(p/'schedule.json');entries=schedule['entries']
 if route=='rambam':entries=read(p/'earlier.json')['entries']+[{**e,'cycle':47} for e in entries]
 bydate={e['date']:e for e in entries};catalog=read(p/'texts/index.json');daily={}
 assert set(model['days'])==set(bydate)
 for entry in entries:
  key=entry.get('equivalentPdfDate',entry['date'])
  source=read(p/'texts'/f'{key}.json')['units'] if key in catalog['files'] else []
  daily[entry['date']]={u['ref']:u for u in source}
  assert model['days'][entry['date']]==[u['ref'] for u in source]
  for u in source:
   part=model['units'][u['ref']]
   assert part['first']==u['segments'][0]['n'] and part['title']==u.get('shortTitle',u['heRef'])
 for section in model['sections']:
  dates=section['dates'];assert dates==sorted({v['date'] for v in section['visits']}) and section['last']==dates[-1]
  atoms=set()
  for visit in section['visits']:
   unit=daily[visit['date']][visit['ref']];atoms.update(visit['atoms'])
   if route=='kitzur':assert visit['atoms']==list(map(str,[s['n'] for s in unit['segments']]))
   else:assert visit['atoms']==[visit['ref']]
  assert set(section['expected'])==atoms
  if route.startswith('rambam'):
   titles={re.fullmatch(r'Mishneh Torah, (.+) \d+',v['ref'])[1] for v in section['visits']};assert len(titles)==1
   assert set(section['expected'])==canonical[titles.pop()]
   if route=='rambam':assert len({bydate[d]['cycle'] for d in dates})==1
  elif route=='kitzur':assert set(section['expected'])==books[int(section['id'].split(':')[1])]
  else:
   assert {bydate[d]['weekday'] for d in dates}=={0,1,2,3,4,5}
   assert {bydate[d]['saturday'] for d in dates}=={section['id']}
 if route=='rambam':
  sanhedrin=[g for g in model['sections'] if g['id'].startswith('46:') and 'Sanhedrin' in g['id']][0]
  assert len(sanhedrin['expected'])==26 and sanhedrin['dates']==[f'2026-12-{day}' for day in range(12,21)]
 if route=='rambam/one':
  assert len(model['sections'])==83
  slaughter=[g for g in model['sections'] if g['id']=='one:Ritual Slaughter'][0]
  assert len(slaughter['expected'])==14
  assert not any('The Order of Prayer' in g['id'] for g in model['sections'])
 print(route,': exact parts, original paragraph anchors, complete source boundaries and independent milestone coverage verified')
