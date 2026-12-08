# Money Flow

The existing browser-local ledger at `/finances/` is branded for **Cole Healt
Consulting LLC**, using the spelling provided by the owner. Money Flow remains
the app name, route, manifest short name and backup identity.

The light presentation is scoped to `html.money-flow-light`. Its CSS variables
have greater specificity than the shared CJ dark defaults, so `/assets/cj.css`
stays linked last and every other portal tool keeps its own appearance. Light
surfaces, dark text, teal controls and semantic status colors cover the PIN screen,
all seven panels, tables, previews, feedback and backup/sync controls.

The generated C/H mark is combined with typeset company lettering. Assets:

- `icon.png`: opaque white 512x512 app icon, also used in the header and PIN screen.
- `icon.svg`: self-contained 512x512 icon with the same appearance.
- `company-logo.png`: company wordmark on white, 1040x260.
- `company-logo.svg`: self-contained wordmark with text and the full-resolution mark.
- `logo-mark.png`: original transparent mark, 1254x1254.

Asset references and the manifest carry `?v=4`; the hidden Money Flow portal card
also uses the new icon. Bump the stamp whenever replacing these assets. The
company name in the header, PIN screen, title, manifest, portal image alt text and
wordmark files must agree if the spelling is later changed.

The light presentation preserves the existing ledger and financial behavior. The
`cjFinancesV1` storage, screen-lock hash, account keys, cent-based arithmetic,
transfer checklist, charity goal, Tiller inbox, JSON backups and encrypted sync
remain as implemented. Refer to the Money Flow and Sync sections of `CLAUDE.md`
and `sync/README.md` before changing any of those behaviors. Never put a Worker
or Pages project in front of `tools.cjaffa.com`.

`tests/money-flow-light-test.mjs` verifies the light UI with isolated fixture data,
contrast, phone layout, original PIN flow, unchanged saved ledger, backup export,
financial totals and pending-transfer behavior. See `tests/README.md` to run it.


## PIN and weekly browser access

A correct entry of the existing PIN remembers this browser for **seven elapsed
24-hour days**, including reloads, new tabs and browser restarts. The PIN itself
is unchanged. Reopening or using the app does not restart the week. Missing,
malformed, expired, future-dated or different-PIN access records require entry
again. The body starts locked, so ledger content is never painted before checking.

A wrong PIN quietly returns to the CJ Portal home page. It shows no wrong-code
message and never opens Money Flow. When used in the portal iframe, it loads
`/home/` in that frame instead of nesting another copy of the portal shell.

**Data > PIN access** shows the next expiry and has **Lock now**, which removes
the saved week and relocks the screen immediately. Other open tabs notice the
revocation. A still-open tab also relocks at expiry and checks again on return
from sleep/browser history or before the next interaction. Locking disarms weekly
backup downloads and clears the in-memory sync key. Unlocking restores the normal
backup and optional sync behavior. Rapid input cannot queue conflicting PIN checks.

`cjFinancesPinSessionV1` is a separate localStorage record with `version: 1`, the
existing `pinHash`, and an integer `verifiedAt` UTC timestamp. It contains no raw
PIN. A blocked write allows the verified tab to open but cannot remember the PIN
for a future visit; the Data status explains that limitation. This record is never
part of `cjFinancesV1`, JSON financial backups or encrypted-sync payloads. No
financial calculation, transaction, balance, backup identity or sync setting changes.
This remains a browser screen lock, not encryption or a server sign-in.

`tests/money-flow-pin-test.mjs` verifies wrong-PIN home navigation, saved access,
non-renewing timestamps, browser restart, exact seven-day boundaries, open-tab and
resume expiry, manual/cross-tab locking, invalid/blocked storage, backup isolation,
four viewport widths and the phone portal. It uses fictional financial data only.
