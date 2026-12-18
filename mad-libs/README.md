# Mad Libs for Kids

`/mad-libs/` is a public game in Music & Games. It has eight original, short,
family-friendly stories. Each asks for eight words, one at a time, with plain
language grammar hints and optional Surprise me suggestions. The story stays
hidden until all words are supplied. Back and Edit my words preserve answers.
Readers can copy, download a plain-text story or print a clean version.

Everything runs in the page. No AI service or backend receives words. Values are
rendered as text nodes, including markup-looking input; never interpolate them
into HTML, URLs, styles or executable code. Keep the original templates and
simple prompts suitable for children. Do not copy published Mad Libs stories.
Every template slot must reference a valid prompt, and every prompt must be used.
Keep existing IDs and prompt order compatible with saved games; give new stories
new IDs instead of silently changing the meaning of saved answers.

`cjMadLibsV1` keeps one current game, not a permanent story history:
`{version:1,screen:"menu"|"words"|"result",round:null|{storyId,answers,index,complete}}`.
Validate IDs, prompt counts, strings of at most 60 characters without controls,
index and completion before accepting saved/imported data. Save on input and
navigation. Reload and reopening retain progress or the finished story. Failed
writes leave the game playable and offer an actual warning and backup. Preserve
unreadable/unknown records on load; permit downloading the raw original copy.

Starting another round/story or importing a game requires confirmation when
replacing existing words. Reviews compare the saved record and in-memory revision
to the opening snapshot. A stale review cannot overwrite a newer game from
another tab. Storage events show a notice without changing focused words or
the current screen. Download/Open saved game is a separate JSON backup, with
validated, confirmed replacement. Story text is not a restorable game backup.

The light page uses CJ Portal typography/colors, normal-flow controls, at least
44px targets, keyboard/Enter navigation, native dialogs and print styles. The
header returns home through normal iframe navigation. The directory card is
public and pinnable under ID `mad-libs`; it does not change existing pins.

Serve the repository on a fresh port and run `npm --prefix tests run test:mad-libs`
and `node tests/home-directory-test.mjs` with `CJ_BASE_URL` set. Chromium checks
all eight stories, validation/back/edit, safe markup-looking words, persistence,
real copy/download/backup flows, print output, phone geometry, stale/corrupt/failed
storage and portal Back/Forward. Fixtures contain only made-up words.
