# Simcha King

The workspace at /catering/ remains buildless HTML/JS on GitHub Pages. Its portal
card stays in the personal tools group. The header logo is decorative at the
owner's explicit request: tapping it must keep the current screen open.

## Appearance

The app uses a fixed light theme inspired by the owner's visual references: a
warm cream canvas, burgundy accents, serif headings and rounded white cards.
The booking overview groups real counts in a burgundy summary with subtle gold
accents that match the crown branding. Native forms,
dialogs, tables and SMS conversations remain light, including in dark system mode.
Five fixed work areas serve desktop and mobile: Bookings, Supplies, Money, Help
and Company. All five stay visible, with no horizontal navigation scroll. Each
area has a small, wrapping set of related screens. Safe-area padding keeps final
content and toast messages above the phone bar. Native dialogs cover it. Ordinary
online sync appears as a compact status strip; offline work and pending uploads
retain the prominent review panel.

Tablets use a compact layout from 701 to 1366 pixels and on larger touch screens.
The header and booking overview take less vertical space, with three record cards
across from 1100 pixels. Item setup and bulk sub-item selection use two columns.
Editors expand to the available width, up to 1100 pixels, while buttons keep at
least 44 pixels of height. Portrait and landscape rotation preserve entered values.


Its `html[data-theme="light"]` tokens override the shared portal palette only
inside this app. Keep the shared stylesheet after the inline styles; do not change
other tools to restyle Simcha King. The manifest and browser theme colors match
the cream canvas. Bump the scoped service-worker cache when changing the palette.

Navigation keeps visible tabs and their scroll position stable when switching
screens. It updates active styles without replacing the controls, and pointer
taps do not focus the content or reset to the page top. Keyboard activation moves
focus into the content with preventScroll. Shorter destinations fill the remaining
visible content area so the browser does not clamp the scroll upward. This minimum
height is removed for printing.

Refresh and reopening restore the last screen, the open booking/quote/supplier
order, booking detail tab, Bris/Kiddush choice, item-setup group, search/filter and
scroll position. Location preferences are device-local and separate per approved
user/company. Owner Administration and Company feedback have a separate website
location. Account changes and deliberate sign-out reset the route; inaccessible
screens and deleted records fall back safely. UI preferences never enter the
synchronized business document. A separate **Home** button returns to the current
company's booking overview. The header logo remains decorative.

Routine synchronization runs quietly. Clean, checking and offline-ready states
have no sync banner or changing status text in the company bar. Pending offline
edits, original device records, conflicts and errors still expose review actions.
Company & sync retains the manual Sync now control and detailed sync status.
Failed sync retries keep the existing warning visible, including an expired login.
They do not hide the banner or replace it with a checking message on each retry.
The warning clears after a successful check.
Unchanged five-second checks update sync controls without rebuilding the current
screen. Administration keeps its loaded companies and users visible during refresh,
including slow or failed requests, and retains visible controls and keyboard focus
when data changes. Late responses cannot overwrite a newer request, another screen
or a different signed-in workspace. Refresh requests updates the access list explicitly.

For the website owner, the header distinguishes **Website administration** from a
**Company workspace**. Booking and quote forms name the target company. Bookings
belong only to that company; the global administrator area has no separate booking
records. The owner can open approved companies to inspect and edit, with suspended
companies remaining read only. No company membership or records are moved by this
UI change.

The company header includes a labeled **Log out** button on every signed-in screen.
It uses the existing sign-out flow, including the warning about offline work.
Booking and quote detail headers expose **Delete booking** and **Delete quote**.
Confirmation names the record and retains its customer. Accepted quotes remain
the original price record. Bookings linked to quotes, texts, payments, stock or
supplier orders offer cancellation instead, retaining those records. Eligibility
is checked again when confirming deletion in case another edit arrived meanwhile.

## Navigation and finding a feature

| Work area | Screens |
| --- | --- |
| Bookings | Bookings, Quotes, Customers, Text requests, Neighborhoods, Event notes |
| Supplies | Shopping list, Inventory, Supplier orders, Suppliers, Item setup, Supply rules, Price checks |
| Money | Payments & profit |
| Help | Find a feature, Feedback & requests |
| Company | Company & sync, Saved offline, Backups, plus owner-only Administration and Company feedback |

