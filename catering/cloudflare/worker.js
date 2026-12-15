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
function names(env){return local(env)?{session:'sk_session',csrf:'sk_csrf',registration:'sk_registration'}:{session:'__Host-sk_session',csrf:'__Host-sk_csrf',registration:'__Host-sk_registration'};}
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
  return json(this.session(u,purpose),200,[setCookie(this.env,names(this.env).session,raw,expires),...(purpose==='login'?[setCookie(this.env,names(this.env).registration,'',0)]:[])]);
 }
 async handle(req){let actor=null,company=null,route='';try{
  const url=new URL(req.url),path=url.pathname.replace(/^\/api\/?/,'').replace(/\/$/,'');
  route=path.slice(0,160);
  if(path==='health'&&req.method==='GET'){await this.one('SELECT 1 AS ready');return json({service:'Simcha King',ready:true,clientVersion:2});}
  if(path==='bootstrap'&&req.method==='POST')return await this.bootstrap(req);
  if(!['GET','POST','PUT'].includes(req.method))fail('Method not allowed.',405);
  if(req.method!=='GET'){
   const value=cookie(req,names(this.env).csrf),header=req.headers.get('X-CSRFToken');
   if(req.headers.get('Origin')!==this.env.APP_ORIGIN||!/^[a-f0-9]{64}$/.test(value)||!equal(value,header))fail('Refresh this page and try again.',403,'csrf_failed');
  }
  if(path.startsWith('auth/v1/'))return await this.auth(req,path.slice(8),url);
  const u=await this.user(req);actor=u;
  if(path.startsWith('rest/v1/rpc/')&&req.method==='POST'){const data=await body(req);company=typeof data.p_company==='string'&&/^[0-9a-f-]{36}$/i.test(data.p_company)?data.p_company:null;return json(await this.rpc(u,path.slice(12),data));}
  if(path==='functions/v1/catering-invite'&&req.method==='POST')return json(await this.invite(u,await body(req)));
  if(path==='functions/v1/catering-sms-send'&&req.method==='POST')fail('Live texting is not connected. No text was sent.',503);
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
  if(route==='registration'&&req.method==='GET')return json(await this.registrationStatus(req));
  if(route==='logout'&&req.method==='POST'){
   const value=cookie(req,names(this.env).session);if(value)await this.run('DELETE FROM sessions WHERE token_hash=?',await digest(value));
   return json({},200,[setCookie(this.env,names(this.env).session,'',0)]);
  }
  if(req.method!=='POST'&&!(route==='user'&&req.method==='PUT'))fail('Method not allowed.',405);
  const data=await body(req);
  if(route==='register')return this.register(req,data);
  if(route==='registration-verify')return this.verifyRegistration(req,data);
  if(route==='registration-resend')return this.resendRegistration(req);
  if(route==='registration-cancel'){
   const token=cookie(req,names(this.env).registration);
   if(/^[a-f0-9]{64}$/.test(token))await this.run("UPDATE login_registrations SET status='cancelled',password_hash=NULL,password_salt=NULL,code_hash=NULL,verified_at=? WHERE token_hash=? AND status='pending'",stamp(),await digest(token));
   return json({},200,[setCookie(this.env,names(this.env).registration,'',0)]);
  }
  if(route==='signup'){
   const address=email(data.email),company=text(data.companyName,'a company name');await this.limit(req,'signup',address,3,3600);
   if(address!==this.env.OWNER_EMAIL?.trim().toLowerCase()){
    const at=stamp(),userId=uuid();await this.run('INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',userId,address,at);
    const u=await this.one('SELECT id,active FROM users WHERE email=?',address);
    await this.run(`INSERT INTO access_requests(id,user_id,email,company_name,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,company_name) DO UPDATE SET status=CASE WHEN status='approved' THEN status ELSE 'pending' END,updated_at=excluded.updated_at`,uuid(),u.id,address,company,at,at);
   }
   return json({message:'Your request was submitted for administrator approval. Once your email is approved, use Create my login on the website to choose your password.'});
  }
  if(route==='recover'){
   const address=email(data.email);await this.limit(req,'recover',address,3,3600);
   const u=await this.one('SELECT id FROM users WHERE email=? AND active=1',address);
   if(u)await this.run('INSERT INTO reset_requests(user_id,requested_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET requested_at=excluded.requested_at',u.id,stamp());
   return json({message:'If this login exists, the administrator can create a private password reset link. Contact the administrator to receive it.'});
  }
  if(route==='token'&&url.searchParams.get('grant_type')==='refresh_token'){
   const u=await this.user(req,true);if(u.purpose==='setup')return json(this.session(u,'setup'));
   await this.run('UPDATE sessions SET expires_at=? WHERE token_hash=?',now()+SESSION_SECONDS,u.token_hash);
   return json(this.session(u),200,[setCookie(this.env,names(this.env).session,cookie(req,names(this.env).session),SESSION_SECONDS)]);
  }
  if(route==='token'&&url.searchParams.get('grant_type')==='password'){
   const address=email(data.email);if(typeof data.password!=='string'||data.password.length>256)fail('Email or password is incorrect.',401);
   await this.limit(req,'login',address,10,900);
   const u=await this.one('SELECT * FROM users WHERE email=?',address),salt=u?.password_salt||'00'.repeat(32);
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
    this.sql("UPDATE login_registrations SET status='cancelled',password_hash=NULL,password_salt=NULL,code_hash=NULL,verified_at=? WHERE user_id=? AND status='pending' AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)",stamp(),u.id,u.id,operation),
    this.sql('UPDATE members SET user_id=? WHERE email=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',u.id,u.email,u.id,operation),
    this.audit(u,'password.updated')
   ]);
   const fresh=await this.one('SELECT * FROM users WHERE id=? AND password_op=?',u.id,operation);if(!fresh)fail('This password setup session has expired.',401);
   return json(this.session(fresh),200,[setCookie(this.env,names(this.env).session,raw,SESSION_SECONDS)]);
  }
  fail('Endpoint not found.',404);
 }
 async registrationRow(req){
  const token=cookie(req,names(this.env).registration);if(!/^[a-f0-9]{64}$/.test(token))return null;
  return this.one('SELECT r.*,u.email,u.active,u.is_owner,u.password_rev AS current_rev FROM login_registrations r JOIN users u ON u.id=r.user_id WHERE r.token_hash=? AND r.expires_at>?',await digest(token),now());
 }
 async registrationStatus(req){
  const row=await this.registrationRow(req);return row?{id:row.id,status:row.status,email:row.email,expiresAt:row.expires_at}:{status:'none'};
 }
 async registrationEligible(address){
  if(address===this.env.OWNER_EMAIL?.trim().toLowerCase())return false;
  const member=await this.one("SELECT m.email FROM members m JOIN companies c ON c.id=m.company_id WHERE m.email=? AND m.status='active' AND c.status='active'",address);
  return !!member;
 }
 async sendRegistrationCode(address,code){
  if(!this.env.EMAIL?.send||!this.env.EMAIL_FROM)fail('Email verification is not connected yet. Ask the website administrator to finish email setup, or use a private login invitation.',503,'email_unavailable');
  try{
   const result=await this.env.EMAIL.send({to:address,from:this.env.EMAIL_FROM,subject:'Your Simcha King verification code',text:'Your Simcha King verification code is '+code.slice(0,4)+'-'+code.slice(4)+'. Enter it on the website where you chose your password. This code expires in 15 minutes. If you did not request this login, ignore this email. Your password is never included in email.'});
   if(!result?.messageId)fail('Email verification could not be sent. Try again or contact the website administrator.',503);
  }catch{fail('Email verification could not be sent. Your login has not been activated. Try again or contact the website administrator.',503,'email_unavailable');}
 }
 async register(req,data){
  const address=email(data.email);await this.limit(req,'register',address,5,3600);
  if(typeof data.password!=='string'||data.password.length<12||data.password.length>256)fail('Choose a password between 12 and 256 characters.');
  if(!await this.registrationEligible(address))fail('This email is not ready for first-time setup. Sign in if you already have a password, or ask the administrator to approve your email.',403);
  if(!this.env.EMAIL?.send||!this.env.EMAIL_FROM)fail('Email verification is not connected yet. Ask the website administrator to finish email setup, or use a private login invitation.',503,'email_unavailable');
  await this.run('INSERT INTO users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',uuid(),address,stamp());
  const target=await this.one('SELECT id,active,is_owner,password_rev FROM users WHERE email=?',address);
  if(target.active||target.is_owner)fail('This email is not ready for first-time setup. Sign in if you already have a password, or request a password reset.',403);
  await this.run('DELETE FROM login_registrations WHERE expires_at<=?',now());
  await this.limit(req,'registration-email',address,5,3600);
  const request=uuid(),salt=random(),hash=await derive(data.password,salt),token=random(),tokenHash=await digest(token),code=random().slice(0,8).toUpperCase(),at=stamp(),expires=now()+900;
  await this.run('INSERT INTO login_registrations(id,user_id,token_hash,code_hash,password_hash,password_salt,password_rev,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)',request,target.id,tokenHash,await digest(tokenHash+':'+code),hash,salt,target.password_rev,expires,at);
  try{await this.sendRegistrationCode(address,code);}catch(error){await this.run("UPDATE login_registrations SET status='cancelled',password_hash=NULL,password_salt=NULL,code_hash=NULL WHERE id=?",request);throw error;}
  await this.run('INSERT INTO audit(actor_id,action,detail,created_at) VALUES(?,?,?,?)',target.id,'login.verification_requested',JSON.stringify({email:address}),at);
  return json({id:request,status:'pending',email:address,expiresAt:expires},201,[setCookie(this.env,names(this.env).registration,token,900)]);
 }
 async resendRegistration(req){
  const row=await this.registrationRow(req);if(!row||row.status!=='pending'||row.active||row.is_owner||!await this.registrationEligible(row.email))fail('Start first-time setup again to request a new code.',409);
  await this.limit(req,'registration-resend',row.id,1,60);await this.limit(req,'registration-email',row.email,5,3600);
  const code=random().slice(0,8).toUpperCase();
  await this.run('UPDATE login_registrations SET code_hash=?,attempts=0 WHERE id=?',await digest(row.token_hash+':'+code),row.id);
  try{await this.sendRegistrationCode(row.email,code);}catch(error){await this.run("UPDATE login_registrations SET status='cancelled',password_hash=NULL,password_salt=NULL,code_hash=NULL WHERE id=?",row.id);throw error;}
  return json({message:'A new verification code was sent. Older codes no longer work.'});
 }
 async verifyRegistration(req,data){
  const row=await this.registrationRow(req);
  if(!row||row.status!=='pending'||row.active||row.is_owner||row.current_rev!==row.password_rev)fail('This setup is expired or already completed. Start again or sign in.',409);
  await this.limit(req,'registration-verify',row.id,10,900);
  const code=String(data.code||'').replace(/[\s-]/g,'').toUpperCase(),attempts=row.attempts+1;
  await this.run('UPDATE login_registrations SET attempts=? WHERE id=?',attempts,row.id);
  if(attempts>5||code.length!==8||!equal(await digest(row.token_hash+':'+code),row.code_hash)){
   if(attempts>=5){await this.run("UPDATE login_registrations SET status='cancelled',password_hash=NULL,password_salt=NULL,code_hash=NULL WHERE id=?",row.id);fail('Too many incorrect codes. Start first-time setup again.',429);}
   fail('The verification code is incorrect. Check the email and try again.');
  }
  if(!await this.registrationEligible(row.email))fail('Company access is no longer approved. Contact the administrator.',403);
  const operation=uuid(),at=stamp();
  await this.batch([
   this.sql('UPDATE users SET password_hash=?,password_salt=?,password_rev=password_rev+1,password_op=?,active=1,verified_at=COALESCE(verified_at,?) WHERE id=? AND active=0 AND is_owner=0 AND password_rev=?',row.password_hash,row.password_salt,operation,at,row.user_id,row.password_rev),
   this.sql("UPDATE login_registrations SET status=CASE WHEN id=? THEN 'verified' ELSE 'cancelled' END,password_hash=NULL,password_salt=NULL,code_hash=NULL,verified_at=? WHERE user_id=? AND status='pending' AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)",row.id,at,row.user_id,row.user_id,operation),
   this.sql('DELETE FROM setup_tokens WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',row.user_id,row.user_id,operation),
   this.sql('DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',row.user_id,row.user_id,operation),
   this.sql('UPDATE members SET user_id=? WHERE email=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_op=?)',row.user_id,row.email,row.user_id,operation),
   this.sql("INSERT INTO audit(actor_id,action,detail,created_at) SELECT id,'login.email_verified',?,? FROM users WHERE id=? AND password_op=?",JSON.stringify({email:row.email}),at,row.user_id,operation)
  ]);
  const fresh=await this.one('SELECT * FROM users WHERE id=? AND password_op=?',row.user_id,operation);if(!fresh)fail('This login changed. Sign in or restart setup.',409);
  return this.newSession(fresh);
 }
 async invite(u,data){
  this.owner(u);const address=email(data.email);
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
  if(name==='catering_admin_allow_email'){
   const company=id(p.p_company),address=email(p.p_email),c=await this.one("SELECT id,name FROM companies WHERE id=? AND status='active'",company);if(!c)fail('Select an active company.');
   await this.batch([this.sql("INSERT INTO members(company_id,email,user_id,role,status,created_at) VALUES(?,?,(SELECT id FROM users WHERE email=?),'staff','active',?) ON CONFLICT(company_id,email) DO UPDATE SET user_id=excluded.user_id,status='active'",company,address,address,stamp()),this.sql("UPDATE access_requests SET status='approved',company_id=?,updated_at=? WHERE email=? AND company_name=? AND status='pending'",company,stamp(),address,c.name),this.audit(u,'member.email_approved',{email:address},company)]);return null;
  }
  if(name==='catering_admin_create_company'){const companyId=uuid();await this.batch(this.companyStatements(u,companyId,text(p.p_name,'a company name'),p.p_owner_email?email(p.p_owner_email):''));return companyId;}
  if(name==='catering_admin_save_member'){
   const company=id(p.p_company),address=email(p.p_email),role=choice(p.p_role,['admin','staff','viewer']),status=choice(p.p_status,['active','disabled']);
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
  if(p.p_client_version!==2)fail('Refresh Simcha King to review offline changes before saving. Your pending changes remain on this device.',426,'client_update_required');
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
  if(table==='catering_members')return u.is_owner?this.all('SELECT m.*,CASE WHEN u.active=1 THEN 1 ELSE 0 END AS login_ready FROM members m LEFT JOIN users u ON u.email=m.email ORDER BY m.email'):this.all('SELECT company_id,email,user_id,role,status,created_at FROM members WHERE email=?',u.email);
  if(['catering_sms_channels','catering_sms_requests','catering_sms_outbox','catering_sms_messages'].includes(table)){
   // No provider or public webhook is active. The offline conversation preview
   // continues to work, but these endpoints never pretend to receive/send texts.
   const company=query.get('company_id');if(company){if(!company.startsWith('eq.'))fail('Invalid company filter.');await this.permission(u,company.slice(3));}return [];
  }
  fail('Unknown table.',404);
 }
}
