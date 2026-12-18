# Rambam Yomi

`/rambam/` is a public calendar and browser-local learning tracker in Jewish
Life. It includes 377 consecutive daily readings, December 1, 2026 through
December 12, 2027, in the three-chapters-a-day track. The user explicitly chose
the beginning of December 2026 for the retroactive extension. Do not move that
start when another month arrives. The opening introduction and mitzvah lists
from the supplied Cycle 47 PDF are included exactly as printed.

The supplied PDF is pinned as `cycle-47.pdf`, SHA-256
`9645d8a31edd197981a8625e737eb971271b892e86b1f19055eb00be59ce4667`.
Its footer credits Chabad.org / Hebcal for the daily schedule and labels its
section names as abbreviated. The original credit is kept in internal provenance records. Preserve the PDF's Hebrew spelling,
chapter numbers, split readings and dates. No automatic cycle extrapolation.

`schedule.json` is the reviewable transcription. The same data is inlined into
`index.html` so reading a date never needs another fetch. Regenerate both from
the pinned PDF with `python3 scripts/rambam/extract.py` (requires PyMuPDF).
This uses each drawn date cell and embedded logical Hebrew text, with no OCR.
March 4's mixed RTL/plus glyph order is explicitly restored to the printed
wording, `חמץ ומצה ח׳ + הגדה`, without changing its letters or assignment.
`python3 scripts/rambam/verify-source.py` independently checks all 339 readings
and header dates using Poppler, including exact reading order. The browser suite
also checks every Hebrew date against ICU's Hebrew calendar and the inline/JSON
identity. The years from the title are 5787 and 5788, with the year transition
on October 2, 2027.

## Earlier dates

`earlier.json` adds 38 Cycle 46 readings, December 1, 2026 through January 7,
2027, from Hebcal's published Daily Rambam (3 Chapters) calendar. The downloaded
2026-2028 .ics is pinned in `sources/`, SHA-256
`316329b917b060faa2859373bb1c2e7ebabad1d568cc4626c7de1e1ab3b3e012`.
The URL and download date are in the JSON. Regenerate its JSON and inline copy
with `node scripts/rambam/build-earlier.mjs`. Each dated published English
reading, including all chapter ranges, must match an equivalent published 2027
reading before reusing the PDF's abbreviated Hebrew label. No date-offset
extrapolation is used. Earlier Hebrew dates use ICU, checked independently
against the birthday tool's calendar engine. The original 339 PDF entries stay
unchanged. The user clarified that ChatGPT generated the supplied PDF and does
not want references to it in the product. Retain these internal provenance
records, but do not restore source footers, day source links, print attribution
or PDF references in calendar downloads.

## Layout and navigation

The user supplied `COMPACT-CALENDAR-STYLE-AND-SCROLL-HANDOFF.md` from the
zmanim-tool congregation calendar. This port follows its cream `#faf7f0`, navy
`#142b46`, restrained gold selection, white cells, Shabbos tint and circular
navy Today badge. Month is the default compact view. English numbers are at the
top, whole-word Hebrew readings in the middle, and Hebrew dates at the bottom.
The user clarified that only the Rambam reading should be centered. English
numbers stay at top left, Hebrew dates at bottom right, and the done checkmark
in a corner. Tap a day for its full Hebrew/English reading, previous/next day and
explicit Mark done toggle. Native dialogs scroll internally. Year is an optional
three-column overview with navy month strips resembling the PDF; it reflows to
two or one column. List remains available.

The user's latest instruction prioritizes full readable information over fitting
the month into one viewport. This supersedes the handoff's compact-height rule.
The user then preferred the earlier compact spacing and supplied a June 2027
screenshot as the reference. Every month now has six week rows and 42 cells, including complete gray filler
rows. Rows start at 72px. All months at the current width share the tallest
natural six-row grid height, preserving every full reading. Reading text is smaller and bold (9px to 11px depending on
width), with tighter line spacing. The page can scroll vertically in short
windows; JavaScript never shrinks or hides a reading to fit a cell. Keep whole
Hebrew words, normal line wrapping, centered readings and no horizontal page
overflow. Resizing and font loading must preserve the selection and focused drafts.

