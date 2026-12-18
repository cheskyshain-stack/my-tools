# Tests

## Rambam Yomi

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:rambam` from `tests/`.
Poppler checks the pinned PDF against all 339 transcribed dates, Hebrew dates
and exact readings. Node checks the 38 earlier entries against the pinned
published .ics, all 377 continuous dates, original PDF equivalence, source hashes,
split-section examples and two independent Hebrew calendar engines. Chromium
covers the supplied calendar guide sizes, measured row bounds, compact bold readings,
centered learning with corner dates, whole Hebrew words and fully visible readings,
Month/Year/List, cycle/Perek 1 markers including mixed readings and names containing
commas, no PDF references in the product/exports, retained selection, real touch
swipes, trackpad inertia across month DOMs,
keyboard navigation, bounds and focused drafts at midnight. Progress checks
include explicit mark/unmark, persistence, cross-tab concurrency and focused
drafts, full backups, Cancel-focused merge confirmation, malformed/invalid imports,
quota failures, blocked storage and raw unreadable-record export. Checks also
cover navy done-button contrast under hover/active and mouse/touch
backdrop dismissal without accidental inside-click dismissal. Actual .ics
downloads validate all 377 stable UIDs, dates, UTF-8 folding and no private marks
in three time zones. Real print PDFs retain a month's readings in a clean table.
The suite also covers direct use and portal iframe navigation/marking.
The text suite verifies all 339 hashes, published reference ranges, all 377
reading/date mappings, 15,932 numbered segments, edition/license selection,
introductory lists, mixed chapters, Haggadah and the explicit source numbering
gap. Browser checks cover six viewport sizes, part/zoom controls, whole-day
mark/undo, earlier dates, cache reuse, damaged downloads, retry, stale replies,
cross-tab updates, Escape/outside dismissal, focus return and iframe reading.
The English suite checks all 339 file hashes, 377 date mappings, known translated
examples, 15,866 source segments, source copyright/license credits, separate
notes, four missing parts and source numbering/division gaps. Browser checks
cover translation-toggle persistence, retained chapter, independent retry and hash errors,
late replies after closing/switching, six viewport sizes, original-date progress,
stacked Hebrew/English order, expansion and space removal, retained Hebrew node
identity and open notes, separate sections for different source divisions, and
touch iframe use. Independent Python fixtures
verify nested source footnotes, preserved labels, entities and malformed notes.
The bookmark suite checks paragraph retention across delayed translation toggles,
text-size changes, explicit save, refresh/resize resume, chapter and actual-date
restoration, no automatic completion, failed writes, cross-tab preservation,
malformed records, legacy English-only bookmark migration and source gaps. The reading-state suite measures intermediate animation frames in both
directions, reduced-motion behavior, no yellow bookmark background, and refresh
recovery of open reader/day popups, chapter/paragraph, translation, font, open
notes, day scroll, main view/options, explicit-date precedence and portal reload.
It verifies that automatic recovery leaves the manual bookmark unchanged.
The compact-reader suite measures one top/bottom control row, reading area,
smaller headings and touch targets across six viewports. It checks bookmark
menu keyboard/focus/geometry, remove/persistence, failure and stale-tab protection,
marker/shortcut cleanup, preserved Done marks and unchanged refresh recovery. Also run
`node home-directory-test.mjs` after changing the portal catalog.

## Care Log

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:care-log` from `tests/`.
The engine suite checks independent interval/count fixtures, minute-by-minute
rolling-window reference cases, optional staggering without shortening an
individual medicine interval, unknown and future dose times, backdated records,
strict backups, and actual elapsed time across both DST transitions. The browser
suite checks the light layout at four widths, one initial child, named and
independent children, actual medicine and symptom entries, temperatures, history,
editing without timestamp drift, future/duplicate rejection, early-dose logging
warnings, plans, backup round trips and invalid imports, confirmed deletion,
input/cursor preservation during countdown updates, DST time selection, multi-tab
child isolation, unreadable/blocked storage and the phone portal. All data is
fictional; no clinical dose amounts are calculated and no reminders are sent.
The overview/timeline suite also checks direct name entry, requested six-hour
defaults and old-default migration, preserved custom plans and exact records,
actual versus planned markers, elapsed-time geometry, progress bars, separate
History and filters, older records on the same page, unknown/future/out-of-view
times, conservative displayed minutes, keyboard tabs, four widths and the iframe.
The browsing suite verifies real touch panning, preserved vertical scrolling,
mouse drag, trackpad wheel, Earlier/Later/Now, earliest/live bounds, pinned refresh,
current next-dose cards, actual versus projected markers, year/DST labels, child
reset, unchanged data and the phone portal.

