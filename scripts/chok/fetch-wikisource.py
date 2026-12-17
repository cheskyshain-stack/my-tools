"""Pin the openly licensed Wikisource Zohar transcription by revision."""
from concurrent.futures import ThreadPoolExecutor,as_completed
from pathlib import Path
from urllib.parse import urlencode,quote
from urllib.request import Request,urlopen
from hashlib import sha256
import gzip,json,time
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'chok/sources';CACHE=ROOT.parent/'chok-wiki-cache';CACHE.mkdir(exist_ok=True)
def num(n):
 return ('כ' if n>=20 else 'י' if n>=10 else '')+['','א','ב','ג','ד','ה','ו','ז','ח','ט'][n%10] if n not in [15,16,30] else {15:'טו',16:'טז',30:'ל'}[n]
def get(n):
 title='זוהר חלק '+num(n);url='https://he.wikisource.org/w/api.php?'+urlencode({'action':'parse','page':title,'prop':'text|revid','format':'json'})
 path=CACHE/(str(n)+'.json')
 for attempt in range(4):
  try:
   if path.exists():raw=path.read_bytes()
   else:
    raw=urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read();path.write_bytes(raw);time.sleep(2)
   d=json.loads(raw)['parse'];return {'title':d['title'],'revid':d['revid'],'url':'https://he.wikisource.org/w/index.php?oldid='+str(d['revid']),'license':'CC-BY-SA','html':d['text']['*'],'sha256':sha256(raw).hexdigest()}
  except Exception:
   if attempt==3:raise
   time.sleep(10*(attempt+1))
if __name__=='__main__':
 records=[]
 with ThreadPoolExecutor(max_workers=1) as pool:
  for f in as_completed([pool.submit(get,n) for n in range(1,31) if n!=16]):records.append(f.result())
 records.sort(key=lambda r:r['revid'])
 (OUT/'wikisource-zohar.json.gz').write_bytes(gzip.compress(json.dumps(records,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
 print('Pinned',len(records),'Wikisource Zohar volumes with immutable revision links.')