Gold marks the true cycle beginning (January 8, 2027), not the first date in the
displayed range or the final day. The user asked for a subtle new-section cue:
only the new section's name changes to muted plum, without a purple stripe or
shaded day. The same inline treatment appears in Month/Year/List and details.
This marks a new section whose published
chapter reference begins at Perek 1. Exclude the four introductory lists, and
do not mistake Perek 10 or 11 for Perek 1. Parse book names containing commas
without splitting them. Mixed readings must flag a new section even when that
day finishes the preceding one. All 91 such days across the saved range carry
the class in Month/Year/List and name the new section in the day details. The
legend, tooltip and accessible label explain the cues. Keep the Shabbos tint
and the independent navy done checkmark. The user does not want green progress
controls. The mark button uses navy/white when unmarked and pale blue/navy when
done; hover and active states must retain readable contrast, including Android's
sticky hover after a tap.

Month swipes require `max(45px, 15% of width)`, 1.4 horizontal dominance and at
most 1200ms. Prevent competing gestures only after a clearly horizontal 10px
move. Keep vertical scrolling and pinch zoom native. Commit on the next frame;
suppress synthetic clicks for 500ms. Horizontal wheels normalize line/page
units and accumulate 70px; advance once per burst, including inertia across the
new month's DOM. A gap over 200ms starts another burst. Vertical wheels never
change months. Arrow/Home/End keys move the focused day, PageUp/PageDown change
month. All paths use the full saved bounds. The shul's login, private permissions,
three-month limit, Messages tab and server caches do not apply to this fully
inlined public schedule.

`cjRambamViewV2` keeps view, month and date on refresh. The old V1 preference is
left intact. `?date=YYYY-MM-DD` selects a date; `&detail=1` opens it. Shared links
include that flag and no progress. X, Escape and an outside click/tap remove
the flag immediately and dismiss the daily dialog in the same way. A backdrop
gesture must start outside the dialog, so dragging from its contents does not
accidentally close it. Dismissal never changes progress. Midnight
and resume update Today without moving selection or rewriting focused fields.
Outside the saved range, the notice is explicit and Today selects the nearest
boundary.

The user explicitly requested no direct access to All apps from this calendar.
There is no portal/home link. The header logo links to `/learning/`, the chooser
for Rambam and Kitzur, as the user subsequently requested.

## Progress

Bookmark offers **Auto / On / Off** in the reader menu and calendar options.
**Auto** remembers each date's last part, paragraph and position. Read text resumes
that day's place, and the main Continue learning opens the latest active reading.
After explicitly marking that day Done, Continue learning moves to the next later
unfinished assigned reading. It resumes that date's automatic place if already
started, otherwise its first part at the top. It skips completed and nonreading
review dates without adding checkmarks, and stops clearly at the schedule's end.
Undo brings the completed day's place back until another reading becomes latest.
Done remains a whole-day toggle; Next advances parts within the current day.
**On** enables manual Save this place and resumes that fixed bookmark. **Off**
pauses bookmark saving and resume while keeping all saved places. Start over
bypasses resume. Automatic saving never changes manual bookmarks or Done marks.

The readers share `cjLearningBookmarkModeV1` (`{version:1,mode}`). If absent, the
legacy `cjLearningAutoBookmarkV1` enabled=true selects Auto, otherwise On; loading
does not rewrite old settings. This track uses separate
`cjRambamAutoPlaceV1:DATE` records and a `cjRambamAutoLatestV1` latest-date pointer.
A valid pointer wins over daily timestamps so a background tab's delayed save
cannot replace the latest active date. Without a valid pointer, daily records are
validated newest first, including places saved before this update. Corrupt records
and newer cross-tab places are retained. These browser-local places are separate
from the progress backup and per-tab refresh recovery.

`cjRambamProgressV1` accepts the original
`{version:1, calendar:"rambam-yomi-3", done:[dates]}` and the part-aware version 2:
`{version:2,calendar:"rambam-yomi-3",done:[dates],parts:{date:[assignedRefs]}}`.
The original record is not rewritten when loading. Marking a perek or restoring a
v2 backup promotes it; clients that only understand v1 refuse to overwrite v2.
Full dates are canonical in done and only incomplete dates appear in parts.