## QwikPen

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:qwikpen` from `tests/`.
Checks cover migration of old choices into Person 1 only, independent pen/dose
settings, renaming and cancelling edits, active-person labels, reload persistence,
keyboard navigation, long Hebrew names, escaped display, backup round trips,
confirmed replacement, invalid files, independent arithmetic cases and boundaries,
multi-tab preservation, unreadable records, blocked storage, four viewport sizes,
the hidden phone portal card and zero browser errors.

## School Calendar

Serve the repository on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:school` from `tests/`.
The Chromium suite covers the light calendar, a consistent Shabbos tint with
ordinary Sunday backgrounds, readable text contrast, real CDP touch swipes in
both directions, native vertical scrolling, month boundaries, year view and day
sheet guards, keyboard navigation, separate school schedules and remembered
school choice. Four widths and the portal iframe are measured for overflow.
The call/link suite checks direct private imports, fragment cleanup, HTTP request
privacy, compact rows with hidden setup controls, name/detail toggles, unchanged
saved records, native Manage dialogs, visible first-screen contacts, 44px Call
targets through real touch, repeated imports, changed-phone
protection and invalid/oversized links. Calls are intercepted during tests.
Fictional class lists exercise import, filters, editing and validation, confirmed
deletion, backup, reload persistence and moving contacts between classes.
The source workbook data must remain byte identical to the pre-change calendar.
An optional `CJ_SCHOOL_CONTACTS` path checks a private photo transcription outside
the repository without printing names or writing contact screenshots.

## Torah Codes

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:torah-codes` from `tests/`.
Checks cover the pinned traditional scroll text, all letter-to-pasuk mappings,
independent forward/backward examples, final letters and reference brute-force searches.
Chromium checks four viewport sizes, visible first-search skip limits, entered ranges,
prominent skip counts, explicit perek/pasuk
labels, per-letter pasuk navigation in both directions, getting-started instructions,
RTL grids, extra-word colors/skips, cancellation, source integrity, saved links/files,
printing, long grids and portal Back/Forward. Passage checks cover all matched
pesukim, optional intervening verses, exact pointed source text, grouped/overlapping
highlights, backward order, chapter/sefer boundaries, pagination, legacy saved files
and shared passage settings. The print suite reproduces the reported skip-3
שפרא result with 100 context letters on each side, verifies one-page Letter/A4
PDFs by default, checks optional grid output and native browser printing, and
confirms that printing preserves the screen grid. Collection tests independently check a
32-primary / 13-secondary fixture, results on later pages, negative intervals,
full-area words outside the current grid, saved pairs, cancellation, context
invalidation, all-result PDFs and capped-search reporting for 500 received matches.
Nearby-word checks independently scan and spatially join each word, verifying the
300-area ישראל / מאיר fixture, 13 chapter-level pairs, three and six input words,
independent directions/skips, marked text, optional sequence mode, work/time limits,
areas after 500 raw primary hits, saved group validation and printing. Persistent
Previous / Next controls are measured at different scroll positions on four screen
sizes and inside the portal; checks cross list pages and respect filtered results.
Reading-position checks measure the same section before and after Previous / Next
with normal and reduced motion, different viewport sizes, varying pasuk counts,
later passage pages and grid windows, filters, source details and the phone iframe.
They verify that explicit Results navigation still opens the selected list page.
See `torah-codes/README.md` for the edition, spelling choices and limits.

## Money Flow

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:money-flow` from `tests/`.
The suite measures the light PIN screen and all seven panels at four viewport sizes,
checks readable text contrast, new logo assets and install metadata, hidden portal
navigation, seeded ledger preservation, pending transfers, account balances, charity
obligations, business-entry previews, backup export, remembered reload access and disabled sync.
It uses isolated sample data and makes no sync-server requests.
The PIN suite also verifies quiet wrong-PIN navigation, correct-PIN persistence
across reload/new tab/browser restart, unchanged expiry during reuse, the exact
seven-day boundary, open-tab/resume expiry, manual and cross-tab revocation,
malformed/future/different-PIN tokens, blocked storage, absence of browser trust in
financial backups, four screen sizes and correct portal iframe navigation.

## Page Rewards

