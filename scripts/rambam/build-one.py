"""Build the published one-chapter track from pinned schedule and existing text."""
from pathlib import Path
from hashlib import sha256
import copy,json,re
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
 if not '2026-12-01'<=key<='2027-12-12':continue
 english=summary[1].strip().replace('\\,',',')
 ref=unquote(urlsplit(description[1].strip()).path).lstrip('/').replace('_',' ')
 ref=re.sub(r'\.(?=\d)', ' ',ref)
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
pdf=json.loads((ROOT/'rambam/schedule.json').read_text());earlier=json.loads((ROOT/'rambam/earlier.json').read_text())
base=earlier['entries']+pdf['entries'];assert len(base)==377
one=[];source_units={};hc={'schema':1,'edition':he_catalog['edition'],'files':{}};ec={'schema':1,'language':'en','files':{}}
for day in base:
 date=day['date'];english,ref=published[date];he=copy.deepcopy(units[ref]['unit']);en=copy.deepcopy(translations[ref]['unit'])
 assert re.fullmatch(r'Mishneh Torah, .+ \d+',ref),ref
 title,chapter=he['heRef'].rsplit(' ',1);title=re.sub(r'^משנה תורה,\s*(?:הלכות\s*)?','',title)
 entry={'date':date,'cycle':None,'hebrew':day['hebrew'],'hebrewYear':day['hebrewYear'],'reading':[title,chapter],'english':english}
 one.append(entry);source_units[date]={'ref':ref,'hebrewSourceDate':units[ref]['date'],'hebrewSourceSha256':units[ref]['sha256'],'englishSourceDate':translations[ref]['date'],'englishSourceSha256':translations[ref]['sha256']}
 for folder,data,catalog in [('texts',{'schema':1,'readingKey':date,'english':english,'edition':he_catalog['edition'],'assignedRefs':[ref],'units':[he]},hc),('english',{'schema':1,'language':'en','readingKey':date,'english':english,'assignedRefs':[ref],'units':[en]},ec)]:
  payload=encoded(data);(OUT/folder/f'{date}.json').write_bytes(payload)
  record={'sha256':sha256(payload).hexdigest(),'bytes':len(payload),'units':1,'refs':[ref],'segments':len(data['units'][0]['segments'])}
  if folder=='english':record['versions']=[en['versionTitle']]
  catalog['files'][date]=record
schedule={'schema':1,'track':1,'start':'2026-12-01','end':'2027-12-12','source':'Hebcal Daily Rambam (1 chapter)','sourceUrl':'https://www.hebcal.com/learning/rambam1','downloadUrl':'https://download.hebcal.com/v4/QAFg6g_4AQT4AgE/hebcal_2026_2029.ics','sourceSha256':source_hash,'hebrewMonths':pdf['hebrewMonths'],'entries':one}
write(OUT/'schedule.json',schedule);write(OUT/'source-units.json',source_units)
for cat,folder in [(hc,'texts'),(ec,'english')]:cat['build']=sha256(encoded(cat['files'])).hexdigest()[:16];write(OUT/folder/'index.json',cat)
html=(ROOT/'rambam/index.html').read_text()
for id,data in [('schedule-data',schedule),('earlier-data',{}),('text-catalog',hc),('english-catalog',ec)]:
 html=re.sub(r'(<script type="application/json" id="'+id+r'">).*?(</script>)',lambda m:m[1]+encoded(data).decode().strip()+m[2],html,flags=re.S)
start=html.index(' let pdf,earlier,entries;');end=html.index(' const introductionNames=',start)
html=html[:start]+''' let pdf,earlier,entries;
 try{
  pdf=JSON.parse($('schedule-data').textContent);
  if(pdf.schema!==1||pdf.track!==1||pdf.entries.length!==377)throw new Error('Invalid one-chapter calendar');
  entries=pdf.entries;
  if(entries.some((e,i)=>e.date!==new Date(Date.parse('2026-12-01T12:00Z')+i*DAY).toISOString().slice(0,10)))throw new Error('Calendar gap');
 }catch{$('load-error').textContent='The calendar could not load. Please reload and try again.';$('load-error').hidden=false;$('options').hidden=true;return;}
'''+html[end:]
for key in ['ViewV2','ProgressV1','ReadingSessionV1','ReadingLanguageV1','BookmarkV1','AutoPlaceV1','AutoLatestV1']:
 html=html.replace('cjRambam'+key,'cjRambamOne'+key)
html=html.replace('rambam-yomi-3','rambam-yomi-1').replace('cj-rambam-progress-v1','cj-rambam-one-progress-v1')
html=html.replace("'/rambam/texts/", "'/rambam/one/texts/").replace("'/rambam/english/", "'/rambam/one/english/")
html=html.replace('https://tools.cjaffa.com/rambam/?date=', 'https://tools.cjaffa.com/rambam/one/?date=')
html=html.replace('3 chapters a day','1 chapter a day').replace('three chapters a day','one chapter a day').replace('3 Chapters','1 Chapter')
html=html.replace("'Cycle '+e.cycle+' · 1 chapter a day'", "'1 chapter a day'")
html=html.replace("'Cycle '+[...new Set(inMonth.map(e=>e.cycle))].join(' / ')+' · 1 chapter a day'", "'1 chapter a day'")
html=html.replace("'\\nCycle '+e.cycle+', one chapter a day. All-day reading, not a sunset reminder.'", "'\\nOne chapter a day. All-day reading, not a sunset reminder.'")
html=html.replace("'UID:rambam-'+e.cycle+'-'", "'UID:rambam-1-'")
html=html.replace('Rambam-Yomi-2026-2027.ics','Rambam-Yomi-1-Chapter-2026-2027.ics').replace('Rambam-progress.json','Rambam-1-chapter-progress.json').replace('Rambam-unreadable-progress.json','Rambam-1-chapter-unreadable-progress.json')
html=html.replace('data-track="3" aria-current="page"','data-track="3"').replace('data-track="1" aria-label=', 'data-track="1" aria-current="page" aria-label=')
html=html.replace('<title>Rambam Yomi | CJ Portal</title>','<title>Rambam Yomi · 1 Chapter | CJ Portal</title>')
html=html.replace('<summary>Progress backup, calendar download &amp; print</summary>','<summary>Progress backup, calendar download &amp; print</summary><p>One-chapter assignments follow <a href="https://www.hebcal.com/learning/rambam1" target="_blank" rel="noopener">Hebcal’s Daily Rambam calendar</a>. Text editions are identified in the reader.</p>')
assert 'cjRambamBookmarkV1' not in html and 'cjRambamProgressV1' not in html
(OUT/'index.html').write_text(html)
print('Built 377 published one-chapter dates with exact pinned Hebrew and English units.')

# Keep exact per-part progress and section milestones aligned with this calendar.
import runpy
runpy.run_path(str(ROOT/'scripts/learning/build-progress.py'))['integrate'](str(OUT.relative_to(ROOT)))
