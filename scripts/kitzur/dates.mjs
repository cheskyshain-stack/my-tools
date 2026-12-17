import fs from 'node:fs';
const raw=JSON.parse(fs.readFileSync('kitzur/sources/transcription.json'));
const byDate=new Map(raw.entries.map(e=>[e.date,e]));
const values={א:1,ב:2,ג:3,ד:4,ה:5,ו:6,ז:7,ח:8,ט:9,י:10,כ:20,ל:30,מ:40,נ:50,ס:60,ע:70,פ:80,צ:90,ק:100,ר:200,ש:300,ת:400};
const clean=s=>s.replace(/[׳״'"\s]/g,'').replaceAll('וו','ו').replaceAll('יי','י');
const f=new Intl.DateTimeFormat('he-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),entries=[];
for(let d=new Date('2026-10-05T12:00Z');d<=new Date('2027-10-24T12:00Z');d.setUTCDate(d.getUTCDate()+1)){
 const date=d.toISOString().slice(0,10),parts=Object.fromEntries(f.formatToParts(d).map(p=>[p.type,p.value]));
 const e=byDate.get(date);
 if(e){const [hd,...hm]=e.printedHebrew.split(' ');if([...hd].reduce((n,c)=>n+(values[c]||0),0)!==Number(parts.day)||clean(hm.join(' '))!==clean(parts.month))throw Error('Hebrew date mismatch '+date+': '+e.printedHebrew+' / '+parts.day+' '+parts.month);}
 else if(date<raw.review.start||date>raw.review.end)throw Error('Missing assignment '+date);
 entries.push({date,hebrewDay:Number(parts.day),hebrewMonth:parts.month,hebrewYear:Number(parts.year),...(e||{kind:'review',assignment:null})});
}
fs.writeFileSync('kitzur/sources/dated.json',JSON.stringify({schema:1,entries},null,2)+'\n');console.log(entries.length+' dates checked against Hebrew calendar');
