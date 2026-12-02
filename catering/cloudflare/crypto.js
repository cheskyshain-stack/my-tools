import {pbkdf2Async} from '@noble/hashes/pbkdf2.js';
import {sha256} from '@noble/hashes/sha2.js';
const encoder=new TextEncoder();
export const ITERATIONS=600000;
export const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));
export function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export async function derive(password,salt,{fallback=false}={}){
 const saltBytes=Uint8Array.from(salt.match(/../g)||[],v=>parseInt(v,16));
 if(!fallback){try{
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:saltBytes,iterations:ITERATIONS},key,256)));
 }catch(error){if(!/iteration|not supported/i.test(error.message))throw error;}}
 // Workerd versions with a native iteration cap still use the same algorithm/work factor.
 return hex(await pbkdf2Async(sha256,encoder.encode(password),saltBytes,{c:ITERATIONS,dkLen:32,asyncTick:10}));
}
