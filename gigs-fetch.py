#!/usr/bin/env python3
"""Gig Radar v2 — upcoming London gigs matched to the archive.

Sources:
  - Resident Advisor GraphQL (all-London backbone: clubs + live + festivals)
  - KOKO, EartH, Jazz Cafe, Roundhouse, Alexandra Palace, Barbican,
    Eventim Apollo, Spiritland King's Cross, The O2 Arena (site scrapes)
  - AMG/Live Nation internal API (O2 Academy Brixton, Shepherd's Bush Empire,
    Forum Kentish Town, Islington Academies)
  - Ronnie Scott's official line-ups/dates, with an attributed public Songkick backup
  - Blue Note London via Yoast tm_events sitemap + event detail pages
  - Ticketmaster Discovery API IF env TM_API_KEY is set (optional extra)
Gaps (checked 2026-07-20): Union Chapel (JS-only); Space Talk & One Eighty One
programme on Instagram only.

Matching: explicit performer/lineup names only. Event titles NEVER qualify an
artist, even when a scraper previously copied the title into its names field. Weighted on plays + recency + newly-added artists.
Tribute/covers/"vs" nights are dropped entirely (is_tribute).
first_seen per show persists across runs via gigs-data.json -> "Just announced".

Usage: python3 gigs-fetch.py [--days 365] [--out gigs.html]
"""
import argparse, json, os, re, sys, time, unicodedata, urllib.request
from html import unescape
from pathlib import Path
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from collections import defaultdict

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")
HERE = str(Path(__file__).resolve().parent)
TODAY = date.today()

MONTHS = {m.lower(): i + 1 for i, m in enumerate(
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}

NAME_STOP = {'tba', 'tbc', 'guests', 'special guests', 'friends', 'more', 'live',
             'dj set', 'djs', 'residents', 'support', 'and friends', 'special guest'}

# hard signals always mean covers/tribute; soft ones ("celebrating", "vs") only
# count when the artist was matched from the free-text title — a structured
# lineup entry means the act is genuinely on the bill (Band of Horses
# "Celebrating 20 Years" is really them; "Fred Again vs Daft Punk" is not Daft Punk)
TRIBUTE_HARD_RE = re.compile(
    r'tribute|the music of|the songs of|the best of|songbook|plays the|'
    r're[: ]?imagined|orchestral|symphonic|candlelight|sounds of|queen of soul|'
    r'an evening of|remembering|absolute bowie|nearly dan', re.I)
TRIBUTE_SOFT_RE = re.compile(r'celebrat|birthday|revisited|\bvs\.?\s', re.I)


def is_tribute(title, how):
    return bool(TRIBUTE_HARD_RE.search(title)
                or (how == 'title' and TRIBUTE_SOFT_RE.search(title)))

DAY_RE = re.compile(r'day party|all day|day &amp; night|day and night|rooftop|'
                    r'day fest|in the park|garden party|block party', re.I)

CLUB_VENUES = ('fabric', 'xoyo', 'phonox', 'corsica', 'ministry of sound',
               'the cause', 'colour factory', 'oval space', 'drumsheds', 'egg ',
               'night tales', 'fold', 'venue mot', 'm.o.t', 'peckham audio',
               'jumbi', 'spanners', 'basing house', 'dalston den', 'the pickle',
               'werkhaus', 'lion & lamb', 'ormside', 'rye wax', 'club makossa')


class _Redirect308(urllib.request.HTTPRedirectHandler):
    """urllib follows 301/302/303/307 but not 308 — treat 308 like 307."""
    def http_error_308(self, req, fp, code, msg, hdrs):
        return self.http_error_307(req, fp, 307, msg, hdrs)


_OPENER = urllib.request.build_opener(_Redirect308)


def http_get(url, referer=None, data=None, timeout=30, extra_headers=None):
    headers = {'User-Agent': UA, **(extra_headers or {})}
    if referer:
        headers['Referer'] = referer
    if data is not None:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(data).encode()
    req = urllib.request.Request(url, data=data, headers=headers)
    raw = _OPENER.open(req, timeout=timeout).read()
    if raw[:2] == b'\x1f\x8b':  # some servers gzip regardless of Accept-Encoding
        import gzip
        raw = gzip.decompress(raw)
    return raw.decode('utf-8', 'replace')


# ---------- archive artists ----------

def normalize(s):
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    s = s.replace('&', ' and ').replace('+', ' and ')
    s = re.sub(r"[^a-z0-9]+", ' ', s).strip()
    if s.startswith('the '):
        s = s[4:]
    return s


# artists in the archive who have died — any listing carrying their name is a
# tribute/celebration night, never the act (names are normalize()d)
DEAD_ARTISTS = {normalize(n) for n in (
    'Tim Maia', 'Marvin Gaye', 'Fela Kuti', 'Aretha Franklin', 'Otis Redding',
    'Amy Winehouse', 'Prince', 'Michael Jackson', 'David Bowie', 'James Brown',
    'Isaac Hayes', 'Barry White', 'Luther Vandross', 'Whitney Houston',
    'Teddy Pendergrass', 'Curtis Mayfield', 'Donny Hathaway', 'Bill Withers',
    'Gil Scott-Heron', 'Roy Ayers', 'Quincy Jones', 'Sergio Mendes',
    'Antonio Carlos Jobim', 'Tom Jobim', 'Joao Gilberto', 'Astrud Gilberto',
    'Gal Costa', 'Elza Soares', 'Elis Regina', 'Erasmo Carlos', 'Wilson Simonal',
    'Cassiano', 'Miles Davis', 'John Coltrane', 'Alice Coltrane',
    'Pharoah Sanders', 'Thelonious Monk', 'Charles Mingus', 'Bill Evans',
    'Grant Green', 'Lee Morgan', 'Art Blakey', 'Horace Silver',
    'Cannonball Adderley', 'Dexter Gordon', 'McCoy Tyner', 'Freddie Hubbard',
    'Donald Byrd', 'Roy Hargrove', 'Ahmad Jamal', 'Wayne Shorter', 'Chick Corea',
    'Tony Allen', 'Manu Dibango', 'Cesaria Evora', 'Nina Simone', 'Etta James',
    'Sam Cooke', 'Sarah Vaughan', 'Ella Fitzgerald', 'Billie Holiday',
    'Louis Armstrong', 'Nat King Cole', 'Frank Sinatra', 'MF DOOM', 'J Dilla',
    'Nujabes', 'Mac Miller', 'The Notorious B.I.G.', '2Pac',
    'Frankie Knuckles', 'Larry Levan', 'Ron Hardy', 'David Mancuso',
    'Andrew Weatherall', 'Avicii', 'Sophie', 'DJ Rashad', 'Paul Johnson',
    'George Michael', 'Leonard Cohen', 'Lou Reed', 'Tom Petty', 'Fats Domino',
    'Bobby Womack', 'Sharon Jones', 'Charles Bradley', 'Betty Davis',
    'Pop Smoke', 'Jaco Pastorius', 'Weldon Irvine', 'Leon Ware',
    'Minnie Riperton', 'Phyllis Hyman', 'Grover Washington Jr.', 'Dennis Brown')}

# Listings occasionally leak into the London feeds with a non-London venue.
# Keep the public promise clean rather than quietly stretching "London".
OUTSIDE_LONDON_VENUES = {normalize(n) for n in (
    'C.S. Lewis Square', 'Dullingham Polo Club', 'Gaswrx Birmingham',
    'Kelvedon Hall', 'Preston Park, Brighton',
    'Summer Outdoor Garage Festival - Wheelers Farm Chelmsford')}



def load_artists():
    html = open(f'{HERE}/index.html', encoding='utf-8').read()
    i = html.index('const DATA=[')
    data, _ = json.JSONDecoder().raw_decode(html[i + len('const DATA='):])
    acc = {}
    for t in data:
        names = [(t.get('a') or '').strip()]
        if ';' in names[0]:
            names += [p.strip() for p in names[0].split(';')]
        for name in names:
            _add_artist(acc, name, t)
    for r in acc.values():
        r['crate'] = max(r['crates'], key=r['crates'].get) if r['crates'] else ''
        del r['crates']
    return acc


def _add_artist(acc, name, t):
    norm = normalize(name)
    if not norm or norm in NAME_STOP:
        return
    r = acc.setdefault(norm, {'name': name, 'tracks': 0, 'plays': 0, 'p1': 0,
                              'p3': 0, 'min_da': 999999, 'max_da': 0,
                              'the': name.lower().startswith('the '),
                              'crates': defaultdict(int)})
    r['tracks'] += 1
    r['plays'] += t.get('pc') or 0
    r['p1'] += t.get('p1') or 0
    r['p3'] += t.get('p3') or 0
    da = t.get('da') or 0
    if da:
        r['min_da'] = min(r['min_da'], da)
        r['max_da'] = max(r['max_da'], da)
    for c in t.get('c') or []:
        r['crates'][c] += 1


def yyyymm_ago(months):
    y, m = TODAY.year, TODAY.month - months
    while m <= 0:
        y, m = y - 1, m + 12
    return y * 100 + m


def artist_score(r):
    s = (3 * (r['plays'] ** 0.5) + 8 * (r['p1'] ** 0.5)
         + 3 * (r['p3'] ** 0.5) + 1.2 * r['tracks'])
    if r['max_da'] >= yyyymm_ago(6):
        s += 40
    elif r['max_da'] >= yyyymm_ago(12):
        s += 20
    return round(s, 1)


def badges(r):
    b = []
    if r.get('min_da', 999999) >= yyyymm_ago(12) and r.get('min_da', 999999) < 999999:
        b.append(('new', 'New find'))
    if not b and r.get('tracks') == 1:
        b.append(('deep', 'Deep cut'))
    return b


def infer_year(day, month):
    try:
        d = date(TODAY.year, month, day)
    except ValueError:
        return None
    if d < TODAY - timedelta(days=7):
        d = date(TODAY.year + 1, month, day)
    return d


# ---------- sources ----------

def fetch_ra(days):
    query = """
    query GET_EVENT_LISTINGS($filters: FilterInputDtoInput, $pageSize: Int, $page: Int) {
      eventListings(filters: $filters, pageSize: $pageSize, page: $page) {
        data { event { id title date startTime contentUrl
                       artists { name } venue { name } } }
        totalResults
      }
    }"""
    events, seen, page = [], set(), 1
    while page <= 120:
        variables = {'filters': {'areas': {'eq': 13},
                                 'listingDate': {'gte': str(TODAY),
                                                 'lte': str(TODAY + timedelta(days=days))}},
                     'pageSize': 100, 'page': page}
        try:
            resp = json.loads(http_get('https://ra.co/graphql', referer='https://ra.co/events/uk/london',
                                       data={'query': query, 'variables': variables}))
        except Exception as e:
            print(f'  RA page {page} failed: {e}', file=sys.stderr)
            break
        rows = (resp.get('data') or {}).get('eventListings') or {}
        batch = rows.get('data') or []
        if not batch:
            break
        for row in batch:
            e = row['event']
            if e['id'] in seen:
                continue
            seen.add(e['id'])
            start = (e.get('startTime') or '')[11:16]
            events.append({'date': e['date'][:10], 'title': e['title'].strip(),
                           'venue': (e.get('venue') or {}).get('name') or '',
                           'url': 'https://ra.co' + e['contentUrl'],
                           'names': [a['name'] for a in e.get('artists') or []],
                           'start': start, 'source': 'RA', 'hint': '', 'lineup_verified': True})
        total = rows.get('totalResults') or 0
        if page * 100 >= total:
            break
        page += 1
        time.sleep(0.5)
    return events


def fetch_koko():
    html = http_get('https://www.koko.co.uk/whats-on')
    events = []
    for m in re.finditer(
            r'<a href="(/events/[^"]+)">.*?alt="([^"]*)".*?__title">([^<]+)</div>'
            r'<div class="[^"]*__date">([^<]+)</div>', html, re.S):
        href, alt, title, dstr = m.groups()
        dm = re.search(r'(\d{1,2})\s+([A-Za-z]{3})', dstr)
        if not dm:
            continue
        d = infer_year(int(dm.group(1)), MONTHS.get(dm.group(2).lower(), 0) or 1)
        if not d:
            continue
        names = [n.strip() for n in re.split(r'\s*[+,]\s*|\s+x\s+', alt) if n.strip()]
        events.append({'date': str(d), 'title': title.strip(), 'venue': 'KOKO',
                       'url': 'https://www.koko.co.uk' + href, 'names': names,
                       'start': '', 'source': 'KOKO', 'hint': 'gig'})
    return events


def fetch_earth():
    """Every EartH URL ends in its DICE event code; DICE's MusicEvent JSON-LD
    carries the bill (and the real title and year). The slug never names anyone."""
    html = http_get('https://earthackney.co.uk/events/')
    listings, seen = [], set()
    # slugs can be empty ("15th-jun-earth-london-tickets-...") or name several rooms
    # ("...-6th-nov-earth-london-various-venues-...-london-tickets-...")
    for m in re.finditer(r'href="(https://earthackney\.co\.uk/events/(?:([a-z0-9-]+)-)?(\d{1,2})(?:st|nd|rd|th)-'
                         r'([a-z]{3,4})-earth-(?:[a-z0-9-]*?-)?tickets-([a-z0-9]+)/?)"', html):
        url, slug, day, mon, code = m.groups()
        if url in seen:
            continue
        seen.add(url)
        d = infer_year(int(day), MONTHS.get(mon[:3].lower(), 0) or 1)
        if not d:
            continue
        title = (slug or 'EartH').replace('-', ' ').title()
        listings.append(({'date': str(d), 'title': title, 'venue': 'EartH',
                          'url': url, 'names': [], 'start': '',
                          'source': 'EartH', 'hint': 'gig'}, code))

    def one(item):
        ev, code = item
        return dice_verified(ev, fetch_dice('https://dice.fm/event/' + code, bundle=False),
                             'earth', dice_title=True)

    with ThreadPoolExecutor(8) as ex:
        return [ev for batch in ex.map(one, listings) for ev in batch]


def fetch_jazzcafe():
    html = http_get('https://thejazzcafe.com/whats-on')
    events = []
    for block in re.split(r'<li\s+data-genre', html)[1:]:
        if re.search(r'data-outsidelondon="yes"', block):
            continue
        etype = re.search(r'data-event-type="([^"]*)"', block)
        hint = 'dj' if (etype and 'club' in etype.group(1).lower()) else 'gig'
        dm = re.search(r'event-date[^>]*>\s*\w+<span>(\d{1,2})</span>([A-Za-z]{3})', block)
        tm = re.search(r'<h2 class="event-title">(.*?)</h2>', block, re.S)
        um = re.search(r'href="(https://thejazzcafe\.com/event/[^"]+)"', block)
        if not (dm and tm and um):
            continue
        d = infer_year(int(dm.group(1)), MONTHS.get(dm.group(2).lower(), 0) or 1)
        if not d:
            continue
        title = re.sub(r'<span class="host">.*?</span>', '', tm.group(1), flags=re.S)
        title = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', title)).strip()
        lineup = re.search(r'<ul class="line-up[^"]*">(.*?)</ul>', block, re.S)
        names = [re.sub(r'<[^>]+>', '', n).strip()
                 for n in re.findall(r'<li>(.*?)</li>', lineup.group(1), re.S)] if lineup else []
        events.append({'date': str(d), 'title': title or (names[0] if names else ''),
                       'venue': 'The Jazz Cafe', 'url': um.group(1),
                       'names': [n for n in names if n], 'start': '',
                       'source': 'JazzCafe', 'hint': hint, 'lineup_verified': True})
    return events


def _detail_event(url, venue, hint):
    """Fetch one event detail page, extract title + date from schema/meta."""
    try:
        h = http_get(url)
    except Exception:
        return None
    # JSON-LD Event first
    for m in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', h, re.S):
        try:
            d = json.loads(m)
        except Exception:
            continue
        items = d if isinstance(d, list) else d.get('@graph', [d])
        for it in items:
            t = str(it.get('@type', ''))
            if 'Event' in t:
                sd = (it.get('startDate') or '')[:10]
                nm = it.get('name') or ''
                if sd and nm and 'Comedy' not in t:
                    return {'date': sd, 'title': nm.strip(), 'venue': venue, 'url': url,
                            'names': performer_names(it.get('performer')), 'lineup_verified': True,
                            'status': it.get('eventStatus', ''), 'start': (it.get('startDate') or '')[11:16],
                            'source': venue, 'hint': hint}
                return None
    # fallback: visible date like "Fri 19 Sep 2026" or "19 Sep 2026"
    tm = re.search(r'<title>([^<|]+)', h)
    dm = re.search(r'(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d\d)', h)
    if tm and dm:
        d = date(int(dm.group(3)), MONTHS[dm.group(2).lower()], int(dm.group(1)))
        title = tm.group(1).strip()
        return {'date': str(d), 'title': title, 'venue': venue, 'url': url,
                'names': [title], 'start': '', 'source': venue, 'hint': hint}
    return None


def fetch_roundhouse():
    html = http_get('https://www.roundhouse.org.uk/whats-on/')
    urls = sorted(set(re.findall(r'href="(https://www\.roundhouse\.org\.uk/whats-on/[a-z0-9-]+/)"', html)))
    urls = [u for u in urls if not re.search(r'podcast|comedy', u)][:80]
    events = []
    with ThreadPoolExecutor(8) as ex:
        for ev in ex.map(lambda u: _detail_event(u, 'The Roundhouse', 'gig'), urls):
            if ev:
                events.append(ev)
    return events


def dice_links(html):
    """DICE ticket links on a venue's event page, not its DICE venue page."""
    return list(dict.fromkeys(re.findall(r'href="(https://link\.dice\.fm/(?!venue/)[^"]+)"', html)))


def dice_shows(html):
    """DICE MusicEvent JSON-LD: performers come from `performer` only."""
    shows = []
    for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.S):
        try:
            it = json.loads(block)
        except ValueError:
            continue
        if not (isinstance(it, dict) and 'Event' in str(it.get('@type', '')) and it.get('startDate')):
            continue
        place = it.get('location') or {}
        if isinstance(place, list):
            # a multi-venue night (e.g. Pitchfork's Dalston takeover): the bill is spread
            # across rooms, so nobody on it is confirmed at any one venue
            names = [p.get('name', '') for p in place if isinstance(p, dict)]
            venue = 'Various venues: ' + ', '.join(n for n in names if n) if len(names) != 1 else names[0]
        else:
            venue = place.get('name', '') if isinstance(place, dict) else ''
        shows.append({'date': str(it['startDate'])[:10], 'start': str(it['startDate'])[11:16],
                      'title': str(it.get('name') or '').strip(),
                      'names': performer_names(it.get('performer')),
                      'status': it.get('eventStatus', ''),
                      'venue': venue})
    return shows


