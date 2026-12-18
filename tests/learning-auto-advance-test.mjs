import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {BASE,launch} from './pw.mjs';

const browser=await launch(),errors=[];
const cases=[
 {route:'rambam',prefix:'cjRambam',calendar:'rambam-yomi-3',date:'2026-12-17',next:'2026-12-18'},
 {route:'rambam/one',prefix:'cjRambamOne',calendar:'rambam-yomi-1',date:'2026-12-17',next:'2026-12-18'},
 {route:'kitzur',prefix:'cjKitzur',calendar:'kitzur-artscroll-5787',date:'2026-12-17',next:'2026-12-18'},
 {route:'chok',prefix:'cjChok',calendar:'chok-diaspora-v1',date:'2026-12-18',next:'2026-12-20'}
];
async function data(item,date){
 let key=date;
 if(item.route==='rambam'&&date<'2027-01-08'){
  const earlier=JSON.parse(await fs.readFile(new URL('../rambam/earlier.json',import.meta.url),'utf8'));
  key=earlier.entries.find(e=>e.date===date).equivalentPdfDate;
 }
 return JSON.parse(await fs.readFile(new URL('../'+item.route+'/texts/'+key+'.json',import.meta.url),'utf8'));
}
const position=(date,unit,paragraph=unit.segments[0].n)=>({version:1,date,ref:unit.ref,paragraph,language:'he',column:'he',fraction:0});
async function page(item){
 const context=await browser.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'}),p=await context.newPage();
 p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(BASE+'/'+item.route+'/?date='+item.date);
 await p.evaluate(()=>localStorage.setItem('cjLearningBookmarkModeV1',JSON.stringify({version:1,mode:'auto'})));
 return {context,p};
}
async function open(p,item,date=item.date){
 await p.goto(BASE+'/'+item.route+'/?date='+date+'&detail=1');await p.locator('#read-text').click();await loaded(p);
}
async function loaded(p){await p.locator('#text-dialog[open] #text-content:not([hidden])').waitFor();}
async function close(p){await p.locator('#close-text').click();await p.locator('#close-day').click();}
async function saved(p,item,date,ref){
 await p.waitForFunction(({key,ref})=>JSON.parse(localStorage.getItem(key)||'null')?.position.ref===ref,{key:item.prefix+'AutoPlaceV1:'+date,ref});
}
async function atStart(p,item,date){
 await loaded(p);const expected=await data(item,date);
 assert.equal(await p.locator('#text-part').inputValue(),'0');
 assert.equal(await p.locator('#text-heading').textContent(),expected.units[0].heRef.replace(/^משנה תורה,\s*/,''));
 await p.waitForFunction(()=>document.querySelector('#text-scroll').scrollTop===0);
 await saved(p,item,date,expected.units[0].ref);
}

