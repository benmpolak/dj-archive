"""Any feed that comes back empty keeps its last good upcoming shows (EartH, 26 Nov 2026),
and the EartH and Blue Note readers see every listing. Synthetic data, no network."""
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('gigs_carry', Path(__file__).resolve().parents[1] / 'gigs-fetch.py')
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)


def saved_match(artist, venue, source, url, days=7, **extra):
    return {'date': str(g.TODAY + g.timedelta(days=days)), 'title': f'{artist} live', 'venue': venue,
            'url': url, 'source': source, 'how': 'lineup', 'score': 10, 'etype': 'gig',
            'first_seen': '2026-11-01', 'performers': [artist], 'artist': artist, 'co': [], **extra}


class EmptyFeedCarriesForward(unittest.TestCase):
    def run_main(self, saved, ra_names=('Che Wax',), ra_venue='Club 0'):
        tmp = tempfile.mkdtemp()
        Path(tmp, 'gigs-data.json').write_text(json.dumps(saved))
        artists = {g.normalize(n): {'name': n, 'tracks': 20, 'plays': 100, 'p1': 0, 'p3': 0, 'max_da': 202608,
                                    'the': False, 'crate': ''} for n in ['Che Wax', 'Space Afrika', 'Juliet Roberts']}
        day = str(g.TODAY + g.timedelta(days=7))
        ra = [{'date': day, 'title': f'Night {i}', 'venue': ra_venue if i == 0 else f'Club {i}',
               'url': f'https://ra.co/events/{i}', 'names': list(ra_names) if i == 0 else ['Somebody Else'],
               'start': '', 'source': 'RA', 'hint': '', 'lineup_verified': True} for i in range(120)]
        blue = [{'date': day, 'title': 'Jazz', 'venue': 'Blue Note London', 'url': 'https://www.bluenotejazz.com/london/x',
                 'names': [], 'start': '', 'source': 'BlueNote', 'hint': 'gig'}]
        ronnies = [{'date': day, 'title': 'Juliet Roberts', 'venue': "Ronnie Scott's", 'names': ['Juliet Roberts'],
                    'url': 'https://www.ronniescotts.co.uk/x', 'source': 'RonnieScotts', 'lineup_verified': True,
                    'start': '', 'hint': 'gig'}]
        notes = []
        fetchers = [n for n in dir(g) if n.startswith('fetch_') and n not in ('fetch_ra',)]
        with patch.object(g, 'HERE', tmp), patch.object(g, 'load_artists', return_value=artists), \
             patch.object(g, 'fetch_ra', return_value=ra), \
             patch.object(g, 'render', side_effect=lambda m, n, a, note, *x, **k: notes.append(note)), \
             patch.object(sys, 'argv', ['gigs-fetch.py', '--out', tmp + '/gigs.html']):
            for name in fetchers:
                value = blue if name == 'fetch_bluenote' else ronnies if name == 'fetch_ronnies' else []
                patch.object(g, name, return_value=value).start()
            try:
                g.main()
            finally:
                patch.stopall()
        return json.loads(Path(tmp, 'gigs-data.json').read_text()), notes[0]

    def test_empty_earth_keeps_its_upcoming_shows_with_their_date(self):
        saved = {'generated': '2026-11-19', 'matches': [
            saved_match('Space Afrika', 'EartH', 'EartH', 'https://earthackney.co.uk/events/a'),
            saved_match('Space Afrika', 'EartH', 'EartH', 'https://earthackney.co.uk/events/old', days=-30)]}
        data, note = self.run_main(saved)
        earth = [m for m in data['matches'] if m['source'] == 'EartH']
        self.assertEqual(len(earth), 1)
        self.assertEqual(earth[0]['retained_from'], '2026-11-19')
        self.assertEqual(data['carried_from'], {'EartH': '2026-11-19'})
        self.assertEqual(data['source_counts']['EartH'], 0)
        self.assertIn('EartH shows are from its 19 Nov listings', note)

    def test_carry_date_stays_with_the_last_real_listing(self):
        saved = {'generated': '2026-11-26', 'carried_from': {'EartH': '2026-11-19'}, 'matches': [
            saved_match('Space Afrika', 'EartH', 'EartH', 'https://earthackney.co.uk/events/a',
                        retained_from='2026-11-19')]}
        data, _ = self.run_main(saved)
        self.assertEqual(data['carried_from'], {'EartH': '2026-11-19'})
        self.assertEqual([m['retained_from'] for m in data['matches'] if m['source'] == 'EartH'], ['2026-11-19'])

    def test_kept_show_never_repeats_a_night_listed_fresh_elsewhere(self):
        saved = {'generated': '2026-11-19', 'matches': [
            saved_match('Space Afrika', 'EartH', 'EartH', 'https://earthackney.co.uk/events/a')]}
        data, _ = self.run_main(saved, ra_names=('Space Afrika',), ra_venue='EartH Kitchen')
        rows = [m for m in data['matches'] if m['artist'] == 'Space Afrika']
        self.assertEqual([m['source'] for m in rows], ['RA'])

    def test_empty_feed_with_nothing_to_keep_does_not_stop_the_refresh(self):
        data, note = self.run_main({'generated': '2026-11-19', 'matches': []})
        self.assertNotIn('carried_from', data)
        self.assertNotIn('latest refresh got none', note)

    def test_page_labels_a_kept_listing(self):
        artist = {'name': 'Space Afrika', 'tracks': 20, 'plays': 100, 'p1': 0, 'p3': 0, 'max_da': 202608,
                  'the': False, 'crate': ''}
        m = g.hydrate_saved_matches({'matches': [saved_match('Space Afrika', 'EartH', 'EartH', 'https://e/a',
                                                             retained_from='2026-11-19')]},
                                    {g.normalize('Space Afrika'): artist})
        with tempfile.TemporaryDirectory() as tmp:
            g.render(m, 10, 1, 'note', tmp + '/gigs.html', generated='2026-11-26')
            self.assertIn('Listing from 19 Nov · awaiting a fresh listing', Path(tmp, 'gigs.html').read_text())