At a perek's end, **Mark this perek done** saves that perek. The day details also
have a Perakim disclosure with checkboxes for all assigned chapters. Introductory
units are labeled reading parts. Blue fills a square proportionally; marking all
parts completes the day. **Mark day done** marks every part together. Undoing a
single perek keeps the other completed perakim, and undoing a whole day clears
that date's part marks. Auto Continue learning selects the next unfinished part
when the bookmarked part is complete; its original source paragraph anchor is
preserved. Manual On stays at the fixed bookmark.

The inline progress-map is generated from exact source assignments by
`scripts/learning/build-progress.py`. Complete source coverage of a section makes
all its contributing days gold, with a siyum marker on its last date. Separate
cycles do not share credit. A mixed day can be gold for the finished section while
its unrelated perek remains unfinished. Truncated sections at the saved range's
boundary cannot be assumed complete. Undo removes the section's gold tint.
Within the displayed month, Shabbos uses darker colors in every state, including
Done. All neighboring-month cells use the same gray. Adjacent-month dates show actual saved
readings in gray and open their own month when tapped. Beyond the source range,
only calendar dates are shown; no assignments are extrapolated.

Part-aware backups include both partial and whole-day progress. Confirmed
restores union with the latest record under the existing lock. Old v1 backups
remain valid. Unknown/malformed records and failed writes are preserved. The
maximum backup size is 1 MB; manual and automatic reading positions stay separate.


Only explicit user actions mark/unmark a day. Browsing and time never mark it.
Completed days have a navy check and the counter covers all 377 readings.
Checkmarks stay in this browser, not shared links, ICS or a backend. Never write
progress on load, resize or refresh. Validate known unique dates, version and
calendar. Preserve malformed/unknown records; blocked or unreadable storage
disables marking while browsing remains usable. A failed write leaves existing
progress unchanged and shows an error. Export preserves unreadable raw records.

Reread the latest record under a Web Lock when available and change only the
requested date. Cross-tab events update marks/counts without recreating the
calendar, closing dialogs or rewriting drafts. Backups export all marks. Restore
validates first, asks for Cancel-focused confirmation, and merges into the latest
record without clearing any dates. Invalid/cancelled imports write nothing.

Calendar download exports all 377 readings as RFC 5545 all-day events. DTSTART
is the source's printed Gregorian date and DTEND is the exclusive following date.
Hebrew dates label that daytime; these are not sunset alarms. Dates stay dates
across time zones and DST. UIDs are stable per cycle/date, preserving the original
Cycle 47 IDs. UTF-8 lines are folded
at 75 octets, escaping is applied, and no reminders are added. This is a manual
one-time import, not a subscribed calendar or external account integration.

Print month produces a clean table of that displayed month's full readings.
It deliberately omits grid cells, controls and navigation.

Serve the checkout on a fresh port and run `npm run test:rambam` from `tests/`.
Also run `node home-directory-test.mjs` after changing catalog integration.

## Daily reading text

Tap a date, then **Read text** for the assigned Hebrew learning. A separate
scrolling dialog keeps the compact calendar and Done controls usable. Choose
any part or use Previous/Next part, and A−/A+ adjusts the Hebrew from 16px to
28px. Close with X, Escape or an outside tap to return to that day's details.
Reading never completes a day automatically. The reader's Mark day done uses
the same date and progress record as the calendar, including undo, failed-write
handling and cross-tab updates. Earlier dates keep their real date and checkmark.

Text is served from this website, one daily JSON on demand, not requested from
Sefaria on every opening. Successful, hash-verified responses are cached in
memory for the tab. Failed loads offer Retry and direct assigned Sefaria links.
Late responses after closing or changing dates cannot overwrite the next reading.
The original calendar still works when a text file cannot load.