The normal workflow is customer/quote/booking, supply planning and purchases,
payments and profit, then event notes after the party. Existing records and
calculations are unchanged. Header branding remains decorative. Website
administration is a dedicated Company screen instead of a long section appended
to synchronization settings; the owner’s existing Administration shortcut opens it.

## Guest portions, lists and booking preparation

Item setup's main-item editor supports a quantity for a group of people, such as
1 tray for 20 people. This reuses the existing `guests` basis and quantity-per-person
rate, with no new business-document fields. Reopening shows an equivalent rule per
100 people. Fractional units remain valid; purchase packs round up as before. Switching a
main item from a table/event rule to guests requires an explicit new portion rule
and clears neighborhood rates expressed in the old basis for future bookings.
New bookings and quotes have a Number of people control plus an optional adult/child
split. Each main item has an include checkbox, a live calculated quantity, a manual
adjustment and Use automatic. Unchecked items save a zero override; automatic mode
removes the override. Linked sub-items use those same saved amounts. Editing saved
booking or quote quantities uses the same controls. Setup changes keep existing
bookings' saved rules and prices until explicitly refreshed.

Choose several sub-items selects multiple existing supplies with individual ratios
and creates multiple new supplies in one transaction. Other parent links survive
removal of one attachment. Saved booking snapshots stay intact. Stale workspace
or template confirmations are refused, and cycle/quantity validation is unchanged.

Item setup, Supply rules and Inventory expose direct Edit/Delete controls. Deleting
a menu parent detaches its children, restoring the prior independent rule when no
parent remains. Existing bookings/quotes and inventory history stay intact. Linked
inventory is archived instead of permanently deleted and can be restored. Archived
links remain selected in existing item editors. Edit selected inventory item opens
that dropdown entry and returns to the original unsaved form, including on Escape.
Stock name edits do not overwrite an unsaved menu price; actual stock price/pack/unit
changes update the returned form. Existing price-scope review remains in force.

Customers have a confirmed Delete customer action. Linked bookings or quotes prevent
deletion, and the final confirmation rechecks references before removing a customer.

Every booking shows Supplies, Packing, and Event & payment cards. Supply readiness
uses actual counts/receipts and issued stock, less other bookings' reservations;
incoming purchases and unconfirmed shared movements never claim stock is ready.
Unknown or unlinked stock needs attention. Check / receive supplies opens counts,
linked supplier receipts and existing dispatch/order controls. Mark all packed uses
the existing packing flags and never deducts stock. Event completion changes only
the booking status; unpaid balances remain visible and payments stay separate.

The search bar finds built-in features and instructions offline, with synonyms
for quotes, tablecloths, waiter fees, linked supplies, stock, shopping and sync.
Results show their work area and exact location. They can open a screen or start
a booking, quote, linked-rule editor or feedback form. Search indexes feature
instructions, not private company records; customer/booking searches stay in their
own screens. Owner-only help results are excluded for company users. Unsaved event
notes still require a leave confirmation, and focused search input is preserved.

## Website feedback and administrator inbox

Help → Feedback & requests sends problems, suggestions, questions and comments to
the website administrator. Bookings → Event notes remains the after-party feedback
library. These are separate records and workflows.

Company members, including viewers, can submit and read their company’s website
feedback and reply to the administrator. Company → Company feedback is owner-only
and includes all companies, filters, unread counts, replies and New / Under review /
Planned / Resolved statuses. A company follow-up reopens resolved feedback. Reading
a thread clears its owner unread flag. Status updates retain any typed reply.

Messages and replies are saved in the owner’s Cloudflare D1 database, outside the
booking document. They do not change bookings, inventory, finances or sync revisions.
No email, SMS or external helpdesk is used. Revoked users and other companies cannot
read threads or send queued messages. The server derives authors from the login and
checks the client’s expected author before accepting a queued message.

