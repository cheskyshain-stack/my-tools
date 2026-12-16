// Keep the owner's loaded company/user list steady during slow background work.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchCateringDeviceOnly} from './pw.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),errors=[],writes=[];let checks=0;
const check=(value,message)=>{assert.ok(value,message);checks++;};
const server=createServer((req,res)=>{try{const path=new URL(req.url,'http://local').pathname,file=resolve(root,'.'+(path.endsWith('/')?path+'index.html':path));if(!file.startsWith(root+'/'))throw Error();res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[extname(file)]||'application/octet-stream');res.end(readFileSync(file===resolve(root,'catering/index.html')&&process.env.CJ_CATERING_TEST_HTML?process.env.CJ_CATERING_TEST_HTML:file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await launchCateringDeviceOnly({headless:true,args:['--no-sandbox']});
const company={id:'00000000-0000-4000-8000-000000000002',name:'Fixture caterer',status:'active',role:'admin'},owner={userId:'00000000-0000-4000-8000-000000000001',email:'owner@example.test',isAdmin:true,companies:[company]};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function settle(page){await page.evaluate(()=>new Promise(resolve=>{let n=0;const tick=()=>++n<5?requestAnimationFrame(tick):resolve();requestAnimationFrame(tick);}));}
async function setup(page){
 const api={revision:3,data:null,delay:220,fail:false,adminCalls:0,members:[{company_id:company.id,email:owner.email,role:'admin',status:'active',login_ready:true},{company_id:company.id,email:'staff@example.test',role:'staff',status:'active',alternate_emails:1}]};
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),path=url.pathname,delay=api.delay;let status=200,result;
  if(path.endsWith('/catering_documents')){result=[{revision:api.revision,...(url.searchParams.get('select')==='revision'?{}:{data:api.data})}];if(api.documentError){status=401;result={message:'Sign in again to sync this device.'};await pause(delay);}}
  else if(path.endsWith('/catering_access_requests'))result=[];
  else if(path.endsWith('/catering_members')){result=structuredClone(api.members);api.adminCalls++;if(api.fail){status=503;result={message:'Fixture refresh unavailable'};}}
  else if(path.endsWith('/reset-requests'))result=[];
  else if(path.endsWith('/overview'))result={companies:[{...company,revision:api.revision}],issues:[],activity:Array.from({length:18},(_,i)=>({action:'records.saved',company_name:company.name,actor_email:owner.email,created_at:'2026-08-01T12:00:00Z',detail:{revision:i+1}})),offset:Number(url.searchParams.get('offset')||0),more:false};
  else if(path.endsWith('/catering_session')){result=owner;await pause(delay);}
  else if(path.endsWith('/auth/v1/user'))result={id:owner.userId,email:owner.email};
  else if(path.endsWith('/summary'))result={unread:0};
  else {writes.push(path);status=500;result={message:'Unexpected fixture request'};}
  if(path.includes('/admin/')||path.endsWith('/catering_members'))await pause(delay);
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});
 });
 await page.goto(base+'/catering/');
 api.data=await page.evaluate(({base,owner,company})=>{
  Object.defineProperty(window,'CATERING_CLOUD',{configurable:true,value:{provider:'cloudflare',url:base+'/api'}});
  cloud.profile=owner;cloud.auth={access_token:'in-house-session',user:{id:owner.userId,email:owner.email}};cloud.csrfToken='fixture';cloud.company=company;cloud.loading=false;cloud.summaryAt=Date.now();
  state=validState(fresh());state.settings.companyName=company.name;cloud.base=cloudData(state);cloud.revision=3;KEY='cjCateringCompanyV2:'+owner.userId+':'+company.id;BACKUP_KEY=KEY+':backup';lastRaw=JSON.stringify(state);localStorage.setItem(KEY,lastRaw);saveAuth(cloud.auth);saveCloudMeta();view='admin';render();return cloudData(state);
 },{base,owner,company});
 await page.locator('[data-action=cloud-edit-member][data-email="staff@example.test"]').waitFor();await page.evaluate(()=>document.fonts.ready);await settle(page);return api;
}
async function watch(page){await page.evaluate(()=>{
 const button=document.querySelector('[data-action=cloud-admin-open]');button.focus({preventScroll:true});scrollTo({top:button.getBoundingClientRect().top+scrollY-140,behavior:'instant'});
 window.adminWatch={node:document.querySelector('#cloud-admin-content'),button,y:scrollY,top:button.getBoundingClientRect().top,frames:0,empty:0,detached:0,shift:0,running:true};
 const tick=()=>{const w=window.adminWatch;if(!w.running)return;w.frames++;if(!document.querySelector('[data-action=cloud-edit-member]'))w.empty++;if(!w.node.isConnected)w.detached++;w.shift=Math.max(w.shift,Math.abs(scrollY-w.y));requestAnimationFrame(tick);};requestAnimationFrame(tick);
 });await settle(page);}