`scripts/rambam/build-texts.py` downloads Hebrew-only snapshots of 88 books,
plus the Haggadah supplement, with two requests in flight and a cache outside
the public checkout. It expands exact assigned Sefaria references from the
pinned published .ics, including introductory lists, mixed sections and March
4's Haggadah. There are 339 canonical daily files; all 38 earlier dates use
verified equivalent readings. It updates `texts/index.json` and inline
`text-catalog`. Rebuilding must be reviewed as a source-data update.

Halakhic chapters use Sefaria's Torat Emet 363/370 editions (CC BY-NC). The four
introductory lists and Haggadah use Wikisource Mishneh Torah (CC BY-SA), with
original paragraph numbers and per-part edition/license attribution. These Hebrew files contain no English translation. HTML is removed without rewriting the Hebrew. The
source's empty aligned Torah Study 7:8 slot is explicitly noted in the reader;
never fill it silently or renumber other paragraphs. See `texts/LICENSE.md`
and the manifest's source URLs, versions, retrieval dates and hashes.

The user supplied Sefaria and requested daily text. Reader-only text attribution
is required for these imported editions and is distinct from the calendar/PDF
attribution that the user removed. Keep the main calendar, print and .ics free
of PDF/source footers. Do not add an All apps/home entry point.

## English reading option

The reader has one **Show English / Hide English** button. Each full-width
Hebrew paragraph is followed by its English translation. Showing English
expands the translation and pushes subsequent paragraphs down; hiding it closes
the space and brings them back up. A 320ms height/opacity transition makes the
movement visible, with immediate changes for prefers-reduced-motion. An anchor
keeps the current Hebrew paragraph in view while earlier translations expand.
Manual scrolling cancels this automatic tracking. Toggle reversals use the
current transition state, and closed/replaced readers cannot apply late motions.

Translator notes keep their open/closed state across toggles. Hidden English is
inert and excluded from the accessibility tree and bookmark capture. Text size
retains the normal 16px to 28px range. Where source paragraph divisions differ,
show the complete Hebrew section first, then the complete English section with
an explanation and its original numbering. Never create false paragraph pairs.

`cjRambamReadingLanguageV1` remembers `he` or `both`. Earlier `en` preferences
are displayed with English enabled, without rewriting storage on load. Legacy
English-only bookmarks remain valid and resume their original English paragraph
below the Hebrew; their saved records are preserved.

`python3 scripts/rambam/build-english.py` builds 339 separate English snapshots
and an inline `english-catalog`. The existing Hebrew payloads stay byte-for-byte
unchanged. English files are prepared in the background when a reading opens,
verified against their SHA-256 hashes, cached in memory and matched to the same
exact daily references. Hidden translation blocks take no reading space.
The first preparation retains the current paragraph if reading has started.
Retry and late-response protection are independent of Hebrew loading. A translation download failure leaves Hebrew usable.

Most English chapters use Rabbi Eliyahu Touger's Moznaim translation, CC BY-NC,
with the required Moznaim copyright credit in the reader. The contents overview
uses Moses Hyamson's public-domain translation. The Order of Prayer uses the
explicit English Sefaria Community Translation, CC0, because Sefaria has no
Touger version for that book. These choices and all source URLs, licenses,
notes, response hashes and retrieval dates are recorded in `english/index.json`.
Never use a Portuguese version merely because Sefaria lists it under `en`.

Current English gaps: Torah Study 7:8 and Order of Prayer 2:30 are empty source
slots; Order of Prayer 3, 4 and 5 and the Haggadah supplement have no translation
in these editions. Identify missing text explicitly. Order of Prayer 2 has
33 English slots and 37 Hebrew slots, so its English follows the full Hebrew section.
No automatic translation, simplified rewrite or silent edition fallback is used.
Only HTML formatting, footnote placement and long dash punctuation are adapted;
wording and source paragraph numbers are preserved. `english/LICENSE.md` gives
the separate source credits and reuse conditions.

The English suite checks all file hashes and date/reference mappings, source
credits, known gaps, toggle/part persistence, six viewport sizes, identical
stacked paragraph geometry, expansion/collapse and retained Hebrew node identity and open notes,
actual-date progress, retries, late replies and mobile iframe use. Parser fixtures check nested notes, marker labels, entities and line breaks.
An independent import check counted the letters and digits from all 15,866 raw
source segments, including their 30,392 notes, against the extracted text.

