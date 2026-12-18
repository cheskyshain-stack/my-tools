# Working on this project

CJ Portal, the collection of small web tools at https://tools.cjaffa.com. One repo, one
folder per tool and no frontend build step. Read `README.md` for what the site is.
This file is about changing it.

## Ground rules

**No em dashes.** Anywhere. Not in the interface, not in comments, not in commit
messages, not in replies to the user. Use a comma, a colon, parentheses, or two
sentences.

**Verify in a real browser, do not reason about it.** Serve the repo locally on a fresh,
unused port and look at the actual page. Measure with `getBoundingClientRect` rather
than predicting layout. Reusing a port you served from earlier in the session gets you a
cached page and a false pass.

**Mobile is not an afterthought.** The user is on an Android phone most of the time.
Check every change at 412x839 and 375x667 before calling it done, and confirm no
horizontal overflow.

## How this site publishes, and the one way it breaks

GitHub Pages, straight from `main`, root folder. Nothing else. The parts that make that
work, all of which must stay true:

- `CNAME` in the repo root contains `tools.cjaffa.com`. GitHub Pages reads it to claim
  the domain.
- Repo Settings, Pages: Source is "Deploy from a branch", branch `main`, folder `/`.
- At Cloudflare, the `tools` DNS record is a CNAME to `cheskyshain-stack.github.io` with
  **Proxy status DNS only**, the grey cloud. Orange means Cloudflare answers instead of
  GitHub, and GitHub cannot then issue the certificate that makes Enforce HTTPS
  available.
- `.nojekyll` keeps Pages from running Jekyll over files that are already finished.

**Never put a Cloudflare Worker or a Pages project in front of this domain.** In August
2026 a Claude session deployed a static-assets Worker named `tools` and attached
`tools.cjaffa.com` to it. A Worker with a custom domain answers every request for that
hostname before DNS is consulted, so the site froze on the snapshot baked into that
Worker. Pushes to `main` kept succeeding and kept changing nothing, new paths returned a
bare 404 rather than this repo's `404.html`, and it took two days and a lot of the
user's patience to find. If a deploy ever seems to vanish, suspect that first.

### Deploy loop

1. Edit files.
2. `git add -A && git commit && git push origin main`.
3. Wait 30 to 90 seconds.
4. Verify against the live site with a cache-buster, never a bare reload:
   `curl -s "https://tools.cjaffa.com/some/page/?b=$(date +%s)"`. Do not tell the user
   it is live until you have seen the new bytes.

If the live site disagrees with `main`, check in this order: repo Settings, Pages, for a
green "Your site is live at" with a recent timestamp; Cloudflare for a Worker or Pages
project holding the domain; the DNS record's proxy status.

### Caching

Pages serves everything with a 10 minute max-age. HTML catches up on its own, but a
replaced image at the same path can sit stale on a phone long enough to look like a
failed deploy. When a card icon changes, bump the stamp on its `src` in
`home/index.html`, `?v=2` to `?v=3`, so the grid updates the moment the page does.

## Layout of the repo

- `index.html` at the root is a **shell**: a full-height iframe that loads `/home/` and
  mirrors the iframe's path into the address bar with `replaceState`, so Back and Forward
  feel normal while each tool runs in its own document. A tool must also work when
  opened directly, since that is what a bookmark or a shared link does.
- `home/index.html` holds the searchable app directory, pinned shortcuts and categories.
- One folder per tool, each holding `index.html`, `icon.png` and `manifest.json`.
- `assets/cj.css` is the shared design system. **Link it after the page's own `<style>`
  block**, so its tokens win. `assets/share-widget.js` renders the Share button.

### Adding a tool

1. `newtool/index.html`, plus `manifest.json` (copy a neighbour's and change the name,
   description, `start_url` and `scope`) and a 512x512 `icon.png`.
2. In the page head, set the title to `Name | CJ Portal` and the theme color to the light page background.
   Link the manifest, apple-touch icon and current cache-stamped `/assets/cj.css`.
3. Give it a way home. Scrolling pages use `.cj-page-header` with `.cj-brand`;
   full-screen pages use `.cj-float`, a small logo pinned to the top left.
4. Add the app to its category in the catalog in `home/index.html`.

### The PIN on Money Flow

Money Flow opens on a PIN screen. The body ships with `class="locked"`, CSS hides
everything but the lock, and the class comes off only when the four digits hash to the
constant in the script, so nothing is painted before it is unlocked. A correct PIN is
remembered for exactly seven elapsed days in this browser, with the original verification
time in `cjFinancesPinSessionV1`, separate from the ledger. Opening/reloading never renews
that timestamp. Missing, malformed, future, expired or different-PIN records keep it
locked. Open tabs recheck at expiry, on resume/pageshow and before interaction. Data >
Lock now clears the remembered week and relocks other open tabs. If browser storage is
blocked, the correct PIN opens only the current tab. A wrong PIN quietly returns to the
CJ Portal home page, using its existing home document inside the iframe, without an
error or a flash of ledger content. The weekly backup does not arm while the PIN is up;
locking also clears the in-memory sync key. Never put this browser's access record in
financial backups or sync payloads. Be honest with the user about
what this is: a screen lock for a phone in someone else's hand. The page is public and
the ledger is in `localStorage` either way, so it is not privacy.

### Hidden tools

Budget Planner, QwikPen and Money Flow carry `class="tool hidden-tool"` and do not show
until the CJ logo on the home page is clicked three times within about a second. The
choice is remembered in `localStorage` under `cjAppsHiddenToolsVisible`, and another
triple click hides them again. Anything personal goes in this group.

### Icons

Use a 512x512 app icon with a light background and a distinctive, high-contrast mark.
Check it at the size shown in the directory and in app headers. Version references
when the art changes so installed icons and directory cards pick up the new artwork.

## Mad Libs for Kids

`/mad-libs/` is a public Music & Games entry with eight original short stories,
plain grammar hints, one word per step, Surprise me, Back/Edit and copy/text
download/print. Read `mad-libs/README.md` before changing templates or saved data.
Inputs are literal text, never HTML or URL parameters. It needs no backend or
AI key. `cjMadLibsV1` stores one current game. Preserve malformed records, focused
words and newer other-tab saves. Replacing words by a new round/story or valid
import confirms; stale confirmations cannot overwrite a newer game. JSON game
backups and plain-text story downloads are separate. Keep all controls in normal
flow with 44px targets and the light CJ style. Run `test:mad-libs` and the home
directory suite; the new public card must not change existing pin IDs or privacy.

## Care Log

`care-log/` is a light, browser-local medicine and symptom tracker, in the personal
hidden-tools group. It starts with one child; additional named children have
separate plans and records. `cjCareLogV1` holds the data. Read its README before
changing timing or the saved schema. Never treat a time as assurance a medicine
is safe or needed. The user explicitly requested six-hour tracking: new children
and old unconfirmed six-hour defaults use six hours for each medicine. Preserve
confirmed custom plans and all actual records; Timing plan can adjust the rule
to the label/clinician. Alternating view is opt-in. Keep each medicine's interval
and rolling 24-hour count independent. Staggering never shortens an individual interval. An unknown
previous dose stays unverified; a future recorded dose requires correction.
Keep actual elapsed time across DST, resolve repeated local times explicitly,
preserve timestamps when editing notes, permit truthful historical early-dose
logging with a warning, and confirm deletions. Never mix children's records or
write into focused form fields during countdown/storage updates. Backups include
all children; records are not uploaded or automatically shared between devices.
Overview and History are separate accessible tabs. Direct name editing sits by
the child selector. The overview has progress bars and a past-12h/next-12h medicine
timeline: actual doses are solid, derived plan times outlined, unknown slots
unverified. Never save projected timeline points as given doses. Full records
stay in History with filtering and Show more. The timeline supports horizontal
touch/drag/wheel, Earlier/Later and Now, plus keyboard navigation. Past browsing
is pinned across refresh ticks and shows actual administrations only. Keep the
next-dose cards on real current time. Switching children resets the view to Now;
never recenter historical axes as if they were current. Browsing never writes
patient data. See the timeline tests for geometry and preservation checks.
Medicine courses are a separate per-child extension: entered days times doses per
day gives a target count, while actual doses remain explicit records. Never infer
an interval from twice daily, a storage condition from a medicine name, or a
missed-dose instruction. Optional explicit label hours use elapsed time; future
records suppress projection. Storage stays visible. Completed/stopped courses
keep history. Adding courses promotes the schema to v2 so older clients cannot
silently discard them. Preserve v1 imports, all-child backups, original OTC timing
rules and actual amount snapshots. Read the Care Log README and courses tests
before changing this extension.

