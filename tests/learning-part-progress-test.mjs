import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {BASE,launch} from './pw.mjs';
const browser=await launch(),errors=[];
const cases=[['rambam','cjRambam','rambam-yomi-3'],['rambam/one','cjRambamOne','rambam-yomi-1'],['kitzur','cjKitzur','kitzur-artscroll-5787'],['chok','cjChok','chok-diaspora-v1']].map(([route,prefix,calendar])=>({route,prefix,calendar}));
for(const item of cases){const html=await fs.readFile(new URL('../'+item.route+'/index.html',import.meta.url),'utf8');item.map=JSON.parse(html.match(/id="progress-map">(.*?)<\/script>/s)[1]);}
function watch(p){p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});}
async function page(item,date='2026-12-17'){
 const c=await browser.newContext({viewport:{width:375,height:667},reducedMotion:'reduce',acceptDownloads:true}),p=await c.newPage();watch(p);await p.goto(BASE+'/'+item.route+'/?date='+date+'&detail=1');return {c,p};
}
const record=(p,item)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),item.prefix+'ProgressV1');
async function settle(p){await p.waitForFunction(()=>!document.querySelector('#mark-done').disabled);}
async function checkPart(p,ref,wanted){await p.locator('#part-progress').evaluate(e=>e.open=true);const input=p.locator('#part-progress-list input[data-part-ref="'+ref+'"]');if(await input.isChecked()!==wanted)await input.click();await settle(p);if(!await p.locator('#dialog-error').isVisible())assert.equal(await input.isChecked(),wanted);}
function prepared(item,section,exclude=null){
 const partial={};for(const v of section.visits){if(exclude&&v.date===exclude.date&&v.ref===exclude.ref)continue;(partial[v.date]??=new Set()).add(v.ref);}
 const done=[],parts={};for(const [date,set] of Object.entries(partial)){const refs=item.map.days[date].filter(ref=>set.has(ref));if(refs.length===item.map.days[date].length)done.push(date);else parts[date]=refs;}
 return {version:2,calendar:item.calendar,done:done.sort(),parts};
}
async function seed(p,item,value){await p.evaluate(({key,value})=>{localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new StorageEvent('storage',{key}));},{key:item.prefix+'ProgressV1',value});}
try{
 for(const item of cases){
  const {c,p}=await page(item),date='2026-12-17',refs=item.map.days[date],manual={version:1,date,ref:refs[0],paragraph:item.map.units[refs[0]].first,language:'he',column:'he',fraction:0},old={version:1,calendar:item.calendar,done:['2026-12-16']};
  await p.evaluate(({item,manual,old})=>{localStorage.setItem(item.prefix+'BookmarkV1',JSON.stringify(manual));localStorage.setItem(item.prefix+'ProgressV1',JSON.stringify(old));},{item,manual,old});await p.reload();assert.deepEqual(await record(p,item),old,'Legacy progress must not be rewritten on load');
  await p.locator('#read-text').click();await p.locator('#text-content:not([hidden])').waitFor();await p.locator('#bookmark-menu-button').click();await p.locator('#bookmark-mode-auto').click();await p.keyboard.press('Escape');
  await p.locator('#text-mark-part').click();await settle(p);let saved=await record(p,item);assert.equal(saved.version,2);assert(saved.done.includes('2026-12-16'));
  if(refs.length>1){assert.deepEqual(saved.parts[date],[refs[0]]);assert(!saved.done.includes(date));assert.equal(await p.locator('.day[data-date="'+date+'"]').getAttribute('data-parts-done'),'1');}
  else assert(saved.done.includes(date));
  await p.locator('#close-text').click();await p.locator('#close-day').click();await p.locator('#resume-bookmark').click();await p.locator('#text-content:not([hidden])').waitFor();assert.equal(await p.locator('#text-part').inputValue(),refs.length>1?'1':'0');
  if(refs.length===1)assert.match(await p.locator('#text-date').textContent(),/Dec 18, 2026/);
  await p.goto(BASE+'/'+item.route+'/?date='+date+'&detail=1');
  for(const ref of refs)await checkPart(p,ref,true);
  saved=await record(p,item);assert(saved.done.includes(date));assert.equal(saved.parts[date],undefined);assert.equal(await p.locator('#mark-done').getAttribute('aria-pressed'),'true');
  await checkPart(p,refs[0],false);saved=await record(p,item);assert(!saved.done.includes(date));assert.equal((saved.parts[date]||[]).length,refs.length-1);
  await p.reload();assert.equal(await p.locator('#part-progress').evaluate(e=>e.open),true);assert.equal(await p.locator('#part-progress-list input').first().isChecked(),false);
  assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),item.prefix+'BookmarkV1'),manual);
  await p.locator('#mark-done').click();await settle(p);assert((await record(p,item)).done.includes(date));await p.locator('#mark-done').click();await settle(p);assert.equal((await record(p,item)).parts[date],undefined);
  await c.close();
 }
 // A whole source-defined section colors every contributing day, including a mixed final day.
 for(const item of cases){
  const section=item.route==='rambam'?item.map.sections.find(s=>s.id.startsWith('46:')&&s.id.includes('Sanhedrin')):item.map.sections[0],last=section.visits.at(-1),{c,p}=await page(item,last.date);
  await seed(p,item,prepared(item,section,last));assert.equal(await p.locator('.day[data-date].section-completed').count(),0);
  await checkPart(p,last.ref,true);
  for(const date of section.dates)assert.equal(await p.locator('.day[data-date="'+date+'"]').getAttribute('data-section-complete'),'true');
  if(item.route==='rambam'){assert.equal(await p.locator('#mark-done').getAttribute('aria-pressed'),'false');assert.equal((await record(p,item)).parts[last.date].length,2,'Sanhedrin can finish before the Testimony perek on the same day');}
  const first=section.visits[0];await p.goto(BASE+'/'+item.route+'/?date='+first.date+'&detail=1');await checkPart(p,first.ref,false);
  for(const date of section.dates)assert.equal(await p.locator('.day[data-date="'+date+'"]').getAttribute('data-section-complete'),'false');
  await c.close();
 }
 // Neighboring months carry actual assignments; only the current month owns canonical date buttons.
 for(const item of cases){
  const {c,p}=await page(item);await p.locator('#close-day').click();
  const neighbor=p.locator('#month-2026-12 [data-neighbor-date="2027-01-03"]');assert.equal(await neighbor.locator('.greg-day').textContent(),'3');assert.notEqual(await neighbor.locator('.cell-reading').textContent(),'');assert.notEqual(await neighbor.locator('.hebrew-day').textContent(),'');
  assert.equal(await p.locator('button.day[data-date]').count(),Object.keys(item.map.days).length);
  await neighbor.click();assert.equal(await p.locator('#month-title').textContent(),'January 2027');assert.match(await p.locator('#selected-date').textContent(),/Jan 3, 2027/);await p.locator('#close-day').click();
  for(const [width,height] of [[320,667],[375,667],[393,760],[412,839],[1280,900]]){await p.setViewportSize({width,height});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(60);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const geometry=await p.locator('.calendar-month:not([hidden]) .days').evaluate(e=>({cells:e.children.length,rows:getComputedStyle(e).gridTemplateRows.split(' ').length,clipped:[...e.querySelectorAll('.cell-reading')].filter(x=>x.scrollHeight>x.clientHeight+1||[...x.children].some(c=>c.scrollWidth>x.clientWidth+1)).map(x=>x.textContent)}));assert.equal(geometry.cells,42);assert.equal(geometry.rows,6);assert.deepEqual(geometry.clipped,[],item.route+' '+width);}
  await c.close();
 }
 // Shabbos in the displayed month stays darker; neighboring months stay uniformly gray.
 {
  const item=cases[0],{c,p}=await page(item),friday='2026-12-18',shabbos='2026-12-19',section=item.map.sections.find(s=>s.id.startsWith('46:')&&s.id.includes('Sanhedrin'));
  const palette=async date=>p.locator('.day[data-date="'+date+'"]').evaluate(e=>{const s=getComputedStyle(e),stops=s.backgroundImage.match(/rgba?\([^)]+\)/g),ratio=parseFloat(s.getPropertyValue('--learning-ratio'));return {base:s.getPropertyValue('--learning-base'),fill:s.getPropertyValue('--learning-fill'),gold:s.getPropertyValue('--learning-gold'),image:s.backgroundImage,color:s.backgroundColor,actual:stops?(ratio===0?stops.at(-1):stops[0]):s.backgroundColor};});
  const lum=hex=>{const rgb=hex.trim().startsWith('#')?(hex.trim().length===4?hex.trim().slice(1).split('').map(c=>c+c).join(''):hex.trim().slice(1)).match(/../g).map(v=>parseInt(v,16)):hex.match(/[\d.]+/g).slice(0,3).map(Number);return rgb.map(n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);};
  for(const phase of ['empty','partial','done','section']){
   const value={version:2,calendar:item.calendar,done:[],parts:{}};if(phase==='partial')for(const date of [friday,shabbos])value.parts[date]=item.map.days[date].slice(0,1);if(phase==='done')value.done=[friday,shabbos];await seed(p,item,phase==='section'?prepared(item,section):value);
   const f=await palette(friday),s=await palette(shabbos);for(const key of ['base','fill','gold'])assert(lum(s[key])<lum(f[key]),'Shabbos '+phase+' '+key+' must be darker');
   assert(lum(s.actual)<lum(f.actual),'The rendered Shabbos background, not just its palette, must be darker for '+phase);
   const labels=await p.locator('.calendar-month:not([hidden]) .day.shabbos:not(.outside-month) .hebrew-day,.calendar-month:not([hidden]) .day.shabbos:not(.outside-month) .new-section-name,.calendar-month:not([hidden]) .day.shabbos:not(.outside-month) .done-mark:not([hidden])').evaluateAll(es=>es.map(e=>{const b=getComputedStyle(e.closest('button')),stops=b.backgroundImage.match(/rgba?\([^)]+\)/g),ratio=parseFloat(b.getPropertyValue('--learning-ratio'));return {color:getComputedStyle(e).color,background:stops?(ratio===0?stops.at(-1):stops[0]):b.backgroundColor};}));for(const label of labels){const a=lum(label.color),b=lum(label.background);assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,'Shabbos labels remain readable for '+phase);}
  }
  const colors=await p.locator('#month-2026-12 .outside-month').evaluateAll(es=>es.map(e=>({shabbos:e.classList.contains('shabbos'),color:getComputedStyle(e).backgroundColor})));assert.equal(colors.find(e=>e.shabbos).color,colors.find(e=>!e.shabbos).color,'Neighboring-month Shabbos has the same gray as neighboring weekdays');await seed(p,item,{version:2,calendar:item.calendar,done:Object.keys(item.map.days),parts:{}});assert.equal(await p.locator('.outside-month.section-completed .done-mark:not([hidden])').evaluateAll(es=>es.every(e=>getComputedStyle(e).color===getComputedStyle(e.closest('button')).color)),true,'Completed section markers in neighboring months are gray too');await c.close();
 }
 // Parts merge between tabs, and backups preserve both partial and whole-day progress.
 {
  const item=cases[0],date='2026-12-17',refs=item.map.days[date],{c,p}=await page(item),q=await c.newPage();watch(q);await q.goto(BASE+'/rambam/?date='+date+'&detail=1');await Promise.all([checkPart(p,refs[0],true),checkPart(q,refs[1],true)]);await p.waitForFunction(date=>JSON.parse(localStorage.getItem('cjRambamProgressV1')).parts[date].length===2,date);
  await p.locator('#close-day').click();await p.locator('#options').evaluate(e=>e.open=true);const downloaded=p.waitForEvent('download');await p.locator('#export-progress').click();const file=await downloaded,backup=await fs.readFile(await file.path(),'utf8');assert.equal(JSON.parse(backup).parts[date].length,2);
  const fresh=await page(item,'2026-12-21');await fresh.p.locator('#mark-done').click();await settle(fresh.p);await fresh.p.locator('#close-day').click();await fresh.p.locator('#options').evaluate(e=>e.open=true);await fresh.p.locator('#progress-file').setInputFiles({name:'parts.json',mimeType:'application/json',buffer:Buffer.from(backup)});assert.equal((await record(fresh.p,item)).parts?.[date],undefined);await fresh.p.locator('#confirm-restore').click();await fresh.p.locator('#restore-dialog[open]').waitFor({state:'hidden'});const restored=await record(fresh.p,item);assert.equal(restored.parts[date].length,2);assert(restored.done.includes('2026-12-21'));await fresh.c.close();await c.close();
 }
 for(const mode of ['blocked','corrupt']){
  const item=cases[0],{c,p}=await page(item),original=mode==='corrupt'?'{broken perakim record':JSON.stringify({version:1,calendar:item.calendar,done:['2026-12-16']});await p.evaluate(({key,original,mode})=>{localStorage.setItem(key,original);if(mode==='blocked'){const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};}window.dispatchEvent(new StorageEvent('storage',{key}));},{key:item.prefix+'ProgressV1',original,mode});
  if(mode==='blocked'){await checkPart(p,item.map.days['2026-12-17'][0],true);assert.equal(await p.locator('#part-progress-list input').first().isChecked(),false);}else assert.equal(await p.locator('#mark-done').isDisabled(),true);
  assert.equal(await p.evaluate(key=>localStorage.getItem(key),item.prefix+'ProgressV1'),original);await c.close();
 }
 assert.deepEqual(errors,[]);console.log('Learning parts: explicit per-perek/part completion, promotion without loss, partial Auto continuation, whole-day undo, full-section coloring and undo, real grayed neighboring dates, darker Shabbos in every state, phone geometry, cross-tab union, complete backups and failed/corrupt record protection verified.');
}finally{await browser.close();}
