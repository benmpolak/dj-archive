import copy
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('enrich', ROOT / 'enrich.py')
enrich = importlib.util.module_from_spec(spec)
spec.loader.exec_module(enrich)


def sid(n):
    return '%022d' % n


def track(n, artist, da, **kw):
    base = {'sid': sid(n), 'a': artist, 't': 'Song %d' % n, 'da': da, 'tags': [], 'c': ['Uncategorized'], 'g': '', 'vb': ''}
    base.update(kw)
    return base


class EnrichTests(unittest.TestCase):
    def setUp(self):
        self.data = [
            track(1, 'Known Act', 202301, g='nu jazz, jazz house', c=['Jazz'], tags=['New Jazz'], vb='Groover'),
            track(2, 'Known Act', 202611),
            track(3, 'New Act', 202611),
            track(4, 'Old Blank', 202301),
        ]

    def run_enrich(self, ear):
        filed, genres = {}, {}
        changes = enrich.propose(self.data, ear)
        enrich.apply(self.data, changes, filed, genres, '2026-12-19')
        return changes, filed, genres

    def test_genre_words_come_from_the_same_artist(self):
        _, _, genres = self.run_enrich({})
        self.assertEqual(self.data[1]['g'], 'nu jazz, jazz house')
        self.assertEqual(genres[sid(2)], {'g': 'nu jazz, jazz house', 'src': 'A', 'on': '20261219'})
        self.assertEqual(self.data[2]['g'], '')  # artist new to the archive: nothing invented

    def test_by_ear_fills_blanks_and_is_kept_out_of_the_evidence(self):
        ear = {sid(3): {'vb': 'Soulful', 'c': ['Soul & R&B'], 'tags': ['New Wave Soul'], 'g': 'neo soul', 'conf': 'known'}}
        _, filed, genres = self.run_enrich(ear)
        t = self.data[2]
        self.assertEqual((t['vb'], t['c'], t['tags'], t['g']), ('Soulful', ['Soul & R&B'], ['New Wave Soul'], 'neo soul'))
        self.assertEqual(filed[sid(3)], {'c': ['Soul & R&B'], 'tags': ['New Wave Soul'], 'by': 'ear', 'on': '2026-12-19'})
        self.assertEqual(genres[sid(3)]['src'], 'E')
        self.assertEqual(enrich.propose(self.data, ear), [])  # a second run has nothing left to do

    def test_never_overwrites_and_never_touches_older_tracks(self):
        before = copy.deepcopy(self.data)
        ear = {sid(1): {'vb': 'Chill', 'c': ['House'], 'tags': ['Disco'], 'g': 'disco'},
               sid(4): {'vb': 'Chill', 'c': ['House']}}
        self.run_enrich(ear)
        self.assertEqual(self.data[0], before[0])
        self.assertEqual(self.data[3], before[3])

    def test_entries_outside_the_archive_vocabulary_are_skipped(self):
        ear = {sid(2): {'vb': 'Happy Hardcore'}, sid(3): {'c': ['Jazz', 'Funk', 'House']}}
        self.assertEqual(len(enrich.check_ear(ear)), 2)
        self.run_enrich(ear)
        self.assertEqual(self.data[1]['vb'], '')
        self.assertEqual(self.data[2]['c'], ['Uncategorized'])
        self.assertEqual(self.data[1]['g'], 'nu jazz, jazz house')  # the same-artist fill still happens

    def test_apply_refuses_a_field_that_is_no_longer_blank(self):
        changes = enrich.propose(self.data, {sid(3): {'vb': 'Soulful'}})
        self.data[2]['vb'] = 'Chill'
        with self.assertRaises(ValueError):
            enrich.apply(self.data, changes, {}, {}, '2026-12-19')

    def test_unfiled_lists_only_recent_tracks_missing_something(self):
        self.assertEqual([t['sid'] for _, t, _ in enrich.unfiled(self.data)], [sid(2), sid(3)])


if __name__ == '__main__':
    unittest.main()