## Reading position and bookmark

Showing or hiding English keeps the current paragraph in view while following
paragraphs move down or up. English may finish loading before the expansion. Font-size changes keep that paragraph too.
The anchor records a source reference, paragraph number, language column and
relative position within the paragraph, rather than a raw scroll distance.
Manual scrolling cancels a pending automatic move. A missing paragraph number
is explained explicitly; switching back can restore the original Hebrew place.
Different source divisions retain their existing visible notice.

**Bookmark → Save this place** stores the paragraph at the top of the reading area. A small
bookmark symbol beside its number and the status message identify it. No yellow
background or persistent paragraph/page coloring is applied. **Continue learning** on
the calendar in On mode returns to its actual date, assigned chapter, language
and paragraph after a refresh or break, including earlier Cycle 46 dates. The bookmarked day’s
Read text button also becomes Continue learning, so a refresh into its open
details can resume directly. One current bookmark
is kept per browser; Save this place replaces it. The manual bookmark is never
changed by scrolling, reading, language changes or Done. Bookmarks never complete
a day. Auto places are saved separately when Auto is selected.

`cjRambamBookmarkV1` is separate from progress and shared links:
`{version:1,date,ref,paragraph,language,column,fraction}`. Validate known dates
and assigned references, language choices, integer paragraph and finite fraction
before writing or using a record. Recheck the paragraph in the hash-verified
payload before moving to it. Preserve malformed records on browsing, and show
failed writes without replacing the old bookmark. Cross-tab changes update the
resume shortcut and highlight without moving the active reading. Bookmarks are
local to this browser; progress backups retain their existing checkmark schema.

## Refresh recovery

`cjRambamReadingSessionV1` in sessionStorage remembers the current tab's view,
date/month, main scroll, options disclosure, day popup and its scroll, reader
popup, assigned chapter/paragraph/column/fraction, translation state, text size
and expanded translator notes. Refresh restores that state after validating
references and loading the same hash-verified readings. This automatic tab state
never changes the user's manual bookmark or Done marks. Different tabs keep
independent state. Persistent Continue learning uses the selected bookmark mode,
independently of this tab recovery.

Write tab state after interactions/scroll with a short debounce and immediately
on beforeunload/pagehide. Do not replace it with intermediate loading positions
while restoring. An explicit new date URL takes precedence; recovery applies to
reloads, including a portal iframe reloading as the standalone route. Closed
popups stay closed. Preserve malformed/unknown saved records and keep browsing
usable if session storage is unavailable. File-restore confirmations are not
reopened automatically. Background text failures leave the Hebrew available.

`rambam-reading-state-test.mjs` measures intermediate animation frames in both
directions, verifies reduced-motion behavior and a transparent bookmark marker,
and checks refresh recovery of reader/day popups, chapter, paragraph, font,
translation, expanded notes, day scroll, main view and options. It also checks
explicit new-date navigation, portal reloads and an unchanged manual bookmark.

## Compact reading controls and bookmark removal

The reader uses one row for Show/Hide English, part selection, A− and A+, and
one row for Previous, Next, Bookmark and Mark done. Keep all touch targets at
least 44px high and fit 320px to 393px without horizontal overflow. The date
bar uses a shorter weekday and smaller type; the chapter heading omits the
redundant Mishneh Torah prefix and uses smaller text. The reading body keeps
its normal font controls. Persistent help/status text stays in the reading
flow or accessible helper, not a fixed footer. The part selector shows Part N
of M; the chapter heading and source links retain the full chapter context.

Bookmark opens a small action menu with Save this place and Remove bookmark.
Show the saved date/reference/paragraph inside the menu for review. The menu
supports keyboard arrows, Home/End, Escape, outside dismissal and focus return.
It closes on reader close/reload rather than restoring a pending command.

