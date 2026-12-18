import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE,launch} from './pw.mjs';

const schedule=JSON.parse(fs.readFileSync(new URL('../rambam/one/schedule.json',import.meta.url))),browser=await launch(),errors=[];
const calendar='rambam-yomi-1',progressKey='cjRambamOneProgressV1',bookmarkKey='cjRambamOneBookmarkV1';
const position=(date,ref,paragraph)=>({version:1,date,ref,paragraph,language:'he',column:'he',fraction:0});
const open=async(p,date,detail=false)=>{await p.goto(BASE+'/rambam/one/?date='+date+(detail?'&detail=1':''));await p.locator('#app:not([hidden])').waitFor();};
const read=async p=>{await p.locator('#read-text').click();await p.locator('#text-content:not([hidden])').waitFor();};
const closeReader=async p=>{await p.locator('#close-text').click();await p.locator('#close-day').click();};
try{
 const c=await browser.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await open(p,'2026-12-19');
 await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(()=>document.getElementById('calendar-months').style.getPropertyValue('--calendar-grid-height'));
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.evaluate(()=>{const clone=Element.prototype.cloneNode;window.cycleMeasures=0;Element.prototype.cloneNode=function(deep){if(this.id==='calendar-months')window.cycleMeasures++;return clone.call(this,deep);};});
 for(const id of ['next-month','previous-month']){await p.locator('#'+id).click();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
 assert.equal(await p.evaluate(()=>cycleMeasures),0,'Changing dates reuses the measured height of all 34 months');
 await p.setViewportSize({width:393,height:760});await p.waitForFunction(()=>cycleMeasures>0);const resized=await p.evaluate(()=>cycleMeasures);await p.evaluate(()=>document.fonts.dispatchEvent(new Event('loadingdone')));await p.waitForFunction(n=>cycleMeasures>n,resized);await p.setViewportSize({width:375,height:667});
 const legacy=JSON.stringify({version:1,calendar,done:['2026-12-18']}),manual=JSON.stringify(position('2026-12-17','Mishneh Torah, Oaths 6',4)),autoKey='cjRambamOneAutoPlaceV1:2026-12-19',automatic=JSON.stringify({version:1,calendar,savedAt:1000,position:position('2026-12-19','Mishneh Torah, Oaths 8',2)});
 await p.evaluate(({progressKey,bookmarkKey,legacy,manual,autoKey,automatic,calendar})=>{
  localStorage.setItem(progressKey,legacy);localStorage.setItem(bookmarkKey,manual);localStorage.setItem(autoKey,automatic);localStorage.setItem('cjRambamOneAutoLatestV1',JSON.stringify({version:1,calendar,date:'2026-12-19',savedAt:1000}));
 },{progressKey,bookmarkKey,legacy,manual,autoKey,automatic,calendar});
 await open(p,'2026-12-19');assert.equal(await p.locator('#progress-count').textContent(),'1 / 1,017 done');assert.equal(await p.locator('#cycle-label').textContent(),'Day 320 of 1,017');
 assert.equal(await p.locator('.day[data-date="2026-12-18"]').getAttribute('data-done'),'true');
 assert.deepEqual(await p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[progressKey,bookmarkKey,autoKey]),[legacy,manual,automatic]);
 // Both older bookmark types remain usable after expanding the date whitelist.
 await p.locator('#resume-bookmark').click();await p.locator('#text-content:not([hidden])').waitFor();assert.match(await p.locator('#text-heading').textContent(),/שבועות ו׳/);await closeReader(p);
 await p.locator('#options').evaluate(e=>e.open=true);await p.locator('#bookmark-mode-setting').selectOption('auto');await p.locator('#options').evaluate(e=>e.open=false);await p.locator('#resume-bookmark').click();await p.locator('#text-content:not([hidden])').waitFor();assert.match(await p.locator('#text-heading').textContent(),/שבועות ח׳/);await closeReader(p);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),progressKey),legacy);assert.equal(await p.evaluate(k=>localStorage.getItem(k),bookmarkKey),manual);
 // First day, full introductory subsets and the exact final chapter all load.
 for(const [date,day,parts,firstParagraph,license]of [['2026-02-03',1,1,1,'CC-BY-SA'],['2026-02-04',2,1,22,'CC-BY-SA'],['2026-02-12',10,4,1,'CC-BY-SA'],['2026-05-21',108,2,1,'CC-BY-NC'],['2028-02-29',757,1,1,'CC-BY-NC'],['2028-11-15',1017,1,1,'CC-BY-NC']]){
  await open(p,date,true);const entry=schedule.entries.find(e=>e.date===date);assert.equal(entry.cycleDay,day);assert.equal(await p.locator('#day-number').textContent(),'Day '+day.toLocaleString('en-US')+' of 1,017 · 1 chapter a day');assert.equal(await p.locator('#lesson-english').textContent(),entry.english);
  if(day===1){assert.equal(await p.locator('#previous-day').isDisabled(),true);assert.equal(await p.locator('.day[data-date="2026-02-03"]').getAttribute('class').then(s=>s.includes('cycle-start')),true);assert.match(await p.locator('#day-milestones').textContent(),/One-chapter cycle begins/);}
  if(day===1017)assert.equal(await p.locator('#next-day').isDisabled(),true);
  await read(p);assert.equal(await p.locator('#text-part option').count(),parts);assert.equal(await p.locator('[data-reading-language="he"]').first().getAttribute('data-number'),String(firstParagraph));assert.equal(await p.locator('#text-license').textContent(),license.replaceAll('-',' '));
  if(date==='2026-02-04'||date==='2026-02-12'||date==='2026-05-21'){
   if(await p.locator('#toggle-english').getAttribute('aria-pressed')!=='true')await p.locator('#toggle-english').click();await p.locator('#english-credit:not([hidden])').waitFor({state:'attached'});
   assert.match(await p.locator('#english-attribution').textContent(),date==='2026-02-04'?/Touger.*Moznaim/:date==='2026-02-12'?/Hyamson/:/Sefaria Community Translation/);
   if(parts>1){await p.locator('#text-part').selectOption(String(parts-1));assert.equal(await p.locator('#text-next').isDisabled(),true);}
   await p.locator('#toggle-english').click();
  }
  await closeReader(p);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 // Year-specific Hebrew month labels, including the leap-year Adars.
 await open(p,'2027-03-15');assert.equal(await p.locator('#hebrew-months').textContent(),'אדר א׳ / אדר ב׳');await open(p,'2028-03-15');assert.equal(await p.locator('#hebrew-months').textContent(),'אדר / ניסן');
 // A date outside the shorter three-chapter calendar uses its nearest boundary.
 for(const [date,target]of [['2026-02-03','2026-12-01'],['2028-11-15','2027-12-12']]){
  await open(p,date);await p.getByRole('link',{name:'Three chapters a day',exact:true}).click();await p.waitForURL(BASE+'/rambam/?date='+target);assert.equal(await p.evaluate(k=>localStorage.getItem(k),bookmarkKey),manual);assert.equal(await p.evaluate(k=>localStorage.getItem(k),progressKey),legacy);
 }
 // Every cycle date can be recorded, backed up, undone and redone beyond day 377.
 const complete=JSON.stringify({version:2,calendar,done:schedule.entries.map(e=>e.date),parts:{}});await p.evaluate(({key,value})=>localStorage.setItem(key,value),{key:progressKey,value:complete});await open(p,'2028-11-15',true);assert.equal(await p.locator('#progress-count').textContent(),'1,017 / 1,017 done');assert.equal(await p.locator('#mark-done').getAttribute('aria-pressed'),'true');await p.locator('#mark-done').click();await p.waitForFunction(()=>document.getElementById('progress-count').textContent==='1,016 / 1,017 done');await p.locator('#mark-done').click();await p.waitForFunction(()=>document.getElementById('progress-count').textContent==='1,017 / 1,017 done');await p.locator('#close-day').click();
 await p.locator('#options').evaluate(e=>e.open=true);const pending=p.waitForEvent('download');await p.locator('#export-progress').click();const backup=JSON.parse(fs.readFileSync(await (await pending).path()));assert.equal(backup.done.length,1017);assert.equal(backup.done.at(-1),'2028-11-15');assert.equal(backup.calendar,calendar);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),bookmarkKey),manual);
 await c.close();assert.deepEqual(errors,[]);console.log('Full one-chapter cycle: old progress and both bookmark types retained, first/last/leap dates, exact introductory ranges, 2026-2028 Hebrew months, track boundaries, all 1,017 completion records, undo and backup verified.');
}finally{await browser.close();}
