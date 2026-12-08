import assert from 'node:assert/strict';
import fs from 'node:fs';
import {launch,BASE} from './pw.mjs';

const KEY='cjQwikPenProfilesV1';
const browser=await launch({headless:true}),errors=[];let checks=0;
const check=(ok,label)=>{checks++;assert(ok,label);};
const fixture=()=>({app:'cjQwikPen',version:1,active:'person1',profiles:[
 {id:'person1',name:'Parent A',strength:10,wantedDose:7.5},
 {id:'person2',name:'Parent B',strength:7.5,wantedDose:4.5}
]});
function watch(p){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text()+' '+m.location().url);});}
async function stored(p){return JSON.parse(await p.evaluate(key=>localStorage.getItem(key),KEY));}
async function fits(p,label){check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' has no horizontal overflow');}
async function upload(p,data){await p.locator('#backupFile').setInputFiles({name:'qwikpen.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});await p.waitForFunction(()=>!document.getElementById('backupFile').value);}
async function values(p,pen,dose,clicks,label){
 check(await p.locator('#penValue').textContent()===pen,label+' strength');
 check(await p.locator('#doseValue').textContent()===dose,label+' dose');
 check(await p.locator('#clickCount').textContent()===String(clicks),label+' clicks');
}
try{
 for(const[width,height]of[[375,667],[393,852],[412,839],[1280,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  await context.addInitScript(()=>{if(localStorage.getItem('qwikPenStrength')===null){localStorage.setItem('qwikPenStrength','10');localStorage.setItem('qwikWantedDose','7.5');}});
  const p=await context.newPage();watch(p);await p.goto(BASE+'/qwikpen/');await p.evaluate(()=>document.fonts.ready);await fits(p,'Calculator '+width);
  await values(p,'10 mg','7.5 mg',45,'Legacy Person 1');
  check(await p.locator('#tab-person1').getAttribute('aria-selected')==='true','Migrated person selected');
  check((await stored(p)).profiles[1].strength===5&&(await stored(p)).profiles[1].wantedDose===5,'Person 2 gets independent defaults');
  await p.locator('#tab-person2').click();await values(p,'5 mg','5.0 mg',60,'Default Person 2');
  await p.locator('#penPlus').click();await p.locator('#doseMinus').click();await values(p,'7.5 mg','4.5 mg',36,'Updated Person 2');
  await p.locator('#tab-person1').click();await values(p,'10 mg','7.5 mg',45,'Person 1 preserved');await p.locator('#dosePlus').click();await values(p,'10 mg','8.0 mg',48,'Person 1 updates separately');
  check((await stored(p)).profiles[1].wantedDose===4.5,'Editing Person 1 keeps Person 2 unchanged');
  await p.locator('#editNames').click();await fits(p,'Name editor '+width);
  const box=await p.locator('#nameDialog').boundingBox();check(box.x>=0&&box.x+box.width<=width&&box.y>=0&&box.y+box.height<=height,'Name editor fits '+width);
  await p.locator('#namePerson1').fill('Parent A');await p.locator('#namePerson2').fill('Parent B');await p.locator('#nameForm button[type=submit]').click();
  check(await p.locator('#tab-person1').textContent()==='Parent A'&&await p.locator('#tab-person2').textContent()==='Parent B','Both names displayed');
  check(await p.locator('#resultName').textContent()==='Parent A','Active name appears with result');await p.locator('#tab-person2').click();check(await p.locator('#resultName').textContent()==='Parent B','Switching changes result name');
  const beforeCancel=await stored(p);await p.locator('#editNames').click();await p.locator('#namePerson1').fill('Cancelled');await p.locator('#cancelNames').click();check(JSON.stringify(await stored(p))===JSON.stringify(beforeCancel),'Cancel keeps saved names and values');
  await p.locator('#editNames').click();await p.locator('#namePerson1').fill('   ');await p.locator('#nameForm button[type=submit]').click();check(await p.locator('#nameDialog').isVisible()&&(await p.locator('#nameError').textContent()).includes('Enter a name'),'Blank name rejected');await p.keyboard.press('Escape');
  await p.reload();await values(p,'7.5 mg','4.5 mg',36,'Person 2 persists after reload');check(await p.locator('#tab-person2').getAttribute('aria-selected')==='true','Selected person persists');
  check(await p.evaluate(()=>localStorage.getItem('qwikPenStrength')==='10'&&localStorage.getItem('qwikWantedDose')==='7.5'),'Original single-person storage left intact');
  await p.locator('#tab-person2').focus();await p.keyboard.press('ArrowLeft');check(await p.locator('#tab-person1').getAttribute('aria-selected')==='true','Keyboard previous person');await p.keyboard.press('End');check(await p.locator('#tab-person2').getAttribute('aria-selected')==='true','Keyboard last person');
  const calc=await p.locator('#calculator').boundingBox();check(calc.y+calc.height<=height,'Main calculation remains on first screen '+width);
  if(width===393)await p.screenshot({path:new URL('qwikpen-profiles.png',import.meta.url).pathname});
  await p.locator('.backup-tools summary').click();const dl=p.waitForEvent('download');await p.locator('#downloadBackup').click();const file=await dl,backup=JSON.parse(fs.readFileSync(await file.path(),'utf8'));check(backup.app==='cjQwikPen'&&backup.profiles.length===2,'Backup includes both people');check(backup.profiles[0].wantedDose===8&&backup.profiles[1].wantedDose===4.5,'Backup contains independent values');
  await p.locator('#dosePlus').click();const beforeRestore=JSON.stringify(await stored(p));p.once('dialog',d=>d.dismiss());await upload(p,backup);check(JSON.stringify(await stored(p))===beforeRestore,'Cancelled restore changes neither person');p.once('dialog',d=>d.accept());await upload(p,backup);check(JSON.stringify(await stored(p))===JSON.stringify({version:backup.version,active:backup.active,profiles:backup.profiles}),'Confirmed restore restores exact names, values and active person');
  const safe=JSON.stringify(await stored(p));for(const mutate of[d=>d.version=99,d=>d.profiles[0].strength=3,d=>d.profiles[0].wantedDose=4.7,d=>d.profiles[1].id='person1']){const bad=structuredClone(backup);mutate(bad);await upload(p,bad);check(JSON.stringify(await stored(p))===safe,'Invalid backup leaves both calculations intact');}
  await upload(p,'{');check(JSON.stringify(await stored(p))===safe,'Malformed backup leaves data intact');
  await p.locator('#editNames').click();await p.locator('#namePerson1').fill('א'.repeat(40));await p.locator('#namePerson2').fill('<img src=x onerror=alert(1)>');await p.locator('#nameForm button[type=submit]').click();await p.locator('#tab-person1').click();await fits(p,'Long Hebrew name '+width);check(await p.locator('#resultName').textContent()==='א'.repeat(40),'Full long name stays available in result');await p.locator('#tab-person2').click();check(await p.locator('#tab-person2 img').count()===0,'Names rendered as text, never markup');await fits(p,'Markup-like name '+width);
  await context.close();
 }
 // Independently checked arithmetic cases, including rounding and multi-pen split text.
 const context=await browser.newContext({viewport:{width:393,height:852},reducedMotion:'reduce'}),p=await context.newPage();watch(p);await p.goto(BASE+'/qwikpen/');await p.locator('.backup-tools summary').click();
 for(const[strength,dose,clicks,exact,estimated,split]of[
  [15,7,28,'28.00','7.00','28 clicks from one pen'],
  [12.5,4.5,22,'21.60','4.58','22 clicks from one pen'],
  [2.5,15,360,'360.00','15.00','6 full pens × 60 clicks'],
  [5,7.5,90,'90.00','7.50','1 full pen (60) + 30 clicks from another pen'],
  [2.5,5,120,'120.00','5.00','2 full pens × 60 clicks'],
  [7.5,2.5,20,'20.00','2.50','20 clicks from one pen']
 ]){
  const f=fixture();f.profiles[0].strength=strength;f.profiles[0].wantedDose=dose;p.once('dialog',d=>d.accept());await upload(p,f);
  check(await p.locator('#clickCount').textContent()===String(clicks),'Independent nearest-click result '+strength+'/'+dose);
  check(await p.locator('#details').textContent()===`Exact: ${exact} clicks · Estimated dose: ${estimated} mg`,'Independent exact and estimated result '+strength+'/'+dose);
  check(await p.locator('#split').textContent()===split,'Independent split result '+strength+'/'+dose);
 }
 let f=fixture();f.profiles[0].strength=2.5;f.profiles[0].wantedDose=2.5;p.once('dialog',d=>d.accept());await upload(p,f);check(await p.locator('#penMinus').isDisabled()&&await p.locator('#doseMinus').isDisabled(),'Lower strength/dose boundaries retained');f.profiles[0].strength=15;f.profiles[0].wantedDose=15;p.once('dialog',d=>d.accept());await upload(p,f);check(await p.locator('#penPlus').isDisabled()&&await p.locator('#dosePlus').isDisabled(),'Upper strength/dose boundaries retained');
 // Another tab must not switch the person being viewed or overwrite an active name edit.
 p.once('dialog',d=>d.accept());await upload(p,fixture());const other=await context.newPage();watch(other);await other.goto(BASE+'/qwikpen/');await other.locator('#tab-person2').click();await p.waitForTimeout(100);check(await p.locator('#tab-person1').getAttribute('aria-selected')==='true','Another tab preserves current person');await p.locator('#editNames').click();await p.locator('#namePerson1').fill('Draft');await p.locator('#namePerson1').press('Home');await p.locator('#namePerson1').press('ArrowRight');await other.locator('#dosePlus').click();await p.waitForTimeout(100);check(await p.locator('#namePerson1').inputValue()==='Draft'&&await p.locator('#namePerson1').evaluate(n=>n.selectionStart)===1,'Cross-tab rendering preserves focused input and cursor');await p.locator('#cancelNames').click();await p.locator('#dosePlus').click();check((await stored(p)).profiles[1].wantedDose===5&&(await stored(p)).profiles[0].wantedDose===8,'Writes preserve latest choices for both people');await context.close();
 // Corrupt saved profiles remain untouched until explicit recovery.
 const brokenContext=await browser.newContext();await brokenContext.addInitScript(()=>{if(localStorage.getItem('cjQwikPenProfilesV1')===null)localStorage.setItem('cjQwikPenProfilesV1','{broken');});const broken=await brokenContext.newPage();watch(broken);await broken.goto(BASE+'/qwikpen/');check(await broken.locator('#calculator').isHidden()&&await broken.locator('#editNames').isDisabled(),'Unreadable saved tracks do not display a default result as saved data');check(await broken.evaluate(()=>localStorage.getItem('cjQwikPenProfilesV1'))==='{broken','Corrupt data kept intact');broken.once('dialog',d=>d.dismiss());await broken.locator('#startFresh').click();check(await broken.locator('#calculator').isHidden(),'Fresh start requires confirmation');broken.once('dialog',d=>d.accept());await broken.locator('#startFresh').click();check(await broken.locator('#calculator').isVisible()&&await broken.evaluate(()=>localStorage.getItem('cjQwikPenProfilesV1Recovery'))==='{broken','Confirmed fresh start preserves recovery copy');await brokenContext.close();
 const noStoreContext=await browser.newContext();await noStoreContext.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}}));const noStore=await noStoreContext.newPage();watch(noStore);await noStore.goto(BASE+'/qwikpen/');check((await noStore.locator('#saveStatus').textContent()).includes('blocking saved data'),'Blocked storage explained');await noStore.locator('#dosePlus').click();await values(noStore,'5 mg','5.5 mg',66,'Calculation remains available without storage');check((await noStore.locator('#savedHint').textContent()).includes('only while'),'No false saved message when storage blocked');await noStoreContext.close();
 // The hidden portal card still opens the app, and every control remains reachable.
 const shellContext=await browser.newContext({viewport:{width:375,height:667},reducedMotion:'reduce'}),shell=await shellContext.newPage();watch(shell);await shell.goto(BASE+'/');const frame=shell.frameLocator('#shellFrame');await frame.locator('.category[href="#family"]').click();check(await frame.locator('a.tool[href="/qwikpen/"]').isHidden(),'QwikPen remains hidden by default');await frame.locator('#secretLogo').click({clickCount:3});await frame.locator('a.tool[href="/qwikpen/"]').click();await frame.locator('#tab-person2').waitFor();const appFrame=shell.frames().find(f=>f.url().includes('/qwikpen/'));await appFrame.waitForLoadState('load');await appFrame.evaluate(()=>document.fonts.ready);check(await frame.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Two tracks fit phone portal iframe');await frame.locator('#tab-person2').click();await frame.locator('#dosePlus').click();check(await frame.locator('#clickCount').textContent()==='66','Independent track works inside portal');await frame.locator('#editNames').click();check(await frame.locator('#nameDialog').isVisible(),'Name editor opens inside portal');await shellContext.close();
 check(!errors.length,'No browser errors: '+errors.join('; '));console.log('QwikPen: '+checks+' checks passed.');
}finally{await browser.close();}
