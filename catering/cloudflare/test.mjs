import {migrationStatements} from './migration-statements.mjs';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {pbkdf2Sync} from 'node:crypto';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {derive,ITERATIONS} from './crypto.js';
import {cloudflareCredential} from './cli-auth.mjs';
import {validateDocument} from './validator.generated.js';

let checks=0;const check=(ok,message)=>{assert.ok(ok,message);checks++;console.log('PASS '+message);};
const dir=mkdtempSync(join(tmpdir(),'simcha-cf-'));
const bundle=await build({entryPoints:[fileURLToPath(new URL('worker.js',import.meta.url))],bundle:true,format:'esm',platform:'browser',write:false});
const origin='https://tools.example.test',base='https://simcha-api.example.test/api';
const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-08-01',durableObjects:{API:{className:'SimchaApi',useSQLite:true}},d1Databases:['DB'],bindings:{APP_ORIGIN:origin,OWNER_EMAIL:'owner@example.test',OWNER_SETUP_KEY:'private-test-setup-key'},d1Persist:join(dir,'d1'),durableObjectsPersist:join(dir,'do')});
const db=await mf.getD1Database('DB');
const schema=readdirSync(new URL('migrations/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort().map(n=>readFileSync(new URL('migrations/'+n,import.meta.url),'utf8')).join('\n');
await db.batch(migrationStatements(schema).map(s=>db.prepare(s)));
class Client{
 constructor(){this.jar=new Map();this.csrf='';}
 async send(path,{method='GET',data,csrf=true,from=origin,headers={}}={}){
  if(method!=='GET'&&csrf&&!this.csrf){const r=await this.send('/auth/v1/csrf');this.csrf=r.data.token;}
  const h={'Content-Type':'application/json','Origin':from,'Cookie':[...this.jar].map(([k,v])=>k+'='+v).join('; '),...headers};
  if(method!=='GET'&&csrf)h['X-CSRFToken']=this.csrf;
  const r=await mf.dispatchFetch(base+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data)});
  for(const value of r.headers.getSetCookie()){const pair=value.split(';')[0],n=pair.indexOf('=');this.jar.set(pair.slice(0,n),pair.slice(n+1));}
  let output;try{output=await r.json();}catch{output=null;}return {status:r.status,data:output,headers:r.headers};
 }
 async rpc(name,data={}){return this.send('/rest/v1/rpc/'+name,{method:'POST',data});}
 async activate(link,password='a sufficiently long test password'){
  const token=new URL(link).hash.slice('#setup_token='.length);let r=await this.send('/auth/v1/exchange',{method:'POST',data:{token}});assert.equal(r.status,200,JSON.stringify(r.data));
  r=await this.send('/auth/v1/user',{method:'PUT',data:{password}});assert.equal(r.status,200,JSON.stringify(r.data));return r;
 }
 async document(company){return this.send('/rest/v1/catering_documents?company_id=eq.'+company+'&select=revision,data,updated_at');}
 async commit(company,revision,data,operation=crypto.randomUUID()){return this.rpc('catering_commit',{p_company:company,p_expected_revision:revision,p_operation:operation,p_data:data,p_client_version:3});}
}
function fixture(){return {version:2,customers:[{id:'c1',name:'Customer',phone:'',email:'',notes:''}],neighborhoods:[],events:[{id:'e1',customerId:'c1',contact:{name:'Customer',phone:''},kind:'bris',date:'2026-12-05',time:'10:00',location:'Hall',neighborhood:'',notes:'',status:'booked',counts:{regular:4,kids:0,head:0,coffee:0,adults:40,children:0},quote:1000,paid:0,items:[{id:'supply1',name:'Cups',unit:'cups',category:'Paper goods',basis:'table',rate:10,packSize:50,price:2,inventoryId:'i1'}],overrides:{},packed:{},feedback:{notes:'',outcome:'',items:{}},createdAt:'',updatedAt:'',sourceLabel:'',fees:{service:0,waiterCount:0,waiterRate:0,waiterHours:1,waiterBasis:'event',waiterNames:''},returnDate:'2026-12-05',financials:{actualSupplyCost:null,waiterCost:null}}],lastExport:null,templates:{bris:[],kiddush:[]},suppliers:[],inventory:[{id:'i1',name:'Cups',sku:'',unit:'cups',packSize:50,price:2,supplierId:null,type:'consumable',reorderLevel:0,location:'',notes:'',active:true,counted:true}],movements:[{id:'m1',inventoryId:'i1',unit:'cups',type:'opening',quantity:100,date:'2026-08-01',notes:'',bookingId:null,orderId:null,lineId:null}],purchaseOrders:[],settings:{companyName:'Simcha King',companyEmail:'',companyPhone:'',deliveryAddress:''},shoppingPlans:[],financeEntries:[]};}
try{
 check(cloudflareCredential({env:{},run:()=>({status:0,stdout:JSON.stringify({type:'oauth',token:'private-test-credential'})})})==='private-test-credential','desktop deployment can use browser-authorized Wrangler OAuth without a manual API token');
 check(cloudflareCredential({env:{CLOUDFLARE_API_TOKEN:'private-test-token'},run:()=>{throw Error('Unexpected subprocess');}})==='private-test-token','an existing private API token remains supported');
 let authError='';try{cloudflareCredential({env:{},run:()=>({status:1,stdout:'private-test-credential',stderr:'private-test-credential'})});}catch(error){authError=error.message;}
 check(authError.includes('sign-in')&&!authError.includes('private-test-credential'),'failed desktop sign-in cannot leak captured credential output');
 const salt='01'.repeat(32),password='reference password';
 check(await derive(password,salt,{fallback:true})===pbkdf2Sync(password,Buffer.from(salt,'hex'),ITERATIONS,32,'sha256').toString('hex'),'password fallback matches the standard 600,000-iteration PBKDF2 reference');
 check(validateDocument(fixture()).events.length===1,'server uses the actual booking, stock and finance validator');
 const anonymous=new Client(),owner=new Client(),other=new Client();
 check((await anonymous.rpc('catering_session')).status===401,'anonymous users cannot read accounts');
 check((await anonymous.send('/auth/v1/signup',{method:'POST',csrf:false,data:{email:'evil@example.test',companyName:'Evil'}})).status===403,'writes require CSRF protection');
 check((await anonymous.send('/auth/v1/signup',{method:'POST',from:'https://evil.example.test',data:{email:'evil@example.test',companyName:'Evil'}})).status===403,'untrusted origins cannot use the API');
 const preflight=await mf.dispatchFetch(base+'/auth/v1/user',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Headers':'content-type,x-csrftoken'}});
 check(preflight.status===204&&preflight.headers.get('access-control-allow-origin')===origin&&preflight.headers.get('access-control-allow-credentials')==='true','credentialed CORS is restricted to the portal origin');
 check((await anonymous.send('/bootstrap',{method:'POST',csrf:false,headers:{'X-Setup-Key':'wrong'},data:{}})).status===403,'bootstrap requires the private deployment secret');
 await anonymous.send('/auth/v1/signup',{method:'POST',data:{email:'owner@example.test',companyName:'Fake owner'}});
 check(!(await db.prepare('SELECT id FROM users WHERE email=?').bind('owner@example.test').first()),'public signup cannot claim the reserved platform administrator');
 const boot=await owner.send('/bootstrap',{method:'POST',csrf:false,headers:{'X-Setup-Key':'private-test-setup-key'},data:{}});assert.equal(boot.status,201,JSON.stringify(boot.data));
 check((await anonymous.send('/bootstrap',{method:'POST',csrf:false,headers:{'X-Setup-Key':'private-test-setup-key'},data:{}})).status===409,'bootstrap can only create one owner');
 const setupToken=new URL(boot.data.link).hash.slice('#setup_token='.length);
 let r=await owner.send('/auth/v1/exchange',{method:'POST',data:{token:setupToken}});assert.equal(r.status,200,JSON.stringify(r.data));
 const cookieHeader=r.headers.getSetCookie().find(v=>v.startsWith('__Host-sk_session='));
 check(cookieHeader.includes('HttpOnly')&&cookieHeader.includes('Secure')&&cookieHeader.includes('SameSite=Strict')&&!cookieHeader.includes('Domain='),'session cookies are HttpOnly, Secure and host-only');
 check((await owner.rpc('catering_session')).status===403,'setup sessions cannot access company records');
 check((await other.send('/auth/v1/exchange',{method:'POST',data:{token:setupToken}})).status===401,'activation links are single-use even before a password is chosen');
 check((await owner.send('/auth/v1/user',{method:'PUT',data:{password:'short'}})).status===400,'short passwords are rejected');
 r=await owner.send('/auth/v1/user',{method:'PUT',data:{password:'a sufficiently long owner password'}});assert.equal(r.status,200,JSON.stringify(r.data));
 check((await owner.rpc('catering_session')).data.isAdmin===true,'activated owner can administer the website');
 const row=await db.prepare('SELECT password_hash,password_salt FROM users WHERE email=?').bind('owner@example.test').first();
 check(row.password_hash===pbkdf2Sync('a sufficiently long owner password',Buffer.from(row.password_salt,'hex'),ITERATIONS,32,'sha256').toString('hex'),'actual Workerd password hash matches the reference work factor');
 r=await anonymous.send('/auth/v1/signup',{method:'POST',data:{email:'company@example.test',companyName:'First company'}});check(r.status===200,'customers can submit access requests without gaining access');
 const pending=(await owner.send('/rest/v1/catering_access_requests?status=eq.pending&select=*&order=created_at.asc')).data;
 r=await owner.rpc('catering_admin_approve_request',{p_request:pending[0].id,p_role:'admin',p_company:null});assert.equal(r.status,200,JSON.stringify(r.data));const company=r.data;
 const staff=new Client();r=await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'company@example.test'}});await staff.activate(r.data.link);
 check((await staff.rpc('catering_session')).data.companies[0].id===company,'approved company receives its own login and workspace');
 check((await staff.rpc('catering_admin_create_company',{p_name:'Forbidden'})).status===403,'company administrators cannot approve companies');
 const second=(await owner.rpc('catering_admin_create_company',{p_name:'Second company'})).data;
 check((await staff.document(second)).status===403,'company logins cannot read another company');
 check((await staff.commit(second,0,fixture())).status===403,'company logins cannot write another company');
 const oldClient=await staff.rpc('catering_commit',{p_company:company,p_expected_revision:0,p_operation:crypto.randomUUID(),p_data:fixture()});check(oldClient.status===426,'outdated clients cannot bypass the offline-review policy with a new upload');
 check((await staff.send('/prices/npgs/check',{method:'POST',data:{companyId:second,inventoryId:'i1',url:'https://www.gonpgs.com/?catalogProduct=123'}})).status===403,'price checks cannot access another company');
 const legacyProtocol=await staff.rpc('catering_commit',{p_company:company,p_expected_revision:0,p_operation:crypto.randomUUID(),p_data:fixture(),p_client_version:2});check(legacyProtocol.status===426,'protocol 2 clients must refresh before writing linked supplies and quotes');
 // Alternate emails resolve to one identity, password, membership and device cache.
 const aliasEmail='shared-signin@example.test';
 check((await staff.send('/admin/login-aliases?email=company@example.test')).status===403,'company users cannot list or approve alternate sign-in emails');
 check((await staff.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail,action:'add'}})).status===403,'only the website owner may add a sign-in alias');
 check((await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'owner@example.test',aliasEmail:'owner-alias@example.test',action:'add'}})).status===403,'company alias management cannot create another website administrator sign-in');
 r=await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail,action:'add'}});check(r.status===200,'the owner can approve an alternate address for an existing company account');
 check((await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail:aliasEmail.toUpperCase(),action:'add'}})).data.idempotent,'adding an existing alias is case-insensitive and idempotent');
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'reserved-address@example.test',p_role:'staff',p_status:'active'});check((await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail:'reserved-address@example.test',action:'add'}})).status===409,'an alias cannot take over another approved address before its activation');
 let reverseCollision=false;try{await db.prepare('INSERT INTO login_aliases(email,user_id,created_at,created_by) SELECT email,id,created_at,id FROM users WHERE email=?').bind('company@example.test').run();}catch{reverseCollision=true;}check(reverseCollision,'the database also prevents an alias from duplicating a primary sign-in email');
 const aliasClient=new Client();r=await aliasClient.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:aliasEmail.toUpperCase(),password:'a sufficiently long test password'}});check(r.status===200&&r.data.user.email==='company@example.test','either email uses the original password and canonical account identity');
 const aliasProfile=(await aliasClient.rpc('catering_session')).data,primaryProfile=(await staff.rpc('catering_session')).data;check(aliasProfile.userId===primaryProfile.userId&&JSON.stringify(aliasProfile.companies)===JSON.stringify(primaryProfile.companies)&&!aliasProfile.isAdmin,'alternate sign-in retains the exact user, company access and non-owner role');
 const aliasInfo=(await owner.send('/admin/login-aliases?email='+aliasEmail)).data;check(aliasInfo.email==='company@example.test'&&aliasInfo.aliases.length===1,'the administrator can inspect all sign-in names on the canonical account');
 await anonymous.send('/auth/v1/signup',{method:'POST',data:{email:aliasEmail,companyName:'First company'}});check((await db.prepare('SELECT count(*) AS n FROM users WHERE email=?').bind(aliasEmail).first()).n===0,'a login request using an alias never creates a separate account');
 check((await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail:'owner@example.test',action:'add'}})).status===403,'the reserved platform-owner address cannot be attached to a company account');
 let collision=false;try{await db.prepare('INSERT INTO users(id,email,created_at) VALUES(?,?,?)').bind(crypto.randomUUID(),aliasEmail,new Date().toISOString()).run();}catch{collision=true;}check(collision,'the database prevents creating a primary account with an existing alias');
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'another-user@example.test',p_role:'staff',p_status:'active'});r=await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'another-user@example.test'}});const another=new Client();await another.activate(r.data.link);
 check((await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail:'another-user@example.test',action:'add'}})).status===409,'alternate-email approval cannot combine different existing accounts');
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:aliasEmail,p_role:'admin',p_status:'active'});check((await db.prepare('SELECT count(*) AS n FROM members WHERE email=?').bind(aliasEmail).first()).n===0,'membership updates through either address still update the one canonical user');
 await anonymous.send('/auth/v1/recover',{method:'POST',data:{email:aliasEmail}});check((await owner.send('/admin/reset-requests')).data.some(r=>r.user__email==='company@example.test'),'password recovery through an alias targets the same existing account');
 check((await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:aliasEmail}})).status===409,'an activated alias cannot create a second password setup');
 await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail,action:'remove'}});const removed=new Client();check((await removed.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:aliasEmail,password:'a sufficiently long test password'}})).status===401,'a removed alias no longer signs in');
 await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'company@example.test',aliasEmail,action:'add'}});
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'pending-alias-owner@example.test',p_role:'staff',p_status:'active'});await owner.send('/admin/login-aliases',{method:'POST',data:{primaryEmail:'pending-alias-owner@example.test',aliasEmail:'pending-alias@example.test',action:'add'}});r=await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'pending-alias@example.test'}});const pendingAlias=new Client();await pendingAlias.activate(r.data.link,'an alias shared setup password');const pendingPrimary=new Client();check((await pendingPrimary.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:'pending-alias-owner@example.test',password:'an alias shared setup password'}})).data.user.id===(await pendingAlias.send('/auth/v1/user')).data.id,'one activation link sets the password for both primary and alternate emails');
 const data=fixture();data.settings.npgsEnabled=false;data.inventory[0].priceWatch={url:'https://www.gonpgs.com/?catalogProduct=123',unit:'cups',packSize:50,observations:[]};const operation=crypto.randomUUID();r=await staff.commit(company,0,data,operation);assert.equal(r.status,200,JSON.stringify(r.data));check(r.data.revision===1,'first sync commits the complete document');
 check((await staff.send('/prices/npgs/check',{method:'POST',data:{companyId:company,inventoryId:'i1',url:data.inventory[0].priceWatch.url}})).status===409,'disabled website checking is enforced before any merchant request');
 // Website feedback has server-authenticated authors and company isolation.
 const actor=(await staff.rpc('catering_session')).data.user_id||((await staff.send('/auth/v1/user')).data.id),ownerActor=(await owner.send('/auth/v1/user')).data.id;
 const feedbackId=crypto.randomUUID(),feedback={id:feedbackId,authorId:actor,companyId:company,category:'problem',subject:'Fixture navigation problem',message:'The supplier button is hard to find. <script>not executed</script>',page:'suppliers'};
 check((await anonymous.send('/support/tickets?companyId='+company)).status===401,'anonymous visitors cannot read company feedback');
 check((await staff.send('/support/tickets',{method:'POST',csrf:false,data:feedback})).status===403,'feedback sends require CSRF protection');
 check((await staff.send('/support/tickets',{method:'POST',data:{...feedback,authorId:ownerActor}})).status===409,'feedback cannot impersonate another signed-in author');
 let sent=await staff.send('/support/tickets',{method:'POST',data:feedback});check(sent.status===200&&sent.data.ticket.author_id===actor&&sent.data.ticket.company_id===company&&!('request_hash' in sent.data.ticket),'feedback records use the authenticated company and author without exposing request hashes');
 check((await staff.send('/support/tickets',{method:'POST',data:feedback})).data.idempotent,'an interrupted feedback send can retry without duplication');
 check((await staff.send('/support/tickets',{method:'POST',data:{...feedback,message:'Changed message'}})).status===409,'a reused message identifier cannot replace the accepted text');
 check((await staff.send('/support/tickets',{method:'POST',data:{...feedback,id:crypto.randomUUID(),companyId:second}})).status===403,'company users cannot send feedback for another company');
 check((await staff.send('/support/tickets?scope=all')).status===403&&(await staff.send('/support/summary')).status===403,'only the website owner can see the all-company inbox and unread count');
 const secondFeedback={...feedback,id:crypto.randomUUID(),authorId:ownerActor,companyId:second,category:'suggestion',subject:'Second company fixture'};await owner.send('/support/tickets',{method:'POST',data:secondFeedback});
 check((await staff.send('/support/tickets/'+secondFeedback.id)).status===404,'a company cannot read another company conversation');
 const ownList=(await staff.send('/support/tickets?companyId='+company)).data,allList=(await owner.send('/support/tickets?scope=all')).data;
 check(ownList.tickets.length===1&&ownList.tickets[0].id===feedbackId&&allList.tickets.length===2,'company lists stay scoped while the owner sees all companies');
 check((await owner.send('/support/summary')).data.unread===2,'new company feedback appears in the owner unread count');
 const adminReply={id:crypto.randomUUID(),authorId:ownerActor,message:'We are reviewing the navigation.'};await owner.send('/support/tickets/'+feedbackId+'/reply',{method:'POST',data:adminReply});
 check((await owner.send('/support/tickets/'+feedbackId+'/reply',{method:'POST',data:adminReply})).data.idempotent,'replies also deduplicate interrupted retries');
 let detail=(await staff.send('/support/tickets/'+feedbackId)).data;check(detail.replies.length===1&&detail.replies[0].author_role==='admin','companies can read the administrator response');
 check((await staff.send('/support/tickets/'+feedbackId+'/manage',{method:'POST',data:{status:'resolved',revision:detail.ticket.revision}})).status===403,'companies cannot assign administrator review statuses');
 check((await owner.send('/support/tickets/'+feedbackId+'/manage',{method:'POST',data:{status:'resolved',revision:0}})).status===409,'stale administrator status forms cannot overwrite a newer reply');
 await owner.send('/support/tickets/'+feedbackId+'/manage',{method:'POST',data:{status:'resolved',revision:detail.ticket.revision}});
 await staff.send('/support/tickets/'+feedbackId+'/reply',{method:'POST',data:{id:crypto.randomUUID(),authorId:actor,message:'A follow-up question.'}});
 detail=(await owner.send('/support/tickets/'+feedbackId)).data;check(detail.ticket.status==='new'&&detail.ticket.unread_by_admin===1,'company follow-ups reopen resolved feedback and notify the owner');
 await owner.send('/support/tickets/'+feedbackId+'/read',{method:'POST',data:{}});check((await owner.send('/support/summary')).data.unread===1,'reading a request clears its owner unread flag');
 check((await owner.send('/support/tickets?scope=all&category=suggestion')).data.tickets.length===1&&(await owner.send('/support/tickets?scope=all&companyId='+second)).data.tickets[0].id===secondFeedback.id,'the owner inbox filters by type and company');
 const documentAfter=(await staff.document(company)).data[0];check(documentAfter.revision===1&&documentAfter.data.events.length===1,'feedback and replies do not alter bookings, finances or their sync revision');
 r=await staff.commit(company,0,data,operation);check(r.data.idempotent&&r.data.revision===1,'repeating an acknowledged operation cannot duplicate it');
 const changed=structuredClone(data);changed.settings.companyName='Changed';check((await staff.commit(company,1,changed,operation)).status===409,'operation identifiers cannot be reused for different records');
 const two=structuredClone(data);two.settings.companyPhone='555-1212';const three=structuredClone(data);three.settings.companyPhone='555-3434';
 const race=await Promise.all([staff.commit(company,1,two),staff.commit(company,1,three)]);
 check(race.filter(r=>r.data.revision===2&&!r.data.conflict).length===1&&race.filter(r=>r.data.conflict).length===1,'two devices racing at the same revision preserve one change and return a conflict');
 const stored=(await staff.document(company)).data[0];check(stored.revision===2,'revision advances once after a concurrent save');
 const noStock=structuredClone(stored.data);noStock.movements=[];check((await staff.commit(company,2,noStock)).status===400,'stock history cannot be erased');
 const badStock=structuredClone(stored.data);badStock.movements.push({...badStock.movements[0],id:'m2',type:'issue',quantity:101,bookingId:'e1'});check((await staff.commit(company,2,badStock)).status===400,'stock cannot be issued beyond the available balance');
 const pay=structuredClone(stored.data);pay.financeEntries.push({id:'p1',bookingId:'e1',type:'payment',amount:100,date:'2026-12-02',note:'Deposit',reference:'',method:'cash',createdAt:'',voided:false,voidReason:''});
 r=await staff.commit(company,2,pay);assert.equal(r.data.revision,3);const unpaid=structuredClone(pay);unpaid.financeEntries=[];
 check((await staff.commit(company,3,unpaid)).status===400,'payments cannot be silently deleted by another device');
 const refund=structuredClone(pay);refund.financeEntries.push({...pay.financeEntries[0],id:'r1',type:'refund',amount:101});check((await staff.commit(company,3,refund)).status===400,'refunds cannot exceed actual recorded payments');
 const invalid=structuredClone(pay);invalid.events[0].items[0].inventoryId='missing';check((await staff.commit(company,3,invalid)).status===400,'the server rejects broken inventory links');
 const linked=structuredClone(pay);linked.events[0].sourceSmsRequestId=crypto.randomUUID();check((await staff.commit(company,3,linked)).status===400,'unverified text requests cannot be linked to bookings');
 const large=structuredClone(pay);for(let i=0;i<240;i++)large.customers.push({id:'large'+i,name:'Larger company '+i,phone:'',email:'',notes:'😀'.repeat(2200)});
 check(Buffer.byteLength(JSON.stringify(large))>2000000,'test company exceeds the D1 row limit');
 r=await staff.commit(company,3,large);assert.equal(r.status,200,JSON.stringify(r.data));check(r.data.revision===4,'large company files are atomically split into D1-sized chunks');
 check(JSON.stringify((await staff.document(company)).data[0].data)===JSON.stringify(large),'chunked sync preserves every Unicode character and business record');
 const tooLarge=structuredClone(large);tooLarge.customers=Array.from({length:1000},(_,i)=>({...large.customers[1],id:'huge'+i}));
 check((await staff.commit(company,4,tooLarge)).status===413,'oversized uploads are rejected without changing the company revision');
 const viewer=new Client();await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'viewer@example.test',p_role:'viewer',p_status:'active'});
 r=await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'viewer@example.test'}});await viewer.activate(r.data.link);
 check((await viewer.document(company)).status===200&&(await viewer.commit(company,4,large)).status===403,'viewers can read but cannot alter records');
 const viewerId=(await viewer.send('/auth/v1/user')).data.id;check((await viewer.send('/support/tickets',{method:'POST',data:{...feedback,id:crypto.randomUUID(),authorId:viewerId,subject:'Read-only user help request'}})).status===200,'read-only company users can ask for website help without changing business records');
 check((await viewer.send('/prices/npgs/check',{method:'POST',data:{companyId:company,inventoryId:'i1',url:data.inventory[0].priceWatch.url}})).status===403,'viewers cannot trigger retailer requests');
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'company@example.test',p_role:'admin',p_status:'disabled'});
 check((await staff.document(company)).status===403&&(await staff.commit(company,4,large)).status===403,'disabling an approved user immediately blocks reads and queued saves');check((await staff.send('/support/tickets/'+feedbackId)).status===404&&(await staff.send('/support/tickets',{method:'POST',data:{...feedback,id:crypto.randomUUID()}})).status===403,'revoked company access blocks feedback reads and queued sends');
 await owner.rpc('catering_admin_save_member',{p_company:company,p_email:'company@example.test',p_role:'admin',p_status:'active'});
 await owner.rpc('catering_admin_company_status',{p_company:company,p_status:'suspended'});
 check((await owner.document(company)).status===200,'website owner can inspect suspended company records');check((await owner.commit(company,4,large)).status===403,'suspended company inspection remains read-only until reactivated');check((await staff.send('/admin/overview')).status===403,'company administrators cannot read the global activity and error dashboard');const overview=(await owner.send('/admin/overview')).data;check(overview.companies.some(c=>c.id===company&&c.status==='suspended')&&overview.issues.some(e=>e.status===403),'global owner sees all company statuses and operational issues');
 check((await staff.document(company)).status===403,'suspending a company blocks its data');
 await owner.rpc('catering_admin_company_status',{p_company:company,p_status:'active'});
 const secondDevice=new Client();r=await secondDevice.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:'company@example.test',password:'a sufficiently long test password'}});assert.equal(r.status,200,JSON.stringify(r.data));
 check((await secondDevice.document(company)).data[0].revision===4,'a second device reads the saved online revision after login');
 await anonymous.send('/auth/v1/recover',{method:'POST',data:{email:'company@example.test'}});
 check((await owner.send('/admin/reset-requests')).data.some(r=>r.user__email==='company@example.test'),'password reset requests appear in the website owner dashboard');
 check((await staff.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'company@example.test',reset:true}})).status===403,'only the website owner can create login/reset links');
 r=await owner.send('/functions/v1/catering-invite',{method:'POST',data:{companyId:company,email:'company@example.test',reset:true}});const resetClient=new Client();await resetClient.activate(r.data.link,'a replacement secure password');
 check((await secondDevice.document(company)).status===401&&(await staff.document(company)).status===401,'password reset revokes all older login sessions');
 check((await resetClient.document(company)).status===200,'the replacement password session remains usable');const aliasAfterReset=new Client();check((await aliasAfterReset.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:aliasEmail,password:'a replacement secure password'}})).status===200,'password changes apply to every sign-in email on the same account');
 check((await resetClient.send('/functions/v1/catering-sms-send',{method:'POST',data:{}})).status===503,'unconfigured texting reports that nothing was sent');
 check((await resetClient.send('/auth/v1/logout',{method:'POST',data:{}})).status===200&&(await resetClient.document(company)).status===401,'logout invalidates the server session');
 const brute=new Client();let last;for(let i=0;i<11;i++)last=await brute.send('/auth/v1/token?grant_type=password',{method:'POST',data:{email:'unknown@example.test',password:'wrong'}});
 check(last.status===429,'durable rate limiting bounds repeated password attempts');
 const commits=await db.prepare('SELECT count(*) AS n FROM commits WHERE company_id=?').bind(company).first();check(commits.n===4,'only successful saves create permanent operation receipts');
 console.log(`${checks} Cloudflare security, account and sync checks passed.`);
}finally{await mf.dispose();rmSync(dir,{recursive:true,force:true});}
