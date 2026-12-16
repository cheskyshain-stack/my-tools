"""Independent small fixtures for source footnotes and readable text extraction."""
import importlib.util
import sys
sys.dont_write_bytecode = True
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1] / 'scripts/rambam/build-english.py'
spec = importlib.util.spec_from_file_location('english_builder', path)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class TranslationTest(unittest.TestCase):
    def test_footnotes_stay_separate_and_keep_their_labels(self):
        actual = builder.translate('Keep <b>the text</b><sup class="footnote-marker">42</sup><i class="footnote">A <em>nested</em> note.</i> readable.')
        self.assertEqual(actual, {'text': 'Keep the text[42] readable.', 'notes': [{'label': '42', 'text': 'A nested note.'}]})

    def test_entities_breaks_and_second_note(self):
        actual = builder.translate('A &amp; B<br>C<sup class="footnote-marker">7</sup><i class="footnote">One</i><sup class="footnote-marker">8</sup><i class="footnote">Two<p>Three</p></i>')
        self.assertEqual(actual['text'], 'A & B\nC[7][8]')
        self.assertEqual(actual['notes'], [{'label': '7', 'text': 'One'}, {'label': '8', 'text': 'Two\nThree'}])

    def test_numbering_and_text_are_not_rewritten(self):
        self.assertEqual(builder.translate('Original wording: 15, 16 &quot;quoted&quot;.'), {'text': 'Original wording: 15, 16 "quoted".', 'notes': []})

    def test_unclosed_footnote_is_rejected(self):
        with self.assertRaises(AssertionError):
            builder.translate('Text<i class="footnote">Unfinished')


if __name__ == '__main__':
    unittest.main()
