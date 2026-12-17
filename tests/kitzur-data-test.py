"""Independent Poppler transcription and source-letter checks for the new calendar."""
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
import gzip,json,re,subprocess,unicodedata
from pathlib import Path
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'kitzur';CACHE=ROOT.parent/'kitzur-sefaria-cache'
schedule=json.loads((OUT/'schedule.json').read_text());entries=schedule['entries'];source=json.loads((OUT/'sources/transcription.json').read_text())
assert sha256((OUT/'sources/artscroll-2026-2027.pdf').read_bytes()).hexdigest()==source['sourceSha256']
xml=subprocess.check_output(['pdftotext','-bbox',str(OUT/'sources/artscroll-2026-2027.pdf'),'-']).decode()
tree=ET.fromstring(xml);words=[]
for e in tree.iter():
 if e.tag.endswith('word'):words.append((float(e.attrib['xMin']),float(e.attrib['yMin']),''.join(c for c in ''.join(e.itertext()) if unicodedata.category(c)!='Cf')))
refs=[]
for col in range(6):
 refs.extend(w[2] for w in sorted([w for w in words if 70+127.333*col<w[0]<134+127.333*col and re.fullmatch(r'\d+:\d+-(?:\d+:)?(?:\d+|End)|Klalim',w[2])],key=lambda w:w[1]))
assert refs==[e['assignment'] for e in source['entries']],(len(refs),len(source['entries']))
assert [e['assignment'] for e in entries if e['kind']!='review']==refs
assert sum(e['kind']=='review' for e in entries)==30
assert sum(e['kind']=='appendix' for e in entries)==1
assert entries[0]['date']=='2026-10-05' and entries[-1]['date']=='2027-10-24'
class Content(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.parts=[]
 def handle_data(self,s):self.parts.append(s)
def letters(s):return Counter(c for c in s if c.isalnum())
books={}
for source_record in json.loads(gzip.decompress((OUT/'sources/sefaria-texts.json.gz').read_bytes())):
 d=source_record['data']
 for i,(h,e) in enumerate(zip(d['he'],d['text'])):books[d['sections'][0]+i]=(h,e)
checked=0
for folder,lang in [('texts','he'),('english','en')]:
 catalog=json.loads((OUT/folder/'index.json').read_text());assert len(catalog['files'])==354
 for date,file in catalog['files'].items():
  raw=(OUT/folder/(date+'.json')).read_bytes();assert len(raw)==file['bytes'] and sha256(raw).hexdigest()==file['sha256']
  d=json.loads(raw);entry=next(e for e in entries if e['date']==date);assert d['english']==entry['english']
  assert d['assignedRefs']==file['refs']
  for u in d['units']:
   m=re.fullmatch(r'Kitzur Shulchan Arukh (\d+):(\d+)(?:-(\d+))?',u['ref']);c,a,z=map(int,[m[1],m[2],m[3] or m[2]])
   expected=books[c][0 if lang=='he' else 1]
   if not expected:assert not u['segments'];continue
   assert [s['n'] for s in u['segments']]==list(range(a,z+1))
   for s in u['segments']:
    parser=Content();parser.feed(expected[s['n']-1]);original=''.join(parser.parts)
    actual=s['text']+''.join(n['text'] for n in s.get('notes',[]))
    assert letters(original)==letters(actual),(date,u['ref'],s['n'],lang,letters(original)-letters(actual),letters(actual)-letters(original))
    checked+=1
print('All 355 printed assignments independently match Poppler; 385 dates, 708 hashed daily files and',checked,'source segments checked.')
