# Page Rewards

The tool at `/rewards/` keeps Ari and Shmuel in separate tabs and separate browser
storage. Each tab has version-1 JSON backup export/import. There is no server storage.

Shmuel's baal peh counters each earn 12 cards (3 packs) per completed half amud,
one counter for shakla v'tarya and one for the words. Each Mishnah and each chazara
earns 1 card. All of those earned cards are pooled before calculating packs:

- 4 earned cards make 1 regular pack; loose cards carry forward.
- Each complete group of 5 regular packs earns 1 bonus pack.
- Bonus packs do not themselves earn further bonuses.
- Given packs and dollars each deduct 4 cards; loose cards given deduct one each.
- The owed balance is all earned cards plus 4 per bonus, minus everything given.

For example, 12 baal peh cards plus 8 Mishnah/chazara cards earn 5 regular packs and
1 bonus, totaling 6 packs. At 40 earned cards the total is 12 packs, and at 100 it is
30 packs. Bonuses are based on total learning earned, regardless of payments.

The saved key `cjShmuelRewardsV1` and the fields `shakla`, `words`, `sPacks`,
`sDollars`, `sLoose`, `mishnah` and `chazara` are unchanged. Old totals and backups
calculate the new combined balance automatically; do not reset or migrate counts.

Ari uses `cjPageRewardsV1`. Two numbered sides earn one card, with the same 4-card
pack and 5-regular-pack bonus rule. Shmuel's counts never enter Ari's balance.

`tests/rewards-test.mjs` verifies the arithmetic, payment deductions, old data,
browser behavior and phone layouts. See `tests/README.md` for its command.
