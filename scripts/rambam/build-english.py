"""Pin licensed Sefaria English translations for the existing daily references.

Run explicitly when updating the translation snapshots. No runtime Sefaria API
requests are needed. Hebrew payloads and the learning schedule are never changed.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from hashlib import sha256
from html.parser import HTMLParser
import importlib.util
import sys
sys.dont_write_bytecode = True
import json
from pathlib import Path
import re
import time
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT.parent / 'rambam-sefaria-english-cache'
OUTPUT = ROOT / 'rambam/english'
TOUGER = 'Mishneh Torah, trans. by Eliyahu Touger. Jerusalem, Moznaim Pub. c1986-c2007'
HYAMSON = 'The Mishneh Torah by Maimonides. trans. by Moses Hyamson, 1937-1949'
OVERVIEW = 'Mishneh Torah, Overview of Mishneh Torah Contents'
PRAYER = 'Mishneh Torah, The Order of Prayer'
spec = importlib.util.spec_from_file_location('rambam_hebrew_builder', Path(__file__).with_name('build-texts.py'))
hebrew = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hebrew)
encoded = hebrew.encoded


def get_book(book):
    version = HYAMSON if book == OVERVIEW else 'Sefaria Community Translation' if book == PRAYER else TOUGER
    license_code = 'Public Domain' if book == OVERVIEW else 'CC0' if book == PRAYER else 'CC-BY-NC'
    key = sha256((book + '|' + version).encode()).hexdigest()[:20]
    path = CACHE / (key + '.json')
    if path.exists():
        data = json.loads(path.read_text())
        assert data['book'] == book and data['versionTitle'] == version and data['license'] == license_code
        return book, data
    url = ('https://www.sefaria.org/api/texts/' + quote(book.replace(' ', '_'), safe=',_')
           + '?context=0&commentary=0&pad=0&ven=' + quote(version.replace(' ', '_')))
    for attempt in range(4):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'CJ-Portal-Rambam-Calendar/1.0', 'Accept': 'application/json'}), timeout=45) as response:
                raw = response.read()
            data = json.loads(raw)
            assert not data.get('error'), (book, data.get('error'))
            assert data.get('versionTitle') == version, (book, data.get('versionTitle'))
            assert data.get('license') == license_code, (book, data.get('license'))
            assert data.get('sections') == [] and data.get('textDepth') in (1, 2), book
            assert isinstance(data.get('text'), list) and data['text'], (book, 'No English text')
            saved = {'book': book, 'depth': data['textDepth'], 'versionTitle': version,
                     'license': license_code, 'versionSource': data['versionSource'],
                     'versionNotes': hebrew.plain(data.get('versionNotes', '')),
                     'apiUrl': url, 'retrievedAt': datetime.now(timezone.utc).isoformat(),
                     'sourceResponseSha256': sha256(raw).hexdigest(), 'text': data['text']}
            path.write_bytes(encoded(saved))
            time.sleep(.35)
            return book, saved
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1 + attempt * 2)


class Translation(HTMLParser):
    """Keep source footnotes separate so they do not interrupt the translation."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.main = []
        self.notes = []
        self.note = None
        self.depth = 0
        self.marker = None
        self.last_marker = ''
        self.note_label = ''

    def append(self, value):
        (self.note if self.note is not None else self.main).append(value)

    def handle_starttag(self, tag, attrs):
        classes = dict(attrs).get('class', '').split()
        if 'footnote-marker' in classes:
            self.marker = []
        if self.note is not None:
            if tag not in ('br', 'hr', 'img', 'input', 'wbr'):
                self.depth += 1
        elif 'footnote' in classes:
            self.note = []
            self.depth = 1
            self.note_label = self.last_marker
        if tag in ('br', 'p', 'div', 'li'):
            self.append('\n')

    def handle_endtag(self, tag):
        if tag == 'sup' and self.marker is not None:
            self.last_marker = ''.join(self.marker).strip()
            self.marker = None
            self.append('[' + self.last_marker + ']')
        if tag in ('p', 'div', 'li'):
            self.append('\n')
        if self.note is not None:
            self.depth -= 1
            if self.depth == 0:
                self.notes.append({'label': self.note_label, 'text': ''.join(self.note).strip().replace('\u2014', ' - ')})
                self.note = None

    def handle_data(self, value):
        if self.marker is not None:
            self.marker.append(value)
        else:
            self.append(value)

    def result(self):
        assert self.note is None and self.marker is None, 'Unclosed source footnote'
        return {'text': ''.join(self.main).strip().replace('\u2014', ' - '), 'notes': self.notes}


def translate(value):
    parser = Translation()
    parser.feed(value)
    return parser.result()


