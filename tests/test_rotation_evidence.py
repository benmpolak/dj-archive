"""Regression tests for public recording/album metadata, independent of play counts."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import rotation_evidence as evidence


class EvidenceTest(unittest.TestCase):
    def setUp(self):
        self.sid = 'Q' * 22
        self.song = dict(sid=self.sid, t='Side A', a='Singer;Guest', al='Side A', did='100')
        self.release = dict(did='100', a='Singer', al='Album', r=2026, format='LP, Album',
                            tracks=[dict(self.song)])
        self.note = dict(k='owned', tl=[['A1', 'Side A', '']], o={'y': 1981})
        self.notes = {'notes': {'d100': self.note}}
        sandbox = patch.object(evidence, 'CATALOGUE', ROOT / 'no-such-catalogue')
        sandbox.start()
        self.addCleanup(sandbox.stop)

    def run_join(self):
        return evidence.joins([self.song], self.notes, [self.release])

    def test_reference_is_enough_without_did_and_original_year_wins(self):
        self.song.pop('did')
        self.assertEqual(self.run_join(), {self.sid: ['Singer', 'Album', 1981, '100']})

    def test_rejects_compilations_singles_and_unowned_matches(self):
        for fmt in ['LP, Compilation', '2xLP, Album, Comp', '7", Single', '12", EP', 'LP, EP']:
            self.release['format'] = fmt
            self.assertEqual(self.run_join(), {})
        self.release['format'] = 'LP'
        self.note['k'] = 'found'
        self.assertEqual(self.run_join(), {})

    def test_did_does_not_override_artist_or_version(self):
        for title in ['Side A (New Remix)', 'Side A - Live', 'Side A Dub', 'Side A [Radio Edit]']:
            self.song.update(t=title, al='Album')
            self.assertEqual(self.run_join(), {})
        self.song.update(t='Side A', a='Someone Else')
        self.assertEqual(self.run_join(), {})

    def test_two_possible_albums_or_conflicting_versions_are_unresolved(self):
        self.notes['notes']['d101'] = self.note
        other = dict(self.release, did='101', al='Second album')
        self.assertEqual(evidence.joins([self.song], self.notes, [self.release, other]), {})
        self.assertEqual(evidence.joins([self.song, dict(self.song, t='Side A Remix')],
                                        self.notes, [self.release]), {})

    def test_repeated_rows_and_personal_fields_do_not_change_the_result(self):
        noisy = dict(self.song, pc=100, lp=202601, p1=2)
        self.assertEqual(evidence.joins([self.song, noisy], self.notes, [self.release]),
                         {self.sid: ['Singer', 'Album', 1981, '100']})


class ArchiveTest(unittest.TestCase):
    def test_real_singles_aliases_and_unrelated_remixes(self):
        archive = (ROOT / 'index.html').read_text().split('const DATA=', 1)[1]
        data, _ = json.JSONDecoder().raw_decode(archive)
        result = evidence.joins(data, json.loads((ROOT / 'sleeve-notes.json').read_text()),
                                json.loads((ROOT / 'vinyl-records.json').read_text()))
        for did, title, size in [('37570146', 'In This Body', 9), ('36638488', 'Vila', 10),
                                 ('19420858', 'Yellow', 14), ('8827787', 'Malibu', 16)]:
            hits = {sid: credit for sid, credit in result.items() if credit[-1] == did}
            self.assertEqual(len(hits), size)
            self.assertEqual({credit[1] for credit in hits.values()}, {title})
            self.assertEqual(len({credit[0] for credit in hits.values()}), 1)
        self.assertEqual(result['0yOv5G96Ekeqj5184btVXQ'][1], 'In This Body')
        self.assertEqual(result['1Jwp9D4HESaFLnoSnS9XqC'][1], 'Vila')
        remixes = [t for t in data if str(t.get('did')) == '19420858' and 'Remix' in t['t']]
        self.assertGreaterEqual(len(remixes), 3)
        self.assertTrue(all(t['sid'] not in result for t in remixes))


if __name__ == '__main__':
    unittest.main()
