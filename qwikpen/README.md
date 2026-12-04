# QwikPen Click Calculator

One self-contained page with two independent calculation tracks. Tap **Person 1**
or **Person 2** to switch, and **Edit names** to rename both. Each track has its own
pen strength and wanted dose. The selected name also appears alongside the result.
The existing calculation, nearest-whole-click rounding, split text, strength choices,
2.5 to 15 mg bounds and 0.5 mg dose increments are unchanged.

## Saved choices

`localStorage.cjQwikPenProfilesV1` holds:

```json
{
  "version": 1,
  "active": "person1",
  "profiles": [
    {"id": "person1", "name": "Person 1", "strength": 5, "wantedDose": 5},
    {"id": "person2", "name": "Person 2", "strength": 5, "wantedDose": 5}
  ]
}
```

On first opening the two-track version, the old `qwikPenStrength` and
`qwikWantedDose` values migrate to Person 1. Person 2 starts with the original
defaults of 5 mg strength and 5 mg wanted dose. Old keys are left intact, and a
valid two-track record always takes precedence on later visits. Invalid legacy
numbers use the original defaults, while finite legacy doses retain the original
clamping and rounding.

Names and choices stay in that browser. There is no server sync or published list.
The page's existing Share button shares the tool URL, not the two saved records.
**Backup and restore** downloads both tracks as JSON with `app: "cjQwikPen"`.
Restore validates the complete file, previews the two names and choices in a
confirmation, and replaces both tracks only when accepted. It accepts at most
50 KB, exactly two fixed IDs, names up to 40 characters, supported strengths and
finite doses on the supported step. Invalid or cancelled imports change nothing.

An unreadable new record stays intact and hides calculation results until a valid
backup is restored or **Start fresh** is confirmed. A fresh start keeps the original
raw record in `cjQwikPenProfilesV1Recovery`. Blocked browser storage leaves the
calculator usable and explains that a downloaded backup is needed before closing.

Other open tabs receive saved changes without switching the person currently being
viewed. Updating one track first reads the latest saved record, preserving the other
track. Rendering never writes into name fields; only explicitly opening the name
editor fills them. Names render as text and support Hebrew without inserting HTML.

## Verification

Serve the repository root on a fresh unused port, then from `tests/` run
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:qwikpen`.

The real Chromium suite checks old-state migration, independent tracks and names,
reload persistence, keyboard tabs, cancellation, long Hebrew names, backup round
trips and invalid files, independent arithmetic fixtures including rounding and
multi-pen splits, boundaries, multi-tab edits, corrupt and blocked storage, four
viewport sizes, phone iframe navigation and zero browser errors.
