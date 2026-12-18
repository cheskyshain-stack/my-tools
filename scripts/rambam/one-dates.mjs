// Generate daytime Hebrew labels offline from Node's Hebrew calendar.
import fs from 'node:fs';
const dates=JSON.parse(fs.readFileSync(0,'utf8'));
const format=new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const names={Tevet:'טבת',Shevat:'שבט',Adar:'אדר','Adar I':'אדר א׳','Adar II':'אדר ב׳',Nisan:'ניסן',Iyar:'אייר',Sivan:'סיון',Tamuz:'תמוז',Av:'אב',Elul:'אלול',Tishri:'תשרי',Heshvan:'חשון',Kislev:'כסלו'};
function numeral(number){
 let letters='';
 for(const [value,letter] of [[30,'ל'],[20,'כ'],[10,'י'],[9,'ט'],[8,'ח'],[7,'ז'],[6,'ו'],[5,'ה'],[4,'ד'],[3,'ג'],[2,'ב'],[1,'א']])while(number>=value){letters+=letter;number-=value;}
 letters=letters.replace('יה','טו').replace('יו','טז');
 return letters.length===1?letters+'׳':letters.slice(0,-1)+'״'+letters.slice(-1);
}
const result={};
for(const date of dates){
 const parts=Object.fromEntries(format.formatToParts(new Date(date+'T12:00:00Z')).map(p=>[p.type,p.value]));
 if(!names[parts.month])throw Error('Unknown Hebrew month '+parts.month);
 result[date]={hebrew:numeral(Number(parts.day))+' '+names[parts.month],hebrewYear:Number(parts.year)};
}
process.stdout.write(JSON.stringify(result));
