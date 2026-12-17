import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p)),hash=b=>createHash('sha256').update(b).digest('hex');
const raw=read('rambam/sources/hebcal-rambam1-2026-2029.ics');assert.equal(hash(raw),'c09899d06a53e741b253ab348e34b8de594ee12d3905b919140ff29c8bf7cd5d');
const published=new Map();for(const event of raw.toString().replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
 const date=event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/m)?.slice(1).join('-');if(!date||date<'2026-12-01'||date>'2027-12-12')continue;
 const summary=event.match(/^SUMMARY:(.+)$/m)[1].trim().replace(/\\,/g,','),url=event.match(/^DESCRIPTION:(.+)$/m)[1].trim(),path=decodeURIComponent(new URL(url).pathname).slice(1).replaceAll('_',' ').replace(/\.(\d+)$/,' $1');assert(!published.has(date));published.set(date,{summary,path});
}
const schedule=json('rambam/one/schedule.json'),provenance=json('rambam/one/source-units.json');assert.equal(schedule.entries.length,377);assert.equal(published.size,377);assert.equal(schedule.sourceSha256,hash(raw));
const original=json('rambam/schedule.json'),earlier=json('rambam/earlier.json'),byDate=new Map([...earlier.entries,...original.entries].map(e=>[e.date,e]));
for(const [index,entry]of schedule.entries.entries()){
 assert.equal(entry.date,new Date(Date.UTC(2026,11,1+index,12)).toISOString().slice(0,10));const expected=published.get(entry.date);assert.equal(entry.english,expected.summary);assert.equal(entry.hebrew,byDate.get(entry.date).hebrew);assert.equal(entry.hebrewYear,byDate.get(entry.date).hebrewYear);assert.match(expected.path,/^Mishneh Torah, .+ \d+$/);assert.equal(provenance[entry.date].ref,expected.path);
}
const gold={'2026-12-01':'Ritual Slaughter 4','2026-12-17':'Oaths 6','2027-01-08':'Nazariteship 3','2027-12-12':'Defilement of Foods 9'};for(const [date,english]of Object.entries(gold))assert.equal(schedule.entries.find(e=>e.date===date).english,english);
const html=read('rambam/one/index.html').toString();assert(!html.includes('cjRambamProgressV1'));assert(!html.includes('cjRambamBookmarkV1'));assert(html.includes('cjRambamOneProgressV1'));assert(html.includes('cjRambamOneBookmarkV1'));
for(const folder of ['texts','english']){
 const catalog=json('rambam/one/'+folder+'/index.json');assert.equal(Object.keys(catalog.files).length,377);
 const inline=JSON.parse(html.match(new RegExp('<script type="application/json" id="'+(folder==='texts'?'text-catalog':'english-catalog')+'">([\\s\\S]*?)</script>'))[1]);assert.deepEqual(inline,catalog);
 for(const [date,file]of Object.entries(catalog.files)){
  const bytes=read('rambam/one/'+folder+'/'+date+'.json');assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);const data=JSON.parse(bytes),expected=published.get(date);assert.equal(data.readingKey,date);assert.equal(data.english,expected.summary);assert.deepEqual(data.assignedRefs,[expected.path]);assert.equal(data.units.length,1);assert.equal(data.units[0].ref,expected.path);assert.equal(file.units,1);assert.equal(file.segments,data.units[0].segments.length);
  const source=provenance[date],sourceDate=source[folder==='texts'?'hebrewSourceDate':'englishSourceDate'],sourceBytes=read('rambam/'+folder+'/'+sourceDate+'.json');assert.equal(hash(sourceBytes),source[folder==='texts'?'hebrewSourceSha256':'englishSourceSha256']);const part=JSON.parse(sourceBytes).units.find(u=>u.ref===expected.path);assert.deepEqual(data.units[0],part,'Every source paragraph, note, reference and license stays unchanged');
 }
}
console.log('One-chapter data: all 377 published assignments independently checked, Hebrew dates preserved, 754 hashes verified, and every Hebrew/English unit matches its pinned original exactly.');