Serve the repository root on a fresh unused port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:rewards` from `tests/`.
The suite checks pooled baal peh, Mishnah and chazara cards, bonus boundaries at
19/20/21 and 39/40 cards, five bonuses at 25 regular packs, payments and overpayments,
increments/decrements, unchanged saved fields, old backups, invalid inputs, independent
Ari totals, maximum counts, four viewport sizes and the phone portal iframe.

## Sunrise and sunset weather history

Serve the repository root on a fresh port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:sunset-history` from `tests/`.
The suite checks the saved four extrema and ties, calendar coverage, missing and
unavailable dates, real zero adjustments, broken graph lines across gaps, year
selection, date inspection, touch and keyboard controls, four viewport sizes,
CSV download and navigation from the calculator inside the portal iframe.
It requires zero weather API requests and zero browser console errors.

## PROSPR Plan

Serve the repository root on a fresh port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:prospr` from `tests/`.
The suite builds a small Excel workbook in the browser, imports it without a server
write, checks dashboard, transaction, budget, plan, account and sheet views, reloads
the saved browser copy, and verifies the visible portal card. It measures 412x839 and
375x667 layouts and requires zero horizontal overflow and zero console errors.

## Hours & Total

Serve the repository root on a fresh port, then run
`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:hours` from `tests/`.
This suite exercises native clipboard paste, the 30.5-hour / 610.00 example,
adjustable rates, exact decimal rounding, invalid and duplicate entries, actual
clipboard output, manual copy fallback, saved inputs, four viewport widths,
maximum totals and portal navigation/copying inside the iframe.

## Simcha King planner

`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:catering` runs the complete
planner group after serving the repository root. The operations suite covers
stock counts, reusable reservations, booking-linked dispatch/returns/damage,
supplier purchases and unsent email drafts, partial receipts, service/waiter fees,
and appending supplies to existing bookings. The database suite runs the actual
Supabase deployment SQL in PostgreSQL through PGlite, checking tenant isolation,
approval/revocation, read-only roles, revision races, idempotency and inventory
limits. The cloud suite uses that same database and two independent browser
contexts; only managed email/password endpoints are simulated. It starts its
server on a fresh ephemeral port. The invitation suite tests authorization and
server-key separation without sending email. This PostgreSQL group remains a
legacy compatibility test. The current Cloudflare backend has separate actual
Workerd/D1 account and Chromium tests in `catering/cloudflare/` with real hashing,
cookie sessions, company approvals, revocation, chunked files and offline sync.
Run `npm test` and `npm run test:browser` in that directory after `npm ci`.
`npm run test:catering:guests` starts a fresh server for guest-based main quantities,
checkbox selection, manual/automatic modes, shared sub-items, bulk creation/removal,
stale setup refusal, customer deletion, direct inventory editing with draft/Escape
preservation, menu deletion, archive/restore and independent stock/packing/event/
payment statuses. It checks four widths, offline reopening and the shared validator.
The current Cloudflare browser suite also verifies portion rules, bulk sub-items,
packing/completion with an unpaid balance, and customer deletion across two devices.
The Cloudflare browser group also checks withheld offline uploads, reconnect and
reopen review, duplicate-customer reuse with booking references, stale approval,
interrupted accepted responses, explicit conflicts, administrator diagnostics and
suspended-company inspection. Device-only suites explicitly override public cloud
settings, keeping real production accounts outside local regression tests.

`npm run test:catering:admin` starts its own fresh server and checks the actual
five-second idle timer, unchanged and changed company documents, delayed/failed
administrator refreshes, focus and frame-by-frame scroll stability at 375/393/412/1280px.
It also checks overlapping and stale responses after navigation or owner-access
changes. All accounts and records are synthetic; it makes no business writes.
It also reproduces expired-session retries on the shopping screen and samples
each frame to ensure the attention banner stays visible and the page stays still.

`npm run test:catering:actions` uses its own ephemeral server for visible logout
controls across five work areas and four widths, confirmation/retention/deletion
of quotes and bookings, cancellation with payment/stock/accepted-quote history,
rechecking stale confirmations and preserving offline work when logout is cancelled.
The Cloudflare browser suite also verifies deletion synchronization between devices
and the header logout button against the actual local Worker and D1.

The Cloudflare browser group also exercises per-record offline save/discard,
selective upload followed by reopen without another reminder, original-device
remainders, saved-copy export/import, restore without duplicate identities,
explicit conflicts, linked booking/customer/payment/stock groups, durable recovery
and rollback after a storage failure, retry deduplication, stale selection refusal,
permanent recovery-copy deletion, and 375/393/412/1280px manager/library/dialog
layouts. It only uses synthetic company data against the local Worker and D1.

The shopping suite checks inclusive date ranges, all or individual bookings,
combined pack rounding, catalog prices, stock and incoming-order deductions,
reusable overlap, independent shopping checkmarks, CSV, print and offline reopening.
It also checks round/rectangular/mixed cloth quantities, separate inventory,
preserved booking snapshots, issued-stock locks, migration 002 and phone layouts.
The cloud suite checks a login's shopping selection and bought checks on two
devices without changing stock counts. The separate Simcha King suite below
covers the public request preview at `/simcha-king/`, rather than this planner.

The supplier-order suite checks repeating the latest or a specific previous order,
new dates and references, independent receipt history, saved/unknown prices,
inactive products, multiple item selection with pack quantities, search/filter
persistence, duplicate prevention, invalid hidden quantities, keyboard search,
phone and iframe layouts, and offline repeating. It never sends supplier messages.

The pricing suite checks the default future-only scope, all or selected upcoming
bookings (including today), protected history/cancellations, cost previews, linked
and unlinked templates, pack-size changes, financial and inventory preservation,
unknown/free prices, actual deployment SQL, offline reopening, and phone/iframe
layouts. The cloud suite checks synchronized price updates and tenant isolation.

The finance suite checks old payment totals, dated methods/references, deposits,
refunds, overpayments, extra charges/credits, extra income and expenses, separate
actual supply/waiter costs, incomplete estimates, losses, immutable/voided history,
duplicate reset, reports/CSV/print, and offline reopening. It runs migration 003 in
PostgreSQL and rejects tampered financial history and invalid refunds. The cloud
suite merges independent offline receipts and isolates company financial records.

The quick-payment suite checks amount-only payment entry directly from a booking,
optional method/date/reference/note, same-form duplicate prevention, balance updates,
remaining-balance filling, invalid amounts, preserved profit, offline reopening
and four viewport widths plus the phone portal iframe.

`CJ_BASE_URL=http://127.0.0.1:<fresh-port> node catering-test.mjs` checks real
whole-pack arithmetic, bris table references, pricing snapshots, neighborhood
adjustments, table types, packing, feedback, JSON backup/restore, CSV and print,
offline reopening and edits, corrupt-data protection, phone layouts, and portal
navigation. It also checks the permanently visible mobile More button, all 13
section choices, offline/iframe navigation, keyboard dismissal and focus return.
Serve the repository root and install this directory's dependencies
first. See `catering/README.md` for the data and offline contracts.

