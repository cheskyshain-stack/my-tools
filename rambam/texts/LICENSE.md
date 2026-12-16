# Hebrew Rambam text

These data files contain Hebrew text distributed by Sefaria. They do not contain
Sefaria's English translations. The imported text licenses are separate from
the calendar application code.

- Halakhic chapters: Torat Emet 363 or Torat Emet 370, as identified for each
  book and reading, credited by Sefaria to
  <http://www.toratemetfreeware.com/index.html?downloads>, CC BY-NC.
- Four introductory lists and the Haggadah supplement (Leavened and Unleavened
  Bread, chapter 9): Wikisource Mishneh Torah, Wikisource contributors, CC BY-SA.
  This supplement is not present in Sefaria's Torat Emet book. The reader labels
  the edition and license separately for every part.

Source: <https://www.sefaria.org/texts/Halakhah/Mishneh%20Torah>.
Original version source links, retrieval timestamps, API response hashes and
Hebrew source hashes for all 88 books and the Haggadah supplement are recorded
in `index.json`. Every daily JSON has a SHA-256 hash and explicit assigned
references. Version numbers and license codes follow Sefaria's metadata; no
additional license version is asserted here.

The only text transformation removes HTML formatting and decodes HTML entities,
with line breaks retained. Hebrew wording and paragraph numbers are preserved.
Sefaria's empty aligned slot at Torah Study 7:8 is retained in the data and
explicitly identified in the reader, rather than filled from another edition
or hidden by renumbering subsequent paragraphs. The 38 earlier calendar dates
reuse independently verified equivalent assignments, not a date offset.

See <https://www.sefaria.org/terms> for Sefaria's reuse guidance and
<https://creativecommons.org/licenses/> for Creative Commons license details.
CC BY-NC material is limited to noncommercial reuse. The introductory text and
Haggadah adaptations retain their CC BY-SA license.