## Rental Cash Flow

`rental-cash-flow/` leads with the shared account balance versus remaining
mortgages. Reuse the original actual-bank calculation: starting balance plus
all recorded income/deposits minus recorded payments/expenses since its start
date. Carry money across months without resetting it. Compare that balance
with unpaid mortgages through the selected month's end, including overdue
plans, excluding closed/paid amounts. Posting a mortgage payment reduces both
cash and the remaining obligation, never requesting that amount twice.
Missing balance or mortgage setup stays unknown, not zero/covered. Historical
views label their cutoff; future expected receipts are not current cash.

Keep rent received versus scheduled mortgages as a separate rent-only result.
Expected rent, bank carryover and personal deposits must never count as actual
rent, although actual carryover/deposits do fund the account check. The account
always covers all properties; the property filter applies to the rent-only
comparison and detail rows. Explain when the account covers a rent shortage.
Account balance/remaining loans are visible without opening details; the full
bank forecast and property breakdowns remain in disclosures. Main-page starting
balance setup reuses the original editor and must preserve transaction history.

Actual receipts can be partial or over the expected amount. New amount fields
start blank. Linking an actual receipt reduces only that planned item's unpaid
balance and never changes its monthly schedule. Keep the original forecast,
opening balance, personal deposit and v1/v2 migration behavior intact.

Combined payments keep property records separate. An actual total is allocated
equally or with explicit per-property amounts. Save only the property shares,
not an extra full-total payment. The shares must sum exactly in integer cents;
all share one date/type/note. Odd cents go to the first selected property and
the saved allocation order must survive note edits. Combined edits/deletions are
atomic and check for stale forms. Filters show the chosen share, with the full
bank total identified as context. The original Web Lock serializes writes.

Adding a combined payment promotes `cjRentalCashFlowV1` to version 3; payment
`bundle` metadata records group id, total, description, mode and position. Old
clients reject v3 instead of stripping links. Validate references, all shares,
totals and grouping on import, and preserve groups in complete JSON backups.
Never put private property or payment data in public source or tests. Read
`rental-cash-flow/README.md` and run `npm run test:rental` from `tests/`.

## QwikPen

`qwikpen/` has two independent named calculation tracks, defaulting to Person 1
and Person 2. `cjQwikPenProfilesV1` stores both pen strengths, wanted doses, names
and the selected track. On migration only Person 1 receives the old
`qwikPenStrength`/`qwikWantedDose` choices; leave those old keys intact. Keep the
existing calculation and dose limits unchanged. The selected name must appear
with the result so switching people is clear. Names stay browser-local and are
never added to a shared URL. JSON backups include both tracks and restore only
after validation and confirmation. Preserve unreadable records, focused name
fields and the other person's latest values from another open tab. See
`qwikpen/README.md` and `tests/qwikpen-test.mjs`.

## Rambam Yomi

`rambam/` is a public digital calendar in Jewish Life with browser-local learning
checkmarks. Read its README before changing data or progress. All 339 Cycle 47
PDF readings stay unchanged; 38 pinned Hebcal readings extend the start to
December 1, 2026 as the user requested, with no offset-based extrapolation.
The month follows the user's shul calendar palette and gestures: cream, navy,
gold selection and Shabbos tint. Their latest instruction overrides viewport
fitting: center readings, never hide learning, and allow scrolling if needed.
English dates stay top left and Hebrew dates bottom right, as the user clarified.
Their latest request uses exactly six week rows and 42 cells for every month,
including fully gray last weeks. Neighboring-month squares now show their actual
Gregorian/Hebrew dates and saved assignments in gray, and can open those dates.
Unknown assignments outside the pinned range are never invented. Within the
displayed month, keep Shabbos darker in every state: unfinished, partial, done
and completed-section. All neighboring-month cells use the same gray, including
Shabbos. Apply the Shabbos completion gradient explicitly so an old solid
background cannot hide Done. Check the rendered background and label contrast,
not only the palette variables. Preserve the smaller bold full readings
and 72px row minimum. All months share the maximum natural six-row grid height
at the current width, measured offscreen without hiding or shrinking learning.
Gold marks the true cycle start. New sections at Perek 1 use only a subtle plum
color on the section name, with no purple stripe or shaded box, including
mixed readings. Preserve complete names containing commas and exclude intro lists.
Done buttons and checkmarks use navy, not green. Keep text contrast in both
states, including hover/active after touch; completed buttons stay pale blue/navy.
Outside clicks/taps dismiss the daily dialog like X/Escape without changing progress.
Do not show PDF/source attribution in the UI, printing or calendar downloads;
the user says ChatGPT generated that PDF. Keep the pinned internal provenance.
Year remains an optional PDF-like overview. Tapping a day opens details and an
explicit Mark done toggle. Never mark from time or browsing. Progress uses
`cjRambamProgressV1`, validated dates, latest-record writes, a Web Lock, cross-tab
updates and confirmed merge backups. Failed writes and unreadable records must
not clear progress. View/month/date persist separately in `cjRambamViewV2`.
Keep both source datasets inlined, their reproducible scripts and hash checks.
Hebrew dates are daytime labels; .ics exports all 377 readings as all-day dates,
without private checkmarks. The user removed All apps and the home shortcut. Their
latest request makes the header logo link to `/learning/`, the study chooser.
Each day's Read text opens the assigned Hebrew chapters in a separate reader,
with part navigation, font controls and the whole-day Mark day done toggle.
At the end of each part, an in-flow Mark this perek/part done button saves that
part only. Keep it outside the fixed toolbars. The day dialog's Perakim/Reading
parts disclosure offers individual checkboxes with the actual Hebrew titles.
Never mark from reading or scrolling. Completed parts fill the day proportionally
in blue; all parts complete produces a full-day mark. Mark day done still marks
all assignments, and undoing one part of a done day leaves the others complete.
In Auto, Continue learning skips a completed part to the next unfinished assigned
part, then advances after the whole day. Manual On bookmarks remain fixed.
Use pinned same-origin Sefaria Hebrew snapshots, verify hashes before display,
and keep stale responses from replacing another date. Earlier dates reuse
verified reading payloads while keeping their actual date/progress. The reader
identifies Torat Emet or Wikisource and its license for each part. This necessary
text attribution is an exception scoped to the reader, not permission to restore
PDF/source footers elsewhere. Preserve the explicit source numbering-gap note
at Torah Study 7:8. The reader uses one Show English / Hide English toggle.
Hebrew uses the full reading width; each matching English paragraph expands
beneath it, pushing the next paragraph down. Hiding English collapses the space.
Use a visible 320ms slide/fade, honoring prefers-reduced-motion. Keep the current
paragraph in view during expansion/collapse above it, but let manual scrolling
cancel automatic tracking. Keep open translator notes across toggles. Different
source divisions use complete Hebrew followed by complete English and a notice,
never false paragraph pairing. Prepare and verify English in the background,
with independent retry and stale-response protection. The language preference
stays in cjRambamReadingLanguageV1 (`he` or `both`); older `en` preferences and
bookmarks enable English without rewriting records on load. Most English uses
Eliyahu Touger / Moznaim (CC BY-NC, keep its copyright credit); the contents
outline uses Hyamson (public domain) and Order of Prayer uses the explicit
English community translation (CC0). No silent edition mixing or AI rewriting.

