"""Replace merged responses with an explicitly named reusable edition.

The selected version comes from Sefaria's response metadata and is pinned in the
request. Unknown-license content is excluded from the public archive entirely.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request,urlopen
import gzip,json,time
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'chok/sources';CACHE=ROOT.parent/'chok-text-cache'
LICENSES=['CC-BY','CC-BY-SA','CC-BY-NC','CC-BY-NC-SA','Public Domain','CC0']

def single(record):
 d=record['data'];params=[]
 existing=CACHE/('explicit-'+sha256(record['url'].encode()).hexdigest()+'.json')
 if existing.exists():record['sourceResponseSha256']=json.loads(existing.read_text())['sha256']
 for lang,prefix in [('he','he'),('en','')]:
  if not d.get(prefix+'Sources' if prefix else 'sources') and d.get(prefix+'VersionTitle' if prefix else 'versionTitle') and d.get(prefix+'License' if prefix else 'license') in LICENSES:
   continue
  versions=[v for v in d.get('versions',[]) if v.get('language')==lang and v.get('actualLanguage',lang)==lang and v.get('license') in LICENSES]
  if versions:params.append('v'+lang+'='+quote(versions[0]['versionTitle'].replace(' ','_')))
 if params:
  url=record['url']+'&'+'&'.join(params);path=CACHE/('explicit-'+sha256(url.encode()).hexdigest()+'.json')
  if path.exists():
   record=json.loads(path.read_text());record['sourceResponseSha256']=record['sha256']
  else:
   for attempt in range(4):
    try:
     with urlopen(Request(url,headers={'User-Agent':'CJ-Portal-Chok/1.0'}),timeout=40) as r:raw=r.read()
     d=json.loads(raw);assert not d.get('error'),record['ref']
     record={**record,'url':url,'sha256':sha256(raw).hexdigest(),'sourceResponseSha256':sha256(raw).hexdigest(),'data':d}
     path.write_text(json.dumps(record,ensure_ascii=False,separators=(',',':')));time.sleep(.2);break
    except Exception:
     if attempt==3:raise
     time.sleep(1+attempt)
 d=record['data']
 # Keep metadata but omit content whose redistribution permission is unknown.
 if d.get('license') not in LICENSES or d.get('sources') or not d.get('versionTitle'):d['text']=[]
 if d.get('heLicense') not in LICENSES or d.get('heSources') or not d.get('heVersionTitle'):d['he']=[]
 record['sourceResponseSha256']=record.get('sourceResponseSha256',record['sha256'])
 record['sha256']=sha256(json.dumps(d,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
 return record

if __name__=='__main__':
 records=json.loads(gzip.decompress((OUT/'texts.json.gz').read_bytes()));selected=[]
 with ThreadPoolExecutor(max_workers=5) as pool:
  for future in as_completed([pool.submit(single,r) for r in records]):
   selected.append(future.result())
   if len(selected)%500==0:print('Checked editions',len(selected),flush=True)
 selected.sort(key=lambda r:r['ref'])
 (OUT/'texts.json.gz').write_bytes(gzip.compress(json.dumps(selected,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
 print('Pinned single editions; omitted unlicensed or unavailable content.',flush=True)
