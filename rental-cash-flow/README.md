# Rental Cash Flow

The main result is **rent actually received versus this month's scheduled
mortgages**, for all properties or the selected property. It says **Rent is
short by $…** or **Rent covers mortgages**. Expected rent never counts as money
received. Opening bank balances, personal deposits and other income stay out of
that comparison. Missing mortgage setup gets a clear incomplete-setup message,
rather than an assurance there is enough rent.

The comparison counts rent by its actual receipt date in the selected month,
through today. It compares with mortgage plans due in that selected month,
including bills later in the month. Mortgage payments already applied to those
items are listed separately. A receipt applied to another rent month still
counts as money received on the actual date. Future-dated actuals are rejected.

**Rent covers mortgages** describes rental income compared with scheduled
mortgage amounts. It does not establish that the rent remains unspent after
other expenses. **Bank forecast and other details** retains the separate actual
bank balance and projection. **Property balances and payment details** shows
monthly expected amounts, posted amounts, unpaid balances and recording tools.

## Recording rent

Use **Record rent** or **Record rent received**. Select **Apply to planned item**
when paying a monthly rent/bill and enter the amount actually received or paid.
The field starts blank; there is no assumption the full expected rent arrived.
The help explains what remains open. A partial amount leaves the unpaid balance
open, and an overpayment is saved as actual money without creating a negative
remaining balance. Neither changes the recurring monthly amount.

**Other transaction** on Transactions records bills or other income. The
existing personal-deposit buttons and month-by-month plan setup remain available.

## One payment for several properties

Choose **Split across properties** in a new actual transaction:

1. Enter the actual bank total and date.
2. Choose the properties and their monthly rent/bill items. When available, the
   matching month and type are selected as a starting point.
3. **Split equally** divides the total between them. For two properties this
   halves it. An odd cent goes to the first property shown.
4. **Enter each amount** allows a custom allocation instead. Every share must be
   positive and all shares must exactly equal the bank total before saving.

The same type applies to every property share: rent, mortgage, other income or
other expense. Two to ten different properties are supported. No property
records are merged. The bank and overall rent totals add the shares exactly
once. Each share reduces only its linked planned item's remaining amount.

Transactions shows one combined card with the property breakdown. A property
filter shows that share with the full bank total explicitly identified as
context. Editing opens all shares together, even from a filtered view. Editing
and confirmed deletion update the entire combined transaction atomically.
Note-only edits preserve the original odd-cent allocation order. Existing
single-property payments remain independent.

## Records, compatibility and validation

`localStorage.cjRentalCashFlowV1` retains the existing opening balance,
properties, monthly plans and transaction rows. v1 and v2 backups still load.
Adding a combined transaction promotes the data to v3, so older clients cannot
silently discard the allocation metadata. No promotion happens just by viewing.

Each allocated payment uses the normal `id`, actual `date`, integer-cent
`amount`, `note`, and this additional metadata:

```json
{"bundle":{"id":"group-id","total":100001,"name":"Combined rent","mode":"equal","position":0}}
```

The total is metadata only; it is never an extra payment. All group shares must
reference different existing properties, have the same type, date, note,
description, mode and total, and sum exactly to that total. Positions are unique
and cover 0 through share count minus one. Equal shares differ by at most one
cent. Invalid/partial/orphan groups are rejected before writing or restoring.

The existing Web Lock serializes browser writes. Combined edits compare the
saved group with the form's original snapshot so another tab cannot be
silently overwritten. A save validates and writes the whole ledger once.
Storage failure leaves the saved ledger intact and the editor open with an
error. Incoming storage updates keep entered form values.

Full JSON backups include all allocated payments and group metadata. Restoring
requires confirmation and validates the entire file before replacing data.
The original v1 migration, recurring schedules, bank/forecast calculations,
closed remainders and personal deposits are preserved. Everything stays in this
browser; there is no property-data server or automatic cross-device sync.
Never put real property names, addresses or financial records in public code.

## Verification

Serve the repository on a fresh unused port and run from `tests/`:
`CJ_BASE_URL=http://127.0.0.1:<port> npm run test:rental`.
It runs the original financial regression suite and the rent-coverage/split
suite using fictional properties, four widths, a real Chromium browser, complete
backup round trips, exact-cent allocations and the phone portal iframe.
