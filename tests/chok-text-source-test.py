"""Independent text check, without importing the Chok builder or its HTML parser."""
from pathlib import Path
from html.parser import HTMLParser
from hashlib import sha256
import gzip,json,re
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text())
def flat(v):
 if isinstance(v,str):return [v]
 return sum((flat(x) for x in v),[]) if isinstance(v,list) else []
class Words(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.words=[]
 def handle_data(self,value):self.words.append(value)
def visible(s):
 p=Words();p.feed(s);return re.sub(r'\s+','', ''.join(p.words).replace('\u2014','-'))
def identity(s):return re.sub(r'\s+','',s.replace('\u2014','-'))
class WikiWords(HTMLParser):
 def __init__(self):super().__init__();self.skip=[];self.words=[]
 def handle_starttag(self,tag,attrs):
  if tag not in ['br','hr','img','input','meta','link','wbr']:
   self.skip.append(bool(set(dict(attrs).get('class','').split())&{'mw-editsection','toc','reference','mw-references-wrap','noprint'}))
 def handle_endtag(self,tag):
  if self.skip:self.skip.pop()
 def handle_data(self,data):
  if not any(self.skip):self.words.append(data)
wiki={}
for v in json.loads(gzip.decompress((ROOT/'chok/sources/wikisource-zohar.json.gz').read_bytes())):
 parser=WikiWords();parser.feed(v['html']);wiki[v['revid']]=identity(''.join(parser.words))
mapping=load('chok/sources/zohar-mapping.json')
for segments in mapping.values():
 for s in segments:
  if s:assert s['similarity']>=.9 and identity(s['text']) in wiki[s['revid']]
records=json.loads(gzip.decompress((ROOT/'chok/sources/texts.json.gz').read_bytes()))
for r in records:assert sha256(json.dumps(r['data'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()==r['sha256']
texts={r['ref']:r['data'] for r in records}
sheets=json.loads(gzip.decompress((ROOT/'chok/sources/sheets.json.gz').read_bytes()))['sheets']
for s in sheets:assert sha256(json.dumps(s['data'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()==s['sha256']
bySheet={s['data']['id']:s['data'] for s in sheets};checked=0
for e in load('chok/schedule.json')['entries']:
 if e['kind']!='reading':continue
 payload=load('chok/texts/'+e['date']+'.json')
 for part in payload['units']:
  sid,node=re.fullmatch(r'Chok (\d+):(\d+T?)',part['ref']).groups()
  for preface in part.get('preface',[]):
   original=next(s for s in bySheet[int(sid)]['sources'] if s['node']==preface['node'])
   assert visible(original['outsideText'])==identity(preface['text'])
  if part.get('sourceRef'):
   d=texts[part['sourceRef']]
   if part['versionTitle']=='Text unavailable':assert part['segments'][0]['unavailable'];continue
   if part['versionTitle'].startswith('Wikisource Zohar'):
    expected=mapping[part['ref']];assert part['license']=='CC-BY-SA';assert len(expected)==len(part['segments'])
    for source,segment in zip(expected,part['segments']):
     if source:assert segment['text']==source['text']
     else:assert segment['unavailable']
   else:
    assert part['versionTitle']==d['heVersionTitle'] and part['license']==d['heLicense']
    rows=flat(d['he']);assert len(rows)==len(part['segments'])
    for i,(raw,segment) in enumerate(zip(rows,part['segments'])):
     assert segment['n']==i+1
     assert visible(raw)==identity(segment['text']),(e['date'],part['sourceRef'],i)
  else:
   source=next(s for s in bySheet[int(sid)]['sources'] if str(s['node'])==node)
   assert visible(source['outsideText'])==''.join(identity(s['text']) for s in part['segments'])
   assert part['license']=='CC-BY-SA' and part['sheetUrl'].endswith('/'+sid)
  checked+=1
gold=load('chok/texts/2026-12-01.json')
verse=next(p for p in gold['units'] if p.get('sourceRef')=='Genesis 37:11-15')
assert re.sub('[\u0591-\u05c7]','',verse['segments'][0]['text']).startswith('ויקנאו')
print('Independently verified',checked,'Hebrew/Targum/sheet units: all source words, ordering, selection IDs, editions, licenses and archive hashes preserved.')
