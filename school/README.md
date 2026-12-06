# School Calendar

A single HTML page for the two supplied 2026 to 2027 school calendars. The workbook
data in `DATA`, Hebrew dates, parshiyos and school notes are independent of the UI.
Preserve them exactly when changing the presentation. `CLAUDE.md` documents the
differences between the schools and how the source data was checked.

The page uses a light theme with scoped tokens, leaving the rest of CJ Portal alone.
Shabbos has a consistent blue background, including school event days. Sunday and
weekdays use the regular surface. School categories retain their colored dots,
labels and Miriam's ring markers.

In month view, swipe left for next month and right for previous month. The view
uses `touch-action: pan-y pinch-zoom` so real Android horizontal gestures reach the
pointer handlers. Vertical scrolling and pinch zoom stay native. Horizontal pointer
capture begins only after 12px of intentional movement. A completed swipe needs
48px, a 1.5 horizontal/vertical ratio and at most 900ms. It suppresses a following
click briefly so the swipe does not open a day sheet. Year view and day sheets do
not change months through swipes. Buttons, keyboard and grid wheel navigation remain.

## Class lists

Open **Class lists** for compact rows with a name, phone number and **Call** button.
Search by name, address or phone and filter by class or review status. Tap a name
for the address, notes and **Edit contact**. Tapping Call opens the phone dialer;
it does not expand the row. Names stay full length and can wrap on small screens.

**Manage** holds importing, adding contacts or classes, and **Download backup**.
The backup includes every class regardless of filters. Editing lets you correct
contact details, move the contact to another class or delete with confirmation.
Addresses and notes remain in the printable version even when rows are collapsed.
The stored data format and private-import link are unchanged.

Contacts are saved only in `localStorage.cjSchoolClassListsV1`. There is no server
upload or automatic device sync. Clearing browser data removes the saved lists;
keep a downloaded backup. Calling and Maps happen only through deliberate taps.
The public repository and website must contain no actual class roster. Prepare
private imports outside the checkout. Unreadable photo details should be left
blank and marked `needsReview`, with an explanatory note.

A private direct-import link can also load prepared lists without a file picker:
`/school/#class-list-import=<payload>`. The payload is UTF-8 JSON in the format
below, gzip compressed and encoded as unpadded base64url. Actual contact payloads
must stay outside the public repository. A link containing a roster is private
data, not a public share link. URL fragments are not sent in HTTP requests; the
page immediately replaces the payload with `#class-lists`, validates it, saves it
in this browser and opens the contacts panel. Refreshing then keeps that panel
open. There is no server upload. Limits are 32,000 encoded characters and 1 MB
of decompressed data. Invalid links preserve existing lists. Identical saved
lists need no confirmation; replacing changed lists still requires confirmation.

Import shape, using fictional data:

```json
{
  "app": "cjSchoolClassLists",
  "version": 1,
  "classes": [{
    "id": "example-class",
    "name": "Example class",
    "school": "Example school",
    "teacher": "Example teacher",
    "grade": "2a",
    "location": "Lakewood, NJ",
    "contacts": [{
      "id": "example-contact",
      "firstName": "Example",
      "lastName": "Student",
      "address": "",
      "phone": "",
      "notes": "Verify phone from original list.",
      "needsReview": true
    }]
  }]
}
```

IDs remain stable across exports. Import replaces changed lists with matching class IDs
only after confirmation and keeps other saved lists. Files are validated before
changing stored data. Limits: 1 MB per file, 50 classes, 500 contacts per class,
field lengths as in the form, blank or valid US phone numbers. No phone is fabricated
for a row marked for review. All displayed text uses DOM text nodes.

## Verification

Serve the repository on a fresh unused port. From `tests/`, run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:school`.
Tests use fictional contacts. Optionally set `CJ_SCHOOL_CONTACTS` to a private
two-class photo import outside the repository to check its 54 rows and six
unreadable phone numbers. No private contacts are printed or saved as screenshots.

The suite checks real Chromium touch gestures, vertical scrolling, boundaries,
year view, keyboard navigation, school data preservation, Shabbos colors, text
contrast, four viewport widths, class imports, searching, edits, confirmed deletion,
backups, storage after reload and the portal iframe.

The call/link suite checks real touch on 44px Call buttons while intercepting the
`tel:` URL, so it places no calls. It also checks direct imports, address-bar
cleanup, absence of payloads in HTTP requests, repeated imports, edited-phone
protection and invalid/oversized links. With the optional private file it verifies
all 54 contacts, 48 readable call targets and six entries needing review without
logging contact details.

Presentation checks keep setup controls behind Manage, verify expandable contact
rows and retained storage bytes, native dialog closing, visible first-screen Call
actions, and multiple actual contacts fitting on a phone before scrolling.
