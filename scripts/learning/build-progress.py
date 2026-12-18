#!/usr/bin/env python3
"""Index exact assigned parts and complete section boundaries from pinned sources."""
import gzip,json,re,sys
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
INTRO={'Transmission of the Oral Law','Positive Mitzvot','Negative Mitzvot','Overview of Mishneh Torah Contents','Order of Prayer','The Order of Prayer'}
def read(path):return json.loads(Path(path).read_text())
def integrate(route,entries=None):
 folder=ROOT/route
 if entries is None:
  schedule=read(folder/'schedule.json');entries=schedule['entries']
  if route=='rambam':entries=read(folder/'earlier.json')['entries']+[{**e,'cycle':schedule['cycle']} for e in entries]
 catalog=read(folder/'texts/index.json');units={};days={};payloads={};groups={}
 expected=defaultdict(set)
 if route.startswith('rambam'):
  for date in read(ROOT/'rambam/texts/index.json')['files']:
   for unit in read(ROOT/'rambam/texts'/f'{date}.json')['units']:
    match=re.fullmatch(r'Mishneh Torah, (.+) (\d+)',unit['ref'])
    if match and match[1] not in INTRO:expected[match[1]].add(unit['ref'])
 elif route=='kitzur':
  for row in json.loads(gzip.decompress((folder/'sources/sefaria-texts.json.gz').read_bytes())):
   value=row['data']
   for i,chapter in enumerate(value['he']):expected[value['sections'][0]+i]=set(map(str,range(1,len(chapter)+1)))
 for entry in entries:
  date=entry['date'];key=entry.get('equivalentPdfDate',date)
  if key not in catalog['files']:days[date]=[];continue
  if key not in payloads:payloads[key]=read(folder/'texts'/f'{key}.json')
  assigned=payloads[key]['units'];days[date]=[u['ref'] for u in assigned]
  for unit in assigned:
   ref=unit['ref'];chapter=re.fullmatch(r'Mishneh Torah, (.+) (\d+)',ref)
   units[ref]={'title':unit.get('shortTitle',unit['heRef']),'first':unit['segments'][0]['n'],'kind':'perek' if chapter and chapter[1] not in INTRO else 'part'}
   group=None;atoms=[ref]
   if route.startswith('rambam') and chapter and chapter[1] in expected:
    # Three-chapter cycles are independent; one-chapter data is its own program.
    identity=f'{entry.get("cycle") or "one"}:{chapter[1]}'
    group=groups.setdefault(identity,{'id':identity,'title':re.sub(r'^משנה תורה,\s*','',unit['heRef']).rsplit(' ',1)[0],'kind':'section','expected':sorted(expected[chapter[1]]),'visits':[]})
   elif route=='kitzur':
    match=re.fullmatch(r'Kitzur Shulchan Arukh (\d+):(\d+)(?:-(\d+))?',ref);assert match,ref
    siman=int(match[1]);atoms=list(map(str,range(int(match[2]),int(match[3] or match[2])+1)))
    assert atoms==list(map(str,[s['n'] for s in unit['segments']]))
    identity=f'siman:{siman}';group=groups.setdefault(identity,{'id':identity,'title':unit['heRef'].split(' · סעיפים')[0],'kind':'siman','expected':sorted(expected[siman],key=int),'visits':[]})
   elif route=='chok':
    identity=entry['saturday'];group=groups.setdefault(identity,{'id':identity,'title':'חק לישראל · '+entry['heParsha'],'kind':'week','expected':[],'visits':[]})
    group['expected'].append(ref)
   if group is not None:group['visits'].append({'date':date,'ref':ref,'atoms':atoms})
 sections=[]
 for group in groups.values():
  seen={atom for visit in group['visits'] for atom in visit['atoms']};required=set(group['expected'])
  if not required.issubset(seen):continue
  dates=sorted({v['date'] for v in group['visits']})
  if route=='chok':
   # Only a complete source-defined Sunday-to-Friday week earns this milestone.
   weekdays={e['weekday'] for e in entries if e['date'] in dates}
   if weekdays!={0,1,2,3,4,5}:continue
  group['expected']=list(dict.fromkeys(group['expected']));group['dates']=dates;group['last']=dates[-1];sections.append(group)
 data={'version':1,'days':days,'units':units,'sections':sections}
 raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
 html=(folder/'index.html').read_text()
 marker='<script type="application/json" id="progress-map">'
 if marker not in html:html=html.replace('<script type="application/json" id="schedule-data">',marker+'{}</script>\n<script type="application/json" id="schedule-data">',1)
 html=re.sub(r'(<script type="application/json" id="progress-map">).*?(</script>)',lambda m:m[1]+raw+m[2],html,flags=re.S)
 (folder/'index.html').write_text(html)
 print('Progress map:',route,len(units),'exact parts;',len(sections),'complete sections')
 return data
if __name__=='__main__':integrate(sys.argv[1] if len(sys.argv)>1 else 'rambam')
