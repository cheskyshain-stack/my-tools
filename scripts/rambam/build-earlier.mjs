// Add the requested dates from a pinned published calendar, not date offsets.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url);
const raw=fs.readFileSync(new URL('rambam/sources/hebcal-rambam3-2026-2028.ics',root));
const sourceSha256=createHash('sha256').update(raw).digest('hex');
assert.equal(sourceSha256,'316329b917b060faa2859373bb1c2e7ebabad1d568cc4626c7de1e1ab3b3e012');
const unescape=value=>value.replace(/\\([nN,;\\])/g,(_,c)=>/[nN]/.test(c)?'\n':c);
const published=new Map();
for(const event of raw.toString().replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)){
 const key=event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/m);
 const summary=event.match(/^SUMMARY:([^\r\n]+)/m);
 assert.ok(key&&summary);
 const date=key.slice(1).join('-');assert.ok(!published.has(date));
 published.set(date,unescape(summary[1]));
}
const pdf=JSON.parse(fs.readFileSync(new URL('rambam/schedule.json',root),'utf8'));
const equivalents=new Map(pdf.entries.map(e=>[published.get(e.date),e]));
assert.equal(equivalents.size,339);assert.ok(!equivalents.has(undefined));
const names={Tevet:'טבת',Shevat:'שבט',Adar:'אדר','Adar I':'אדר א׳','Adar II':'אדר ב׳',Nisan:'ניסן',Iyar:'אייר',Sivan:'סיון',Tamuz:'תמוז',Av:'אב',Elul:'אלול',Tishri:'תשרי',Heshvan:'חשון',Kislev:'כסלו'};
const heb=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function gematria(number){
 let s=number===15?'טו':number===16?'טז':(number>=30?'ל':number>=20?'כ':number>=10?'י':'')+('אבגדהוזחט'[number%10-1]||'');
 return s.length===1?s+'׳':s.slice(0,-1)+'״'+s.at(-1);
}
const entries=[];
for(let time=Date.parse('2026-12-01T12:00:00Z');time<Date.parse('2027-01-08T12:00:00Z');time+=86400000){
 const date=new Date(time).toISOString().slice(0,10),english=published.get(date),equivalent=equivalents.get(english);
 assert.ok(equivalent,date+' must match a published reading, including all its chapter ranges');
 const parts=Object.fromEntries(heb.formatToParts(new Date(time)).map(p=>[p.type,p.value]));
 assert.ok(names[parts.month]);
 entries.push({date,cycle:46,hebrew:gematria(Number(parts.day))+' '+names[parts.month],hebrewYear:Number(parts.year),reading:equivalent.reading,english,equivalentPdfDate:equivalent.date});
}
assert.equal(entries.length,38);
assert.equal(published.get('2027-01-07'),'Kings and Wars 10-12');
const data={cycle:46,start:'2026-12-01',end:'2027-01-07',source:'Hebcal Daily Rambam (3 Chapters)',sourceUrl:'https://www.hebcal.com/learning/rambam3',downloadUrl:'https://download.hebcal.com/v4/QAFg6g_4AQPoAwE/hebcal_2026_2028.ics',sourceSha256,downloaded:'2026-12-16',pdfEnglish:Object.fromEntries(pdf.entries.map(e=>[e.date,published.get(e.date)])),entries};
const json=JSON.stringify(data,null,2);
fs.writeFileSync(new URL('rambam/earlier.json',root),json+'\n');
const htmlUrl=new URL('rambam/index.html',root),html=fs.readFileSync(htmlUrl,'utf8');
const tag='<script type="application/json" id="earlier-data">';
if(html.includes(tag)){
 const [before,rest]=html.split(tag),after=rest.slice(rest.indexOf('</script>'));
 fs.writeFileSync(htmlUrl,before+tag+json+after);
}
console.log('Built 38 published readings, December 1, 2026 through January 7, 2027.');
