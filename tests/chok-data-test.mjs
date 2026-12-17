import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {hasParsha,hebrewDateExtended} from '../../zmanim-tool/js/hebrew-calendar.js';
import {excelSerial} from '../../zmanim-tool/js/zmanim/solar.js';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p)),hash=b=>createHash('sha256').update(b).digest('hex');
const tables={parshaChutz:JSON.parse(fs.readFileSync(new URL('../../zmanim-tool/data/parsha_chutz.json',import.meta.url))),parshaEY:JSON.parse(fs.readFileSync(new URL('../../zmanim-tool/data/parsha_ey.json',import.meta.url))),parshaNames:JSON.parse(fs.readFileSync(new URL('../../zmanim-tool/data/parsha_names.json',import.meta.url)))};
const schedule=json('chok/schedule.json'),sources=JSON.parse(zlib.gunzipSync(read('chok/sources/sheets.json.gz'))),sheets=new Map(sources.sheets.map(s=>[s.data.id,s.data]));
const published=new Map([2026,2027].flatMap(y=>json('chok/sources/hebcal-'+y+'.json').items).filter(i=>i.category==='parashat').map(i=>[i.date,i]));
assert.equal(sheets.size,378);assert.equal(schedule.entries.length,377);assert.equal(schedule.region,'Diaspora');
const normalize=s=>s.replace(/[\s־–\-׳״'".,]/g,'').replaceAll('ו','').replaceAll('י','');
for(const [i,e]of schedule.entries.entries()){
 assert.equal(e.date,new Date(Date.UTC(2026,11,1+i,12)).toISOString().slice(0,10));
 const d=new Date(e.date+'T12:00Z'),hd=hebrewDateExtended(excelSerial(d),true);assert.equal(e.hebrewDay,hd.dayOfMonth);assert.equal(e.hebrewYear,hd.year);
 const sat=new Date(d);sat.setUTCDate(d.getUTCDate()+6-d.getUTCDay());assert.equal(e.saturday,sat.toISOString().slice(0,10));
 const independent=hasParsha(excelSerial(sat),{inIsrael:false,english:false,useGregorianBefore1582:true},tables);assert.equal(normalize(e.heParsha),normalize(independent),'Independent weekly calendar '+e.date);
 if(e.kind==='reading'){
  assert(published.has(e.saturday));assert(d.getUTCDay()<6);assert.equal(e.sheetIds.length,e.tags.length*(d.getUTCDay()===4?2:1));
  for(const sid of e.sheetIds){const s=sheets.get(sid);assert(e.tags.includes(s.topics[0].asTyped));assert(s.title.endsWith(e.dayName)||d.getUTCDay()===4&&s.title.endsWith('ליל שישי'));}
 }else assert.equal(e.sheetIds.length,0);
}
const byDate=new Map(schedule.entries.map(e=>[e.date,e]));
assert.deepEqual(byDate.get('2026-12-01').sheetIds,[389781]);
assert.deepEqual(byDate.get('2026-12-17').sheetIds,[389793,389792]);
assert.deepEqual(byDate.get('2026-12-18').sheetIds,[389791]);
assert.equal(byDate.get('2026-12-19').kind,'shabbos');assert.equal(byDate.get('2027-04-22').kind,'holiday');
assert.deepEqual(byDate.get('2027-07-11').sheetIds,[389993,390000]);
const hcat=json('chok/texts/index.json'),ecat=json('chok/english/index.json'),html=read('chok/index.html').toString();
for(const [folder,catalog,id]of [['texts',hcat,'text-catalog'],['english',ecat,'english-catalog']]){
 assert.deepEqual(JSON.parse(html.match(new RegExp('<script type="application/json" id="'+id+'">([\\s\\S]*?)</script>'))[1]),catalog);
 assert.equal(Object.keys(catalog.files).length,schedule.entries.filter(e=>e.kind==='reading').length);
 for(const [date,file]of Object.entries(catalog.files)){
  const raw=read('chok/'+folder+'/'+date+'.json');assert.equal(raw.length,file.bytes);assert.equal(hash(raw),file.sha256);const d=JSON.parse(raw);assert.equal(d.readingKey,date);assert.equal(d.english,byDate.get(date).english);assert.deepEqual(d.assignedRefs,file.refs);assert.equal(new Set(file.refs).size,file.refs.length);assert.equal(d.units.length,file.units);assert.equal(d.units.reduce((n,u)=>n+u.segments.length,0),file.segments);
  for(const [i,u]of d.units.entries()){
   assert.equal(u.versionTitle,file.versions[i]);assert.equal(u.license,file.licenses[i]);assert(file.refs.includes(u.ref));const [sid,node]=u.ref.match(/^Chok (\d+):(\d+T?)$/).slice(1);assert(byDate.get(date).sheetIds.includes(Number(sid)));assert(sheets.get(Number(sid)).sources.some(s=>String(s.node)===node.replace('T','')));assert(u.segments.every(s=>Number.isInteger(s.n)&&typeof s.text==='string'));
  }
 }
}
const day=json('chok/texts/2026-12-01.json');assert(day.units.some(u=>u.sourceRef==='Genesis 37:11-15'));assert(day.units.some(u=>u.sourceRef==='Onkelos Genesis 37:11-15'));assert(day.units.some(u=>u.heRef.startsWith('מוסר')));
const night=json('chok/texts/2026-12-17.json');assert(night.units.some(u=>u.sourceRef==='Genesis 45:10-46:7'&&u.shortTitle.startsWith('Thursday night')));
assert(!html.includes('cjRambam')&&!html.includes('cjKitzur'));assert(html.includes('cjLearningTextSizeV1'));assert(html.includes('chok-diaspora-v1'));
const records=JSON.parse(zlib.gunzipSync(read('chok/sources/texts.json.gz')));
const allowed=new Set(['CC-BY','CC-BY-SA','CC-BY-NC','CC-BY-NC-SA','Public Domain','CC0']);
for(const r of records){assert.match(r.sha256,/^[a-f0-9]{64}$/);if(!allowed.has(r.data.license))assert.deepEqual(r.data.text,[]);if(!allowed.has(r.data.heLicense))assert.deepEqual(r.data.he,[]);}
for(const [path,expected]of Object.entries(json('chok/sources/lock.json')))assert.equal(hash(read('chok/sources/'+path)),expected,'Pinned source '+path);
console.log('Chok: all 377 dates and weekly parshiyos checked against an independent calendar; published sheet selections, night/double/holiday cases, all daily hashes, reference identities, reusable editions and isolated saved keys verified.');
