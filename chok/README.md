# Chok L’Yisrael

Individual progress is saved with an in-flow Mark this part done button and
the day dialog's expandable checklist. The original ProgressV1 key accepts v1
whole-day marks unchanged; explicit part actions promote it to v2 with done dates
and a parts map of exact assigned references. Partial days fill blue, and complete
days fill fully. Mark day done and individual undo remain independent actions.
A gold milestone requires a complete Sunday-to-Friday Chok week, including all selected parts. All contributing days
share the gold tint; mixed days keep unrelated parts unfinished. Shabbos within the displayed month is darker in every state, including Done.
Adjacent-month cells all use the same gray, with saved readings and dates.
Backups preserve partials and whole days, with confirmed merging and failure
protection. The build adapter generates its own inline progress-map, keeping the
other calendars' data separate. See the Rambam README for the v2 schema.


Bookmark and the calendar options offer Auto / On / Off, with shared preference
`cjLearningBookmarkModeV1`. Auto resumes the date's last part/paragraph through
Read text and the latest active date through the main Continue learning button.
After marking the day Done, Continue learning advances to the next unfinished
assigned reading, resuming its existing place or starting its first part.
Shabbos/review dates without assignments are skipped without adding Done marks.
Undo and failed-save protection remain available; the saved schedule never wraps.
Chok uses `cjChokAutoPlaceV1:DATE` and `cjChokAutoLatestV1`, calendar
`chok-diaspora-v1`. On uses the fixed manual bookmark. Off pauses saving and resume
while retaining all places. Start over bypasses resume. Automatic saving never
changes manual bookmarks or Done marks. Legacy enabled automatic settings select
Auto until a new mode is saved. See the Rambam README for record validation and
stale-tab protection.

`/chok/` is the third choice on `/learning/`, beside Rambam and Kitzur. It uses
the same cream/navy calendar and compact reader, with six week rows, Shabbos
tint, swipe navigation, Hebrew above optional English, animated translation,
font controls, manual bookmarks/removal, Continue learning, Start over,
explicit Done/undo, refresh recovery, progress backups, .ics and print.
The logo returns to the learning chooser. It does not expose an All apps link.

## Schedule

The pinned range is December 1, 2026 through December 12, 2027, matching Rambam's
saved range. There are 377 dates, including 288 automatically assigned reading
days. Dates follow **Diaspora** weekly parshiyos, appropriate for Lakewood.
`sources/hebcal-2026.json` and `hebcal-2027.json` pin the published calendar.
The 54-parsha, 378-sheet Sefaria collection defines the selections:
<https://www.sefaria.org/collections/חק-לישראל>.

Each regular weekday takes that weekday's sheet for its upcoming Shabbos parsha.
Thursday includes a separately labeled Leil Shishi selection, for after nightfall.
Friday retains the collection's Torah completion and fixed haftarah selection.
Special-Shabbos and local haftarah customs can differ from that fixed selection.
Double portions include both portions' daily selections, labeled in the reader.

Do not invent a calendar rule for a custom not supplied by these sources.
Shabbos, major Yom Tov, Tisha B’Av, and weeks with no regular Shabbos parsha offer
earlier readings for review and a collection link, with no assumed assignment.
These are explicit portal conventions, not a ruling about those days' learning.
All dates retain an independent explicit Done mark.

## Text and provenance

The collection pins exact reference selections, instructions and musar. Reference
excerpts embedded in its sheets are not automatically treated as licensed text.
Referenced works are downloaded separately; every displayed part identifies its
actual reusable edition. Merged responses are replaced with an explicitly named
edition. Unknown-license content is removed from the public source archive.
Torah/Nevi’im/Kesuvim include distinct attributed Targum parts. Preparatory
instructions appear above their corresponding reading. Hebrew and Aramaic source
wording is retained; HTML formatting is removed and paragraph numbers within
the selected range are adapted. English keeps translator notes and explicit gaps.
This is a collection of source editions, not a transcription of one printed volume.

Zohar's current Sefaria Hebrew edition has unknown reuse permission. Its curated
Chok excerpts can also be narrower than the attached chapter references. The
Zohar adapter therefore uses pinned, openly licensed **Wikisource, Mantua-based
transcription**, matched to the actual sheet excerpts. It requires matching
opening/closing wording, at least 90 percent full-letter similarity and an
unambiguous passage. It copies only Wikisource's actual text, including its
spelling and punctuation, with a revision link and explicit edition note.
It never fills missing text by guessing, using a broader chapter or copying
the unknown-license edition. Unmatched selections remain visible gaps with
source-sheet links. English for those excerpts is not silently paired with a
larger Soncino chapter. `sources/zohar-mapping.json` records every match or gap;
`sources/gaps.json` lists all missing Hebrew/English selections.

Sources and source-written supplements have their own licenses, not one license
for the entire tool. See [LICENSE.md](sources/LICENSE.md). Hashes in
`sources/lock.json` pin the archives. There are no runtime Sefaria/Wikimedia API
calls; daily JSON is same-origin and SHA-256 verified before display. Failed
hashes or network requests show Retry, never unverified replacement text.

## Saved records

Progress: `cjChokProgressV1`, `{version:1,calendar:"chok-diaspora-v1",done:[dates]}`.
All view, bookmark, language and per-tab reading recovery keys start `cjChok`.
Reference identities `Chok SHEET:NODE` keep duplicate source references distinct,
including both portions on a double-parsha date; Targum adds a `T` suffix.
Every unit also retains its actual source reference, original sheet node and URL.
Storage writes, Web Lock, validated backup merging, stale bookmark protection and
blocked/malformed record handling come from the established reader. Never change
Rambam/Kitzur saved keys. `cjLearningTextSizeV1` is intentionally shared with the
other readers and is saved immediately after A−/A+.

## Rebuild and verify

Explicitly refresh external snapshots only when updating source data:

```
python scripts/chok/fetch-sources.py
python scripts/chok/fetch-texts.py
python scripts/chok/select-editions.py
python scripts/chok/fetch-wikisource.py
python scripts/chok/map-zohar.py
node scripts/chok/dates.mjs
python scripts/chok/build.py
```

Fetches use resumable caches outside the checkout. The mapping step also uses
the original sheet cache to read the curated Zohar excerpt. Review changes and
update source locks deliberately. Normal reader rebuilds need only the last
command and the pinned archives. Rebuild Chok whenever the Rambam reader
template changes, alongside the one-chapter and Kitzur builders.

Serve the repository on a fresh port and run `npm --prefix tests run test:chok`,
plus the learning, shared text-size, Kitzur and home directory checks after
chooser/reader changes. The source tests use an independent calendar engine and
HTML parser, check exact dated selections, every daily hash, reference mapping,
edition/licensing isolation, source words and Wikisource excerpts. Browser
checks cover phone geometry, actual reading/translation, independent records,
refresh recovery, source gaps, special dates, export, printing and portal history.