Before sending, the browser saves each message under a separate stable-ID key in
`cjCateringFeedbackV1:<user>:<company>:outbox:<id>`. Separate keys avoid replacing
another tab’s pending message. Offline messages stay there across page closures.
On reconnect a review asks before sending; a visible saved-feedback panel reopens
it. Business uploads and feedback sends have separate explicit approvals. Failed
or uncertain sends keep the same queued ID, so retries cannot duplicate accepted
messages or replies. Removing a device copy does not retract an earlier server send.

Lists and opened threads are cached under the same user/company prefix for offline
reading, with an offline freshness label. The owner’s all-company list has its own
scope. Late responses are discarded after a workspace/account change. Sign-out
warns about queued feedback in any cached company before clearing that user’s
business copies and feedback caches. Review saved feedback offers a separate device
copy download; ordinary business JSON backups do not contain the website inbox or
its pending outbox. Unreadable queued bytes are preserved for recovery.

## Main items and sub-items

Supplies → **Item setup** creates named main items, promotes existing supplies,
and attaches existing or new sub-items. Each attachment uses explicit parent and
child quantities, such as 12 plates for every 2 kugels. Cards show the hierarchy,
including nested sub-items and shared supplies. The Tables, stations & guests
group applies the same per-X setup to existing table/guest bases, including round
and rectangular tables. Existing tablecloth-shape behavior remains in bookings.

Main items are ordinary priced supplies with an optional boolean `mainItem`
marker. There is no second quantity engine or separate stock for a main-item
category. Linked requirements use the existing additive ratios, chains, explicit
whole-unit rounding, overrides and whole-pack rounding. A table/guest rule
replaces a supply's item-based links; item links replace its independent rate.
One supply can follow multiple main items. Cycles and malformed main-item markers
are rejected by both client and generated server validation.

New main items default to zero per event, with quantities entered on each booking
or quote. Leaving a main quantity blank uses its saved automatic rule. The booking
and quote forms accept main quantities before saving, including food-only work
with no tables or guests. Existing bookings keep their quantity/price snapshots.
Use current links deliberately imports current attachments and main-item choices
into an upcoming booking. No setup action records stock movements or payments.
New sub-items reuse or create matching inventory; ratios use stock units before
purchase packs. Stale setup forms refuse a changed workspace or template.

## Records and supplies

State version 2 adds inventory, suppliers, purchases, and fees. The original
cjCateringV1 key and version 1 JSON backups are upgraded without deleting records.
Unreadable data is preserved; malformed backups never replace valid records.

Existing booking quantities and prices remain snapshots. Adding a new template
item defaults to appending it to matching OPEN bookings without replacing other
supplies, overrides or packing checks; the checkbox can be turned off. Completed
and cancelled bookings remain unchanged. Each booking also has Add supply for
custom or missing template supplies, plus Add missing template supplies without
a full refresh.

Starter quantities come from Sheet3 of the supplied workbook. Sheet1 supplies
matching package sizes and prices. Sample customer contact details and unrelated
figures are absent. Unexplained zero prices remain unknown. The template notice
asks the owner to confirm the conflicting herring portion of three 2 lb containers
per table. Review starter food portions and prices before real use.

Dining tables add regular, kids and head counts; coffee stations are additional.
Rules also support individual table types, adults, children, guests and once per
event. Purchases round up to whole packs. Missing prices make totals incomplete.
Service fees apply once. Waiter fees use count, per-event or hourly rates, hours,
and assignment notes. Calculated charges are supplies + service + waiters;
an agreed charge, if entered, controls the balance.

## Payments, adjustments and profit

Open a booking and use Add payment directly in its header. Enter the amount and
choose Save payment. Only the amount is required: the date defaults to today,
the method can stay Not recorded, and an empty note becomes Customer payment.
The method is optional; date, reference and note are under More details. Full
balance fills the remaining amount without saving until the user presses Save.
The same simplified flow opens from the booking's Payments & profit tab. It keeps
the current booking tab open and immediately updates the balance. A stable form
entry ID prevents the same form from submitting a payment twice.

Each booking has Payments & profit with dated customer payments, method, reference
and note. Prior `paid` totals remain a separate opening credit, without inventing
dates or methods. Add subsequent payments in the ledger. Customer refunds reduce
net payments; extra customer charges and discounts change the bill. Other income
and extra expenses adjust profit without changing the customer's balance.

