import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {BASE,launch} from './pw.mjs';

const data=JSON.parse(fs.readFileSync(new URL('../rambam/schedule.json',import.meta.url),'utf8'));
const source=fs.readFileSync(new URL('../rambam/cycle-47.pdf',import.meta.url));
assert.equal(createHash('sha256').update(source).digest('hex'),data.sourceSha256);
assert.equal(data.sourceSha256,'9645d8a31edd197981a8625e737eb971271b892e86b1f19055eb00be59ce4667');
assert.equal(data.entries.length,339);
const hebrew=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const months={'טבת':'Tevet','שבט':'Shevat','אדר א׳':'Adar I','אדר ב׳':'Adar II','ניסן':'Nisan','אייר':'Iyar','סיון':'Sivan','תמוז':'Tamuz','אב':'Av','אלול':'Elul','תשרי':'Tishri','חשון':'Heshvan','כסלו':'Kislev'};
const values={א:1,ב:2,ג:3,ד:4,ה:5,ו:6,ז:7,ח:8,ט:9,י:10,כ:20,ל:30};
for(let i=0;i<data.entries.length;i++){
 const e=data.entries[i];
 assert.equal(e.date,new Date(Date.parse('2027-01-08T12:00Z')+i*86400000).toISOString().slice(0,10));
 const parts=Object.fromEntries(hebrew.formatToParts(new Date(e.date+'T12:00Z')).map(p=>[p.type,p.value]));
 const [day,...month]=e.hebrew.split(' '),numeric=[...day].reduce((sum,char)=>sum+(values[char]||0),0);
 assert.equal(numeric,Number(parts.day),e.date+' Hebrew day');
 assert.equal(months[month.join(' ')],parts.month,e.date+' Hebrew month');
 assert.equal(e.hebrewYear,Number(parts.year),e.date+' Hebrew year');
 assert.ok(e.reading.every(line=>/[א-ת]/.test(line)));
}
// Independently read examples from the source, including split sections,
// Haggadah's mixed RTL/plus sign, Rosh Hashana and the cycle's last reading.
const examples={
 '2027-01-08':['הקדמת הרמב״ם'],
 '2027-01-12':['יסודי התורה','א׳־ג׳'],
 '2027-01-15':['יסודי התורה י׳','דעות א׳־ב׳'],
 '2027-02-02':['תפילה י״ד־ט״ו','תפילין מזוזה וס״ת א׳'],
 '2027-03-04':['חמץ ומצה ח׳ + הגדה','שופר סוכה ולולב א׳־ב׳'],
 '2027-12-04':['ממרים ז׳','אבל א׳־ב׳'],
 '2027-12-12':['מלכים ומלחמות','י׳־י״ב']
};
for(const [date,reading]of Object.entries(examples))assert.deepEqual(data.entries.find(e=>e.date===date).reading,reading);

