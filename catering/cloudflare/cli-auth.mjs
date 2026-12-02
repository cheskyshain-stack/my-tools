import {spawnSync} from 'node:child_process';

// Capture Wrangler's documented credential command in memory. Never forward its
// stdout/stderr to a terminal, chat, file or application log.
export function cloudflareCredential({env=process.env,wrangler,cwd,run=spawnSync}={}){
 if(env.CLOUDFLARE_API_TOKEN)return env.CLOUDFLARE_API_TOKEN;
 const result=run(process.execPath,[wrangler,'auth','token','--json'],{cwd,env:{...env,WRANGLER_SEND_METRICS:'false'},encoding:'utf8',maxBuffer:1024*1024});
 if(result.status===0){try{const auth=JSON.parse(result.stdout);if(['oauth','api_token'].includes(auth.type)&&typeof auth.token==='string'&&auth.token)return auth.token;}catch{}}
 throw Error('Cloudflare sign-in is needed. In Codex Desktop, run the local Wrangler login command and complete Cloudflare sign-in in your browser. No manually created API token is required.');
}
