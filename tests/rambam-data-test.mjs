import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const data=JSON.parse(fs.readFileSync(new URL('../rambam/schedule.json',import.meta.url),'utf8'));
const source=fs.readFileSync(new URL('../rambam/cycle-47.pdf',import.meta.url));
assert.equal(createHash('sha256').update(source).digest('hex'),data.sourceSha256);
assert.equal(data.sourceSha256,'9645d8a31edd197981a8625e737eb971271b892e86b1f19055eb00be59ce4667');
assert.equal(data.entries.length,339);
const hebrew=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const months={'טבת':'Tevet','שבט':'Shevat','אדר א׳':'Adar I','אדר ב׳':'Adar II','ניסן':'Nisan','אייר':'Iyar','סיון':'Sivan','תמוז':'Tamuz','אב':'Av','אלול':'Elul','תשרי':'Tishri','חשון':'Heshvan','כסלו':'Kislev'};
const values={א:1,ב:2,ג:3,ד:4,ה:5,ו:6,ז:7,ח:8,ט:9,י:10,כ:20,ל:30};
for(let i=0;i<data.entries.length;i++){
 const e=data.entries[i];
 assert.equal(e.date,new Date(Date.parse('2027-01-08T12:00Z')+i*86400000).toISOString().slice(0,10));
 const parts=Object.fromEntries(hebrew.formatToParts(new Date(e.date+'T12:00Z')).map(p=>[p.type,p.value]));
 const [day,...month]=e.hebrew.split(' '),numeric=[...day].reduce((sum,char)=>sum+(values[char]||0),0);
 assert.equal(numeric,Number(parts.day),e.date+' Hebrew day');
 assert.equal(months[month.join(' ')],parts.month,e.date+' Hebrew month');
 assert.equal(e.hebrewYear,Number(parts.year),e.date+' Hebrew year');
 assert.ok(e.reading.every(line=>/[א-ת]/.test(line)));
}
// Independently read examples from the source, including split sections,
// Haggadah's mixed RTL/plus sign, Rosh Hashana and the cycle's last reading.
const examples={
 '2027-01-08':['הקדמת הרמב״ם'],
 '2027-01-12':['יסודי התורה','א׳־ג׳'],
 '2027-01-15':['יסודי התורה י׳','דעות א׳־ב׳'],
 '2027-02-02':['תפילה י״ד־ט״ו','תפילין מזוזה וס״ת א׳'],
 '2027-03-04':['חמץ ומצה ח׳ + הגדה','שופר סוכה ולולב א׳־ב׳'],
 '2027-12-04':['ממרים ז׳','אבל א׳־ב׳'],
 '2027-12-12':['מלכים ומלחמות','י׳־י״ב']
};
for(const [date,reading]of Object.entries(examples))assert.deepEqual(data.entries.find(e=>e.date===date).reading,reading);

const earlier=JSON.parse(fs.readFileSync(new URL('../rambam/earlier.json',import.meta.url),'utf8'));
const published=fs.readFileSync(new URL('../rambam/sources/hebcal-rambam3-2026-2028.ics',import.meta.url));
assert.equal(createHash('sha256').update(published).digest('hex'),earlier.sourceSha256);
assert.equal(earlier.sourceSha256,'316329b917b060faa2859373bb1c2e7ebabad1d568cc4626c7de1e1ab3b3e012');
const calendar=new Map();
for(const event of published.toString().replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
 const date=event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/m).slice(1).join('-');
 const title=event.match(/^SUMMARY:([^\r\n]+)/m)[1].replace(/\\([nN,;\\])/g,(_,c)=>/[nN]/.test(c)?'\n':c);
 assert.ok(!calendar.has(date));calendar.set(date,title);
}
assert.equal(calendar.size,1096);
const birthdayHtml=fs.readFileSync(new URL('../birthday/index.html',import.meta.url),'utf8'),context={};
vm.createContext(context);vm.runInContext(birthdayHtml.split('/* BIRTHDAY_CALENDAR_START */')[1].split('/* BIRTHDAY_CALENDAR_END */')[0],context);
const C=context.BirthdayCalendar,epoch=Date.UTC(1899,11,30);
const hebrewMonthNumbers={'ניסן':1,'אייר':2,'סיון':3,'תמוז':4,'אב':5,'אלול':6,'תשרי':7,'חשון':8,'כסלו':9,'טבת':10,'שבט':11,'אדר':12,'אדר א׳':13,'אדר ב׳':14};
assert.equal(earlier.entries.length,38);
const combined=[...earlier.entries,...data.entries];assert.equal(combined.length,377);
for(let i=0;i<combined.length;i++){
 const e=combined[i];assert.equal(e.date,new Date(Date.parse('2026-12-01T12:00Z')+i*86400000).toISOString().slice(0,10));
 const h=C.hebrew((Date.parse(e.date+'T00:00Z')-epoch)/86400000),[day,...month]=e.hebrew.split(' ');
 assert.equal([...day].reduce((sum,c)=>sum+(values[c]||0),0),h.dayOfMonth,e.date);
 assert.equal(hebrewMonthNumbers[month.join(' ')],h.month,e.date);assert.equal(e.hebrewYear,h.year);
 if(i<38){assert.equal(e.cycle,46);assert.equal(e.english,calendar.get(e.date));const original=data.entries.find(x=>x.date===e.equivalentPdfDate);assert.deepEqual(e.reading,original.reading);assert.equal(calendar.get(original.date),calendar.get(e.date));}
 else assert.equal(earlier.pdfEnglish[e.date],calendar.get(e.date));
}
assert.deepEqual(earlier.entries.find(e=>e.date==='2026-12-16').reading,['סנהדרין','י״ג־ט״ו']);
assert.deepEqual(earlier.entries.at(-1).reading,['מלכים ומלחמות','י׳־י״ב']);
console.log('Rambam source checks: original 339 PDF readings preserved, 38 earlier published readings, all 377 continuous dates and two independent Hebrew calendar engines.');