async function finishWatch(page){return page.evaluate(()=>{const w=window.adminWatch;w.running=false;return {frames:w.frames,empty:w.empty,detached:w.detached,shift:w.shift,scroll:scrollY-w.y,buttonShift:document.querySelector('[data-action=cloud-admin-open]').getBoundingClientRect().top-w.top,focus:document.activeElement?.dataset.action===w.button.dataset.action&&document.activeElement?.dataset.id===w.button.dataset.id};});}
function stable(result,label,allowScroll=false){check(result.frames>5,label+' samples actual animation frames');check(!result.empty&&!result.detached,label+' keeps the loaded list mounted');check((allowScroll||result.shift<=1)&&Math.abs(result.buttonShift)<=1,label+' keeps the viewport and visible button steady');check(result.focus,label+' retains keyboard focus');}
async function failedSessionRetries(page,api,label){
 api.documentError=true;await page.evaluate(()=>syncCompany());await page.evaluate(()=>{navigateTo('shopping');scrollTo(0,80);const panel=document.querySelector('#device-sync'),nav=document.querySelector('#section-navigation');window.bannerWatch={panel,text:panel.innerText,top:nav.getBoundingClientRect().top,hidden:0,changed:0,shift:0,running:true};const tick=()=>{const w=window.bannerWatch;if(!w.running)return;w.hidden+=w.panel.hidden?1:0;w.changed+=w.panel.innerText!==w.text?1:0;w.shift=Math.max(w.shift,Math.abs(nav.getBoundingClientRect().top-w.top));requestAnimationFrame(tick);};requestAnimationFrame(tick);});
   for(let retry=0;retry<3;retry++)await page.evaluate(()=>syncCompany());await settle(page);const failed=await page.evaluate(()=>{const w=window.bannerWatch;w.running=false;return {hidden:w.hidden,changed:w.changed,shift:w.shift};});console.log(JSON.stringify({case:label+' repeated expired-session retries',...failed}));check(!failed.hidden&&!failed.changed&&failed.shift<=1,'expired-session retries keep the error banner and page still');
   api.documentError=false;await page.evaluate(()=>syncCompany());check(await page.locator('#device-sync').isHidden()&&await page.evaluate(()=>cloud.error===''),'successful recovery clears the banner');
}
try{
 for(const [width,height]of [[375,667],[393,852],[412,839],[1280,900]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<701,hasTouch:width<701,serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const api=await setup(page),label=width+'px';
  await watch(page);const calls=api.adminCalls;await page.evaluate(()=>syncCompany());await pause(400);await settle(page);const unchanged=await finishWatch(page);console.log(JSON.stringify({case:label+' unchanged background poll',...unchanged}));
  stable(unchanged,label+' unchanged background poll');check(api.adminCalls===calls,label+' no-op sync does not refetch administration');
  // Real business changes still arrive, while the administration list stays mounted.
  api.data.customers.push({id:'remote-customer',name:'Remote customer',phone:'',email:'',notes:''});api.revision++;
  await watch(page);await page.evaluate(()=>syncCompany());await pause(400);stable(await finishWatch(page),label+' changed business document');check(await page.evaluate(()=>state.customers.some(c=>c.id==='remote-customer')),label+' remote records still merge');
  // Explicit refresh must not remove the existing users while the request is pending.
  await watch(page);await page.evaluate(()=>document.querySelector('[data-action=cloud-admin-refresh]').click());await pause(650);stable(await finishWatch(page),label+' manual refresh');
  // Keep useful loaded content if a refresh fails, then recover on the next attempt.
  api.fail=true;await watch(page);await page.evaluate(()=>renderAdministration());await pause(400);stable(await finishWatch(page),label+' failed refresh',true);check(await page.locator('#cloud-admin-notice').innerText()==='Fixture refresh unavailable',label+' failed refresh explains the problem');api.fail=false;
  await page.evaluate(()=>loadAdminPanel());check(await page.locator('#cloud-admin-notice').innerText()==='',label+' successful retry clears refresh error');
  check(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),label+' no horizontal overflow');
  if(width===393){
   // Exercise the real five-second timer, rather than only calling its function.
   await page.evaluate(()=>initializeCloud());await page.locator('[data-action=cloud-edit-member][data-email="staff@example.test"]').waitFor();await settle(page);await watch(page);const responses=[];const receive=r=>{if(r.url().includes('/catering_documents?'))responses.push(r.url());};page.on('response',receive);await pause(5500);stable(await finishWatch(page),'393px five-second idle poll');check(responses.length>0,'five-second idle poll actually checks the server');page.off('response',receive);await page.evaluate(()=>{clearInterval(cloud.poll);cloud.poll=null;});await page.screenshot({path:'/tmp/simcha-admin-stable.png',animations:'disabled'});
   await failedSessionRetries(page,api,'393px');await page.evaluate(()=>navigateTo('admin'));await page.locator('[data-action=cloud-edit-member][data-email="staff@example.test"]').waitFor();
   // A slow earlier refresh cannot overwrite a newer request's user list.
   api.delay=600;api.members[1].email='old@example.test';await page.evaluate(()=>{window.earlierAdmin=loadAdminPanel();});await pause(80);api.delay=100;api.members[1].email='new@example.test';await page.evaluate(()=>loadAdminPanel());await page.evaluate(()=>window.earlierAdmin);check(await page.locator('[data-action=cloud-edit-member][data-email="new@example.test"]').count()===1,'newest administrator response wins');check(await page.locator('[data-action=cloud-edit-member][data-email="old@example.test"]').count()===0,'stale response cannot restore old users');
   api.delay=450;api.members[1].email='stale@example.test';await page.evaluate(()=>{window.earlierAdmin=loadAdminPanel();navigateTo('account');navigateTo('admin');});await pause(70);api.delay=100;api.members[1].email='current@example.test';await page.evaluate(()=>loadAdminPanel());await page.evaluate(()=>window.earlierAdmin);await pause(500);check(await page.locator('[data-action=cloud-edit-member][data-email="current@example.test"]').count()===1,'old panel response cannot overwrite a remounted panel');
   // Navigating while the profile request is pending must not switch screens later.
   api.delay=300;await page.evaluate(()=>{document.querySelector('[data-action=cloud-admin-refresh]').click();navigateTo('customers');});await pause(700);check(await page.locator('#customer-search').count()===1&&await page.evaluate(()=>view==='customers'),'late manual refresh leaves the chosen screen open');check(await page.getByText('Remote customer',{exact:true}).count()===1,'merged business records appear in their screen');
   await page.evaluate(()=>navigateTo('admin'));await page.locator('[data-action=cloud-edit-member][data-email="current@example.test"]').waitFor();
   await page.evaluate(()=>{window.earlierAdmin=loadAdminPanel();cloud.generation++;cloud.profile={...cloud.profile,isAdmin:false};view='account';render();});await page.evaluate(()=>window.earlierAdmin);check(await page.locator('#cloud-admin-content').count()===0,'admin response cannot render after owner access changes');
  }
  if(width===1280)await failedSessionRetries(page,api,'1280px');
  if(width===412){await page.evaluate(()=>{view='account';cloud.error='Earlier connection problem';render();});check(await page.locator('#main .error').count()===1,'account displays a real connection failure');await page.evaluate(()=>syncCompany());check(await page.locator('#main .error').count()===0,'successful background retry clears the old account error');const select=page.locator('#company-selector');await select.focus();await page.evaluate(()=>syncCompany());check(await select.evaluate(el=>el===document.activeElement),'unchanged account poll retains the chosen control');}
  await context.close();
 }
 check(writes.length===0,'background checks make no business writes');check(errors.length===0,'no browser errors: '+errors.join('; '));console.log(checks+' administrator loading, idle sync, scroll, focus and stale-response checks passed.');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
