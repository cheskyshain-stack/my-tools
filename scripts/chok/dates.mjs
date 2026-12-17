// Pin the Diaspora weekly parsha to civil dates. ICU supplies daytime Hebrew labels.
import fs from 'node:fs';
import zlib from 'node:zlib';
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync('chok/sources/sheets.json.gz')));
const normalize=s=>s.replaceAll('’',"'").replaceAll('‘',"'").replaceAll('–','-').replace("Ha'azinu","Ha'Azinu").replace('Lech-Lecha','Lech Lecha');
const byTag=new Map(),names=new Map();
for(const {data:s} of source.sheets){
 const tag=s.topics[0].asTyped,m=s.title.match(/פרשת (.*?) (יום ראשון|יום שני|יום שלישי|יום רביעי|יום חמישי|ליל שישי|יום שישי)$/);
 if(!m)throw Error('Unrecognized sheet title: '+s.title);
 const day=['יום ראשון','יום שני','יום שלישי','יום רביעי','יום חמישי','יום שישי','ליל שישי'].indexOf(m[2]);
 if(!byTag.has(normalize(tag)))byTag.set(normalize(tag),new Map());
 if(byTag.get(normalize(tag)).has(day))throw Error('Duplicate sheet '+tag+' '+day);
 byTag.get(normalize(tag)).set(day,s.id);names.set(normalize(tag),m[1]);
}
for(const [tag,days]of byTag)if(days.size!==7)throw Error('Missing daily sheets: '+tag);
const items=[2026,2027].flatMap(y=>JSON.parse(fs.readFileSync('chok/sources/hebcal-'+y+'.json')).items);
const parshas=new Map(items.filter(x=>x.category==='parashat').map(x=>[x.date,x]));
const holidays=new Map(items.filter(x=>x.yomtov||x.title.startsWith("Tish’a B’Av")||x.title.startsWith("Tish'a B'Av")).map(x=>[x.date,x]));
const fmt=new Intl.DateTimeFormat('he-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const days=['יום ראשון','יום שני','יום שלישי','יום רביעי','יום חמישי','יום שישי','שבת'];
const entries=[];
for(let d=new Date('2026-12-01T12:00Z');d<=new Date('2027-12-12T12:00Z');d.setUTCDate(d.getUTCDate()+1)){
 const date=d.toISOString().slice(0,10),weekday=d.getUTCDay(),sat=new Date(d);sat.setUTCDate(d.getUTCDate()+6-weekday);
 const saturday=sat.toISOString().slice(0,10),p=parshas.get(saturday),h=holidays.get(date);
 const tags=p?normalize(p.title.replace('Parashat ','')).split('-'):[];
 for(const t of tags)if(!byTag.has(t))throw Error('Unknown parsha '+t);
 const kind=weekday===6?'shabbos':h?'holiday':!p?'festival-week':'reading';
 const sheetIds=kind==='reading'?tags.flatMap(t=>[byTag.get(t).get(weekday),...(weekday===4?[byTag.get(t).get(6)]:[])]):[];
 const heParts=Object.fromEntries(fmt.formatToParts(d).map(p=>[p.type,p.value]));
 entries.push({date,weekday,dayName:days[weekday],saturday,tags,parsha:tags.join(' / '),heParsha:tags.map(t=>names.get(t)).join('־'),kind,sheetIds,
  hebrewDay:Number(heParts.day),hebrewMonth:heParts.month,hebrewYear:Number(heParts.year),holiday:h?.title||'',heHoliday:h?.hebrew||'',
  cycle:Number(heParts.year),cycleStart:kind==='reading'&&tags[0]==='Bereshit'&&!entries.some(e=>e.kind==='reading'&&e.tags[0]==='Bereshit'&&e.hebrewYear===Number(heParts.year))});
}
fs.writeFileSync('chok/sources/dated.json',JSON.stringify({schema:1,start:entries[0].date,end:entries.at(-1).date,region:'Diaspora',entries},null,2)+'\n');
console.log(entries.length,'dates;',entries.filter(e=>e.kind==='reading').length,'reading days;',new Set(entries.flatMap(e=>e.sheetIds)).size,'used sheets');
