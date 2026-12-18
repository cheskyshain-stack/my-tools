"""Build a separate calendar from the proven Rambam reader and pinned Kitzur data.

Rambam remains the reader template; this explicit adapter keeps every behavior
in sync while preserving separate routes, text references and browser storage.
"""
from hashlib import sha256
import gzip,importlib.util,json,re,sys
from pathlib import Path
sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'kitzur';CACHE=ROOT.parent/'kitzur-sefaria-cache'
spec=importlib.util.spec_from_file_location('translation',ROOT/'scripts/rambam/build-english.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
EN='Kitzur Shulchan Aruch, trans. Rabbi Avrohom Davis, Metsudah Pub., 1996';HE='Torat Emet 357'
def encoded(d):return (json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def write(path,data):path.write_bytes(encoded(data))
def number(n):
 s=''
 for value,char in [(400,'ת'),(300,'ש'),(200,'ר'),(100,'ק'),(90,'צ'),(80,'פ'),(70,'ע'),(60,'ס'),(50,'נ'),(40,'מ'),(30,'ל'),(20,'כ'),(10,'י'),(9,'ט'),(8,'ח'),(7,'ז'),(6,'ו'),(5,'ה'),(4,'ד'),(3,'ג'),(2,'ב'),(1,'א')]:
  while n>=value:s+=char;n-=value
 s=s.replace('יה','טו').replace('יו','טז');return s+'׳' if len(s)==1 else s[:-1]+'״'+s[-1:]
books={};sources=[]
for saved in json.loads(gzip.decompress((OUT/'sources/sefaria-texts.json.gz').read_bytes())):
 d=saved['data'];sources.append({k:saved[k] for k in ['url','retrievedAt','sha256']})
 assert d['heVersionTitle']==HE and d['versionTitle']==EN
 for i,(h,e) in enumerate(zip(d['he'],d['text'])):books[d['sections'][0]+i]=(h,e)
assert len(books)==221
metadata=json.loads((OUT/'sources/sefaria-index.json').read_text());topics={int(p['wholeRef'].split()[-1]):re.sub(r'^\[.*?\]\s*','',p['heTitle']).strip() for p in metadata['alts']['Topic']['nodes']}
edition={'title':'Sefaria Kitzur Hebrew edition','license':'CC-BY-NC','source':'Sefaria','sourceUrl':'https://www.sefaria.org/Kitzur_Shulchan_Arukh','formatting':'HTML formatting removed; wording and source seif numbers preserved.'}
catalog={'schema':1,'edition':edition,'files':{}};english={'schema':1,'language':'en','files':{}}
entries=[];gaps=[]
for e in json.loads((OUT/'sources/dated.json').read_text())['entries']:
 date=e['date'];assignment=e['assignment'];kind='review' if assignment is None else 'appendix' if assignment=='Klalim' else 'reading';units=[];translated=[];starts=[];lines=[]
 if kind=='reading':
  c,n,c2,z=re.fullmatch(r'(\d+):(\d+)-(?:(\d+):)?(\d+|End)',assignment).groups();c=int(c);n=int(n);c2=int(c2 or c)
  for chapter in range(c,c2+1):
   he,en=books[chapter];start=n if chapter==c else 1;end=int(z) if chapter==c2 and z!='End' else len(he)
   assert 1<=start<=end<=len(he),(date,assignment,start,end,len(he))
   ref=f'Kitzur Shulchan Arukh {chapter}:{start}'+(f'-{end}' if end!=start else '')
   hr=f'סימן {number(chapter)} · סעיפים {number(start)}'+(f'–{number(end)}' if start!=end else '')
   # Preserve divisions and numbering from the selected source. Empty translations stay explicit.
   hs=[{'n':i,'label':number(i),'text':mod.hebrew.plain(he[i-1]).replace('\u2014',' - ')} for i in range(start,end+1)]
   es=[{'n':i,**mod.translate(en[i-1])} for i in range(start,end+1)] if len(en)==len(he) else []
   if not es:gaps.append({'date':date,'ref':ref,'language':'en','reason':'This siman is empty in the selected Metsudah edition.'})
   units.append({'ref':ref,'heRef':topics[chapter]+' · '+hr,'versionTitle':HE,'license':'CC-BY-NC','segmentName':'Seif','segments':hs})
   translated.append({'ref':ref,'versionTitle':EN,'license':'CC-BY','credit':'Translated by Rabbi Avrohom Davis. Metsudah Publications, 1996. Via Sefaria, CC BY 4.0. Formatting and footnote placement adapted.','segments':es})
   lines.append(f'סימן {number(chapter)}\n{number(start)}'+(f'–{number(end)}' if start!=end else ''))
   if start==1:starts.append({'name':f'Siman {chapter}','title':f'סימן {number(chapter)}'})
 else:lines=['חזרה והשלמה'] if kind=='review' else ['כללים']
 eng='Kitzur Shulchan Aruch '+assignment if kind=='reading' else 'Catch up or review' if kind=='review' else 'Klalim appendix'
 entry={'date':date,'hebrew':number(e['hebrewDay'])+' '+e['hebrewMonth'],'hebrewYear':e['hebrewYear'],'reading':lines,'english':eng,'kind':kind,'assignment':assignment,'cycle':5787,'cycleStart':date=='2026-10-05','sectionStarts':starts}
 entries.append(entry)
 if not units:continue
 refs=[u['ref'] for u in units]
 for folder,data,cat in [('texts',{'schema':1,'readingKey':date,'english':eng,'edition':edition,'assignedRefs':refs,'units':units},catalog),('english',{'schema':1,'language':'en','readingKey':date,'english':eng,'assignedRefs':refs,'units':translated},english)]:
  raw=encoded(data);(OUT/folder/f'{date}.json').write_bytes(raw);record={'sha256':sha256(raw).hexdigest(),'bytes':len(raw),'units':len(units),'refs':refs,'segments':sum(len(p['segments']) for p in data['units'])}
  if folder=='english':record['versions']=[EN]*len(units)
  cat['files'][date]=record
schedule={'schema':1,'title':'Kitzur Shulchan Aruch Yomi','start':entries[0]['date'],'end':entries[-1]['date'],'entries':entries}
write(OUT/'schedule.json',schedule)
for cat,folder in [(catalog,'texts'),(english,'english')]:cat['build']=sha256(encoded(cat)).hexdigest()[:16];write(OUT/folder/'index.json',cat)
write(OUT/'sources/text-provenance.json',{'hebrewVersion':HE,'hebrewLicense':'CC-BY-NC','englishVersion':EN,'englishLicense':'CC-BY','chunks':sources,'gaps':gaps,'appendix':'Klalim is not present in the selected Sefaria text. No substitute assignment or text is supplied.'})
html=(ROOT/'rambam/index.html').read_text()
html=re.sub(r'[ \t]*<!-- rambam-track-start -->.*?<!-- rambam-track-end -->\n?','',html,flags=re.S)
html=re.sub(r' // rambam-track-start.*? // rambam-track-end','',html,flags=re.S)
html=html.replace('cj-page-header rambam-header','cj-page-header')
for id,data in [('schedule-data',schedule),('earlier-data',{}),('text-catalog',catalog),('english-catalog',english)]:
 html=re.sub(r'(<script type="application/json" id="'+id+r'">).*?(</script>)',lambda m:m[1]+encoded(data).decode().strip()+m[2],html,flags=re.S)
# Isolate storage, URLs, backup identity and accessible names.
html=html.replace('Rambam','Kitzur').replace('rambam','kitzur').replace('לוח לימוד הרמב״ם היומי','לוח לימוד קיצור שולחן ערוך').replace('kitzur-yomi-3','kitzur-artscroll-5787').replace('3 chapters a day','ArtScroll yearly schedule').replace('3 Chapters','Yearly Schedule').replace('three chapters a day','ArtScroll yearly schedule')
html=html.replace('Kitzur Yomi','Kitzur Shulchan Aruch').replace("startsWith('Mishneh Torah, ')","startsWith('Kitzur Shulchan Arukh ')")
html=html.replace('0 / 377 done','0 / 385 done').replace('all 377 readings','all 385 dates').replace('all 377 readings','all 385 dates')
html=html.replace('December 1, 2026 through December 12, 2027','October 5, 2026 through October 24, 2027').replace('December 2026 through December 2027','October 2026 through October 2027').replace('min="2026-12-01" max="2027-12-12"','min="2026-10-05" max="2027-10-24"')
start=html.index(' let pdf,earlier,entries;');end=html.index(' function decorateStarts',start)
html=html[:start]+''' let entries;
 try{
  const schedule=JSON.parse($('schedule-data').textContent);entries=schedule.entries;
  if(schedule.schema!==1||entries.length!==385||entries.some((e,i)=>e.date!==new Date(Date.parse('2026-10-05T12:00Z')+i*DAY).toISOString().slice(0,10)))throw new Error('Invalid calendar');
 }catch{$('load-error').textContent='The calendar could not load. Please reload and try again.';$('load-error').hidden=false;$('options').hidden=true;return;}
'''+html[end:]
html=html.replace('Perek 1','Seif 1').replace('New section: ','New siman: ').replace('New section</span>','New siman</span>')
html=html.replace("'Cycle '+e.cycle+' begins'","'Annual cycle begins'").replace("'Cycle '+e.cycle+' · ArtScroll yearly schedule'","'ArtScroll yearly schedule'").replace("'Cycle '+[...new Set(inMonth.map(e=>e.cycle))].join(' / ')+' · ArtScroll yearly schedule'","'ArtScroll yearly schedule'")
start=html.index(' function hebrewMonths(key){');end=html.index(' function renderView()',start)
html=html[:start]+''' function hebrewMonths(key){return [...new Set(entries.filter(e=>e.date.startsWith(key)).map(e=>e.hebrew.split(' ').slice(1).join(' ')))].join(' / ');}
'''+html[end:]
html=html.replace("!['CC-BY-NC','Public Domain','CC0'].includes(p.license)","p.license!=='CC-BY'")
html=html.replace("translated.license==='CC-BY-NC'?'https://creativecommons.org/licenses/by-nc/':'https://creativecommons.org/publicdomain/zero/1.0/'","translated.license==='CC-BY'?'https://creativecommons.org/licenses/by/4.0/':'https://creativecommons.org/licenses/by-nc/'")
# Bookmarks target only real assigned text references, including split simanim.
html=html.replace('<div class="day-actions">','<div id="review-help" hidden></div><div class="day-actions">',1)
html=html.replace("updateReadButton();const e=byDate.get(selected);", "updateReadButton();const e=byDate.get(selected);renderSpecialDay(e);")
pos=html.index(' function renderLesson(){')
html=html[:pos]+''' function renderSpecialDay(e){
  const help=$('review-help');help.hidden=e.kind==='reading';$('read-text').hidden=e.kind!=='reading';if(help.dataset.date===e.date)return;help.dataset.date=e.date;help.replaceChildren();
  if(e.kind==='review'){
   help.append(node('p','ArtScroll reserves Adar I for catching up on missed days or reviewing difficult halachos. Choose any earlier assigned reading. Done marks this review day.'));
   const label=node('label','Review a reading '),select=node('select');select.id='review-date';select.setAttribute('aria-label','Choose an earlier reading to review');
   const earlier=entries.filter(x=>x.kind==='reading'&&x.date<e.date);earlier.forEach(x=>{const option=node('option',dayFormat.format(asDate(x.date))+' · '+x.assignment);option.value=x.date;select.append(option);});select.value=earlier.at(-1).date;
   const open=node('button','Open reading');open.type='button';open.addEventListener('click',()=>{selectDate(select.value);openReading();});label.append(select);help.append(label,open);
  }else if(e.kind==='appendix'){
   help.append(node('p','Today’s assignment is the Klalim appendix. This appendix is not included in the Sefaria edition used here, so its text is unavailable in this reader. Use your Kitzur volume for this reading.'));
  }
 }
'''+html[pos:]
# Source attribution stays compact inside the existing options disclosure.
html=html.replace('<summary>Progress backup, calendar download &amp; print</summary>','<summary>Progress backup, calendar download &amp; print</summary><p>Daily assignments follow <a href="/kitzur/sources/artscroll-2026-2027.pdf" target="_blank" rel="noopener">ArtScroll’s 2026–2027 Kitzur Yomi calendar</a>. Adar I is for catch-up or review. Text: Torat Emet Hebrew and Metsudah English via Sefaria.</p>')
html=html.replace("'\\nCycle '+e.cycle+', ArtScroll yearly schedule. All-day reading, not a sunset reminder.'","'\\nArtScroll yearly schedule. All-day learning, not a sunset reminder.'")
html=html.replace('Cycle start</span>','Annual start</span>').replace("e.cycleStart?', Cycle '+e.cycle+' begins':''","e.cycleStart?', Annual cycle begins':''")
html=html.replace('name="theme-color" content="#142b46"','name="theme-color" content="#faf7f0"')
html=html.replace('</style>','#review-help{font-size:.82rem;line-height:1.6;margin:12px 0}#review-help label{display:block}#review-help select{display:block;width:100%;min-height:44px;max-width:100%;margin:6px 0 10px;border:1px solid #deded5;background:white;padding:6px;border-radius:6px}\n</style>')
assert 'cjRambam' not in html and '/rambam/' not in html
assert "startsWith('Kitzur Shulchan Arukh ')" in html
assert "p.license!=='CC-BY'" in html
(OUT/'index.html').write_text(html)
print('Built',len(entries),'dates,',len(catalog['files']),'daily texts;',len(gaps),'English source gaps')

# Keep exact per-part progress and section milestones aligned with this calendar.
import runpy
runpy.run_path(str(ROOT/'scripts/learning/build-progress.py'))['integrate'](str(OUT.relative_to(ROOT)))
