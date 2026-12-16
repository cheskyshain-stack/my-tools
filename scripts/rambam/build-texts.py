"""Pin Sefaria's Hebrew Rambam editions and build each assigned day's reading.

Run from the checkout root. Only Python's standard library is required.
Downloads are cached outside the public checkout. The generated text, licensed
CC BY-NC and CC BY-SA by its sources, is separate from the application code.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import time
from urllib.parse import quote, unquote, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT.parent / 'rambam-sefaria-primary-cache'
OUTPUT = ROOT / 'rambam/texts'
VERSION = 'Torat Emet'
LICENSE = 'CC-BY-NC'
INTRODUCTIONS = {'Transmission of the Oral Law', 'Positive Mitzvot', 'Negative Mitzvot', 'Overview of Mishneh Torah Contents'}


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


def references():
    raw = (ROOT / 'rambam/sources/hebcal-rambam3-2026-2028.ics').read_text()
    source = re.sub(r'\n[ \t]', '', raw)
    result = {}
    for event in source.split('BEGIN:VEVENT')[1:]:
        day = '-'.join(re.search(r'^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})', event, re.M).groups())
        if not '2027-01-08' <= day <= '2027-12-12':
            continue
        description = re.search(r'^DESCRIPTION:(.*)$', event, re.M)[1]
        refs = [unquote(urlparse(url).path[1:]).replace('_', ' ')
                for url in re.findall(r'https://www\.sefaria\.org/[^\\\s]+', description)]
        assert refs and all(ref.startswith('Mishneh Torah, ') for ref in refs), day
        result[day] = refs
    assert len(result) == 339
    return result


def get_book(book, supplement=False):
    introduction = supplement or book.removeprefix('Mishneh Torah, ') in INTRODUCTIONS
    expected_license = 'CC-BY-SA' if introduction else LICENSE
    valid_version = lambda value: value == 'Wikisource Mishneh Torah' if introduction else value.startswith(VERSION + ' ')
    key = sha256((book + ('|Wikisource' if supplement else '')).encode()).hexdigest()[:20]
    cache = CACHE / (key + '.json')
    if cache.exists():
        saved = json.loads(cache.read_text())
        assert saved['book'] == book and valid_version(saved['versionTitle']) and saved['license'] == expected_license
        return book, saved
    url = ('https://www.sefaria.org/api/texts/' + quote(book.replace(' ', '_'), safe=',_')
           + '?context=0&commentary=0&pad=0&lang=he')
    if introduction:
        url += '&vhe=Wikisource_Mishneh_Torah'
    for attempt in range(4):
        try:
            request = Request(url, headers={'User-Agent': 'CJ-Portal-Rambam-Calendar/1.0', 'Accept': 'application/json'})
            with urlopen(request, timeout=45) as response:
                raw = response.read()
            data = json.loads(raw)
            if not data.get('heVersionTitle'):
                versions = [v for v in data.get('versions', []) if v.get('language') == 'he'
                            and v.get('versionTitle', '').startswith(VERSION + ' ')
                            and v.get('license') == LICENSE]
                assert len(versions) == 1, (book, 'Select an explicit Hebrew edition')
                url += '&vhe=' + quote(versions[0]['versionTitle'].replace(' ', '_'))
                with urlopen(Request(url, headers={'User-Agent': 'CJ-Portal-Rambam-Calendar/1.0'}), timeout=45) as response:
                    raw = response.read()
                data = json.loads(raw)
            assert not data.get('error'), (book, data.get('error'))
            assert valid_version(str(data.get('heVersionTitle'))), (book, data.get('heVersionTitle'))
            assert data.get('heLicense') == expected_license, (book, data.get('heLicense'))
            assert data.get('sections') == [], (book, 'API returned only part of the book')
            assert data.get('textDepth') in (1, 2) and isinstance(data.get('he'), list) and data['he'], book
            # Do not copy the separately licensed English translation returned
            # by the older API. This pinned edition contains only Hebrew.
            saved = {'book': book, 'heTitle': data['heTitle'], 'depth': data['textDepth'],
                     'sectionNames': data['sectionNames'], 'versionTitle': data['heVersionTitle'],
                     'license': data['heLicense'], 'versionSource': data['heVersionSource'],
                     'apiUrl': url, 'retrievedAt': datetime.now(timezone.utc).isoformat(),
                     'sourceResponseSha256': sha256(raw).hexdigest(), 'he': data['he']}
            cache.write_bytes(encoded(saved))
            time.sleep(.35)
            return book, saved
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1 + attempt * 2)


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() in ('br', 'p', 'div', 'li'):
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag.lower() in ('p', 'div', 'li'):
            self.parts.append('\n')

    def handle_data(self, value):
        self.parts.append(value)


def plain(value):
    assert isinstance(value, str)
    parser = PlainText()
    parser.feed(value)
    return ''.join(parser.parts).strip()


def gematria(number):
    text = ''
    for value, letter in [(400, 'ת'), (300, 'ש'), (200, 'ר'), (100, 'ק'), (90, 'צ'), (80, 'פ'),
                          (70, 'ע'), (60, 'ס'), (50, 'נ'), (40, 'מ'), (30, 'ל'), (20, 'כ')]:
        while number >= value:
            text += letter
            number -= value
    if number in (15, 16):
        text += 'טו' if number == 15 else 'טז'
    else:
        if number >= 10:
            text += 'י'
            number -= 10
        if number:
            text += 'אבגדהוזחט'[number-1]
    return text + '׳' if len(text) == 1 else text[:-1] + '״' + text[-1]


def unit(book, chapter, start, end):
    rows = book['he'] if chapter is None else book['he'][chapter-1]
    assert isinstance(rows, list) and 1 <= start <= end <= len(rows), (book['book'], chapter, start, end, len(rows))
    segments = [{'n': n, 'label': gematria(n), 'text': plain(rows[n-1])} for n in range(start, end+1)]
    assert any(segment['text'] for segment in segments), (book['book'], chapter, 'empty chapter')
    # Empty aligned slots are kept by their source numbers and reported, never
    # filled from another edition or renumbered.
    ref = book['book'] + (f' {chapter}' if chapter is not None else f' {start}-{end}')
    he_ref = book['heTitle'] + (' ' + gematria(chapter) if chapter is not None else '')
    if chapter is not None and (start != 1 or end != len(rows)):
        ref += f':{start}-{end}'
        he_ref += ':' + gematria(start) + '-' + gematria(end)
    return {'ref': ref, 'heRef': he_ref, 'versionTitle': book['versionTitle'], 'license': book['license'], 'segmentName': book['sectionNames'][-1], 'segments': segments}


def units_for(reference, books, supplements=None):
    name, address = reference.split('.', 1)
    book = books[name]
    bounds = address.split('-')
    start = list(map(int, bounds[0].split('.')))
    end = list(map(int, bounds[-1].split('.')))
    assert len(start) == len(end) and len(start) <= book['depth'], reference
    if book['depth'] == 1:
        assert len(start) == 1
        return [unit(book, None, start[0], end[0])]
    result = []
    for chapter in range(start[0], end[0]+1):
        selected = (supplements or {}).get(name + ' ' + str(chapter), book)
        rows = selected['he'][chapter-1]
        first = start[1] if len(start) == 2 and chapter == start[0] else 1
        last = end[1] if len(end) == 2 and chapter == end[0] else len(rows)
        result.append(unit(selected, chapter, first, last))
    return result


def main():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(exist_ok=True)
    refs = references()
    names = sorted({reference.split('.')[0] for values in refs.values() for reference in values})
    books = {}
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(get_book, name) for name in names]
        for future in as_completed(futures):
            name, data = future.result()
            books[name] = data
            if len(books) % 8 == 0 or len(books) == len(names):
                print(f'Pinned {len(books)}/{len(names)} Hebrew books', flush=True)
    schedule = json.loads((ROOT / 'rambam/schedule.json').read_text())
    earlier = json.loads((ROOT / 'rambam/earlier.json').read_text())
    # The assigned Haggadah is chapter 9 in Sefaria's Wikisource edition.
    # Torat Emet ends this book at chapter 8. Identify the supplement separately,
    # rather than silently appending text to the Torat Emet edition.
    supplements = {'Mishneh Torah, Leavened and Unleavened Bread 9':
                   get_book('Mishneh Torah, Leavened and Unleavened Bread', supplement=True)[1]}
    edition = {'title': 'Sefaria Hebrew editions', 'license': 'CC-BY-NC / CC-BY-SA', 'source': 'Sefaria',
               'sourceUrl': 'https://www.sefaria.org',
               'selection': 'Torat Emet for halakhic books; Wikisource Mishneh Torah for the four introductory lists and the Haggadah supplement. Each reading identifies its edition and license.',
               'formatting': 'HTML formatting removed; wording and source paragraph numbers preserved.'}
    files = {}
    empty = []
    for entry in schedule['entries']:
        key = entry['date']
        units = [part for reference in refs[key] for part in units_for(reference, books, supplements)]
        payload = {'schema': 1, 'readingKey': key, 'english': earlier['pdfEnglish'][key],
                   'edition': edition, 'assignedRefs': refs[key], 'units': units}
        raw = encoded(payload)
        (OUTPUT / (key + '.json')).write_bytes(raw)
        files[key] = {'sha256': sha256(raw).hexdigest(), 'bytes': len(raw), 'units': len(units), 'refs': refs[key],
                      'segments': sum(len(part['segments']) for part in units)}
        empty += [(key, part['ref'], row['n']) for part in units for row in part['segments'] if not row['text']]
    assert len(files) == 339
    manifest = {'schema': 1, 'edition': edition, 'files': files,
                'books': {name: {k: v for k, v in data.items() if k != 'he'} | {'heSha256': sha256(encoded(data['he'])).hexdigest()}
                          for name, data in sorted(books.items())},
                'supplements': {name: {k: v for k, v in data.items() if k != 'he'} | {'heSha256': sha256(encoded(data['he'])).hexdigest()}
                                for name, data in supplements.items()}, 'emptyAlignedSegments': empty}
    manifest['build'] = sha256(encoded(files)).hexdigest()[:16]
    (OUTPUT / 'index.json').write_bytes(encoded(manifest))
    html_path = ROOT / 'rambam/index.html'
    html = html_path.read_text()
    tag = '<script type="application/json" id="text-catalog">'
    catalog = {'schema': 1, 'build': manifest['build'], 'edition': edition, 'files': files}
    if tag in html:
        before, rest = html.split(tag, 1)
        html = before + tag + encoded(catalog).decode() + rest[rest.index('</script>'):]
    else:
        html = html.replace('<script type="application/json" id="schedule-data">',
                            tag + encoded(catalog).decode() + '</script>\n<script type="application/json" id="schedule-data">', 1)
    html_path.write_text(html)
    print(f'Built {len(files)} daily readings, {sum(v["bytes"] for v in files.values()):,} bytes. Empty aligned slots: {len(empty)}', flush=True)
    if empty:
        print('Empty slots:', empty[:30], flush=True)


if __name__ == '__main__':
    main()