Save bookmark keeps a separate cjRambamBookmarkV1 reading place. Identify it
with a small bookmark symbol by the paragraph number, never a yellow text/page
background. In On mode, Continue learning restores this manual bookmark's actual
date/chapter and paragraph. Keep legacy English anchors and preserve
malformed/failed saved records. The Bookmark action menu contains Save this place
and Remove bookmark, available in On mode. Removal clears only
cjRambamBookmarkV1, its marker and manual resume shortcut; preserve automatic
places, Done marks and per-tab refresh recovery. On remove failure retain the record.
Compare the raw saved bookmark with the menu's review snapshot and reject stale
removal if another tab changed it. Keep menu keyboard/outside-close/focus behavior.
The existing top toolbar always shows small Continue learning and Start over
buttons on all learning calendars. Continue learning follows the bookmark mode:
Auto opens the latest automatic place (or a manual bookmark if no automatic place
exists), On opens the manual bookmark, and Off disables resume. It is disabled
when the selected mode has no valid place. Keep the saved place in the button
description/title and remove the large bookmark panel. Start over selects today
and opens its first assigned part/seif without modifying the manual bookmark or
Done marks.
Automatic tab recovery may follow the newly opened reading independently. Outside
the saved range, show a notice without substituting another day's reading. Kitzur
review/appendix dates open their actual details without fetching unassigned text.
Reader controls fit one top row (English, part, A−, A+) and one bottom row
(Previous, Next, Bookmark, Mark done), with 44px touch heights. Use smaller date
and chapter headings, abbreviate the selector, and remove redundant Mishneh Torah
prefix from the displayed heading only. Keep the body font controls and full
source refs intact. Avoid fixed help/status rows that take reading space.

Reading text size is a shared browser preference in `cjLearningTextSizeV1`,
`{version:1,size:16..28}` with an integer size. It applies to both Rambam tracks
and Kitzur when a reader opens, and is saved immediately on A−/A+. A valid shared
preference takes priority over stale per-tab recovery fonts. An existing valid
nondefault legacy tab size is migrated only when the new key is absent. Preserve
malformed/unknown preferences on load; do not rewrite them with defaults. Failed
writes leave reading usable and show an actual save-failure message. Font changes
must not modify bookmarks, Done marks or reading text. Rebuild the one-chapter,
Kitzur and Chok readers after changing this logic, and run `test:learning-size`.

