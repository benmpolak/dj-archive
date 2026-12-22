"""Presentation grouping must preserve date identities, source labels and evidence."""
import copy
import importlib.util
import json
import re
from pathlib import Path
import tempfile
import unittest
from datetime import date
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('gig_presentation', ROOT / 'gigs-fetch.py')
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)


def item(day, artist='Fixture Artist', venue='Fixture Venue', tracks=3, **changes):
    value = {'date': day, 'title': artist+' live', 'venue': venue,
             'url': 'https://example.test/'+day, 'source': 'RA', 'how': 'lineup', 'score': 20,
             'etype': 'gig', 'first_seen': '2026-11-08', 'all_names': [artist, 'Guest Performer'],
             'co': [], 'artist': {'name': artist, 'tracks': tracks, 'plays': 1, 'p1': 1,
                                  'crate': 'Uncategorized', 'max_da': 202611}}
    value.update(changes)
    return value


class GigPresentationTests(unittest.TestCase):
    def test_consecutive_dates_group_without_mutating_or_losing_source_rows(self):
        rows = [item('2026-11-30', title='First line-up'), item('2026-12-01', title='Different line-up'),
                item('2026-12-03'), item('2026-12-02', venue='Other venue')]
        before = copy.deepcopy(rows)
        groups = g.group_gig_dates(rows)
        self.assertEqual([[r['date'] for r in group] for group in groups],
                         [['2026-11-30', '2026-12-01'], ['2026-12-02'], ['2026-12-03']])
        self.assertEqual(rows, before)
        self.assertCountEqual([id(r) for group in groups for r in group], [id(r) for r in rows])
        self.assertEqual(groups[0][1]['title'], 'Different line-up')

    def test_a_night_is_one_row_however_it_is_listed(self):
        # Ben, 28 Nov 2026: "dont repeat shows" (Natasha Diggs at fabric and "Fabricxx", same night)
        rows = [item('2026-11-11'), item('2026-11-11', title='Late show'), item('2026-11-13')]
        self.assertEqual([[r['date'] for r in group] for group in g.group_gig_dates(rows)],
                         [['2026-11-11', '2026-11-11'], ['2026-11-13']])
        twice = [item('2026-11-28', artist='Natasha Diggs', venue='fabric', title='Groove Odyssey [Daytime]'),
                 item('2026-11-28', artist='Natasha Diggs', venue='Fabricxx', title='Groove Odyssey 17th Birthday', score=30)]
        groups = g.group_gig_dates(twice)
        self.assertEqual(len(groups), 1)
        self.assertEqual([r['venue'] for r in groups[0]], ['Fabricxx', 'fabric'])
        html = self.render(twice)
        self.assertEqual(html.count('class="row gig-row'), 1)
        self.assertIn('2 listings ↓', html)
        self.assertIn('Tickets for 28 Nov · fabric', html)
        self.assertIn('Tickets for 28 Nov · Fabricxx', html)
        for row in twice:
            self.assertIn('data-key="2026-11-28|Natasha Diggs|' + row['venue'] + '"', html)

    def test_next_night_somewhere_else_is_its_own_row(self):
        rows = [item('2026-11-11', venue='fabric'), item('2026-11-11', venue='Fabricxx'), item('2026-11-12', venue='fabric')]
        self.assertEqual([[r['date'] for r in group] for group in g.group_gig_dates(rows)],
                         [['2026-11-11', '2026-11-11'], ['2026-11-12']])

    def test_same_venue_different_artist_is_not_combined(self):
        self.assertEqual(len(g.group_gig_dates([item('2026-11-11'), item('2026-11-12', artist='Someone Else')])), 2)

    def render(self, rows, public=False):
        with tempfile.TemporaryDirectory() as directory, patch.object(g, 'TODAY', date(2026, 11, 9)):
            target = Path(directory) / 'gigs.html'
            g.render(rows, 200, 50, 'Original source warning', str(target), public=public, generated='2026-11-06')
            return target.read_text()

    def test_group_retains_each_date_key_ticket_title_and_source_check(self):
        rows = [item('2026-11-11', source='RonnieScotts', title='Original duo', retained_from='2026-10-22',
                     listing_check={'source':'Songkick','date':'2026-11-09','url':'https://example.test/backup'}),
                item('2026-11-12', source='RonnieSongkick', title='Different band', checked_at='2026-11-09')]
        for public in [False, True]:
            html = self.render(rows, public)
            self.assertEqual(html.count('class="row gig-row'), 1)
            for row in rows:
                self.assertIn('data-key="'+row['date']+'|Fixture Artist|Fixture Venue"', html)
                self.assertIn(row['url'], html)
                self.assertIn(row['title'], html)
            self.assertIn('Listed performers: Fixture Artist, Guest Performer', html)
            self.assertIn('Venue line-up 22 Oct · date also listed on Songkick 9 Nov', html)
            self.assertIn('Songkick listing · checked 9 Nov', html)
            self.assertEqual(html.count('class="source-check"'), 2)

    def test_weak_match_is_kept_in_payload_and_full_count(self):
        html = self.render([item('2026-11-11', tracks=2)])
        self.assertIn('data-tracks="2"', html)
        self.assertIn('id="fstrong"', html)
        self.assertIn('3+ archive tracks', html)
        self.assertIn('gr_saved_gigs_v1', html)
        self.assertIn('data-key="2026-11-11|Fixture Artist|Fixture Venue"', html)

    def test_uncategorized_is_not_a_visible_crate_or_evidence_label(self):
        html = self.render([item('2026-11-11')])
        self.assertNotIn('data-c="Uncategorized"', html)
        self.assertNotIn('· Uncategorized', html)
        self.assertNotIn('1 plays', html)
        self.assertIn('3 archive tracks · 1 play', html)
        self.assertNotIn(' · 1 play', self.render([item('2026-11-11')], public=True))

    def test_september_layout_with_top_picks_and_shared_navigation(self):
        html = self.render([item('2026-11-11')])
        self.assertIn('id="filter-more" hidden', html)
        self.assertIn('id="filters-toggle" type="button" aria-expanded="false" aria-controls="filter-more"', html)
        self.assertIn('id="clear-shown" type="button" hidden>Clear filters', html)
        self.assertNotIn('mobile-months', html)
        for public in [False, True]:
            page = self.render([item('2026-11-11')], public=public)
            nav = re.search(r'<nav class="music-nav".*?</nav>', page).group(0)
            shown = re.findall(r'<a (?![^>]*(?:hidden|music-brand))[^>]*href="([^"]+)"[^>]*>([^<]+)</a>', nav)
            self.assertEqual(shown, [('index.html', 'Discover'), ('index.html?view=records', 'Full archive'),
                                     ('index.html?view=records#room=contents:all', 'All tools'), ('gigs.html', 'Gigs'),
                                     ('https://the-dial-listen.benmpolak.workers.dev/', 'The Dial')])
            self.assertNotIn('#f0d3a3', page)
        self.assertIn('https://the-dial-listen.benmpolak.workers.dev/', html)
        self.assertIn('Top picks', html)
        self.assertEqual(html.count('class="pick"'), 1)
        self.assertIn('data-key="2026-11-11|Fixture Artist|Fixture Venue"', html)
        self.assertNotIn('music-home.css', html)
        self.assertIn('updated 6 Nov 2026', html)
        self.assertIn('Original source warning', html)


    def test_rows_and_picks_use_the_archive_sleeve_without_fetching(self):
        import tempfile as tf
        with tf.TemporaryDirectory() as root:
            Path(root, 'index.html').write_text('<script>const DATA=[{"a":"Fixture Artist","al":"First LP","pc":3},'
                                                '{"a":"Fixture Artist","al":"Big LP","pc":40},{"a":"Other; Fixture Artist","al":"Guest LP","pc":99}];</script>')
            Path(root, 'sleeves.json').write_text(json.dumps({'alb': {'fixture artist|first lp': 'https://img.test/first.jpg',
                                                                       'fixture artist|big lp': 'https://img.test/big.jpg',
                                                                       'other|guest lp': 'https://img.test/guest.jpg'}}))
            with patch.object(g, 'HERE', root):
                g._COVERS.pop(root, None)
                html = self.render([item('2026-11-11')])
            self.assertEqual(html.count('src="https://img.test/big.jpg"'), 2)
            self.assertNotIn('guest.jpg', html)
        self.assertIn('cv-none', self.render([item('2026-11-11', artist='No Sleeve')]))

    def test_each_date_is_printed_once_with_its_shows_under_it(self):
        rows = [item('2026-11-11'), item('2026-11-11', artist='Second Artist'), item('2026-11-12', artist='Third Artist')]
        html = self.render(rows)
        self.assertEqual(html.count('<section class="day" data-d="2026-11-11"'), 1)
        self.assertEqual(html.count('<section class="day" data-d="2026-11-12"'), 1)
        self.assertNotIn('class="r-date"', html)
        day = html[html.index('data-d="2026-11-11" data-mo'):html.index('data-d="2026-11-12" data-mo')]
        self.assertEqual(day.count('class="row gig-row'), 2)

    def test_favourite_rooms_join_a_venue_however_it_is_named(self):
        rows = [item('2026-11-11', artist='One', venue='Blue Note London'),
                item('2026-11-12', artist='Two', venue='Blue Note Jazz Club London'),
                item('2026-11-13', artist='Three', venue='The Jazz Cafe'),
                item('2026-11-14', artist='Four', venue='Somewhere Else')]
        html = self.render(rows)
        self.assertIn('Your rooms', html)
        self.assertIn('data-room="Blue Note"', html)
        self.assertIn(json.dumps(['Blue Note Jazz Club London', 'Blue Note London']).replace('"', '&quot;'), html)
        self.assertIn('2 shows', html)
        self.assertIn('data-room="Jazz Cafe"', html)
        self.assertNotIn('data-room="Barbican"', html)

    def test_poster_uses_the_big_sleeve_and_falls_back_to_the_small_one(self):
        import tempfile as tf
        small = 'https://img.test/image/ab67616d00001e02abc'
        with tf.TemporaryDirectory() as root:
            Path(root, 'index.html').write_text('<script>const DATA=[{"a":"Fixture Artist","al":"LP","pc":3}];</script>')
            Path(root, 'sleeves.json').write_text(json.dumps({'alb': {'fixture artist|lp': small}}))
            with patch.object(g, 'HERE', root):
                g._COVERS.pop(root, None)
                html = self.render([item('2026-11-11')])
        self.assertIn('class="cv cv-p" src="https://img.test/image/ab67616d0000b273abc"', html)
        self.assertIn('data-fallback="' + small + '"', html)

    def test_venue_names_open_that_venues_list(self):
        # Ben, 29 Nov 2026: click a venue to see what's on there
        html = self.render([item('2026-11-11', artist='One', venue='Blue Note Jazz Club London'),
                            item('2026-11-12', artist='Two', venue='The Steel Yard')])
        self.assertIn('href="?room=Blue%20Note" data-venue="Blue Note Jazz Club London" data-room="Blue Note"', html)
        self.assertIn('href="?v=The%20Steel%20Yard" data-venue="The Steel Yard" title=', html)
        self.assertIn('id="venue-view" hidden', html)
        self.assertIn('← All gigs', html)

if __name__ == '__main__':
    unittest.main()
