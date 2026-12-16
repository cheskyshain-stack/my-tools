"""Independently check the transcription using Poppler's visual word boxes."""
import calendar
import hashlib
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
data = json.loads((ROOT / 'rambam/schedule.json').read_text())
pdf = ROOT / 'rambam/cycle-47.pdf'
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == data['sourceSha256']
xml = subprocess.check_output(['pdftotext', '-bbox', str(pdf), '-'])
words = ET.fromstring(xml).findall('.//{*}word')
norm = lambda s: re.sub(r'\s', '', s)

for entry in data['entries']:
    _, month, day = map(int, entry['date'].split('-'))
    slot = (calendar.weekday(2027, month, 1) + 1) % 7 + day - 1
    weeks = len(calendar.Calendar(firstweekday=6).monthdayscalendar(2027, month))
    x = 18 + (month-1) % 3 * 1198/3 + slot % 7 * 389.333333/7
    y = 91 + (month-1) // 3 * 178.75 + slot // 7 * 140.75/weeks
    contained = [w for w in words if x < float(w.attrib['xMin']) + .3
                 and float(w.attrib['xMax']) < x + 55.62 + .3
                 and y < float(w.attrib['yMin'])
                 and float(w.attrib['yMax']) < y + 140.75/weeks + .3]
    header = [w for w in contained if float(w.attrib['yMin']) < y + 7.5]
    reading = [w for w in contained if w not in header]
    # Header places its English numeral at left and its Hebrew date at right.
    numeral = [w for w in header if w.text.isdigit()]
    assert len(numeral) == 1 and numeral[0].text == str(day), entry['date']
    heb_words = sorted((w for w in header if w not in numeral),
                       key=lambda w: -float(w.attrib['xMin']))
    assert norm(' '.join(w.text[::-1] for w in heb_words)) == norm(entry['hebrew']), entry['date']
    rows = []
    for word in sorted(reading, key=lambda w: float(w.attrib['yMin'])):
        if not rows or float(word.attrib['yMin']) - float(rows[-1][0].attrib['yMin']) > 2:
            rows.append([])
        rows[-1].append(word)
    # Poppler outputs each Hebrew word visually reversed. Restore the RTL
    # words in each physical line before comparing logical reading order.
    text = ' '.join(' '.join(w.text[::-1] if re.search('[א-ת]', w.text) else w.text
                            for w in sorted(row, key=lambda w: -float(w.attrib['xMin'])))
                    for row in rows)
    assert norm(text) == norm(''.join(entry['reading'])), (entry['date'], text)

print('Poppler independently verified all 339 dates, Hebrew dates and exact daily readings.')
