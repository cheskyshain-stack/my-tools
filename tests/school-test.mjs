import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {launch, BASE} from './pw.mjs';

// Fictional contacts only. Private photo transcriptions must stay outside this repository.
const fixture={app:'cjSchoolClassLists',version:1,classes:[
 {id:'demo-a',name:'Demo class A',school:'Demo school',teacher:'Demo teacher',grade:'2a',location:'Lakewood, NJ',contacts:[
  {id:'demo-1',firstName:'Noor',lastName:'Example',address:'10 Example Street',phone:'(202) 555-0101',notes:'',needsReview:false},
  {id:'demo-2',firstName:'Ari',lastName:'Sample',address:'20 Sample Road',phone:'',notes:'Verify phone from original list.',needsReview:true}
 ]},
 {id:'demo-b',name:'Demo class B',school:'Demo school',teacher:'Another teacher',grade:'2a',location:'Lakewood, NJ',contacts:[
  {id:'demo-3',firstName:'Eli',lastName:'Test',address:'30 Sample Avenue, Howell, NJ',phone:'(202) 555-0199',notes:'',needsReview:false}
 ]}
]};
const browser=await launch({headless:true}),errors=[];let checks=0;
const check=(ok,label)=>{checks++;assert(ok,label);};
function watch(p){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});}
async function editContact(p,id){const card=p.locator('[data-contact-id="'+id+'"]');if(await card.locator('.contact-name').getAttribute('aria-expanded')!=='true')await card.locator('.contact-name').click();await card.locator('.contact-edit').click();}
async function manage(p){if(!await p.locator('#classManager').evaluate(n=>n.open))await p.locator('#manageClasses').click();}
async function doneManaging(p){if(await p.locator('#classManager').evaluate(n=>n.open))await p.locator('#closeClassManager').click();}
async function chooseDecember(p){await p.locator('#jump').selectOption({label:'Dec 2026'});}
async function noOverflow(p,label){check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' fits viewport');}
async function importFile(p,data){await p.locator('#classFile').setInputFiles({name:'class-list.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(()=>!document.getElementById('classFile').value);}
async function stored(p){return JSON.parse(await p.evaluate(()=>localStorage.getItem('cjSchoolClassListsV1')));}
async function touch(cdp,p,dx,dy=0,slow=false){
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(80);
 const r=await p.locator('.grid').first().boundingBox(),x=dx<0?r.x+r.width-30:r.x+30,y=Math.min(r.y+75,570);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});await p.waitForTimeout(slow?200:25);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(260);
}
async function contrast(p){
 const bad=await p.evaluate(()=>{
  const rgb=s=>{const v=s.match(/[\d.]+/g)?.map(Number)||[];return[v[0]||0,v[1]||0,v[2]||0,v[3]??1];};
  const over=(f,b)=>f.slice(0,3).map((v,i)=>v*f[3]+b[i]*(1-f[3]));
  const lum=c=>{const v=c.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
  const bad=[];for(const n of document.querySelectorAll('.hint,.pill,.ev-tag,.ev-day,.ev-heb,.dnum,.dheb2,.contact-phone,.contact-address,.contact-review,.contact-status,.contact-note,.who button,.school-tabs button,.contact-btn')){
   if(!n.getClientRects().length||!n.textContent.trim()||n.closest('.gone'))continue;
   const chain=[];for(let a=n;a;a=a.parentElement)chain.unshift(a);let bg=[255,255,255];for(const a of chain)bg=over(rgb(getComputedStyle(a).backgroundColor),bg);
   const fg=over(rgb(getComputedStyle(n).color),bg),ratio=(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);if(ratio<4.5)bad.push({text:n.textContent.slice(0,30),ratio});
  }return bad;
 });check(!bad.length,'Text contrast: '+JSON.stringify(bad));
}
try{
 const html=fs.readFileSync(new URL('../school/index.html',import.meta.url),'utf8');
 const old=execFileSync('git',['show','6d2df9c:school/index.html'],{encoding:'utf8'});
 check(!!html.match(/^var DATA = .*;$/m)?.[0]&&html.match(/^var DATA = .*;$/m)?.[0]===old.match(/^var DATA = .*;$/m)?.[0],'Workbook events, Hebrew dates and school notes remain byte identical');
 check(!html.includes('\u2014'),'No em dashes added');
 for(const[width,height]of[[375,667],[393,852],[412,839],[1280,900]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width<600,reducedMotion:'reduce'}),p=await context.newPage();watch(p);
  await p.goto(BASE+'/school/?qa=light');await chooseDecember(p);await p.evaluate(()=>document.fonts.ready);
  check(await p.locator('html').evaluate(n=>getComputedStyle(n).colorScheme==='light'),'Light browser controls '+width);
  check(await p.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor==='rgb(245, 247, 251)'),'Light page '+width);await noOverflow(p,'Calendar '+width);
  const colors=await p.locator('.grid').evaluate(grid=>{const days=[...grid.querySelectorAll('.day:not(.blank)')];return {sat:days.filter(n=>n.classList.contains('sat')).map(n=>getComputedStyle(n).backgroundColor),others:days.filter(n=>!n.classList.contains('sat')).map(n=>getComputedStyle(n).backgroundColor)};});
  check(colors.sat.every(c=>c==='rgb(220, 234, 255)'),'Every Shabbos has the blue tint, including school event days '+width);
  check(colors.others.every(c=>c==='rgb(245, 248, 252)'),'Sunday and all weekdays keep the regular background '+width);
  check(await p.locator('[data-day="2026-12-04"] .dot.is-kg').count()===1&&await p.locator('[data-day="2026-12-04"] .dot:not(.is-kg)').count()===0,'Miriam off and Yeshiva normal on December 4 remain separate');
  check(await p.locator('[data-day="2026-12-06"] .dot.c-fds:not(.is-kg)').count()===1,'Sunday dismissal marker retained');await contrast(p);
  if(width===393)await p.screenshot({path:new URL('school-calendar-light.png',import.meta.url).pathname});
  await p.locator('[data-day="2026-12-05"]').click();check((await p.locator('#sheetBody').textContent()).includes('וישב'),'Shabbos day sheet includes its correct parsha');check(await p.locator('.sheet-box').evaluate(n=>getComputedStyle(n).backgroundColor==='rgb(255, 255, 255)'),'Light day sheet');await noOverflow(p,'Day sheet '+width);const sheetMonth=await p.locator('#monthName').textContent();await p.keyboard.press('ArrowRight');check(await p.locator('#monthName').textContent()===sheetMonth,'Open day sheet blocks month shortcuts');await p.locator('#sheetClose').click();
  await p.locator('#classListsTab').click();check(await p.locator('#calendarApp').isHidden(),'Class lists are a separate panel');await importFile(p,fixture);check(await p.locator('.contact-card').count()===3,'Import all contacts');await noOverflow(p,'Class list '+width);await contrast(p);
  if(width===393)await p.screenshot({path:new URL('school-class-lists.png',import.meta.url).pathname});
  check(await p.locator('[data-contact-id="demo-1"] .contact-phone').getAttribute('href')==='tel:+12025550101','Tap-to-call uses the imported number');
  check((await p.locator('[data-contact-id="demo-1"] .contact-address').getAttribute('href')).includes('Lakewood%2C%20NJ'),'Maps includes class location');
  check(!(await p.locator('[data-contact-id="demo-3"] .contact-address').getAttribute('href')).includes('Lakewood'),'Explicit address city preserved');
  await p.locator('#reviewOnly').check();check(await p.locator('.contact-card').count()===1,'Review filter shows unclear entries');check(await p.locator('.contact-phone').count()===0,'No guessed phone number for unclear photo');await p.locator('#reviewOnly').uncheck();
  await p.locator('#contactSearch').fill('no');await p.locator('#contactSearch').press('Home');await p.locator('#contactSearch').press('ArrowRight');await p.locator('#contactSearch').press('o');check(await p.locator('#contactSearch').inputValue()==='noo','Search rendering preserves typing cursor');
  await p.locator('#contactSearch').fill('NOOR');check(await p.locator('.contact-card').count()===1,'Case-insensitive name search');await p.locator('#contactSearch').fill('2025550101');check(await p.locator('.contact-card').count()===1,'Phone search ignores formatting');await p.locator('#contactSearch').fill('');
  await p.locator('#classFilter').selectOption('demo-b');check(await p.locator('.contact-card').count()===1,'Class filter keeps rosters separate');await p.locator('#classFilter').selectOption('');
  await editContact(p,'demo-1');await noOverflow(p,'Contact editor '+width);
  check(await p.locator('#contactEditor').isVisible(),'Contact editor opens');await p.locator('#contactPhone').fill('123');await p.locator('#contactForm button[type=submit]').click();check(await p.locator('#contactEditor').isVisible()&&(await p.locator('#contactFormStatus').textContent()).includes('10-digit'),'Invalid phone is explained before saving');
  await p.locator('#contactPhone').fill('(202) 555-0102');await p.locator('#contactFirst').fill('Updated');await p.locator('#contactForm button[type=submit]').click();check((await stored(p)).classes[0].contacts.some(c=>c.firstName==='Updated'&&c.phone==='(202) 555-0102'),'Edit persists exact details');
  await p.reload();await p.locator('#classListsTab').click();check(await p.locator('.contact-card').count()===3,'Contacts survive reload');
  const dl=p.waitForEvent('download');await manage(p);await p.locator('#exportClasses').click();const download=await dl,backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'));check(backup.app===fixture.app&&backup.classes.flatMap(g=>g.contacts).length===3,'Downloaded backup includes all classes and contacts');await doneManaging(p);
  await editContact(p,'demo-1');p.once('dialog',d=>d.dismiss());await p.locator('#deleteContact').click();check(await p.locator('#contactEditor').isVisible()&&(await stored(p)).classes[0].contacts.length===2,'Cancel deletion retains contact');p.once('dialog',d=>d.accept());await p.locator('#deleteContact').click();check(await p.locator('.contact-card').count()===2&&(await stored(p)).classes[0].contacts.length===1,'Confirm deletes only chosen contact');
  await importFile(p,backup);check(await p.locator('.contact-card').count()===2,'Backup replacement waits for consent');
  await context.close();
 }
 // Real Android-style touch events, not synthetic pointer events.
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),p=await context.newPage();watch(p);await p.goto(BASE+'/school/?qa=touch');await chooseDecember(p);const cdp=await context.newCDPSession(p);
 await touch(cdp,p,-170);check((await p.locator('#monthName').textContent()).includes('January 2027'),'Real left swipe goes to next month');check(await p.locator('#sheet').isHidden(),'Swipe does not accidentally open a day');
 await touch(cdp,p,170);check((await p.locator('#monthName').textContent()).includes('December 2026'),'Real right swipe goes to previous month');
 await touch(cdp,p,-20);check((await p.locator('#monthName').textContent()).includes('December'),'Short nudge does not change month');
 await touch(cdp,p,-100,0,true);check((await p.locator('#monthName').textContent()).includes('December'),'Slow drag does not change month');
 await touch(cdp,p,5,-210);check((await p.locator('#monthName').textContent()).includes('December'),'Vertical scrolling does not change month');check(await p.evaluate(()=>scrollY>0),'Native vertical touch scroll still moves the page');
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.locator('#allBtn').click();check(await p.locator('#prev').isDisabled()&&await p.locator('#swipeHint').isHidden(),'Whole year disables month paging and hides swipe hint');const before=await p.locator('#monthName').textContent();await touch(cdp,p,-150);check(await p.locator('#monthName').textContent()===before,'Whole year ignores sideways month gesture');await chooseDecember(p);
 await p.locator('#jump').selectOption('0');await touch(cdp,p,170);check(await p.locator('#prev').isDisabled(),'Swiping past first month does not wrap');const last=await p.locator('#jump option').last().getAttribute('value');await p.locator('#jump').selectOption(last);await touch(cdp,p,-170);check(await p.locator('#next').isDisabled(),'Swiping past last month does not wrap');await chooseDecember(p);
 await p.locator('#monthName').click();await p.keyboard.press('ArrowRight');check((await p.locator('#monthName').textContent()).includes('January'),'Keyboard next month remains available');await p.keyboard.press('ArrowLeft');check((await p.locator('#monthName').textContent()).includes('December'),'Keyboard previous month remains available');
 await p.locator('[data-who="kg"]').click();check((await p.locator('#notes').textContent()).includes('9:15'),'Miriam notes remain separate');check((await p.locator('#jump option').first().textContent()).includes('Sep'),'Shorter kindergarten year retained');await p.reload();check(await p.locator('[data-who="kg"]').evaluate(n=>n.classList.contains('on')),'School choice survives reload');await p.locator('[data-who="both"]').click();
 await p.locator('#classListsTab').click();await importFile(p,fixture);const current=await p.locator('#monthName').textContent();await p.locator('#contactSearch').focus();await p.keyboard.press('ArrowRight');check(await p.locator('#monthName').textContent()===current,'Editing contacts does not navigate calendar');await p.locator('#contactSearch').fill('');
 await p.locator('#classListsTab').focus();await p.keyboard.press('ArrowLeft');check(await p.locator('#calendarApp').isVisible(),'Tabs support keyboard navigation');await p.keyboard.press('ArrowRight');check(await p.locator('#classLists').isVisible(),'Keyboard tabs leave calendar month unchanged');
 await importFile(p,fixture);check(await p.locator('.contact-card').count()===3,'Identical reimport needs no confirmation and creates no duplicates');
 await p.locator('#classStatus').evaluate(n=>n.textContent='');await importFile(p,{version:99,classes:[]});check(await p.locator('#classStatus').evaluate(n=>n.classList.contains('error'))&&await p.locator('.contact-card').count()===3,'Invalid backup is rejected without erasing data');
 await manage(p);p.once('dialog',d=>d.accept('New class'));await p.locator('#addClass').click();await p.locator('#addContact').click();await p.locator('#contactFirst').fill('New');await p.locator('#contactLast').fill('Student');await p.locator('#contactForm button[type=submit]').click();check((await stored(p)).classes.length===3&&(await stored(p)).classes[2].contacts.length===1,'New classes and contacts can be added');
 await p.locator('#classFilter').selectOption('demo-a');await editContact(p,'demo-2');await p.locator('#contactClass').selectOption('demo-b');await p.locator('#contactPhone').fill('2025550103');await p.locator('#contactReview').uncheck();await p.locator('#contactForm button[type=submit]').click();check((await stored(p)).classes[0].contacts.length===1&&(await stored(p)).classes[1].contacts.length===2,'Move contact between classes without duplicates');
 if(process.env.CJ_SCHOOL_CONTACTS){const privateData=JSON.parse(fs.readFileSync(process.env.CJ_SCHOOL_CONTACTS,'utf8'));await context.clearCookies();await p.evaluate(()=>localStorage.removeItem('cjSchoolClassListsV1'));await p.reload();await p.locator('#classListsTab').click();await importFile(p,privateData);check(await p.locator('.contact-card').count()===54,'Private import includes both complete 27-person lists');await p.locator('#reviewOnly').check();check(await p.locator('.contact-card').count()===6&&await p.locator('.contact-phone').count()===0,'Six faint phone numbers flagged without guessed call links');}
 await context.close();
 const shellContext=await browser.newContext({viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),shell=await shellContext.newPage();watch(shell);await shell.goto(BASE+'/');const frame=shell.frameLocator('#shellFrame');await frame.locator('.category[href="#family"]').click();check(await frame.locator('a.tool[href="/school/"]').isHidden(),'School remains hidden on the public tool list');await frame.locator('#secretLogo').click({clickCount:3});await frame.locator('a.tool[href="/school/"]').click();await frame.locator('#calendarTab').waitFor();const schoolFrame=shell.frames().find(f=>f.url().includes('/school/'));await schoolFrame.waitForLoadState('load');await schoolFrame.evaluate(()=>document.fonts.ready);check(await frame.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor==='rgb(245, 247, 251)'),'Light calendar works inside portal iframe');check(await frame.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Portal calendar fits phone');await chooseDecember(schoolFrame);const shellCDP=await shellContext.newCDPSession(shell);await touch(shellCDP,schoolFrame,-170);check((await frame.locator('#monthName').textContent()).includes('January 2027'),'Real touch month navigation works inside portal iframe');await shellContext.close();
 check(!errors.length,'No browser errors: '+errors.join('; '));console.log('School calendar: '+checks+' checks passed.');
}finally{await browser.close();}
