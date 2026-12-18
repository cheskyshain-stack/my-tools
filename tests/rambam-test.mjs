import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {BASE,launch} from './pw.mjs';
const pdf=JSON.parse(fs.readFileSync(new URL('../rambam/schedule.json',import.meta.url),'utf8'));
const earlier=JSON.parse(fs.readFileSync(new URL('../rambam/earlier.json',import.meta.url),'utf8'));
const entries=[...earlier.entries,...pdf.entries.map(e=>({...e,cycle:47}))];
const KEY='cjRambamProgressV1',errors=[],tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cj-rambam-compact-'));
const browser=await launch({headless:true});
function watch(p){p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.url().startsWith(BASE+'/')&&r.status()>=400)errors.push(r.status()+' '+r.url());});}
async function fits(p,compact=true){
 const m=await p.locator('body').evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,viewport:visualViewport.height,rect:document.querySelector('#calendar-reader').getBoundingClientRect().toJSON(),outside:[...document.querySelectorAll('button:enabled,a,input,select')].filter(e=>e.getClientRects().length&&(e.getBoundingClientRect().right>innerWidth+.5||e.getBoundingClientRect().left<-.5)).map(e=>e.id||e.textContent)}));
 assert.equal(m.scroll,m.width);assert.deepEqual(m.outside,[]);
 const spill=await p.locator('.calendar-month:visible').evaluateAll(cards=>cards.filter(card=>card.querySelector('.days').getBoundingClientRect().bottom>card.getBoundingClientRect().bottom+1).map(card=>card.dataset.month));assert.deepEqual(spill,[],'Day rows stay inside each month');
 const labels=await p.locator('.calendar-month:not([hidden]) .cell-reading').evaluateAll(nodes=>nodes.filter(e=>e.getClientRects().length).map(e=>({whole:getComputedStyle(e).wordBreak==='normal'&&getComputedStyle(e).overflowWrap==='normal',visible:getComputedStyle(e).visibility==='visible',normalSize:parseFloat(getComputedStyle(e).fontSize)>=9&&Number(getComputedStyle(e).fontWeight)>=700&&!e.style.fontSize,fits:e.scrollHeight<=e.clientHeight+1&&[...e.children].every(c=>c.scrollWidth<=e.clientWidth+1)})));
 assert.ok(labels.every(x=>x.whole&&x.visible&&x.normalSize&&x.fits),'Every reading stays visible at its normal size, with whole Hebrew words');
 const alignment=await p.locator('.calendar-month:visible .day:enabled').evaluateAll(days=>days.every(day=>{const a=day.getBoundingClientRect(),b=day.querySelector('.cell-reading').getBoundingClientRect(),g=day.querySelector('.greg-day').getBoundingClientRect(),h=day.querySelector('.hebrew-day').getBoundingClientRect();return Math.abs((a.left+a.right-b.left-b.right)/2)<1.5&&g.left>=a.left&&g.left-a.left<=4&&h.right<=a.right&&a.right-h.right<=4;}));assert.ok(alignment,'Learning is centered, English dates top left and Hebrew dates bottom right');
}
async function closeDay(p){if(await p.locator('#day-dialog').count()&&await p.locator('#day-dialog').getAttribute('open')!==null)await p.getByRole('button',{name:'Close daily learning'}).click();}
async function options(p){await closeDay(p);if(!await p.locator('#download').isVisible())await p.locator('#options summary').click();}
async function openDate(p,date){await closeDay(p);await p.goto(BASE+'/rambam/?date='+date+'&detail=1');await p.locator('#day-dialog[open]').waitFor();}
async function mark(p,desired=true){await p.locator('#mark-done').click();await p.locator('#mark-done[aria-pressed="'+desired+'"]:enabled').waitFor();await buttonContrast(p);}
async function buttonContrast(p){const state=await p.locator('#mark-done').evaluate(button=>{const style=getComputedStyle(button),rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),luminance=c=>c.map(n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0),bg=rgb(style.backgroundColor),a=luminance(bg),b=luminance(rgb(style.color));return {ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),blue:bg[2]>=bg[1]&&bg[1]>=bg[0]};});assert.ok(state.ratio>=4.5,'Done button text stays readable after a click/hover');assert.ok(state.blue,'Progress buttons use blue rather than green');}
async function download(p,id){const event=p.waitForEvent('download');await p.locator('#'+id).click();const d=await event;return {name:d.suggestedFilename(),text:fs.readFileSync(await d.path(),'utf8')};}
function checkICS(text){
 for(const l of text.split('\r\n'))assert.ok(Buffer.byteLength(l)<=75);
 const unfolded=text.replace(/\r\n /g,''),events=unfolded.match(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT\r\n/g)||[];assert.equal(events.length,377);const uids=new Set();
 const unescape=s=>s.replace(/\\([nN,;\\])/g,(_,c)=>/[nN]/.test(c)?'\n':c);
 for(let i=0;i<events.length;i++){
  const e=entries[i],event=events[i],end=new Date(Date.parse(e.date+'T12:00Z')+86400000).toISOString().slice(0,10).replace(/-/g,'');
  assert.ok(event.includes('DTSTART;VALUE=DATE:'+e.date.replace(/-/g,'')+'\r\n'));assert.ok(event.includes('DTEND;VALUE=DATE:'+end+'\r\n'));
  const uid=event.match(/UID:([^\r]+)/)[1];assert.equal(uid,'rambam-'+e.cycle+'-'+e.date+'@tools.cjaffa.com');uids.add(uid);
  assert.equal(unescape(event.match(/SUMMARY:([^\r]+)/)[1]),'Rambam: '+e.reading.join(' '));assert.ok(!event.includes('VALARM'));
 }
 assert.equal(uids.size,377);assert.ok(!unfolded.includes(KEY));assert.ok(!unfolded.includes('Done'));assert.ok(!/\.pdf|Source:/i.test(unfolded));return unfolded;
}
try{
 const c=await browser.newContext({viewport:{width:393,height:852},reducedMotion:'reduce',timezoneId:'America/New_York',acceptDownloads:true});
 const p=await c.newPage();watch(p);await p.clock.install({time:new Date('2026-12-16T15:00Z')});await p.goto(BASE+'/rambam/');await p.locator('#app').waitFor();
 assert.equal(await p.locator('#month-title').textContent(),'December 2026');assert.equal(await p.locator('#grid-view').getAttribute('aria-pressed'),'true');
 assert.deepEqual(JSON.parse(await p.locator('#schedule-data').textContent()),pdf);assert.deepEqual(JSON.parse(await p.locator('#earlier-data').textContent()),earlier);
 assert.equal(await p.locator('button.day[data-date]:enabled').count(),377);assert.equal(await p.evaluate(key=>localStorage.getItem(key),KEY),null);
 assert.equal(await p.locator('.day[data-date].cycle-start').count(),1);assert.equal(await p.locator('.day[data-date].cycle-start').getAttribute('data-date'),'2027-01-08');
 assert.equal(await p.locator('.day[data-date].section-start').count(),91);
 assert.equal(await p.locator('.day[data-date].section-start .new-section-name').count(),91);assert.equal(await p.locator('.day:not(.section-start) .new-section-name').count(),0);
 assert.equal(await p.locator('.day[data-date="2027-01-15"] .new-section-name').textContent(),'דעות');
 const subtle=await p.locator('#month-2027-01').evaluate(month=>{const a=getComputedStyle(month.querySelector('[data-date="2027-01-12"]')),b=getComputedStyle(month.querySelector('[data-date="2027-01-13"]'));return a.backgroundColor===b.backgroundColor&&a.borderTopWidth===b.borderTopWidth;});assert.ok(subtle,'New sections change only the name color');
 for(const date of ['2026-12-03','2026-12-08','2027-01-12','2027-01-15','2027-02-02','2027-02-13','2027-03-04'])assert.ok(await p.locator('.day[data-date="'+date+'"]').evaluate(e=>e.classList.contains('section-start')));
 for(const date of ['2026-12-01','2027-01-08','2027-01-09','2027-01-11','2027-02-01','2027-12-12'])assert.ok(!await p.locator('.day[data-date="'+date+'"]').evaluate(e=>e.classList.contains('section-start')));
 assert.equal(await p.locator('a[href$=".pdf"],#lesson-source,.source').count(),0);assert.ok(!(await p.locator('body').innerText()).includes('PDF'));
 assert.equal(await p.locator('.day[aria-current=date]').getAttribute('data-date'),'2026-12-16');assert.equal(await p.locator('#previous-month').isDisabled(),true);
 await p.locator('.day[data-date="2026-12-16"]').click();assert.deepEqual(await p.locator('#reading p').allTextContents(),['סנהדרין','י״ג־ט״ו']);assert.match(await p.locator('#lesson-english').textContent(),/Sanhedrin.*13-15/);assert.ok(!await p.locator('#day-milestones').isVisible());
 await mark(p);assert.equal(await p.locator('#progress-count').textContent(),'1 / 377 done');assert.ok(await p.locator('.day[data-date="2026-12-16"]').evaluate(e=>e.classList.contains('is-done')));
 await closeDay(p);assert.equal(await p.evaluate(()=>document.activeElement.dataset.date),'2026-12-16');await p.reload();assert.equal(await p.locator('#progress-count').textContent(),'1 / 377 done');
 await p.locator('.day[data-date="2026-12-16"]').click();await mark(p,false);assert.equal(await p.locator('#progress-count').textContent(),'0 / 377 done');await mark(p);await closeDay(p);
 // Verify actual reader geometry and full Hebrew words in the requested guide sizes.
 for(const [w,h]of [[320,568],[375,640],[375,667],[393,852],[412,839],[768,1024],[1280,900],[1440,900],[844,390]]){
  await p.setViewportSize({width:w,height:h});await p.waitForTimeout(120);await p.evaluate(()=>scrollTo(0,0));await fits(p);
  await p.screenshot({path:path.join(tmp,'month-'+w+'x'+h+'.png'),fullPage:true});
 }
 await p.setViewportSize({width:375,height:640});await p.locator('#next-month').click();assert.equal(await p.locator('#month-title').textContent(),'January 2027');
 await p.waitForTimeout(100);await fits(p);assert.equal(await p.locator('#month-2027-01 .days').evaluate(e=>e.style.getPropertyValue('--cal-weeks')),'6');
 const selected=await p.locator('.day[aria-pressed=true]').getAttribute('data-date');assert.equal(selected,'2027-01-16');
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(100);await fits(p);assert.ok(!await p.locator('#calendar-months').evaluate(e=>e.classList.contains('hide-facts')));assert.ok(await p.locator('#calendar-reader').evaluate(e=>e.getBoundingClientRect().height>innerHeight),'A short screen scrolls instead of hiding readings');
 await p.setViewportSize({width:393,height:852});await p.waitForTimeout(100);await p.locator('.day[data-date="2027-01-08"]').click();
 assert.deepEqual(await p.locator('#reading p').allTextContents(),['הקדמת הרמב״ם']);assert.match(await p.locator('#day-milestones').textContent(),/Cycle 47 begins/);await closeDay(p);
 await p.locator('#year-view').click();assert.equal(await p.locator('.calendar-month:visible').count(),12);await fits(p,false);await p.setViewportSize({width:1440,height:900});
 assert.equal(await p.locator('#calendar-months').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);await p.waitForTimeout(120);await fits(p,false);
 await p.screenshot({path:path.join(tmp,'year-1440.png'),fullPage:true});
 await p.reload();assert.equal(await p.locator('#year-view').getAttribute('aria-pressed'),'true');
 await p.locator('#list-view').click();assert.equal(await p.locator('.list-day').count(),31);await p.locator('.list-day[data-date="2027-01-15"]').click();
 assert.deepEqual(await p.locator('#reading p').allTextContents(),['יסודי התורה י׳','דעות א׳־ב׳']);assert.equal(await p.locator('#day-milestones .section').count(),1);assert.match(await p.locator('#day-milestones').textContent(),/דעות.*Perek 1/);await closeDay(p);await p.locator('#grid-view').click();
 await p.locator('#today').click();assert.equal(await p.locator('#month-title').textContent(),'December 2026');assert.equal(await p.locator('.day[aria-pressed=true]').getAttribute('data-date'),'2026-12-16');
 await options(p);await p.locator('#jump-date').fill('2026-11-30');await p.locator('#date-form button').click();assert.ok(await p.locator('#date-error').isVisible());
 await p.locator('#jump-date').fill('2027-03-04');await p.locator('#date-form button').click();assert.deepEqual(await p.locator('#reading p').allTextContents(),['חמץ ומצה ח׳ + הגדה','שופר סוכה ולולב א׳־ב׳']);assert.match(await p.locator('#day-milestones').textContent(),/שופר סוכה ולולב.*Perek 1/);await closeDay(p);
 // Cross-tab changes preserve focused drafts and merge distinct completed dates.
 await p.locator('#jump-date').fill('2027-08-04');await p.locator('#jump-date').focus();
 const other=await c.newPage();watch(other);await openDate(other,'2026-12-01');await mark(other);
 await p.locator('#progress-count').filter({hasText:'2 / 377 done'}).waitFor();assert.equal(await p.locator('#jump-date').inputValue(),'2027-08-04');assert.equal(await p.evaluate(()=>document.activeElement.id),'jump-date');
 // Dispatch concurrently in each document without sharing one physical mouse across tabs.
 await openDate(p,'2027-02-01');await openDate(other,'2027-03-04');await Promise.all([p.locator('#mark-done').evaluate(button=>button.click()),other.locator('#mark-done').evaluate(button=>button.click())]);
 await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).done.length===4,KEY);assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).done,KEY),['2026-12-01','2026-12-16','2027-02-01','2027-03-04']);
 await other.close();await options(p);const backup=await download(p,'export-progress'),saved=JSON.parse(backup.text);assert.equal(backup.name,'Rambam-progress.json');assert.equal(saved.done.length,4);
 const ics=await download(p,'download');assert.equal(ics.name,'Rambam-Yomi-2026-2027.ics');checkICS(ics.text);
 await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Denied'))}});});await p.locator('#copy-link').click();await p.locator('#status a').waitFor();await fits(p);assert.ok((await p.locator('#status a').getAttribute('href')).endsWith('detail=1'));
 // A real print PDF retains all readings without provenance text in the product.
 await p.goto(BASE+'/rambam/?date=2027-03-04');await p.emulateMedia({media:'print'});assert.equal(await p.locator('#print-rows tr').count(),31);assert.ok(await p.locator('.print-month').isVisible());assert.ok(!await p.locator('#app').isVisible());
 await p.pdf({path:path.join(tmp,'march.pdf'),preferCSSPageSize:true});const text=execFileSync('pdftotext',['-layout',path.join(tmp,'march.pdf'),'-'],{encoding:'utf8'});assert.equal([...text.matchAll(/\bMar\s+\d{1,2}\b/g)].length,31);assert.ok(!text.includes('Mark done'));assert.ok(!/PDF|Source:/i.test(text));await p.emulateMedia({media:'screen'});
 await c.close();
 // Backup restore is explicit, merges existing checkmarks, and rejects bad files.
 const restore=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce',acceptDownloads:true});watch(restore);await openDate(restore,'2027-01-08');await mark(restore);await options(restore);
 const initial=await restore.evaluate(key=>localStorage.getItem(key),KEY),input=restore.locator('#progress-file');
 await input.setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(backup.text)});await restore.locator('#restore-dialog[open]').waitFor();assert.equal(await restore.evaluate(()=>document.activeElement.id),'cancel-restore');assert.equal(await restore.evaluate(key=>localStorage.getItem(key),KEY),initial);
 await restore.locator('#cancel-restore').click();assert.equal(await restore.evaluate(key=>localStorage.getItem(key),KEY),initial);
 await input.setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(backup.text)});await restore.locator('#confirm-restore').click();await restore.locator('#restore-dialog[open]').waitFor({state:'hidden'});assert.equal(await restore.locator('#progress-count').textContent(),'5 / 377 done');
 for(const value of [{...saved,version:2},{...saved,calendar:'other'},{...saved,done:['2026-11-30']},{...saved,done:['2026-12-16','2026-12-16']}]){
  const before=await restore.evaluate(key=>localStorage.getItem(key),KEY);await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});assert.equal(await restore.evaluate(key=>localStorage.getItem(key),KEY),before);assert.equal(await restore.locator('#restore-dialog').getAttribute('open'),null);
 }
 await restore.close();
 // Failed writes and unreadable saved records cannot silently clear progress.
 const fail=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce'});watch(fail);await fail.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('Full','QuotaExceededError');return original.call(this,k,v);};},{key:KEY,state:saved});
 await openDate(fail,'2027-04-01');await fail.locator('#mark-done').click();await fail.locator('#dialog-error:not([hidden])').waitFor();assert.deepEqual(await fail.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY),saved);assert.equal(await fail.locator('#mark-done').getAttribute('aria-pressed'),'false');await fail.close();
 const bad=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce',acceptDownloads:true});watch(bad);await bad.addInitScript(key=>localStorage.setItem(key,'{unreadable'),KEY);await openDate(bad,'2026-12-16');assert.ok(await bad.locator('#mark-done').isDisabled());assert.equal(await bad.evaluate(key=>localStorage.getItem(key),KEY),'{unreadable');await options(bad);const raw=await download(bad,'export-progress');assert.equal(raw.text,'{unreadable');checkICS((await download(bad,'download')).text);await bad.close();
 const blocked=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce'});watch(blocked);await blocked.addInitScript(()=>{Storage.prototype.getItem=()=>{throw new Error('Blocked')};Storage.prototype.setItem=()=>{throw new Error('Blocked')};});await openDate(blocked,'2026-12-16');assert.ok(await blocked.locator('#mark-done').isDisabled());await closeDay(blocked);await blocked.locator('#next-month').click();await fits(blocked);await blocked.close();
 // Hover/active colors and outside-click dismissal use the same daily dialog state.
 const mouse=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'});watch(mouse);await openDate(mouse,'2027-01-27');await mark(mouse);
 const buttonBox=await mouse.locator('#mark-done').boundingBox();await mouse.mouse.move(buttonBox.x+buttonBox.width/2,buttonBox.y+buttonBox.height/2);await mouse.mouse.down();await buttonContrast(mouse);await mouse.mouse.up();await mouse.locator('#mark-done[aria-pressed=false]').waitFor();
 await mouse.locator('#selected-date').click();assert.ok(await mouse.locator('#day-dialog').isVisible());const mouseModal=await mouse.locator('#day-dialog').boundingBox();await mouse.mouse.click(2,mouseModal.y+25);await mouse.locator('#day-dialog[open]').waitFor({state:'hidden'});assert.ok(!new URL(mouse.url()).searchParams.has('detail'));await mouse.close();
 // Midnight and a resize keep the selected date, month and focused draft.
 const midnight=await browser.newPage({timezoneId:'America/New_York',viewport:{width:393,height:852},reducedMotion:'reduce'});watch(midnight);await midnight.clock.install({time:new Date('2027-03-13T23:59:30-05:00')});await midnight.goto(BASE+'/rambam/?date=2027-03-04');await options(midnight);await midnight.locator('#jump-date').fill('2027-08-04');await midnight.locator('#jump-date').focus();await midnight.clock.fastForward(60000);assert.equal(await midnight.locator('#jump-date').inputValue(),'2027-08-04');assert.equal(await midnight.locator('#month-title').textContent(),'March 2027');assert.equal(await midnight.locator('.day[aria-current=date]').getAttribute('data-date'),'2027-03-14');await midnight.close();
 // Touch and trackpad: one month per gesture/burst, across the new month's DOM.
 const touch=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});watch(touch);await touch.goto(BASE+'/rambam/?date=2027-03-04');await fits(touch);
 const cdp=await touch.context().newCDPSession(touch);
 async function swipe(dx,dy=0){const box=await touch.locator('.calendar-month:visible .days').boundingBox(),x=dx<0?box.x+box.width-30:box.x+30,y=box.y+55;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/6,y:y+dy*i/6}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.waitForTimeout(100);}
 await swipe(-160);assert.equal(await touch.locator('#month-title').textContent(),'April 2027');assert.equal(await touch.locator('#day-dialog').getAttribute('open'),null);await touch.waitForTimeout(520);await swipe(160);assert.equal(await touch.locator('#month-title').textContent(),'March 2027');await touch.waitForTimeout(520);await swipe(-25);assert.equal(await touch.locator('#month-title').textContent(),'March 2027');
 await openDate(touch,'2027-01-27');await touch.locator('#reading').tap();assert.ok(await touch.locator('#day-dialog').isVisible());
 const modal=await touch.locator('#day-dialog').boundingBox();await touch.touchscreen.tap(2,modal.y+25);await touch.locator('#day-dialog[open]').waitFor({state:'hidden'});assert.ok(!new URL(touch.url()).searchParams.has('detail'));await touch.waitForTimeout(100);assert.ok(!await touch.locator('#day-dialog').isVisible());
 await touch.close();
 const wheel=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'});watch(wheel);await wheel.goto(BASE+'/rambam/?date=2027-03-04');
 let box=await wheel.locator('.calendar-month:visible .days').boundingBox();await wheel.mouse.move(box.x+box.width/2,box.y+50);await wheel.mouse.wheel(80,0);await wheel.locator('#month-title').filter({hasText:'April 2027'}).waitFor();for(let i=0;i<12;i++)await wheel.mouse.wheel(15,1);assert.equal(await wheel.locator('#month-title').textContent(),'April 2027');
 await wheel.waitForTimeout(240);await wheel.mouse.wheel(-80,0);await wheel.locator('#month-title').filter({hasText:'March 2027'}).waitFor();await wheel.mouse.wheel(0,100);assert.equal(await wheel.locator('#month-title').textContent(),'March 2027');
 await wheel.goto(BASE+'/rambam/?date=2026-12-01');const first=wheel.locator('.day[data-date="2026-12-01"]');await first.focus();await wheel.keyboard.press('ArrowLeft');assert.equal(await wheel.locator('.day[aria-pressed=true]').getAttribute('data-date'),'2026-12-01');await wheel.keyboard.press('End');assert.equal(await wheel.locator('.day[aria-pressed=true]').getAttribute('data-date'),'2026-12-05');await wheel.keyboard.press('PageDown');assert.equal(await wheel.locator('#month-title').textContent(),'January 2027');await wheel.close();
 // Time zone-safe .ics export, original final date and portal iframe integration.
 for(const tz of ['Pacific/Honolulu','Asia/Jerusalem']){const z=await browser.newPage({timezoneId:tz,viewport:{width:375,height:667},reducedMotion:'reduce',acceptDownloads:true});watch(z);await openDate(z,'2027-12-12');assert.ok(await z.locator('#next-day').isDisabled());assert.deepEqual(await z.locator('#reading p').allTextContents(),['מלכים ומלחמות','י׳־י״ב']);await options(z);checkICS((await download(z,'download')).text);await z.close();}
 const shell=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce'});watch(shell);await shell.goto(BASE+'/');const frame=shell.frameLocator('#shellFrame');await frame.locator('.category[href="#jewish"]').click();await frame.locator('a[href="/learning/"]').click();await frame.locator('a[href="/rambam/"]').click();await frame.locator('#app').waitFor();await fits(frame);await frame.locator('.day[data-date="2026-12-16"]').click();await frame.locator('#day-dialog[open]').waitFor();await frame.locator('#mark-done').click();await frame.locator('#mark-done[aria-pressed=true]').waitFor();await frame.getByRole('button',{name:'Close daily learning'}).click();assert.equal(await frame.locator('a[href="/home/"],a[href="/"]').count(),0);assert.equal(await frame.getByRole('link',{name:'All apps'}).count(),0);await shell.close();
 assert.deepEqual(errors,[]);console.log('Rambam compact calendar: source data, guide sizes, whole Hebrew labels, details, progress persistence/undo/concurrency/backups/failures, print, 377-event ICS, gestures/inertia/keyboard, retained state and portal verified.');console.log('Screenshots and print: '+tmp);
}finally{await browser.close();}
