import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {launch,BASE} from './pw.mjs';
const root=new URL('../rambam/',import.meta.url),read=name=>JSON.parse(fs.readFileSync(new URL(name,root),'utf8'));
const manifest=read('texts/index.json'),earlier=read('earlier.json'),schedule=read('schedule.json');
const html=fs.readFileSync(new URL('index.html',root),'utf8');
const catalog=JSON.parse(html.match(/id="text-catalog">([\s\S]*?)<\/script>/)[1]);
assert.equal(manifest.edition.title,'Sefaria Hebrew editions');assert.equal(manifest.edition.license,'CC-BY-NC / CC-BY-SA');assert.deepEqual(manifest.emptyAlignedSegments,[['2027-01-19','Mishneh Torah, Torah Study 7',8]]);
assert.deepEqual(catalog.files,manifest.files);assert.equal(Object.keys(manifest.books).length,88);
// Independently expand the published references, rather than calling the builder.
const events=fs.readFileSync(new URL('sources/hebcal-rambam3-2026-2028.ics',root),'utf8').replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1);
const refs=new Map(events.map(e=>{const m=e.match(/DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/);const date=m.slice(1).join('-');const description=e.match(/^DESCRIPTION:(.*)$/m)[1];return[date,[...description.matchAll(/https:\/\/www\.sefaria\.org\/([^\\\s]+)/g)].map(m=>decodeURIComponent(m[1].split('?')[0]).replaceAll('_',' '))];}));
let segmentCount=0;
for(const entry of schedule.entries){
 const key=entry.date,file=manifest.files[key],raw=fs.readFileSync(new URL('texts/'+key+'.json',root)),data=JSON.parse(raw);
 assert.equal(raw.length,file.bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),file.sha256);assert.equal(data.readingKey,key);assert.equal(data.english,earlier.pdfEnglish[key]);assert.deepEqual(data.assignedRefs,refs.get(key));
 const expected=refs.get(key).flatMap(ref=>{const dot=ref.indexOf('.'),book=ref.slice(0,dot),range=ref.slice(dot+1),[a,b=a]=range.split('-');if(manifest.books[book].depth===1)return[book+' '+a+'-'+b];const first=Number(a.split('.')[0]),last=Number(b.split('.')[0]);return Array.from({length:last-first+1},(_,i)=>book+' '+(first+i));});
 assert.deepEqual(data.units.map(p=>p.ref.replace(/:\d+-\d+$/,'')),expected,key);
 assert.equal(data.units.length,file.units);assert.equal(data.units.reduce((n,p)=>n+p.segments.length,0),file.segments);
 for(const part of data.units){assert.match(part.versionTitle,/^(Torat Emet \d+|Wikisource Mishneh Torah)$/);assert.match(part.heRef,/[א-ת]/);let prev=0;for(const s of part.segments){assert.ok(s.n>prev);prev=s.n;assert.ok(s.text.trim()||(key==='2027-01-19'&&part.ref==='Mishneh Torah, Torah Study 7'&&s.n===8));assert.ok(!/<\/?[a-z]/i.test(s.text));segmentCount++;}}
}
for(const entry of earlier.entries){assert.equal(entry.english,read('texts/'+entry.equivalentPdfDate+'.json').english);assert.deepEqual(refs.get(entry.date),refs.get(entry.equivalentPdfDate));}
const sample=read('texts/2027-01-12.json');assert.equal(sample.units[0].segments.length,12);assert.match(sample.units[0].segments[0].text,/יְסוֹד הַיְסוֹדוֹת וְעַמּוּד הַחָכְמוֹת/);assert.equal(sample.units[2].ref,'Mishneh Torah, Foundations of the Torah 3');
assert.equal(read('texts/2027-01-09.json').units[0].segments.length,248);assert.equal(read('texts/2027-01-10.json').units[0].segments.length,365);
assert.equal(read('texts/2027-01-11.json').units.length,14);assert.equal(read('texts/2027-03-04.json').units.length,4);assert.equal(read('texts/2027-12-12.json').units.at(-1).ref,'Mishneh Torah, Kings and Wars 12');
assert.ok(segmentCount>14000);console.log('Pinned text checks passed: 339 files, 377 date mappings, '+segmentCount+' numbered segments.');
const browser=await launch({headless:true}),errors=[];
try{
 const c=await browser.newContext({viewport:{width:393,height:852},reducedMotion:'reduce'}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));let requests=0;p.on('request',r=>{if(r.url().includes('/texts/'))requests++;});
 const open=async date=>{await p.goto(BASE+'/rambam/?date='+date+'&detail=1');await p.locator('#day-dialog[open]').waitFor();await p.locator('#read-text').click();await p.locator('#text-content:visible').waitFor();};
 await open('2027-01-12');assert.equal(requests,1);assert.match(await p.locator('#text-heading').innerText(),/יסודי התורה/);assert.equal(await p.locator('[data-reading-language=he].text-paragraph').count(),12);assert.equal(await p.locator('#text-part option').count(),3);assert.ok(await p.locator('#text-previous').isDisabled());
 assert.equal(await p.evaluate(()=>localStorage.getItem('cjRambamProgressV1')),null);
 await p.locator('#text-next').click();assert.match(await p.locator('#text-heading').innerText(),/ב׳$/);await p.locator('#text-part').selectOption('2');assert.ok(await p.locator('#text-next').isDisabled());
 await p.locator('#text-mark-done').click();await p.locator('#text-mark-done[aria-pressed=true]:enabled').waitFor();assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.cjRambamProgressV1).done),['2027-01-12']);await p.locator('#text-mark-done').click();await p.locator('#text-mark-done[aria-pressed=false]:enabled').waitFor();
 for(const [width,height]of [[320,568],[375,667],[393,852],[412,839],[844,390],[1280,900]]){
  await p.setViewportSize({width,height});for(let i=0;i<4;i++)await p.locator('#text-larger').click({force:true});
  const bounds=await p.locator('#text-dialog').evaluate(d=>{const b=d.getBoundingClientRect(),s=document.getElementById('text-scroll');return{fits:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,overflow:s.scrollWidth>s.clientWidth+1,font:parseFloat(getComputedStyle(document.getElementById('text-content')).fontSize),canScroll:s.scrollHeight>s.clientHeight,close:d.querySelector('#close-text').getBoundingClientRect().top>=b.top};});assert.ok(bounds.fits&&bounds.close&&!bounds.overflow);assert.equal(bounds.font,28);assert.ok(bounds.canScroll);
 }
 await p.setViewportSize({width:393,height:852});await p.keyboard.press('Escape');await p.locator('#text-dialog:not([open])').waitFor({state:'attached'});assert.ok(await p.locator('#day-dialog').isVisible());assert.equal(await p.evaluate(()=>document.activeElement.id),'read-text');assert.equal(await p.locator('#mark-done').getAttribute('aria-pressed'),'false');
 await p.locator('#read-text').click();await p.locator('#text-content:visible').waitFor();assert.equal(requests,1,'Reopening uses verified memory cache');await p.mouse.click(2,2);await p.locator('#text-dialog:not([open])').waitFor({state:'attached'});assert.ok(await p.locator('#day-dialog').isVisible());
 await open('2026-12-01');assert.match(await p.locator('#text-date').innerText(),/Dec 1, 2026/);assert.equal(await p.locator('#text-heading').innerText(),read('texts/'+earlier.entries[0].equivalentPdfDate+'.json').units[0].heRef.replace(/^משנה תורה,\s*/,''));await p.locator('#text-mark-done').click();await p.locator('#text-mark-done[aria-pressed=true]:enabled').waitFor();assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.cjRambamProgressV1).done),['2026-12-01']);
 // A failed request can retry, and a damaged payload fails its pinned hash.
 await p.route('**/rambam/texts/*',route=>route.fulfill({status:200,body:'{}',contentType:'application/json'}));await p.goto(BASE+'/rambam/?date=2027-01-15&detail=1');await p.locator('#read-text').click();await p.locator('#text-failure:visible').waitFor();assert.ok(!await p.locator('#text-content').isVisible());assert.equal(await p.locator('#text-fallback a').count(),2);await p.unroute('**/rambam/texts/*');await p.locator('#text-retry').click();await p.locator('#text-content:visible').waitFor();assert.equal(await p.locator('#text-part option').count(),3);
 // A late response for a closed date cannot overwrite a newer reading.
 let release;const gate=new Promise(resolve=>release=resolve);await p.route('**/rambam/texts/2027-01-08.json*',async route=>{await gate;await route.continue();});await p.goto(BASE+'/rambam/?date=2027-01-08&detail=1');await p.locator('#read-text').click();await p.locator('#text-loading:visible').waitFor();await p.locator('#close-text').click();await p.locator('#next-day').click();await p.locator('#read-text').click();await p.locator('#text-content:visible').waitFor();const title=await p.locator('#text-heading').innerText();release();await p.waitForTimeout(250);assert.equal(await p.locator('#text-heading').innerText(),title);assert.match(await p.locator('#text-date').innerText(),/Jan 9/);
 // Cross-tab progress updates leave the reader and current part alone.
 const other=await c.newPage();await other.goto(BASE+'/rambam/?date=2027-01-09&detail=1');await other.locator('#mark-done').click();await p.locator('#text-mark-done[aria-pressed=true]').waitFor();assert.equal(await p.locator('#text-heading').innerText(),title);await other.close();
 await open('2027-01-19');await p.locator('#text-part').selectOption('2');assert.equal(await p.locator('.text-gap:visible').count(),1);assert.match(await p.locator('.text-gap:visible').innerText(),/no separate text/);assert.equal(await p.locator('[data-reading-language=he][data-number="9"] .text-number').innerText(),'ט׳');
 const touch=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});await touch.goto(BASE+'/rambam/?date=2027-01-12&detail=1');await touch.locator('#read-text').tap();await touch.locator('#text-content:visible').waitFor();await touch.touchscreen.tap(2,2);await touch.locator('#text-dialog:not([open])').waitFor({state:'attached'});assert.ok(await touch.locator('#day-dialog').isVisible());await touch.close();
 assert.deepEqual(errors,[]);await c.close();
 const shell=await browser.newPage({viewport:{width:375,height:667}});await shell.goto(BASE+'/');const frame=shell.frameLocator('#shellFrame');await frame.locator('.category[href="#jewish"]').click();await frame.locator('a[href="/learning/"]').click();await frame.locator('a[href="/rambam/"]').click();await frame.locator('#app').waitFor();await frame.locator('.day[data-date="2027-01-12"]').evaluate(e=>e.click());await frame.locator('#read-text').click();await frame.locator('#text-content:visible').waitFor();await shell.close();
 console.log('Rambam text browser checks passed: phone/desktop geometry, parts, progress, retry, integrity, stale replies, focus, outside dismissal and iframe.');
}finally{await browser.close();}