const browser=await launch({headless:true});
const errors=[];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cj-rambam-'));
function watch(page){
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('response',r=>{if(r.url().startsWith(BASE+'/')&&r.status()>=400)errors.push(r.status()+' '+r.url());});
}
async function fits(view){
 const dimensions=await view.locator('body').evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,outside:[...document.querySelectorAll('button:enabled,a,input')].filter(e=>e.getClientRects().length&& (e.getBoundingClientRect().right>innerWidth+.5||e.getBoundingClientRect().left<-.5)).map(e=>e.id||e.textContent)}));
 assert.equal(dimensions.scroll,dimensions.width);assert.deepEqual(dimensions.outside,[]);
}
async function calendarFile(page){
 if(!await page.locator('#download').isVisible())await page.locator('#options summary').click();
 const downloadEvent=page.waitForEvent('download');await page.locator('#download').click();
 const download=await downloadEvent;assert.equal(download.suggestedFilename(),'Rambam-Yomi-Cycle-47.ics');
 return fs.readFileSync(await download.path(),'utf8');
}
function checkICS(text){
 assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n'));assert.ok(text.endsWith('END:VCALENDAR\r\n'));
 for(const line of text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75,'UTF-8 fold: '+Buffer.byteLength(line));
 const unfolded=text.replace(/\r\n /g,'');
 const events=unfolded.match(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT\r\n/g)||[];
 assert.equal(events.length,339);const uids=new Set();
 const unescape=s=>s.replace(/\\([nN,;\\])/g,(_,char)=>/[nN]/.test(char)?'\n':char);
 for(let i=0;i<events.length;i++){
  const e=data.entries[i],event=events[i],start=e.date.replace(/-/g,''),end=new Date(Date.parse(e.date+'T12:00Z')+86400000).toISOString().slice(0,10).replace(/-/g,'');
  assert.ok(event.includes('DTSTART;VALUE=DATE:'+start+'\r\n'));
  assert.ok(event.includes('DTEND;VALUE=DATE:'+end+'\r\n'));
  const uid=event.match(/UID:([^\r]+)/)[1];assert.equal(uid,'rambam-47-'+e.date+'@tools.cjaffa.com');uids.add(uid);
  assert.equal(unescape(event.match(/SUMMARY:([^\r]+)/)[1]),'Rambam: '+e.reading.join(' '));
  assert.ok(unescape(event.match(/DESCRIPTION:([^\r]+)/)[1]).includes(e.hebrew+' '+e.hebrewYear+'\n'+e.reading.join('\n')));
  assert.ok(!event.includes('VALARM'));assert.ok(event.includes('TRANSP:TRANSPARENT'));
 }
 assert.equal(uids.size,339);return events;
}
try{
 const context=await browser.newContext({timezoneId:'America/New_York',reducedMotion:'reduce',viewport:{width:393,height:852},acceptDownloads:true});
 const page=await context.newPage();watch(page);
 await page.clock.install({time:new Date('2027-03-04T15:00:00Z')});
 await page.goto(BASE+'/rambam/');await page.locator('#app').waitFor();
 assert.equal(await page.title(),'Rambam Yomi | CJ Portal');
 assert.deepEqual(JSON.parse(await page.locator('#schedule-data').textContent()),data);
 assert.equal(await page.locator('#selected-date').textContent(),'Thursday, Mar 4, 2027');
 assert.equal(await page.locator('#lesson-label').textContent(),'Today’s learning');
 assert.deepEqual(await page.locator('#reading p').allTextContents(),examples['2027-03-04']);
 assert.equal(await page.locator('#hebrew-date').textContent(),'כ״ה אדר א׳ 5787');
 assert.equal(await page.locator('.day[aria-current=date]').getAttribute('data-date'),'2027-03-04');
 assert.equal(await page.locator('.day[aria-pressed=true]').getAttribute('data-date'),'2027-03-04');
 assert.equal(await page.locator('.day.shabbos').count(),4);
 const colors=await page.locator('#days').evaluate(el=>[getComputedStyle(el.querySelector('.shabbos')).backgroundColor,getComputedStyle(el.querySelector('[data-date="2027-03-07"]')).backgroundColor]);
 assert.notEqual(colors[0],colors[1]);
 for(const [width,height]of [[375,667],[393,852],[412,839],[1280,900]]){
  await page.setViewportSize({width,height});await fits(page);
  const geometry=await page.locator('.lesson').evaluate(e=>e.getBoundingClientRect().toJSON());assert.ok(geometry.bottom<height,'Daily lesson visible at '+width);
  await page.screenshot({path:path.join(tmp,'calendar-'+width+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:393,height:852});
 await page.locator('#next-day').click();assert.equal(new URL(page.url()).searchParams.get('date'),'2027-03-05');
 await page.locator('#previous-day').click();assert.deepEqual(await page.locator('#reading p').allTextContents(),examples['2027-03-04']);
 await page.locator('#jump-date').fill('2027-01-15');await page.locator('#date-form button').click();
 assert.deepEqual(await page.locator('#reading p').allTextContents(),examples['2027-01-15']);
 assert.equal(await page.locator('#month-title').textContent(),'January 2027');
 assert.ok(await page.locator('#previous-month').isDisabled());assert.equal(await page.locator('.day:disabled').count(),7);
 await page.locator('#jump-date').fill('2027-01-07');await page.locator('#date-form button').click();
 assert.ok(await page.locator('#date-error').isVisible());assert.match(await page.locator('#date-error').textContent(),/January 8/);
 assert.equal(new URL(page.url()).searchParams.get('date'),'2027-01-15');
 await page.locator('#next-month').click();assert.equal(await page.locator('#month-title').textContent(),'February 2027');
 await page.locator('#days [data-date="2027-02-02"]').click();
 assert.deepEqual(await page.locator('#reading p').allTextContents(),examples['2027-02-02']);
 assert.ok(await page.locator('.lesson').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
 await page.locator('#list-view').click();assert.equal(await page.locator('.list-day').count(),28);
 await fits(page);await page.locator('.list-day[data-date="2027-02-01"]').click();
 assert.equal(await page.locator('#selected-date').textContent(),'Monday, Feb 1, 2027');
 await page.reload();assert.equal(await page.locator('#list-view').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#selected-date').textContent(),'Monday, Feb 1, 2027');
 await page.locator('#grid-view').click();await page.locator('#today').click();assert.equal(await page.locator('#selected-date').textContent(),'Thursday, Mar 4, 2027');
 await page.locator('#jump-date').fill('2027-12-12');await page.locator('#date-form button').click();
 assert.deepEqual(await page.locator('#reading p').allTextContents(),examples['2027-12-12']);
 assert.ok(await page.locator('#next-day').isDisabled());assert.ok(await page.locator('#next-month').isDisabled());
 assert.equal(await page.locator('.day:disabled').count(),19);
 const ics=await calendarFile(page);checkICS(ics);
 assert.match(await page.locator('#status').textContent(),/downloaded/);
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Denied'))}});});
 await page.locator('#copy-link').click();await page.locator('#status a').waitFor();await fits(page);
 assert.equal(await page.locator('#status a').getAttribute('href'),'https://tools.cjaffa.com/rambam/?date=2027-12-12');
 await page.goto(BASE+'/rambam/?date=2027-03-04');
 await page.emulateMedia({media:'print'});
 assert.equal(await page.locator('.layout').isVisible(),false);
 assert.equal(await page.locator('#print-rows tr').count(),31);
 assert.ok(await page.locator('.print-month').isVisible());
 assert.ok(await page.locator('.print-month').evaluate(table=>table.querySelector('tr').getBoundingClientRect().width/table.getBoundingClientRect().width>.98),'Print rows span the page');
 await page.pdf({path:path.join(tmp,'rambam-march.pdf'),preferCSSPageSize:true});
 const printText=execFileSync('pdftotext',['-layout',path.join(tmp,'rambam-march.pdf'),'-'],{encoding:'utf8'});
 assert.equal([...printText.matchAll(/\bMar\s+\d{1,2}\b/g)].length,31);
 assert.ok(!printText.includes('Download calendar'));assert.ok(!printText.includes('Previous day'));
 assert.ok(Number(execFileSync('pdfinfo',[path.join(tmp,'rambam-march.pdf')],{encoding:'utf8'}).match(/Pages:\s+(\d+)/)[1])<=2,'A full month fits two readable print pages');
 await page.emulateMedia({media:'screen'});
 await context.close();
 // A midnight refresh preserves a focused draft and the historical date being read.
 const midnight=await browser.newPage({timezoneId:'America/New_York',viewport:{width:375,height:667},reducedMotion:'reduce'});watch(midnight);
 await midnight.clock.install({time:new Date('2027-03-13T23:59:30-05:00')});
 await midnight.goto(BASE+'/rambam/?date=2027-03-04');await midnight.locator('#jump-date').fill('2027-08-04');await midnight.locator('#jump-date').focus();
 await midnight.clock.fastForward(60000);
 assert.equal(await midnight.locator('#jump-date').inputValue(),'2027-08-04');
 assert.equal(await midnight.locator('#selected-date').textContent(),'Thursday, Mar 4, 2027');
 assert.equal(await midnight.locator('.day[aria-current=date]').getAttribute('data-date'),'2027-03-14');
 await midnight.close();
 for(const [timezone,time,boundary]of [['Pacific/Honolulu','2026-12-31T23:00Z','2027-01-08'],['Asia/Jerusalem','2028-01-01T12:00Z','2027-12-12']]){
  const p=await browser.newPage({timezoneId:timezone,acceptDownloads:true,viewport:{width:375,height:667},reducedMotion:'reduce'});watch(p);
  await p.addInitScript(()=>{Storage.prototype.getItem=()=>{throw new Error('Blocked')};Storage.prototype.setItem=()=>{throw new Error('Blocked')};});
  await p.clock.install({time:new Date(time)});await p.goto(BASE+'/rambam/?date=not-a-date');
  assert.ok(await p.locator('#cycle-notice').isVisible());
  assert.ok((await p.locator('#selected-date').textContent()).includes(boundary==='2027-01-08'?'Jan 8':'Dec 12'));
  checkICS(await calendarFile(p));await p.locator('#list-view').click();await fits(p);await p.close();
 }
 const mobile=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});watch(mobile);
 await mobile.goto(BASE+'/rambam/?date=2027-03-04');await mobile.locator('#days').scrollIntoViewIfNeeded();
 const box=await mobile.locator('#days').boundingBox(),cdp=await mobile.context().newCDPSession(mobile);
 async function touch(type,x,y){await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}],modifiers:0});}
 await touch('touchStart',box.x+box.width-30,box.y+85);
 for(let i=1;i<=6;i++)await touch('touchMove',box.x+box.width-30-i*28,box.y+85);
 await touch('touchEnd',0,0);await mobile.waitForTimeout(400);
 assert.equal(await mobile.locator('#month-title').textContent(),'April 2027');await fits(mobile);await mobile.close();
 const shell=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce'});watch(shell);await shell.goto(BASE+'/');
 const frame=shell.frameLocator('#shellFrame');await frame.locator('.category[href="#jewish"]').click();
 await frame.locator('a[href="/rambam/"]').click();await shell.waitForURL(/\/rambam\//);await frame.locator('#app').waitFor();
 await fits(frame);assert.equal(await shell.locator('#shellFrame').count(),1);
 await frame.locator('.home-link').click();await frame.locator('#query').fill('Rambam');
 assert.equal(await frame.locator('#result-apps a[href="/rambam/"]').count(),1);
 await shell.close();assert.deepEqual(errors,[]);
 console.log('Rambam: all 339 source/Hebrew dates, UI, boundary dates, mobile geometry, swipe, printing, ICS, time zones and portal integration verified.');
 console.log('Screenshots and print sample: '+tmp);
}finally{await browser.close();}
