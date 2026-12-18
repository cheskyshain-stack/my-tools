import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p)),hash=b=>createHash('sha256').update(b).digest('hex');
const raw=read('rambam/sources/hebcal-rambam1-2026-2029.ics');assert.equal(hash(raw),'c09899d06a53e741b253ab348e34b8de594ee12d3905b919140ff29c8bf7cd5d');
const published=new Map();for(const event of raw.toString().replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
 const date=event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/m)?.slice(1).join('-');if(!date)continue;
 const summary=event.match(/^SUMMARY:(.+)$/m)[1].trim().replace(/\\,/g,','),url=event.match(/^DESCRIPTION:(.+)$/m)[1].trim(),decoded=decodeURIComponent(new URL(url).pathname).slice(1).replaceAll('_',' '),dot=decoded.indexOf('.'),path=decoded.slice(0,dot)+' '+decoded.slice(dot+1).replaceAll('.',':');assert(!published.has(date));published.set(date,{summary,path});
}
const boundaries=[...published].filter(([,e])=>e.summary==='Transmission of the Oral Law 1-21').map(([d])=>d);assert.deepEqual(boundaries,['2026-02-03','2028-11-16']);
const total=(Date.parse(boundaries[1])-Date.parse(boundaries[0]))/86400000;
const schedule=json('rambam/one/schedule.json'),provenance=json('rambam/one/source-units.json');assert.equal(total,1017);assert.equal(schedule.entries.length,total);assert.equal(schedule.cycleDays,total);assert.equal(schedule.start,boundaries[0]);assert.equal(schedule.end,'2028-11-15');assert.equal(schedule.nextCycleStart,boundaries[1]);assert.equal(schedule.sourceSha256,hash(raw));
const original=json('rambam/schedule.json'),earlier=json('rambam/earlier.json'),byDate=new Map([...earlier.entries,...original.entries].map(e=>[e.date,e]));
// The birthday calendar is a separate arithmetic Hebrew-calendar implementation.
const context={};vm.createContext(context);vm.runInContext(read('birthday/index.html').toString().split('/* BIRTHDAY_CALENDAR_START */')[1].split('/* BIRTHDAY_CALENDAR_END */')[0],context);
const C=context.BirthdayCalendar;
for(const [index,entry]of schedule.entries.entries()){
 assert.equal(entry.date,new Date(Date.parse(boundaries[0]+'T12:00Z')+index*86400000).toISOString().slice(0,10));assert.equal(entry.cycleDay,index+1);const expected=published.get(entry.date);assert.equal(entry.english,expected.summary);assert.equal(provenance[entry.date].ref,expected.path);
 const serial=(Date.parse(entry.date+'T00:00Z')-Date.UTC(1899,11,30))/86400000,text=C.hebrewText(serial);assert.equal(entry.hebrew,text.slice(0,text.lastIndexOf(' ')));assert.equal(entry.hebrewYear,C.hebrew(serial).year);
 if(byDate.has(entry.date)){assert.equal(entry.hebrew,byDate.get(entry.date).hebrew);assert.equal(entry.hebrewYear,byDate.get(entry.date).hebrewYear);}
}
const gold={'2026-02-03':'Transmission of the Oral Law 1-21','2026-02-14':'Overview of Mishneh Torah Contents 10:1-14:10','2026-02-15':'Foundations of the Torah 1','2026-05-21':'The Order of Prayer 4-5','2026-12-01':'Ritual Slaughter 4','2026-12-17':'Oaths 6','2027-01-08':'Nazariteship 3','2027-12-12':'Defilement of Foods 9','2028-11-15':'Kings and Wars 12'};for(const [date,english]of Object.entries(gold))assert.equal(schedule.entries.find(e=>e.date===date).english,english);
const html=read('rambam/one/index.html').toString();assert(!html.includes('cjRambamProgressV1'));assert(!html.includes('cjRambamBookmarkV1'));assert(html.includes('cjRambamOneProgressV1'));assert(html.includes('cjRambamOneBookmarkV1'));
assert(!html.includes('377 readings'));assert(!html.includes('377 done'));assert(html.includes('min="2026-02-03" max="2028-11-15"'));
const inlineSchedule=JSON.parse(html.match(/<script type="application\/json" id="schedule-data">([\s\S]*?)<\/script>/)[1]);assert.deepEqual(inlineSchedule,schedule);
const numeral=n=>{let s='';for(const [v,c]of [[400,'ת'],[300,'ש'],[200,'ר'],[100,'ק'],[90,'צ'],[80,'פ'],[70,'ע'],[60,'ס'],[50,'נ'],[40,'מ'],[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']])while(n>=v){s+=c;n-=v;}s=s.replace('יה','טו').replace('יו','טז');return s.length===1?s+'׳':s.slice(0,-1)+'״'+s.slice(-1);};
for(const folder of ['texts','english']){
 const originals=new Map();for(const [date,file]of Object.entries(json('rambam/'+folder+'/index.json').files)){const bytes=read('rambam/'+folder+'/'+date+'.json');assert.equal(hash(bytes),file.sha256);for(const unit of JSON.parse(bytes).units)originals.set(unit.ref,unit);}
 const catalog=json('rambam/one/'+folder+'/index.json');assert.deepEqual(Object.keys(catalog.files),schedule.entries.map(e=>e.date));assert.equal(Object.keys(catalog.files).length,total);
 const inline=JSON.parse(html.match(new RegExp('<script type="application/json" id="'+(folder==='texts'?'text-catalog':'english-catalog')+'">([\\s\\S]*?)</script>'))[1]);assert.deepEqual(inline,catalog);
 for(const [date,file]of Object.entries(catalog.files)){
  const bytes=read('rambam/one/'+folder+'/'+date+'.json');assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);const data=JSON.parse(bytes),expected=published.get(date);assert.equal(data.readingKey,date);assert.equal(data.english,expected.summary);
  let parts;
  if(originals.has(expected.path))parts=[originals.get(expected.path)];
  else if(expected.path.includes('Overview of Mishneh Torah Contents')){
   const [,name,start,end,last]=expected.path.match(/^(.*) (\d+):1-(\d+):(\d+)$/);parts=Array.from({length:Number(end)-Number(start)+1},(_,i)=>originals.get(name+' '+(Number(start)+i)));assert.equal(parts.at(-1).segments.at(-1).n,Number(last));
  }else if(expected.path.includes('The Order of Prayer')){const [,name,start,end]=expected.path.match(/^(.*) (\d+)-(\d+)$/);parts=Array.from({length:Number(end)-Number(start)+1},(_,i)=>originals.get(name+' '+(Number(start)+i)));}
  else{
   const [,name,start,end]=expected.path.match(/^(.*) (\d+)-(\d+)$/),original=[...originals.values()].filter(u=>u.ref.startsWith(name+' 1-'));assert.equal(original.length,1);const unit=structuredClone(original[0]);unit.ref=expected.path;unit.segments=unit.segments.filter(s=>s.n>=Number(start)&&s.n<=Number(end));if(folder==='texts')unit.heRef+=' '+numeral(Number(start))+'־'+numeral(Number(end));assert.equal(unit.segments.length,Number(end)-Number(start)+1);parts=[unit];
  }
  assert.deepEqual(data.units,parts,'Every published paragraph, note and edition matches its pinned original');assert.deepEqual(data.assignedRefs,parts.map(u=>u.ref));assert.deepEqual(file.refs,data.assignedRefs);assert.equal(file.units,parts.length);assert.equal(file.segments,parts.reduce((n,u)=>n+u.segments.length,0));
  assert.equal(provenance[date].units.length,parts.length);for(const [i,source]of provenance[date].units.entries()){
   assert.equal(source.ref,parts[i].ref);const sourceDate=source[folder==='texts'?'hebrewSourceDate':'englishSourceDate'],sourceBytes=read('rambam/'+folder+'/'+sourceDate+'.json');assert.equal(hash(sourceBytes),source[folder==='texts'?'hebrewSourceSha256':'englishSourceSha256']);assert(JSON.parse(sourceBytes).units.some(u=>u.ref===source.sourceRef));
  }
 }
}
console.log('One-chapter data: 1,017 continuous published assignments, full cycle boundaries, independent Hebrew dates, 2,034 hashes, introductory/prayer ranges and unchanged source text/notes/licenses verified.');
