"""Explicit, resumable snapshots of Sefaria's published Chok source sheets.

These sheets define the selections, including the embedded Targum and musar.
Never derive a daily selection by slicing a different learning program.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
import gzip, json, time

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'chok/sources'
CACHE = ROOT.parent / 'chok-source-cache'
URL = 'https://www.sefaria.org/api/collections/' + quote('חק-לישראל')
OUT.mkdir(parents=True, exist_ok=True)
CACHE.mkdir(exist_ok=True)

def fetch(name, url):
    path = CACHE / (str(name) + '.json')
    if path.exists():
        return path.read_bytes()
    for attempt in range(4):
        try:
            with urlopen(Request(url, headers={'User-Agent':'CJ-Portal-Chok/1.0'}), timeout=40) as r:
                raw = r.read()
            assert not json.loads(raw).get('error'), name
            path.write_bytes(raw)
            time.sleep(.25)
            return raw
        except Exception:
            if attempt == 3: raise
            time.sleep(1 + attempt)

if __name__ == '__main__':
    collection = json.loads(fetch('collection', URL))
    sheets = collection['sheets']
    assert len(sheets) == 378 and all(s['status']=='public' for s in sheets)
    records = []
    def get(s):
        url = 'https://www.sefaria.org/api/sheets/' + str(s['id'])
        raw = fetch(s['id'], url)
        d = json.loads(raw)
        assert d['id'] == s['id'] and d['status']=='public'
        # Reference excerpts can have separately licensed translations. Pin the
        # selections, not the sheet's unattributed copies of those excerpts.
        data={k:d[k] for k in ['id','title','topics']}
        data['sources']=[{k:v for k,v in s.items() if k in ['node','ref','heRef','outsideText']} for s in d['sources']]
        return {'url':url, 'sourceResponseSha256':sha256(raw).hexdigest(),
                'sha256':sha256(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()).hexdigest(), 'data':data}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for future in as_completed([pool.submit(get,s) for s in sheets]):
            records.append(future.result())
            if len(records)%30==0: print('Pinned sheets',len(records),flush=True)
    records.sort(key=lambda r:r['data']['id'])
    bundle = {'schema':1,'retrievedAt':datetime.now(timezone.utc).isoformat(),
              'collectionUrl':URL,'description':collection['description'],
              'tags':collection['pinnedTags'],'sheets':records}
    (OUT/'sheets.json.gz').write_bytes(gzip.compress(json.dumps(bundle,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    print('Saved',len(records),'published sheets',flush=True)