def unit(part, books):
    match = re.fullmatch(r'(.*) (\d+)(?:(?:-|:)(\d+)(?:-(\d+))?)?', part['ref'])
    assert match, part['ref']
    name, first, second, third = match.groups()
    book = books[name]
    if book['depth'] == 1:
        rows = book['text']
        start, end = int(first), int(second or first)
    else:
        chapter = int(first)
        rows = book['text'][chapter-1] if chapter <= len(book['text']) else []
        start, end = (int(second), int(third or second)) if second else (1, len(rows))
    assert not rows or 1 <= start <= end <= len(rows), (part['ref'], start, end, len(rows))
    segments = [{'n': n, **translate(rows[n-1])} for n in range(start, end+1)]
    return {'ref': part['ref'], 'versionTitle': book['versionTitle'], 'license': book['license'],
            'credit': 'Moses Hyamson, 1937-1949. Public domain.' if name == OVERVIEW else
                      'Sefaria Community Translation. CC0. Unavailable paragraphs are identified explicitly.' if name == PRAYER else
                      'Translated by Rabbi Eliyahu Touger. Copyright by Moznaim Publications. CC BY-NC.',
            'segments': segments}


def main():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(exist_ok=True)
    names = sorted({ref.split('.')[0] for refs in hebrew.references().values() for ref in refs})
    books = {}
    with ThreadPoolExecutor(max_workers=2) as pool:
        for future in as_completed([pool.submit(get_book, name) for name in names]):
            name, data = future.result()
            books[name] = data
            if len(books) % 8 == 0 or len(books) == len(names):
                print(f'Pinned {len(books)}/{len(names)} English books', flush=True)
    files, missing, different, unavailable = {}, [], [], []
    for entry in json.loads((ROOT / 'rambam/schedule.json').read_text())['entries']:
        key = entry['date']
        original = json.loads((ROOT / 'rambam/texts' / (key + '.json')).read_text())
        units = [unit(part, books) for part in original['units']]
        payload = {'schema': 1, 'language': 'en', 'readingKey': key, 'english': original['english'],
                   'assignedRefs': original['assignedRefs'], 'units': units}
        raw = encoded(payload)
        (OUTPUT / (key + '.json')).write_bytes(raw)
        files[key] = {'sha256': sha256(raw).hexdigest(), 'bytes': len(raw), 'units': len(units),
                      'refs': [p['ref'] for p in units], 'versions': [p['versionTitle'] for p in units],
                      'segments': sum(len(p['segments']) for p in units)}
        missing += [(key, p['ref'], s['n']) for p in units for s in p['segments'] if not s['text']]
        unavailable += [(key, p['ref']) for p in units if not any(s['text'] for s in p['segments'])]
        different += [(key, a['ref'], len(a['segments']), len(b['segments']))
                      for a, b in zip(original['units'], units) if len(a['segments']) != len(b['segments'])]
    manifest = {'schema': 1, 'language': 'en', 'files': files,
                'selection': 'Eliyahu Touger / Moznaim, CC BY-NC. Contents overview: Moses Hyamson, public domain. Order of Prayer: Sefaria Community Translation, CC0, with gaps identified. No AI rewriting.',
                'formatting': 'HTML removed, source footnotes shown separately with bracketed markers. Long dash punctuation uses spaced hyphens. Source wording and paragraph numbers preserved.',
                'books': {name: {k: v for k, v in book.items() if k != 'text'} | {'textSha256': sha256(encoded(book['text'])).hexdigest()}
                          for name, book in sorted(books.items())},
                'emptyAlignedSegments': missing, 'differentSegmentCounts': different, 'unavailableUnits': unavailable}
    manifest['build'] = sha256(encoded(files)).hexdigest()[:16]
    (OUTPUT / 'index.json').write_bytes(encoded(manifest))
    catalog = {k: manifest[k] for k in ('schema', 'language', 'build', 'files')}
    path = ROOT / 'rambam/index.html'
    html = path.read_text()
    tag = '<script type="application/json" id="english-catalog">'
    if tag in html:
        before, rest = html.split(tag, 1)
        html = before + tag + encoded(catalog).decode() + rest[rest.index('</script>'):]
    else:
        html = html.replace('<script type="application/json" id="text-catalog">', tag + encoded(catalog).decode() + '</script>\n<script type="application/json" id="text-catalog">', 1)
    path.write_text(html)
    print(f'Built {len(files)} English readings, {sum(f["bytes"] for f in files.values()):,} bytes.', flush=True)
    print('Empty slots:', missing, '\nDifferent paragraph counts:', different, flush=True)


if __name__ == '__main__':
    main()