def fetch_dice(url, bundle=True):
    """Multi-night runs link to a DICE bundle page whose nights are separate
    /event/ pages — follow those one level only."""
    try:
        h = http_get(url)
    except Exception:
        return []
    shows = dice_shows(h)
    if shows or not bundle:
        return shows
    nights = sorted(set(re.findall(r'href="(?:https://dice\.fm)?(/event/[a-z0-9-]+)"', h)))
    return [s for n in nights[:8] for s in fetch_dice('https://dice.fm' + n, bundle=False)]


def dice_verified(ev, shows, venue, dice_title=False):
    """A verified copy of the listing per named DICE bill at `venue` (a
    normalize()d prefix); otherwise the listing itself, unverified."""
    keys = ('date', 'start', 'names', 'status') + (('title',) if dice_title else ())
    shows = [s for s in shows if s['names'] and re.match(re.escape(venue) + r'\b', normalize(s['venue']))]
    return [ev | {k: s[k] for k in keys if s[k]} | {'lineup_verified': True} for s in shows] or [ev]


def fetch_allypally():
    """Ally Pally's own pages name no performers (their JSON-LD Event has no
    `performer`), but music nights link to DICE, whose MusicEvent JSON-LD lists
    the bill. Listings without that stay unverified and never match."""
    html = http_get('https://www.alexandrapalace.com/whats-on/')
    listings, seen = [], set()
    for m in re.finditer(
            r'<p class="dates uc"><strong>([^<]+)</strong></p>\s*'
            r'<a href="(https://www\.alexandrapalace\.com/whats-on/[^"]+)"[^>]*>'
            r'<h3>([^<]+)</h3>', html):
        dstr, url, title = m.groups()
        if url in seen:
            continue
        seen.add(url)
        dm = re.search(r'(\d{1,2})\s*(?:-|–|&ndash;)?\s*(?:\d{1,2}\s+)?([A-Za-z]{3})[a-z]*\s+(20\d\d)', dstr)
        if not dm:
            continue
        d = date(int(dm.group(3)), MONTHS.get(dm.group(2).lower(), 1), int(dm.group(1)))
        listings.append({'date': str(d), 'title': html_text(title), 'venue': 'Alexandra Palace',
                         'url': url, 'names': [], 'start': '',
                         'source': 'AllyPally', 'hint': 'gig'})

    def one(ev):
        try:
            page = http_get(ev['url'])
        except Exception:
            return [ev]
        return dice_verified(ev, [s for link in dice_links(page) for s in fetch_dice(link)],
                             'alexandra palace')

    events = []
    with ThreadPoolExecutor(8) as ex:
        for batch in ex.map(one, listings):
            events.extend(batch)
    return events


def barbican_performers(html):
    """Names in the page's "Performers" lists only — never Programme (composers),
    Creative Team or Cast. An untitled list continues the one before it; film
    credits put the role first ("Performed by" / London Symphony Orchestra)."""
    names, heading = [], ''
    for title, body in re.findall(r'<div class="related-people">\s*<h3 class="related-people__title">'
                                  r'(.*?)</h3>(.*?)</ul>', html, re.S):
        heading = html_text(title) or heading
        if heading.lower() != 'performers':
            continue
        rows = [(html_text(label), html_text(value)) for label, value in re.findall(
            r'label-value-list__label">(.*?)</span>.*?label-value-list__value">(.*?)</span>', body, re.S)]
        if any(label.lower().endswith(' by') for label, _ in rows):
            names += [value for label, value in rows if 'perform' in label.lower() and value]
        else:
            names += [label for label, _ in rows if label]
    return list(dict.fromkeys(names))


def barbican_event(url):
    """No JSON-LD Event here; the date is the event byline's <time>, not the
    related-event cards further down. Start is left blank so afternoon
    concerts aren't classified as day parties."""
    try:
        h = http_get(url)
    except Exception:
        return None
    tm = re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S)
    dm = re.search(r'event-byline__date.*?<time datetime="(\d{4}-\d\d-\d\d)T', h, re.S)
    if not (tm and dm):
        return None
    names = barbican_performers(h)
    return {'date': dm.group(1), 'title': html_text(tm.group(1)), 'venue': 'Barbican', 'url': url,
            'names': names, 'lineup_verified': bool(names), 'start': '',
            'source': 'Barbican', 'hint': 'gig'}


def fetch_barbican():
    urls = set()
    for page in range(0, 12):
        try:
            h = http_get(f'https://www.barbican.org.uk/whats-on/contemporary-music?page={page}')
        except Exception:
            break
        found = set(re.findall(r'href="(/whats-on/\d{4}/event/[a-z0-9-]+)"', h))
        if not found - urls:
            break
        urls |= found
    events = []
    with ThreadPoolExecutor(8) as ex:
        for ev in ex.map(lambda u: barbican_event('https://www.barbican.org.uk' + u), sorted(urls)[:150]):
            if ev:
                events.append(ev)
    return events


def html_text(value):
    return re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', ' ', value))).strip()


def ronnies_listings(html):
    """Actual detail links and booking IDs, never guessed title slugs."""
    shows = {}
    for block in html.split('<div class="listing">')[1:]:
        link = re.search(r'href="(https://www\.ronniescotts\.co\.uk/find-a-show/[^"?]+)"', block)
        title = re.search(r'<h2 class="listing__title">(.*?)</h2>', block, re.S)
        ident = re.search(r'<button[^>]*id="id-(\d+)"', block)
        if link and title and ident:
            url = unescape(link.group(1))
            shows[url] = {'url': url, 'title': html_text(title.group(1)), 'id': ident.group(1)}
    return list(shows.values())


def ronnies_performers(content):
    """Names in the Line-up block only; exclude prose and related shows."""
    section = re.search(r'<h3\b[^>]*>\s*Line-up\s*</h3>(.*?)</div>', content, re.S | re.I)
    if section:
        text = re.sub(r'<(?:br\s*/?|/p)>', '\n', section.group(1), flags=re.I)
        text = unescape(re.sub(r'<[^>]+>', '', text))
    else:
        section = re.search(r'^#{1,6}\s+Line-up\s*\n(.*?)(?=\nTimes and Tickets|\n#{1,6}\s|\Z)',
                            content, re.S | re.M | re.I)
        if not section:
            return []
        text = section.group(1)
    names = []
    for line in text.splitlines():
        line = re.sub(r'\[([^]]+)\]\([^)]*\)', r'\1', line).strip(' *\t')
        match = re.match(r'^(.+?)\s+[–—-]\s+\S', line)
        if match:
            name = match.group(1).strip(' *')
            if name and name not in names:
                names.append(name)
    return names


def ronnies_dates(html):
    """Exact performance dates; a residency's range is not a daily run."""
    dates = {}
    for block in re.split(r'<div\b[^>]*class="performance-option\s', html)[1:]:
        heading = re.search(r'<h2 class="performance-option__heading">(.*?)</h2>', block, re.S)
        if not heading:
            continue
        dm = re.search(r'(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(20\d\d)',
                       html_text(heading.group(1)))
        if not dm or dm.group(2).lower()[:3] not in MONTHS:
            continue
        try:
            day = date(int(dm.group(3)), MONTHS[dm.group(2).lower()[:3]], int(dm.group(1)))
        except ValueError:
            continue
        tm = re.search(r'<h3[^>]*>Show Starts</h3>\s*<p[^>]*>(\d{2}:\d{2})</p>', block)
        start = tm.group(1) if tm else ''
        key = str(day)
        if key not in dates or (start and (not dates[key] or start < dates[key])):
            dates[key] = start
    return dates


class RonnieEvents(list):
    """A complete venue response or a separately attributed backup calendar."""
    def __init__(self, events, source='RonnieScotts'):
        super().__init__(events)
        self.source = source


def fetch_ronnies_official():
    base = 'https://www.ronniescotts.co.uk/find-a-show'
    first = http_get(base)
    shows = {show['url']: show for show in ronnies_listings(first)}
    pages = re.search(r'totalPages:\s*(\d+)', first)
    count = int(pages.group(1)) if pages else 1
    if count > 60:
        raise ValueError("Ronnie Scott's listing exceeds the checked page limit")
    # Stop on a blocked or incomplete response. Never use a reader/proxy to
    # get around the venue's access controls, or call a partial run complete.
    for page in range(2, count + 1):
        batch = ronnies_listings(http_get(f'{base}?page={page}'))
        if not batch:
            raise ValueError("Incomplete Ronnie Scott's listing page")
        shows.update((show['url'], show) for show in batch)
    if not shows:
        raise RuntimeError("No Ronnie Scott's detail links found")
    artists = load_artists()
    candidates = {name for name, artist in artists.items()
                  if not too_thin(artist) and name not in DEAD_ARTISTS | EXCLUDE_ARTISTS}
    shows = [show for show in shows.values()
             if any(' ' + name + ' ' in ' ' + normalize(show['title']) + ' '
                    for name in candidates)]
    events = []
    for show in shows:
        names = ronnies_performers(http_get(show['url'], timeout=15))
        if not names:
            raise ValueError("Ronnie Scott's show has no accessible line-up")
        event = {'title': show['title'], 'venue': "Ronnie Scott's", 'url': show['url'],
                 'names': names, 'lineup_verified': True, 'source': 'RonnieScotts',
                 'hint': 'gig', 'checked_at': str(TODAY)}
        if not match_event(event, artists):
            continue
        dates = ronnies_dates(http_get(base + '?id=' + show['id'] + '&ajax=1',
            extra_headers={'X-Requested-With': 'XMLHttpRequest', 'X-Loadmore-Key': 'ajax-drawer'}))
        if not dates:
            raise ValueError("No performance dates in Ronnie Scott's booking drawer")
        events.extend(dict(event, date=day, start=start) for day, start in sorted(dates.items()))
    return RonnieEvents(events)


def fetch_ronnies():
    try:
        return fetch_ronnies_official()
    except Exception as error:
        print(f"    Ronnie Scott's venue feed unavailable: {error}; checking Songkick's public calendar", flush=True)
    from gigs_ronnies import fetch_songkick_ronnies
    events = fetch_songkick_ronnies(lambda url: http_get(url, timeout=25,
        extra_headers={'User-Agent': 'GigRadar/1.0 (+https://benmpolak.github.io/dj-archive/)'}), TODAY)
    return RonnieEvents(events, 'RonnieSongkick')


def bluenote_performers(html):
    """Ticketmaster attraction headings, distinct from the event/page title."""
    names = re.findall(r'<div\b[^>]*class=[\'"][^\'"]*\bartist-bio-wrap\b[^\'"]*[\'"][^>]*>'
                       r'\s*<div\b[^>]*>\s*<h3\b[^>]*>(.*?)</h3>', html, re.S | re.I)
    return list(dict.fromkeys(html_text(name) for name in names if html_text(name)))


def _fetch_showtime(page_url, venue, link_host):
    events = []
    for off in ('', '/24', '/48', '/72'):
        try:
            h = http_get(f'{page_url}{off}')
        except Exception:
            break
        blocks = [b for b in h.split('eventItem entry')[1:] if ':href=' not in b[:400]]
        found = 0
        for b in blocks:
            um = re.search(r'href="(https://' + re.escape(link_host) + r'/events/detail/[^"]+)"', b)
            tm = re.search(r'<h3 class="title[^"]*">\s*<a[^>]*>([^<]+)</a>', b)
            dm = re.search(r'm-date__day">\s*(\d{1,2})\s*</span><span class="m-date__month">\s*'
                           r'([A-Za-z]{3})[a-z]*\s*</span>(?:<span class="m-date__year">\s*(\d{4}))?', b)
            if not (um and tm and dm):
                continue
            yr = int(dm.group(3)) if dm.group(3) else TODAY.year
            try:
                dd = date(yr, MONTHS.get(dm.group(2).lower(), 1), int(dm.group(1)))
            except ValueError:
                continue
            title = tm.group(1).strip()
            events.append({'date': str(dd), 'title': title, 'venue': venue,
                           'url': um.group(1), 'names': [title], 'start': '',
                           'source': venue, 'hint': 'gig'})
            found += 1
        if not found:
            break
    seen, out = set(), []
    for e in events:
        k = (e['title'], e['date'])
        if k not in seen:
            seen.add(k)
            out.append(e)
    return out


def fetch_theo2():
    return _fetch_showtime('https://www.theo2.co.uk/events/venue/the-o2-arena',
                           'The O2 Arena', 'www.theo2.co.uk')


def fetch_ovo():
    return _fetch_showtime('https://www.ovoarena.co.uk/events',
                           'OVO Arena Wembley', 'www.ovoarena.co.uk')


WEMBLEY_DATE_RE = re.compile(r'(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d\d)')


def fetch_wembley():
    h = http_get('https://www.wembleystadium.com/events')
    events, seen = [], set()
    for b in h.split('fa-filter-content__item')[1:]:
        b = b[:5000]
        lm = re.search(r'href="(/events/[^"]+)"', b)
        txt = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', b))
        dm = WEMBLEY_DATE_RE.search(txt)
        if not (lm and dm):
            continue
        try:
            dd = date(int(dm.group(3)), MONTHS[dm.group(2).lower()[:3]], int(dm.group(1)))
        except ValueError:
            continue
        title = txt[dm.end():].split('Find Out More')[0]
        title = re.sub(r'^\s*(?:TBC|\d{2}:\d{2})\s*', '', title).strip()
        if not title or (title, str(dd)) in seen:
            continue
        seen.add((title, str(dd)))
        events.append({'date': str(dd), 'title': title, 'venue': 'Wembley Stadium',
                       'url': 'https://www.wembleystadium.com' + lm.group(1),
                       'names': [title], 'start': '', 'source': 'Wembley', 'hint': 'gig'})
    return events



