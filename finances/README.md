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

The presentation update leaves every app script unchanged. The existing
`cjFinancesV1` storage, screen-lock hash, account keys, cent-based arithmetic,
transfer checklist, charity goal, Tiller inbox, JSON backups and encrypted sync
remain as implemented. Refer to the Money Flow and Sync sections of `CLAUDE.md`
and `sync/README.md` before changing any of those behaviors. Never put a Worker
or Pages project in front of `tools.cjaffa.com`.

`tests/money-flow-light-test.mjs` verifies the light UI with isolated fixture data,
contrast, phone layout, original PIN flow, unchanged saved ledger, backup export,
financial totals and pending-transfer behavior. See `tests/README.md` to run it.