Remove bookmark deletes only `cjRambamBookmarkV1`. Clear the paragraph marker,
calendar Continue learning shortcut and saved-day button label after a successful
remove. Do not alter Done marks, the current reading, translation/font/part,
or automatic per-tab refresh recovery. Failed removes retain the stored record
and show an error in the open menu. Compare the raw bookmark with the snapshot
shown when the menu opened; if another tab changed it, require reopening the
menu to review the new bookmark before removing it. Cross-tab storage events
clear other tabs' markers without moving their reading.

`rambam-compact-reader-test.mjs` measures both rows and the reading area at six
viewport sizes, checks menu fit, keyboard dismissal/removal, marker/shortcut
clearing, persistence after refresh, failed remove, stale menu protection and
unchanged progress/automatic recovery.

## Continue learning or start over

The calendar always offers compact **Continue learning** and **Start over** buttons
in the existing top toolbar. Continue learning uses the latest automatic place in
Auto mode (falling back to the manual bookmark if needed), or the fixed manual
bookmark in On mode. It is disabled in Off mode or when no valid place exists.
Start over remains available. The saved-place description is accessible through
the button description/title, without a large visible panel. Continue learning
restores the saved actual date, part and paragraph. Start over
opens the beginning of today's assigned reading, regardless of the displayed date
or a same-day bookmark. It leaves the bookmark and every Done mark unchanged.
The tab's automatic refresh position can follow the newly opened reading without
changing the separate manual bookmark. Outside the saved date range, show a clear
inline notice and keep all saved data. Kitzur inherits these choices; its review
and appendix dates open their day details without requesting unassigned text.

## Stable calendar height

Every month has 42 cells, including gray leading/trailing neighboring-month
cells and the sixth week. Their known assignments and Hebrew dates stay visible;
Shabbos neighbors use the same gray as the other neighboring days. Unknown readings beyond the saved bounds stay empty. At each width/view, fitReader measures all saved month
grids in an inert, hidden offscreen clone. It shares the maximum natural grid
height with every month, keeping six rows, a 72px row minimum and complete bold
readings. The clone has no IDs and is always removed. No source spelling, label
font reduction, clipping or saved state change is used to hold the calendar steady.
Resize/font changes recalculate geometry; month browsing keeps the same size.
`learning-calendar-layout-test.mjs` checks every saved month at six viewport sizes,
with and without bookmarks, including gray filler rows, complete labels and Year.

## One-chapter option

A small blue-header control switches between **3 chapters** and **1 chapter**.
`/rambam/one/` is the one-chapter view of the same app, using the same manifest.
It follows the independently pinned Hebcal one-chapter schedule for the full
1,017-day cycle, February 3, 2026 through November 15, 2028, and copies exact
assigned source units. The completed counter covers that cycle, with Day X of
1,017 for the selected date. The previous 377-day window remains an unchanged
subset with the same saved-record identities. It does not truncate a
three-chapter day's reading. Existing three-chapter data and saved keys remain
unchanged. Each track has its own progress, bookmark, view, language preference
and per-tab recovery. See `one/README.md` for source, keys and build details.

`cjRambamTrackV1` remembers the selected track. The chooser and fresh bare app
launches honor it. Legacy dated `/rambam/` links stay three-chapter links; one
chapter links use `/rambam/one/`. Back/Forward and refresh keep the current mode.
After changing this reader template, rebuild both one chapter and Kitzur, and run
their suites too. The track switch is removed from Kitzur by its builder.

## Remembered reading size

A−/A+ now saves `{version:1,size}` immediately in the shared browser preference
`cjLearningTextSizeV1`. Integer sizes from 16 to 28px are accepted. Both Rambam
tracks and Kitzur use the same preferred reading size when a reader opens. New
tabs, navigation and reopening the browser retain it. Existing open readers do
not resize unexpectedly when another tab changes the preference.

A valid shared preference overrides an older per-tab recovery size. Valid legacy
tab sizes still provide a fallback, and a nondefault legacy size is migrated only
when no shared record exists. Malformed/unknown records are preserved on load.
A failed write keeps the size usable in the current reading and explains that it
could not be remembered. Bookmarks and Done marks remain independent.