## Sunrise & Sunset Weather

`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:sunset` runs the new
sea-level weather comparison tests. `sunset-model-test.mjs` checks the ray tracer
against an independent spherical refraction integral, zero bending in uniform
media, convergence, surface-intersecting rays and distant temperature changes.
`sunset-weather-test.mjs` exercises ZIP/address/GPS selection, full atmospheric
layer requests, source/timestamps, independent east/west error handling, civil dates,
48 reference sunrise/sunset times, four viewport widths and portal Back/Forward. The reference `zmanim-tool`
checkout is required beside this repository. See `sunset-weather/README.md` for
the physical model and its observational limits.

## Simcha King

Run `CJ_BASE_URL=http://127.0.0.1:8771 node simcha-king-test.mjs` after serving the
repository root on a fresh port. This suite checks the three preview request paths,
required and optional fields, safe review text, the manifest and icon, readable
labels with the shared styles, the portal card, Back and Forward, and access to
the bottom button at 375, 393, 412 and 1280 pixels. Bris remains selectable and
uses the standard request fields, with no supplier menu or pricing information.
Service shortcuts select the matching simcha, update their selected state, and
preserve entered contact information without scrolling past the contact fields.
It also checks that the preview
sends no POST requests and preserves unrelated browser data. `CJ_TEST_PROXY` can
select the session HTTP proxy for browser font requests when needed.

## Existing Horizon suites

Browser tests, because every bug in this repo that mattered was a browser bug. They
drive the real pages in a real Chromium and assert on measured values, not on what the
code looks like.

## Running them

```sh
npm ci                                  # in tests/, package only, not browsers
python3 -m http.server 8175               # from the repo root, in another shell
CJ_BASE_URL=http://127.0.0.1:8175 node horizon-test.mjs
```

Serve on a **port you have not used before in this session**. Reusing one gets you a
cached page and a false pass.

Two things that are not obvious:

- **The browser.** `pw.mjs` looks for a Chromium already on disk (`/opt/pw-browsers/...` or `/usr/bin/chromium`)
  before letting Playwright find its own, because a container often ships a build whose
  number does not match the Playwright version installed. Set `CJ_CHROME` to override.
- **The map tiles.** `horizon/` fetches elevation tiles from AWS, and a sandbox usually
  cannot reach them. The suites intercept those requests with `ctx.route` and fetch the
  bytes with `curl`, which normally can get out, caching them under `tests/tiles/`. Fetch
  them with **async** `execFile`: a synchronous curl inside a route handler blocks Node's
  event loop, which is also Playwright's, and the page hangs waiting for a tile that is
  waiting for the loop.

Every suite accepts `CJ_BASE_URL`, so a fresh port needs no source edits.
`tiles.mjs` shares the asynchronous tile fetch logic. Only an actual HTTP 404 is
served as water; a timeout, error status or invalid PNG fails the test. Successful
downloads are cached atomically; failed downloads are never cached as water.

## What each one covers

| file | checks | covers |
| --- | --- | --- |
| `horizon-test.mjs` | 27 | the solar arithmetic, the elevation dip, the terrain read, the skyline chart |
| `feat-test.mjs` | 35 | address lookup, the map pin on the blocking ground, the explainer dropdown |
| `auto-test.mjs` | 22 | reading the ground automatically, and typing into a field mid-read |
| `keep-test.mjs` | 25 | surviving a refresh, surviving offline, the field labels and a deliberately entered 1.7m height |
| `addr-test.mjs` | 34 | address and place persistence, recent search ordering, reuse, removal, empty history and another tab |
| `icon-check.mjs` | 13 | the icon, the naming, and that the header mark is not a link |
| `accuracy-test.mjs` | 391 | 11 locations through all 12 months, 1000m height corrections, US/Israel daylight saving, polar conditions, invalid input and Today in the selected time zone |
| `layout-test.mjs` | 116 | both main skyline times on the initial phone screen, collapsed comparisons and chart, long recent addresses, keyboard removal, expanded controls, height changes, both skyline views and portal navigation at 375, 393, 412 and 1280px |
| `notch-test.mjs` | 6 | multiple crossings of a notched skyline: the first is reported and the rest are named |
| `usability-test.mjs` | 45 | default feet, physical height preservation when changing units, saved metric height migration, ground elevation differences, skyline headline consistency and location time zones with a persistent manual override |

`horizon-test.mjs` cross-checks the sea level sunrise and sunset against
`zmanim-tool/js/zmanim/solar.js`, the NOAA engine ported 1:1 from the workbook the shul
prints its boards from. If that repo is not checked out beside this one, those four
assertions are skipped and the rest still runs.

The expanded `accuracy-test.mjs` requires that reference checkout and fails if it is
missing. To obtain it, clone `https://github.com/cheskyshain-stack/zmanim-tool.git`
beside this repository. Run all ten suites for a full Horizon regression check.

The page defaults to feet and miles. Stored heights and the terrain engine remain
in metres. The original physical reference cases explicitly select metres; the
usability suite checks the feet inputs, conversions and migration separately.
Map heights retain their unrounded values in storage, so changing display units
or dates cannot shift the reference elevation through repeated rounding.
Location time zones use the embedded `tz-lookup` 6.1.25 dataset (CC0-1.0), with
browser `Intl` applying daylight saving. No time zone API request is needed.

The October 2026 browser check compared 264 sea level times with that engine, with a
largest displayed difference of 1.003 seconds. The 72 elevated times differed by at
most 1.357 seconds (the engines use slightly different earth radii). The terrain
checks used real AWS tiles: Chamonix on September 30 loses 73.58 minutes of sunset
and delays sunrise by 179.80 minutes; Lakewood at 1.7m above ground loses 1.57
minutes of sunset. These check numerical consistency and map behavior, not a
measured sighting of the sun. Atmospheric refraction, map error, trees and buildings
still limit physical accuracy, especially for nearby obstructions.

## Several of these exist because of a specific bug

