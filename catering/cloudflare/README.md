# Simcha King on the owner's Cloudflare account

The portal remains on GitHub Pages. A separate Cloudflare Worker, D1 database and
SQLite Durable Object provide accounts and company sync. No Supabase account,
external identity provider or hosted email service is involved. Cloudflare hosts
the backend in the owner's account, rather than on a computer in their building.
The existing optional Google Fonts are appearance assets, not account services.

The production API is deployed at `https://simcha-api.cjaffa.com/api` in the
owner's Cloudflare account and is connected in the public frontend settings.
Live browser checks verified secure cookie login, company isolation, roles,
two-device booking/payment sync, offline reopening and queued changes, revocation,
logout and phone layouts. Temporary verification accounts and records were removed.
The initial Simcha King company is approved for the reserved website owner. The
owner chooses their own password using a privately delivered activation link.
The bootstrap secret has been removed; do not recreate the owner or rerun initial
provisioning against this existing production database.

An empty public URL is still supported for a deliberately device-only deployment.
Code in this directory alone does not provision another Cloudflare deployment.

## Isolation and deployment

**Never attach this Worker to tools.cjaffa.com or a route that covers it.**
The dedicated API hostname is `simcha-api.cjaffa.com`. The deployment helper refuses
existing Worker, database and DNS collisions. It never changes the portal's CNAME,
proxy status or GitHub Pages settings, or the unrelated Money Flow Worker.
The API needs its own HTTPS hostname under `cjaffa.com`: `workers.dev` is a
different site and is unsuitable for reliable cross-device cookie login here.

Use Node 22 or later. Install dependencies with `npm ci`. The preferred Codex
Desktop path is Cloudflare browser sign-in using Wrangler OAuth. Read
[CODEX-DESKTOP.md](CODEX-DESKTOP.md) for the complete handoff. A manually created
API token is not required: the helper captures Wrangler's authorized credential
privately in memory without printing it. The user handles Cloudflare sign-in
and verification in their own browser. Use the account that owns `cjaffa.com`.

Alternatively, an API token may be supplied in **private environment secret
settings**, never a chat message, repository file, public frontend setting or
command-line argument. Scope it to the website's account and zone with Workers
Scripts Edit, D1 Edit, Zone Read and Workers Routes Edit.

For a fresh installation only, after Cloudflare sign-in, set `SIMCHA_OWNER_EMAIL`
privately, then run the commands below. Existing production updates use the saved
deployment configuration described later, rather than initial provisioning.

```sh
cd catering/cloudflare
npm ci
npm test
npm run test:browser
node deploy.mjs --api-host simcha-api.cjaffa.com
```

The helper checks existing Workers/databases, creates a new dedicated D1 database, applies
the schema, deploys the API with its private owner email/setup secret, verifies
HTTPS health and saves a one-time owner activation link privately in
`.wrangler/deployment/owner-activation.txt`. All files in that directory are
ignored by Git. Keep that directory private and retain its deployment manifest
for updates. The helper prints neither the token nor the activation link. Custom-domain
attachment explicitly forbids overriding existing DNS or another Worker origin.
If that final hostname step conflicts, existing DNS stays untouched; new backend
resources can remain provisioned for review and a safe retry.
It makes no paid-plan changes or purchases. If Cloudflare reports a quota or plan
constraint, inspect that response before changing an account plan.

After deploying, test the updated frontend and API with private browser request
overrides while keeping the browser origin `https://tools.cjaffa.com`. A localhost
origin is deliberately rejected by the production API. Verify actual HTTPS
cookies, company isolation and two-device sync with temporary approved test
accounts. Keep the owner activation link unused for the owner. Then set the public configuration to
`provider:'cloudflare', url:'https://simcha-api.cjaffa.com/api'`, bump the scoped
service-worker cache, publish the frontend through GitHub Pages and verify it live.
The owner link expires after 48 hours and can be exchanged only once. Password
setup lasts 15 minutes; choose the password before closing that setup window.
After successful activation, remove the `OWNER_SETUP_KEY` Worker secret and delete
the local bootstrap key and activation-link files. Keep `OWNER_EMAIL` reserved.
Do not re-run initial bootstrap to recover an existing owner account.

For an update, retain the private manifest and deploy the existing dedicated
Worker using `.wrangler/deployment/wrangler.json`. Run migrations and tests first.
Do not run the first-deployment helper after removing bootstrap secrets; ordinary
updates use `wrangler deploy --config .wrangler/deployment/wrangler.json`.

## Managing accounts on the website

