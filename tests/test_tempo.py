"""Tempo readings: which are trusted, and that only blanks are ever filled. No network, no audio."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('tempo', ROOT / 'tempo.py')
tempo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tempo)


def track(sid, da=202612, tp=0, crates=('House',), **kw):
    return dict({'sid': sid, 'a': 'A', 't': 'T', 'da': da, 'tp': tp, 'c': list(crates)}, **kw)


class TempoTests(unittest.TestCase):
    def test_agreement_decides_the_verdict(self):
        self.assertEqual(tempo.verdict({'deezer': 123.0, 'beats': 122.9, 'pulse': 123.1, 'wobble': 0.02}), (123.0, 'deezer+beats'))
        self.assertEqual(tempo.verdict({'deezer': 172.99, 'beats': 85.7, 'pulse': 86.1, 'wobble': 0.08})[1], 'deezer, other speed')
        self.assertEqual(tempo.verdict({'beats': 124.0, 'pulse': 124.5, 'wobble': 0.02}), (124.0, 'beats+pulse'))
        self.assertEqual(tempo.verdict({'deezer': 120, 'beats': 97.0, 'pulse': 97.2, 'wobble': 0.02}), (None, 'readings disagree'))

    def test_an_unsteady_beat_or_no_reading_gives_nothing(self):
        self.assertEqual(tempo.verdict({'beats': 124.0, 'pulse': 124.5, 'wobble': 0.2}), (None, 'no steady beat'))
        self.assertEqual(tempo.verdict({'note': 'not on Deezer'}), (None, 'no reading'))

    def test_only_blanks_on_recent_tracks_and_only_in_the_tested_range(self):
        both = {'deezer': 123.0, 'beats': 122.9, 'pulse': 123.1, 'wobble': 0.02}
        beats = {'beats': 124.0, 'pulse': 124.5, 'wobble': 0.02}
        data = [track('a'), track('b', tp=98), track('c', da=202301), track('d'), track('e'), track('f'), track('g'), track('h', crates=['Jazz'])]
        readings = {'a': both, 'b': both, 'c': both, 'd': beats, 'e': {'deezer': 168.0, 'beats': 168.1, 'pulse': 168.0, 'wobble': 0.02},
                    'f': {'deezer': 96.0, 'beats': 96.1, 'pulse': 96.0, 'wobble': 0.02}, 'g': {'deezer': 124.0}, 'h': both}
        self.assertEqual([(c['sid'], c['bpm']) for c in tempo.propose(data, readings)], [('a', 123), ('d', 124)])

    def test_a_recording_must_match_on_artist_title_version_and_length(self):
        ours = {'a': 'Malik Hendricks;Kai Alce', 't': 'Mint Suede Monks - Kai Alce Remix', 'duration': 300000}
        theirs = {'title': 'Mint Suede Monks (Kai Alcé Remix)', 'artist': {'name': 'Malik Hendricks'}, 'duration': 301}
        self.assertTrue(tempo.same_recording(ours, theirs))
        self.assertFalse(tempo.same_recording(ours, dict(theirs, title='Mint Suede Monks')))
        self.assertFalse(tempo.same_recording(ours, dict(theirs, duration=340)))
        self.assertFalse(tempo.same_recording(ours, dict(theirs, artist={'name': 'Someone Else'})))
        self.assertFalse(tempo.same_recording(dict(ours, duration=0), theirs))

    def test_holdout_is_spread_across_styles_and_leaves_estimates_out(self):
        data = [track('%022d' % n, tp=120, crates=[c]) for n, c in enumerate(['House', 'Jazz'] * 30)]
        data += [track('%022d' % n, tp=120, tq=1) for n in range(100, 140)]
        picked = tempo.holdout_tracks(data, 20)
        self.assertEqual(len(picked), 20)
        self.assertEqual(sum(tempo.style(t) == 'Jazz' for t in picked), 10)
        self.assertFalse(any(t.get('tq') for t in picked))


if __name__ == '__main__':
    unittest.main()
