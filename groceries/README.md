# Shopping List

The phone-friendly list at `/groceries/` keeps List, Got and Missing separate.
Got and NO move an item; BACK returns a Got/Missing item to List. Quantities are
kept when moving, deleting and restoring. Paste comma-separated or multiline
items; a leading quantity such as `2 Milk` is supported.

The trash button is a solid pale-red 44px control with a dark red icon. Tapping
it opens a confirmation identifying the item and quantity. Cancel has initial
focus; Escape also cancels. Nothing is deleted until **Delete item** is pressed.
RESET similarly confirms and moves all three lists to recovery storage.

After deleting, **Undo delete** restores the latest deletion or reset batch.
It restores those items only, so items added afterward are preserved.
**Recently deleted** shows all saved recovery entries and a Restore button for
each. It keeps the original quantity and status and remains available after
refresh/reopening. Items stay there until restored, with no silent time limit.

The old version removed items immediately and kept no recovery copy. This update
cannot reconstruct earlier trash deletions. Check Got and Missing if an item
only disappeared from List; BACK returns it without needing recovery.

## Saved records and failure handling

The existing `localStorage.shain_flux_elite` format stays compatible:
`{main: [{id, name, qty}], got: [...], no: [...]}`. Loading and rendering do not
rewrite those bytes. Recovery is a separate `cjGroceriesDeletedV1` object:

```json
{"version":1,"entries":[{"id":"recovery-id","item":{"id":123,"name":"Demo item","qty":2},"from":"main","deletedAt":"2026-12-08T12:00:00.000Z"}]}
```

Save recovery **before** writing the list without an item. If saving fails,
leave the original item intact and explain the error inside the confirmation.
Restoring saves the live item before clearing its recovery entry. A partial
write may leave both copies; retry detects the identical live item instead of
adding its quantity twice. A conflicting existing ID gets a fresh numeric ID.
Newly added same-name items keep their own quantities when an older item returns.

Changes read the latest stored state. Confirmations identify the captured item,
not an array position, and stop if another tab changed/moved it. Storage events
refresh lists without writing into a focused draft. The composer is in normal
flow below the tabs; initialization also recognizes text entered while the
iframe was loading. Item names use text nodes, including Hebrew or markup-like
text. Invalid saved records remain untouched with an explanatory message.

Both the active list and recovery entries live in this browser only. They do
not sync or upload, and clearing browser data removes them. Nothing in public
source or repository test fixtures may contain a private shopping list.

## Verification

Serve the repository root on a fresh unused port and run from `tests/`:
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:groceries`.
It checks legacy-data preservation, list operations, confirmation, Undo and
persistent recovery, quantities/status, recoverable reset, later additions,
storage failures and interrupted writes, damaged storage, safe name rendering,
multiple tabs/focused drafts, four widths and the CJ Portal iframe. Tests use
fictional items and assert zero console/page errors and no horizontal overflow.
