# Kitzur Shulchan Aruch Yomi

Individual progress is saved with an in-flow Mark this part done button and
the day dialog's expandable checklist. The original ProgressV1 key accepts v1
whole-day marks unchanged; explicit part actions promote it to v2 with done dates
and a parts map of exact assigned references. Partial days fill blue, and complete
days fill fully. Mark day done and individual undo remain independent actions.
A gold milestone requires a siman, only after every original source seif is covered. All contributing days
share the gold tint; mixed days keep unrelated parts unfinished. Shabbos within the displayed month is darker in every state, including Done.
Adjacent-month cells all use the same gray, with saved readings and dates.
Backups preserve partials and whole days, with confirmed merging and failure
protection. The build adapter generates its own inline progress-map, keeping the
other calendars' data separate. See the Rambam README for the v2 schema.


The Bookmark menu and calendar options offer Auto / On / Off through shared
`cjLearningBookmarkModeV1`. Auto resumes each day's last part/paragraph through
Read text and the latest active reading through the main Continue learning
button. When that day is Done, Continue learning advances to the next unfinished
assigned reading, resuming its existing place or starting its first part. Review
and appendix dates without text are skipped without adding Done marks. Undo and
failed-save protection remain available, and the saved schedule never wraps.
Positions use `cjKitzurAutoPlaceV1:DATE` and a `cjKitzurAutoLatestV1`
pointer, calendar `kitzur-artscroll-5787`. On uses the fixed manual bookmark. Off
pauses bookmark saving and resume while retaining all saved places. Start over
bypasses resume; manual bookmarks and Done marks are not changed by automatic
saving. Legacy enabled automatic settings select Auto until a new mode is saved.
See the Rambam README for validation and stale-tab protection.

Separate from `/rambam/`, reached through `/learning/`. The portal's original
`rambam` pin identifier is retained for Learning Calendars so existing pins survive.
The Rambam route, text and saved records remain unchanged.

Assignments follow ArtScroll's official 2026–2027 Kitzur Yomi calendar:
<https://www.artscroll.com/images/siteimages/Kitzur_Shulchan_Aruch_calendar_2026-2027_download.pdf>.
The pinned PDF has 355 assigned dates, October 5, 2026 through October 24, 2027.
Thirty Adar I dates, February 8 through March 9, 2027, are explicitly catch-up or
review days under the PDF's footnote. The app shows all 385 dates and offers a
picker for earlier assigned readings on review days. Opening one selects its actual
assigned date; the review date's independent Done mark is preserved.

One printed Gregorian date is wrong: the November 26 row says 30, but its weekday,
16 Kislev, and neighboring rows identify November 26. Only that date is corrected;
its assignment stays unchanged. The correction is recorded in transcription.json.
No extrapolated future schedule or different leap-year track is used.

The 221-siman Hebrew text uses Torat Emet 357 (CC BY-NC). English uses Rabbi Avrohom
Davis / Metsudah, 1996 (CC BY), both via Sefaria. See both LICENSE.md files. The
selected translation lacks Siman 32. The Klalim appendix, assigned September 17,
2027, is not included in either text. These gaps are explicit in the reader/day
popup, never replaced with a different assignment or invented text. Hebrew and
English preserve source seif numbers and footnotes. Complete daily payloads are
served from this origin with exact-byte SHA-256 validation and independent retries.

The existing Rambam reader is the build template. `scripts/kitzur/build.py` adapts
its route, calendar data, references, licenses and state identities into a separate
self-contained page. Regenerate after future common reader improvements; never
copy data or saved keys between the studies. The browser suite specifically tests
reference validation, bookmarks, cross-tab progress and refresh recovery because
those depend on the adapter. All existing reader controls, paragraph animation,
font sizes, notes, bookmarks/removal, explicit Done/undo, backups, printing, ICS,
calendar gestures, Month/Year/List and validated tab recovery are carried over.

Independent keys: `cjKitzurProgressV1`, `cjKitzurViewV2`,
`cjKitzurReadingLanguageV1`, `cjKitzurBookmarkV1`, and per-tab
`cjKitzurReadingSessionV1`. Progress calendar ID: `kitzur-artscroll-5787`.
The header logo in both calendars links to `/learning/`. There is no All apps/home
shortcut inside either study calendar.

Rebuild offline from pinned sources, from the repository root:

```sh
python3 scripts/kitzur/extract.py
node scripts/kitzur/dates.mjs
python3 scripts/kitzur/build.py
```

`fetch-texts.py` is an explicit source-update tool with two concurrent requests,
pinned edition checks and an outside-checkout cache. Review and replace
`sources/sefaria-texts.json.gz` deliberately after a source update. Builds use the
pinned archive, not a live API. `text-provenance.json` records source URLs, retrieval
times, response hashes and gaps. Both catalogs pin all 708 daily files.

Verify on a fresh HTTP port:

```sh
python3 tests/kitzur-data-test.py
CJ_BASE_URL=http://127.0.0.1:8391 node tests/kitzur-test.mjs
CJ_BASE_URL=http://127.0.0.1:8391 node tests/home-directory-test.mjs
```

The data test uses Poppler independently of the Fitz extractor for all 355 printed
assignments. It checks all daily hashes and 5,503 source segments against the pinned
raw editions using an independent HTML parser and letter/digit counts. Dates are
also checked against ICU's Hebrew calendar. Browser verification covers all views,
six viewport sizes, split-siman boundaries, text/translation, source gaps, review,
bookmark/remove, refresh, separate storage, cross-tab Done, failed-hash retry,
385-date ICS, print and navigation through the portal iframe.

**Continue learning** and **Start over** are always visible as compact buttons
in the top toolbar. Continue learning follows the chosen bookmark mode: latest
automatic place in Auto, fixed manual bookmark in On, disabled in Off or when no
valid place exists. **Start over** opens
today's first assigned seif while keeping the manual bookmark and Done marks.
Review and appendix dates open their day details, and an out-of-range Today is
identified explicitly. Refresh recovery follows the current reading separately.

Every month has six rows and 42 cells, with gray filler cells including fully empty
last weeks. All months share a measured grid height at the current width, preserving
complete readings. This comes from the common Rambam template. No large bookmark
panel appears, and saved marks/bookmarks stay separate between calendars.

A−/A+ remembers the reading size in the shared browser preference
`cjLearningTextSizeV1`. Both Rambam tracks and Kitzur use it on future reader
opens, including refreshes and new tabs. It never changes the separate bookmark
or progress records. Rebuild this page from the common template after changes.
