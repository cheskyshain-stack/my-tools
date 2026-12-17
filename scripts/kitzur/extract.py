"""Transcribe the official ArtScroll calendar's positioned text, without OCR."""
from datetime import date,timedelta
from hashlib import sha256
import json,re
from pathlib import Path
import fitz
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'kitzur'
pdf=OUT/'sources/artscroll-2026-2027.pdf';words=fitz.open(pdf)[0].get_text('words')
rows=[]
for col in range(6):
 left=18+col*127.3333
 local=[w for w in words if left<=w[0]<left+116 and w[1]>40]
 refs=[w for w in local if w[0]>left+55 and re.fullmatch(r'\d+:\d+-(?:\d+:)?(?:\d+|End)|Klalim',w[4])]
 for ref in sorted(refs,key=lambda w:w[1]):
  row=[w for w in local if abs(w[1]-ref[1])<1.2]
  day=[w[4] for w in row if left+19<w[0]<left+30 and re.fullmatch(r'\d+\*?',w[4])]
  weekday=[w[4] for w in row if w[0]<left+19 and w[4] in ['M','T','W','F','S','SH']]
  heb=[w[4] for w in row if left+32<w[0]<left+58 and re.search('[א-ת]',w[4])]
  assert len(day)==len(weekday)==1,(col,row)
  rows.append({'printedDay':day[0],'weekday':weekday[0],'printedHebrew':' '.join(heb),'assignment':ref[4]})
expected=date(2026,10,5);entries=[];corrections=[]
for row in rows:
 if expected==date(2027,2,8):expected=date(2027,3,10)
 if int(row['printedDay'].rstrip('*'))!=expected.day:
  assert expected==date(2026,11,26) and row['printedDay']=='30',row
  corrections.append({'date':str(expected),'field':'Gregorian day','printed':'30','used':'26','reason':'Thursday and 16 Kislev both identify November 26. The row is between November 25 and 27. Assignment unchanged.'})
 assert row['weekday']==['M','T','W','T','F','SH','S'][expected.weekday()],(expected,row)
 entries.append({'date':str(expected),**row});expected+=timedelta(days=1)
assert len(entries)==355 and entries[-1]['date']=='2027-10-24',len(entries)
data={'schema':1,'sourceUrl':'https://www.artscroll.com/images/siteimages/Kitzur_Shulchan_Aruch_calendar_2026-2027_download.pdf','sourceSha256':sha256(pdf.read_bytes()).hexdigest(),'corrections':corrections,'review':{'start':'2027-02-08','end':'2027-03-09','instruction':'Adar I can be used either to catch up on missed days or to review difficult halachos for a better understanding.'},'entries':entries}
(OUT/'sources/transcription.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');print('Transcribed',len(entries),'assignments;',len(corrections),'documented printed date correction')
