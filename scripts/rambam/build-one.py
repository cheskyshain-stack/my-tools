"""Build the published one-chapter track from pinned schedule and existing text."""
from pathlib import Path
from hashlib import sha256
import copy,json,re,subprocess
from datetime import date as Date,timedelta
from urllib.parse import unquote,urlsplit
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'rambam/one'
def encoded(data):return (json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def write(path,data):path.write_bytes(encoded(data))
raw=(ROOT/'rambam/sources/hebcal-rambam1-2026-2029.ics').read_bytes();source_hash=sha256(raw).hexdigest()
assert source_hash=='c09899d06a53e741b253ab348e34b8de594ee12d3905b919140ff29c8bf7cd5d'
published={}
for event in raw.decode().replace('\r\n ','').split('BEGIN:VEVENT')[1:]:
 date=re.search(r'^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})',event,re.M)
 summary=re.search(r'^SUMMARY:(.*)',event,re.M)
 description=re.search(r'^DESCRIPTION:(.*)',event,re.M)
 assert date and summary and description
 key='-'.join(date.groups())
 english=summary[1].strip().replace('\\,',',')
 ref=unquote(urlsplit(description[1].strip()).path).lstrip('/').replace('_',' ')
 name,address=ref.split('.',1);ref=name+' '+address.replace('.',':')
 assert ref=='Mishneh Torah, '+english,(key,ref,english)
 assert key not in published
 published[key]=(english,ref)
he_catalog=json.loads((ROOT/'rambam/texts/index.json').read_text());en_catalog=json.loads((ROOT/'rambam/english/index.json').read_text())
units={};translations={}
for folder,target,catalog in [('texts',units,he_catalog),('english',translations,en_catalog)]:
 for date,file in catalog['files'].items():
  data_raw=(ROOT/f'rambam/{folder}/{date}.json').read_bytes();assert sha256(data_raw).hexdigest()==file['sha256']
  for unit in json.loads(data_raw)['units']:
   if unit['ref'] in target:assert target[unit['ref']]['unit']==unit
   target[unit['ref']]={'unit':unit,'date':date,'sha256':file['sha256']}
# The two published introduction dates delimit one complete cycle. Do not
# extrapolate assignments from the three-chapter program or a date offset.
starts=[date for date,(english,_) in published.items() if english=='Transmission of the Oral Law 1-21']
assert starts==['2026-02-03','2028-11-16'],starts
first,next_cycle=map(Date.fromisoformat,starts)
dates=[(first+timedelta(days=i)).isoformat() for i in range((next_cycle-first).days)]
assert len(dates)==1017 and published[dates[-1]][0]=='Kings and Wars 12'
labels=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/rambam/one-dates.mjs')],input=encoded(dates)))
pdf=json.loads((ROOT/'rambam/schedule.json').read_text());earlier=json.loads((ROOT/'rambam/earlier.json').read_text())
for day in earlier['entries']+pdf['entries']:
 assert labels[day['date']]=={k:day[k] for k in ['hebrew','hebrewYear']},day['date']
def numeral(n):
 letters=''
 for value,letter in [(400,'ת'),(300,'ש'),(200,'ר'),(100,'ק'),(90,'צ'),(80,'פ'),(70,'ע'),(60,'ס'),(50,'נ'),(40,'מ'),(30,'ל'),(20,'כ'),(10,'י'),(9,'ט'),(8,'ח'),(7,'ז'),(6,'ו'),(5,'ה'),(4,'ד'),(3,'ג'),(2,'ב'),(1,'א')]:
  while n>=value:letters+=letter;n-=value
 letters=letters.replace('יה','טו').replace('יו','טז')
 return letters+'׳' if len(letters)==1 else letters[:-1]+'״'+letters[-1]
def assigned(ref):
 if ref in units:return [(ref,None,None)]
 overview=re.fullmatch(r'(Mishneh Torah, Overview of Mishneh Torah Contents) (\d+):1-(\d+):(\d+)',ref)
 if overview:
  name,start,end,paragraph=overview.groups()
  assert len(units[f'{name} {end}']['unit']['segments'])==int(paragraph)
  return [(f'{name} {n}',None,None) for n in range(int(start),int(end)+1)]
 prayer=re.fullmatch(r'(Mishneh Torah, The Order of Prayer) (\d+)-(\d+)',ref)
 if prayer:return [(f'{prayer[1]} {n}',None,None) for n in range(int(prayer[2]),int(prayer[3])+1)]
 intro=re.fullmatch(r'(Mishneh Torah, (?:Transmission of the Oral Law|Positive Mitzvot|Negative Mitzvot)) (\d+)-(\d+)',ref)
 assert intro,ref
 candidates=[key for key in units if key.startswith(intro[1]+' 1-')];assert len(candidates)==1
 return [(candidates[0],int(intro[2]),int(intro[3]))]
def extract(target,source_ref,ref,start,end):
 unit=copy.deepcopy(target[source_ref]['unit'])
 if start is not None:
  unit['ref']=ref;unit['segments']=[s for s in unit['segments'] if start<=s['n']<=end]
  assert [s['n'] for s in unit['segments']]==list(range(start,end+1)),ref
  if 'heRef' in unit:unit['heRef']+=' '+numeral(start)+'־'+numeral(end)
 return unit
one=[];source_units={};hc={'schema':1,'edition':he_catalog['edition'],'files':{}};ec={'schema':1,'language':'en','files':{}}
for index,date in enumerate(dates):
 english,ref=published[date];he=[];en=[];sources=[]
 for source_ref,start,end in assigned(ref):
  he.append(extract(units,source_ref,ref,start,end));en.append(extract(translations,source_ref,ref,start,end))
  sources.append({'ref':he[-1]['ref'],'sourceRef':source_ref,'hebrewSourceDate':units[source_ref]['date'],'hebrewSourceSha256':units[source_ref]['sha256'],'englishSourceDate':translations[source_ref]['date'],'englishSourceSha256':translations[source_ref]['sha256']})
 refs=[u['ref'] for u in he];assert refs==[u['ref'] for u in en]
 title,chapter=he[0]['heRef'].rsplit(' ',1);title=re.sub(r'^משנה תורה,\s*(?:הלכות\s*)?','',title)
 if len(he)>1:chapter+='־'+he[-1]['heRef'].rsplit(' ',1)[1]
 entry={'date':date,'cycle':None,**labels[date],'reading':[title,chapter],'english':english,'cycleDay':index+1}
 one.append(entry);source_units[date]={'ref':ref,**{k:v for k,v in sources[0].items() if k not in ['ref','sourceRef']},'units':sources}
 for folder,data,catalog in [('texts',{'schema':1,'readingKey':date,'english':english,'edition':he_catalog['edition'],'assignedRefs':refs,'units':he},hc),('english',{'schema':1,'language':'en','readingKey':date,'english':english,'assignedRefs':refs,'units':en},ec)]:
  payload=encoded(data);(OUT/folder/f'{date}.json').write_bytes(payload)
  record={'sha256':sha256(payload).hexdigest(),'bytes':len(payload),'units':len(data['units']),'refs':refs,'segments':sum(len(u['segments']) for u in data['units'])}
  if folder=='english':record['versions']=[u['versionTitle'] for u in en]
  catalog['files'][date]=record
schedule={'schema':1,'track':1,'start':dates[0],'end':dates[-1],'cycleDays':len(dates),'nextCycleStart':starts[1],'source':'Hebcal Daily Rambam (1 chapter)','sourceUrl':'https://www.hebcal.com/learning/rambam1','downloadUrl':'https://download.hebcal.com/v4/QAFg6g_4AQT4AgE/hebcal_2026_2029.ics','sourceSha256':source_hash,'entries':one}
write(OUT/'schedule.json',schedule);write(OUT/'source-units.json',source_units)
for cat,folder in [(hc,'texts'),(ec,'english')]:cat['build']=sha256(encoded(cat['files'])).hexdigest()[:16];write(OUT/folder/'index.json',cat)
html=(ROOT/'rambam/index.html').read_text()
for id,data in [('schedule-data',schedule),('earlier-data',{}),('text-catalog',hc),('english-catalog',ec)]:
 html=re.sub(r'(<script type="application/json" id="'+id+r'">).*?(</script>)',lambda m:m[1]+encoded(data).decode().strip()+m[2],html,flags=re.S)
start=html.index(' let pdf,earlier,entries;');end=html.index(' const introductionNames=',start)
html=html[:start]+''' let pdf,earlier,entries;
 try{
  pdf=JSON.parse($('schedule-data').textContent);
  if(pdf.schema!==1||pdf.track!==1||pdf.cycleDays!==1017||pdf.entries.length!==pdf.cycleDays||pdf.start!=='2026-02-03'||pdf.end!=='2028-11-15')throw new Error('Invalid one-chapter calendar');
  entries=pdf.entries;
  if(entries.some((e,i)=>e.cycleDay!==i+1||e.date!==new Date(Date.parse(pdf.start+'T12:00Z')+i*DAY).toISOString().slice(0,10)))throw new Error('Calendar gap');
 }catch{$('load-error').textContent='The calendar could not load. Please reload and try again.';$('load-error').hidden=false;$('options').hidden=true;return;}
'''+html[end:]
for key in ['ViewV2','ProgressV1','ReadingSessionV1','ReadingLanguageV1','BookmarkV1','AutoPlaceV1','AutoLatestV1']:
 html=html.replace('cjRambam'+key,'cjRambamOne'+key)
html=html.replace('rambam-yomi-3','rambam-yomi-1').replace('cj-rambam-progress-v1','cj-rambam-one-progress-v1')
html=html.replace("'/rambam/texts/", "'/rambam/one/texts/").replace("'/rambam/english/", "'/rambam/one/english/")
html=html.replace('https://tools.cjaffa.com/rambam/?date=', 'https://tools.cjaffa.com/rambam/one/?date=')
html=html.replace('3 chapters a day','1 chapter a day').replace('three chapters a day','one chapter a day').replace('3 Chapters','1 Chapter')
html=html.replace("'Cycle '+e.cycle+' · 1 chapter a day'", "'Day '+e.cycleDay.toLocaleString('en-US')+' of '+pdf.cycleDays.toLocaleString('en-US')+' · 1 chapter a day'")
html=html.replace("'Cycle '+[...new Set(inMonth.map(e=>e.cycle))].join(' / ')+' · 1 chapter a day'", "'Day '+byDate.get(selected).cycleDay.toLocaleString('en-US')+' of '+pdf.cycleDays.toLocaleString('en-US')")
html=html.replace("'\\nCycle '+e.cycle+', one chapter a day. All-day reading, not a sunset reminder.'", "'\\nDay '+e.cycleDay+' of '+pdf.cycleDays+'. One chapter a day. All-day reading, not a sunset reminder.'")
html=html.replace("e.english==='Transmission of the Oral Law 1-45'", "e.date===pdf.start")
html=html.replace("'Cycle '+e.cycle+' begins'", "'One-chapter cycle begins'").replace("', Cycle '+e.cycle+' begins'", "', One-chapter cycle begins'")
html=html.replace("done.size+' / '+entries.length", "done.size.toLocaleString('en-US')+' / '+entries.length.toLocaleString('en-US')")
html=html.replace('0 / 377 done','0 / 1,017 done').replace('all 377 readings','all 1,017 readings')
html=html.replace('min="2026-12-01" max="2027-12-12"','min="2026-02-03" max="2028-11-15"')
html=html.replace('December 1, 2026 through December 12, 2027','February 3, 2026 through November 15, 2028')
html=html.replace("  if(key>='2027-01')return pdf.hebrewMonths[Number(key.slice(5,7))-1];\n",'')
# The other track still has its own shorter published window.
html=html.replace("url.searchParams.set('date',selected);link.href=url.href", "url.searchParams.set('date',link.dataset.track==='3'?(selected<'2026-12-01'?'2026-12-01':selected>'2027-12-12'?'2027-12-12':selected):selected);link.href=url.href")
# All 34 months share a measured height. Reuse it when only the date changes.
html=html.replace(' let fitFrame=0;'," let fitFrame=0,fitKey='',fitHeight=0;")
html=html.replace('  if(!width)return;\n  const measure=',"  if(!width)return;\n  const fitStyle=getComputedStyle(visible.querySelector('.cell-reading')),key=view+':'+width+':'+fitStyle.font;\n  if(key===fitKey&&fitHeight){calendar.style.setProperty('--calendar-grid-height',fitHeight+'px');return;}\n  const measure=")
html=html.replace("  if(Number.isFinite(height)&&height>=432)calendar.style.setProperty('--calendar-grid-height',height+'px');", "  if(Number.isFinite(height)&&height>=432){fitKey=key;fitHeight=height;calendar.style.setProperty('--calendar-grid-height',height+'px');}")
html=html.replace(" document.fonts?.ready.then(scheduleFit);document.fonts?.addEventListener('loadingdone',scheduleFit);", " const fontsChanged=()=>{fitKey='';scheduleFit();};\n document.fonts?.ready.then(fontsChanged);document.fonts?.addEventListener('loadingdone',fontsChanged);")
html=html.replace("'UID:rambam-'+e.cycle+'-'", "'UID:rambam-1-'")
html=html.replace('Rambam-Yomi-2026-2027.ics','Rambam-Yomi-1-Chapter-2026-2028.ics').replace('Rambam-progress.json','Rambam-1-chapter-progress.json').replace('Rambam-unreadable-progress.json','Rambam-1-chapter-unreadable-progress.json')
html=html.replace('data-track="3" aria-current="page"','data-track="3"').replace('data-track="1" aria-label=', 'data-track="1" aria-current="page" aria-label=')
html=html.replace('<title>Rambam Yomi | CJ Portal</title>','<title>Rambam Yomi · 1 Chapter | CJ Portal</title>')
html=html.replace('<summary>Progress backup, calendar download &amp; print</summary>','<summary>Progress backup, calendar download &amp; print</summary><p>Full one-chapter cycle: February 3, 2026 through November 15, 2028. 1,017 daily readings, including the introductory readings. Assignments follow <a href="https://www.hebcal.com/learning/rambam1" target="_blank" rel="noopener">Hebcal’s Daily Rambam calendar</a>. Text editions are identified in the reader.</p>')
assert 'cjRambamBookmarkV1' not in html and 'cjRambamProgressV1' not in html
(OUT/'index.html').write_text(html)
print(f'Built {len(dates)} published one-chapter dates, {dates[0]} through {dates[-1]}, with exact pinned Hebrew and English units.')

# Keep exact per-part progress and section milestones aligned with this calendar.
import runpy
runpy.run_path(str(ROOT/'scripts/learning/build-progress.py'))['integrate'](str(OUT.relative_to(ROOT)))