try{
 for(const item of cases){
  const {context,p}=await page(item),current=await data(item,item.date),last=current.units.at(-1);
  const manual=JSON.stringify(position(item.date,current.units[0]));
  await p.evaluate(({key,manual})=>localStorage.setItem(key,manual),{key:item.prefix+'BookmarkV1',manual});
  await open(p,item);
  // The ordinary Next button keeps the next part as the automatic reading place.
  if(current.units.length>1){
   await p.locator('#text-next').click();await saved(p,item,item.date,current.units[1].ref);await close(p);
   await p.locator('#resume-bookmark').click();await loaded(p);assert.equal(await p.locator('#text-part').inputValue(),'1');
  }
  await p.locator('#text-part').selectOption(String(current.units.length-1));
  await p.locator('#text-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);await saved(p,item,item.date,last.ref);
  await p.locator('#text-mark-done').click();await p.waitForFunction(()=>document.querySelector('#text-mark-done').getAttribute('aria-pressed')==='true');
  assert.match(await p.locator('#bookmark-status').textContent(),/Continue learning opens/);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),item.prefix+'BookmarkV1'),manual);
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).done,item.prefix+'ProgressV1'),[item.date]);
  await close(p);await p.reload();assert.equal(await p.locator('#resume-bookmark').isDisabled(),false);
  await p.locator('#resume-bookmark').click();await atStart(p,item,item.next);
  assert.equal(await p.locator('#text-mark-done').getAttribute('aria-pressed'),'false');
  // No review or Shabbos dates are silently marked complete by continuation.
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).done,item.prefix+'ProgressV1'),[item.date]);
  for(const [width,height] of [[375,667],[393,760],[412,839]]){
   await p.setViewportSize({width,height});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await context.close();
 }

 // Existing completed bookmarks advance too, skipping already-done days and Kitzur review dates.
 for(const item of [{...cases[0],next:'2026-12-20',extraDone:['2026-12-18','2026-12-19']},{...cases[2],date:'2027-02-07',next:'2027-03-10',extraDone:[]}]){
  const {context,p}=await page(item),d=await data(item,item.date);
  await p.evaluate(({item,position})=>{
   localStorage.setItem(item.prefix+'AutoPlaceV1:'+item.date,JSON.stringify({version:1,calendar:item.calendar,savedAt:1,position}));
   localStorage.setItem(item.prefix+'ProgressV1',JSON.stringify({version:1,calendar:item.calendar,done:[item.date,...item.extraDone]}));
  },{item,position:position(item.date,d.units.at(-1))});
  await p.reload();await p.locator('#resume-bookmark').click();await atStart(p,item,item.next);
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).done,item.prefix+'ProgressV1'),[item.date,...item.extraDone]);
  await context.close();
 }

 // A partially read next day resumes its own place, instead of restarting it.
 {
  const item=cases[0],{context,p}=await page(item),a=await data(item,item.date),z=await data(item,item.next),nextUnit=z.units[1];
  await p.evaluate(({item,a,z})=>{
   for(const [date,position,savedAt] of [[item.date,a,2],[item.next,z,1]])localStorage.setItem(item.prefix+'AutoPlaceV1:'+date,JSON.stringify({version:1,calendar:item.calendar,savedAt,position}));
   localStorage.setItem(item.prefix+'ProgressV1',JSON.stringify({version:1,calendar:item.calendar,done:[item.date]}));
  },{item,a:position(item.date,a.units.at(-1)),z:position(item.next,nextUnit,nextUnit.segments[2].n)});
  await p.reload();await p.locator('#resume-bookmark').click();await loaded(p);assert.equal(await p.locator('#text-part').inputValue(),'1');
  await saved(p,item,item.next,nextUnit.ref);await context.close();
 }

 // Done/undo from another tab updates continuation without moving this reader.
 {
  const item=cases[0],{context,p}=await page(item);await open(p,item);const heading=await p.locator('#text-heading').textContent();
  const q=await context.newPage();q.on('pageerror',e=>errors.push(e.message));await q.goto(BASE+'/rambam/?date='+item.date+'&detail=1');
  await q.locator('#mark-done').click();await p.waitForFunction(()=>document.querySelector('#text-mark-done').getAttribute('aria-pressed')==='true');
  assert.match(await p.locator('#bookmark-description').textContent(),/Start of next reading/);assert.equal(await p.locator('#text-heading').textContent(),heading);
  await q.locator('#mark-done').click();await p.waitForFunction(()=>document.querySelector('#text-mark-done').getAttribute('aria-pressed')==='false');
  assert.match(await p.locator('#bookmark-description').textContent(),/Paragraph/);await context.close();
 }

 // A failed Done save must keep continuation on the unfinished reading.
 {
  const item=cases[0],{context,p}=await page(item);await open(p,item);
  await p.evaluate(key=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};},item.prefix+'ProgressV1');
  await p.locator('#text-mark-done').click();await p.locator('#text-progress-error:not([hidden])').waitFor();
  assert.equal(await p.locator('#text-mark-done').getAttribute('aria-pressed'),'false');assert.match(await p.locator('#bookmark-description').textContent(),/Paragraph/);
  await close(p);await p.locator('#resume-bookmark').click();await loaded(p);assert.match(await p.locator('#text-date').textContent(),/Dec 17, 2026/);await context.close();
 }

 // The last saved date stops cleanly; undo brings its place back. Manual mode stays fixed.
 for(const item of cases){
  const {context,p}=await page(item),catalog=JSON.parse(await fs.readFile(new URL('../'+item.route+'/texts/index.json',import.meta.url),'utf8')),lastDate=Object.keys(catalog.files).sort().at(-1);
  await open(p,item,lastDate);await p.locator('#text-mark-done').click();await p.waitForFunction(()=>document.querySelector('#text-mark-done').getAttribute('aria-pressed')==='true');
  assert.equal(await p.locator('#resume-bookmark').isDisabled(),true);assert.match(await p.locator('#bookmark-description').textContent(),/No later unfinished/);
  await p.locator('#text-mark-done').click();await p.waitForFunction(()=>document.querySelector('#text-mark-done').getAttribute('aria-pressed')==='false');assert.equal(await p.locator('#resume-bookmark').isDisabled(),false);
  await p.locator('#bookmark-menu-button').click();await p.locator('#bookmark-mode-on').click();await p.locator('#save-bookmark').click();
  const manual=await p.evaluate(k=>localStorage.getItem(k),item.prefix+'BookmarkV1');await p.locator('#text-mark-done').click();await close(p);await p.locator('#resume-bookmark').click();await loaded(p);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),item.prefix+'BookmarkV1'),manual);assert.equal(await p.locator('#text-mark-done').getAttribute('aria-pressed'),'true');await context.close();
 }
 assert.deepEqual(errors,[]);
 console.log('Auto continuation: all four readers advance after explicit day completion, keep unfinished parts and partial next days, skip completed/review dates, restore after refresh, honor undo and manual bookmarks, retain failed writes and stop at the saved boundary.');
}finally{await browser.close();}