`npm run test:birthdays` runs the birthday calendar reference checks and a browser
suite for multiple English/Hebrew countdowns, Adar/February adjustments, optional
birth years, editing, Undo, saving, midnight rollover, focused inputs, other tabs,
written Hebrew target dates, selected-date highlights, equal-sized live seconds
on distant and near birthdays, mobile layout and portal navigation. Set
`CJ_BASE_URL` to a fresh local server.
The sunset suite checks 108 independent solar reference times, sunset-to-sunset
Hebrew birthdays and annual rollover, Hebrew month anchors, English midnight,
DST and date-line handling, unavailable polar sunsets, saved sunset locations,
search/GPS/errors, unchanged original birthdays, focused drafts and portal/mobile
behavior. It needs the read-only zmanim-tool checkout beside this repository.

`npm run test:labels` checks the PDF label cropper's fit/rotation geometry and its
browser flow, using generated non-personal PDFs. It verifies original compressed
image bytes, exact 4x6/6x4 page sizes, rotated pages and crop boxes, page selection,
locked accidental touches and native scrolling, explicit touch/keyboard adjustments,
Done/Cancel/Find label restoration, an unfiltered file chooser with generic MIME
metadata, invalid input, mobile layout and portal navigation.
The batch suite checks multiple labels on one sheet and across pages, mixed
raster/vector content, a grid of nine small repeated labels, rendered separation
and ordering, shared original image resources, per-label edits/rotation,
inclusion, manual additions/cancellation, empty exports, unmatched pages and
printable fields on a different included label.
The printer-image suite checks one-dot barcode detail at native resolution,
PNG CRCs and DPI metadata, exact 203/300/600 dpi pixel sizes, one-bit black/white
and preserved gray values, the browser fallback, ordered ZIP contents, inclusion,
landscape, mobile layout and actual downloads through the portal iframe.
The multi-file suite checks native/unfiltered/drop multi-file input, original
image/vector content across separate documents, all/file/individual selection,
selected PNG export, appending while preserving crops and unchecked labels,
atomic bad additions, original source-page navigation, manual labels, replacement,
stale file batches, per-file annotations and four viewport widths.
Optional private samples are supplied with `CJ_LABEL_SAMPLE_CONFIG`; they are
never test fixtures committed to the repository.

Do not delete them without understanding what they caught:

- the sun's marker drawn off the ridge it was setting behind, from solving the bearing
  and the time separately instead of as one equation
- a ridge to the **west** applied to **sunrise**, from clamping a lookup to the nearest
  edge of the window it was measured in
- a confident "nothing is in the way" when offline, because a tile that failed to fetch
  was read as sea level
- a typed `1000` becoming `27.41000`, because the page wrote into a field while somebody
  was typing in it

The text-booking suite (`catering-sms-test.mjs`, included in `test:catering`) checks
the exact shared engine and current public choices, explicit submission, review,
strict dates, unknown counts, cloth splits, editing, questions and STOP/START.
It runs the deployed SQL and gateway handlers against PGlite for signed webhooks,
retries, company isolation, authorization, linked-booking review, outbox claims,
provider failures and uncertain sends. Chromium checks the preview, offline
reopening, request history, reviewed booking creation, confirmation, mobile widths
and portal iframe. All provider traffic is simulated; it sends no real SMS.


Care Log medicine courses are included in `npm run test:care-log`:
`care-log-courses-engine-test.mjs` checks exact target counts, explicit intervals,
DST, actual versus future doses, independent OTC calculations, v1 compatibility,
v2 protection against older clients, strict course/reference/size validation and
backup round trips. `care-log-courses-test.mjs` uses synthetic children to check
phone setup, refrigeration labels, first/later doses, history and timeline,
backdating/editing/deletion, course completion/stopping, backups, cross-tab forms,
focused fields, child separation, four viewport widths and the portal iframe.


## Shopping List

Serve the repository root on a fresh unused port and run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:groceries` from `tests/`.
The suite checks visible contrasting trash/Back/minus buttons, 44px deletion
targets, cancelled/confirmed deletion, persistent Recently deleted, immediate
Undo, original quantities and buckets, reset recovery without discarding later
additions, list parsing and moves, raw text/long Hebrew names, failed storage
writes, safe restore retries, unreadable-record preservation, stale confirmations,
focused drafts across tabs, four viewport sizes and the current portal iframe.
Only synthetic items are used. No list or deleted-item record is uploaded.


## Rental Cash Flow

Serve the repository on a fresh port and run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:rental` from `tests/`.
The original regression suite verifies opening/actual/projected balances,
monthly schedule changes, mortgage deadlines, personal deposits, partial
receipts, closure/reopening, v1 migration, backup/restore and portal navigation.
It expands the financial details intentionally for those checks.

