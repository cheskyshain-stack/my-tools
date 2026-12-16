# Rambam Yomi

`/rambam/` is a public, light calendar in Jewish Life. It digitizes the user's
`Rambam_Yomi_Cycle_47_Calendar.pdf`, one landscape page, without replacing its
schedule with a live feed. Cycle 47 contains 339 consecutive daily readings,
January 8 to December 12, 2027, in the three-chapters-a-day track. The opening
introduction and mitzvah lists are included exactly as printed.

The supplied PDF is pinned as `cycle-47.pdf`, SHA-256
`9645d8a31edd197981a8625e737eb971271b892e86b1f19055eb00be59ce4667`.
Its footer credits Chabad.org / Hebcal for the daily schedule and labels its
section names as abbreviated. This page identifies that credit without claiming
an independently issued Chabad edition. Preserve the PDF's Hebrew spelling,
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

Tap a day to read its lesson, use the previous/next day or month controls, swipe
the calendar sideways, jump to a date, or use List for all of a month's lessons.
Shabbos has a blue background. A selected date link uses `?date=YYYY-MM-DD`.
Only view preference is saved, in `cjRambamViewV1`; there is no personal data or
completion tracking. Blocked storage does not prevent use. On local midnight or
resume Today is updated without moving the date being read or rewriting a
focused date input. Outside this cycle, start/end context is explicit and Today
opens the nearest boundary. Blank dates in January and December are disabled.

Calendar download exports all 339 readings as RFC 5545 all-day events. DTSTART
is the PDF's printed Gregorian date and DTEND is the exclusive following date.
Hebrew dates label that daytime; these are not sunset alarms. Dates stay dates
across time zones and DST. UIDs are stable per cycle/date, UTF-8 lines are folded
at 75 octets, escaping is applied, and no reminders are added. This is a manual
one-time import, not a subscribed calendar or external account integration.

Print month produces a clean table of that displayed month's full readings.
It deliberately omits grid cells, controls and navigation.

Serve the checkout on a fresh port and run `npm run test:rambam` from `tests/`.
Also run `node home-directory-test.mjs` after changing catalog integration.