The owner approves companies and users in Company & sync. Company administrators
and staff edit their company's records; viewers read them. Only the website owner approves accounts, changes access, suspends companies
and creates login/reset links. Their dashboard opens every company, including
read-only inspection of suspended companies, and pages through company activity
and server issues. It never exposes credentials, raw request bodies or SQL.
Migration 0002 adds the diagnostics table, with the most recent 2,000 issue IDs
retained; ordinary business/audit history remains separate. Company users cannot
read the global overview. Offline failures are visible to the administrator only
when the device reaches the service. Request a login submits an approval request without creating a usable
password or signed-in session. The owner shares the one-time activation link
directly with the approved person, who chooses their own password.

Forgot password submits a request for the owner's dashboard. It does not send
email. Reset login produces a new private link. Setting the replacement password
revokes every previous session. The owner can request their own reset while
signed in and create the link from their dashboard. Recovery after losing every
owner session requires trusted Cloudflare account access: use a private D1
operation to create an expiring setup token for the existing owner, rather than
making another person an owner or deleting company data.

## Storage and sync

Passwords use salted PBKDF2-SHA256 with 600,000 iterations. Native WebCrypto is used
when supported; the tested standard implementation preserves the same work factor
on Workerd versions with native iteration caps. Hashing and validation run in the
Durable Object, whose request CPU budget accommodates these operations.
Sessions are opaque random tokens in HttpOnly, Secure, host-only cookies with
SameSite=Strict. Only SHA256 token digests are stored in D1. The frontend stores
a public session marker, not a bearer credential. Mutation requests require an
exact allowed origin and a matching CSRF token. CORS allows only the portal origin.
Public login, signup, reset and activation endpoints have durable rate limits.
Worker application logs are disabled; do not enable request-body logging.

Every API request authenticates the session and checks current company membership.
Account and document operations are serialized by a dedicated Durable Object.
D1 atomic batches store the revision, complete document chunks, operation receipt
and audit entry together. Repeated operations are idempotent; stale revisions
return the current data for the frontend's existing three-way merge and explicit
conflict review. Accepted stock and financial histories remain permanent.

The optional `mainItem` boolean on supply snapshots identifies configurable main
items in the shared item-setup UI. It uses the existing links and quantity engine,
requires no database migration, and is validated in the generated validator.
Location preferences stay outside business documents in per-account/company local
storage. The global owner route is separate, and ordinary sync status is quiet;
offline review and security checks remain enforced.

Server validation is generated from the actual planner functions, not a second
hand-written inventory/finance implementation. Run `npm run generate` after
changing those functions. `npm test` detects stale generated code. D1's 2 MB row
limit is handled with Unicode-safe chunks. A single sync request has an explicit
8 MB limit. This is a small-company deployment, not a promise of unlimited storage
or request volume; monitor actual Cloudflare quotas before onboarding at scale.

Offline access uses the existing scoped service worker and separate user/company
device caches. Offline edits are marked before the local business save, then held
until explicit approval in a reconnect popup or Company & sync. Pending edits can also be inspected offline. Initial device imports preserve
customized setup in pristine companies and use the same review before upload; a
source digest prevents deleting a copy changed in another tab. The marker and
reviewed upload history are separate per-user/company device keys. Background
polling, focus, reconnect, forced sync and other tabs honor the same hold. Review
compares the latest server revision and rejects stale approval. Similar records
are flagged, with contact reuse that updates references and explicit retention
choices for bookings/payments/stock. Accepted identities and operation receipts
prevent duplicate records on interrupted retries. Commit client version 3 is
required for new writes; an older tab is asked to refresh without deleting its
queued data. Reviewed batch counts are recorded in the shared audit entry. Reopening the installed app offline restores its approved cached
workspace. Offline edits wait locally until the user approves their review; first login, a new
device, approvals and shared stock confirmations require internet. Revocation
blocks future API access; it cannot remotely erase a disconnected device's cached
copy. Sign-out removes that user's local company caches after the existing
unsynced-change warning. Offline sign-out records a signed-out marker, so a
remaining HttpOnly cookie cannot silently sign the person back in when the device
reconnects. The server logout is retried on reopening. Keep exported backups as
well as D1 recovery history.

## Text booking status

The existing conversation preview remains available offline. This backend does
not provision a phone number or SMS gateway, receive public webhook messages,
send texts or approve requests by pretending a text succeeded. Live inbox reads
are empty and sending/configuring live texting reports that it is not connected.
A booking cannot link to an unverified incoming request.

## Verification

