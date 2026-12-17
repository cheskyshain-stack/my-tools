"""Match Chok's Zohar selections to a licensed, pinned Wikisource transcription.

Both opening and closing letter anchors must match uniquely within a bounded
passage, and the entire letter sequence must be at least 90 percent similar.
Copy only Wikisource's actual text. Ambiguous or unmatched passages stay gaps.
This is an edition mapping, never an invented or corrected transcription.
"""
from pathlib import Path
from html.parser import HTMLParser
from difflib import SequenceMatcher
from hashlib import sha256
import gzip,json,re
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'chok/sources'
class Plain(HTMLParser):
 def __init__(self):super().__init__();self.out=[];self.depth=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs);classes=a.get('class','').split()
  if self.depth:
   if tag not in ['br','hr','img','input','meta','link','wbr']:self.depth+=1
  elif set(classes)&{'mw-editsection','toc','reference','mw-references-wrap','noprint'}:self.depth=1
  elif tag in ['p','div','li','br']:self.out.append('\n')
 def handle_endtag(self,tag):
  if self.depth:self.depth-=1
  elif tag in ['p','div','li']:self.out.append('\n')
 def handle_data(self,data):
  if not self.depth:self.out.append(data)
def plain(s):
 p=Plain();p.feed(s);return ''.join(p.out).strip().replace('\u2014',' - ')
def flat(v):return [v] if isinstance(v,str) else sum((flat(x) for x in v),[]) if isinstance(v,list) else []
def letters(s):return ''.join(c for c in s if 'א'<=c<='ת')
volumes=json.loads(gzip.decompress((OUT/'wikisource-zohar.json.gz').read_bytes()))
for v in volumes:
 v['plain']=plain(v['html']);v['positions']=[i for i,c in enumerate(v['plain']) if 'א'<=c<='ת'];v['letters']=letters(v['plain'])
def match(source):
 q=letters(plain(source));candidates={}
 if len(q)<35:return None
 for width in [40,30,20]:
  if len(q)<width*2:continue
  for v in volumes:
   start=0
   for trial in range(30):
    a=v['letters'].find(q[:width],start)
    if a<0:break
    start=a+1
    low=a+max(width,int(len(q)*.75)-width);high=a+int(len(q)*1.25)+100
    z=v['letters'].find(q[-width:],low,high)
    if z<0:continue
    end=z+width;found=v['letters'][a:end]
    ratio=SequenceMatcher(None,q,found,autojunk=False).ratio()
    if ratio<.9:continue
    charStart=v['positions'][a];charEnd=v['positions'][end-1]+1
    key=(v['revid'],a,end);candidates[key]={'text':v['plain'][charStart:charEnd], 'sourceTitle':v['title'],'sourceUrl':v['url'],'revid':v['revid'],'start':charStart,'end':charEnd,'similarity':round(ratio,6),'anchorWidth':width,'sourceLettersSha256':sha256(q.encode()).hexdigest()}
  if candidates:break
 if len(candidates)!=1:return None
 return next(iter(candidates.values()))
def match_variant(source):
 strict=match(source)
 if strict:return strict
 q=letters(plain(source));candidates={}
 if len(q)<100:return None
 for v in volumes:
  for offset in [5,10,20,30,40]:
   anchor=q[offset:offset+20];cursor=0
   for trial in range(20):
    a=v['letters'].find(anchor,cursor)
    if a<0:break
    cursor=a+1;estimated=a-offset
    if estimated<0:continue
    tailLow=estimated+int(len(q)*.75);tailHigh=estimated+int(len(q)*1.25)+80
    tails=[]
    for tailOffset in [5,10,20,30,40]:
     needle=q[-tailOffset-20:-tailOffset];z=v['letters'].find(needle,tailLow,tailHigh)
     if z>=0:tails.append(z+20+tailOffset)
    for estimatedEnd in tails:
     # Compare the whole opening and closing wording, allowing small spelling
     # differences between editions. Reject weak or ambiguous boundaries.
     lo=max(0,estimated-25);hi=min(len(v['letters']),estimated+125)
     blocks=SequenceMatcher(None,q[:100],v['letters'][lo:hi],autojunk=False).get_matching_blocks()
     first=next((b for b in blocks if b.a<=8 and b.size>=4),None)
     lo2=max(0,estimatedEnd-125);hi2=min(len(v['letters']),estimatedEnd+25)
     endBlocks=SequenceMatcher(None,q[-100:],v['letters'][lo2:hi2],autojunk=False).get_matching_blocks()
     last=next((b for b in reversed(endBlocks) if b.size>=4 and b.a+b.size>=92),None)
     if first is None or last is None:continue
     start=lo+first.b;end=lo2+last.b+last.size
     found=v['letters'][start:end]
     ratio=SequenceMatcher(None,q,found,autojunk=False).ratio()
     if ratio<.9:continue
     cstart=v['positions'][start];cend=v['positions'][end-1]+1
     while cstart>0 and '\u0590'<=v['plain'][cstart-1]<='\u05ff':cstart-=1
     while cend<len(v['plain']) and '\u0590'<=v['plain'][cend]<='\u05ff':cend+=1
     candidates[(v['revid'],cstart,cend)]={'text':v['plain'][cstart:cend],'sourceTitle':v['title'],'sourceUrl':v['url'],'revid':v['revid'],'start':cstart,'end':cend,'similarity':round(ratio,6),'anchorWidth':20,'method':'edition-variant','sourceLettersSha256':sha256(q.encode()).hexdigest()}
 if not candidates:return None
 ranked=sorted(candidates.values(),key=lambda m:m['similarity'],reverse=True)
 for other in ranked[1:]:
  distinct=ranked[0]['revid']!=other['revid'] or abs(ranked[0]['start']-other['start'])>40 or abs(ranked[0]['end']-other['end'])>40
  if distinct and ranked[0]['similarity']-other['similarity']<.02:return None
 return ranked[0]
records=[]
for f in (ROOT.parent/'chok-source-cache').glob('*.json'):
 if f.stem=='collection':continue
 sheet=json.loads(f.read_text())
 for s in sheet['sources']:
  if s.get('ref','').startswith('Zohar, '):records.append((f'Chok {sheet["id"]}:{s["node"]}',s))
mapped={};found=0;missing=0
for identity,s in records:
 # The sheet's excerpt can be narrower than its broad Zohar chapter reference.
 # Match the actual excerpt, never expand it to the whole referenced chapter.
 paragraphs=[p.strip() for p in plain(s['text']['he']).split('\n') if p.strip()]
 # בילא"ו is the sheet's closing-blessing abbreviation, outside the Zohar
 # passage. Do not extend the copied excerpt into the next Wikisource heading.
 paragraphs=[re.sub(r'''בילא["'׳״]*ו[:.\s]*$''','',p).rstrip() for p in paragraphs]
 segments=[match_variant(p) for p in paragraphs];mapped[identity]=segments;found+=sum(s is not None for s in segments);missing+=sum(s is None for s in segments)
(OUT/'zohar-mapping.json').write_text(json.dumps(mapped,ensure_ascii=False,separators=(',',':'))+'\n')
print('Wikisource mapping:',len(records),'references;',found,'matched paragraphs,',missing,'explicit gaps.')