Profit uses customer charges plus other income, less supply costs, waiter costs
and extra expenses. Customer deposits and later payments settle that same bill
and never count as additional revenue. An actual total supply cost, if supplied,
replaces the physical-supply estimate. Service-category template lines are charges,
rather than assumed physical supply costs. Waiter costs are separate from the
waiter fee charged to the customer. Enter 0 for a confirmed free cost and leave
unknown costs blank. Missing required prices or waiter costs make profit incomplete.
Uncompleted bookings, estimated supply costs and calculated customer charges are
labeled as estimates. Supplier purchases and inventory movements are not deducted a second
time in the profit calculation.

The financial overview filters by party date, status, name and balance. It defaults
to open/completed events and can include cancelled events explicitly. It exports
booking totals and a separate transaction CSV, retaining methods and void history.
Individual booking finances can also be printed. Overpayments and losses are shown.

Financial entries have stable independent IDs so concurrent receipts merge across
devices. Ordinary edits cannot rewrite or remove a saved financial entry. Void an
incorrect entry with a reason and add a replacement; history stays visible. Refunds
cannot exceed recorded net payments and discounts cannot exceed the customer bill.
Bookings with payment or adjustment history are retained. Duplicating a booking
starts with no payments, adjustments or actual cost overrides. Full backups include
financial entries and costs; explicitly replacing a device backup can restore an
earlier local state, while shared imports retain accepted history.

These are recorded payments, not payment processing. All financial operations work
offline. The Cloudflare backend validates the same financial rules and permanent
history in every company commit. The older SQL migration 003 is a legacy reference.

## Price changes and booking history

Changing a catalog price or pack size in Inventory or Supply templates reveals a
scope selector before saving. Each edit defaults to New bookings only. The other
choices apply the new price and pack size to all upcoming booked events, or to
specific upcoming bookings selected from a checklist. Each choice previews the
matching supplies' estimated cost using that booking's own quantities.

The three groups are explicit: completed/past/cancelled bookings keep their saved
snapshots; already-booked events dated today or later can be opted in; bookings
created later use the new catalog values. Saved supply units must match before
applying an update. Linked inventory products can appear in both bris and kiddush
bookings; the scope covers all matching saved lines. An unlinked template affects
only its own item and event type.

Repricing preserves saved quantity rules, overrides, agreed charges, payments,
service and waiter fees, feedback, supplier orders and stock history. Packing
checks remain unless the changed pack size changes the number of purchase packs.
The scope choice applies to this edit only. Price updates work offline and use
existing revision-controlled records without a new database migration. Direct
booking adjustments and explicitly refreshing supplies remain separate actions.

## Quotes

Choose New quote on Bookings, or Bookings → Quotes, to give a customer a price before
confirming work. The editor reuses tables, tablecloth shapes, fees and saved supply
snapshots. Set the offered amount and an optional customer note or validity date.
Food quantities in the quote recalculate its linked supplies. Quotes stay out of
shopping, reservations, dispatch, customer payments and booking profit reports.

Print / Save PDF shows the customer details, offered total and customer note;
internal cost estimates are hidden. Accept & create booking carries the saved
price, quantities and fees into one confirmed booking. Converted quotes keep their
original snapshot. A preallocated booking identifier prevents two offline devices
from creating separate bookings from the same quote. Edit the booking afterward.
Quotes participate in backups, offline review, duplicate checks and company sync.

## Linked supplies

In Supply templates choose Link supplies. Pick a parent item, select several
children, and enter a ratio in each item's stock units. Optional whole-unit rounding
applies to the sum of all parents, before normal purchase-pack rounding. A child
can follow multiple parents and chains are supported. Circular, missing, repeated
and self references are rejected by both browser and server.

New bookings and quotes copy the rules. Existing bookings keep their snapshots;
Use current links on an upcoming open booking is an explicit update that retains
prices and clears linked-child quantity overrides. Food quantities updates parent
overrides and all descendants. A child with its own manual adjustment stays fixed
until Use automatic quantity. Changed quantities clear affected packing checks.
Inventory, combined shopping, costs and stock-issue validation use the same resolver.
Remove links before deleting a parent. No food ratios are assumed for the owner.

