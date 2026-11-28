import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('recent_plays', ROOT / 'recent_plays.py')
rp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rp)


def item(played_at, tid, name='Song', ms=200000):
    return {'played_at': played_at, 'track': {'id': tid, 'name': name, 'duration_ms': ms,
                                              'artists': [{'name': 'Artist'}], 'album': {'name': 'Album'}}}


class RecentPlaysTest(unittest.TestCase):
    def test_rows_match_the_export_format(self):
        row = rp.to_row(item('2026-11-20T21:05:07.123Z', 'A' * 22))
        self.assertEqual(row['ts'], '2026-11-20T21:05:07Z')
        self.assertEqual(row['spotify_track_uri'], 'spotify:track:' + 'A' * 22)
        self.assertGreaterEqual(row['ms_played'], 30000)

    def test_merge_skips_repeats_and_keeps_order(self):
        log = {'cursor_ms': 0, 'plays': []}
        first = [item('2026-11-20T21:05:07Z', 'A' * 22), item('2026-11-20T20:00:00Z', 'B' * 22)]
        self.assertEqual(rp.merge(log, first), 2)
        self.assertEqual(rp.merge(log, first + [item('2026-11-21T08:00:00Z', 'A' * 22)]), 1)
        self.assertEqual([p['ts'] for p in log['plays']], ['2026-11-20T20:00:00Z', '2026-11-20T21:05:07Z', '2026-11-21T08:00:00Z'])
        self.assertGreater(log['cursor_ms'], 0)

    def test_merge_ignores_items_without_a_track(self):
        log = {'cursor_ms': 0, 'plays': []}
        self.assertEqual(rp.merge(log, [{'played_at': '2026-11-20T21:05:07Z', 'track': None}]), 0)

    def test_only_plays_after_the_export_are_added(self):
        log = {'plays': [{'ts': '2026-11-10T10:00:00Z'}, {'ts': '2026-11-10T23:59:59Z'}, {'ts': '2026-11-12T09:00:00Z'}]}
        self.assertEqual([p['ts'] for p in rp.newer_rows(log, '2026-11-10T23:59:59Z')], ['2026-11-12T09:00:00Z'])


if __name__ == '__main__':
    unittest.main()
