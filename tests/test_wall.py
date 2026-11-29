"""The sleeve wall must match the shelf (29 Nov 2026).

wall/manifest.json, wall/atlas.webp and wall/arrangements.bin are made by `node build-wall.mjs`. If records have
been added to or removed from the shelf since the last build, this fails with the command to run, so a stale or
broken wall cannot be published.
"""
import json
import struct
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def shelf_ids():
    notes = json.loads((ROOT / 'sleeve-notes.json').read_text())['notes']
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    start = html.index('const DATA=') + len('const DATA=')
    data, _ = json.JSONDecoder().raw_decode(html, start)
    on_archive = {str(t['did']) for t in data if t.get('did')}
    return sorted((k[1:] for k, v in notes.items() if v.get('k') == 'owned' and k[1:] in on_archive), key=int)


class WallTest(unittest.TestCase):
    def setUp(self):
        self.wall = ROOT / 'wall'
        self.manifest = json.loads((self.wall / 'manifest.json').read_text())

    def test_files_fit_together(self):
        ids = self.manifest['ids']
        self.assertEqual(len(ids), self.manifest['count'])
        self.assertEqual(self.manifest['rows'], -(-len(ids) // self.manifest['cols']))
        cells = self.manifest.get('side', 20) ** 2
        self.assertEqual(cells, 400, 'the archive wall is a 20 x 20 grid')
        self.assertEqual((self.wall / 'arrangements.bin').stat().st_size, len(ids) * cells * 2)
        head = (self.wall / 'atlas.webp').read_bytes()[:16]
        self.assertEqual((head[:4], head[8:12]), (b'RIFF', b'WEBP'))
        arr = (self.wall / 'arrangements.bin').read_bytes()
        first = struct.unpack('<%dH' % cells, arr[:cells * 2])
        self.assertEqual(len(set(first)), cells, 'each portrait uses a different sleeve in every square')
        self.assertTrue(max(first) < len(ids))

    def test_wall_matches_the_shelf(self):
        shelf, wall = shelf_ids(), self.manifest['ids']
        missing = sorted(set(shelf) - set(wall), key=int)
        gone = sorted(set(wall) - set(shelf), key=int)
        self.assertFalse(missing or gone, f'The sleeve wall is out of date (new: {missing[:8]}, gone: {gone[:8]}). Run: node build-wall.mjs')


if __name__ == '__main__':
    unittest.main()