def fetch_openair():
    """Regent's Park Open Air Theatre — summer gig strand (Doves, Bunnymen...)."""
    h = http_get('https://openairtheatre.com/whats-on')
    events, seen = [], set()
    for b in re.split(r'<article class="ProductionTeaser', h)[1:]:
        um = re.search(r'href="(https://openairtheatre\.com/production/[^"]+)"', b)
        dm = re.search(r'ProductionTeaser-content-dates">\s*(\d{1,2})\s+([A-Za-z]+)', b)
        tm = re.search(r'alt="[^"]*"[^>]*>.*?<h\d[^>]*>([^<]+)</h\d>', b, re.S) or \
             re.search(r'ProductionTeaser-content-title[^>]*>([^<]+)<', b)
        title = (tm.group(1).strip() if tm else
                 um.group(1).rstrip('/').rsplit('/', 1)[-1].replace('-', ' ').title() if um else '')
        if not (um and dm and title) or um.group(1) in seen:
            continue
        seen.add(um.group(1))
        mon = MONTHS.get(dm.group(2).lower()[:3], 0)
        if not mon:
            continue
        d = infer_year(int(dm.group(1)), mon)
        if not d:
            continue
        events.append({'date': str(d), 'title': title, 'venue': "Regent's Park Open Air Theatre",
                       'url': um.group(1), 'names': [title], 'start': '',
                       'source': 'OpenAir', 'hint': 'gig'})
    return events


def fetch_spiritland():
    html = http_get('https://spiritland.com/whats-on/')
    events = []
    for m in re.finditer(
            r'<p class="title"><a href="(https://spiritland\.com/events/[^"]+)">([^<]+)</a></p>\s*'
            r'<p class="time"><a[^>]*>(\d{2})/(\d{2})/(\d{4})\s+(\d{2}:\d{2})</a>', html):
        url, title, dd, mm, yyyy, start = m.groups()
        events.append({'date': f'{yyyy}-{mm}-{dd}', 'title': title.strip(),
                       'venue': "Spiritland King's Cross", 'url': url,
                       'names': [title.strip()], 'start': start,
                       'source': 'Spiritland', 'hint': 'dj'})
    return events


def fetch_bluenote():
    """Blue Note London (Covent Garden, opened Sept 2026). The what's-on page
    is client-rendered by Ticketweb's event-discovery plugin, but Yoast's
    tm_events sitemap lists every event page, and each page server-renders a
    <time> block plus a Ticketmaster URL carrying the full date
    (...-london-29-11-2026/event/...). Duplicate slugs (-2, -3...) are the
    early/late seatings of the same night — deduped by (title, date)."""
    try:
        xml = http_get('https://www.bluenotejazz.com/london/tm_events-sitemap.xml')
    except Exception:
        return []
    urls = re.findall(r'<loc>(https://www\.bluenotejazz\.com/london/tm-event/[^<]+)</loc>', xml)

    def one(u):
        """A run's every seating page renders the WHOLE run's group listing
        (all nights, both seatings) — collect every distinct TM date on the
        page; cross-page dupes collapse in the (title, date) dedupe below."""
        try:
            h = http_get(u)
        except Exception:
            return []
        tm = re.search(r'<title>([^<|]+)', h)
        if not tm:
            return []
        title = re.sub(r'&#?\w+;', lambda m: {'&amp;': '&', '&#039;': "'",
                       '&#8217;': '’'}.get(m.group(0), ' '), tm.group(1)).strip()
        names = bluenote_performers(h)
        if not names:
            return []
        dates = {f'{yyyy}-{mm}-{dd}' for dd, mm, yyyy in re.findall(
            r'ticketmaster\.[a-z.]+/[a-z0-9-]*?-(\d{2})-(\d{2})-(\d{4})/event/', h)}
        if not dates:
            dm = re.search(r"class='day'>(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s+"
                           r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})", h)
            if not dm:
                return []
            inferred = infer_year(int(dm.group(2)), MONTHS[dm.group(1).lower()])
            if not inferred:
                return []
            dates = {str(inferred)}
        st = re.search(r"class='time'>(\d{1,2}):(\d{2})\s*(AM|PM)", h)
        start = ''
        if st:
            hh = int(st.group(1)) % 12 + (12 if st.group(3) == 'PM' else 0)
            start = f'{hh:02d}:{st.group(2)}'
        return [{'date': d, 'title': title, 'venue': 'Blue Note London', 'url': u,
                 'names': names, 'lineup_verified': True, 'start': start,
                 'source': 'BlueNote', 'hint': 'gig'} for d in sorted(dates)]

    events, seen = [], set()
    with ThreadPoolExecutor(8) as ex:
        # the sitemap keeps past runs too (349 pages by Nov 2026), so a 200 cap hid most new shows
        for batch in ex.map(one, urls[:800]):
            for ev in batch:
                key = (ev['title'].lower(), ev['date'])
                if key in seen:
                    continue
                seen.add(key)
                events.append(ev)
    return events


# Each refresh feed and the `source` tags its saved matches carry, so a feed that comes
# back empty can keep its last good upcoming shows.
FEED_SOURCES = {'RA': {'RA'}, 'KOKO': {'KOKO'}, 'EartH': {'EartH'}, 'Jazz Cafe': {'JazzCafe'},
                'Roundhouse': {'The Roundhouse'}, 'Ally Pally': {'AllyPally'},
                'Barbican': {'Barbican'}, 'AMG/Live Nation': {'AMG'}, 'Apollo': {'Eventim Apollo'},
                'Spiritland': {'Spiritland'}, 'Blue Note': {'BlueNote'},
                "Ronnie Scott's": {'RonnieScotts', 'RonnieSongkick'},
                'The O2': {'The O2 Arena'}, 'OVO Arena': {'OVO Arena Wembley'},
                'Wembley Stadium': {'Wembley'}, 'Open Air Theatre': {'OpenAir'},
                'Ticketmaster': {'Ticketmaster'}}


AMG_SLUGS = {'O2 Academy Brixton': 'o2academybrixton',
             "O2 Shepherd's Bush Empire": 'o2shepherdsbushempire',
             'O2 Forum Kentish Town': 'o2forumkentishtown',
             'O2 Academy Islington': 'o2academyislington',
             'O2 Academy2 Islington': 'o2academyislington'}


def fetch_amg():
    """Live Nation / Academy Music Group London rooms via their site's own
    search API (found in their JS bundle; CityIds 102908 = London)."""
    events, page = [], 1
    while page <= 25:
        d = json.loads(http_get('https://www.academymusicgroup.com/__api/search/events'
                                f'?culture=en-GB&CityIds=102908&Page={page}'))
        docs = d.get('documents') or []
        if not docs:
            break
        for x in docs:
            vname = (x.get('venue') or {}).get('name') or ''
            slug = AMG_SLUGS.get(vname, '')
            url = ('https://www.academymusicgroup.com/' + slug + x['url']) if slug and x.get('url') \
                else 'https://www.academymusicgroup.com'
            names = [a.get('name', '') for a in x.get('lineup') or []]
            events.append({'date': (x.get('eventDate') or '')[:10], 'title': x.get('name', ''),
                           'venue': vname, 'url': url,
                           'names': [n for n in names if n],
                           'start': x.get('doorTime') or '', 'source': 'AMG', 'hint': 'gig', 'lineup_verified': True})
        if page * 20 >= (d.get('total') or 0):
            break
        page += 1
        time.sleep(0.3)
    return events


def fetch_apollo():
    html = http_get('https://www.eventimapollo.com/events')
    urls = sorted(set(re.findall(r'href="(/events/[a-z0-9-]+)"', html)))[:100]
    events = []
    with ThreadPoolExecutor(8) as ex:
        for ev in ex.map(lambda u: _detail_event('https://www.eventimapollo.com' + u,
                                                 'Eventim Apollo', 'gig'), urls):
            if ev:
                events.append(ev)
    return events


def fetch_ticketmaster(days):
    key = os.environ.get('TM_API_KEY')
    if not key:
        return []
    events, page = [], 0
    while page < 5:
        u = ('https://app.ticketmaster.com/discovery/v2/events.json?'
             f'apikey={key}&city=London&countryCode=GB&classificationName=music'
             f'&size=200&page={page}&sort=date,asc'
             f'&startDateTime={TODAY}T00:00:00Z'
             f'&endDateTime={TODAY + timedelta(days=min(days, 365))}T00:00:00Z')
        try:
            d = json.loads(http_get(u))
        except Exception as e:
            print(f'  TM page {page} failed: {e}', file=sys.stderr)
            break
        for e in (d.get('_embedded') or {}).get('events', []):
            venues = (e.get('_embedded') or {}).get('venues') or [{}]
            atts = (e.get('_embedded') or {}).get('attractions') or []
            events.append({'date': ((e.get('dates') or {}).get('start') or {}).get('localDate', ''),
                           'title': e.get('name', ''), 'venue': venues[0].get('name', ''),
                           'url': e.get('url', ''), 'names': [a.get('name', '') for a in atts],
                           'start': ((e.get('dates') or {}).get('start') or {}).get('localTime', '')[:5],
                           'source': 'Ticketmaster', 'hint': 'gig', 'lineup_verified': True,
                           'status': (e.get('dates') or {}).get('status', {}).get('code', '')})
        if page >= (d.get('page') or {}).get('totalPages', 1) - 1:
            break
        page += 1
        time.sleep(0.3)
    return events


# ---------- matching ----------

def clean_name(n):
    n = re.sub(r'\((?:dj set|live|full live band|band|solo|uk|album launch)[^)]*\)', '', n, flags=re.I)
    n = re.sub(r'\b(?:dj set|full live band)\b', '', n, flags=re.I)
    return n.strip(' -–—:')


# Ben's vetoes — artists that pass the rules but he doesn't want gigs for.
# Add names here as they come up.
EXCLUDE_ARTISTS = {normalize(n) for n in (
    'Bruno Mars', 'Jarreau Vandal', 'Church', 'Movement', 'MOVEMENT')}


def too_thin(r):
    """One-track artists need real engagement: 5+ plays ever, or a recent add
    that's actually been played. Kills 'who even is this' matches while keeping
    genuine one-edit artists (Hunee, Tim Reaper) and fresh finds."""
    return (r['tracks'] == 1 and r['plays'] < 5
            and not (r['max_da'] >= yyyymm_ago(6) and r['plays'] >= 1))


def match_event(ev, artists):
    hits = {}
    if not ev.get("lineup_verified") or is_cancelled(ev):
        return hits
    for raw in ev.get("names", []):
        norm = normalize(clean_name(raw))
        if not norm or norm in NAME_STOP or norm not in artists:
            continue
        r = artists[norm]
        if too_thin(r):
            continue
        if ' ' not in norm and r['tracks'] < 2 and r['plays'] < 10:
            continue
        hits[norm] = 'lineup'
    return hits


def drop_repeat_nights(matches):
    """The same night can arrive from RA and the venue's own feed under
    different titles and room names ("EartH" / "EartH Kitchen"). Keep the
    first row; a later one survives only if it adds an archive artist."""
    seen, kept = set(), []
    for m in matches:
        room = normalize(m['venue']).split(' ')[0]
        keys = {(r['name'], m['date'], room) for r in [m['artist']] + m['co']}
        if keys <= seen:
            continue
        seen |= keys
        kept.append(m)
    return kept


def classify(ev, title):
    """gig | dj | day"""
    hour = int(ev['start'][:2]) if re.match(r'\d\d:\d\d', ev.get('start') or '') else None
    if DAY_RE.search(title) or (hour is not None and 11 <= hour <= 16):
        return 'day'
    if ev.get('hint') in ('gig', 'dj'):
        return ev['hint']
    if re.search(r'\(live\)|\blive\b', title, re.I):
        return 'gig'
    v = ev['venue'].lower()
    if any(c in v for c in CLUB_VENUES):
        return 'dj'
    return 'dj' if ev['source'] == 'RA' else 'gig'