The rent-coverage suite verifies the main answer against recorded rent alone,
missing mortgage setup, month/property filters, a blank actual-amount field,
partial balance explanations, equal/custom combined payments, exact cent totals,
odd-cent allocation order, group edits/deletions, filtered group shares,
reopening/backups, invalid v3 groups, four viewport sizes and the phone iframe.
Only fictional properties and payments are used. Zero page/console errors and
no sideways overflow are required.


The account-coverage suite in `npm run test:rental` checks visible balance and
mortgage readiness with carried money even when rent is short. It verifies
month-to-month actual cash, historical/future cutoffs, outstanding versus paid
mortgages, overdue/closed items, non-rent spending and deposits, negative and
unknown balances, missing mortgage setup, shared-account/property-filter scope,
starting-balance edits, backups, split receipts, stale forms, first-screen phone
geometry, four viewport sizes and the portal iframe. The old bank calculation
is reused; no new record format or monthly balance reset is introduced.

`npm run test:catering:setup` starts its own fresh server and exercises main-item
creation, existing and new sub-items, additive shared supplies, per-X table rules,
booking inputs and edits, pack rounding, nested ratios, snapshot preservation,
server main-item validation, cyclic/stale setup refusal, exact booking/tab/scroll
refresh, Bris/Kiddush reopening, offline close/reopen, Home and four viewport
widths. The Cloudflare browser group additionally verifies per-account/company
resume, a separate owner administration route, same-record two-device metadata
sync, fresh-login reset and quiet routine sync while pending reviews remain visible.
All records and accounts are synthetic.

`npm run test:catering:scroll` starts its own fresh local server and runs the
navigation-scroll regression in real Chromium. With a large original-device-records
banner and with a normal synced header, it taps Inventory, Shopping list and the
other Supplies tabs, then switches the five work areas. It compares scroll offsets
and tab coordinates at 375/393/412/1280px, checks keyboard focus without scrolling,
unchanged background renders, the portal iframe, overflow and zero business writes.
The original regression reset a 408px phone scroll to 0 after a Shopping list tap.
Test profiles and records are local fixtures; no production account is used.


`CJ_BASE_URL=http://127.0.0.1:<fresh-port> npm run test:catering:buttons` exercises
secondary controls including hierarchy promotion/edit/unlink, customer and
neighborhood history, explicit rule updates, supplier edits and procurement,
copy/EML/mail-protocol handoff, cancellations, quote navigation, print requests
and PDF output, shopping breakdown, confirmed deletion, file pickers, original
and saved-copy recovery, and the installation-event handoff. All business records
are disposable browser fixtures. Physical printing, actual app installation and
message delivery are outside this test. A private browser profile cannot install
a PWA. A managed browser can block mail-app launching; the test resumes the planner
after that explicit environment limitation and verifies its preserved location.
Use `CJ_CATERING_SKIP_EXTERNAL_HANDOFFS=1` to omit already-audited external mail
and retailer launches. Copy and EML generation remain tested.

Set `CJ_CATERING_AUDIT_DIR` to a private output directory to record button clicks,
visible controls and submitted form identifiers from the Chromium suites. This is
opt-in test instrumentation, never part of the app. It excludes input values,
credentials and request payloads. Recordings can contain synthetic booking-card
labels, so do not use personal browser profiles for audits. HTTPS runs respect
the inherited HTTPS proxy; device-only suites keep cloud settings disconnected.
The current Cloudflare browser suite also checks retries without new revisions,
unconfirmed-stock discard, conflict-review cancellation, activity and feedback
pagination, feedback filters, every feature-guide Open/Start control and the
direct-site sign-in fallback link. Pagination records exist only in its isolated
local database. SMS pagination uses the separate isolated PostgreSQL fixture and
never sends a real text.

## Kitzur and Learning Calendars

`npm run test:kitzur` checks the separate ArtScroll yearly calendar. The data test
uses Poppler independently of the extractor for every printed assignment, checks
all daily hashes and preserves the source letters/digits in Hebrew and English.
The browser test covers mixed-siman boundaries, six viewport sizes, the two source
gaps, review dates, bookmarks/removal, cross-tab progress, refresh recovery, failed
hash/retry, calendar download, printing and navigation through the new landing
page. It verifies Kitzur changes leave Rambam's saved keys intact.

`npm run test:learning` fixes the local date and verifies Continue learning versus
Start over on both calendars. It checks the saved paragraph, today's actual first
assigned seif, exact bookmark and Done preservation, refresh, same-day bookmarks,
review/appendix dates, out-of-range Today and 375/393/412px layouts.