## Experimental NPGS price checks

Supplies → Price checks, also linked from Inventory, maps an inventory item to its
exact HTTPS gonpgs.com product URL and stock units per retailer package. Check
website reads only that public page, on request, through the company's authenticated
Cloudflare API. It never logs in to NPGS, calls the protected product API, adds to
a cart or places orders. Turn off disables server requests while retaining history.

As of December 2026, public NPGS product pages are JavaScript shells without a
readable price. The product API rejected unauthenticated access. Automatic checks
therefore report connection required, rather than inventing a price. An authorized
retailer feed or connection is still needed for reliable automatic checking.
Open NPGS product and Record checked price provide an explicit manual fallback.
Manual checks are labeled and can include regular and sale prices, expiry, store
and eligibility notes. No successful check timestamp is created on failure. A later
failed attempt does not erase the last observation. Twenty observations are kept
per mapping; changing the product or package starts a new history.

Compare retailer and catalog prices using the confirmed package quantities. Use
this price allows one upcoming booking line or one draft supplier order, or opens
the existing catalog-price review with its future/all/selected-bookings scope.
Completed and past booking snapshots, customer agreed charges, payments, receipts
and stock movements are preserved. Sale conditions and the current product price
must be reviewed before accepting. Cached history and manual price entry work
offline; a live website check requires sign-in, internet and approved offline sync.

The state remains version 2. Cloudflare write protocol 3 requires older clients to
refresh before saving so they cannot overwrite quotes or linked rules. No database
migration is needed. The legacy PostgreSQL reference backend does not implement
linked-supply demand and must not receive these feature documents.

## Combined shopping and tablecloth shapes

Shopping list combines any selected parties. Use the next three/seven days, the
current Sunday-to-Saturday week, a custom inclusive date range, or all open
bookings. Uncheck individual parties or select all shown. Completed bookings can
be included explicitly; cancelled bookings are excluded.

Full combined supply list adds units before rounding once into purchase packs,
using the current catalog pack size and price. Items with different saved units
remain separate. Only what still needs buying deducts physical stock and confirmed
incoming orders due in time, accounting for earlier open bookings. Reusable stock
uses peak overlapping event/return dates. Issued stock stays unavailable until
returned. Service and waiter fees are excluded. Print and CSV include the selected
parties. Shopping checkmarks never change packing or inventory movements.

Selections and bought checks survive reopening offline. They are local in
device-only mode. Once company sync is activated, each approved editing login's
shopping plan also synchronizes with that login on other devices through the same
revision-controlled company document. Changing a shopping quantity requires a new
checkmark. Use the Cloudflare schema when activating the current backend.

Each booking can choose round, rectangular, or mixed tablecloths. Mixed bookings
enter round dining tables; the remainder are rectangular. Regular, kids and head
tables are included. Round and rectangular cloths have separate inventory products,
prices and shopping totals. Set each product's actual pack size, price and opening
stock in Inventory. New shape prices start unknown rather than assuming that both
cost the same. Existing bookings keep their generic cloth snapshot until a shape
is selected. Cloth stock already issued locks the saved shape to preserve history.

## Inventory and supplier orders

Physical supplies link stable catalog IDs across templates and bookings. Set
opening counts, units, supplier, pack sizes, prices, reorder levels and locations.
Starter catalog entries still need opening counts. Stock units cannot change
after movements exist.

Stock on hand comes from a movement ledger. Counts record adjustments; packing
checks do not deduct stock. Issue stock supports partial dispatch and supplies
added later. Returns / damage records unused supplies, equipment returns and
losses. Damaged equipment already issued does not go back on hand. Issued stock
cannot exceed booking requirements; returns plus damage cannot exceed issues.

Open bookings reserve unissued requirements. Consumables reserve across open
bookings; reusable equipment reserves overlapping event/return dates only.
The inventory date picker selects reusable reservation dates. Stock already issued
is off hand and is not reserved twice.

