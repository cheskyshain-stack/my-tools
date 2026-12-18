"""Generate Chok's separate calendar using the established learning reader.

Selections are pinned source sheets, dated with the Diaspora weekly calendar.
Canonical referenced text uses separately identified, licensed Sefaria editions.
Sheet-written instructions and musar retain their original wording and credit.
"""
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
import gzip, importlib.util, json, re, sys
sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'chok'
spec=importlib.util.spec_from_file_location('translation',ROOT/'scripts/rambam/build-english.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
spec2=importlib.util.spec_from_file_location('chok_fetch',Path(__file__).with_name('fetch-texts.py'))
fetcher=importlib.util.module_from_spec(spec2);spec2.loader.exec_module(fetcher)
LICENSES=['CC-BY','CC-BY-SA','CC-BY-NC','CC-BY-NC-SA','Public Domain','CC0']
def encoded(d):return (json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def write(p,d):p.write_bytes(encoded(d))
def plain(s):return mod.hebrew.plain(s).replace('\u2014',' - ')
def flat(s):
 if isinstance(s,str):return [s]
 return [x for row in s for x in flat(row)] if isinstance(s,list) else []
def number(n):
 s=''
 for v,c in [(400,'ת'),(300,'ש'),(200,'ר'),(100,'ק'),(90,'צ'),(80,'פ'),(70,'ע'),(60,'ס'),(50,'נ'),(40,'מ'),(30,'ל'),(20,'כ'),(10,'י'),(9,'ט'),(8,'ח'),(7,'ז'),(6,'ו'),(5,'ה'),(4,'ד'),(3,'ג'),(2,'ב'),(1,'א')]:
  while n>=v:s+=c;n-=v
 s=s.replace('יה','טו').replace('יו','טז');return s+'׳' if len(s)==1 else s[:-1]+'״'+s[-1:]

sheets=json.loads(gzip.decompress((OUT/'sources/sheets.json.gz').read_bytes()))
bySheet={s['data']['id']:s['data'] for s in sheets['sheets']}
records=json.loads(gzip.decompress((OUT/'sources/texts.json.gz').read_bytes()))
texts={r['ref']:r['data'] for r in records}
wikiMapping=json.loads((OUT/'sources/zohar-mapping.json').read_text())
dated=json.loads((OUT/'sources/dated.json').read_text())
edition={'title':'Chok L’Yisrael: identified Sefaria editions','license':'Per-part source licenses','source':'Sefaria','sourceUrl':'https://www.sefaria.org/collections/'+quote('חק-לישראל'),'formatting':'HTML formatting simplified. Each part identifies its edition. Sheet-written instructions and musar are attributed separately.'}
catalog={'schema':1,'edition':edition,'sources':{},'files':{}};english={'schema':1,'language':'en','files':{}}
gaps=[]
categories={'תורה':'Torah','נביאים':'Nevi’im','כתובים':'Kesuvim','משנה':'Mishnah','גמרא':'Gemara','זוהר':'Zohar','הלכה פסוקה':'Halachah','מוסר':'Mussar','הפטרה':'Haftarah'}

def source_unit(sheet,s,category,night=False,tag=''):
 sid=sheet['id'];identity=f'Chok {sid}:{s["node"]}';sheetUrl=f'https://www.sefaria.org/sheets/{sid}'
 prefix=('ליל שישי · ' if night else '')+category
 name=('Thursday night · ' if night else '')+categories.get(category,category)
 if tag:name=tag+' · '+name
 ref=s.get('ref');d=texts.get(ref,{}) if ref else {}
 if ref:
  version=d.get('heVersionTitle');license=d.get('heLicense');rows=flat(d.get('he',[]))
  valid=version and license in LICENSES and not d.get('heSources') and rows
  mapped=wikiMapping.get(identity)
  if mapped and any(mapped):
   version='Wikisource Zohar (Mantua-based transcription)';license='CC-BY-SA'
   he=[{'n':i+1,'label':str(i+1)+'.','text':m['text']} if m else {'n':i+1,'label':'','text':'This paragraph could not be matched reliably to the licensed transcription. Open the source sheet for the complete selection.','unavailable':True} for i,m in enumerate(mapped)]
   for i,m in enumerate(mapped):
    if m is None:gaps.append({'sheet':sid,'node':s['node'],'ref':ref,'language':'he','paragraph':i+1,'reason':'No unambiguous mapping to the licensed Wikisource transcription.'})
  elif valid:
   he=[{'n':i+1,'label':str(i+1)+'.','text':plain(t)} for i,t in enumerate(rows)]
  else:
   version='Text unavailable';license='CC0';he=[{'n':1,'label':'','text':'This part is not available here in a verified, reusable edition. Open its source sheet to read it.','unavailable':True}]
   gaps.append({'sheet':sid,'node':s['node'],'ref':ref,'language':'he','reason':'No single licensed Hebrew edition in the response.'})
  htitle=prefix+' · '+s.get('heRef',ref)
  source='https://www.sefaria.org/'+quote(ref.replace(' ','_'))
  if mapped and any(mapped):source=next(m['sourceUrl'] for m in mapped if m)
  ev=d.get('versionTitle');el=d.get('license');erows=flat(d.get('text',[]))
  if ev and el in LICENSES and not d.get('sources') and any(erows) and not ref.startswith('Zohar, '):
   en=[{'n':i+1,**mod.translate(t)} for i,t in enumerate(erows)]
   credit=plain(d.get('versionNotes','')) or ev
   credit+=' Via Sefaria. Formatting simplified; translator notes preserved.'
  else:
   en=[];ev='Translation unavailable';el='CC0';credit='No verified reusable English translation is included for this part.'
   gaps.append({'sheet':sid,'node':s['node'],'ref':ref,'language':'en','reason':'No single reusable translation aligned to this selected excerpt.'})
 else:
  version='Chok L’Yisrael source sheet '+str(sid);license='CC-BY-SA'
  paras=[p.strip() for p in plain(s['outsideText']).split('\n') if p.strip()]
  he=[{'n':i+1,'label':'','text':t} for i,t in enumerate(paras)]
  htitle=prefix+' · '+('מוסר' if category=='מוסר' else 'הוספה מסדר הלימוד')
  source=sheetUrl;en=[];ev='Translation unavailable';el='CC0';credit='No English translation is supplied for this sheet-written passage.'
  name+=' · '+('Reading' if category=='מוסר' else 'Supplement')
 part={'ref':identity,'sourceRef':ref,'heRef':htitle,'shortTitle':name,'versionTitle':version,'license':license,'sourceUrl':source,'sheetUrl':sheetUrl,'segmentName':'Paragraph','segments':he}
 if ref and mapped and any(mapped):part['licenseUrl']='https://creativecommons.org/licenses/by-sa/4.0/';part['editionNote']='Wikisource contributors, Mantua-based Zohar transcription. Mapped to this Chok selection using its opening and closing wording. This edition’s spelling and punctuation are preserved; unmatched paragraphs are explicit gaps.'
 trans={'ref':identity,'versionTitle':ev,'license':el,'credit':credit,'sourceUrl':'https://www.sefaria.org/'+quote(ref.replace(' ','_')) if ref else source,'segments':en}
 catalog['sources'][identity]={'ref':ref,'url':source,'sheetUrl':sheetUrl}
 return part,trans

def sheet_units(sid,tag):
 sheet=bySheet[sid];night='ליל שישי' in sheet['title'];category='תורה';units=[];translations=[];preface=[]
 for s in sheet['sources']:
  outside=s.get('outsideText','')
  if re.search(r'<h[12][ >]',outside):
   category=plain(outside).strip();assert category in categories,(sid,category);continue
  if not s.get('ref') and not plain(outside).strip():continue
  if not s.get('ref') and 'outsideText' not in s:raise ValueError(('Unsupported source node',sid,s))
  if not s.get('ref') and category not in ['זוהר','מוסר']:
   preface.append({'node':s['node'],'text':plain(outside),'sourceUrl':f'https://www.sefaria.org/sheets/{sid}','license':'CC-BY-SA'});continue
  part,trans=source_unit(sheet,s,category,night,tag);units.append(part);translations.append(trans)
  if preface:part['preface']=preface;preface=[]
  # Targum is a distinct attributed part, never silently substituted for Hebrew.
  if s.get('ref') and (tr:=fetcher.targum(s['ref'])):
   synthetic={'node':str(s['node'])+'T','ref':tr,'heRef':'תרגום · '+s.get('heRef',s['ref'])}
   p,t=source_unit(sheet,synthetic,category,night,tag);p['shortTitle']=(tag+' · ' if tag else '')+('Thursday night · ' if night else '')+'Targum · '+categories[category];units.append(p);translations.append(t)
 if preface:
  for p in preface:
   original=next(s for s in sheet['sources'] if s['node']==p['node']);part,trans=source_unit(sheet,original,category,night,tag);units.append(part);translations.append(trans)
 return units,translations

entries=[]
for e in dated['entries']:
 date=e['date'];kind=e['kind'];he=e['heParsha'];reading=[he,e['dayName']] if kind=='reading' else [e['heHoliday'] or ('שבת' if kind=='shabbos' else 'שבוע חג'),he or 'חזרה והשלמה']
 if kind=='reading' and e['weekday']==4:reading.append('כולל ליל שישי')
 eng='Chok L’Yisrael · '+e['parsha']+' · '+['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Shabbos'][e['weekday']]
 if kind!='reading':eng=(e['holiday'] or 'Shabbos' if kind=='shabbos' else e['holiday'] or 'Festival week')+' · Review or choose an earlier reading'
 entry={**e,'hebrew':number(e['hebrewDay'])+' '+e['hebrewMonth'],'reading':reading,'english':eng,'sectionStarts':[]}
 entries.append(entry)
 if kind!='reading':continue
 units=[];translated=[]
 for sid in e['sheetIds']:
  sheet=bySheet[sid];tag=sheet['topics'][0]['asTyped'] if len(e['tags'])>1 else ''
  hs,es=sheet_units(sid,tag);units.extend(hs);translated.extend(es)
 refs=[u['ref'] for u in units];assert len(refs)==len(set(refs)),date
 for folder,data,cat in [('texts',{'schema':1,'readingKey':date,'english':eng,'edition':edition,'assignedRefs':refs,'units':units},catalog),('english',{'schema':1,'language':'en','readingKey':date,'english':eng,'assignedRefs':refs,'units':translated},english)]:
  raw=encoded(data);(OUT/folder/f'{date}.json').write_bytes(raw)
  cat['files'][date]={'sha256':sha256(raw).hexdigest(),'bytes':len(raw),'units':len(units),'refs':refs,'segments':sum(len(p['segments']) for p in data['units']),'versions':[p['versionTitle'] for p in data['units']],'licenses':[p['license'] for p in data['units']]}
schedule={'schema':1,'title':'Chok L’Yisrael','start':dated['start'],'end':dated['end'],'region':'Diaspora','entries':entries}
write(OUT/'schedule.json',schedule)
for cat,folder in [(catalog,'texts'),(english,'english')]:
 cat['build']=sha256(encoded(cat)).hexdigest()[:16];write(OUT/folder/'index.json',cat)
write(OUT/'sources/gaps.json',list({(g['sheet'],g['node'],g['language'],g.get('paragraph')):g for g in gaps}.values()))

html=(ROOT/'rambam/index.html').read_text()
html=re.sub(r'[ \t]*<!-- rambam-track-start -->.*?<!-- rambam-track-end -->\n?','',html,flags=re.S)
html=re.sub(r' // rambam-track-start.*? // rambam-track-end','',html,flags=re.S)
html=html.replace('cj-page-header rambam-header','cj-page-header')
for id,data in [('schedule-data',schedule),('earlier-data',{}),('text-catalog',catalog),('english-catalog',english)]:
 html=re.sub(r'(<script type="application/json" id="'+id+r'">).*?(</script>)',lambda m:m[1]+encoded(data).decode().strip()+m[2],html,flags=re.S)
html=html.replace('Rambam','Chok').replace('rambam','chok').replace('Chok Yomi','Chok L’Yisrael').replace('לוח לימוד הרמב״ם היומי','לוח לימוד חק לישראל').replace('chok-yomi-3','chok-diaspora-v1').replace('3 chapters a day','Diaspora · Weekly parsha').replace('3 Chapters','Daily Learning').replace('three chapters a day','Diaspora weekly parsha')
start=html.index(' let pdf,earlier,entries;');end=html.index(' function decorateStarts',start)
html=html[:start]+''' let entries;
 try{
  const schedule=JSON.parse($('schedule-data').textContent);entries=schedule.entries;
  if(schedule.schema!==1||entries.length!==377||entries.some((e,i)=>e.date!==new Date(Date.parse('2026-12-01T12:00Z')+i*DAY).toISOString().slice(0,10)))throw new Error('Invalid calendar');
 }catch{$('load-error').textContent='The calendar could not load. Please reload and try again.';$('load-error').hidden=false;$('options').hidden=true;return;}
'''+html[end:]
html=html.replace("'Cycle '+e.cycle+' begins'","'Bereshit begins'").replace("'Cycle '+e.cycle+' · Diaspora · Weekly parsha'","'Diaspora · Weekly parsha'").replace("'Cycle '+[...new Set(inMonth.map(e=>e.cycle))].join(' / ')+' · Diaspora · Weekly parsha'","'Diaspora · Weekly parsha'")
start=html.index(' function hebrewMonths(key){');end=html.index(' function renderView()',start)
html=html[:start]+''' function hebrewMonths(key){return [...new Set(entries.filter(e=>e.date.startsWith(key)).map(e=>e.hebrewMonth))].join(' / ');}
'''+html[end:]
html=html.replace("!value.ref.startsWith('Mishneh Torah, ')","!/^Chok \\d+:\\d+T?$/.test(value.ref)")
html=html.replace("data.units.some(p=>typeof p.ref", "data.units.some((p,i)=>typeof p.ref")
html=html.replace("!(/^(Torat Emet \\d+|Wikisource Mishneh Torah)$/.test(p.versionTitle))||!['CC-BY-NC','CC-BY-SA'].includes(p.license)","p.versionTitle!==file.versions[i]||p.license!==file.licenses[i]")
html=html.replace("!['CC-BY-NC','Public Domain','CC0'].includes(p.license)","p.license!==file.licenses[i]")
start=html.index(' const sefariaUrl=');end=html.index(' async function dailyEnglish',start)
html=html[:start]+''' const licenseUrl=code=>({'CC-BY':'https://creativecommons.org/licenses/by/4.0/','CC-BY-SA':'https://creativecommons.org/licenses/by-sa/3.0/','CC-BY-NC':'https://creativecommons.org/licenses/by-nc/4.0/','CC-BY-NC-SA':'https://creativecommons.org/licenses/by-nc-sa/4.0/','Public Domain':'https://creativecommons.org/publicdomain/mark/1.0/','CC0':'https://creativecommons.org/publicdomain/zero/1.0/'})[code];
 const sefariaUrl=(ref,version,language='he')=>{const meta=JSON.parse($('text-catalog').textContent).sources[ref];if(!meta)return 'https://www.sefaria.org/collections/חק-לישראל';if(!meta.ref||version?.includes('unavailable'))return meta.sheetUrl;if(language==='he'&&meta.url.startsWith('https://he.wikisource.org/'))return meta.url;const url='https://www.sefaria.org/'+encodeURIComponent(meta.ref.replaceAll(' ','_'));return url+'?lang='+language+(version?'&v'+language+'='+encodeURIComponent(version.replaceAll(' ','_')):'');};
'''+html[end:]
html=html.replace("if(s.text)p.append(node('span',s.label,'text-number'),document.createTextNode(s.text));","if(s.unavailable){p.lang='en';p.dir='ltr';p.classList.add('text-gap');p.textContent=s.text;}else if(s.text)p.append(node('span',s.label,'text-number'),document.createTextNode(s.text));")
html=html.replace('  const pieces=[];','  const pieces=(part.preface||[]).map(s=>node(\'p\',s.text,\'chok-preface\'));')
html=html.replace("'Read on Sefaria: '+ref","'Read source: '+ref")
html=html.replace("$('text-part').options[i].textContent='Part '+(i+1)+' of '+textPayload.units.length;","$('text-part').options[i].textContent=(i+1)+'. '+textPayload.units[i].shortTitle;")
html=html.replace("part.license==='CC-BY-SA'?'https://creativecommons.org/licenses/by-sa/':'https://creativecommons.org/licenses/by-nc/'","licenseUrl(part.license)")
html=html.replace("$('text-license').href=licenseUrl(part.license);","$('text-license').href=part.licenseUrl||licenseUrl(part.license);$('text-source').textContent=part.versionTitle.startsWith('Wikisource Zohar')?'Read on Wikisource':'Read source';$('text-edition').textContent=part.versionTitle+(part.editionNote?' · '+part.editionNote:'');")
html=html.replace("$('text-credit').hidden=false;","$('text-credit').hidden=false;$('text-license').hidden=part.versionTitle==='Text unavailable';")
html=html.replace("$('english-attribution').textContent=translated.credit;","$('english-attribution').textContent=translated.credit;$('english-license').hidden=translated.versionTitle==='Translation unavailable';")
html=html.replace("translated.license==='CC-BY-NC'?'https://creativecommons.org/licenses/by-nc/':'https://creativecommons.org/publicdomain/zero/1.0/'","licenseUrl(translated.license)")
html=html.replace('Hebrew text via Sefaria. Source wording and paragraph numbers preserved; formatting simplified.','Text via Sefaria. Source wording preserved; paragraph numbers within each selection and formatting adapted. Sheet supplements: חק לישראל, CC BY-SA. Each referenced part identifies its own edition.')
html=html.replace('An English translation of this part is not available in the selected Sefaria edition. You can still read the Hebrew.','A verified English translation of this selected passage is not included here. You can read the Hebrew or open the source.')
html=html.replace('<div class="day-actions">','<div id="special-help" hidden></div><div class="day-actions">',1)
html=html.replace('updateReadButton();const e=byDate.get(selected);','updateReadButton();const e=byDate.get(selected);renderSpecialDay(e);')
pos=html.index(' function renderLesson(){')
html=html[:pos]+''' function renderSpecialDay(e){
  const help=$('special-help');help.hidden=e.kind==='reading';$('read-text').hidden=e.kind!=='reading';if(help.dataset.date===e.date)return;help.dataset.date=e.date;help.replaceChildren();
  if(e.kind==='reading'){
   if(e.tags.length>1||e.weekday===4){help.hidden=false;help.append(node('p',e.tags.length>1?'This double-parsha date includes the day’s selections for both parshiyos. Choose a section in the reader.':'Thursday-night (Leil Shishi) selections are listed separately in the reader, for after nightfall.'));}return;
  }
  help.append(node('p',e.kind==='shabbos'?'Shabbos: review your learning. This source collection has weekday and Thursday-night selections, without a separate Shabbos sheet.':'No automatic weekday assignment is supplied for this holiday date or festival week. Choose an earlier reading or use the source collection for your custom.'));
  const earlier=entries.filter(x=>x.kind==='reading'&&x.date<e.date);
  if(earlier.length){const label=node('label','Review a reading '),select=node('select');select.id='review-date';select.setAttribute('aria-label','Choose an earlier reading to review');earlier.forEach(x=>{const option=node('option',dayFormat.format(asDate(x.date))+' · '+x.parsha);option.value=x.date;select.append(option);});select.value=earlier.at(-1).date;const open=node('button','Open reading');open.type='button';open.addEventListener('click',()=>{selectDate(select.value);openReading();});label.append(select);help.append(label,open);}
  const source=node('a','Open Chok source collection');source.href='https://www.sefaria.org/collections/חק-לישראל';source.target='_blank';source.rel='noopener';help.append(source);
 }
'''+html[pos:]
html=html.replace('<summary>Progress backup, calendar download &amp; print</summary>','<summary>Progress backup, calendar download &amp; print</summary><p>Chok selections follow Sefaria’s <a href="https://www.sefaria.org/collections/חק-לישראל" target="_blank" rel="noopener">חק לישראל collection</a>, with Hebcal’s Diaspora weekly parsha dates. Thursday-night readings are on Thursday, clearly labeled for after nightfall. Double portions include both daily selections. Shabbos, major Yom Tov, Tisha B’Av and weeks without a regular Shabbos parsha offer review instead of an assumed assignment. This follows the collection’s fixed haftarah selections, which can differ from a special Shabbos or your local custom. Each part credits its text edition; unavailable English stays marked.</p>')
html=html.replace("'\\nCycle '+e.cycle+', Diaspora weekly parsha. All-day reading, not a sunset reminder.'","'\\nDiaspora weekly parsha. Thursday-night selections belong after nightfall. Review dates have no automatic assignment.'")
html=html.replace('Cycle start</span>','Bereshit</span>').replace('<span class="section-key">New section</span>','')
html=html.replace('all 377 readings','all 377 dates').replace('paragraph numbers preserved','selection order preserved')
html=html.replace('name="theme-color" content="#142b46"','name="theme-color" content="#faf7f0"')
html=html.replace('</style>','.chok-preface{font-size:.78em;line-height:1.6;color:#5b6776;white-space:pre-line}#special-help{font-size:.82rem;line-height:1.6;margin:12px 0}#special-help label{display:block}#special-help select{display:block;width:100%;min-height:44px;max-width:100%;margin:6px 0 10px;border:1px solid #deded5;background:white;padding:6px;border-radius:6px}#special-help a{display:block;margin-top:12px;min-height:44px}\n</style>')
assert 'cjRambam' not in html and '/rambam/' not in html and "!/^Chok " in html
assert 'Torat Emet \\d+' not in html and "p.license!==file.licenses[i]" in html
(OUT/'index.html').write_text(html)
print('Built',len(entries),'dates,',len(catalog['files']),'reading files;',len(gaps),'gap records')

# Keep exact per-part progress and section milestones aligned with this calendar.
import runpy
runpy.run_path(str(ROOT/'scripts/learning/build-progress.py'))['integrate'](str(OUT.relative_to(ROOT)))