`npm test` uses the real Workerd and D1 runtime through Miniflare. It checks
activation/replay, cookie attributes, password reference hashes, CSRF/CORS,
company isolation, roles/revocation, concurrent revision saves, idempotency,
permanent payment/stock history, refund/stock bounds, Unicode files larger than
2 MB, request limits, password resets and rate limits.

`npm run test:browser` runs real Chromium against this same backend. It exercises
owner setup, company approval, user requests/invitations, both devices, offline
reopening and sync, and measures 375/393/412/1280px layouts with zero page errors.
Only the existing optional font assets may use another service. These local tests
do not replace production HTTPS/cookie verification after Cloudflare deployment.

## Quotes, dependent supplies and retailer checks

Client write protocol 3 protects the quote and linked-supply extensions. State
version 2 and the existing D1 tables are retained; no migration or account reset
is needed. `generate-validator.mjs` extracts the exact planner rules, including
quote conversion, dependency cycles, derived inventory quantities and price-watch
metadata. `npm run test:features` runs the focused real-browser and retailer-parser
fixtures; `npm run test:browser` covers the actual account and two-device runtime.

`POST /api/prices/npgs/check` requires an authenticated company writer, CSRF,
an enabled company setting and a saved authoritative inventory product mapping.
It accepts IDs and the expected mapped URL, never an arbitrary fetch target.
Requests are limited per company and globally spaced at least four seconds apart.
The only merchant fetch is the mapped public HTTPS product page, with redirects
blocked, an eight-second timeout and a bounded response. Protected retailer APIs
and carts are not used. Dynamic pages without a verifiable USD Product/Offer return
connection-required and no observation. This currently applies to NPGS. Tests use
local retailer fixtures and never make real retailer or account requests.

## Company website feedback

Apply `migrations/0003_website_feedback.sql` before deploying the feedback routes.
It adds `support_tickets` and `support_replies`; it does not alter accounts,
company documents or client write protocol 3. The existing production bootstrap
must never be rerun. Deploy only the existing dedicated API Worker.

Authenticated `/support/tickets` list/create, per-ticket read/reply/manage/read-flag
routes and the owner-only `/support/summary` serve the in-app inbox. Lists have
30-row cursor pages and company/type/status filters. The owner alone may use
`scope=all`, read unread counts and set administrator statuses. Company viewers
may ask for help without gaining business-write permissions. Every ticket/read/
reply checks current membership; owners can inspect suspended-company requests.
Authors come from the session, with an expected-author check on queued sends.
CSRF and CORS remain mandatory. Accepted message and reply IDs deduplicate retries;
reusing an ID for different text is rejected. Status changes require the current
revision. Replies reopen resolved feedback and mark company follow-ups unread.

Creation is limited to 30 requests per author per hour; replies to 60 per hour.
Titles are capped at 200 characters, messages at 10,000 and replies at 5,000, with
200 replies per thread. Audit entries contain identifiers/types/statuses, never
message bodies. Existing Worker application logging stays disabled. Business
JSON sync and financial/stock permanence rules remain independent of feedback.

`npm test` covers author integrity, tenant isolation, owner privileges, retry
idempotency, status revisions, company follow-ups and revocation. The real browser
suite covers feature search, grouped navigation, replies, preserved reply drafts,
offline close/reopen, explicit send review, dropped responses, sign-out warnings
and four viewport widths. Local test messages never reach the production inbox.

## Alternate company sign-in emails

Apply `migrations/0004_login_aliases.sql` before deploying the alias-aware Worker.
`login_aliases` maps owner-approved names to a canonical non-owner user. Database
triggers prevent collisions between primary and alternate addresses. Only the
website owner can manage the `/admin/login-aliases` endpoint. The target must have
an active approved company membership; aliases cannot claim another existing user,
a separate pending approval or the reserved website-owner email. Accounts are not
merged and company roles are unchanged. Up to ten alternates may share a user.

Password login, requests for access, recovery, private invitations and member
approval resolve an alternate to its canonical account. Password attempt limits
are shared across its names. Identity, cookies, memberships, support authorship,
booking records, offline review and per-user caches keep the same user ID.
A single activation or password reset applies to every name. Removing an alias
blocks that name for future sign-ins; resetting the shared password is how to
revoke its known password and existing sessions. Owner aliases are not supported.

The local migration splitter preserves complete SQLite trigger bodies, including
CASE expressions. Server tests cover both namespace directions, owner controls,
reserved-address protection, inactive activation, shared identity/password/access,
recovery, alias removal and password reset. Real-browser tests exercise owner
management and alternate-email sign-in to the same company and cache identity.
