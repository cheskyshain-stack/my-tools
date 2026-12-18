# Rambam Yomi: one chapter a day

Individual progress is saved with an in-flow Mark this perek done button and
the day dialog's expandable checklist. The original ProgressV1 key accepts v1
whole-day marks unchanged; explicit part actions promote it to v2 with done dates
and a parts map of exact assigned references. Partial days fill blue, and complete
days fill fully. Mark day done and individual undo remain independent actions.
A gold milestone requires a complete Rambam section. All contributing days
share the gold tint; mixed days keep unrelated parts unfinished. Shabbos within the displayed month is darker in every state, including Done.
Adjacent-month cells all use the same gray, with saved readings and dates.
Backups preserve partials and whole days, with confirmed merging and failure
protection. The build adapter generates its own inline progress-map, keeping the
other calendars' data separate. See the Rambam README for the v2 schema.


The shared Auto / On / Off bookmark modes use `cjLearningBookmarkModeV1`.
Auto resumes each day's last part/paragraph through Read text and the latest
active reading through the main Continue learning button. After marking a day
Done, Continue learning advances to the next unfinished assigned day, using its
existing automatic place or starting at the beginning. Undo and failed-save
protection remain available; completion never wraps past the saved schedule.
This uses independent
`cjRambamOneAutoPlaceV1:DATE` records and `cjRambamOneAutoLatestV1`, calendar
identity `rambam-yomi-1`. On uses the fixed manual bookmark. Off pauses saving and
resume without clearing saved places. Manual bookmarks and Done marks stay
separate; Start over bypasses resume. See the parent README for legacy settings
and stale-tab protection.

The small segmented control in the blue Rambam header switches between three
chapters and one chapter. This is the one-chapter view of the same app and PWA,
using the shared `/rambam/manifest.json`. It has the same reader, translation,
bookmarks/removal, explicit Done/undo, refresh recovery, backups, print, sharing,
calendar downloads and stable six-row calendar.
The shared grid height is measured once for each current view/width/font and
reused while changing dates. Resizing, changing view or loading fonts remeasures
the complete set of months, without repeating that work on every month switch.

The saved calendar covers the **entire one-chapter cycle, February 3, 2026 through
November 15, 2028: 1,017 daily readings**. Its bounds are the consecutive published
introduction starts on February 3, 2026 and November 16, 2028, with Kings and Wars
12 as its final reading. The calendar counter counts completed days out of this
full cycle, while the compact Day X of 1,017 label and day details identify the
selected day's position. The introductory assignments are included in that total.
Never take the first chapter of a three-chapter day's reading or advance by an
arithmetic date offset to invent assignments.

Assignments come from Hebcal's Daily Rambam (one chapter) calendar:
<https://www.hebcal.com/learning/rambam1>. Its published download is pinned at
`../sources/hebcal-rambam1-2026-2029.ics`, SHA-256
`c09899d06a53e741b253ab348e34b8de594ee12d3905b919140ff29c8bf7cd5d`.
Calendar data via Hebcal, CC BY 4.0. The source URL, download URL and hash are in
`schedule.json`; credit is shown inside the options disclosure. The full pinned
source includes other years, but this dataset uses precisely the complete cycle
between those published boundaries. No assignments are extrapolated. The earlier
377-day window is a subset of this cycle: its dates, file bytes, references and
saved-record identities remain unchanged. No browser-storage migration runs.

Every daily Hebrew and English file contains exactly the assigned reading,
extracted unchanged from the existing hash-verified Rambam snapshots. Original
paragraph numbers, translator notes, versions and license credits remain intact.
Introductory paragraph ranges retain their original numbers. The published
multi-chapter contents ranges and Prayer 4-5 retain their individual source parts.
`source-units.json` records the published assignment and each extracted reference,
original source reference, daily snapshot and SHA-256. Both catalogs pin all
2,034 generated daily files. `scripts/rambam/one-dates.mjs` generates daytime
Hebrew date labels offline with Node's ICU Hebrew calendar; a separate arithmetic
calendar verifies every date in the data test. This requires no new
runtime Sefaria requests and mixes no editions. See both LICENSE.md files.

Independent records use `cjRambamOneProgressV1`, calendar `rambam-yomi-1`,
`cjRambamOneBookmarkV1`, `cjRambamOneViewV2`,
`cjRambamOneReadingLanguageV1` and per-tab `cjRambamOneReadingSessionV1`.
The Web Lock is `cj-rambam-one-progress-v1`. Three-chapter records and backups
remain unchanged; progress imports from the other track are rejected. Do not
merge the tracks' checkmarks, bookmarks, view or recovery state.

`cjRambamTrackV1` remembers the selected track. The chooser opens that track, and
a fresh bare `/rambam/` launch honors it. Explicit legacy `/rambam/?date=...`
links always refer to the three-chapter calendar. Reloads and Back/Forward retain
the current track. The header switch carries the selected calendar date to the
other track when it supports that date. For earlier/later dates, the shorter
three-chapter calendar opens its nearest boundary without changing any saved
one-chapter records. One-chapter shared links and calendar event URLs use `/rambam/one/`,
with distinct `rambam-1-DATE` ICS UIDs. The logo returns to `/learning/`.

Rebuild after common reader changes:

```sh
python3 scripts/rambam/build-one.py
python3 scripts/kitzur/build.py
```

The first script adapts the current three-chapter page and copies exact source
units. The Kitzur adapter explicitly strips the Rambam-only track switch and
preference code. The original three-chapter source, dates and text files are not
changed. Run `npm run test:rambam-one`, the original Rambam suite, the Kitzur and
learning suites, and the home directory test on a fresh HTTP port.

The independent data test parses the published ICS separately, checks all dates,
references and hashes, and deep-compares every Hebrew/English unit to its pinned
original. Browser checks cover switching, independent records, one assigned
chapter, translations, refresh/start-over, cross-tab progress, backup rejection,
ICS/share/print, six viewport sizes, integrity retry, remembered selection and
native portal Back/Forward. The full-cycle test also checks older saved records,
both bookmark modes, introductory ranges, 2026-2028 month labels, leap day,
first/last dates, track boundary handling, 1,017 completion marks and backups.

Reading text size is shared with the other study readers through
`cjLearningTextSizeV1`, independently of the track-specific learning records.
A−/A+ saves the preference immediately for refreshes, new tabs and future visits.
A valid preference overrides a stale tab-recovery font size.
