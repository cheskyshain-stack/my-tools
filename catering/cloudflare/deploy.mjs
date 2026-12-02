// One-time deployment into the owner's Cloudflare account. Secrets stay local.
// Refuse collisions instead of taking over existing Workers, databases or DNS.
import {readFileSync,writeFileSync,mkdirSync,existsSync,unlinkSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {cloudflareCredential} from './cli-auth.mjs';

const root=fileURLToPath(new URL('.',import.meta.url)),privateDir=resolve(root,'.wrangler/deployment'),wranglerEntry=resolve(root,'node_modules/wrangler/bin/wrangler.js');
const args=process.argv.slice(2),value=name=>{const i=args.indexOf(name);return i<0?'':args[i+1]||'';};
const apiHost=value('--api-host')||'simcha-api.cjaffa.com';
const workerName='simcha-king-api',databaseName='simcha-king';
const address=process.env.SIMCHA_OWNER_EMAIL?.trim().toLowerCase();
const token=cloudflareCredential({wrangler:wranglerEntry,cwd:root});
const abort=message=>{throw Error(message);};
if(!address||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))abort('Set SIMCHA_OWNER_EMAIL privately to the approved website administrator email.');
if(!/^[a-z0-9-]+\.cjaffa\.com$/.test(apiHost)||['tools.cjaffa.com','www.cjaffa.com'].includes(apiHost))abort('Use a new, dedicated API hostname under cjaffa.com. The portal hostname is forbidden.');
mkdirSync(privateDir,{recursive:true,mode:0o700});
const manifestPath=resolve(privateDir,'deployment.json'),manifest=existsSync(manifestPath)?JSON.parse(readFileSync(manifestPath,'utf8')):{};
const save=()=>writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
async function api(path,method='GET',data,notFound=false){
 const response=await fetch('https://api.cloudflare.com/client/v4'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 const output=await response.json();if(notFound&&response.status===404)return null;
 if(!response.ok||!output.success)abort('Cloudflare rejected '+method+' '+path+' (HTTP '+response.status+'). Check the token permissions in Cloudflare. No credentials were printed.');return output.result;
}
const zones=await api('/zones?name=cjaffa.com&status=active');if(zones.length!==1)abort('Cannot identify the active cjaffa.com zone. Add Zone Read permission for this zone.');
const zone=zones[0],account=zone.account.id;
if(process.env.CLOUDFLARE_ACCOUNT_ID&&process.env.CLOUDFLARE_ACCOUNT_ID!==account)abort('The supplied account ID does not own the website zone.');
if(manifest.account&&manifest.account!==account)abort('This private deployment manifest belongs to another Cloudflare account.');
if(manifest.apiHost&&manifest.apiHost!==apiHost)abort('This private deployment manifest uses another API hostname.');
const domains=await api('/accounts/'+account+'/workers/domains'),domainsAtHost=domains.filter(d=>d.hostname===apiHost);
const existing=await api('/accounts/'+account+'/workers/services/'+workerName,'GET',undefined,true);
if(existing&&!manifest.workerCreated)abort('A Worker named '+workerName+' already exists. Inspect it before adopting or changing it.');
if(domainsAtHost.some(d=>d.service!==workerName)||(!manifest.workerCreated&&domainsAtHost.length))abort('The API hostname is already assigned to a Worker. No Worker domains were changed.');
const databases=await api('/accounts/'+account+'/d1/database?per_page=100');
const named=databases.filter(d=>d.name===databaseName);
if(named.length>1)abort('More than one matching database requires review.');
if(named.length&&!manifest.databaseId)abort('A database named '+databaseName+' already exists. No existing database was changed.');
if(manifest.databaseId&&(!named.length||named[0].uuid!==manifest.databaseId))abort('The saved database does not match this account.');
// Worker/database collision checks precede the first mutation. Cloudflare checks
// DNS conflicts atomically below, with both overwrite options explicitly false.
Object.assign(manifest,{account,apiHost});save();
if(!manifest.databaseId){const created=await api('/accounts/'+account+'/d1/database','POST',{name:databaseName});manifest.databaseId=created.uuid;save();console.log('Created the dedicated Simcha King database.');}
const config=JSON.parse(readFileSync(resolve(root,'wrangler.jsonc'),'utf8'));
Object.assign(config,{account_id:account,main:resolve(root,'worker.js')});
config.d1_databases[0].database_id=manifest.databaseId;config.d1_databases[0].migrations_dir=resolve(root,'migrations');
const configPath=resolve(privateDir,'wrangler.json');writeFileSync(configPath,JSON.stringify(config,null,2)+'\n',{mode:0o600});
function wrangler(command,input){const result=spawnSync(process.execPath,[wranglerEntry,...command,'--config',configPath],{cwd:root,env:{...process.env,CLOUDFLARE_ACCOUNT_ID:account,WRANGLER_SEND_METRICS:'false'},input,encoding:'utf8',maxBuffer:4*1024*1024});
 if(result.status!==0){writeFileSync(resolve(privateDir,'last-wrangler.log'),(result.stdout||'')+(result.stderr||''),{mode:0o600});abort('Wrangler could not complete '+command[0]+'. Its diagnostic output is saved privately in .wrangler/deployment/last-wrangler.log. Review it before retrying. No secrets were printed.');}
}
wrangler(['d1','migrations','apply',databaseName,'--remote']);console.log('Applied the D1 schema.');
const secretPath=resolve(privateDir,'secrets.json'),keyPath=resolve(privateDir,'bootstrap-key.txt');
const setupKey=existsSync(keyPath)?readFileSync(keyPath,'utf8').trim():randomBytes(32).toString('hex');
writeFileSync(keyPath,setupKey+'\n',{mode:0o600});
writeFileSync(secretPath,JSON.stringify({OWNER_EMAIL:address,OWNER_SETUP_KEY:setupKey}),{mode:0o600});
// Persist ownership before upload so an interrupted first deployment can be resumed.
manifest.workerCreated=true;save();
try{wrangler(['deploy','--secrets-file',secretPath]);}finally{if(existsSync(secretPath))unlinkSync(secretPath);}
// Wrangler's non-interactive domain publishing can overwrite existing DNS. Attach
// explicitly with the API instead, so neither DNS nor another origin is replaced.
await api('/accounts/'+account+'/workers/scripts/'+workerName+'/domains/records','PUT',{
 override_scope:false,override_existing_origin:false,override_existing_dns_record:false,
 origins:[{hostname:apiHost,zone_id:zone.id,previews_enabled:false}]
});
console.log('Deployed the API on https://'+apiHost+'.');
const health=await fetch('https://'+apiHost+'/api/health');if(!health.ok)abort('The dedicated API hostname is not ready yet. Leave the frontend URL empty until HTTPS health checks pass.');
if(!manifest.ownerBootstrapped){
 const response=await fetch('https://'+apiHost+'/api/bootstrap',{method:'POST',headers:{'X-Setup-Key':setupKey}});
 if(!response.ok)abort('Owner activation was not completed. Do not enable the frontend until the private setup link is available.');
 const result=await response.json();writeFileSync(resolve(privateDir,'owner-activation.txt'),result.link+'\n',{mode:0o600});manifest.ownerBootstrapped=true;save();
}
console.log('Owner activation is ready in the private .wrangler/deployment/owner-activation.txt file.');
console.log('Keep cloud-config.js disabled until production cookie, company-isolation and two-device tests pass.');
console.log('Then set its public URL to https://'+apiHost+'/api, bump the catering service-worker cache and publish the frontend.');