Bookmark offers Auto / On / Off in its menu and the calendar options disclosure.
The shared preference is `cjLearningBookmarkModeV1` (`{version:1,mode}`). Auto
remembers reading positions, On enables manual Save this place, and Off pauses
bookmark capture and resume without deleting any saved places. With no new
preference, legacy `cjLearningAutoBookmarkV1` enabled=true selects Auto, otherwise
On. Do not rewrite legacy or malformed records on load. Report failed writes.
Each reader stores its own last place per date under
`cjRambamAutoPlaceV1:YYYY-MM-DD`, with prefix `cjRambamOne`, `cjKitzur` or `cjChok`
for the other tracks. Each record has version, calendar identity, savedAt and a
validated bookmark-shaped position. In Auto, Read text resumes that date and the
main Continue learning opens the latest actively read date. If that date is
explicitly marked Done, continue to the next later unfinished date with assigned
text. Resume its existing automatic place if present; otherwise start its first
part at the top. Skip completed dates and source-defined review/special dates
without marking them done. Stop at the saved schedule boundary with a clear
message, never wrap or invent assignments. Derive this target from validated
progress without rewriting the finished day's place or the manual bookmark.
Undo and cross-tab progress changes update the shortcut without moving the open
reader. A failed Done write cannot advance. Capture the current automatic place
before marking from the reader. Done still marks the entire day; the ordinary
Next button handles parts within a day. Manual On mode keeps its fixed bookmark.
Its separate
`cjRambamAutoLatestV1` pointer (with each reader's prefix) has version, calendar,
date and savedAt. A valid pointer wins over per-date timestamps, since background
tabs can flush later without becoming the most recently active reading. Without
a valid pointer, validate daily records in newest-first order to support old
saved places. A stale tab must not overwrite another tab's latest pointer.
Start over bypasses resume. Never change manual bookmarks or Done marks during
automatic saving. Save on reading movement, before closing and on
refresh/pagehide/hide. Separate keys preserve other dates; retain corrupt records
and newer cross-tab places without moving this reader. Off keeps all places and
does not disable independent per-tab refresh recovery. Run `test:learning-auto`,
existing reader suites and rebuild all three derivatives.

Refresh recovery uses cjRambamReadingSessionV1 in per-tab sessionStorage,
separate from manual bookmarks and Done marks. Restore open reader/day popups,
chapter/paragraph, translation, font, expanded notes, day/main scroll, view and
options after validation. Explicit new date links override old tab state.
Capture beforeunload/pagehide and debounce interaction/scroll saves. Do not save
intermediate loading positions during recovery, reopen closed popups or share
automatic reading state between tabs. Manual bookmarks/progress stay unchanged.
Read rambam/README.md, texts/LICENSE.md and english/LICENSE.md before source updates.
Test standalone, mobile, printing, .ics and navigation with
`npm run test:rambam` and `node home-directory-test.mjs` from `tests/`.


Per-part progress uses version 2 of each existing ProgressV1 key:
`{version:2,calendar,done:[dates],parts:{date:[assignedRefs]}}`. Keep canonical
partials only in parts; full days live in done. Legacy v1 whole-day marks imply
all assigned parts and are not rewritten on load. Promote to v2 only on an
explicit part action or confirmed v2 restore; old clients reject it instead of
dropping partials. Validate exact assigned references, reject unknown versions,
wrong calendars and malformed records, and retain failed writes. Under the
existing Web Lock, reread the latest record and apply only the requested part.
Keep the user's checkbox state while saving; after failure restore saved state.
Backups include parts, accept v1, and confirmed restores union parts and full
marks without losing either. Backups may be up to 1 MB. Per-calendar progress,
manual bookmarks and automatic reading places remain separate.

`scripts/learning/build-progress.py` creates each inline progress-map from exact
pinned daily payloads. The three adapters run it after building; regenerate the
root map with `python scripts/learning/build-progress.py rambam` after source
assignment changes. No runtime text requests are needed for calendar progress.
Section completion requires complete expected source coverage: all Rambam
perakim in one actual cycle, all source seifim of a Kitzur siman, or the six
assigned days and all parts of a complete Chok week. Truncated boundary sections
never receive assumed credit. A finished section colors every contributing
square gold, including mixed days, but does not mark unrelated parts done.
Only its last date gets the small siyum label. Undo removes the section color
from all affected squares without clearing other progress. Partial mixed days
still show their own count. Run test:learning-parts and existing reader/layout,
automatic bookmark and portal suites. Keep 42 cells and the shared natural height.

## Rambam one-chapter track

The blue Rambam header has a small 3 chapters / 1 chapter control. The same app's
one-chapter view is `/rambam/one/`, sharing the existing manifest/PWA identity.
Its full cycle has 1,017 dates, February 3, 2026 through November 15, 2028. The
next published introduction on November 16 delimits the end. The counter uses
all 1,017 days, and Day X of 1,017 identifies the selected day. The original
377-day window remains an unchanged subset, including file bytes and saved keys.
Assignments use the separately pinned Hebcal one-chapter calendar, never the
first chapter of that day's three-chapter reading or a calculated date offset.
`scripts/rambam/build-one.py` copies the exact assigned Hebrew/English units from
existing hash-verified snapshots, including exact introductory ranges and the
combined Prayer 4-5 assignment. Preserve paragraph numbers, notes and licenses.
Read `rambam/one/README.md` before changing its schedule or source mapping.

One-chapter study records use `cjRambamOne`, with progress calendar ID
`rambam-yomi-1` and its own Web Lock. Keep the original three-chapter records
unchanged and reject the other track's progress backups. The global
`cjRambamTrackV1` preference only selects the last-used track. Fresh bare launches
and the study chooser honor it; explicit legacy dated `/rambam/` links remain
three-chapter links. Never redirect Back/Forward or reloads to another track.
The switch preserves the selected calendar date when supported. Dates outside
the shorter three-chapter window open its nearest boundary. Each track retains its own view
and reading state. One-chapter ICS has distinct UIDs and `/rambam/one/` URLs.

Rebuild one chapter and Kitzur after changing the common Rambam template. The
Kitzur builder strips the Rambam track markup and preference code. Run the new
`test:rambam-one`, existing Rambam/Kitzur/learning suites and home directory test.

## Learning calendars and Kitzur

`/learning/` opens separate `/rambam/`, `/kitzur/` and `/chok/` calendars. The portal's
Learning Calendars card keeps the original `rambam` pin ID for existing users.
The chooser now has one short “Yomi programs” heading and three matching
navy/gold sefer covers, with real Hebrew titles only: רמב״ם, קיצור שולחן
ערוך and חק לישראל. Keep יומי off all three covers. Do not restore the question,
bilingual card headings,
program descriptions or storage footer. The covers are native links with a
right-side spine, page edge and keyboard focus ring, two across with the third
centered on phones, and three across on desktop. Keep `.choices a` and
`#rambam-option`, the existing routes and remembered one/three-chapter choice.
The chooser only reads the track preference; it must not write learning records.
Do not merge the two studies' state or replace Rambam's saved records. There is
still no All apps/home shortcut inside either calendar. The logo in both calendars
links to `/learning/`, as the user requested.

Kitzur follows the pinned official ArtScroll 2026–2027 schedule: 355 assignments,
plus 30 explicit Adar I catch-up/review dates, October 5, 2026 to October 24,
2027. No extrapolation or Hebcal leap-year substitution. Read `kitzur/README.md`
for the documented printed Gregorian date correction and source pipeline.
Hebrew is Torat Emet 357 (CC BY-NC); English is Rabbi Avrohom Davis / Metsudah,
1996 (CC BY), via Sefaria. Preserve attribution, seif numbers and translator notes.
English Siman 32 and the Klalim appendix are absent in these editions; keep the
explicit gap messages and never generate replacement text silently.

`scripts/kitzur/build.py` uses the unchanged Rambam page as a template and adapts
its reference validation, licenses, URLs, schedule and independent saved keys.
Regenerate Kitzur deliberately after shared reader improvements. Progress uses
`cjKitzurProgressV1` and calendar ID `kitzur-artscroll-5787`; all view, bookmark,
language and per-tab reading recovery keys use `cjKitzur`, never `cjRambam`.
Review days offer earlier assigned readings and independent Done marks.
Run `npm run test:kitzur`, `npm run test:rambam` and the home directory test after
changing this integration. Pinned text archives allow source verification offline.

## Chok L’Yisrael

`/chok/` is the third learning option and uses the Rambam reader template through
`scripts/chok/build.py`. Read `chok/README.md` and its source license file before
changing references, mapping or editions. Rebuild it alongside Kitzur and the
one-chapter reader after shared reader changes. It shares `cjLearningTextSizeV1`
but keeps all other saved records under `cjChok`, with progress calendar identity
`chok-diaspora-v1`. Never change existing learning records or the home pin ID.

377 dates follow the pinned Diaspora weekly calendar and the 378-sheet Sefaria
Chok collection. Thursday-night selections are labeled separately on Thursday.
Double portions include both daily selections. Shabbos, major Yom Tov, Tisha
B’Av and weeks without a regular Shabbos parsha offer review without an assumed
assignment. These conventions and the fixed source haftarah custom stay visible
in options. Preparatory instructions precede the main text; Targum is separate.

Every part identifies its actual edition. Never use a merged or copyrighted
default response when a reusable named edition is available. Sheet reference
excerpts are not covered by the sheet author's license. Unknown-license text is
excluded from the public archives. Zohar uses the pinned Wikisource transcription,
mapped to the actual sheet excerpt rather than a potentially broader chapter
reference. Preserve spelling and attribution, revision links, explicit unmatched
text and missing English. Do not lower the mapping threshold or substitute whole
chapters to hide gaps. Keep all same-origin daily SHA-256 checks and the source
locks. Run `test:chok`, Kitzur/learning/text-size and home directory checks.

## The school calendar

`school/` is the family's school calendar for 2026 to 2027, a hidden tool. It holds two
schools: the boys' Yeshiva K'tana and Miriam's kindergarten (Morah Rivki). Each came from
a workbook the user supplied, and the workbooks are the source of truth: the tool invents
nothing.

**The two are kept apart on purpose.** They are not one schedule with a few extras. On 13
school days one child is off and the other is not: Miriam off and the boys in on Sep 24,
Dec 4, Dec 10, Feb 1, Apr 16, Apr 18, Apr 19 and Jun 10, and the reverse on Sep 13, Sep
20, Dec 13, Jul 2 and Jul 4. Dec 4 is the one that decides the design: Miriam has Chanuka
vacation and the yeshiva calendar has nothing at all that day. A merged cell is exactly
where a glance goes wrong on those days, so a three way switch (`#who`, remembered in
`localStorage` under `cjSchoolWho`) picks Yeshiva K'tana, Miriam or Both, and Both keeps
them distinguishable rather than blended:

- Every event carries `who`, `"yk"` or `"kg"`. `rebuild()` filters on it and recomputes
  `byDay`, the month range and the jump list, because **the kindergarten year is shorter**:
  Sep to Jun against the yeshiva's Aug to Sep. Switching keeps the month you were reading,
  or the nearest one after it when that month is outside the shorter year.
- In Both a kindergarten dot is drawn as a **ring** (`.dot.is-kg`) in its category colour,
  so one glance still answers both "what kind of day" and "whose". Its cell text is
  prefixed with her name, and every row in the month list and the day sheet gets an owner
  tag. In a single school view none of that shows: there is only one owner to name.
- On a day both schools mark, **the yeshiva leads**, which is why `DATA.events` is sorted
  by date then `yk` before `kg`. The Hebrew date on the cell comes from whichever event
  starts there, and both workbooks agree on it.
- The kindergarten's Hebrew dates are **not** in its workbook, unlike the yeshiva's. They
  were generated by `scratchpad/kg-build.mjs` from the zmanim project's own engine and
  spot checked against the yeshiva entries that share a date. It writes Adar II as "Adar"
  to match how the yeshiva sheet writes it.
- Notes belong to a school. `paintNotes()` shows one list, or both under a heading each,
  so a dismissal time is never read against the wrong child.

- **Hebrew dates appear only where the workbook gives one.** They are not computed, and
  they should not be. The sheet supplies a Hebrew date per entry, so entries carry one
  and ordinary days do not.
- **The dates were checked, not trusted.** `scratchpad/cal-extract.py` parses each entry's
  date span and asserts the weekday matches the one the sheet prints beside it. All 49
  yeshiva entries matched, and all 13 kindergarten ones. Re-run that check if either
  workbook is ever replaced.
- Multi day entries are expanded to one record per day, so a span like Succos paints
  across the grid and across a month boundary instead of sitting on its first day.
- The data is inlined into the page rather than fetched. There is no build step in this
  repo, so a separate JSON file would be a second thing to cache and a second thing to go
  stale against the HTML.
- **Below 560px a day cell shows a number and a colour, nothing else.** Cramming the
  wording in produced "Limud Kodes beg..." and was worse than useless. The month written
  out under the grid carries the date, the weekday, the Hebrew date and the full text,
  which is where detail belongs at that width. Note that `.dtext` had two `display`
  declarations once and the second silently won; that is how the phone bug got in.
- The en dashes in the notes are the school's own wording, quoted verbatim. The no em
  dash rule is about prose written here, not about someone else's document.
- **The year view is forward looking.** A month wholly behind us is left out, and a day
  that has passed carries nothing. A span is judged on its end, not its start, so Succos
  stays listed all the way through. An Include past pill brings it all back, and picking
  a single month always shows that month whole: navigating to one is a deliberate act.
- **The parshiyos and yomim tovim come from the zmanim project's own engine**, not from
  a Hebrew calendar written here. `scratchpad/hebdump.mjs` imports
  `zmanim-tool/js/hebrew-calendar.js` and runs `hasParsha`, `hasYomTov`, `hasRoshChodesh`
  and `hasTaanis` over the school year, and the result is baked into `DATA.heb`. That
  engine was ported 1:1 from the user's workbook and drives boards they print, so it is
  the trustworthy source. Re-run it to extend the calendar to another year.
- On a Shabbos the **parsha leads** and a Yom Tov follows it, because a Shabbos is named
  by its parsha: ט״ו בשבט 5787 falls on פרשת בשלח and the cell shows both. A Shabbos that
  is a full Yom Tov has no parsha, so the Yom Tov stands alone there.
- A sideways flick changes month in the single month view. `touch-action: pan-y
  pinch-zoom` is scoped to that view so Android does not cancel horizontal pointer
  events. Native vertical scrolling and pinch zoom remain available. The year view
  keeps normal browser gestures. A month swipe needs 48px, 1.5 times as much horizontal
  as vertical travel, and under 900ms. Horizontal pointer capture and a short click
  guard prevent the same gesture opening a day sheet. Test with real CDP touch events.
- The user requested a light calendar and a consistent Shabbos background. All Shabbos
  cells use blue, including dates with school events; Sunday and weekdays keep the
  regular surface. Category dots, Miriam's rings and event labels retain their colors.
- Class lists use browser-local `cjSchoolClassListsV1` storage with JSON import/export.
  Children's names, addresses and phone numbers must not be embedded in public HTML,
  fixtures or repository files. Prepare private imports outside the checkout. A
  private gzip/base64url
  URL fragment can load them without a file picker; strip the fragment before
  decoding, cap its size, and keep all payloads out of public source. Replacing
  changed saved lists still needs confirmation. Call buttons use 44px `tel:` links.
  Keep the class-list screen compact: names, phone numbers and Call are the main
  rows. Name taps reveal address and edit options. Setup belongs under Manage.
  Expanding rows must not rewrite saved contacts; print still includes details.
  Mark unreadable photo details for review;
  never invent phone digits. See `school/README.md` for the file format and checks.
- Scrolling with the pointer **over the grid** pages through the months, which is the
  desktop half of the flick. Only over the grid: the month written out, the legend and
  the notes all scroll the page as usual, and so does the grid in the year view. A
  trackpad sends a long tail of small deltas for one gesture, so they are summed to a
  threshold and then ignored for 320ms; without that one flick raced through half the
  year. The test covers the tail, the year view, both ends, and an open day sheet.
- Hebrew in a cell is wrapped in `<bdi>` inside a `dir="rtl"` block, and centred. The cell is
  otherwise left to right, and the tests measure that the day number stays at the top
  left and that nothing spills past the cell edge.

## Netz and shkia against the real skyline

`horizon/` answers sunrise and sunset three ways for anywhere on earth: at sea level,
corrected for how high you are standing, and against the ground that is actually in the
way. The third is the one it was built for, and it is worth knowing where it helps:
**in Lakewood it is worth about a minute and a half**, because the worst thing west of
the town is a 45 m rise 3 km out. At Chamonix the same code takes 73 minutes off sunset
and puts sunrise back three hours. Flat country is where this feature does nothing.

- **Elevation data is a PNG.** AWS publishes open Terrarium tiles, ordinary images with
  the height packed into the colour, `metres = R * 256 + G + B / 256 - 32768`. One tile
  is 65536 sample points, which is why this runs in a browser with no key, no server and
  no per-point API. They carry `Access-Control-Allow-Origin: *`, so the canvas can read
  their pixels. Zoom is picked by distance (13 under 3 km, 11 under 15, 9 beyond), since
  paying for 19 m detail at 60 km would be thousands of tiles for a ridge three pixels
  wide. A reading costs about 24 tiles.
- **There is one equation, not two.** `crossing()` bisects `g(t) = sun altitude minus the
  horizon it would be setting into at that instant, bearing and all`. Solving the bearing
  and the time separately and iterating looked right on flat ground and was wrong in the
  mountains: the marker sat off the ridge, and Chamonix read 97 minutes where the
  consistent answer is 73. If a change here ever tempts you back to a fixed point loop,
  the test that catches it measures the marker against the drawn ground in SVG pixels.
- **East and west are read separately.** Reading only the sunset window and clamping the
  lookup to its nearest edge put a western ridge onto sunrise and moved netz 24 minutes
  the wrong way. Outside a measured window the lookup returns null and the caller falls
  back to the smooth earth, which is the honest answer where nothing was measured.
- **The window is plus or minus 56 degrees, and that is not generous, it is necessary.**
  It has to hold the bearing the sun is on when it meets the real skyline, not the one it
  would set on over flat ground, and behind a mountain those are far apart: at Chamonix
  the sun clears the eastern wall 36 degrees round from where netz would otherwise be. A
  narrow window does not fail loudly, it pins the answer to its own edge, so the row says
  "beyond the patch read" when the solution lands outside and the test asserts it does not.
- **Refraction is applied once, in two different places, on purpose.** The ray from a
  ridge to your eye is bent by the effective earth radius trick (`K_REFRACT`, 7/6), which
  is the standard geodetic treatment for a near horizontal ray. The ray from the sun
  through the whole atmosphere gets astronomical refraction, `refractionAt`, anchored so
  that a ray arriving level carries exactly the conventional 34 minutes of arc and falling
  away fast above that (a ridge 27 degrees up bends about 2 minutes, not 34). Those are
  two different rays and folding either into the other double counts.
- **Row one is checked against the shul's own engine.** `zmanim-tool/js/zmanim/solar.js`
  is NOAA ported 1:1 from the workbook the shul prints from, and the test asserts this
  page agrees with it to under half a second at Lakewood, Jerusalem and Chamonix, in
  summer and in winter. That is what makes row one trustworthy enough to measure the
  other two against.
- **The address box and the name of the place it found are kept too.** Coordinates that
  survive a refresh while the address box empties reads as the page having forgotten
  where you were. A preset names itself, the GPS button names itself, and typing
  coordinates clears the name, since it is no longer the place that was looked up. The
  example in the box is a made-up street, not anybody's house.
- **The height above ground ships at 0, and that is a sharper knob than it looks.**
  Measured at Lakewood on 30 September: at 0 the sun sets behind a 1.6 m rise **90 m
  away** and shkia is 6.4 minutes early; at 1.7 m the blocker jumps to the 44 m hill 3.15
  km out and it is 1.6 minutes. Both are arithmetically right. The first is not
  trustworthy: a tile pixel is about 19 m across with several metres of vertical error,
  and the model is bare earth with no buildings and no trees, so a small rise just down
  the road is the least knowable thing it holds. The spot card therefore says so whenever
  the blocking ground is within 300 m. The old shipped default of 1.7 is carried forward
  to 0 once on load, the way `LEGACY_*` works in the zmanim repo: a stored 1.7 is almost
  certainly the default nobody touched, and anything else typed is left alone.
- **The page never writes into a field while it has the focus.** The elevation box is
  filled in from the map, and a reading landing while somebody was typing in it destroyed
  the selection, so their keystrokes landed after the page's figure rather than replacing
  it: a typed 1000 came out as 27.41000. It went wrong about one attempt in seven and was
  only found by tracing every write to that box. Two guards now: `elevAuto` goes false on
  the first **keystroke** rather than on blur, and the auto-fill also refuses while
  `document.activeElement` is the box. `auto-test` holds the tiles back and types into the
  box mid-reading on purpose, rather than leaving it to whoever wins a race.
- **A refresh keeps what was on screen.** The measured samples go into `localStorage`
  (about 20KB, never the tiles, which are megabytes), along with the day and which half
  of the sky was showing, and `reviveSide` puts the closures back. The page then paints
  the stored reading first and re-checks it quietly, which matters because a restored
  profile has to interpolate between rays where a live one walks the exact bearing: it
  lands about 0.08 degrees out, roughly 27 seconds. **Halving the ray spacing does not
  fix that** and was tried: a mountain skyline is jagged rather than smooth, so
  interpolation does not converge the way it would on a curve. The offline message says
  the reading was rebuilt from the saved profile and can be a few seconds out, rather
  than presenting it as freshly measured. A day already past is not restored, because a
  stale yesterday on a zmanim page is worse than landing on today.
- **g(t) is not monotonic, so the crossings are found in order rather than bisected
  for.** A user asked whether the tool checks that open sky was not available a minute
  earlier at a slightly different bearing, and the answer was no. Where the skyline has a
  notch the sun drops behind a ridge, comes back out through the gap and sets again, and
  a plain bisection over the half day lands on whichever crossing it happens to bracket.
  Measured over a year of sun paths: Chamonix reaches 15 crossings in a day, Grindelwald
  13, Zermatt 7, Keene Valley 5. On 11 December at Chamonix the old solver returned
  4:04:08 PM, the **last** crossing, where the first is 4:02:27 PM: 1 minute 41 seconds
  out, with nothing on screen to suggest doubt. `crossingsIn` now steps through time and
  takes the first, and the extra crossings are reported to the reader rather than hidden.
  The search is bounded to the band of altitudes the skyline occupies (`span`), since no
  crossing can happen while the sun is above all of it or below all of it, and the sun's
  altitude **is** monotonic within a half day so those two bounds are safe to bisect for.
  With no `span` the horizon is constant, g is monotonic, and one bisection is still exact.
- **The solver and the pin are one walk.** `lookup` and `blocker` both call `exactAt`,
  which walks the exact bearing and is memoised by twentieths of a degree. Reading the
  time off an interpolation between the two nearest rays while putting the pin on the
  real walk had them 0.22 degrees apart in the Alps, about a minute, with the card and
  the row contradicting each other on screen. The chart's marker is still placed on the
  **drawn** (sampled) curve, since a marker floating off its own ridge is what looks
  broken; the note and the card report the exact figure.
- **A tile that will not load is not the sea.** `sampleTile` reads a null grid as sea
  level, which is right for a 404 (open water, off the edge of the pyramid) and badly
  wrong for a failed fetch: offline, every tile came back null and the page confidently
  reported a flat world and "nothing is in the way". Only a 404 is null now; anything
  else marks the tile `FETCH_FAILED`, `gridsFor` refuses the whole reading if any tile
  is marked, and the failed key is dropped from the cache so Read again can retry.
- **The reading happens by itself**, on anything that moves the observer: a preset, the
  GPS button, a picked address, typed coordinates, a corrected height, and the location
  the page opens on. `askRead` debounces 280ms, because typing a latitude and then a
  longitude is two change events and one move. Three guards keep it from being wasteful
  or wrong: `placeKey` skips a reading for a place already in hand, and deliberately does
  not key on the elevation box, which the reading itself fills in (keying on it made every
  reading look like a change and ask for another); `readSeq` drops the answer for a place
  already left, so a slow read cannot overwrite a newer one; and a new **date** sends for
  nothing, since the ground has not moved, unless the sun has swung far enough round the
  year to leave the patch that was read, which `patchMissed` notices in `paint`. The
  button stays as a forced refresh. Failures are said in the status line under it rather
  than in an `alert`: this runs on its own now, and a box you must dismiss every time you
  move is worse than what it reports.
- **An address is looked up through Nominatim**, OpenStreetMap's own geocoder: free, no
  key, and it answers a browser directly. Its terms ask for no more than a request a
  second and no bulk use, so the lookup only ever runs on a deliberate press or an Enter,
  never on a keystroke. It is a convenience sitting above the real input: when it cannot
  be reached the message points back at the latitude and longitude rather than reading as
  a dead end, and a test covers that path. **It is not reachable from this container**, so
  it is tested against a stubbed response that exercises the parsing, the list and the
  pick, and nothing here has ever confirmed the live service answers. Only a real browser
  can say that.
- **The blocking ground is a place, so it gets a pin.** Each ray's winning sample keeps its
  own latitude and longitude, and `blocker(azimuth)` walks the exact solved bearing again
  over tiles already in hand rather than handing back the nearest sampled ray's answer: the
  sun sets on one bearing and that is almost never one of the ones sampled. The card gives
  height, distance, bearing and degrees above eye, and links to Google Maps. A test asserts
  the pin's own angle matches the horizon the solver used, which is what stops the picture
  and the pin drifting apart.
- **Whether any of this should move a zman is not this repo's question.** Whether shkia
  follows the visible horizon or mishor is a machlokes and almost every printed luach uses
  sea level, so the page says so in as many words and looks nothing like the shul's boards.
  Do not quietly promote the terrain row to the headline.
- **Feet and miles are the default, and metres are the storage.** `state.units` only ever
  changes what is printed: `state.elev` and `state.eye` stay in metres, and
  `heightDisplays` remembers the strings on screen so switching units, changing the date or
  refreshing cannot walk the canonical elevation through repeated rounding. A stored metric
  height from before the switch is carried forward, and the test suite's original physical
  cases ask for metres by name so they keep testing the same numbers.
- **The time zone follows the location, and the day does too.** `tzlookup` is tz-lookup
  6.1.25 vendored into the page (CC0-1.0, one minified function), so the zone comes off the
  coordinates with no request; `Intl` then applies daylight saving. Picking a zone by hand
  sets `tzMode = "manual"` and shows a button that hands it back to the location. `todayStr`
  is **today where the location is**, not where the browser is: at 23:25 UTC looking at
  Chamonix it is already tomorrow there. A test of mine asserted otherwise and the test was
  what was wrong.
- **The skyline time is the headline and sea level is the comparison under it**, with the
  three-row table behind a `<details>`. The coordinates and the two height boxes are behind
  `#locationControls` > `#settings` as well, since the ordinary way in is an address. The
  layout suite asserts both headline times are on the first phone screen at 375, 393, 412
  and 1280px. Recent searches are their own list, up to ten, deduped on coordinates to five
  decimals, each removable.
- **`horizon/DEVELOPING.md` is the standalone handover for this tool**: the same ground as
  this section plus the file map, the storage shape, the test table and the limits, written
  so somebody who has never seen the repo can pick it up. Keep the two in step.
- Testing needs real tiles and this container's browser has no route to AWS, so
  `horizon-test.mjs` intercepts the tile requests and serves bytes fetched with curl,
  which does get out. Fetch them with **async** `execFile`: a synchronous curl inside a
  route handler blocks Node's event loop, which is also Playwright's, and the page hangs
  waiting for a tile that is waiting for the loop. The browser is launched with
  `executablePath` at `/opt/pw-browsers/chromium-1194`, since the installed Playwright
  wants a build number this image does not carry.

## The music catalogue

`music/songs.json` and `music/albums.json` are the catalogue; the MP3s sit beside them
in `music/`. `admin/index.html` (not linked from the home page, reach it at
`/admin/`) is the tool for changing any of it: it commits to GitHub directly with a
fine-grained token the user pastes in, which lives only in that browser.

**The featured song is a radio button, not a checkbox.** `featured()` in the music page
does `songs.findIndex(s => s.featured)`, so it takes the **first** flagged song in the
list. A flag left on an earlier song silently beats one set on a later song, which is why
`setFeatured` in the admin page clears every flag before setting the chosen one. With
nothing flagged the page falls back to index 0, which is a valid state and what the star
toggles to when you tap the lit one.

**"Latest releases" means newest, and nothing carries a `year`.** The sort was written
around a `year` field no song has ever had, so it fell through to the file's own order
and the rail was frozen on the first ten songs ever added: a new song could not appear
there at all, and reordering could not fix it. It now ranks by `year` if present, then
by when the song was added (`added`, or the timestamp the admin page mints into a
`song-<ms>` id), then by position with later meaning newer. The admin page stamps
`added` on every new song.

To test the admin page, stub `window.fetch` for `api.github.com` against an in-memory
copy of the two JSON files. Every commit the page makes is then inspectable without a
token and without touching the repo.

The admin page carries a `build` stamp beside its subtitle. It is the entry point, so
nothing can cache-bust it from the inside, and Pages serves it with a ten minute
max-age that a phone will stretch much further. When a change seems not to have landed,
read the stamp before believing anything else.

## The shell frame and the address bar

The iframe's own navigation creates the browser history entry. The shell mirrors
its path with `replaceState` only, and lets native history restore the iframe on
Back and Forward. Do not add a parent `pushState` or set `iframe.src` from a
`popstate` handler: the former duplicates the entry and the latter clears Forward
history. Measured in Chromium against the original shell: opening Braille created
four history entries and Forward stayed on Home; with native history it creates
three and Forward restores `/braille/`. Keep both directions and the iframe's
viewport fit intact when changing the shell.

The root `index.html` is an iframe shell and the outer document is `overflow: hidden`,
so **the frame must never be taller than what is on screen**. Anything past the bottom
edge cannot be scrolled to, by the shell or by the tool inside it.

`100vh` on Android is the height with the address bar *hidden*. With it showing, the
frame hung 112px past the fold and the bottom of every tool was quietly unreachable:
the tool's own scrollbar could reach its end, but that end was drawn in a strip nobody
could see. It looked like a page that would not scroll.

The frame is now driven from `visualViewport.height`, written to `--shell-h`, which is
the only number that means "on screen". `100dvh` is left as the fallback for anything
without a visual viewport.

To test it, stub `visualViewport.height` shorter than the window and check that
`frame.bottom - visibleHeight` is zero. There is no address bar in a headless browser,
so this is the only way to see it.

**Known and not caused by this:** qr-code, braille, sudoku and tic-tac-toe scroll
sideways when loaded in the frame, though not when opened directly. Verified against the
pre-change shell: identical. Separate job.

## Shopping List deletion and recovery

`groceries/` keeps the existing `shain_flux_elite` object with `main`, `got` and
`no` arrays. Loading/rendering must not rewrite that saved list. Deletion uses
an opaque, contrasting 44px trash button and a separate confirmation dialog,
with Cancel initially focused. Got/Missing remain moves, with a visible Back.
Reset also confirms and archives every item instead of permanently clearing it.

`cjGroceriesDeletedV1` holds `{version:1, entries:[{id,item,from,deletedAt}]}`.
Save this recovery copy before removing the active item. Restore the active copy
before removing the recovery entry. If either write fails, keep at least one
copy and show a visible error; retrying restore must not duplicate the quantity.
Recently deleted persists across reloads. Undo restores only the latest deleted
batch, not an old snapshot, so later additions survive. Preserve quantities,
original buckets and IDs, allocating a fresh ID on a collision. Do not silently
purge archive entries or claim to recover deletions made by the old app, which
kept no recovery history. These records stay in this browser, not on a server.

Read latest saved data before a change; stale confirmations must not delete a
different item after another tab moves the target. Storage updates and startup
must preserve a focused composer, including text typed before the iframe's script
finished loading. Render item names as text. The composer stays in normal flow
under the tabs. Read `groceries/README.md` and run `npm run test:groceries` from
`tests/` on a fresh port before changing this behavior.

## An input the keyboard cannot reach

Android does not shrink the layout viewport when the keyboard opens, so
`position: fixed; bottom: 0` puts a control **behind** the keyboard rather than above
it. The Shopping List's Add bar disappeared this way.

Lifting it with a `visualViewport` listener works, and it was tried, and the user
rejected it: raising the bar makes the page shift and the header scroll out of sight.
**The answer was to stop pinning it to the bottom at all.** The composer now sits in
normal flow under the tabs, where the keyboard cannot cover it and nothing has to move
when it opens. Measured with a 480px keyboard: header still at y=0, composer still at
y=110, page scroll 0.

So: for a control that has to survive the keyboard, put it above the fold rather than
teaching it to dodge. Keep `interactive-widget=resizes-content` and `height: 100dvh` so
the list shortens instead of running under the keyboard.

To test any of this, stub `window.visualViewport` and `window.innerHeight` before the
page's own script runs, then shrink them. A headless browser has no keyboard, which is
exactly why this bug survived testing the first time.

## Pull to refresh

Every page sets `overscroll-behavior` on `html, body`, which was asked for and stays:
it stops the whole page rubber-banding when a scroll runs out. It also switches off
Chrome's own pull to refresh, and the user later asked for that gesture back. Inside
the portal the tool sits in an iframe, so the native gesture would have had to chain
out to the shell to reach the browser at all.

So the gesture is drawn, in `assets/cj-refresh.js`, loaded by every page except the
shell (the shell has no content of its own, and the frame it holds carries the script).
It reloads **the frame it runs in**, so in the portal that is the tool, not the shell,
and the address bar does not move.

What it will not do, all of it deliberate and all of it tested:

- Nothing on a mouse. It needs `ontouchstart` **and** `(pointer: coarse)`.
- Nothing unless the scroller under the finger is already at its top. That scroller is
  not always the page: the Shopping List and the calendar's day sheet are their own.
- Nothing from inside a field, or inside anything with `role="dialog"`.
- Nothing sideways. A drag whose horizontal part beats its vertical part is dropped
  before any `preventDefault`, so a page's own sideways flick is untouched.
- A page can opt out entirely with `data-no-refresh` on `<html>`.

Testing this needs real touch, which Playwright's `mouse` is not: use
`Input.dispatchTouchEvent` over a CDP session in a context with `hasTouch` and
`isMobile`. `pull-test.mjs` does the whole set, the portal case included.

## The stopwatch

The dial is drawn, not drawn on. `buildFace()` lays out the ticks, the numerals and
the label from one number, the seconds in a turn, which is chosen in the app and kept
in `localStorage` under `cjStopwatchSeconds`.

Two rules keep a face readable at any length. `labelStep` prints a numeral every
*n* seconds, stepping up until twelve or fewer fit, and prefers a step that divides the
turn exactly so the gap before the 0 at the top matches every other gap. `minorsPerSecond`
picks the finest subdivision that keeps the rim under 120 ticks. At ten seconds those
come out at every second and fifths, which is the face this watch has always had:
**if a change alters the ten second dial, it is wrong.** The test asserts fifty ticks,
ten heavy, numerals nought to nine.

A turn of one or two seconds has almost no whole seconds to print, so the numerals
become fifths, written `.2` and `.4`. They are still seconds, which is what keeps the
promise that nothing on the face means anything but time.

Changing the length zeroes the round counter and restarts the sweep from the top,
because a round of ten and a round of thirty are not the same thing and adding them
would be a lie. Whether it was running is preserved.

### Keeping the screen on

Two ways, because the first is not always there. `navigator.wakeLock` needs a secure
context; where it is missing or refused, a 2px video playing a canvas stream does the
same job, which is the trick a video call uses.

Three things this got wrong once each, so do not undo them:

- The guard tested `"wakeLock" in navigator`, the key rather than the value, so
  `.request` threw on browsers that do not have it.
- `requestWakeLock` returned early on `if (wakeLock)`. A sentinel the system has
  already let go of is not a lock, and the release event does not reliably arrive, so
  once a phone quietly took it back the page could never ask again for the rest of the
  session. It now tests `wakeLock && !wakeLock.released`.
- The status line faded after two seconds. It stays up while the watch runs and names
  which of the two ways is holding the screen, because a message that has faded cannot
  tell you anything the next day when the screen went dark.

**Only the system lock actually holds a screen.** The video is a hope, not a promise,
so the line must not say "kept awake" when that is all there is: it says a fallback is
being tried and may not hold. A reassuring message over a dark screen is worse than no
message. A `NotAllowedError` on Android is nearly always battery saver, so the line says
that rather than the name of the exception, and the count of re-takes is shown when it
climbs, because that is the phone fighting the lock.

A watchdog re-checks every three seconds while running and asks again if either method
has quietly stopped. `pageshow` and `focus` also re-arm it, since not every Android
build fires `visibilitychange` coming back from the app switcher.

The pushers read left to right as **setting, Reset, Start/Stop**. The user is right
handed and the one pressed most often belongs under the thumb; the order was asked for
and is not arbitrary.

## Torah Codes

`torah-codes/` uses an inline engine and Blob-backed Web Worker. Read its README
before changing the text, normalization, search, mapping, or saved-result format.
The user selected standard Ashkenazi/Sephardi scroll spelling, 304,805 letters,
using MAM's documented variant branches. Never substitute WLC, count spaces or
marks, append qere, or silently change spellings. Both pinned SHA-256 hashes must
match before searching. Links revalidate the text fingerprint and every match.
Keep Cancel immediate, incomplete searches explicit, and grid windows capped.

## Data

Every tool keeps its own state in `localStorage` and there is no backend. That means data
lives on one device in one browser, and clearing site data takes it with it. Any tool
holding something the user would miss needs an export and import of its own. Money Flow treats a business payment's splits as a checklist rather than as
something that already happened: those three transfer rows are written with
`pending: true`, stay out of every balance and out of the charity set aside
total until they are ticked off on the dashboard, and rows saved before that
idea existed carry no flag and count as done. Money Flow
also writes a copy to the downloads folder once a week: a browser will not let a page
start a download before the person has touched it, so a due backup arms itself and the
first tap anywhere writes the file.

### The Tiller inbox

Tiller keeps a Google sheet of what the banks report, and it has no API another app can
call. So the exchange is a CSV: the sheet downloads one, the Inbox tab reads it. Rows
land as unlabelled items in `state.inbox` and write nothing to the ledger until the user
says what each one is.

Four fields on `state` carry it, and `normalizeState` fills them in for any file written
before the inbox existed:

- `inbox`, the rows still waiting, sorted oldest first so a payment is answered before
  the transfers it sets up.
- `seen`, every Tiller id that has ever been through, marked **at import time, not when
  the row is labelled**. Marking it late meant a second import duplicated everything
  still sitting in the inbox. Undo removes the ids again.
- `hints`, what a payment was called last time, keyed on the description with the digits
  stripped out, because a bank writes a different reference number every time. This is
  what makes the second month faster than the first.
- `accountMap`, the Tiller account name mapped to one of the four accounts here.

Two behaviours are the point of the whole thing and must not regress:

- A payment that splits at the bank arrives as **two** deposits, the part kept and the
  part sent to charity. `partnerFor` finds the second one within four days at between
  8.5% and 25.5%, and saving the first takes both off the list, recording one payment
  with both its pieces. Enter each payment once.
- A business payment's splits turn up in the bank days later. `pendingMatch` spots an
  amount that equals a transfer already on the to do list and offers to **tick it off**
  rather than write a second row saying the same thing.

The cut off date is inclusive and starts at the newest row already stored, so the day
itself can come through twice. That is deliberate: missing a payment is worse than
seeing it in an inbox that writes nothing on its own.

### Sync

Off by default and untouched until someone turns it on. `sync/worker.js` is a
Cloudflare Worker over a KV namespace, live at
`https://moneyflow-sync.cheskyshain.workers.dev`, which the app offers as the default
server. `sync/README.md` has the deploy steps.

It is on `workers.dev` on purpose. A custom hostname is the one step that creates a
domain binding, and it buys nothing here. **Never put this, or any Worker, in front of
tools.cjaffa.com**, which is the August incident all over again. The `[[routes]]` block
in `wrangler.toml` stays commented out.

The ledger is sealed in the browser with AES-GCM and only then sent. The server holds the
data key sealed twice over, once by the passphrase and once by the recovery code, so it
can open nothing. Two ways in rather than one is the point: forgetting the passphrase is
recoverable, and so is losing the code, and any device already connected holds the key
and can simply be given a new passphrase.

Four things must not regress:

- **The sealed key belongs to the vault, not to a device.** A device pushes back whatever
  `wrapped` it just read unless `sync.pushKeys` says it is the one changing the key.
  Without that, a stale copy on the phone silently undid a passphrase change made on the
  desktop, and neither secret opened the vault afterwards.
- **A sync must never save through `save()`.** `save` schedules a sync, so a sync that
  saves schedules another, for ever. `quietSave` exists for exactly this.
- **A write names the version it was based on.** A 409 hands back the server's copy, and
  `mergeIn` folds the two together: rows by id with the later `rev` winning, deletions
  recorded as tombstones so a row the other device still holds is not handed back.
- **An idle sync costs a read and no write.** `fingerprint` compares what would be sent
  against what was last sent, which is what keeps this inside Cloudflare's free tier.

Deleting a row now writes `state.tombs[group]`, and every row carries `rev`, set by
`touch()`. Any new code path that changes a row must call `touch` or the change will lose
a merge.

## Verify before you call it done

Generate the change, then check: the tool loads standalone and inside the shell iframe,
its card opens it, no console errors, nothing overflows sideways at 375px, hidden tools
still hidden by default, and the live URL serves the new bytes after the push.
