"""Explicitly pin the licensed Sefaria editions, in bounded ten-siman requests."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import time
from urllib.parse import urlencode
from urllib.request import urlopen
ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT.parent/'kitzur-sefaria-cache'
HE='Torat Emet 357'
EN='Kitzur Shulchan Aruch, trans. Rabbi Avrohom Davis, Metsudah Pub., 1996'

def fetch(start):
 end=min(start+9,221);path=CACHE/f'{start}-{end}.json'
 if path.exists():return
 url=f'https://www.sefaria.org/api/texts/Kitzur_Shulchan_Arukh.{start}-{end}?'+urlencode({'context':0,'commentary':0,'pad':0,'vhe':HE.replace(' ','_'),'ven':EN.replace(' ','_')})
 for attempt in range(4):
  try:
   raw=urlopen(url,timeout=45).read();d=json.loads(raw)
   assert d['heVersionTitle']==HE and d['heLicense']=='CC-BY-NC'
   assert d['versionTitle']==EN and d['license']=='CC-BY'
   assert d['sections']==[start] and d['toSections']==[end]
   if start==end:
    assert all(isinstance(v,str) for v in d['he']+d['text'])
    d['he']=[d['he']];d['text']=[d['text']]
   assert len(d['he'])==len(d['text'])==end-start+1
   path.write_text(json.dumps({'url':url,'retrievedAt':datetime.now(timezone.utc).isoformat(),'sha256':sha256(raw).hexdigest(),'data':d},ensure_ascii=False));print(start,end,flush=True);return
  except Exception:
   if attempt==3:raise
   time.sleep(1+attempt*2)
if __name__=='__main__':
 CACHE.mkdir(exist_ok=True)
 with ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(fetch,range(1,222,10)))
