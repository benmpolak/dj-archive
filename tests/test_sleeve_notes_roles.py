"""Credit roles read cleanly: Discogs roles like "Arranged By [Brass, Strings]" stay one role, no bracket
fragments such as "Strings]" or "ABC RECORDS]" (28 Nov 2026)."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class SleeveNoteRolesTest(unittest.TestCase):
    def test_no_bracket_fragments_in_roles(self):
        notes = json.loads((ROOT / 'sleeve-notes.json').read_text())['notes']
        bad = []
        for key, n in notes.items():
            roles = [c[0] for c in n.get('cr') or []]
            for tc in (n.get('tc') or {}).values():
                roles += [c[0] for c in tc.get('cr') or []]
            bad += [(key, r) for r in roles if '[' in r or ']' in r]
        self.assertEqual(bad[:5], [])


if __name__ == '__main__':
    unittest.main()