Supplier purchases can be draft, ordered, partially received, received or
cancelled. Only ordered unreceived quantities count as incoming. Receipts use
UNITS and cannot exceed the purchase. Stock history and linked bookings must be
retained. The database enforces these rules inside each shared commit.

Assign supplier contacts to inventory, then create purchases directly or from a
booking. Booking drafts start with shortages after stock, other reservations and
incoming orders. Review all quantities. Edit and save email subjects/bodies,
copy them, open a mail client, or download an unsent EML. No order, message,
notification or payment is automatically sent. Opening email does not mark a
purchase ordered.

Supplier cards offer Repeat last order for the latest non-cancelled purchase.
Any order also offers Repeat order, including orders with receipts. The new draft
copies the supplier, delivery address, notes, items, quantities and saved pack
prices. It requires a new delivery date and has fresh order/line IDs and reference.
Previous booking links and receipts stay with the original order. The email draft
is regenerated from the new details. Opening or cancelling a repeat saves nothing.

New orders open a searchable inventory checklist. Select several products, enter
whole PACK quantities beside each, then add them together or save the order.
Search by item, SKU or supplier, filter to the current supplier, or select all
shown. Selections and entered quantities survive filtering. Existing order items
are marked and cannot be added again; their quantities, pack sizes and prices can
be edited in the order lines. New selections use current catalog prices. Historical
inactive products remain visible in repeated orders but cannot be newly selected.
Repeating and selecting supplies work offline and use the existing backup/sync
records without a new database migration.

## Text booking requests

Text bookings includes an offline conversation preview. It uses the same engine
as the signed SMS webhook and the public booking choices: Kiddush, Vacht Nacht,
Shalom Zachor, Bris and Other, with Classic, Royal and King packages or help choosing.
Customers answer short questions about date, guests, name, venue, dining tables,
round/rectangular/mixed cloths and preferences. They review before SEND submits a
request. BACK restores the last draft answer; MENU restarts; HELP explains; STOP
stops replies and START resumes. General questions and later texts are supported.
No calls are placed. The preview sends nothing and creates no actual booking.

Real SMS requires the managed company backend plus a dedicated Twilio texting
number and server-side credentials. No number has been provisioned and the empty
cloud settings still mean device-only operation. See backend/README.md for setup.
The online inbox is company-scoped. Open Text history to inspect the customer
conversation. Review & create booking transfers details into the existing booking
editor. Vacht Nacht, Shalom Zachor and Other require an explicit supply template;
the original service name remains on the booking. Estimated guests do not invent
an adult/child split. Review table counts, timing, supplies and agreed charge.
Save and sync the booking, then return to Text bookings and choose Approve & text.
Only that explicit action sends the reviewed booking confirmation. Declining a
request with a linked booking requires cancelling the booking first. Reply by text
sends a custom staff response; no arbitrary recipient number can be substituted.

The inbox retains request status, incoming messages and staff outbox records.
Provider acceptance is labeled separately from delivery. An explicit provider
rejection can be retried with its original operation; an uncertain timeout or
interrupted send requires provider-log review before any new send. The same
operation cannot send an accepted message twice. Linked bookings are retained;
mark them cancelled instead of deleting them. Incoming SMS and staff messages live
in the online database, outside the local planner JSON backup. Export shown requests
exports the requests currently loaded, with Load older requests for additional pages.
Receiving, refreshing, approving and sending real texts require internet access.
The ordinary planner and conversation preview remain available offline.

## Company accounts and offline use

The public app is connected to its dedicated Cloudflare API at
`https://simcha-api.cjaffa.com/api`. Approved users sign in before opening company
records. Existing device-only records remain on their original device until the
user reviews, backs up and imports them into an approved company. They are not
uploaded automatically. Clearing the public API URL deliberately restores
device-only mode for a separate local deployment.

