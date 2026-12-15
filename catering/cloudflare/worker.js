import {checkNpgsPage,npgsProductURL} from './npgs.js';
import {derive,digest,equal,random} from './crypto.js';
import {stableJSON,validateDocument} from './validator.generated.js';

const SESSION_SECONDS=14*86400,SETUP_SECONDS=900,MAX_BYTES=8*1024*1024;
const now=()=>Math.floor(Date.now()/1000),stamp=()=>new Date().toISOString(),uuid=()=>crypto.randomUUID();
class Problem extends Error{constructor(message,status=400,code){super(message);this.status=status;this.code=code;}}
const fail=(message,status=400,code)=>{throw new Problem(message,status,code);};
function email(value){if(typeof value!=='string'||value.length>200||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()))fail('Enter a valid email address.');return value.trim().toLowerCase();}
function text(value,label,max=200){if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail('Enter '+label+'.');return value.trim();}
function id(value){if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))fail('Invalid record identifier.');return value;}
function choice(value,values){if(!values.includes(value))fail('Invalid role or status.');return value;}
function local(env){const u=new URL(env.APP_ORIGIN);return u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname);}
function names(env){return local(env)?{session:'sk_session',csrf:'sk_csrf'}:{session:'__Host-sk_session',csrf:'__Host-sk_csrf'};}
function cookie(req,name){return (req.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'';}
function setCookie(env,name,value,seconds){return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${local(env)?'':'; Secure'}`;}
function json(value,status=200,cookies=[]){const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});for(const c of cookies)headers.append('Set-Cookie',c);return new Response(JSON.stringify(value),{status,headers});}
async function body(req){
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))fail('Send a JSON request.',415);
 if(Number(req.headers.get('Content-Length'))>MAX_BYTES)fail('This company file exceeds the 8 MB sync limit. Export a backup and contact the administrator.',413);
 const reader=req.body?.getReader(),chunks=[];let bytes=0;if(reader)for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();fail('This company file exceeds the 8 MB sync limit. Export a backup and contact the administrator.',413);}chunks.push(value);}
 const buffer=new Uint8Array(bytes);let offset=0;for(const c of chunks){buffer.set(c,offset);offset+=c.length;}
 let result;try{result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer)||'{}');}catch{fail('Invalid JSON request.');}
 if(!result||typeof result!=='object'||Array.isArray(result))fail('Invalid request.');return result;
}

// This Worker owns only its dedicated API hostname. The portal stays on GitHub Pages.
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),allowed=origin===env.APP_ORIGIN;
 if(origin&&!allowed)return json({message:'This website is not allowed to access the company API.'},403);
 if(request.method==='OPTIONS'){
  if(!allowed)return json({message:'Origin required.'},403);
  return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, PUT, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization, X-CSRFToken','Access-Control-Max-Age':'600','Vary':'Origin'}});
 }
 const internal=new Request(request);internal.headers.set('X-Simcha-Peer',request.headers.get('CF-Connecting-IP')||'local');
 const response=await env.API.get(env.API.idFromName('simcha-king')).fetch(internal);
 const outgoing=new Response(response.body,response);outgoing.headers.set('Vary','Origin');
 if(allowed){outgoing.headers.set('Access-Control-Allow-Origin',origin);outgoing.headers.set('Access-Control-Allow-Credentials','true');}
 return outgoing;
}};

export class SimchaApi {
 constructor(ctx,env){this.env=env;this.db=env.DB;this.tail=Promise.resolve();}
 // The same actor handles all account and document writes. A failed request cannot
 // poison the queue. D1 batches also protect the on-disk revision and its chunks.
 async fetch(request){const task=this.tail.catch(()=>{}).then(()=>this.handle(request));this.tail=task.then(()=>{},()=>{});return task;}
 sql(query,...args){return this.db.prepare(query).bind(...args);}
 async one(query,...args){return this.sql(query,...args).first();}
 async all(query,...args){return (await this.sql(query,...args).all()).results;}
 async run(query,...args){return this.sql(query,...args).run();}
 async batch(statements){return this.db.batch(statements);}
 audit(user,action,detail={},company=null){return this.sql('INSERT INTO audit(company_id,actor_id,action,detail,created_at) VALUES(?,?,?,?,?)',company,user?.id||null,action,JSON.stringify(detail),stamp());}
 async limit(req,purpose,identity='',cap=10,seconds=300){
  const keys=await Promise.all([digest('ip:'+req.headers.get('X-Simcha-Peer')),digest('id:'+identity)]);
  for(let i=0;i<keys.length;i++){
   const key=purpose+':'+i+':'+keys[i],at=now();
   const row=await this.one('INSERT INTO rate_limits(key,hits,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING hits',key,at+seconds,at,at);
   if(row.hits>cap*(i===0?5:1))fail('Too many attempts. Please try again later.',429);
  }
 }
 async user(req,setup=false){
  const raw=cookie(req,names(this.env).session);if(!/^[a-f0-9]{64}$/.test(raw))fail('Sign in to your company first.',401);
  const tokenHash=await digest(raw),u=await this.one(`SELECT u.*,s.purpose,s.token_hash,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND s.password_rev=u.password_rev AND (u.active=1 OR s.purpose='setup')`,tokenHash,now());
  if(!u)fail('Sign in again to sync this device.',401);
  if(u.purpose!=='login'&&!setup)fail('Choose your password before opening company records.',403);
  return u;
 }
 owner(u){if(!u.is_owner)fail('Website administrator access required.',403);}
 async permission(u,company,write=false){
  const c=await this.one('SELECT * FROM companies WHERE id=?',id(company));if(u.is_owner&&c&&!write)return c;if(!c||c.status!=='active')fail('Company access is no longer approved, or the company is suspended.',403);
  if(u.is_owner)return c;
  const m=await this.one('SELECT role FROM members WHERE company_id=? AND email=? AND status=\'active\'',company,u.email);
  if(!m||(write&&m.role==='viewer'))fail(write?'Company write access is not approved.':'Company access is not approved.',403);return c;
 }
 identity(u){return {id:u.id,email:u.email,email_confirmed_at:u.verified_at,password_setup:u.purpose==='setup'};}
 session(u,purpose='login'){return {access_token:'in-house-session',refresh_token:'in-house-session',token_type:'cookie',expires_in:purpose==='setup'?SETUP_SECONDS:SESSION_SECONDS,user:this.identity({...u,purpose})};}
 async newSession(u,purpose='login'){
  const raw=random(),expires=purpose==='setup'?SETUP_SECONDS:SESSION_SECONDS;
  await this.run('INSERT INTO sessions(token_hash,user_id,password_rev,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)',await digest(raw),u.id,u.password_rev,purpose,now()+expires,now());
  return json(this.session(u,purpose),200,[setCookie(this.env,names(this.env).session,raw,expires)]);
 }
 async handle(req){let actor=null,company=null,route='';try{
  const url=new URL(req.url),path=url.pathname.replace(/^\/api\/?/,'').replace(/\/$/,'');
  route=path.slice(0,160);
  if(path==='health'&&req.method==='GET'){await this.one('SELECT 1 AS ready');return json({service:'Simcha King',ready:true,clientVersion:3});}
  if(path==='bootstrap'&&req.method==='POST')return await this.bootstrap(req);
  if(!['GET','POST','PUT'].includes(req.method))fail('Method not allowed.',405);
  if(req.method!=='GET'){
   const value=cookie(req,names(this.env).csrf),header=req.headers.get('X-CSRFToken');
   if(req.headers.get('Origin')!==this.env.APP_ORIGIN||!/^[a-f0-9]{64}$/.test(value)||!equal(value,header))fail('Refresh this page and try again.',403,'csrf_failed');
  }
  if(path.startsWith('auth/v1/'))return await this.auth(req,path.slice(8),url);
  const u=await this.user(req);actor=u;
  if(path.startsWith('rest/v1/rpc/')&&req.method==='POST'){const data=await body(req);company=typeof data.p_company==='string'&&/^[0-9a-f-]{36}$/i.test(data.p_company)?data.p_company:null;return json(await this.rpc(u,path.slice(12),data));}
  if(path.startsWith('support/'))return json(await this.support(req,u,url,path));
  if(path==='prices/npgs/check'&&req.method==='POST'){const data=await body(req);company=data.companyId;return json(await this.npgsCheck(req,u,data));}
  if(path==='functions/v1/catering-invite'&&req.method==='POST')return json(await this.invite(u,await body(req)));
  if(path==='functions/v1/catering-sms-send'&&req.method==='POST')fail('Live texting is not connected. No text was sent.',503);
  if(path==='admin/login-aliases')return json(await this.loginAliases(req,u,url));
  if(path==='admin/reset-requests'&&req.method==='GET'){this.owner(u);return json(await this.all('SELECT u.email AS user__email,r.requested_at FROM reset_requests r JOIN users u ON u.id=r.user_id ORDER BY r.requested_at'));}
  if(path==='admin/overview'&&req.method==='GET'){
   this.owner(u);const offset=Number(url.searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)fail('Invalid activity page.');
   const companies=await this.all(`SELECT c.id,c.name,c.status,d.revision,d.updated_at,u.email AS updated_by,(SELECT count(*) FROM members m WHERE m.company_id=c.id AND m.status='active') AS members FROM companies c JOIN documents d ON d.company_id=c.id LEFT JOIN users u ON u.id=d.updated_by ORDER BY c.name`);
   const activity=await this.all('SELECT a.id,a.company_id,c.name AS company_name,u.email AS actor_email,a.action,a.detail,a.created_at FROM audit a LEFT JOIN companies c ON c.id=a.company_id LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 51 OFFSET ?',offset);
   const issues=await this.all('SELECT d.id,d.company_id,c.name AS company_name,u.email AS actor_email,d.route,d.status,d.message,d.created_at FROM diagnostics d LEFT JOIN companies c ON c.id=d.company_id LEFT JOIN users u ON u.id=d.actor_id ORDER BY d.id DESC LIMIT 51 OFFSET ?',offset);
   return json({companies,activity:activity.slice(0,50).map(a=>({...a,detail:JSON.parse(a.detail)})),issues:issues.slice(0,50),offset,more:activity.length>50||issues.length>50});
  }
  if(path.startsWith('rest/v1/')&&req.method==='GET')return json(await this.rows(u,path.slice(8),url));
  fail('Endpoint not found.',404);
 }catch(error){
  const status=error instanceof Problem?error.status:500;
  if(actor||status>=500){try{await this.run('INSERT INTO diagnostics(company_id,actor_id,route,status,message,created_at) VALUES((SELECT id FROM companies WHERE id=?),?,?,?,?,?)',company,actor?.id||null,route,status,error instanceof Problem?error.message.slice(0,500):'The service could not complete this request.',stamp());await this.run('DELETE FROM diagnostics WHERE id<(SELECT max(id)-2000 FROM diagnostics)');}catch{ /* Reporting must not change the original response or expose internal errors. */ }}
  if(error instanceof Problem)return json({message:error.message,...(error.code?{code:error.code}:{})},error.status);
  // Never return SQL, tokens, credentials, or uploaded company data in diagnostics.
  return json({message:'The company server could not complete this request. Please try again.'},500);
 }}
 async accountForEmail(address){return this.one('SELECT u.* FROM users u WHERE u.email=? OR EXISTS(SELECT 1 FROM login_aliases a WHERE a.email=? AND a.user_id=u.id)',address,address);}
 async loginAliases(req,u,url){
  this.owner(u);
  if(req.method==='GET'){
   const address=email(url.searchParams.get('email')),target=await this.accountForEmail(address),canonical=target?.email||address;
   if(target?.is_owner)fail('Alternate sign-in emails are for company accounts.',403);
   if(!await this.one("SELECT 1 FROM members WHERE email=? AND status='active'",canonical))fail('Approve this company user before managing sign-in emails.',403);
   return {email:canonical,active:!!target?.active,aliases:target?await this.all('SELECT email,created_at FROM login_aliases WHERE user_id=? ORDER BY email',target.id):[]};
  }
  if(req.method!=='POST')fail('Method not allowed.',405);
  const data=await body(req),requested=email(data.primaryEmail),alias=email(data.aliasEmail);let target=await this.accountForEmail(requested);const canonical=target?.email||requested;
  if(target?.is_owner||alias===this.env.OWNER_EMAIL?.trim().toLowerCase())fail('Alternate sign-in emails are for company accounts.',403);
  if(alias===canonical)fail('That is already the primary sign-in email.');
  if(!['add','remove'].includes(data.action))fail('Choose whether to add or remove this sign-in email.');
  const approved=await this.one("SELECT m.company_id FROM members m JOIN companies c ON c.id=m.company_id WHERE m.email=? AND m.status='active' AND c.status='active' LIMIT 1",canonical);
  if(!approved)fail('Approve this user for an active company before changing sign-in emails.',403);
  const existing=await this.accountForEmail(alias);
  if(data.action==='remove'){
   if(!target||!existing||existing.id!==target.id||existing.email===alias)fail('This alternate email is not attached to that account.',409);
   await this.batch([this.sql('DELETE FROM login_aliases WHERE email=? AND user_id=?',alias,target.id),this.audit(u,'login.alias_removed',{email:canonical,alias},approved.company_id)]);return {ok:true};
  }
  if(existing){if(existing.id===target?.id&&existing.email!==alias)return {ok:true,idempotent:true};fail('That email already belongs to another login. No accounts were combined.',409);}
  if(await this.one('SELECT 1 FROM members WHERE email=?',alias))fail('That address is already approved as a separate user. Resolve its separate approval before attaching it to this account.',409);
  if(target&&(await this.one('SELECT count(*) AS n FROM login_aliases WHERE user_id=?',target.id)).n>=10)fail('This account already has ten alternate sign-in emails.');
  const at=stamp(),userId=target?.id||uuid(),statements=[];
  if(!target)statements.push(this.sql('INSERT INTO users(id,email,created_at) VALUES(?,?,?)',userId,canonical,at));
  statements.push(this.sql('INSERT INTO login_aliases(email,user_id,created_at,created_by) VALUES(?,?,?,?)',alias,userId,at,u.id),this.audit(u,'login.alias_added',{email:canonical,alias},approved.company_id));await this.batch(statements);return {ok:true};
 }
 async supportTicket(u,ticketId){
  const ticket=await this.one(`SELECT t.*,c.name AS company_name,a.email AS author_email FROM support_tickets t JOIN companies c ON c.id=t.company_id JOIN users a ON a.id=t.author_id WHERE t.id=?`,id(ticketId));
  if(!ticket)fail('Feedback was not found.',404);
  if(!u.is_owner){const member=await this.one("SELECT 1 AS allowed FROM members m JOIN companies c ON c.id=m.company_id WHERE m.company_id=? AND m.email=? AND m.status='active' AND c.status='active'",ticket.company_id,u.email);if(!member)fail('Feedback was not found.',404);}
  return ticket;
 }
 supportPublic(t){const {request_hash,...safe}=t;return safe;}
 async support(req,u,url,path){
  if(path==='support/summary'&&req.method==='GET'){this.owner(u);return {unread:Number((await this.one('SELECT count(*) AS count FROM support_tickets WHERE unread_by_admin=1')).count)};}
  if(path==='support/tickets'&&req.method==='GET'){
   const all=url.searchParams.get('scope')==='all',company=url.searchParams.get('companyId'),status=url.searchParams.get('status')||'',category=url.searchParams.get('category')||'',before=Number(url.searchParams.get('before')||0);
   if(all)this.owner(u);if(!all||company)await this.permission(u,company,false);
   if(status)choice(status,['new','reviewing','planned','resolved']);if(category)choice(category,['problem','suggestion','question','other']);if(!Number.isSafeInteger(before)||before<0)fail('Invalid feedback page.');
   const clauses=[],args=[];if(company){clauses.push('t.company_id=?');args.push(company);}if(status){clauses.push('t.status=?');args.push(status);}if(category){clauses.push('t.category=?');args.push(category);}if(before){clauses.push('t.sequence<?');args.push(before);}
   const rows=await this.all(`SELECT t.sequence,t.id,t.company_id,c.name AS company_name,t.author_id,a.email AS author_email,t.category,t.subject,t.page,t.status,t.unread_by_admin,t.revision,t.created_at,t.updated_at,(SELECT count(*) FROM support_replies r WHERE r.ticket_id=t.id) AS reply_count FROM support_tickets t JOIN companies c ON c.id=t.company_id JOIN users a ON a.id=t.author_id ${clauses.length?'WHERE '+clauses.join(' AND '):''} ORDER BY t.sequence DESC LIMIT 31`,...args);
   return {tickets:rows.slice(0,30),next:rows.length>30?rows[29].sequence:null};
  }
  if(path==='support/tickets'&&req.method==='POST'){
   const data=await body(req),company=id(data.companyId),ticketId=id(data.id);if(id(data.authorId)!==u.id)fail('Your sign-in changed. Sign in with the account that wrote this feedback.',409);await this.permission(u,company,false);
   const category=choice(data.category,['problem','suggestion','question','other'])||data.category,subject=text(data.subject,'a short feedback title',200),message=text(data.message,'your feedback',10000),page=typeof data.page==='string'&&/^[a-z-]{0,50}$/.test(data.page)?data.page:fail('Invalid feedback section.');
   const hash=await digest(stableJSON({company,category,subject,message,page})),previous=await this.one('SELECT * FROM support_tickets WHERE id=?',ticketId);
   if(previous){if(previous.company_id!==company||previous.author_id!==u.id||previous.request_hash!==hash)fail('This feedback identifier is already in use. Refresh your feedback list.',409);return {ticket:this.supportPublic(await this.supportTicket(u,ticketId)),idempotent:true};}
   await this.limit(req,'support-create',u.id,30,3600);const at=stamp();await this.batch([this.sql('INSERT INTO support_tickets(id,company_id,author_id,request_hash,category,subject,message,page,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',ticketId,company,u.id,hash,category,subject,message,page,at,at),this.audit(u,'feedback.created',{id:ticketId,category},company)]);
   return {ticket:this.supportPublic(await this.supportTicket(u,ticketId))};
  }
  const match=path.match(/^support\/tickets\/([0-9a-f-]{36})(?:\/(reply|manage|read))?$/i);if(!match)fail('Feedback endpoint not found.',404);
  const ticket=await this.supportTicket(u,match[1]),action=match[2];
  if(!action&&req.method==='GET'){const replies=await this.all('SELECT r.id,r.author_role,r.message,r.created_at,u.email AS author_email FROM support_replies r JOIN users u ON u.id=r.author_id WHERE r.ticket_id=? ORDER BY r.sequence',ticket.id);return {ticket:this.supportPublic(ticket),replies};}
  if(req.method!=='POST')fail('Method not allowed.',405);
  const data=await body(req);
  if(action==='read'){this.owner(u);await this.run('UPDATE support_tickets SET unread_by_admin=0 WHERE id=?',ticket.id);return {ok:true};}
  if(action==='manage'){
   this.owner(u);choice(data.status,['new','reviewing','planned','resolved']);if(!Number.isSafeInteger(data.revision)||data.revision!==ticket.revision)fail('This feedback changed. Refresh it before updating its status.',409);
   await this.batch([this.sql('UPDATE support_tickets SET status=?,unread_by_admin=0,revision=revision+1,updated_at=? WHERE id=?',data.status,stamp(),ticket.id),this.audit(u,'feedback.status',{id:ticket.id,status:data.status},ticket.company_id)]);return {ticket:this.supportPublic(await this.supportTicket(u,ticket.id))};
  }
  if(action==='reply'){
   if(id(data.authorId)!==u.id)fail('Your sign-in changed. Sign in with the account that wrote this reply.',409);
   const replyId=id(data.id),message=text(data.message,'a reply',5000),previous=await this.one('SELECT * FROM support_replies WHERE id=?',replyId);
   if(previous){if(previous.ticket_id!==ticket.id||previous.author_id!==u.id||previous.message!==message)fail('This reply identifier is already in use.',409);return {ok:true,idempotent:true};}
   await this.limit(req,'support-reply',u.id,60,3600);if((await this.one('SELECT count(*) AS count FROM support_replies WHERE ticket_id=?',ticket.id)).count>=200)fail('This conversation is full. Send a new feedback request and mention this title.',409);
   const at=stamp();await this.batch([this.sql('INSERT INTO support_replies(id,ticket_id,author_id,author_role,message,created_at) VALUES(?,?,?,?,?,?)',replyId,ticket.id,u.id,u.is_owner?'admin':'company',message,at),this.sql("UPDATE support_tickets SET revision=revision+1,updated_at=?,unread_by_admin=?,status=CASE WHEN ?=1 AND status='resolved' THEN 'new' ELSE status END WHERE id=?",at,u.is_owner?0:1,u.is_owner?0:1,ticket.id),this.audit(u,'feedback.replied',{id:ticket.id},ticket.company_id)]);return {ok:true};
  }
  fail('Feedback endpoint not found.',404);
 }
 async npgsCheck(req,u,data){
  const company=data.companyId;await this.permission(u,company,true);
  const record=await this.document(company),item=record.data?.inventory?.find(i=>i.id===data.inventoryId);
  if(record.data?.settings?.npgsEnabled===false)fail('NPGS website checking is turned off.',409);
  if(!item?.active||!item.priceWatch||item.priceWatch.url!==data.url)fail('Save and sync the inventory product link before checking.',409);
  let target;try{target=npgsProductURL(item.priceWatch.url);}catch{fail('Invalid NPGS product link.');}
  await this.limit(req,'npgs-check',company,20,3600);
  const previous=await this.one('SELECT expires_at FROM rate_limits WHERE key=?','merchant:npgs');
  if(previous?.expires_at>now())fail('Wait at least four seconds between NPGS checks.',429);
  // Whole-second storage adds one second to guarantee at least four elapsed seconds.
  await this.run('INSERT INTO rate_limits(key,hits,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=1,expires_at=excluded.expires_at','merchant:npgs',now()+5);
  return checkNpgsPage(target);
 }
 async bootstrap(req){
  if(!this.env.OWNER_SETUP_KEY||!equal(req.headers.get('X-Setup-Key'),this.env.OWNER_SETUP_KEY))fail('Setup is not available.',403);
  const ownerEmail=email(this.env.OWNER_EMAIL),existing=await this.one('SELECT user_id FROM bootstrap_guard WHERE id=1');
  if(existing)fail('The administrator has already been created.',409);
  const ownerId=uuid(),token=random(),at=stamp();
  await this.batch([
   this.sql('INSERT INTO users(id,email,is_owner,created_at) VALUES(?,?,1,?)',ownerId,ownerEmail,at),
   this.sql('INSERT INTO bootstrap_guard(id,user_id) VALUES(1,?)',ownerId),
   this.sql('INSERT INTO setup_tokens(token_hash,user_id,password_rev,expires_at) VALUES(?,?,0,?)',await digest(token),ownerId,now()+48*3600)
  ]);
  return json({link:this.env.APP_ORIGIN+'/catering/#setup_token='+token},201);
 }
 async auth(req,route,url){
  if(route==='csrf'&&req.method==='GET'){
   const saved=cookie(req,names(this.env).csrf),token=/^[a-f0-9]{64}$/.test(saved)?saved:random();
   return json({token},200,[setCookie(this.env,names(this.env).csrf,token,SESSION_SECONDS)]);
  }
  if(route==='user'&&req.method==='GET')return json(this.identity(await this.user(req,true)));
  if(route==='logout'&&req.method==='POST'){
   const value=cookie(req,names(this.env).session);if(value)await this.run('DELETE FROM sessions WHERE token_hash=?',await digest(value));
   return json({},200,[setCookie(this.env,names(this.env).session,'',0)]);
  }
  if(req.method!=='POST'&&!(route==='user'&&req.method==='PUT'))fail('Method not allowed.',405);
  const data=await body(req);
  if(route==='signup'){
   const address=email(data.email),company=text(data.companyName,'a company name');await this.limit(req,'signup',address,3,3600);
   if(address!==this.env.OWNER_EMAIL?.trim().toLowerCase()){
    const at=stamp(),userId=uuid(),existing=await this.accountForEmail(address);if(!existing)await this.run('INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',userId,address,at);
    const u=existing||await this.accountForEmail(address);
    await this.run(`INSERT INTO access_requests(id,user_id,email,company_name,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,company_name) DO UPDATE SET status=CASE WHEN status='approved' THEN status ELSE 'pending' END,updated_at=excluded.updated_at`,uuid(),u.id,u.email,company,at,at);
   }
   return json({message:'Your request was submitted for administrator approval. The administrator will share a private activation link.'});
  }
  if(route==='recover'){
   const address=email(data.email);await this.limit(req,'recover',address,3,3600);
   const u=await this.accountForEmail(address);
   if(u?.active)await this.run('INSERT INTO reset_requests(user_id,requested_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET requested_at=excluded.requested_at',u.id,stamp());
   return json({message:'If this login exists, the administrator can create a private password reset link. Contact the administrator to receive it.'});
  }
  if(route==='token'&&url.searchParams.get('grant_type')==='refresh_token'){
   const u=await this.user(req,true);if(u.purpose==='setup')return json(this.session(u,'setup'));
   await this.run('UPDATE sessions SET expires_at=? WHERE token_hash=?',now()+SESSION_SECONDS,u.token_hash);
   return json(this.session(u),200,[setCookie(this.env,names(this.env).session,cookie(req,names(this.env).session),SESSION_SECONDS)]);
  }
  if(route==='token'&&url.searchParams.get('grant_type')==='password'){
   const address=email(data.email);if(typeof data.password!=='string'||data.password.length>256)fail('Email or password is incorrect.',401);
   const u=await this.accountForEmail(address);await this.limit(req,'login',u?.email||address,10,900);
   const salt=u?.password_salt||'00'.repeat(32);
   const check=await derive(data.password,salt);
   if(!u?.active||!u.password_hash||!equal(check,u.password_hash))fail('Email or password is incorrect.',401);
   return this.newSession(u);
  }
  if(route==='exchange'){
   await this.limit(req,'activation',String(data.token||'').slice(0,64),10,900);
   if(typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))fail('This activation link is invalid or expired.',401);
   const tokenHash=await digest(data.token),claim=uuid(),raw=random(),sessionHash=await digest(raw),at=now();
   await this.batch([
    this.sql('UPDATE setup_tokens SET used_at=?,claim_id=? WHERE token_hash=? AND used_at IS NULL AND expires_at>? AND password_rev=(SELECT password_rev FROM users WHERE id=setup_tokens.user_id)',at,claim,tokenHash,at),
    this.sql(`INSERT INTO sessions(token_hash,user_id,password_rev,purpose,expires_at,created_at) SELECT ?,user_id,password_rev,'setup',?,? FROM setup_tokens WHERE token_hash=? AND claim_id=?`,sessionHash,at+SETUP_SECONDS,at,tokenHash,claim)
   ]);
   const u=await this.one('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=?',sessionHash);
   if(!u)fail('This activation link is invalid, expired, or has already been opened.',401);
   return json(this.session(u,'setup'),200,[setCookie(this.env,names(this.env).session,raw,SETUP_SECONDS)]);
  }
  if(route==='user'&&req.method==='PUT'){
   const u=await this.user(req,true);if(u.purpose!=='setup')fail('Request a private password reset link first.',403);
   await this.limit(req,'password',u.id,5,900);
   if(typeof data.password!=='string'||data.password.length<12||data.password.length>256)fail('Choose a password between 12 and 256 characters.');
   const salt=random(),hash=await derive(data.password,salt),operation=uuid(),raw=random(),sessionHash=await digest(raw),at=now();
   await this.batch([
    this.sql(`UPDATE users SET password_hash=?,password_salt=?,password_rev=password_rev+1,active=1,verified_at=COALESCE(verified_at,?),password_op=? WHERE id=? AND password_rev=? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND purpose='setup' AND expires_at>?)`,hash,salt,stamp(),operation,u.id,u.password_rev,u.token_hash,at),
    this.sql(`INSERT INTO sessions(token_hash,user_id,password_rev,purpose,expires_at,created_at) SELECT ?,id,password_rev,'login',?,? FROM users WHERE id=? AND password_op=?`,sessionHash,at+SESSION_SECONDS,at,u.id,operation),
    this.sql('DELETE FROM sessions WHERE user_id=? AND token_hash<>? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',u.id,sessionHash,u.id,operation),
    this.sql('DELETE FROM setup_tokens WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',u.id,u.id,operation),
    this.sql('DELETE FROM reset_requests WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',u.id,u.id,operation),
    this.sql('UPDATE members SET user_id=? WHERE email=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',u.id,u.email,u.id,operation),
    this.audit(u,'password.updated')
   ]);
   const fresh=await this.one('SELECT * FROM users WHERE id=? AND password_op=?',u.id,operation);if(!fresh)fail('This password setup session has expired.',401);
   return json(this.session(fresh),200,[setCookie(this.env,names(this.env).session,raw,SESSION_SECONDS)]);
  }
  fail('Endpoint not found.',404);
 }
 async invite(u,data){
  this.owner(u);const requested=email(data.email),known=await this.accountForEmail(requested),address=known?.email||requested;
  if(!(address===u.email&&u.is_owner)){
   const c=id(data.companyId);const m=await this.one(`SELECT m.email FROM members m JOIN companies c ON c.id=m.company_id WHERE m.company_id=? AND m.email=? AND m.status='active' AND c.status='active'`,c,address);
   if(!m)fail('Approve this user for an active company before creating a link.',403);
  }
  const at=stamp();await this.run('INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',uuid(),address,at);
  const target=await this.one('SELECT * FROM users WHERE email=?',address);
  if(target.active&&data.reset!==true)fail('This login already exists. Choose Reset login to create a reset link.',409);
  const token=random();await this.batch([
   this.sql('DELETE FROM setup_tokens WHERE user_id=?',target.id),
   this.sql("DELETE FROM sessions WHERE user_id=? AND purpose='setup'",target.id),
   this.sql('INSERT INTO setup_tokens(token_hash,user_id,password_rev,expires_at) VALUES(?,?,?,?)',await digest(token),target.id,target.password_rev,now()+48*3600),
   this.audit(u,data.reset?'login.reset_link':'login.invitation',{email:address},data.companyId||null)
  ]);
  return {link:this.env.APP_ORIGIN+'/catering/#setup_token='+token};
 }
 async accessRequest(u,name){const at=stamp(),requestId=uuid();await this.run(`INSERT INTO access_requests(id,user_id,email,company_name,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,company_name) DO UPDATE SET status=CASE WHEN status='approved' THEN status ELSE 'pending' END,updated_at=excluded.updated_at`,requestId,u.id,u.email,name,at,at);return {id:requestId,status:'pending'};}
 companyStatements(u,companyId,name,address=''){
  const at=stamp(),statements=[this.sql('INSERT INTO companies(id,name,created_at) VALUES(?,?,?)',companyId,name,at),this.sql('INSERT INTO documents(company_id,updated_at) VALUES(?,?)',companyId,at),this.audit(u,'company.created',{name},companyId)];
  if(address)statements.push(this.sql("INSERT INTO members(company_id,email,role,status,created_at) VALUES(?,?,'admin','active',?)",companyId,address,at));return statements;
 }
 async rpc(u,name,p){
  if(name==='catering_session'){
   const companies=u.is_owner?await this.all("SELECT id,name,status,'admin' AS role FROM companies ORDER BY name"):await this.all("SELECT c.id,c.name,c.status,m.role FROM companies c JOIN members m ON m.company_id=c.id WHERE c.status='active' AND m.email=? AND m.status='active' ORDER BY c.name",u.email);
   return {userId:u.id,email:u.email,isAdmin:!!u.is_owner,companies};
  }
  if(name==='catering_request_access')return this.accessRequest(u,text(p.p_company_name,'a company name'));
  if(name==='catering_commit')return this.commit(u,p);
  this.owner(u);
  if(name==='catering_admin_create_company'){const companyId=uuid(),requested=p.p_owner_email?email(p.p_owner_email):'',address=requested?((await this.accountForEmail(requested))?.email||requested):'';await this.batch(this.companyStatements(u,companyId,text(p.p_name,'a company name'),address));return companyId;}
  if(name==='catering_admin_save_member'){
   const company=id(p.p_company),requested=email(p.p_email),address=(await this.accountForEmail(requested))?.email||requested,role=choice(p.p_role,['admin','staff','viewer']),status=choice(p.p_status,['active','disabled']);
   if(!await this.one('SELECT id FROM companies WHERE id=?',company))fail('Company not found.',404);
   await this.batch([this.sql(`INSERT INTO members(company_id,email,user_id,role,status,created_at) VALUES(?,?,(SELECT id FROM users WHERE email=?),?,?,?) ON CONFLICT(company_id,email) DO UPDATE SET user_id=excluded.user_id,role=excluded.role,status=excluded.status`,company,address,address,role,status,stamp()),this.audit(u,'member.updated',{email:address,role,status},company)]);return null;
  }
  if(name==='catering_admin_approve_request'){
   const r=await this.one("SELECT * FROM access_requests WHERE id=? AND status='pending'",id(p.p_request));if(!r)fail('This access request is no longer pending.',409);
   const role=choice(p.p_role||'admin',['admin','staff','viewer']),company=p.p_company?id(p.p_company):uuid(),statements=[];
   if(p.p_company){if(!await this.one("SELECT id FROM companies WHERE id=? AND status='active'",company))fail('Select an active company.');}
   else statements.push(...this.companyStatements(u,company,r.company_name));
   statements.push(this.sql(`INSERT INTO members(company_id,email,user_id,role,status,created_at) VALUES(?,?,?,?,'active',?) ON CONFLICT(company_id,email) DO UPDATE SET user_id=excluded.user_id,role=excluded.role,status='active'`,company,r.email,r.user_id,role,stamp()),this.sql("UPDATE access_requests SET status='approved',company_id=?,updated_at=? WHERE id=? AND status='pending'",company,stamp(),r.id),this.audit(u,'request.approved',{request:r.id,email:r.email,role},company));
   await this.batch(statements);return company;
  }
  if(name==='catering_admin_decline_request'){await this.batch([this.sql("UPDATE access_requests SET status='declined',updated_at=? WHERE id=? AND status='pending'",stamp(),id(p.p_request)),this.audit(u,'request.declined',{request:p.p_request})]);return null;}
  if(name==='catering_admin_company_status'){const company=id(p.p_company),status=choice(p.p_status,['active','suspended']);await this.batch([this.sql('UPDATE companies SET status=? WHERE id=?',status,company),this.audit(u,'company.status',{status},company)]);return null;}
  if(name==='catering_sms_configure')fail('Live texting is not connected. The text preview is available without a phone number.',503);
  fail('Unknown operation.',404);
 }
 async document(company,metadata=false){
  const row=await this.one('SELECT revision,has_data,updated_at FROM documents WHERE company_id=?',company);if(!row)fail('Company document not found.',404);
  if(metadata)return {revision:row.revision};
  const chunks=row.has_data?await this.all('SELECT part FROM document_chunks WHERE company_id=? AND revision=? ORDER BY n',company,row.revision):[];
  return {revision:row.revision,data:row.has_data?JSON.parse(chunks.map(c=>c.part).join('')):null,updated_at:row.updated_at};
 }
 async commit(u,p){
  const company=id(p.p_company),operation=id(p.p_operation);await this.permission(u,company,true);
  if(!Number.isSafeInteger(p.p_expected_revision)||p.p_expected_revision<0)fail('Invalid company revision.');
  let serialized;try{serialized=stableJSON(p.p_data);}catch{fail('Invalid company document.');}
  const hash=await digest(serialized),previous=await this.one('SELECT revision,body_hash FROM commits WHERE company_id=? AND operation_id=?',company,operation);
  if(previous){if(previous.body_hash!==hash)fail('This operation identifier was used for different data.',409);return {revision:previous.revision,idempotent:true};}
  if(p.p_client_version!==3)fail('Refresh Simcha King to review offline changes before saving. Your pending changes remain on this device.',426,'client_update_required');
  const current=await this.document(company);if(current.revision!==p.p_expected_revision)return {conflict:true,revision:current.revision,data:current.data};
  let clean;try{clean=validateDocument(p.p_data,current.data);}catch(error){fail(error.message);}
  if(clean.events.some(e=>e.sourceSmsRequestId))fail('Live text requests are not connected. A booking cannot link to an unverified request.');
  serialized=JSON.stringify(clean);if(new TextEncoder().encode(serialized).length>MAX_BYTES-20000)fail('This company file exceeds the 8 MB sync limit. Export a backup and contact the administrator.',413);
  const parts=[];for(let start=0;start<serialized.length;){let end=Math.min(start+120000,serialized.length);if(end<serialized.length&&/[\uD800-\uDBFF]/.test(serialized[end-1]))end--;parts.push(serialized.slice(start,end));start=end;}
  const revision=current.revision+1,at=stamp(),statements=[
   this.sql('INSERT INTO commits(company_id,operation_id,revision,body_hash,created_at) SELECT ?,?,?,?,? FROM documents WHERE company_id=? AND revision=? ON CONFLICT DO NOTHING',company,operation,revision,hash,at,company,current.revision),
   this.sql('UPDATE documents SET revision=?,has_data=1,last_operation=?,updated_at=?,updated_by=? WHERE company_id=? AND revision=? AND EXISTS(SELECT 1 FROM commits WHERE company_id=? AND operation_id=? AND body_hash=? AND revision=?)',revision,operation,at,u.id,company,current.revision,company,operation,hash,revision)
  ];
  for(let start=0;start<parts.length;start+=40){const slice=parts.slice(start,start+40),values=slice.map(()=>'(?,?)').join(',');statements.push(this.sql(`WITH pieces(n,part) AS(VALUES ${values}) INSERT INTO document_chunks(company_id,revision,n,part) SELECT ?,?,n,part FROM pieces WHERE EXISTS(SELECT 1 FROM documents WHERE company_id=? AND revision=? AND last_operation=?) ON CONFLICT DO NOTHING`,...slice.flatMap((part,i)=>[start+i,part]),company,revision,company,revision,operation));}
  let offlineReview=null;if(p.p_offline_review){const r=p.p_offline_review;if(!r||typeof r!=='object'||!Number.isInteger(r.changes)||r.changes<0||r.changes>200000||!Number.isInteger(r.possibleDuplicates)||r.possibleDuplicates<0||r.possibleDuplicates>200000||typeof r.createdAt!=='string'||r.createdAt.length>40)fail('Invalid offline review summary.');offlineReview={id:id(r.id),createdAt:r.createdAt,approvedAt:at,changes:r.changes,possibleDuplicates:r.possibleDuplicates};}
  statements.push(this.sql('DELETE FROM document_chunks WHERE company_id=? AND revision<>? AND EXISTS(SELECT 1 FROM documents WHERE company_id=? AND revision=? AND last_operation=?)',company,revision,company,revision,operation),this.sql("INSERT INTO audit(company_id,actor_id,action,detail,created_at,operation_id) SELECT ?,?,'records.saved',?,?,? WHERE EXISTS(SELECT 1 FROM documents WHERE company_id=? AND revision=? AND last_operation=?) ON CONFLICT DO NOTHING",company,u.id,JSON.stringify({revision,operation,...(offlineReview?{offlineReview}:{})}),at,operation,company,revision,operation));
  await this.batch(statements);
  const receipt=await this.one('SELECT revision,body_hash FROM commits WHERE company_id=? AND operation_id=?',company,operation);
  if(!receipt){const fresh=await this.document(company);return {conflict:true,revision:fresh.revision,data:fresh.data};}
  if(receipt.body_hash!==hash)fail('This operation identifier was used for different data.',409);return {revision:receipt.revision,updatedAt:at};
 }
 async rows(u,table,url){
  const query=url.searchParams;
  if(table==='catering_documents'){
   const filter=query.get('company_id');if(!filter?.startsWith('eq.'))fail('Select a company.');const company=id(filter.slice(3));await this.permission(u,company);
   const select=query.get('select');if(!['revision','revision,data,updated_at'].includes(select))fail('Unsupported document fields.');return [await this.document(company,select==='revision')];
  }
  if(table==='catering_access_requests'){
   const rows=u.is_owner?await this.all('SELECT * FROM access_requests ORDER BY created_at'):await this.all('SELECT * FROM access_requests WHERE user_id=? ORDER BY created_at',u.id);
   return rows.filter(r=>!query.has('status')||query.get('status')==='eq.'+r.status);
  }
  if(table==='catering_members')return u.is_owner?this.all('SELECT m.*,CASE WHEN u.active=1 THEN 1 ELSE 0 END AS login_ready,(SELECT count(*) FROM login_aliases a WHERE a.user_id=u.id) AS alternate_emails FROM members m LEFT JOIN users u ON u.email=m.email ORDER BY m.email'):this.all('SELECT company_id,email,user_id,role,status,created_at FROM members WHERE email=?',u.email);
  if(['catering_sms_channels','catering_sms_requests','catering_sms_outbox','catering_sms_messages'].includes(table)){
   // No provider or public webhook is active. The offline conversation preview
   // continues to work, but these endpoints never pretend to receive/send texts.
   const company=query.get('company_id');if(company){if(!company.startsWith('eq.'))fail('Invalid company filter.');await this.permission(u,company.slice(3));}return [];
  }
  fail('Unknown table.',404);
 }
}
