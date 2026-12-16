"""Extract the uploaded Cycle 47 calendar without OCR or a substituted schedule.

Run from the repository root with Python 3 and PyMuPDF installed.
The PDF contains vector text and a drawn rectangle for every calendar cell.
Use those cells, rather than whole-page reading order, to keep dates separate.
"""
import calendar
import datetime as dt
import hashlib
import json
from pathlib import Path
import fitz

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'rambam/cycle-47.pdf'
TARGET = ROOT / 'rambam/schedule.json'


def extract():
    pdf = fitz.open(SOURCE)
    assert len(pdf) == 1
    page = pdf[0]
    rects = [d['rect'] for d in page.get_drawings()]
    entries = []
    months = []
    # This PDF's printed geometry: three columns and four rows of months.
    for month in range(1, 13):
        left = 18 + ((month - 1) % 3) * (1198 / 3)
        top = 62 + ((month - 1) // 3) * 178.75
        header = page.get_text(clip=fitz.Rect(left, top, left + 389.334, top + 17))
        heb_months = header.split(calendar.month_name[month].upper())[1].strip()
        months.append(heb_months)
        weeks = calendar.Calendar(firstweekday=6).monthdayscalendar(2027, month)
        for week, days in enumerate(weeks):
            for weekday, day in enumerate(days):
                if not day:
                    continue
                x = left + weekday * (389.333333 / 7)
                y = top + 29 + week * (140.75 / len(weeks))
                cells = [r for r in rects if abs(r.x0-x) < .01 and abs(r.y0-y) < .01
                         and 23 < r.height < 29 and 55 < r.width < 56]
                assert len(cells) == 1, (month, day, cells)
                text = page.get_text(clip=cells[0]).strip()
                date = dt.date(2027, month, day)
                in_cycle = dt.date(2027, 1, 8) <= date <= dt.date(2027, 12, 12)
                if not in_cycle:
                    assert not text, (date, text)
                    continue
                lines = text.splitlines()
                assert lines[0].startswith(str(day)), (date, lines)
                heb_date = lines[0][len(str(day)):].strip()
                assert heb_date and len(lines) > 1, (date, lines)
                # The source prints the two Hebrew years in its title. Rosh
                # Hashana 5788 is October 2; retain each cell's date spelling.
                heb_year = 5787 if date < dt.date(2027, 10, 2) else 5788
                reading = lines[1:]
                if date == dt.date(2027, 3, 4):
                    # The PDF's mixed RTL/plus glyph stream extracts in the
                    # wrong logical order. Retain the printed visual wording.
                    assert reading[0] == ' הגדה+ חמץ ומצה ח׳'
                    reading[0] = 'חמץ ומצה ח׳ + הגדה'
                entries.append({'date': date.isoformat(), 'hebrew': heb_date,
                                'hebrewYear': heb_year, 'reading': reading})
    assert len(entries) == 339
    first = dt.date.fromisoformat(entries[0]['date'])
    assert all(e['date'] == (first + dt.timedelta(days=i)).isoformat()
               for i, e in enumerate(entries))
    return {'cycle': 47, 'year': 2027, 'track': 'Three chapters a day',
            'start': entries[0]['date'], 'end': entries[-1]['date'],
            'sourceFile': 'cycle-47.pdf',
            'sourceSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
            'sourceCredit': 'Daily schedule: Chabad.org / Hebcal; Hebrew dates: Jewish calendar; abbreviated section titles',
            'hebrewMonths': months, 'entries': entries}


if __name__ == '__main__':
    data = extract()
    TARGET.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    html_path = ROOT / 'rambam/index.html'
    if html_path.exists():
        html = html_path.read_text()
        start = '<script type="application/json" id="schedule-data">'
        before, rest = html.split(start, 1)
        _, after = rest.split('</script>', 1)
        html_path.write_text(before + start + json.dumps(data, ensure_ascii=False, indent=2)
                             + '</script>' + after)
    print(f"Extracted {len(data['entries'])} consecutive dates: {data['start']} to {data['end']}")
