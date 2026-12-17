import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {BASE,launch} from './pw.mjs';
const b=await launch(),errors=[],PREF='cjLearningAutoBookmarkV1';
const cases=[
 {route:'rambam',prefix:'cjRambam',calendar:'rambam-yomi-3',a:'2027-01-12',z:'2027-01-15',part:1},
 {route:'rambam/one',prefix:'cjRambamOne',calendar:'rambam-yomi-1',a:'2027-01-08',z:'2027-01-09',part:0},
 {route:'kitzur',prefix:'cjKitzur',calendar:'kitzur-artscroll-5787',a:'2026-12-01',z:'2027-01-15',part:0},
 {route:'chok',prefix:'cjChok',calendar:'chok-diaspora-v1',a:'2026-12-01',z:'2026-12-17',part:6}
];
const watch=p=>{p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
const open=async(p,item,date)=>{await p.goto(BASE+'/'+item.route+'/?date='+date+'&detail=1');await p.locator('#read-text').click();await p.locator('#text-content:not([hidden])').waitFor();};
const move=async(p,n)=>{await p.locator('[data-reading-language=he][data-number="'+n+'"]').evaluate(e=>{const s=document.querySelector('#text-scroll');s.scrollTop+=e.getBoundingClientRect().top-s.getBoundingClientRect().top-8+8;});};
const at=async(p,n)=>p.waitForFunction(n=>{const e=document.querySelector('[data-reading-language=he][data-number="'+n+'"]'),s=document.querySelector('#text-scroll');if(!e)return false;const r=e.getBoundingClientRect(),y=s.getBoundingClientRect().top+8;return r.top<=y+1&&r.bottom>y;},n);
const saved=async(p,key,n,ref)=>p.waitForFunction(({key,n,ref})=>{const r=JSON.parse(localStorage.getItem(key)||'null');return r?.position.paragraph===n&&r.position.ref===ref;},{key,n,ref});
try{
 for(const item of cases){
  const c=await b.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'}),p=await c.newPage();watch(p);
  await p.addInitScript(date=>{const NativeDate=Date,now=NativeDate.parse(date+'T17:00:00Z');window.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};},item.a);
  const data=JSON.parse(await fs.readFile(new URL('../'+item.route+'/texts/'+item.a+'.json',import.meta.url),'utf8')),target=data.units[item.part],n=target.segments[2].n;
  const manual=JSON.stringify({version:1,date:item.a,ref:data.units[0].ref,paragraph:data.units[0].segments[0].n,language:'he',column:'he',fraction:0}),progress=JSON.stringify({version:1,calendar:item.calendar,done:[item.z]}),key=item.prefix+'AutoPlaceV1:'+item.a;
  await p.goto(BASE+'/'+item.route+'/?date='+item.a);await p.evaluate(({prefix,manual,progress})=>{localStorage.setItem(prefix+'BookmarkV1',manual);localStorage.setItem(prefix+'ProgressV1',progress);},{prefix:item.prefix,manual,progress});
  await open(p,item,item.a);await p.locator('#bookmark-menu-button').click();assert.equal(await p.locator('#auto-bookmark-toggle').getAttribute('aria-checked'),'false');await p.locator('#auto-bookmark-toggle').click();assert.equal(await p.locator('#auto-bookmark-toggle').getAttribute('aria-checked'),'true');await p.keyboard.press('Escape');
  await p.locator('#text-part').selectOption(String(item.part));await move(p,n);await saved(p,key,n,target.ref);const aRecord=await p.evaluate(k=>localStorage.getItem(k),key);
  await open(p,item,item.z);await p.waitForTimeout(200);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),aRecord);assert(await p.evaluate(k=>Boolean(localStorage.getItem(k)),item.prefix+'AutoPlaceV1:'+item.z));
  await open(p,item,item.a);assert.equal(await p.locator('#text-part').inputValue(),String(item.part));await at(p,n);assert.match(await p.locator('#bookmark-status').textContent(),/automatic bookmark for this day/);await p.reload();await p.locator('#text-dialog[open] #text-content:not([hidden])').waitFor();await at(p,n);
  await p.locator('#close-text').click();await p.locator('#close-day').click();await p.locator('#resume-bookmark').click();await p.locator('#text-content:not([hidden])').waitFor();assert.equal(await p.locator('#text-part').inputValue(),'0');
  await p.locator('#close-text').click();await p.locator('#close-day').click();await p.locator('#start-over').click();await p.locator('#text-content:not([hidden])').waitFor();assert.equal(await p.locator('#text-part').inputValue(),'0');assert.equal(await p.locator('#text-scroll').evaluate(e=>e.scrollTop),0);
  assert.deepEqual(await p.evaluate(prefix=>[localStorage.getItem(prefix+'BookmarkV1'),localStorage.getItem(prefix+'ProgressV1')],item.prefix),[manual,progress]);
  await p.locator('#bookmark-menu-button').click();await p.locator('#auto-bookmark-toggle').click();await p.keyboard.press('Escape');const off=await p.evaluate(k=>localStorage.getItem(k),key);await p.locator('#text-part').selectOption(String(item.part));await move(p,n);await p.waitForTimeout(200);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),off);
  for(const width of [375,393,412]){await p.setViewportSize({width,height:667});await p.locator('#bookmark-menu-button').click();const fits=await p.locator('#bookmark-menu').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;});assert(fits);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.keyboard.press('Escape');}
  await c.close();
 }
 // Separate day keys protect dates and calendars; malformed data and failed writes are retained.
 for(const mode of ['corrupt','blocked']){
  const c=await b.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'}),p=await c.newPage();watch(p);const key='cjRambamAutoPlaceV1:2027-01-12',raw=mode==='corrupt'?'{bad auto bookmark':JSON.stringify({version:1,calendar:'rambam-yomi-3',savedAt:1,position:{version:1,date:'2027-01-12',ref:'Mishneh Torah, Foundations of the Torah 1',paragraph:1,language:'he',column:'he',fraction:0}});
  await p.addInitScript(({key,raw,mode,PREF})=>{localStorage.setItem(PREF,JSON.stringify({version:1,enabled:true}));localStorage.setItem(key,raw);if(mode==='blocked'){const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};}},{key,raw,mode,PREF});await open(p,cases[0],cases[0].a);await move(p,3);await p.waitForTimeout(250);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),raw);assert.match(await p.locator('#bookmark-status').textContent(),/could not be saved/);await c.close();
 }
 const c=await b.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'});await c.addInitScript(({PREF})=>{if(!localStorage.getItem(PREF))localStorage.setItem(PREF,JSON.stringify({version:1,enabled:true}));},{PREF});const p=await c.newPage(),q=await c.newPage();watch(p);watch(q);const item=cases[0],key=item.prefix+'AutoPlaceV1:'+item.a;
 await open(p,item,item.a);await move(p,3);await saved(p,key,3,'Mishneh Torah, Foundations of the Torah 1');await open(q,item,item.a);await move(q,5);await saved(q,key,5,'Mishneh Torah, Foundations of the Torah 1');const latest=await q.evaluate(k=>localStorage.getItem(k),key),scroll=await p.locator('#text-scroll').evaluate(e=>e.scrollTop);await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),latest);assert.equal(await p.locator('#text-scroll').evaluate(e=>e.scrollTop),scroll);await c.close();
 assert.deepEqual(errors,[]);console.log('Automatic daily bookmarks: all four readers resume each day independently after reopening/refresh, share the opt-in, preserve manual bookmarks and Done, honor Start over/off, fit phones, retain corrupt/blocked records and protect newer cross-tab places.');
}finally{await b.close();}