The production backend runs in the owner's Cloudflare account. See
[cloudflare/README.md](cloudflare/README.md) for the Worker, D1 database, private
activation links and deployment. The platform owner approves every company and
user. Company admins and staff can edit; viewers can read. Server authorization
enforces isolation independently of the interface. Company admins cannot approve
users themselves. All routine company and user management stays in this app. The website owner can
open every company from the administration panel, including read-only inspection
of suspended companies, and review paginated activity and server issues. Company
admins and staff retain full business-record control inside their own company;
website-wide approvals and diagnostics belong to the website owner.
Company accounts may have alternate sign-in emails. In Company → Administration,
choose Sign-in emails beside the approved user. Every address shares the same
user ID, password, company memberships and device-cache identity. This is not a
second employee login. Company aliases never grant website-owner rights. Only the
website administrator can add or remove them; existing users and approved separate
addresses cannot be combined accidentally. One private activation link sets the
password for all names. Password resets apply to them together. Removing an email
removes that sign-in name; it does not change the shared password or end existing
sessions. The primary email remains the account name in the app and audit history.

The older backend/ directory documents the previous PostgreSQL option and is not
required for Cloudflare. Empty settings do not mean that online login is active.

Caches are separate per user and company. Existing local records migrate only
after review and a downloaded backup. A company that still has untouched starter
lists receives the device's original setup rather than keeping placeholder
quantities/prices. Initial imports also use the offline-review and duplicate-check
flow. The source digest is checked before removal; an original copy changed by
another tab is retained for another review, even after a confirmed upload. Original records are removed only after a
successful online save. Shared backup import adds missing records and retains
existing records and permanent stock history; a backup tagged for another company
is refused in the wrong workspace. Sign-out removes the user's cached company
copies, warning before discarding unsynchronized changes.

An expired online session returns to sign-in without deleting company caches or
the original device copy. The last login email is remembered, never its password.
An unverified session marker does not display a misleading Sign out button. A
new login that cannot retain its cookie gives a direct-site link. The website
owner has an Administration shortcut; company users do not. Explicit sign-out
checks all of that user's cached companies for pending work before clearing them.

Online edits save locally and sync approximately every five seconds while visible
and after saves. Offline edits are held for explicit review. Reconnecting opens
a review popup when no other editor is active. Review later keeps the batch on
the device, with Review offline changes available in the company bar and Company
& sync. The review survives closing the entire app and can be reopened later. Pending
edits can also be inspected offline; the latest duplicate check and upload
approval require a connection. It
shows added, changed and removed records, checks the latest online revision and
flags possible duplicates in contacts, bookings, inventory, supplier orders,
payments and stock movements. Copies with the same saved identity merge by ID.
Similar new customers/suppliers can reuse an existing record while retaining
booking/order references; other possible duplicates require a deliberate choice
to keep separate or correction before upload. Financial and stock histories are
never silently discarded. A changed online revision requires a fresh review,
and conflicting fields require explicit choices before upload approval. Recent
reviewed edits remain in the device's upload history; the shared activity log
records each reviewed batch summary. Older client versions must refresh before
sending new writes, so an old tab cannot bypass the review requirement. A server revision check and idempotent operation
receipt prevent lost or duplicated commits. Three-way merge keeps independent
changes; conflicts in the same field require a choice. The Cloudflare server validates stock and finance before storing the revision,
document chunks, operation receipt and audit together in one atomic D1 batch,
preventing competing dispatches or receipts from overdrawing inventory or
overreceiving purchases. Unconfirmed movements can be
reviewed; accepted history is permanent. Offline booking/notes edits queue until approved, while shared stock
confirmations require a connection and successful synchronization first.

Offline & sync is a prominent panel above every company section, with a count of
pending record changes and a Review & upload action. While disconnected it says
Saved on this device and offers See saved changes. A clean workspace offers
Check & sync, which checks the current device without creating another business
revision. Earlier local-only records are detected before sign-in and offered for
review when an approved company opens or reconnects. The original copy is never
uploaded automatically. A previous import marker cannot hide a newly saved original
copy. Copies arriving from another browser tab also update the panel. Unreadable
original bytes can be downloaded separately for recovery without replacing company
records. Detection inspects the original unassigned planner copy and the signed-in
user's current company only; it does not expose another user's company cache.