# ---------- render ----------

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def fmt_da(da):
    if not da or da >= 999999:
        return ''
    return date(da // 100, da % 100, 1).strftime('%b %Y')


TYPE_LABEL = {'gig': 'Live gig', 'dj': 'DJ night', 'day': 'Day party'}

# Ben's rooms (28 Nov 2026: "fav venues to be in place like blue note and jazz cafe"; his notes
# add Ronnie's and Ally Pally). Matched on the start of the normalised venue name, so RA's
# "Blue Note Jazz Club London" and the venue feed's "Blue Note London" are one room.
FAV_ROOMS = [('Blue Note', ('blue note',)), ("Ronnie Scott's", ('ronnie scott',)),
             ('Jazz Cafe', ('jazz cafe',)), ('Ally Pally', ('alexandra palace',)),
             ('EartH', ('earth',)), ('Barbican', ('barbican',))]


def group_gig_dates(matches):
    """Presentation only: one row per artist per night, so a show never appears twice. Every
    listing that night sits inside the row, whatever the venue is called (RA had Natasha Diggs's
    28 Nov fabric night as "fabric" and "Fabricxx"). Consecutive nights at one venue share a row.
    Every source row, identity and date stays intact."""
    by_artist = defaultdict(lambda: defaultdict(list))
    for match in matches:
        by_artist[match['artist']['name'].casefold()][match['date']].append(match)
    groups = []
    for nights in by_artist.values():
        run, place = [], None
        for day in sorted(nights):
            night = sorted(nights[day], key=lambda m: -m['score'])
            venues = {m['venue'].casefold() for m in night}
            here = next(iter(venues)) if len(venues) == 1 else None
            follows = run and date.fromisoformat(day) == date.fromisoformat(run[-1]['date']) + timedelta(days=1)
            if run and not (follows and here and here == place):
                groups.append(run)
                run = []
            run += night
            place = here if len(run) == len(night) or place == here else None
        if run:
            groups.append(run)
    return sorted(groups, key=lambda rows: (rows[0]['date'], -max(m['score'] for m in rows), rows[0]['artist']['name']))


_COVERS = {}


def load_covers():
    """One sleeve per archive artist, from art the archive already holds (sleeves.json and
    guest-art.json, the files the Full archive uses): the most played record that has one,
    preferring records where they are the lead artist. Reads local files only."""
    if HERE in _COVERS:
        return _COVERS[HERE]

    def read(name):
        try:
            return json.loads(Path(HERE, name).read_text(encoding='utf-8'))
        except (OSError, ValueError):
            return {}
    try:
        html = Path(HERE, 'index.html').read_text(encoding='utf-8')
        i = html.index('const DATA=[')
        data, _ = json.JSONDecoder().raw_decode(html[i + len('const DATA='):])
    except (OSError, ValueError):
        data = []
    sleeves, art, best = (read('sleeves.json') or {}).get('alb', {}), read('guest-art.json'), {}
    for t in data:
        parts = [p.strip() for p in str(t.get('a') or '').split(';') if p.strip()]
        if not parts:
            continue
        album = str(t.get('al') or '').strip()
        url = (sleeves.get(f'{parts[0]}|{album}'.lower()) or art.get(str(t.get('sid') or ''))
               or art.get(f'alb:{parts[0]}|{album}'.lower()))
        if not (isinstance(url, str) and url.startswith('https://')):
            continue
        for j, name in enumerate(parts):
            norm, rank = normalize(name), (j == 0, t.get('pc') or 0, t.get('n') or 0)
            if norm and (norm not in best or rank > best[norm][0]):
                best[norm] = (rank, url)
    _COVERS[HERE] = {norm: url for norm, (_, url) in best.items()}
    return _COVERS[HERE]


def render(matches, n_events, n_artists, sources_note, out, public=False, generated=None):
    matches = sorted(matches, key=lambda m: (m['date'], -m['score']))
    groups = group_gig_dates(matches)
    covers = load_covers()
    fresh_cut = str(TODAY - timedelta(days=7))
    upd = date.fromisoformat(generated or str(TODAY)).strftime('%-d %b %Y')
    venues = sorted({m['venue'] for m in matches if m['venue']}, key=str.lower)
    crates = sorted({m['artist']['crate'] for m in matches if m['artist']['crate'] and m['artist']['crate'].casefold() != 'uncategorized'},
                    key=lambda c: (-sum(1 for m in matches if m['artist']['crate'] == c), c))
    months = sorted({m['date'][:7] for m in matches})
    # Top picks (September layout): the three strongest artists playing in the next 30 days
    soon = [m for m in matches if m['date'] <= str(TODAY + timedelta(days=30))]
    picks, picked = [], set()
    for m in sorted(soon or matches, key=lambda m: -m['score']):
        if m['artist']['name'] not in picked:
            picked.add(m['artist']['name'])
            picks.append(m)
        if len(picks) == 3:
            break
    picks.sort(key=lambda m: (m['date'], -m['score']))

    def why(m):
        r = m['artist']
        bits = [f"{r['tracks']} archive track{'s' if r['tracks'] != 1 else ''}"]
        if not public and r['plays']:
            bits.append(f"{r['plays']} play{'s' if r['plays'] != 1 else ''}")
        if not public and r.get('p1'):
            bits.append(f"{r['p1']} this year")
        if r['crate'] and r['crate'].casefold() != 'uncategorized':
            bits.append(r['crate'])
        if not public and fmt_da(r.get('max_da')):
            bits.append('added ' + fmt_da(r['max_da']))
        return ' · '.join(bits)

    def source_text(m):
        def short(day):
            try:
                return date.fromisoformat(day).strftime('%-d %b')
            except (ValueError, TypeError):
                return ''
        if m.get('source') not in ('RonnieScotts', 'RonnieSongkick'):
            # a show kept from an earlier listing because its feed came back empty
            return (f"Listing from {short(m['retained_from'])} · awaiting a fresh listing"
                    if m.get('retained_from') else '')
        check = m.get('listing_check') or {}
        if m.get('retained_from'):
            text = ("Songkick listing " if m['source'] == 'RonnieSongkick' else "Venue line-up ") + short(m['retained_from'])
            if check.get('date'):
                text += ' · date also listed on Songkick ' + short(check['date'])
            else:
                text += ' · awaiting a fresh listing'
        elif m.get('source') == 'RonnieSongkick':
            text = 'Songkick listing · checked ' + short(m.get('checked_at'))
        else:
            text = 'Venue listing · checked ' + short(m.get('checked_at'))
        return text

    def member(m):
        r = m['artist']
        extras = ' '.join([x['name'] for x in m['co']] + [clean_name(x) for x in m['all_names']])
        return {'d': m['date'], 'key': f"{m['date']}|{r['name']}|{m['venue']}",
                'title': m['title'], 'artist': r['name'], 'v': m['venue'], 'url': m['url'],
                't': m['etype'], 'c': r['crate'], 'tracks': r['tracks'],
                'n': m['first_seen'] >= fresh_cut,
                's': f"{r['name']} {extras} {m['title']} {m['venue']}".lower(),
                'source': source_text(m)}

    def data_attrs(m):
        data = member(m)
        return ' '.join(f'data-{key}="{esc(str(data[key]))}"' for key in ['d', 'key', 'title', 'artist', 'v', 'url'])

    def cover(name, size):
        url = covers.get(normalize(name))
        initials = ''.join(w[0] for w in re.findall(r'[^\W_]+', name)[:2]).upper() or '♪'
        if url:
            big = url.replace('ab67616d00001e02', 'ab67616d0000b273') if size == 'cv-p' else url
            back = f' data-fallback="{esc(url)}"' if big != url else ''
            return f'<img class="cv {size}" src="{esc(big)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-initials="{esc(initials)}"{back}>'
        return f'<span class="cv cv-none {size}" aria-hidden="true">{esc(initials)}</span>'

    def venue_link(venue, cls):
        """Ben, 29 Nov 2026: click a venue to see what's on there. One of his rooms opens the
        whole room (RA's and the venue's own names together); any other venue opens itself."""
        nv = normalize(venue)
        room = next((label for label, keys in FAV_ROOMS if nv.startswith(keys)), '')
        href = f'?room={quote(room)}' if room else f'?v={quote(venue)}'
        room_attr = f' data-room="{esc(room)}"' if room else ''
        return (f'<a class="{cls} venue-link" href="{href}" data-venue="{esc(venue)}"{room_attr}'
                f' title="Everything on at {esc(room or venue)}">{esc(venue)}</a>')

    def artist_links(nm):
        return (f'<a class="a-link" href="index.html#find={quote(nm)}" onclick="try{{localStorage.setItem(\'gr_find\',this.dataset.a)}}catch(e){{}}" data-a="{esc(nm)}" title="See them in the archive">{esc(nm)}</a>'
                f'<a class="sp-link" href="https://open.spotify.com/search/{quote(nm)}" target="_blank" rel="noopener" title="Open in Spotify" aria-label="Open {esc(nm)} in Spotify"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5h7v7M12.5 3.5l-9 9"/></svg></a>')

    def date_details(m, multiple, which=''):
        d = date.fromisoformat(m['date'])
        names = ', '.join(clean_name(x) for x in m['all_names'])
        data = member(m)
        source = source_text(m)
        tag = f' · {which}' if which else ''
        return f'''<li class="gig-date-detail" {data_attrs(m)}>
  <p class="date-title">{d.strftime('%a %-d %b %Y')} · {esc(TYPE_LABEL[m['etype']])}{esc(tag)}</p>
  <p class="event-title">{esc(m['title'])}</p>
  {f'<p class="performers">Listed performers: {esc(names)}</p>' if names else ''}
  {f'<div class="source-check">{esc(source)}</div>' if source else ''}
  <div class="date-actions">{f'<button class="mini-action save-btn date-save" type="button" aria-label="Save {esc(data["artist"])} on {d.strftime("%-d %b")}" aria-pressed="false">Save date</button><a class="tix" href="{esc(m["url"])}" target="_blank" rel="noopener">Tickets for {d.strftime("%-d %b")}{esc(tag)}</a>' if multiple else ''}{f'<button class="mini-action cal-btn" type="button" aria-label="Add {esc(data["artist"])} on {d.strftime("%-d %b")} to calendar">+ Cal</button>' if multiple else ''}</div>
</li>'''

    def which(m, rows):
        """Name the listing when a night in this row has more than one."""
        if sum(1 for x in rows if x['date'] == m['date']) < 2:
            return ''
        if len({x['venue'].casefold() for x in rows if x['date'] == m['date']}) > 1:
            return m['venue']
        return m['title'] if len(m['title']) <= 40 else m['title'][:38].rstrip() + '…'

    def also_text(m):
        nm = normalize(m['artist']['name'])
        names = [x['name'] for x in m['co']] or [clean_name(a) for a in m['all_names'] if normalize(clean_name(a)) != nm]
        return 'with ' + ', '.join(names[:4]) if names else ''

    def also(m):
        text = also_text(m)
        return f'<span class="also">{esc(text)}</span>' if text else ''

    def badge_html(rows):
        h = ''.join(f'<span class="bdg bdg-{k}">{esc(lbl)}</span>' for k, lbl in badges(rows[0]['artist']))
        if any(m['first_seen'] >= fresh_cut for m in rows):
            h = '<span class="bdg bdg-just">New this week</span>' + h
        return h

    def card(m):
        nm = m['artist']['name']
        d = date.fromisoformat(m['date'])
        title = '' if normalize(m['title']) == normalize(nm) else f'<p class="pk-event">{esc(m["title"])}</p>'
        source = source_text(m)
        return f'''<article class="pick" {data_attrs(m)}>
  <div class="pk-art">{cover(nm, 'cv-p')}</div><p class="pk-stamp" aria-label="{d.strftime('%A %-d %B')}"><span class="pk-day">{d.day}</span><span class="pk-mon">{d.strftime('%b').upper()}</span><span class="pk-dow">{d.strftime('%a').upper()}</span></p>
  <div class="pk-body"><p class="pk-type">{esc(TYPE_LABEL[m['etype']])}</p><p class="pk-artist">{artist_links(nm)}</p><p class="pk-venue">{venue_link(m['venue'], 'pk-venue-link')}</p>
  {title}{also(m)}<div class="pk-badges">{badge_html([m])}</div>
  <p class="why">{esc(why(m))}</p>{f'<p class="source-check pk-src">{esc(source)}</p>' if source else ''}
  <div class="pk-actions"><button class="mini-action save-btn pick-save" type="button" aria-label="Save {esc(nm)} on {d.strftime('%-d %b')}" aria-pressed="false" title="Save">☆</button><button class="mini-action cal-btn" type="button" aria-label="Add {esc(nm)} on {d.strftime('%-d %b')} to calendar">+ Cal</button><a class="mini-action hear-link" href="index.html?hear={quote(nm)}">Hear five tracks</a><a class="tix tix-main" href="{esc(m['url'])}" target="_blank" rel="noopener">Tickets</a></div></div>
</article>'''

    def row(rows, index):
        first = rows[0]
        nm = first['artist']['name']
        items = [member(m) for m in rows]
        # A filter can change the leading listing in a grouped row. Carry only
        # its existing presentation fields; single listings never need a swap.
        if len(rows) > 1:
            for item, listing in zip(items, rows):
                item.update(also=also_text(listing), label=TYPE_LABEL[listing['etype']],
                            showTitle=normalize(listing['title']) != normalize(nm))
        payload = esc(json.dumps(items, ensure_ascii=False, separators=(',', ':')))
        sources = list(dict.fromkeys(x['source'] for x in items if x['source']))
        summary = sources[0] if len(sources) == 1 else 'Source dates vary · see each date below' if sources else ''
        d = date.fromisoformat(first['date'])
        dates = d.strftime('%-d %b')
        title = '' if normalize(first['title']) == normalize(nm) else f'<span class="ev-title">{esc(first["title"])}</span><span class="dot">·</span>'
        single = len(rows) == 1
        nights = len({m['date'] for m in rows})
        cue = 'Details ↓' if single else f'{len(rows)} listings ↓' if nights == 1 else 'More dates ↓'
        cal = f'<button class="mini-action cal-btn row-cal" type="button" aria-label="Add {esc(nm)} to calendar" title="Add to calendar">+ Cal</button>' if single else ''
        tix = f'<a class="tix" href="{esc(first["url"])}" target="_blank" rel="noopener">Tickets</a>' if single else f'<button class="tix dates-toggle" type="button" aria-label="Choose tickets for {esc(nm)}">Tickets</button>'
        return f'''<details class="row gig-row{'' if single else ' multi'}" data-members="{payload}" data-v="{esc(first['venue'])}" data-d="{first['date']}" data-mo="{first['date'][:7]}" data-key="{esc(items[0]['key'])}" data-artist="{esc(nm)}" data-tracks="{first['artist']['tracks']}">
  <summary class="gig-summary" aria-label="Details for {esc(nm)} at {esc(first['venue'])}">
    {cover(nm, 'cv-s')}
    <span class="r-main">
      <span class="r-artist"><span class="r-name">{artist_links(nm)}</span><span class="r-type">{esc(TYPE_LABEL[first['etype']])}</span>{badge_html(rows)}</span>{also(first)}
      <span class="r-sub">{title}{venue_link(first['venue'], 'r-venue')}<span class="date-range">{dates}</span></span>
      <span class="why" title="{esc(why(first))}">{esc(why(first))}<span class="detail-cue" aria-hidden="true">{cue}</span></span>
      <span class="source-summary">{esc(summary)}</span>
    </span>
    <span class="row-actions"><button class="mini-action save-btn group-save" type="button" aria-label="Save {esc(nm)}" aria-pressed="false" title="Save">☆</button>{cal}<a class="mini-action hear-link" href="index.html?hear={quote(nm)}">Hear five tracks</a>{tix}</span>
  </summary>
  <div class="gig-expanded"><ul class="date-details">{''.join(date_details(m, not single, which(m, rows)) for m in rows)}</ul></div>
</details>'''

    def month_rows():
        """Each date printed once, with that day's shows under it. Every date any listing has
        gets a (possibly empty) day, so the page can move a multi-night row under its first
        date still showing when filters narrow it."""
        firsts = defaultdict(list)
        for i, rows in enumerate(groups):
            firsts[rows[0]['date']].append(row(rows, i))
        out, last = [], None
        for day in sorted({m['date'] for m in matches}):
            ym = day[:7]
            if ym != last:
                n = sum(1 for g in groups if g[0]['date'][:7] == ym)
                out.append(f'<h2 class="mh" data-mo="{ym}">{date.fromisoformat(ym + "-01").strftime("%B %Y")} <span class="mh-n">{n}</span></h2>')
                last = ym
            d = date.fromisoformat(day)
            out.append(f'<section class="day" data-d="{day}" data-mo="{ym}"{"" if firsts[day] else " hidden"}>'
                       f'<h3 class="dh"><span class="dh-rel"></span><span class="dh-dow">{d.strftime("%a")}</span> '
                       f'<span class="dh-day">{d.day}</span> <span class="dh-mon">{d.strftime("%b")}</span></h3>'
                       f'<div class="day-rows">{"".join(firsts[day])}</div></section>')
        return '\n'.join(out)

    def rooms_html():
        tiles = []
        for label, keys in FAV_ROOMS:
            here = [m for m in matches if normalize(m['venue']).startswith(keys)]
            if not here:
                continue
            names = sorted({m['venue'] for m in here})
            first = here[0]
            arts = list(dict.fromkeys(m['artist']['name'] for m in here))[:4]
            mosaic = ''.join(cover(a, 'cv-m') for a in arts) + '<span class="cv cv-none cv-m"></span>' * (4 - len(arts))
            nxt = date.fromisoformat(first['date']).strftime('%a %-d %b')
            tiles.append(f'<button class="room" type="button" data-room="{esc(label)}" data-names="{esc(json.dumps(names, ensure_ascii=False))}" aria-pressed="false">'
                         f'<span class="room-art" aria-hidden="true">{mosaic}</span><span class="room-t"><b>{esc(label)}</b>'
                         f'<span class="room-n">{len(here)} show{"s" if len(here) != 1 else ""}</span>'
                         f'<span class="room-next">Next: {nxt} · {esc(first["artist"]["name"])}</span></span></button>')
        return (f'<section id="rooms-w" aria-labelledby="rooms-h"><h2 class="eyebrow" id="rooms-h">Your rooms</h2><div class="rooms">{"".join(tiles)}</div></section>'
                if tiles else '')

    month_chips = ''.join(f'<button class="fc fc-mo" data-mo="{ym}" type="button">{date.fromisoformat(ym + "-01").strftime("%b")}{" ’" + ym[2:4] if ym[:4] != str(TODAY.year) else ""}</button>' for ym in months)
    crate_chips = ''.join(f'<button class="fc fc-c" data-c="{esc(c)}" type="button">{esc(c)}</button>' for c in crates)
    venue_opts = '<option value="">All venues</option>' + ''.join(f'<option value="{esc(v)}">{esc(v)}</option>' for v in venues)
    picks_html = (f'<section id="picks-w" aria-labelledby="picks-h"><h2 class="eyebrow" id="picks-h">Top picks</h2><div class="picks">{"".join(card(m) for m in picks)}</div></section>'
                  if picks else '')
    html = r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gig Radar — DJ Archive</title><meta name="description" content="Upcoming London gigs and DJ nights matched to confirmed performers in the DJ Archive.">
<link rel="canonical" href="https://benmpolak.github.io/dj-archive/__PAGE__"><link rel="icon" href="assets/dj-archive-logo.svg" type="image/svg+xml">
<meta name="theme-color" content="#000000">
<script type="speculationrules">{"prerender":[{"source":"list","urls":["index.html","index.html?view=records"],"eagerness":"moderate"}]}</script>
<meta property="og:title" content="Gig Radar — DJ Archive"><meta property="og:description" content="London shows matched to 14 years of music collected by ear."><meta property="og:type" content="website"><meta property="og:url" content="https://benmpolak.github.io/dj-archive/__PAGE__"><meta property="og:image" content="https://benmpolak.github.io/dj-archive/assets/gig-radar-social.png"><meta name="twitter:card" content="summary_large_image">
<style>
/* Gig Radar: September's layout (Top picks, filters behind their button, every show listed) in the archive's
   black library look. Green means playing only, and nothing plays on this page, so there is
   none; "on" is white with black text. Mono numerals, covers, dotted-underline links.
   Self-contained: no shared stylesheet. The nav matches the archive and Discover. */
:root{--bg:#000;--surface:#121212;--elev:#181818;--elev2:#242424;--chip:#1f1f1f;--line:#262626;--line2:#3a3a3a;--rule:#1a1a1a;--text:#fff;--sub:#b3b3b3;--mute:#8c8c8c;--green:#1ed760;--onbg:#2a2a2a;--sans:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;--num:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}html{background:var(--bg);color-scheme:dark}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--sans);font-size:14px;line-height:1.45;padding-bottom:64px;-webkit-font-smoothing:antialiased}
p{margin:0}
.visually-hidden{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
.gig-radar .wrap,.gig-radar .f-inner{max-width:none;margin:0;padding:0 max(24px,(100% - 1160px)/2)}
.gig-radar button:focus-visible,.gig-radar a:focus-visible,.gig-radar input:focus-visible,.gig-radar select:focus-visible,.gig-radar summary:focus-visible{outline:2px solid #fff;outline-offset:2px}
/* the shared top bar, measured off the archive's Discover page so it sits in the same place and holds
   still while pages cross-fade: brand left, links right, 31px link boxes, white 2px mark on the current page */
@font-face{font-family:Doto;src:url('fonts/doto.ttf') format('truetype');font-display:swap;font-weight:100 900}
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:.18s}
:root{--nav-h:52px;--bar-h:63px}
.music-nav{position:sticky;top:0;z-index:22;display:flex;align-items:center;gap:8px;height:52px;box-sizing:border-box;padding:0 max(24px,(100% - 1160px)/2);background:#000;border-bottom:1px solid #1c1c1c;overflow-x:auto;white-space:nowrap;scrollbar-width:none;view-transition-name:music-nav}
.music-nav::-webkit-scrollbar{display:none}
.music-nav a{display:inline-flex;align-items:center;flex-shrink:0;height:31px;padding:0 10px;color:#b3b3b3;text-decoration:none;font:600 13px var(--sans)}
.music-nav a:hover{color:#fff}
.music-nav a[aria-current]{color:#fff;box-shadow:inset 0 -2px 0 #fff}
.music-nav a[hidden]{display:none}
.music-nav .music-brand{color:#fff;font:850 19px Doto,ui-monospace,monospace;letter-spacing:-.05em;padding-left:0;margin-right:auto}
@media(max-width:768px){:root{--nav-h:56px}.music-nav{height:56px;padding:0 10px;gap:0}.music-nav .music-brand{display:none}.music-nav a{height:44px;padding:0 8px}}
/* phones: the same five items as the archive and the Dial, all in view; Saved joins them only where there is room */
@media(max-width:439px){.music-nav #nav-saved{display:none}}
@media(max-width:359px){.music-nav{padding:0 8.5px}.music-nav a{padding:0 5.5px;font-size:12px}}
@media(min-width:769px) and (max-width:900px){:root{--nav-h:68px}.music-nav{height:auto;min-height:62px;padding:10px 22px}.music-nav a{height:auto;padding:10px 14px;font-size:14px;font-weight:500;line-height:1.4}.music-nav .music-brand{line-height:1.4;padding:10px 14px 10px 0}}
.gig-radar header.hero{background:#000;padding:24px 0 20px}
.gig-radar .hero-in{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;column-gap:48px}
.gig-radar h1{margin:0;font:850 52px/54.6px Doto,ui-monospace,monospace;letter-spacing:-.06em;color:#fff;white-space:nowrap}
.gig-radar .sub{margin:0;padding-top:13px;text-align:right;font:400 10px var(--sans);letter-spacing:.9px;text-transform:uppercase;color:#7c7c7c}
.gig-radar .sub a{color:#fff;text-decoration:underline;text-underline-offset:3px}
.gig-radar .foot a{color:var(--text);text-decoration:underline dotted;text-decoration-color:rgba(255,255,255,.4);text-underline-offset:3px}
.gig-radar .filters{position:sticky;top:var(--nav-h);z-index:20;background:#000;border-bottom:1px solid var(--rule)}
.gig-radar .f-inner{position:relative}
.gig-radar .f-primary{display:flex;align-items:center;gap:8px;min-height:62px;overflow-x:auto;scrollbar-width:none;white-space:nowrap}
.gig-radar .f-primary::-webkit-scrollbar{display:none}
.gig-radar .mobile-search{display:none}
.gig-radar .search-field{flex:1;min-width:200px;position:relative}
.gig-radar .compact-label{display:none}
.gig-radar #q{width:100%;min-width:0;height:45px;background:#121212;border:1px solid #333;border-radius:3px;padding:0 13px;color:#fff;font:400 14px var(--sans)}
.gig-radar #q::placeholder{color:#8a8a8a}
.gig-radar #q:hover{border-color:#4a4a4a}.gig-radar #q:focus{outline:none;border-color:#fff}
.gig-radar .fc,.gig-radar #venue{min-height:36px;flex-shrink:0;background:var(--chip);border:0;border-radius:999px;padding:7px 14px;color:var(--text);font:inherit;font-size:13px;font-weight:600;line-height:1.5;cursor:pointer}
.gig-radar .fc:hover,.gig-radar #venue:hover{background:#2a2a2a}
.gig-radar .fc.on,.gig-radar .fc.on:hover{background:#fff;color:#000}
.gig-radar #venue{appearance:none;-webkit-appearance:none;min-width:0;max-width:340px;flex:0 1 340px;padding-right:34px;background:var(--chip) no-repeat right 14px center/10px url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23b3b3b3' stroke-width='1.6'/%3E%3C/svg%3E")}
.gig-radar .filter-more{position:absolute;left:0;right:0;top:100%;background:var(--elev);border:0;border-bottom:1px solid var(--line);border-radius:0 0 10px 10px;padding:16px;max-height:65vh;overflow-y:auto;box-shadow:0 16px 30px rgba(0,0,0,.6);display:flex;flex-direction:column;gap:12px}
.gig-radar .filter-more[hidden]{display:none!important}
.gig-radar .f-line{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.gig-radar .f-label{min-width:52px;color:var(--mute);font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
.gig-radar .filter-actions{border-top:1px solid var(--line);padding-top:12px}
.gig-radar .filter-actions .fc,.gig-radar .filter-summary .fc{background:transparent;box-shadow:inset 0 0 0 1px var(--line2)}
.gig-radar .filter-actions .fc:hover,.gig-radar .filter-summary .fc:hover{box-shadow:inset 0 0 0 1px #fff}
.gig-radar #filters-close{margin-left:auto}
.gig-radar .filter-summary .fc[hidden]{display:none}
.gig-radar .filter-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:40px;padding:6px 0}
.gig-radar #result-count{color:var(--sub);font:12px var(--num)}
@media(min-width:900px){.gig-radar .filter-more.inline{position:static;scroll-margin-top:calc(var(--nav-h) + var(--bar-h));flex-direction:row;flex-wrap:wrap;align-items:flex-start;column-gap:32px;row-gap:10px;background:transparent;border:0;border-bottom:1px solid var(--rule);border-radius:0;box-shadow:none;padding:16px 0;max-height:none!important}.gig-radar .filter-more.inline .f-line{flex:1 1 100%}.gig-radar .filter-more.inline .f-line.f-venue,.gig-radar .filter-more.inline .f-line.f-type{flex:0 1 auto}.gig-radar .filter-more.inline .f-line.f-crate{flex:1 1 560px}.gig-radar .filter-more.inline .filter-actions{flex:0 0 auto;border:0;padding:0;margin-left:auto}.gig-radar .filter-more.inline .f-venue{flex-wrap:nowrap}.gig-radar .filter-more.inline #venue{flex:0 0 240px;width:240px}.gig-radar .filter-more.inline #filters-close{display:none}.gig-radar .fc,.gig-radar #venue{min-height:34px;padding-top:6px;padding-bottom:6px}}
.gig-radar .eyebrow{margin:22px 0 12px;font-size:22px;font-weight:800;letter-spacing:-.02em}
.gig-radar .picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.gig-radar .pick{display:flex;flex-direction:column;background:#000;border:1px solid var(--line);border-radius:4px;overflow:hidden;transition:border-color .15s}
.gig-radar .pk-art{position:relative;aspect-ratio:1/1;background:#111}
.gig-radar .cv-p{width:100%;height:100%;border-radius:0;box-shadow:none}.gig-radar .cv-p.cv-none{font-size:64px;color:#4a4a4a}
.gig-radar .pk-stamp{display:grid;grid-template-columns:auto auto;justify-content:start;column-gap:9px;align-items:end;margin:0;padding:14px 16px 0;font-family:var(--num)}
.gig-radar .pk-day{grid-row:1/3;font:700 52px/.82 var(--num);letter-spacing:-.05em;color:#fff}
.gig-radar .pk-mon{font:700 15px/1 var(--num);letter-spacing:.06em;color:#fff}
.gig-radar .pk-dow{font:600 11px/1.2 var(--num);letter-spacing:.08em;color:var(--sub)}
.gig-radar .pk-body{display:flex;flex-direction:column;gap:8px;flex:1;padding:14px 16px 16px}
.gig-radar .pk-type{font:600 11px var(--num);letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.gig-radar .pick:hover{border-color:var(--line2)}
.gig-radar .pick[hidden]{display:none}
.gig-radar .pk-artist{font-size:22px;font-weight:800;line-height:1.15;letter-spacing:-.02em}
.gig-radar .pk-venue{color:var(--sub);font-size:14px;margin-top:-4px}
.gig-radar .pk-event{color:#dedede;font-size:13px;line-height:1.4}
.gig-radar .pick .also{display:block;margin:0;font-size:12px}
.gig-radar .pk-badges{display:flex;flex-wrap:wrap;gap:6px}.gig-radar .pk-badges:empty{display:none}
.gig-radar .pk-actions{display:flex;gap:6px;flex-wrap:nowrap;margin-top:auto;padding-top:6px}.gig-radar .pk-actions .mini-action,.gig-radar .pk-actions .tix{padding-left:11px;padding-right:11px}.gig-radar .pk-actions .pick-save{padding:0}.gig-radar .pk-actions .tix-main{margin-left:auto}
.gig-radar .cv{flex-shrink:0;display:block;object-fit:cover;background:#1f1f1f;border-radius:4px;box-shadow:0 4px 16px rgba(0,0,0,.55)}
.gig-radar .cv-s{width:48px;height:48px;box-shadow:none}.gig-radar .cv-m{width:30px;height:30px;border-radius:2px;box-shadow:none;font-size:9px}
.gig-radar .rooms{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.gig-radar .room{display:flex;align-items:center;gap:12px;min-width:0;padding:10px 12px 10px 10px;background:#000;border:1px solid var(--line);border-radius:4px;color:var(--text);font:inherit;text-align:left;cursor:pointer;transition:border-color .12s}
.gig-radar .room:hover{border-color:var(--line2)}.gig-radar .room[aria-pressed="true"]{border-color:#fff;box-shadow:inset 0 0 0 1px #fff}.gig-radar .room[hidden]{display:none}
.gig-radar .room-art{display:grid;grid-template-columns:repeat(2,30px);gap:2px;flex-shrink:0}
.gig-radar .room-t{display:flex;flex-direction:column;gap:1px;min-width:0}
.gig-radar .room-t b{font-size:16px;font-weight:800;letter-spacing:-.01em}
.gig-radar .room-n{font:12px var(--num);color:var(--sub)}
.gig-radar .room-next{font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gig-radar .day{display:grid;grid-template-columns:76px minmax(0,1fr);column-gap:20px;border-bottom:1px solid var(--rule)}
.gig-radar .day[hidden]{display:none}
.gig-radar .dh{position:sticky;top:calc(var(--nav-h) + var(--bar-h) + 14px);align-self:start;margin:0;padding:12px 0 12px;display:flex;flex-direction:column;font:600 11px/1.25 var(--num);letter-spacing:.08em;text-transform:uppercase;color:var(--sub)}
.gig-radar .dh-rel{color:var(--text)}.gig-radar .dh-rel:empty{display:none}
.gig-radar .dh-day{font:700 30px/1 var(--num);letter-spacing:-.04em;color:var(--text);margin:2px 0}
.gig-radar .day-rows{min-width:0}
.gig-radar .day-rows .row.gig-row:last-child{border-bottom:0}
.gig-radar .cv-none{display:inline-flex;align-items:center;justify-content:center;color:#6f6f6f;font:700 13px var(--num);letter-spacing:.04em;background:linear-gradient(135deg,#262626,#161616)}

.gig-radar .mh{display:flex;align-items:baseline;gap:10px;margin:34px 0 6px;padding:0 0 10px;border-bottom:1px solid var(--line);font-size:22px;font-weight:800;letter-spacing:-.02em}
.gig-radar .mh-n{color:var(--mute);font:500 12px var(--num);letter-spacing:0}
.gig-radar .gig-summary::-webkit-details-marker{display:none}
.gig-radar .row.gig-row{display:block;margin:0 -10px;padding:10px;border-radius:0;border-bottom:1px solid var(--rule);transition:background .1s}
.gig-radar .row.gig-row:hover,.gig-radar .row.gig-row[open]{background:var(--elev)}
.gig-radar .gig-summary{display:flex;gap:14px;align-items:flex-start;list-style:none;cursor:pointer}.gig-radar .gig-summary .cv-s{margin-top:2px}.gig-radar .row-actions{align-self:center}
.gig-radar .r-main{flex:1;min-width:0;display:block}
.gig-radar .r-artist{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-weight:700;font-size:15px;line-height:1.5}.gig-radar .r-name{display:inline-flex;align-items:center;gap:8px}
.gig-radar .a-link{color:var(--text);text-decoration:underline dotted;text-decoration-color:rgba(255,255,255,.3);text-decoration-thickness:1px;text-underline-offset:4px}
.gig-radar .a-link:hover{text-decoration-style:solid;text-decoration-color:#fff}
.gig-radar .sp-link{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:24px;height:24px;border-radius:50%;background:transparent;border:1px solid var(--line2);color:#fff;transition:border-color .12s}
.gig-radar .pk-artist{display:flex;align-items:center;gap:10px}.gig-radar .pk-artist .sp-link{width:28px;height:28px}
.gig-radar .sp-link svg{width:10px;height:10px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.gig-radar .sp-link:hover{border-color:#fff}
.gig-radar .r-type{white-space:nowrap;font:600 10px var(--num);text-transform:uppercase;letter-spacing:.08em;color:var(--sub);border:1px solid var(--line2);border-radius:4px;padding:1px 6px}
.gig-radar .also{display:block;color:var(--sub);font-weight:400;font-size:13px;line-height:1.4;margin:1px 0 0}
.gig-radar .bdg{white-space:nowrap;display:inline-block;font:600 10px var(--num);letter-spacing:.06em;text-transform:uppercase;border:1px solid;border-radius:4px;padding:1px 6px}
.gig-radar .bdg-just{color:#fff;border-color:var(--line2)}
.gig-radar .bdg-new{color:#f0c75e;border-color:rgba(240,199,94,.4)}
.gig-radar .bdg-hot{color:#ff8a8a;border-color:rgba(255,138,138,.4)}
.gig-radar .bdg-heavy{color:#e8a35e;border-color:rgba(232,163,94,.4)}
.gig-radar .bdg-deep{color:#7fb7d9;border-color:rgba(127,183,217,.4)}
.gig-radar .r-sub{display:block;color:var(--sub);font-size:13px;margin-top:1px;line-height:1.4}
.gig-radar .venue-link{color:inherit;text-decoration:underline dotted;text-decoration-color:rgba(255,255,255,.3);text-decoration-thickness:1px;text-underline-offset:3px}
.gig-radar .venue-link:hover{color:#fff;text-decoration-style:solid;text-decoration-color:#fff}
.gig-radar .venue-view{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin:20px 0 4px}
.gig-radar .venue-view[hidden]{display:none}
.gig-radar .venue-back{min-height:34px;padding:6px 14px;border:1px solid var(--line2);border-radius:999px;background:transparent;color:#fff;font:700 13px var(--sans);cursor:pointer}
.gig-radar .venue-back:hover{border-color:#fff}
.gig-radar .venue-name{flex-basis:100%;margin:0;font:800 30px/1.1 var(--sans);letter-spacing:-.02em}
.gig-radar .venue-meta{margin:-4px 0 0;flex-basis:100%;color:var(--sub);font:12px var(--num)}
.gig-radar .ev-title{color:#dedede}.gig-radar .dot{margin:0 6px;color:var(--mute)}
.gig-radar .date-range{display:none}.gig-radar .gig-row.multi .date-range{display:inline;color:var(--text);font:600 12px var(--num);margin-left:8px}
.gig-radar .why{display:block;margin-top:2px;color:var(--mute);font-size:12px;line-height:1.5}
.gig-radar .source-summary,.gig-radar .source-check{display:block;color:var(--mute);font-size:11px;line-height:1.5}
.gig-radar .source-summary:empty{display:none}
.gig-radar .detail-cue{display:inline;margin-left:10px;font-size:11px;color:var(--mute);white-space:nowrap}
.gig-radar details[open] .detail-cue{font-size:0}.gig-radar details[open] .detail-cue:after{content:'Less ↑';font-size:11px}
.gig-radar .row-actions{display:flex;gap:6px;align-items:center;flex-shrink:0}
.gig-radar .mini-action,.gig-radar .tix{display:inline-flex;align-items:center;justify-content:center;min-height:34px;min-width:34px;padding:6px 13px;border:1px solid var(--line2);border-radius:999px;background:transparent;color:var(--text);font:inherit;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;cursor:pointer;transition:border-color .12s,transform .12s}
.gig-radar .mini-action:hover{border-color:#fff}
.gig-radar .tix{border-color:#fff}.gig-radar .tix:hover{transform:scale(1.04)}
.gig-radar .tix-main{background:#fff;color:#000}
.gig-radar .group-save,.gig-radar .pick-save{width:34px;padding:0;font-size:16px;font-weight:400}
.gig-radar .save-btn.saved{color:#fff;border-color:#fff}
.gig-radar .gig-expanded{margin:10px 0 2px 62px;padding:4px 0;border-top:1px solid var(--line)}
.gig-radar .performers{font-size:12px;line-height:1.5;color:var(--sub);margin:8px 0}
.gig-radar .date-details{padding:0;margin:4px 0 0;list-style:none}
.gig-radar .gig-date-detail{padding:12px 0;border-top:1px solid var(--rule)}
.gig-radar .gig-date-detail:first-child{border-top:0}
.gig-radar .gig-date-detail[hidden]{display:none}
.gig-radar .date-title{font:600 12px var(--num);color:var(--text);margin:0 0 6px}
.gig-radar .event-title{margin:0 0 6px;font-size:14px;line-height:1.4}
.gig-radar .gig-date-detail .source-check{margin:6px 0 10px}
.gig-radar .date-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.gig-radar #none{display:none;color:var(--sub);font-size:14px;padding:30px 0}
.gig-radar .foot{color:var(--mute);font-size:12px;line-height:1.7;margin:36px 0 0;padding:18px 0 0;border-top:1px solid var(--rule)}
.gig-radar .scrim{position:fixed;inset:0;z-index:19;background:rgba(0,0,0,.7)}.gig-radar .scrim[hidden]{display:none}
@media(max-width:899px){.gig-radar .picks,.gig-radar .rooms{grid-template-columns:repeat(3,minmax(250px,1fr));overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin:0 -24px;padding:0 24px 4px}.gig-radar .picks,.gig-radar .rooms{scroll-padding-inline:24px}.gig-radar .pick,.gig-radar .room{scroll-snap-align:start}.gig-radar .rooms{grid-template-columns:repeat(6,minmax(230px,1fr))}}
@media(max-width:700px){.gig-radar .hero-in{display:block}.gig-radar h1{margin-bottom:8px}.gig-radar .sub{padding-top:0;text-align:left;line-height:16px}.gig-radar .gig-summary{flex-wrap:wrap;gap:10px 12px}.gig-radar .r-main{flex:1 1 calc(100% - 62px)}.gig-radar .row-actions{width:100%;justify-content:flex-start;padding-left:0}.gig-radar .mini-action,.gig-radar .tix{min-height:36px}.gig-radar .group-save,.gig-radar .pick-save{width:36px}.gig-radar .gig-expanded{margin-left:0}.gig-radar .day{display:block}.gig-radar .dh{position:sticky;top:calc(var(--nav-h) + var(--bar-h));z-index:5;flex-direction:row;align-items:baseline;gap:8px;padding:12px 0 8px;background:#000;border-bottom:1px solid var(--rule)}.gig-radar .dh-day{font-size:20px;margin:0}.gig-radar .dh-rel:not(:empty):after{content:" ·";color:var(--mute)}}
@media(max-width:560px){:root{--bar-h:57px}.gig-radar .wrap,.gig-radar .f-inner{padding:0 18px}.gig-radar #q{height:48px;font-size:16px}.gig-radar header.hero{padding:20px 0 14px}.gig-radar .mobile-search{display:block;padding-top:4px;padding-bottom:6px}.gig-radar .search-field{min-width:0}.gig-radar .f-primary{gap:6px;min-height:56px}.gig-radar .f-primary .fc{padding-left:10px;padding-right:10px}.gig-radar .picks,.gig-radar .rooms{display:flex;margin:0 -18px;padding:0 18px 4px;gap:10px;scroll-padding-inline:18px}.gig-radar .pk-stamp{padding:12px 14px 0}.gig-radar .pick{flex:0 0 90%}.gig-radar .room{flex:0 0 76%}.gig-radar .pk-body{padding:12px 14px 14px}.gig-radar .pk-actions .mini-action{padding:6px 9px}.gig-radar .pk-actions .pick-save{padding:0}.gig-radar .row.gig-row{margin:0 -8px;padding:10px 8px}.gig-radar .cv-s{width:44px;height:44px}.gig-radar .r-main{flex-basis:calc(100% - 56px)}.gig-radar .mh{font-size:20px}}
@media(max-width:360px){.gig-radar .row-actions{flex-wrap:wrap}.gig-radar .row-actions>*{flex-shrink:0}}
/* the short labels also step in when Filters carries its count, so the number is never cut off */
@media(max-width:380px){.gig-radar .f-primary .full-label{display:none}.gig-radar .f-primary .compact-label{display:inline}}
@media(max-width:430px){.gig-radar .f-primary.counted .full-label{display:none}.gig-radar .f-primary.counted .compact-label{display:inline}}
@media(max-width:350px){.gig-radar .f-primary.counted{gap:4px}.gig-radar .f-primary.counted .fc{padding-left:7px;padding-right:7px}}
</style>
<script>
// Image errors do not bubble. Listen before the first poster loads, then
// use the existing typographic cover if neither size is available.
document.addEventListener('error',function(event){
  const img=event.target;
  if(!(img instanceof HTMLImageElement)||!img.hasAttribute('data-initials'))return;
  const next=img.dataset.fallback;
  if(next){delete img.dataset.fallback;img.src=next;return;}
  const tile=document.createElement('span');
  tile.className=img.className+' cv-none';
  tile.setAttribute('aria-hidden','true');
  tile.textContent=img.dataset.initials;
  img.replaceWith(tile);
},true);
</script></head><body class="gig-radar">
<nav class="music-nav" aria-label="Music"><a class="music-brand" href="index.html">DJ Archive</a><a href="index.html">Discover</a><a href="index.html?view=records">Full archive</a><a href="index.html?view=records#room=contents:all">All tools</a><a href="gigs.html" aria-current="page">Gigs</a><a href="index.html?view=saved" id="nav-saved" hidden>Saved</a><a href="https://the-dial-listen.benmpolak.workers.dev/">The Dial</a></nav>
<header class="hero"><div class="wrap hero-in"><h1>Gig Radar</h1><p class="sub">London shows matched to the archive · __NEWCOUNT__ new this week · updated __UPDATED____SHARE__</p></div></header>
<div class="mobile-search wrap" id="mobile-search"></div>
<div class="filters"><div class="f-inner"><div class="f-primary"><div class="search-field"><label class="visually-hidden" for="q">Search gigs</label><input id="q" type="search" placeholder="Artist, event, venue…" autocomplete="off"></div><button class="fc fc-range" data-range="weekend" type="button" aria-label="This weekend"><span class="full-label">This weekend</span><span class="compact-label" aria-hidden="true">Weekend</span></button><button class="fc fc-range" data-range="30" type="button" aria-label="Next 30 days"><span class="full-label">Next 30 days</span><span class="compact-label" aria-hidden="true">30 days</span></button><button class="fc" id="fsaved" type="button">Saved</button><button class="fc" id="filters-toggle" type="button" aria-expanded="false" aria-controls="filter-more">Filters</button></div>
<div class="filter-more" id="filter-more" hidden><div class="f-line f-months"><span class="f-label">Month</span>__MONTHS__</div><div class="f-line f-venue"><label class="f-label" for="venue">Venue</label><select id="venue">__VENUES__</select></div><div class="f-line f-type"><span class="f-label">Type</span><button class="fc fc-t" data-t="gig" type="button">Live gigs</button><button class="fc fc-t" data-t="dj" type="button">DJ nights</button><button class="fc fc-t" data-t="day" type="button">Day parties</button><button class="fc" id="fnew" type="button">New this week</button><button class="fc" id="fstrong" type="button">3+ archive tracks</button></div><div class="f-line f-crate"><span class="f-label">Crate</span>__CRATES__</div><div class="f-line filter-actions"><button class="fc" id="copy-link" type="button">Copy link</button><button class="fc" id="clear" type="button">Clear filters</button><button class="fc" id="filters-close" type="button">Done</button></div></div></div></div>
<div class="scrim" id="scrim" hidden></div>
<main class="wrap"><div class="venue-view" id="venue-view" hidden><button class="venue-back" id="venue-back" type="button">← All gigs</button><h2 class="venue-name" id="venue-name"></h2><p class="venue-meta" id="venue-meta"></p></div><div class="filter-summary"><span id="result-count" role="status" aria-live="polite"></span><button class="fc" id="clear-shown" type="button" hidden>Clear filters</button></div>__PICKS____ROOMS__<div id="gig-list">__ROWS__</div><p id="none">Nothing matches those filters.</p><div class="foot">Matched from __EVENTS__ London listings against __ARTISTS__ archive artists · updated __UPDATED__.<br>__SOURCES__<br>Chosen by ear. Matched against confirmed performers.</div></main>
<script>
(function(){
'use strict';
function stackBars(){var r=document.documentElement.style,n=document.querySelector('.music-nav'),f=document.querySelector('.filters');if(n)r.setProperty('--nav-h',n.offsetHeight+'px');if(f)r.setProperty('--bar-h',f.offsetHeight+'px')}
window.addEventListener('resize',stackBars);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(stackBars);
function paintSaved(){var a=document.getElementById('nav-saved'),n=0;try{var st=JSON.parse(localStorage.getItem('dj_music_home_v1')||'null');n=st&&Array.isArray(st.selections)?st.selections.length:0}catch(e){}a.hidden=!n;a.textContent=n?'Saved '+n:'Saved'}
paintSaved();window.addEventListener('storage',function(e){if(e.key==='dj_music_home_v1')paintSaved()});window.addEventListener('pageshow',paintSaved);
var phone=matchMedia('(max-width:560px)'),wide=matchMedia('(min-width:900px)'),searchField=document.querySelector('.search-field'),primary=document.querySelector('.f-primary');
function placeSearch(){if(phone.matches)document.getElementById('mobile-search').appendChild(searchField);else primary.insertBefore(searchField,primary.firstChild)}
placeSearch();phone.addEventListener('change',placeSearch);
var F={q:'',v:'',t:null,mo:null,c:null,n:false,range:null,saved:false,strong:false,room:null};
var TODAY=new Date();TODAY.setHours(0,0,0,0);
var SAVED_KEY='gr_saved_gigs_v1',saved={};
try{var stored=JSON.parse(localStorage.getItem(SAVED_KEY)||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))saved=stored}catch(e){}
var rows=Array.from(document.querySelectorAll('.gig-row')).map(function(el,i){
 el._i=i;
 return {el:el,items:JSON.parse(el.dataset.members),details:Array.from(el.querySelectorAll('.gig-date-detail')),visible:null};
});
var days=Array.from(document.querySelectorAll('.day')),rooms=Object.create(null);document.querySelectorAll('.room').forEach(function(b){rooms[b.dataset.room]=JSON.parse(b.dataset.names)});
var cut=iso(TODAY);
var picks=Array.from(document.querySelectorAll('.pick'));picks.forEach(function(el){if(el.dataset.d<cut)el.remove()});picks=picks.filter(function(el){return el.isConnected});
var picksWrap=document.getElementById('picks-w');if(picksWrap&&!picks.length)picksWrap.remove();
var tomorrow=nextDay(cut);days.forEach(function(s){s.querySelector('.dh-rel').textContent=s.dataset.d===cut?'Today':s.dataset.d===tomorrow?'Tomorrow':''});
function shortDay(d){return new Date(d+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}).replace(',','')}
var upcoming=rows.flatMap(function(row){return row.items}).filter(function(x){return x.d>=cut}).sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0});
document.querySelectorAll('.room').forEach(function(b){var names=rooms[b.dataset.room],items=upcoming.filter(function(x){return names.includes(x.v)});if(!items.length){b.hidden=true;return}b.querySelector('.room-n').textContent=items.length+' show'+(items.length===1?'':'s');b.querySelector('.room-next').textContent='Next: '+shortDay(items[0].d)+' · '+items[0].artist});
function on(sel,ev,fn){document.querySelectorAll(sel).forEach(function(el){el.addEventListener(ev,fn)})}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function nextDay(day){var d=new Date(day+'T12:00:00');d.setDate(d.getDate()+1);return iso(d)}
var dayFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short'}),yearFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
function dayLabel(day,year){return (year?yearFormat:dayFormat).format(new Date(day+'T12:00:00'))}
function dateLabel(items){
 var dates=Array.from(new Set(items.map(function(x){return x.d}))).sort(),runs=[];
 dates.forEach(function(d){var last=runs[runs.length-1];if(last&&nextDay(last[last.length-1])===d)last.push(d);else runs.push([d])});
 return runs.map(function(run){var first=run[0],last=run[run.length-1],year=first.slice(0,4)!==String(TODAY.getFullYear())||last.slice(0,4)!==String(TODAY.getFullYear());if(first===last)return dayLabel(first,year);return first.slice(0,7)===last.slice(0,7)?Number(first.slice(-2))+'–'+dayLabel(last,year):dayLabel(first,year)+' – '+dayLabel(last,year)}).join(', ');
}
function dateInRange(value,range){
 if(!range)return true;
 var end=new Date(TODAY),start=new Date(TODAY),day=TODAY.getDay();
 if(range==='30'){end.setDate(end.getDate()+30);return value>=iso(start)&&value<=iso(end)}
 if(day>=1&&day<=5){start.setDate(start.getDate()+((5-day+7)%7));end=new Date(start);end.setDate(end.getDate()+2)}else if(day===6)end.setDate(end.getDate()+1);
 return value>=iso(start)&&value<=iso(end);
}
function toggle(key,val){F[key]=F[key]===val?null:val;apply()}
on('.fc-t','click',function(){toggle('t',this.dataset.t)});
on('.fc-mo','click',function(){F.range=null;toggle('mo',this.dataset.mo)});
on('.fc-c','click',function(){toggle('c',this.dataset.c)});
on('.fc-range','click',function(){F.mo=null;toggle('range',this.dataset.range)});
on('.room','click',function(){openVenue(this.dataset.room,'')});
on('#fnew','click',function(){F.n=!F.n;apply()});on('#fsaved','click',function(){F.saved=!F.saved;apply()});on('#fstrong','click',function(){F.strong=!F.strong;apply()});
on('#q','input',function(){F.q=this.value.toLowerCase().trim();apply()});on('#venue','change',function(){F.room=null;F.v=this.value;apply()});
var panel=document.getElementById('filter-more'),panelHome=panel.parentNode,toggleBtn=document.getElementById('filters-toggle');
function sizeDrawer(){if(!panel.hidden&&!panel.classList.contains('inline'))panel.style.maxHeight='min(65vh, '+Math.max(0,innerHeight-panel.getBoundingClientRect().top-12)+'px)'}
function drawer(open,focus){panel.hidden=!open;document.getElementById('scrim').hidden=!(open&&!wide.matches);toggleBtn.setAttribute('aria-expanded',String(open));sizeDrawer();showClear();if(focus)toggleBtn.focus()}
// Closed, the count line carries the way out of a filtered list; open, the panel's own Clear filters does.
function showClear(){document.getElementById('clear-shown').hidden=!(active()&&panel.hidden)}
// On a wide screen the panel sits at the top of the list, so from further down the page the button goes to it.
function panelAway(){return wide.matches&&panel.getBoundingClientRect().bottom<=document.querySelector('.filters').getBoundingClientRect().bottom}
window.addEventListener('scroll',sizeDrawer,{passive:true});window.addEventListener('resize',sizeDrawer);
function placeFilters(){panel.classList.toggle('inline',wide.matches);if(wide.matches)document.querySelector('main.wrap').insertBefore(panel,document.querySelector('.filter-summary'));else panelHome.appendChild(panel);drawer(!panel.hidden)}
on('#filters-toggle','click',function(){var away=!panel.hidden&&panelAway();drawer(panel.hidden||away);if(!panel.hidden&&(away||panelAway()))panel.scrollIntoView()});on('#filters-close','click',function(){drawer(false,true)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!panel.hidden)drawer(false,true)});
// The dimmed page closes the drawer on the click, not the press, so the tap can't land on a gig underneath.
on('#scrim','click',function(){drawer(false)});
document.addEventListener('pointerdown',function(e){if(!wide.matches&&e.target.id!=='scrim'&&!e.target.closest('.filters'))drawer(false)});
placeFilters();wide.addEventListener('change',placeFilters);stackBars();
on('#clear,#clear-shown','click',function(){if(this.id==='clear-shown')toggleBtn.focus();F={q:'',v:'',t:null,mo:null,c:null,n:false,range:null,saved:false,strong:false,room:null};document.getElementById('q').value='';document.getElementById('venue').value='';apply()});
on('#copy-link','click',function(){var btn=this;function done(){btn.textContent='Copied';setTimeout(function(){btn.textContent='Copy link'},1400)}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(location.href).then(done).catch(function(){btn.textContent='Could not copy'});else{var ta=document.createElement('textarea');ta.value=location.href;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();done()}});
function urlFor(){var p=new URLSearchParams();['q','v','t','mo','c','range','room'].forEach(function(k){if(F[k])p.set(k,F[k])});if(F.n)p.set('new','1');if(F.saved)p.set('saved','1');if(F.strong)p.set('strong','1');return location.pathname+(p.toString()?'?'+p:'')+location.hash}
function syncUrl(){history.replaceState(history.state,'',urlFor())}
function pressed(el,on){if(el.getAttribute('aria-pressed')===String(on))return;el.classList.toggle('on',on);el.setAttribute('aria-pressed',String(on))}
function active(){return !!(F.q||F.v||F.t||F.mo||F.c||F.n||F.range||F.saved||F.strong||F.room)}
function matching(x){return x.d>=cut&&(!F.q||x.s.indexOf(F.q)>-1)&&(!F.v||x.v===F.v)&&(!F.t||x.t===F.t)&&(!F.mo||x.d.slice(0,7)===F.mo)&&(!F.c||x.c===F.c)&&(!F.n||x.n)&&dateInRange(x.d,F.range)&&(!F.saved||saved[x.key])&&(!F.strong||x.tracks>=3)&&(!F.room||(rooms[F.room]||[]).indexOf(x.v)>-1)}
function showLead(el,item){
 var venue=el.querySelector('.r-venue'),room=Object.keys(rooms).find(function(name){return rooms[name].includes(item.v)});
 venue.textContent=item.v;venue.dataset.venue=item.v;
 if(room)venue.dataset.room=room;else delete venue.dataset.room;
 venue.href=(room?'?room=':'?v=')+encodeURIComponent(room||item.v);
 venue.title='Everything on at '+(room||item.v);
 el.dataset.key=item.key;el.dataset.d=item.d;el.dataset.mo=item.d.slice(0,7);el.dataset.v=item.v;
 el.querySelector('.r-type').textContent=item.label;
 var title=el.querySelector('.ev-title'),also=el.querySelector('.also');
 if(item.showTitle&&!title){
  title=document.createElement('span');title.className='ev-title';
  var dot=document.createElement('span');dot.className='dot';dot.textContent='·';venue.before(title,dot);
 }
 if(title){title.textContent=item.showTitle?item.title:'';title.hidden=title.nextElementSibling.hidden=!item.showTitle}
 if(item.also&&!also){also=document.createElement('span');also.className='also';el.querySelector('.r-artist').after(also)}
 if(also){also.textContent=item.also;also.style.display=item.also?'':'none'}
}
function apply(skipUrl){
 var total=0,count=0,byDay={},byMonth={};
 rows.forEach(function(row){
  var shown=row.items.filter(matching),previous=row.visible,first=shown[0],el=row.el;
  if(first){
   var month=first.d.slice(0,7);
   count++;total+=shown.length;byMonth[month]=(byMonth[month]||0)+1;
   (byDay[first.d]=byDay[first.d]||[]).push(row);
  }
  // The same listing objects survive most keystrokes. Keep their DOM, labels and focus intact.
  if(previous&&previous.length===shown.length&&shown.every(function(x,i){return previous[i]===x}))return;
  row.visible=shown;row.saveState=null;
  if(el.hidden!==!first){el.hidden=!first;el.style.display=first?'':'none'}
  // Listings sharing a saved date can still have different titles, line-ups and ticket links.
  row.details.forEach(function(detail,i){detail.hidden=!shown.includes(row.items[i])});
  if(!first){el.open=false;return}
  var dates=dateLabel(shown),multi=shown[0].d!==shown[shown.length-1].d;
  el.querySelector('.date-range').textContent=dates;
  el.classList.toggle('multi',multi);
  if(row.items.length>1){
   if((previous?previous[0]:row.items[0])!==first)showLead(el,first);
   el.querySelector('.detail-cue').textContent=multi?'More dates ↓':shown.length>1?shown.length+' listings ↓':'Details ↓';
   var badge=el.querySelector('.bdg-just');if(badge)badge.style.display=shown.some(function(x){return x.n})?'':'none';
  }
  var sources=Array.from(new Set(shown.map(function(x){return x.source}).filter(Boolean)));
  el.querySelector('.source-summary').textContent=sources.length===1?sources[0]:sources.length?'Source dates vary · see each date below':'';
  el.querySelector('.gig-summary').setAttribute('aria-label','Details for '+first.artist+' · '+dates+' · '+first.v);
 });
 if(picksWrap)picksWrap.hidden=active();
 document.getElementById('none').style.display=count?'none':'block';
 var vlabel=F.room||F.v,vv=document.getElementById('venue-view'),rw=document.getElementById('rooms-w');vv.hidden=!vlabel;if(rw)rw.hidden=!!vlabel;
 if(vlabel){var next=rows.reduce(function(a,r){return r.visible.length&&(!a||r.visible[0].d<a)?r.visible[0].d:a},'');document.getElementById('venue-name').textContent=vlabel;
  var also=F.room&&rooms[F.room].length>1?' · listed as '+rooms[F.room].join(', '):'';document.getElementById('venue-meta').textContent=total+' show'+(total===1?'':'s')+(next?' · next '+shortDay(next):'')+also}
 days.forEach(function(s){var list=byDay[s.dataset.d]||[],box=s.querySelector('.day-rows'),moved=false;list.forEach(function(r){if(r.el.parentNode!==box){box.appendChild(r.el);moved=true}});if(moved)Array.from(box.children).sort(function(a,b){return a._i-b._i}).forEach(function(el){box.appendChild(el)});if(s.hidden!==!list.length)s.hidden=!list.length});
 document.querySelectorAll('.mh').forEach(function(h){var n=byMonth[h.dataset.mo]||0,label=h.querySelector('.mh-n');h.style.display=n?'':'none';if(label.textContent!==String(n))label.textContent=n});
 document.querySelectorAll('.room').forEach(function(b){pressed(b,F.room===b.dataset.room)});
 [['.fc-t','t'],['.fc-mo','mo'],['.fc-c','c'],['.fc-range','range']].forEach(function(pair){document.querySelectorAll(pair[0]).forEach(function(b){pressed(b,F[pair[1]]===b.dataset[pair[1]])})});
 pressed(document.getElementById('fnew'),F.n);pressed(document.getElementById('fsaved'),F.saved);pressed(document.getElementById('fstrong'),F.strong);
 var filterCount=[F.v,F.t,F.mo,F.c,F.n,F.strong].filter(Boolean).length;toggleBtn.textContent='Filters'+(filterCount?' · '+filterCount:'');primary.classList.toggle('counted',filterCount>0);
 // The panel is usually closed, so the count line names what is on in it.
 var names=Array.from(panel.querySelectorAll('.fc.on')).map(function(b){return ' · '+b.textContent}).join('');
 document.getElementById('result-count').textContent=(active()?'Showing ':'All ')+count+' listing'+(count===1?'':'s')+(total!==count?' · '+total+' dates':'')+names+(vlabel?' · '+vlabel:'');showClear();
 refreshSaves();if(!skipUrl)syncUrl();
}
function refreshSaves(){rows.forEach(function(row){
 if(!row.visible.length)return;
 var state=row.items.map(function(item){return saved[item.key]?'1':'0'}).join('');
 if(row.saveState===state)return;
 row.saveState=state;
 var keys=row.visible.map(function(x){return x.key}),n=keys.filter(function(k){return saved[k]}).length,btn=row.el.querySelector('.group-save');btn.classList.toggle('saved',n>0);btn.textContent=n?'★':'☆';btn.setAttribute('aria-pressed',n&&n<keys.length?'mixed':String(n>0));btn.title=n&&n<keys.length?'Some dates saved; save all shown dates':n?'Remove shown saved dates':'Save shown dates';row.el.querySelectorAll('.date-save').forEach(function(b){var yes=!!saved[b.closest('.gig-date-detail').dataset.key];b.classList.toggle('saved',yes);b.textContent=yes?'Saved date':'Save date';b.setAttribute('aria-pressed',String(yes))})});
 picks.forEach(function(card){var yes=!!saved[card.dataset.key],b=card.querySelector('.pick-save');b.classList.toggle('saved',yes);b.textContent=yes?'★':'☆';b.setAttribute('aria-pressed',String(yes));b.title=yes?'Remove saved date':'Save'})}
function persist(){try{localStorage.setItem(SAVED_KEY,JSON.stringify(saved))}catch(e){}if(F.saved)apply();else refreshSaves()}
on('.group-save','click',function(e){e.preventDefault();e.stopPropagation();var row=rows.find(function(r){return r.el===e.target.closest('.gig-row')}),keys=row.visible.map(function(x){return x.key}),remove=keys.every(function(k){return saved[k]});keys.forEach(function(k){if(remove)delete saved[k];else saved[k]=1});persist()});
on('.date-save','click',function(e){e.preventDefault();var key=this.closest('.gig-date-detail').dataset.key;if(saved[key])delete saved[key];else saved[key]=1;persist()});
on('.pick-save','click',function(e){e.preventDefault();var key=this.closest('.pick').dataset.key;if(saved[key])delete saved[key];else saved[key]=1;persist()});
on('.dates-toggle','click',function(){var row=this.closest('.gig-row');row.open=true;row.querySelector('.gig-date-detail:not([hidden]) .tix')?.focus()});
function icsEscape(s){return (s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n')}
on('.cal-btn','click',function(e){e.preventDefault();var box=this.closest('.gig-date-detail')||this.closest('.pick')||this.closest('.gig-row').querySelector('.gig-date-detail:not([hidden])'),start=box.dataset.d.replace(/-/g,''),end=nextDay(box.dataset.d).replace(/-/g,''),title=box.dataset.title===box.dataset.artist?box.dataset.artist:box.dataset.artist+' — '+box.dataset.title;var lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DJ Archive//Gig Radar//EN','BEGIN:VEVENT','UID:'+start+'-'+encodeURIComponent(box.dataset.key)+'@dj-archive','DTSTART;VALUE=DATE:'+start,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+icsEscape(title),'LOCATION:'+icsEscape(box.dataset.v),'DESCRIPTION:'+icsEscape('Tickets: '+box.dataset.url),'URL:'+box.dataset.url,'END:VEVENT','END:VCALENDAR'];var blob=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(box.dataset.artist+' '+box.dataset.d+'.ics').replace(/[^a-z0-9 ._-]/gi,'');document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},500)});
window.addEventListener('storage',function(e){if(e.key===SAVED_KEY){try{var value=JSON.parse(e.newValue||'{}');saved=value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch(err){saved={}}apply(true)}});
function readUrl(){var p=new URLSearchParams(location.search);F.q=(p.get('q')||'').toLowerCase().trim();F.v=p.get('v')||'';F.t=p.get('t');F.mo=p.get('mo');F.c=p.get('c');F.range=p.get('range');F.n=p.get('new')==='1';F.saved=p.get('saved')==='1';F.strong=p.get('strong')==='1';F.room=!F.v&&rooms[p.get('room')]?p.get('room'):null;document.getElementById('q').value=F.q;document.getElementById('venue').value=F.v}
readUrl();apply(true);
function openVenue(room,venue){F.room=room||null;F.v=room?'':venue;document.getElementById('venue').value=F.v;apply(true);history.pushState({gr:'venue'},'',urlFor());window.scrollTo(0,0)}
on('.venue-link','click',function(e){if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();e.stopPropagation();openVenue(this.dataset.room,this.dataset.venue)});
on('#venue-back','click',function(){if(history.state&&history.state.gr==='venue')history.back();else{F.room=null;F.v='';document.getElementById('venue').value='';apply()}});
window.addEventListener('popstate',function(){readUrl();apply(true)});
})();
</script></body></html>'''
    replacements = {'__PAGE__': 'gigs-share.html' if public else 'gigs.html', '__UPDATED__': upd,
                    '__SHARE__': '' if public else ' · <a href="gigs-share.html">Shareable version</a>',
                    '__MONTHS__': month_chips, '__VENUES__': venue_opts, '__CRATES__': crate_chips,
                    '__COUNT__': str(len(matches)), '__NEWCOUNT__': str(sum(1 for m in matches if m['first_seen'] >= fresh_cut)),
                    '__PICKS__': picks_html, '__ROOMS__': rooms_html(), '__ROWS__': month_rows(),
                    '__EVENTS__': f'{n_events:,}', '__ARTISTS__': f'{n_artists:,}', '__SOURCES__': sources_note}
    for token, value in replacements.items():
        html = html.replace(token, value)
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(line.rstrip() for line in html.split('\n')))


# ---------- main ----------

def performer_names(value):
    """JSON-LD performer, never Event.name or a page title."""
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [value['name']] if isinstance(value.get('name'), str) else []
    if isinstance(value, list):
        return [name for item in value for name in performer_names(item)]
    return []


def is_cancelled(event):
    return bool(re.search(r'\bcancelled\b|\bcanceled\b|\bpostponed\b', event.get('title', ''), re.I)
                or re.search(r'cancel|postpon|movedonline', str(event.get('status', '')), re.I))


def hydrate_saved_matches(payload, artists):
    """Fail closed: legacy 'lineup' is reliable only for these structured feeds.
    Old co-artists lack individual provenance and must be re-fetched.
    """
    rebuilt = []
    for saved in payload.get('matches', []):
        norm = normalize(saved.get('artist', ''))
        explicit = saved.get('performers')
        trusted = (norm in {normalize(clean_name(n)) for n in explicit}
                   if isinstance(explicit, list) else
                   saved.get('how') == 'lineup' and saved.get('source') in {'RA', 'JazzCafe', 'Ticketmaster'})
        if (not trusted or is_cancelled(saved) or saved.get('date', '') < str(TODAY)
                or norm not in artists or norm in DEAD_ARTISTS or norm in EXCLUDE_ARTISTS
                or normalize(saved.get('venue', '')) in OUTSIDE_LONDON_VENUES
                or is_tribute(saved.get('title', ''), 'lineup')):
            continue
        verified = {normalize(clean_name(n)) for n in explicit or []}
        co = [artists[normalize(name)] for name in saved.get('co', [])
              if normalize(name) in artists and normalize(name) in verified
              and normalize(name) not in DEAD_ARTISTS | EXCLUDE_ARTISTS]
        rebuilt.append({**saved, 'how': 'lineup', 'artist': artists[norm], 'co': co,
                        'performers': explicit or [saved['artist']],
                        'all_names': explicit or [saved['artist']]})
    return rebuilt


def serialise_match(match):
    return {**{key: match[key] for key in ('date', 'title', 'venue', 'url', 'source',
                'how', 'score', 'etype', 'first_seen')},
            'performers': match['performers'], 'artist': match['artist']['name'],
            'co': [artist['name'] for artist in match['co']],
            **{key: match[key] for key in ('checked_at', 'retained_from', 'listing_check') if key in match}}


def same_ronnies_show(match, event):
    if match['date'] != event.get('date'):
        return False
    checked_url = (match.get('listing_check') or {}).get('url')
    if event.get('url') and event['url'] in (match.get('url'), checked_url):
        return True
    # A title can identify a duplicate listing, but never qualifies an artist.
    old, new = normalize(match['title']), normalize(event.get('title', ''))
    return bool(new and (old == new or (len(new) >= 4 and ' ' + new + ' ' in ' ' + old + ' ')))


def reconcile_ronnies(fresh, retained, events):
    """Keep venue line-ups intact; a backup can corroborate the date only.

    Missing backup entries are not cancellations. Explicit cancelled backup
    events suppress the corresponding retained listing, without changing others.
    """
    cancelled = [event for event in events if is_cancelled(event)]
    current_urls = {event['url'] for event in events}
    retained = [dict(match) for match in retained
                if not (match['source'] == 'RonnieSongkick' and match['url'] in current_urls)
                and not any(same_ronnies_show(match, event) for event in cancelled)]
    additions = []
    for match in fresh:
        retained = [old for old in retained if not (old['source'] == 'RonnieSongkick' and same_ronnies_show(old, match))]
        duplicates = [old for old in retained if same_ronnies_show(old, match)]
        if duplicates:
            for old in duplicates:
                old['listing_check'] = {'source': 'Songkick', 'date': match['checked_at'], 'url': match['url']}
        else:
            additions.append(match)
    return retained + drop_repeat_nights(additions)


def matched_ronnies(events, artists, previous):
    seen = {(match['artist'], match['date']): match.get('first_seen', '2000-01-01')
            for match in previous.get('matches', [])}
    groups = {}
    for event in events:
        if not str(TODAY) <= event['date'] <= str(TODAY + timedelta(days=365)):
            continue
        hits = match_event(event, artists)
        for norm, how in hits.items():
            if is_tribute(event['title'], how) or norm in DEAD_ARTISTS | EXCLUDE_ARTISTS:
                continue
            artist = artists[norm]
            match = {'date': event['date'], 'title': event['title'], 'venue': event['venue'],
                     'url': event['url'], 'source': event['source'], 'how': how,
                     'artist': artist, 'co': [], 'performers': event['names'], 'all_names': event['names'],
                     'etype': classify(event, event['title']), 'score': artist_score(artist),
                     'first_seen': seen.get((artist['name'], event['date']), str(TODAY)),
                     'checked_at': event.get('checked_at', str(TODAY))}
            key = (match['date'], normalize(match['title']))
            old = groups.get(key)
            if old is not None:
                names = list(dict.fromkeys(old['performers'] + match['performers']))
                old['performers'] = old['all_names'] = names
                match['performers'] = match['all_names'] = names
            if old is None:
                groups[key] = match
            elif artist['name'] != old['artist']['name'] and artist['name'] not in {item['name'] for item in old['co']}:
                if match['score'] > old['score']:
                    match['co'] = old['co'] + [old['artist']]
                    groups[key] = match
                else:
                    old['co'].append(artist)
    matches = drop_repeat_nights(list(groups.values()))
    for match in matches:
        match['score'] += 5 * len(match['co'])
    return matches


def refresh_ronnies_only(artists, out):
    """A targeted refresh preserves every other venue row and its generation date."""
    previous = json.loads(Path(HERE, 'gigs-data.json').read_text())
    events = fetch_ronnies()  # An incomplete/failed fallback raises before any write.
    source = getattr(events, 'source', 'RonnieScotts')
    fresh = matched_ronnies(events, artists, previous)
    counts = dict(previous.get('source_counts', {}))
    carried = dict(previous.get('carried_from', {}))
    if source == 'RonnieSongkick':
        old = hydrate_saved_matches({'matches': [match for match in previous['matches']
                                     if match.get('source') in ('RonnieScotts', 'RonnieSongkick')]}, artists)
        for match in old:
            match['retained_from'] = match.get('retained_from') or match.get('checked_at') or carried.get("Ronnie Scott's", previous['generated'])
        fresh = reconcile_ronnies(fresh, old, events)
        counts["Ronnie Scott's"] = 0
        counts["Songkick (Ronnie Scott's)"] = len(events)
        dates = [match['retained_from'] for match in fresh if match.get('retained_from')]
        if dates:
            carried["Ronnie Scott's"] = min(dates)
        else:
            carried.pop("Ronnie Scott's", None)
    else:
        counts["Ronnie Scott's"] = len(events)
        counts.pop("Songkick (Ronnie Scott's)", None)
        carried.pop("Ronnie Scott's", None)
    payload = {**previous, 'source_counts': counts,
               'matches': [match for match in previous['matches'] if match.get('source') not in ('RonnieScotts', 'RonnieSongkick')]
                          + [serialise_match(match) for match in fresh]}
    if carried:
        payload['carried_from'] = carried
    else:
        payload.pop('carried_from', None)
    Path(HERE, 'gigs-data.json').write_text(json.dumps(payload, indent=1))
    visible = hydrate_saved_matches(payload, artists)
    note = existing_sources_note()
    render(visible, payload.get('events', 0), len(artists), note, out, generated=payload['generated'])
    render(visible, payload.get('events', 0), len(artists), note, out.replace('gigs.html', 'gigs-share.html'),
           public=True, generated=payload['generated'])
    print(f"Ronnie Scott's refreshed: {len(events)} source events, {len(fresh)} matched shows; other venue data unchanged")


def save_matches(matches, generated, n_events, source_counts=None, carried_from=None):
    if source_counts is None:
        try:
            source_counts = json.loads(Path(HERE, 'gigs-data.json').read_text()).get('source_counts', {})
        except (OSError, ValueError):
            source_counts = {}
    payload = {'generated': generated, 'events': n_events, 'matching_rule': 'explicit-performers-v1',
               'source_counts': source_counts,
               'matches': [serialise_match(match) for match in matches]}
    if carried_from:
        payload['carried_from'] = carried_from
    Path(HERE, 'gigs-data.json').write_text(json.dumps(payload, indent=1))


def existing_sources_note():
    try:
        payload = json.loads(Path(HERE, 'gigs-data.json').read_text())
        counts, carried = payload.get('source_counts', {}), payload.get('carried_from', {})
        if counts or carried:
            sources = ', '.join(name for name, count in counts.items() if count)
            checks = [m.get('checked_at', '') for m in payload.get('matches', []) if m.get('source') == 'RonnieSongkick']
            checks += [(m.get('listing_check') or {}).get('date', '') for m in payload.get('matches', [])]
            held = ''
            for name, day in carried.items():
                when = date.fromisoformat(day).strftime('%-d %b')
                if name == "Ronnie Scott's" and any(checks):
                    held += f" Earlier Ronnie Scott's listings are retained from {when}; the venue feed is unavailable."
                else:
                    held += f' {name} shows are from its {when} listings; the latest refresh got none from its site.'
            if any(checks):
                held += " Ronnie Scott's backup: Songkick listings checked " + date.fromisoformat(max(checks)).strftime('%-d %b') + ". Earlier venue line-ups keep their original dates."

            return (('Sources: ' + sources + '.' if sources else 'Saved listings.') + held +
                    ' Only explicitly listed performers qualify. Title mentions, cancelled shows '
                    'and tribute nights are excluded.')
    except (OSError, ValueError):
        pass
    return ('Sources: RA, KOKO, EartH, Jazz Cafe, Roundhouse, Ally Pally, '
            'Barbican, AMG/Live Nation, Apollo, Spiritland, Blue Note London, '
            'Ronnie Scott\'s, '
            'The O2, OVO Arena, Wembley Stadium, Open Air Theatre. Coverage requires explicit performer data; title-only listings are omitted. Tribute / '
            'covers / &ldquo;plays the music of&rdquo; nights are filtered out. '
            'Gaps: Union Chapel, Tottenham &amp; London Stadium (no listings feeds); '
            'Title-only venue feeds are excluded. Space Talk, One Eighty One &amp; Brilliant Corners programme on '
            'Instagram only (their RA-listed nights are covered). SJQ via RA.')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--days', type=int, default=365)
    ap.add_argument('--out', default=f'{HERE}/gigs.html')
    ap.add_argument('--render-existing', action='store_true',
                    help='rebuild HTML from gigs-data.json without fetching listings')
    ap.add_argument('--refresh-ronnies', action='store_true', help="refresh Ronnie Scott's only, retaining other venue data")
    args = ap.parse_args()

    print('Loading archive artists...')
    artists = load_artists()
    print(f'  {len(artists)} unique artists')

    if args.refresh_ronnies:
        refresh_ronnies_only(artists, args.out)
        return

    if args.render_existing:
        payload = json.load(open(f'{HERE}/gigs-data.json'))
        matches = hydrate_saved_matches(payload, artists)
        note = existing_sources_note()
        save_matches(matches, payload['generated'], payload.get('events', 0),
                     payload.get('source_counts', {}), payload.get('carried_from', {}))
        render(matches, payload.get('events', 0), len(artists), note, args.out, generated=payload['generated'])
        share_out = args.out.replace('gigs.html', 'gigs-share.html')
        render(matches, payload.get('events', 0), len(artists), note, share_out, public=True, generated=payload['generated'])
        print(f'Wrote {args.out} + {share_out} from existing data')
        return

    # previous run's first_seen map
    prev_seen, prev_sources, bootstrap = {}, set(), True
    prev = {'matches': []}
    try:
        prev = json.load(open(f'{HERE}/gigs-data.json'))
        pm = prev.get('matches', [])
        prev_sources = {m.get('source') for m in pm}
        # older data files have no first_seen — everything is "old", nothing is
        # "just announced" until the next run establishes a baseline
        bootstrap = not any('first_seen' in m for m in pm)
        for m in pm:
            prev_seen[(m['artist'], m['date'])] = m.get('first_seen', '2000-01-01')
    except Exception:
        pass

    events, src_counts, ronnies_batch = [], {}, None
    for label, fn in [('RA', lambda: fetch_ra(args.days)), ('KOKO', fetch_koko),
                      ('EartH', fetch_earth), ('Jazz Cafe', fetch_jazzcafe),
                      ('Roundhouse', fetch_roundhouse), ('Ally Pally', fetch_allypally),
                      ('Barbican', fetch_barbican),
                      ('AMG/Live Nation', fetch_amg), ('Apollo', fetch_apollo),
                      ('Spiritland', fetch_spiritland),
                      ('Blue Note', fetch_bluenote),
                      ("Ronnie Scott's", fetch_ronnies), ('The O2', fetch_theo2),
                      ('OVO Arena', fetch_ovo), ('Wembley Stadium', fetch_wembley),
                      ('Open Air Theatre', fetch_openair),
                      ('Ticketmaster', lambda: fetch_ticketmaster(args.days))]:
        try:
            batch = fn()
            print(f'  {label}: {len(batch)} events')
            src_counts[label] = len(batch)
            if label == "Ronnie Scott's":
                ronnies_batch = batch
                if getattr(batch, 'source', None) == 'RonnieSongkick':
                    src_counts[label] = 0
                    src_counts["Songkick (Ronnie Scott's)"] = len(batch)
            events.extend(batch)
        except Exception as e:
            print(f'  {label} FAILED: {e}', file=sys.stderr)
            src_counts[label] = 0

    # A feed that fails or comes back empty shouldn't wipe its venue off the page. Keep its
    # upcoming shows from the last good listings, re-checked like saved data, and say so.
    # The two jazz rooms still stop the refresh if there is nothing at all to keep.
    carried, carried_from = [], {}
    for name, sources in FEED_SOURCES.items():
        official_complete = name == "Ronnie Scott's" and getattr(ronnies_batch, 'source', None) == 'RonnieScotts'
        if src_counts.get(name) or official_complete:
            continue
        fallback = name == "Ronnie Scott's" and getattr(ronnies_batch, 'source', None) == 'RonnieSongkick'
        kept = hydrate_saved_matches({'matches': [m for m in prev['matches'] if m.get('source') in sources]}, artists)
        if not kept and not fallback and name in ('Blue Note', "Ronnie Scott's"):
            sys.exit(f'Jazz source failed: {name}, with no saved shows to keep. '
                     'Keeping the existing gig files for review.')
        if kept:
            day = prev.get('carried_from', {}).get(name, prev.get('generated', str(TODAY)))
            for match in kept:
                match['retained_from'] = match.get('retained_from') or match.get('checked_at') or day
            carried += kept
            carried_from[name] = day
            print(f'::warning::{name} listing unavailable; keeping {len(kept)} earlier line-ups from {day}')

    # hand-added shows (e.g. Instagram-only listening bars, swept manually):
    # gigs-extra.json = [{"date","title","venue","url","names":[...]}]
    try:
        extra = json.load(open(f'{HERE}/gigs-extra.json'))
        for e in extra:
            e.setdefault('names', [])
            e['lineup_verified'] = bool(e.get('performers_verified'))
            e.setdefault('start', '')
            e.setdefault('source', 'Manual')
            e.setdefault('hint', 'dj')
        events.extend(extra)
        print(f'  Manual (gigs-extra.json): {len(extra)} events')
    except FileNotFoundError:
        pass
    except Exception as e:
        print(f'  gigs-extra.json skipped: {e}', file=sys.stderr)

    horizon = str(TODAY + timedelta(days=args.days))
    events = [e for e in events if e['date'] and str(TODAY) <= e['date'] <= horizon]
    outside = [e for e in events if normalize(e.get('venue', '')) in OUTSIDE_LONDON_VENUES]
    events = [e for e in events if normalize(e.get('venue', '')) not in OUTSIDE_LONDON_VENUES]
    if outside:
        print(f'  dropped {len(outside)} non-London listings')
    if len(events) < 100:
        sys.exit(f'Only {len(events)} events fetched — sources look down; '
                 'keeping the existing gigs.html.')

    per_event = [(ev, match_event(ev, artists)) for ev in events]

    matches, seen, n_trib = [], set(), 0
    for ev, hits in per_event:
        for norm, how in hits.items():
            # tribute / covers / "vs" nights: the artist isn't actually playing — drop
            # (same for dead artists: any listing with their name is a tribute)
            if is_tribute(ev['title'], how) or norm in DEAD_ARTISTS or norm in EXCLUDE_ARTISTS:
                n_trib += 1
                continue
            key = (norm, ev['date'], ev['url'])
            if key in seen:
                continue
            seen.add(key)
            r = artists[norm]
            matches.append({'date': ev['date'], 'title': ev['title'], 'venue': ev['venue'],
                            'url': ev['url'], 'source': ev['source'], 'how': how,
                            'artist': r, 'all_names': ev['names'], 'performers': ev['names'],
                            'etype': classify(ev, ev['title']),
                            'first_seen': ('2000-01-01' if bootstrap or ev['source'] not in prev_sources
                                           else prev_seen.get((r['name'], ev['date']), str(TODAY))),
                            'score': artist_score(r), **({'checked_at': ev['checked_at']} if ev.get('checked_at') else {})})
    print(f'  dropped {n_trib} tribute/covers-night matches')

    grouped = {}
    for m in matches:
        gk = (m['date'], normalize(m['venue']), normalize(m['title']))
        g = grouped.setdefault(gk, m | {'co': []})
        g['performers'] = list(dict.fromkeys(g['performers'] + m['performers']))
        if m is not g and m['artist'] is not g['artist']:
            if m['score'] > g['score']:
                g['co'].append(g['artist'])
                g.update({k: m[k] for k in ('artist', 'score', 'how', 'first_seen')})
            else:
                g['co'].append(m['artist'])
    matches = drop_repeat_nights(list(grouped.values()))
    if not matches:
        sys.exit('No verified performers found — retaining the existing gig files.')
    for m in matches:
        m['score'] += 5 * len(m['co'])
    if getattr(ronnies_batch, 'source', None) == 'RonnieSongkick':
        backup = [match for match in matches if match['source'] == 'RonnieSongkick']
        old = [match for match in carried if match['source'] in ('RonnieScotts', 'RonnieSongkick')]
        matches = [match for match in matches if match['source'] != 'RonnieSongkick']
        reconciled = reconcile_ronnies(backup, old, ronnies_batch)
        matches += reconciled
        dates = [match['retained_from'] for match in reconciled if match.get('retained_from')]
        if dates:
            carried_from["Ronnie Scott's"] = min(dates)
        else:
            carried_from.pop("Ronnie Scott's", None)
        carried = [match for match in carried if match['source'] not in ('RonnieScotts', 'RonnieSongkick')]
    # a kept row never repeats a night another feed has listed fresh this week
    matches += [m for m in carried if m['source'] in ('RonnieScotts', 'RonnieSongkick')]
    matches = drop_repeat_nights(matches + [m for m in carried
                                            if m['source'] not in ('RonnieScotts', 'RonnieSongkick')])

    print(f'{len(events)} events in window -> {len(matches)} matched shows')

    save_matches(matches, str(TODAY), len(events), src_counts, carried_from)

    note = existing_sources_note()
    render(matches, len(events), len(artists), note, args.out)
    share_out = args.out.replace('gigs.html', 'gigs-share.html')
    render(matches, len(events), len(artists), note, share_out, public=True)
    print(f'Wrote {args.out} + {share_out}')


if __name__ == '__main__':
    main()
