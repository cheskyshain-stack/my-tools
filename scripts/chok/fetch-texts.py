"""Pin licensed source text for the references selected by the Chok sheets.

Each response records its own editions. Unknown-license and absent translations
are explicit gaps. Sheet-written musar and instructions remain attributed to the
sheet author under Sefaria's source-sheet CC BY-SA terms.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
import gzip, json, time

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'chok/sources'
CACHE=ROOT.parent/'chok-text-cache'
CACHE.mkdir(exist_ok=True)

def targum(ref):
    import re
    m=re.match(r'^(.*?) (\d.*)$',ref)
    if not m:return None
    book,place=m.groups()
    if book in ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy']:
        return 'Onkelos '+book+' '+place
    if book in ['Joshua','Judges','I Samuel','II Samuel','I Kings','II Kings','Isaiah','Jeremiah','Ezekiel','Hosea','Joel','Amos','Obadiah','Jonah','Micah','Nahum','Habakkuk','Zephaniah','Haggai','Zechariah','Malachi']:
        return 'Targum Jonathan on '+book+' '+place
    if book in ['Psalms','Proverbs']:
        return 'Aramaic Targum to '+book+' '+place

def fetch(ref):
    path=CACHE/(sha256(ref.encode()).hexdigest()+'.json')
    if path.exists():return json.loads(path.read_text())
    url='https://www.sefaria.org/api/texts/'+quote(ref.replace(' ','_'),safe=',_')+'?context=0&commentary=0&pad=0'
    for attempt in range(4):
        try:
            with urlopen(Request(url,headers={'User-Agent':'CJ-Portal-Chok/1.0'}),timeout=40) as r:raw=r.read()
            data=json.loads(raw)
            record={'ref':ref,'url':url,'sha256':sha256(raw).hexdigest(),'data':data}
            path.write_text(json.dumps(record,ensure_ascii=False,separators=(',',':')))
            time.sleep(.18)
            return record
        except Exception:
            if attempt==3:raise
            time.sleep(1+attempt*2)

if __name__=='__main__':
    bundle=json.loads(gzip.decompress((OUT/'sheets.json.gz').read_bytes()))
    refs={s['ref'] for sheet in bundle['sheets'] for s in sheet['data']['sources'] if s.get('ref')}
    refs.update(t for r in list(refs) if (t:=targum(r)))
    records=[]
    with ThreadPoolExecutor(max_workers=5) as pool:
        for future in as_completed([pool.submit(fetch,r) for r in sorted(refs)]):
            records.append(future.result())
            if len(records)%100==0:print('Pinned texts',len(records),'/',len(refs),flush=True)
    records.sort(key=lambda x:x['ref'])
    (OUT/'texts.json.gz').write_bytes(gzip.compress(json.dumps(records,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    print('Saved',len(records),'text responses;',sum(bool(r['data'].get('error')) for r in records),'unavailable references',flush=True)
