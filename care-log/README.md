# Care Log

A light, phone-friendly tracker for each child's medicine times and how they feel.
It starts with **Child 1**, supports adding more children, and saves separate plans
and history for each. The generic tool card is in the portal's personal hidden
group, alongside QwikPen. It also opens directly at `/care-log/`.

## Using it

1. Tap **Name child** or **Edit name** beside the child selector. The name field
   focuses and selects its existing text so it is easy to replace. **+ Child** adds
   another child with separate records.
2. New children use the user's requested **six-hour tracking interval for each
   medicine**, with four logged doses per rolling 24 hours. Adjust **Timing plan**
   to match that child's label or clinician. A time calculation is not assurance
   that medicine is appropriate or needed.
3. **Record medicine** saves what was actually given, when, an optional amount
   with units/concentration, and notes. **How they feel** records comfort, sleep,
   symptoms and optional temperature.
4. **Overview** shows given times, next times, interval progress and a medicine
   timeline. **History** is a separate page with all the selected child's records,
   including feelings. It has type filters and Show more for older entries.

An existing unconfirmed six-hour default is activated on loading or restoring
an old backup, without changing any recorded event. Already-confirmed custom
plans are preserved. A visible **Use 6 hours** shortcut changes only the selected
child's intervals when explicitly pressed; lower saved dose counts remain intact.

The staggered alternating view is opt-in for a clinician-advised plan. It requires
both medicine intervals to be equal and targets a half-interval between different
medicines. Two six-hour intervals therefore target three hours between slots.
Each medicine's own minimum interval and dose count still apply. There is no
automatic administration, dose calculation, prescription, notification or
background reminder. Medicines should be used only as directed and when needed.

## Medicine courses

Use **Medicine courses > + Add course** for a separate prescribed medicine. Enter
its name, the amount/instructions from the label, the number of days and doses
per day. Five days twice daily means 10 planned doses; ten days once daily also
means 10. This is a target count, not an automatically computed course end date.
No administration is saved by creating or editing a course.

Choose refrigeration based on the actual label: **Not checked yet**, **Label says
keep refrigerated**, or **Label says no refrigeration required**. The card keeps
that choice visible. Use notes for temperature ranges, discard dates, meal/clock
times and other instructions. The app does not infer storage for a medicine name.

**Record first dose** and **Record dose** use the actual given date/time and an
editable amount. Courses also appear in the common Record medicine selector.
The card shows first and latest recorded times, given/target counts, remaining
doses, today's recorded count and a progress bar. Every actual dose appears in
History, including a first-dose label on the earliest saved administration.
Backdated records, edits and confirmed deletion recompute that summary. Course
doses appear as solid points in the scrollable medicine timeline.

An optional **Hours apart from the label** field accepts an explicit elapsed
interval. Twice daily alone does not imply every 12 hours. Without an interval,
the card says to follow the prescription and produces no next-dose time. With
one, the latest actual dose plus that interval gives a clearly labeled plan time
and outlined timeline point. No amount or clinical suitability is calculated.
The explicit fixed interval must agree with the entered doses per day. A
recorded rolling-24h count at the entered frequency can move that time later,
never earlier; an explanation appears on the card. The displayed time rounds
up to the next minute. The app does not resolve
missed-dose instructions, medication interactions or medicine-specific dose limits;
a passed plan time is not permission to double or make up a dose. The daily
count is a calendar-day tally, not a rolling-24h safety calculation. Projected
points disappear when browsing past dates. Future recorded times ask for
correction and suppress projection.

Recorded count reaching the target says **All planned doses recorded**, without
instructing the caregiver to stop. Excess truthful administrations stay in
History. Early or excess actual doses can be recorded with a warning. An editor
can mark the course finished/stopped; it moves to a disclosure, retains history,
and has no future projection. An unused course can be deleted only after
confirmation. A course with recorded doses must be kept, or its individual
records deleted with confirmation, to avoid silently losing history.

Use the existing Tylenol/acetaminophen and Motrin/ibuprofen trackers for those
active ingredients. The course editor redirects common English names to those
trackers so their independent dose counts stay together. This name check is
not a general medicine/ingredient database. Never infer that two differently
named products have different ingredients.