**Manage offline items** in Offline & sync selects individual pending or earlier
device records. **Save for later** removes the selected local changes from the
next upload and keeps them under **Company → Saved offline**, without repeated
upload reminders. For an edit to an existing shared record, the working device
returns to the last shared value; the online record is not deleted. Related
unconfirmed payments, stock movements, quote conversions and dependent records
are grouped in the preview to keep the remaining document valid. Individual
supply rules are selectable, including their linked-rule dependencies.

**Discard offline changes** also leaves a recovery copy in **Discarded offline
copies**, where it can be restored or explicitly deleted permanently. **Bring
back to review** restores a saved copy to the pending upload review rather than
uploading immediately. Missing required contacts/supplies can be restored from
context; existing records keep their values and conflicting edits require a
choice. Restoring the same saved identity again does not create a duplicate.
Accepted online payment and stock history cannot be removed by setting aside a
draft. Original-device import remainders are updated too, so skipped records do
not reappear on the next import.

Saved and discarded copies are local to the signed-in user/company in this
browser. They are separate from the synchronized business document and its JSON
backup. **Download saved copies** exports a company-tagged file; **Import saved
copies** adds it to the same company's local library without uploading it. They
must be downloaded before signing out or clearing browser data. The sign-out
warning includes these copies in every cached company. Saving an archive copy
precedes source removal; failed source writes leave a recovery copy labeled as an
interrupted move and retain the working data. Stale selection/restore/delete
confirmations refuse to replace newer device data.

The service worker controls /catering/ only. It precaches the app and PUBLIC cloud
configuration, plus shared appearance assets. It never caches private API data.
Fonts are optional offline. Bump its cache version when app resources change.
Never claim the portal root or attach a Worker in front of tools.cjaffa.com.

## Verification

From tests/, install npm dependencies and serve the repo root on a fresh port:

    CJ_BASE_URL=http://127.0.0.1:8879 node catering-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-operations-test.mjs
    node catering-database-test.mjs
    node catering-cloud-test.mjs
    node catering-invite-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-sms-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-shopping-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-supplier-orders-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-pricing-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-finance-test.mjs
    CJ_BASE_URL=http://127.0.0.1:8879 node catering-quick-payment-test.mjs

Browser checks cover 375/393/412/1280px, all editing surfaces, the portal iframe,
offline caching, supplies, fees, supplier drafts, receipts and returns. PostgreSQL
checks run the actual deployment SQL in PGlite. The two-device suite uses the same
database and authorization; only managed password/verification endpoints are
simulated. It covers isolation, approvals, offline queues, independent merges,
explicit conflicts and sign-out. The Cloudflare account/security tests use actual
Workerd and D1 with real password hashing and sessions; the Cloudflare browser
suite uses those same endpoints. Verify deployed HTTPS cookies and two-device
sync before claiming production login is active. No automatic email is sent.
Invitation tests check authentication, administrator and recipient approval,
redirects, unsent activation links and separation of the server key.
Shopping tests cover combined pack rounding, date boundaries, specific selections,
incoming order timing, reusable overlap, print/CSV/offline reopening, tablecloth
splits, shape inventory, legacy snapshots and the deployment migration. The cloud
suite also checks shopping selections and bought checks across two devices.
Supplier-order tests cover repeated drafts, fresh identities, unchanged receipts,
saved and unknown prices, inactive products, bulk quantities, filters, invalid
hidden inputs, mobile and iframe layouts, and offline repeat orders.
Pricing tests check all three groups, selected upcoming bookings, new bookings,
linked/unlinked templates, incompatible saved units, pack rounding, preserved
financial and stock records, deployment SQL, offline reopening and phone layouts.
The cloud suite also checks selected price changes across devices and companies.
Finance tests cover opening credits, methods, partial payments, refunds, overpayments,
charges/credits, extra expenses and income, actual costs, incomplete profit, losses,
voids, permanent history, duplicate bookings, print/CSV, offline reopening and phone
layouts. SQL tests run migration 003 and reject rewritten records or excess refunds.
The cloud suite merges independent offline receipts and checks company isolation.
Quick-payment checks cover the direct booking action, amount-only saves, defaults,
optional details, full-balance filling, duplicate submission, invalid amounts,
unchanged profit, offline reopening and phone/iframe layouts.
