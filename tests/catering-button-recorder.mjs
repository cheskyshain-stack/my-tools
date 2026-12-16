import fs from 'node:fs';
const attached=new WeakSet();
// Opt-in UI audit: record button identifiers, never inputs, credentials or payloads.
export async function recordCateringButtons(context){
 const directory=process.env.CJ_CATERING_AUDIT_DIR;if(!directory||attached.has(context))return;attached.add(context);fs.mkdirSync(directory,{recursive:true});
 const file=directory+'/'+process.pid+'.jsonl',suite=(process.argv[1]||'browser').split('/').at(-1);
 await context.exposeBinding('__recordCateringButton',(_,row)=>fs.appendFileSync(file,JSON.stringify({suite,...row})+'\n'));
 await context.addInitScript(()=>{
  const seen=new Set();let timer;
  function detail(button){let screen='loading';try{screen=view;}catch{}const action=button.dataset.action||'',form=button.form?.id||'',value=button.dataset.tab||button.dataset.kind||button.dataset.guide||button.dataset.type||button.dataset.smsAction||button.dataset.status||button.dataset.mode||'';return {origin:location.origin,tag:button.tagName.toLowerCase(),action,view:button.dataset.view||'',area:button.dataset.workArea||'',form,control:button.id||'',type:button.type||'',variant:value,label:(button.getAttribute('aria-label')||button.innerText||'').replace(/\s+/g,' ').trim().slice(0,160),screen,disabled:button.disabled,width:innerWidth};}
  function emit(kind,button,extra={}){if(!location.pathname.startsWith('/catering/'))return;window.__recordCateringButton({kind,...detail(button),...extra}).catch(()=>{});}
  function scan(){if(!document.body)return;for(const b of document.querySelectorAll('button,a.btn,input[type=submit],input[type=button]')){if(!b.getClientRects().length||getComputedStyle(b).visibility==='hidden')continue;const row=detail(b),key=JSON.stringify(row);if(seen.has(key))continue;seen.add(key);emit('seen',b);}}
  document.addEventListener('click',e=>{const b=e.target.closest('button,a.btn,input[type=submit],input[type=button]');if(b)emit('click',b,{trusted:e.isTrusted});},true);
  document.addEventListener('submit',e=>{if(e.submitter)emit('submit',e.submitter,{trusted:e.isTrusted});},true);
  document.addEventListener('DOMContentLoaded',()=>{scan();new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,50);}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','open','class']});});
 });
}
