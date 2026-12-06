import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import fs from 'node:fs';
import {launch,BASE} from './pw.mjs';

// Only fictional contacts belong in this repository or its screenshots.
const fixture={app:'cjSchoolClassLists',version:1,classes:[{
 id:'call-demo',name:'Demo class',school:'Demo school',contacts:[
  {id:'known',firstName:'Demo',lastName:'Student',address:'',phone:'(202) 555-0101',notes:'',needsReview:false},
  {id:'unclear',firstName:'Review',lastName:'Student',address:'',phone:'',notes:'Unclear photo.',needsReview:true}
 ]
}]};
const encode=data=>gzipSync(Buffer.from(JSON.stringify(data))).toString('base64url');
const browser=await launch({headless:true}),errors=[];let checks=0;
function check(value,label){checks++;assert(value,label);}
function watch(p){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});}
async function editContact(p,id){const card=p.locator('[data-contact-id="'+id+'"]');if(await card.locator('.contact-name').getAttribute('aria-expanded')!=='true')await card.locator('.contact-name').click();await card.locator('.contact-edit').click();}
async function manage(p){if(!await p.locator('#classManager').evaluate(n=>n.open))await p.locator('#manageClasses').click();}
async function doneManaging(p){if(await p.locator('#classManager').evaluate(n=>n.open))await p.locator('#closeClassManager').click();}
async function ready(p){await p.waitForFunction(()=>document.getElementById('classStatus').textContent!=='Opening your class lists...');}
async function tapWithoutCalling(p){
 await p.evaluate(()=>document.addEventListener('click',e=>{const a=e.target.closest('.contact-call');if(a){e.preventDefault();window.testCallHref=a.getAttribute('href');}},{capture:true,once:true}));
 await p.locator('.contact-call').first().tap();
 return p.evaluate(()=>window.testCallHref);
}
try{
 for(const[width,height]of[[375,667],[393,852],[412,839],[1280,900]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width<600,reducedMotion:'reduce'}),p=await context.newPage(),requests=[];watch(p);p.on('request',r=>requests.push(r.url()));
  const payload=encode(fixture);await p.goto(BASE+'/school/?qa=call#class-list-import='+payload);await ready(p);await p.evaluate(()=>document.fonts.ready);
  check(await p.locator('#classLists').isVisible()&&await p.locator('.contact-card').count()===2,'Link opens and loads class list without a file picker '+width);
  check(new URL(p.url()).hash==='#class-lists','Private payload removed from address bar '+width);
  check(!requests.some(url=>url.includes(payload)||url.includes('class-list-import')),'Contact fragment never appears in HTTP requests '+width);
  check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow '+width);
  check(await p.locator('#classManager').isHidden()&&await p.locator('#importClasses').isHidden(),'Setup controls stay behind Manage '+width);
  const initialStorage=await p.evaluate(()=>localStorage.getItem('cjSchoolClassListsV1'));
  const firstName=p.locator('.contact-name').first(),firstDetails=p.locator('.contact-details').first();
  check(await firstDetails.isHidden(),'Contact details start collapsed '+width);
  await firstName.click();check(await firstDetails.isVisible()&&await p.locator('.contact-edit').first().isVisible(),'Tapping name reveals details and edit '+width);await firstName.click();
  check(await firstDetails.isHidden()&&await firstName.getAttribute('aria-expanded')==='false','Name closes details again '+width);
  check(await p.evaluate(()=>localStorage.getItem('cjSchoolClassListsV1'))===initialStorage,'Opening details does not rewrite contact data '+width);
  await manage(p);check(await p.locator('#exportClasses').isVisible()&&await p.locator('#addContact').isVisible(),'Manage keeps backup and add actions available '+width);await p.keyboard.press('Escape');check(await p.locator('#classManager').isHidden(),'Manage closes with Escape '+width);
  const button=p.locator('.contact-call');check(await button.count()===1,'Unclear phone has no call button '+width);
  check((await button.textContent()).startsWith('Call')&&await button.getAttribute('href')==='tel:+12025550101','Clear Call label with correct US phone link '+width);
  check((await button.getAttribute('aria-label')).includes('Demo Student'),'Call button names the person '+width);
  const box=await button.boundingBox();check(box.height>=44&&box.width>=44,'Call target is at least 44px '+width);check(box.y>=0&&box.y+box.height<=height,'First Call button is visible without scrolling '+width);
  check(await tapWithoutCalling(p)==='tel:+12025550101','Real touch selects the correct dialer URL '+width);check(await firstDetails.isHidden(),'Call does not expand contact details '+width);
  await p.reload();await ready(p);check(await p.locator('#classLists').isVisible()&&await p.locator('.contact-card').count()===2,'List stays available on refresh '+width);
  await p.goto(BASE+'/school/?qa=repeat#class-list-import='+payload);await ready(p);check(await p.locator('.contact-card').count()===2,'Reopening identical link keeps one copy '+width);
  await editContact(p,'known');await p.locator('#contactPhone').fill('(202) 555-0102');await p.locator('#contactForm button[type=submit]').click();
  p.once('dialog',d=>d.dismiss());await p.goto(BASE+'/school/?qa=cancel#class-list-import='+payload);await ready(p);check(await p.locator('.contact-call').getAttribute('href')==='tel:+12025550102','Opening old link cannot silently overwrite an edited phone '+width);
  p.once('dialog',d=>d.accept());await p.goto(BASE+'/school/?qa=replace#class-list-import='+payload);await ready(p);check(await p.locator('.contact-call').getAttribute('href')==='tel:+12025550101','Explicit replacement restores supplied phone '+width);
  if(width===393)await p.screenshot({path:new URL('school-call.png',import.meta.url).pathname});
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),p=await context.newPage();watch(p);await p.goto(BASE+'/school/#class-list-import='+encode(fixture));await ready(p);
 const before=await p.evaluate(()=>localStorage.getItem('cjSchoolClassListsV1'));
 for(const payload of['bad!', 'AA', encode({version:99,classes:[]}),gzipSync(Buffer.from('{')).toString('base64url'),gzipSync(Buffer.alloc(1000001,32)).toString('base64url')]){
  await p.goto(BASE+'/school/?qa=invalid#class-list-import='+payload);await ready(p);
  check(await p.locator('#classStatus').evaluate(n=>n.classList.contains('error')),'Invalid or oversized link explained');
  check(await p.evaluate(()=>localStorage.getItem('cjSchoolClassListsV1'))===before,'Invalid link preserves all saved contacts');
  check(new URL(p.url()).hash==='#class-lists','Invalid private fragment also removed');
 }
 // Link import merges with unrelated saved classes rather than clearing them.
 const other=structuredClone(fixture);other.classes[0].id='another-class';other.classes[0].name='Another class';await p.goto(BASE+'/school/#class-list-import='+encode(other));await ready(p);check(await p.locator('.contact-card').count()===4,'Other saved class lists are retained');
 const normal=structuredClone(fixture);normal.classes[0].contacts[0].phone='12025550199';p.once('dialog',d=>d.accept());await p.goto(BASE+'/school/#class-list-import='+encode(normal));await ready(p);check(await p.locator('.class-group').filter({has:p.getByRole('heading',{name:'Demo class',exact:true})}).locator('.contact-call').getAttribute('href')==='tel:+12025550199','Existing US country code is not duplicated');
 await context.close();
 if(process.env.CJ_SCHOOL_CONTACTS){
  const privateData=JSON.parse(fs.readFileSync(process.env.CJ_SCHOOL_CONTACTS,'utf8')),privateContext=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),privatePage=await privateContext.newPage();watch(privatePage);
  await privatePage.goto(BASE+'/school/?qa=private#class-list-import='+encode(privateData));await ready(privatePage);
  check(await privatePage.locator('.contact-card').count()===54,'One direct link loads all 54 privately supplied contacts');check(await privatePage.locator('.contact-card').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().bottom<=innerHeight).length>=4),'Several actual contacts fit on the first phone screen');
  check(await privatePage.locator('.contact-call').count()===48,'All 48 readable phone numbers are tappable');
  const expected=privateData.classes.flatMap(g=>g.contacts.filter(c=>c.phone).map(c=>'tel:+1'+c.phone.replace(/\D/g,''))).sort(),actual=(await privatePage.locator('.contact-call').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')))).sort();
  check(JSON.stringify(actual)===JSON.stringify(expected),'Every call target matches its transcribed photo number');
  check((await tapWithoutCalling(privatePage)).startsWith('tel:+1'),'Private class list supports actual touch without placing a test call');
  await privatePage.locator('#reviewOnly').check();check(await privatePage.locator('.contact-card').count()===6&&await privatePage.locator('.contact-call').count()===0,'Six unclear photo numbers remain marked for review');
  await privateContext.close();
 }
 check(!errors.length,'No browser errors: '+errors.join('; '));console.log('School class-list calls: '+checks+' checks passed.');
}finally{await browser.close();}