class ReadersSeeEveryListing(unittest.TestCase):
    def test_earth_reads_empty_and_multi_room_slugs(self):
        page = ''.join(f'<a href="https://earthackney.co.uk/events/{s}/">x</a>' for s in (
            'antnio-zambujo-18th-feb-earth-london-tickets-l8mrkl',
            '15th-jun-earth-london-tickets-dk7a2o',
            'pitchfork-festival-2027-dalston-takeover-6th-nov-earth-london-various-venues-earth-shacklewell-arms'
            '-london-tickets-783k6p'))
        with patch.object(g, 'http_get', return_value=page), patch.object(g, 'fetch_dice', return_value=[]):
            events = g.fetch_earth()
        self.assertEqual(len(events), 3)
        self.assertEqual(sorted(e['url'].rsplit('-', 1)[-1].strip('/') for e in events), ['783k6p', 'dk7a2o', 'l8mrkl'])

    def test_multi_venue_dice_night_is_read_but_never_verified_at_one_room(self):
        block = json.dumps({'@type': 'MusicEvent', 'startDate': '2027-11-06T18:00:00+00:00', 'name': 'Dalston takeover',
                            'performer': [{'@type': 'Person', 'name': 'Space Afrika'}],
                            'location': [{'@type': 'Place', 'name': 'EartH'}, {'@type': 'Place', 'name': 'Cafe Oto'}]})
        shows = g.dice_shows(f'<script type="application/ld+json">{block}</script>')
        self.assertEqual(shows[0]['venue'], 'Various venues: EartH, Cafe Oto')
        ev = {'date': '2027-11-06', 'title': 'x', 'venue': 'EartH', 'url': 'u', 'names': [], 'source': 'EartH'}
        self.assertEqual(g.dice_verified(ev, shows, 'earth'), [ev])

    def test_blue_note_reads_past_the_first_200_sitemap_pages(self):
        n = 349
        xml = ''.join(f'<loc>https://www.bluenotejazz.com/london/tm-event/act-{i}/</loc>' for i in range(n))
        day = (g.TODAY + g.timedelta(days=10)).strftime('%d-%m-%Y')

        def page(url):
            if url.endswith('.xml'):
                return xml
            i = url.rstrip('/').rsplit('-', 1)[-1]
            return f'<title>Act {i} | Blue Note</title><a href="https://www.ticketmaster.co.uk/act-london-{day}/event/1">t</a>'
        with patch.object(g, 'http_get', side_effect=page), \
             patch.object(g, 'bluenote_performers', side_effect=lambda h: ['Someone']):
            events = g.fetch_bluenote()
        self.assertEqual(len(events), n)


if __name__ == '__main__':
    unittest.main()