Course limits are 100 per child, 1 to 365 days, 1 to 12 daily doses, optional
0.5 to 168 elapsed hours in half-hour increments, medicine names of 80 characters,
and the existing amount/note/history/backup limits. These are software capacity
limits, not medical recommendations.

## Timing and its limits

The inline `care-engine` script is also the exact engine extracted by tests.
The original interval/count/DST engine remains byte-for-byte unchanged. A separate
inline `care-courses-engine` extends validation and course summaries.
Tylenol means acetaminophen; Motrin means ibuprofen. Another brand with the same
active ingredient must not be treated as an additional independent medicine.

For a medicine with a saved dose, the initial next time is its latest actual
recorded time plus its own saved interval. If staggering is enabled, an opposite
medicine's later recorded dose can move that time later, never earlier. A rolling
24-hour window can move it later again: the next saved dose must keep the count
at or below the user's saved cap. A dose exactly 24 hours old leaves that window.
All calculations use UTC timestamps and elapsed milliseconds, not calendar days.
A displayed next clock time is rounded up to a minute, so seconds are not silently
rounded to an earlier displayed time.

An unlogged medicine has no verified next-dose time. In staggered view it may show
an explicitly **unverified plan slot** based on the other medicine, with a warning
that previous doses are not recorded. An imported future medicine time suppresses
the normal time and asks for correction. "Plan time passed" is not an instruction
to give medicine. Counts cover saved entries only and do not check milligrams,
concentration, age, weight, contraindications or unlogged administration.

The UI cannot record a future plan as an already-given dose. It rejects exact
same-medicine/time duplicates. A truthful historical early or over-count dose can
still be logged with a warning, since omitting it would make subsequent timing
less accurate. Backdated records are sorted by actual time. Editing only a note
preserves the full original timestamp, including seconds and milliseconds.

`datetime-local` uses the device's timezone. Nonexistent spring-forward times are
rejected. A repeated fall-back time requires selecting which occurrence, unless
Now or an existing entry already identifies it. The countdown updates every
15 seconds while open; it never rewrites form inputs. History uses dated clock
stamps so a midnight change does not silently relabel an old event as today.


## Visual overview and history

Each medicine card states the actual given time and, when applicable, **6 hours
later** with the next clock time. Its progress bar uses actual elapsed time up to
the next calculated time. A count-limit or staggered delay is labeled as a later
plan time instead of falsely claiming it is exactly six hours after the dose.

The live timeline covers 12 elapsed hours before and after Now. Its two lanes keep
Tylenol and Motrin separate. Solid circles are actual recorded doses; outlined
diamonds are derived plan times, never additional saved administrations. An
unknown-history slot has an explicit unverified label and dashed amber outline.
In live view Now stays in the center and each marker position follows UTC elapsed time, even
across a clock change. Labels include the device's timezone. Planned marker times
round up to the same minute displayed on the cards. Future recorded doses are
not plotted as already given and still request correction. Times outside the
view and plots over 200 doses per medicine are explained; History retains every
record. The graph's labelled markers are a visual display, and **See medicine
history** opens the full, filterable list for reading or editing exact records.


Swipe or drag the timeline horizontally to browse earlier recorded doses. Earlier
and Later move 12 elapsed hours at a time; Now returns to the current live view.
Horizontal trackpad scrolling and Shift + wheel also work. Ordinary vertical touch
and wheel scrolling still move the page. A focused timeline supports Left/Right
in six-hour steps, Home to the earliest saved medicine, and End to Now. Browsing
stops at the child's first actual saved medicine and at the live view.

A browsed range is pinned, so the 15-second refresh does not snap it back.
Returning within a minute of the live position resumes Now. It shows
actual administrations only, with an explicit earlier-date range; current planned
markers return in live view. The next-dose cards always use the real current time,
not the date being viewed. Now is never falsely drawn at a historical center; its
line is shown at the actual position only when current time is inside the view.
Earlier years are explicit in labels. Changing children returns to their live
view. Timeline browsing is UI-only and never changes saved doses or timing plans.

Overview and History are accessible keyboard tabs with `#overview` and `#history`
links. Refresh preserves the current view without changing saved records. History
can filter all entries, medicines, one medicine, or feelings. Its count includes
older entries and Show more reveals them on the same page. The view/filter state
is not added to patient backups. Adding a child opens their Overview. Changing
children clears the old history filter to avoid hiding the new child's records.

US reference links, checked December 6, 2026:

- [AAP acetaminophen guidance](https://www.healthychildren.org/English/safety-prevention/at-home/medication-safety/Pages/Acetaminophen-for-Fever-and-Pain.aspx)
- [AAP ibuprofen guidance](https://www.healthychildren.org/English/safety-prevention/at-home/medication-safety/Pages/Ibuprofen-for-Fever-and-Pain.aspx)
- [MOTRIN product guidance](https://www.motrin.com/children-infants/dosing-charts)

The supported timing ranges do not permit less than four hours for acetaminophen
or six for ibuprofen. Count settings permit at most five and four respectively;
the child's product or clinician may require lower limits. These bounds are not
recommendations for any particular child. The application does not establish
clinical suitability or calculate a dose amount. Age and infant-fever cautions
are included in the app's medicine notes.

## Records and backups

`localStorage.cjCareLogV1` contains a version-1 or version-2 object with `active` child ID and a
`children` array. Each child has `id`, a distinct `name`, `plan` and `entries`.
Plans have `confirmed`, `alternating`, and separate `tylenol`/`motrin` objects with
`hours` and `max24`. Entries have stable IDs, a `type`, UTC ISO `at` and a note.
Medicine entries add `medicine` and free-text `amount`. Feeling entries add
`feeling`, optional numeric `temperature` (null when absent), and `unit` F or C.
Version 2 adds each child's `courses` array. Each course has `id`, `name`, `days`,
`perDay`, optional explicit `hours` (null when absent), `storage` (unknown,
refrigerate or room), `amount`, `note` and `closed`. A course administration has
`type: "course"`, `courseId`, `id`, exact UTC `at`, actual `amount` and `note`.
IDs refer only to that child's courses. Amounts recorded on doses are preserved
when the course instructions later change. Unknown references are rejected.
Older v1 backups still load unchanged. Adding course data promotes the log to
v2; the previous app rejects v2 before writing, rather than silently stripping
courses from another open tab. All children and courses travel in one backup.
Names and records must never be embedded in public HTML or repository fixtures.

**Manage > Download backup** exports all children, plans and records as compact
JSON with `app: "cjCareLog"`. Restore validates every record, then requires explicit
confirmation before replacing anything. Invalid imports leave data untouched.
Limits are 30 children, 10,000 entries per child, 30,000 total, 1.8 MB canonical
records and 2 MB import files. Child names are limited to 60 characters, notes to
1,000 and amount descriptions to 100. Unknown medicines, duplicate IDs, invalid
calendar dates and plans are rejected.

Storage failure leaves unsaved records in memory with a persistent backup warning
and an unload prompt. Pull to refresh is disabled for this tool to avoid losing
an unsaved care entry. Unreadable stored data stays intact and hides medical times;
Manage can download the raw recovery data, restore a valid backup or confirm a
fresh start that preserves a recovery key. Other tabs update without switching
the person being viewed. An open form retains its original child's ID, and saving
fails if that child or edited entry was removed elsewhere. There is no server,
patient-data upload or automatic sharing between caregiver devices.

## Verification

Serve the repository on a fresh unused port and run from `tests/`:
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:care-log`.
The engine, Chromium and visual timeline suites use fictional children and check timing, rolling
limits, DST, records, input preservation, validation, recovery, the portal iframe,
four viewport widths, a light theme and zero browser errors.

The overview/timeline suite verifies default and legacy six-hour behavior, exact
preservation of medicine records, unchanged calculation-engine bytes, direct name
entry, actual versus projected markers, marker geometry, independent progress,
separate History, filtering/pagination, custom-plan preservation, count limits,
future/unknown times, fractional-minute consistency, four widths and the iframe.

The courses suites verify explicit 5-day/twice-daily and 10-day/once-daily totals,
first/later/backdated actual doses, absence of invented intervals, storage choices,
optional elapsed timing/DST, completion/stopped views, truthful excess doses,
independent children and OTC counts, schema validation and older-tab protection,
whole backup round trips, duplicate/future/orphan records, edits/deletion,
focused-input preservation, four widths and the portal iframe.

The browsing suite exercises real Chromium horizontal and vertical touch,
mouse drag, horizontal wheel, keyboard navigation and bounds, pinned refresh,
returning to Now, current timer preservation, year/DST labels, child isolation,
unchanged records, four viewports and the portal iframe.
