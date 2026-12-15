import {readFileSync} from 'node:fs';
import {Log,LogLevel} from 'miniflare';

// Capture the official local email simulator's saved messages. Nothing is sent.
export function emailSimulation(allowed){
 const emails=[],seen=new Set(),log=new Log(LogLevel.NONE);let output='';
 const capture=chunk=>{
  output+=String(chunk).replace(/\u001b\[[0-9;]*m/g,'');
  for(const match of output.matchAll(/Text:\s+([^\r\n]+\.txt)/g)){
   const path=match[1].trim();if(seen.has(path))continue;
   const before=output.slice(0,match.index),to=[...before.matchAll(/To:\s+([^\r\n]+)/g)].at(-1)?.[1]?.trim();
   emails.push({to,text:readFileSync(path,'utf8')});seen.add(path);
  }
 };
 const email={send_email:[{name:'EMAIL',...(allowed?{allowed_destination_addresses:allowed}:{})}]};
 const handleRuntimeStdio=(stdout,stderr)=>{stdout.on('data',capture);stderr.on('data',capture);};
 return {emails,log,email,handleRuntimeStdio};
}

export async function emailedCode(messages,address){
 for(let i=0;i<50;i++){
  const message=messages.filter(m=>m.to===address).at(-1),found=message?.text.match(/code is ([A-F0-9]{4})-([A-F0-9]{4})/);
  if(found)return found[1]+found[2];await new Promise(resolve=>setTimeout(resolve,20));
 }
 throw Error('The local email simulator did not capture the verification code.');
}
