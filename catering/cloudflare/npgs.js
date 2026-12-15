// Only public product pages are read. The retailer's protected product API is not used.
export function npgsProductURL(value){
 if(typeof value!=='string'||value.length>1000)throw Error('Paste an NPGS product link.');
 const u=new URL(value);if(u.protocol!=='https:'||!['gonpgs.com','www.gonpgs.com'].includes(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||!/^\d{1,12}$/.test(u.searchParams.get('catalogProduct')||''))throw Error('Use an HTTPS NPGS product link containing catalogProduct.');
 return 'https://www.gonpgs.com/?catalogProduct='+u.searchParams.get('catalogProduct');
}
export function parseNpgsOffer(html,url,at=new Date().toISOString()){
 const canonical=npgsProductURL(url),objects=[];const visit=v=>{if(Array.isArray(v)){v.forEach(visit);return;}if(!v||typeof v!=='object')return;objects.push(v);if(v['@graph'])visit(v['@graph']);};
 for(const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{visit(JSON.parse(match[1]));}catch{}}
 const isType=(v,t)=>[v?.['@type']].flat().some(x=>x===t||x==='https://schema.org/'+t),matches=value=>{try{return npgsProductURL(value)===canonical;}catch{return false;}};
 const products=objects.filter(p=>isType(p,'Product')&&(matches(p.url)||matches(p['@id'])));if(products.length!==1)return null;
 const p=products[0],offers=[p.offers].flat().filter(o=>isType(o,'Offer')&&o.priceCurrency==='USD'&&(!o.url||matches(o.url)));
 if(offers.length!==1)return null;const o=offers[0],price=Number(o.price);if(o.price===null||o.price===undefined||o.price===''||!Number.isFinite(price)||price<0||price>1e8)return null;
 // A readable offer alone does not prove a sale or the package contents.
 return {at,source:'website',price,regularPrice:null,salePrice:null,saleStatus:'unknown',conditions:'Public website offer. Sale eligibility, availability and package contents require review.',validUntil:typeof o.priceValidUntil==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.priceValidUntil)?o.priceValidUntil:'',productName:typeof p.name==='string'?p.name.slice(0,300):'',currency:'USD'};
}
export async function checkNpgsPage(url,fetcher=fetch){
 const target=npgsProductURL(url),at=new Date().toISOString();let response;
 try{response=await fetcher(target,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html'}});}catch{return {at,status:'unavailable',message:'NPGS could not be reached. Your saved price has not changed.'};}
 if(!response.ok||!response.body||!response.headers.get('Content-Type')?.includes('text/html'))return {at,status:'unavailable',message:'NPGS did not provide a public product page. An authorized retailer connection may be needed.'};
 const reader=response.body.getReader(),chunks=[];let bytes=0;try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1500000){await reader.cancel();return {at,status:'unavailable',message:'The public page could not be read safely. Open the product to check its price.'};}chunks.push(value);}}catch{return {at,status:'unavailable',message:'The public product page did not finish loading. Try later.'};}
 const buffer=new Uint8Array(bytes);let offset=0;for(const c of chunks){buffer.set(c,offset);offset+=c.length;}const offer=parseNpgsOffer(new TextDecoder().decode(buffer),target,at);
 return offer?{at,status:'checked',message:'Public website offer found. Review the exact product, pack and sale conditions.',observation:offer}:{at,status:'connection-required',message:'NPGS loads prices separately and no readable public price was found. Open the product and record its price manually. Automatic checking needs an authorized retailer connection.'};
}