The learning suite also checks the compact toolbar with and without bookmarks.
Every saved month must have 42 cells and six rows, identical overall/grid heights,
gray filler rows and no clipped full labels across 320px to desktop widths. The
calendar's screen position stays stable when a bookmark is added.

## Rambam one chapter

`npm run test:rambam-one` independently parses the pinned published schedule for
the full 1,017-day cycle, including the two published introduction boundaries,
checks 2,034 daily file hashes and compares every Hebrew and English extract
with its original snapshot. A separate arithmetic Hebrew calendar independently
verifies all dates, including leap years. Browser checks cover the header switch,
actual assignments, independent saved records, refresh/start-over, translation,
cross-tab progress, incompatible backup rejection, ICS/share/print, six viewport
sizes, integrity retry, remembered selection and native portal Back/Forward. The
learning layout suite includes all 34 one-chapter months at six viewport sizes.
The full-cycle browser suite checks legacy saved progress, manual and automatic
bookmarks, introductory subsets and multi-part assignments, year-specific Hebrew
month labels, leap day, first/last dates, switching to the shorter track, all
1,017 completion records, undo and complete backups.

`npm run test:learning-size` checks text-size persistence after reader/calendar
refresh, new tabs and reopening from browser storage. It covers both Rambam
tracks, Kitzur and Chok, precedence over stale recovery sizes, legacy size migration,
unchanged learning records, size limits and malformed/blocked browser storage.

## Mad Libs for Kids

`npm run test:mad-libs` checks all eight original kids' stories, plain hints and
surprise words, blank validation, Back/Edit, literal markup-looking answers,
refresh/reopen, copy/fallback, real text/JSON downloads, confirmed restore/reset,
clean print output, four widths, stale tabs, corrupt/blocked storage and portal
Back/Forward. Run the home directory suite for the new Games card and pins too.

## Chok L’Yisrael

`npm run test:learning-auto` checks Auto / On / Off in both Rambam tracks, Kitzur
and Chok. The main Continue learning must open the latest automatic date even
without a manual bookmark, including legacy daily records without a latest-date
pointer. It checks independent dates, revisiting an older date, mode/reload
persistence, manual bookmark and Done preservation, Start over, phone menu
geometry, corrupt or blocked storage, and stale tabs that must not replace the
latest active date or newer same-day places. Storage events update controls
without moving the current reading.

The same command also runs `learning-auto-advance-test.mjs`. It verifies that an
explicit whole-day Done makes Auto continue to the next unfinished assignment in
all four readers, including historical Rambam dates. It checks existing completed
bookmarks, already-completed intervening dates, Kitzur's Adar I review gap,
Chok's Shabbos gap, partial next-day positions, normal Next-part continuation,
refresh, cross-tab Done/undo without reader movement, failed progress writes,
manual bookmark preservation and the final saved date without wrapping.

`npm run test:chok` independently checks all 377 dates against the reference
Hebrew calendar, the published Diaspora parshiyos, exact sheet selections, daily
hashes, Hebrew/Targum source words and licenses. Zohar excerpts must appear in the
pinned Wikisource revisions and retain their mapping identities and gap markers.
Browser checks cover the third chooser card, six viewport widths, real Hebrew
and English, compact controls, independent bookmarks and progress, cross-tab
Done/undo, font/paragraph refresh recovery, Thursday night, double parshiyos,
holiday review, .ics, printing, stable six-row calendars, integrity retry and
native portal navigation. Source gaps remain explicit, with original links.


## Per-part learning progress and section completion

`npm run test:learning-parts` independently compares every progress-map date,
part, original paragraph anchor and section boundary to pinned sources. It checks
all Rambam perakim, original Kitzur seif coverage, complete Chok weeks and separate
Rambam cycles. Truncated one-chapter boundary sections must not receive credit.

Browser checks cover all four readers: explicit part completion, no migration
on load, promotion and preservation of v1 marks, partial Auto continuation, day
completion and per-part undo, gold across a whole section, a mixed final day's
unrelated unfinished reading, removal of gold after undo, complete neighboring
month data/navigation, darker rendered in-month Shabbos backgrounds in every progress state, uniformly
gray neighboring months, six screen widths,
backup downloads and confirmed unions, cross-tab part unions under a Web Lock,
and corrupt/failed-write preservation. Existing reader and calendar suites retain
checks for compact controls, full labels, stable six-row heights, bookmarks,
refresh, data integrity, printing, calendar exports and portal navigation.
