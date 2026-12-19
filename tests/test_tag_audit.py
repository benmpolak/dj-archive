import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('tag_audit', ROOT / 'tag_audit.py')
tag_audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tag_audit)


def track(tags, year, crates, genres):
    return {'sid': 'x', 'a': 'A', 't': 'T', 'tags': list(tags), 'r': year, 'c': list(crates), 'g': genres}


class TagAuditTests(unittest.TestCase):
    def test_new_tag_on_an_old_record_moves_to_its_classic_counterpart(self):
        tags, why = tag_audit.fix(track(['New Jazz', 'Soul & Disco'], 1977, ['Jazz'], 'jazz funk'))
        self.assertEqual(tags, ['Classic Jazz', 'Soul & Disco'])
        self.assertTrue(why[0].startswith('era'))

    def test_counterpart_only_where_the_record_sits_in_that_crate(self):
        tags, _ = tag_audit.fix(track(['Modern Indie', 'Disco'], 1976, ['Disco & Boogie'], 'disco'))
        self.assertEqual(tags, ['Disco'])
        tags, _ = tag_audit.fix(track(['Classic Jazz', 'New Jazz'], 1975, ['Jazz'], 'jazz fusion'))
        self.assertEqual(tags, ['Classic Jazz'])

    def test_classic_jazz_comes_off_a_modern_record_but_not_a_reissue(self):
        tags, why = tag_audit.fix(track(['Classic Jazz', 'Soulful House'], 2022, ['House', 'Jazz'], 'jazz house, lo-fi house'))
        self.assertEqual(tags, ['Soulful House'])
        self.assertTrue(why[0].startswith('modern'))
        reissue = track(['Classic Jazz'], 2014, ['Jazz'], 'hard bop, soul jazz')
        self.assertEqual(tag_audit.fix(reissue), (['Classic Jazz'], []))
        tags, _ = tag_audit.fix(track(['Classic Jazz', 'Lo-Fi & Chill'], 2021, ['Jazz'], 'nu jazz'))
        self.assertEqual(tags, ['Lo-Fi & Chill', 'New Jazz'])

    def test_stray_tags_need_genre_words_to_prove_them_wrong(self):
        tags, why = tag_audit.fix(track(['Classic Jazz', 'Modern Indie'], 2011, ['Indie & Rock'], 'indie rock'))
        self.assertEqual(tags, ['Modern Indie'])
        self.assertTrue(why[0].startswith('stray'))
        self.assertEqual(tag_audit.fix(track(['Soulful House', 'Disco'], 2015, ['Soul & R&B'], '')), (['Soulful House', 'Disco'], []))
        tags, _ = tag_audit.fix(track(['Soulful House', 'New Wave Soul'], 2016, ['Soul & R&B'], 'alternative r&b'))
        self.assertEqual(tags, ['New Wave Soul'])

    def test_never_leaves_a_track_with_no_tags_and_leaves_recent_classic_tags_alone(self):
        self.assertEqual(tag_audit.fix(track(['Soulful House'], 2016, ['Soul & R&B'], 'neo soul')), (['Soulful House'], []))
        self.assertEqual(tag_audit.fix(track(['Classic Hip Hop'], 2014, ['Hip Hop'], 'east coast hip hop')), (['Classic Hip Hop'], []))


if __name__ == '__main__':
    unittest.main()
