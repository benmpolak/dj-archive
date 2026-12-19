#!/usr/bin/env python3
"""Finish filing new tracks: genre words, then the by-ear list.

Since September 2026 tracks arrive straight from Spotify with no genre words, mood, tags or tempo
(Spotify closed those figures), and often in Uncategorized. filing.py files tags and crates from
Ben's own filing when it is sure. This module does the rest for tracks added from September 2026,
and only ever fills blanks:

  A  genre words from the same artist's other tracks
  E  the by-ear list, filing-by-ear.json: mood, crate, tags and genre words filed by whoever ran
     the import (Claude or Codex) from knowing the record, the way every batch was filed before
     the sync existed. Mood cannot be worked out by rule: tested 18 Dec 2026 against 16,684 filed
     tracks, the best rule was right a third of the time. So it is filed by ear or left blank.

Every by-ear entry is checked against the archive's own words (VIBES, CRATES, TAGS). Crates and
tags filled here go in filing-ledger.json with by="ear", so they never count as evidence for
filing other tracks; genre words go in genre-ledger.json (src A or E).

    python3 enrich.py queue          the tracks still missing something, with the evidence for each
    python3 enrich.py                preview what would be filled
    python3 enrich.py --apply        back up index.html, write it and the ledgers; then run
                                     python3 filing.py --apply and python3 build.py --catalogue-only
    add --all to either              fill blanks across the whole archive, not only tracks from September 2026

The Spotify sync runs the same fill inside its staged import (spotify_sync.prepare).
"""
import collections
import datetime as dt
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent
try:
    import filing
except ImportError:  # loaded by file path (the sync and the tests do this): find filing.py beside this file
    import importlib.util
    _spec = importlib.util.spec_from_file_location('filing', ROOT / 'filing.py')
    filing = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(filing)

SINCE = 202609
VIBES = ('Feel Good', 'Groover', 'Sunshine', 'Deep & Mellow', 'Peak Time', 'Soulful', 'Instrumental Journey',
         'Ambient', 'Dark & Moody', 'Chill')
CRATES = ('Jazz', 'Soul & R&B', 'House', 'Disco & Boogie', 'Indie & Rock', 'Funk', 'Brazilian', 'Afro & World',
          'Downtempo', 'Electronic', 'Hip Hop', 'Reggae & Dub')
# The tags the mood folders filter on (MOODS in index.html), plus the playlist ones already in use.
TAGS = ('Soulful House', 'Deep & Techno', 'Classic Dance', 'Dance', 'Sunshine Dance', 'Chill Dance', 'Indie Disco',
        'Classic Jazz', 'New Jazz', 'Jazz', 'Cosmic & Spiritual', 'Meditative', 'Ambient', 'Lo-Fi & Chill', 'Balearic',
        'Classic Soul', 'Neo Soul Classics', 'New Wave Soul', 'Soul Disco Revival', 'Disco', 'Soul & Disco',
        'Yacht Rock & Soul Gliding', 'Classic Hip Hop', 'Modern Hip Hop', 'Hip Hop', 'Classic Indie', 'Modern Indie',
        'Indie', 'Brazilian', 'Brasil Novo', 'Brazilian Heat', 'Latin', 'Afrobeat & African', 'Reggae & Caribbean')
MAX_TAGS, MAX_CRATES = 3, 2
FIELDS = ('g', 'vb', 'c', 'tags')


def check_ear(ear):
    """Return the problems in a by-ear list; an entry with a problem is never applied."""
    problems = []
    for sid, entry in ear.items():
        if not isinstance(entry, dict):
            problems.append('%s: not an entry' % sid)
            continue
        vb, crates, tags, g = entry.get('vb'), entry.get('c'), entry.get('tags'), entry.get('g')
        if vb is not None and vb not in VIBES:
            problems.append('%s: mood "%s" is not one of the archive\'s ten' % (sid, vb))
        if crates is not None and (not isinstance(crates, list) or not crates or len(crates) > MAX_CRATES
                                   or any(c not in CRATES for c in crates)):
            problems.append('%s: crates %r are not one or two of the archive\'s twelve' % (sid, crates))
        if tags is not None and (not isinstance(tags, list) or not tags or len(tags) > MAX_TAGS
                                 or any(t not in TAGS for t in tags)):
            problems.append('%s: tags %r are not up to three of the archive\'s tags' % (sid, tags))
        if g is not None and (not isinstance(g, str) or not g.strip() or '<' in g or len(g) > 120):
            problems.append('%s: genre words are empty or malformed' % sid)
    return problems


def _blank(track, field):
    if field == 'c':
        return not filing.labels(track, 'c')
    if field == 'tags':
        return not track.get('tags')
    return not (track.get(field) or '').strip()


def propose(data, ear=None, since=SINCE):
    """Return the fills this module would make: only blanks, only tracks added from `since`."""
    ear = ear or {}
    bad = {p.split(':')[0] for p in check_ear(ear)}
    by_artist = collections.defaultdict(collections.Counter)
    for track in data:
        words = (track.get('g') or '').strip()
        if words:
            by_artist[filing._artists(track)[0]][words] += 1
    changes = []
    for index, track in enumerate(data):
        sid = track.get('sid')
        if (track.get('da') or 0) < since or not sid:
            continue
        entry = ear.get(sid) if sid not in bad else None
        change = {'i': index, 'sid': sid, 'a': track.get('a'), 't': track.get('t'), 'fill': {}}
        if _blank(track, 'g'):
            artist = filing._artists(track)[0]
            if entry and entry.get('g'):
                change['fill']['g'] = {'after': entry['g'].strip(), 'src': 'E'}
            elif len(sid) == 22 and artist in by_artist:
                change['fill']['g'] = {'after': by_artist[artist].most_common(1)[0][0], 'src': 'A'}
        if entry:
            for field in ('vb', 'c', 'tags'):
                if entry.get(field) and _blank(track, field):
                    change['fill'][field] = {'after': entry[field], 'src': 'E'}
        if change['fill']:
            changes.append(change)
    return changes


def apply(data, changes, filed_auto, genre_ledger, date):
    """Write the fills into `data` and the ledgers. Refuses to overwrite anything that is not blank."""
    stamp = date.replace('-', '')
    for change in changes:
        track = data[change['i']]
        if track.get('sid') != change['sid']:
            raise ValueError('Enrich change does not match its track.')
        for field, fill in change['fill'].items():
            if field not in FIELDS or not _blank(track, field):
                raise ValueError('Enrich would overwrite existing %s.' % field)
            value = fill['after']
            track[field] = list(value) if isinstance(value, list) else value
            if field == 'g':
                genre_ledger[change['sid']] = {'g': value, 'src': fill['src'], 'on': stamp}
            elif field in ('c', 'tags'):
                entry = filed_auto.setdefault(change['sid'], {})
                entry[field] = list(value)
                entry['by'] = 'ear'
                entry.setdefault('on', date)
    return len(changes)


def dump_ledger(ledger):
    return json.dumps(ledger, ensure_ascii=False, indent=0, sort_keys=True) + '\n'


def unfiled(data, since=SINCE):
    """Tracks added from `since` that still miss a crate, tags, a mood or genre words."""
    rows = []
    for index, track in enumerate(data):
        if (track.get('da') or 0) < since or not track.get('sid'):
            continue
        need = [f for f in ('c', 'tags', 'vb', 'g') if _blank(track, f)]
        if need:
            rows.append((index, track, need))
    return rows


def queue(data, ledger, ear):
    """Print the unfiled tracks with what is known about each, for filing by ear."""
    playlists_of = collections.defaultdict(list)
    for name in sorted(ledger):
        if not filing.MIXED_PLAYLIST.match(name):
            for sid in ledger[name]:
                playlists_of[sid].append(name)
    hints = collections.defaultdict(lambda: {'c': collections.Counter(), 'vb': collections.Counter()})
    for track in data:
        artist = filing._artists(track)[0]
        for crate in filing.labels(track, 'c'):
            hints[artist]['c'][crate] += 1
        if track.get('vb'):
            hints[artist]['vb'][track['vb']] += 1
    rows = [r for r in unfiled(data) if r[1]['sid'] not in ear]
    for _, track, need in rows:
        hint = hints[filing._artists(track)[0]]
        print(' | '.join([
            track['sid'], 'needs ' + ','.join({'c': 'crate', 'tags': 'tags', 'vb': 'mood', 'g': 'genre'}[f] for f in need),
            '%s — %s' % (track.get('a'), track.get('t')), '%s %s' % (track.get('al') or '', track.get('r') or ''),
            'genre: ' + (track.get('g') or '-'), 'crate: ' + (', '.join(filing.labels(track, 'c')) or '-'),
            'playlists: ' + (', '.join(playlists_of.get(track['sid'], [])) or '-'),
            'same artist: ' + (', '.join(k for k, _ in hint['c'].most_common(2)) or '-') + ' / '
            + (', '.join(k for k, _ in hint['vb'].most_common(2)) or '-')]))
    print('%d tracks added since %d still need filing and have no by-ear entry.' % (len(rows), SINCE))


def main():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    start = html.index('const DATA=') + len('const DATA=')
    data, size = json.JSONDecoder().raw_decode(html[start:])
    ear_path, filed_path, genre_path = ROOT / 'filing-by-ear.json', ROOT / 'filing-ledger.json', ROOT / 'genre-ledger.json'
    ear = json.loads(ear_path.read_text()) if ear_path.exists() else {}
    if 'queue' in sys.argv:
        queue(data, json.loads((ROOT / 'add-ledger.json').read_text()), ear)
        return
    problems = check_ear(ear)
    for problem in problems:
        print('by-ear entry skipped, ' + problem)
    since = 0 if '--all' in sys.argv else SINCE  # --all: the whole archive, not only tracks added from September 2026
    changes = propose(data, ear, since)
    counts = collections.Counter(f for c in changes for f in c['fill'])
    left = collections.Counter(f for _, t, need in unfiled(data, since) for f in need)
    summary = {'tracks': len(changes), 'genre': counts['g'], 'mood': counts['vb'], 'crate': counts['c'], 'tags': counts['tags'],
               'skipped_entries': len(problems),
               'left_blank_after': {f: left[f] - counts[f] for f in ('g', 'vb', 'c', 'tags')}}
    if '--apply' in sys.argv and changes:
        stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S')
        shutil.copy2(ROOT / 'index.html', ROOT / ('_backup-pre-enrich-%s.html' % stamp))
        filed_auto = json.loads(filed_path.read_text()) if filed_path.exists() else {}
        genre_ledger = json.loads(genre_path.read_text()) if genre_path.exists() else {}
        apply(data, changes, filed_auto, genre_ledger, dt.date.today().isoformat())
        packed = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
        (ROOT / 'index.html').write_text(html[:start] + packed + html[start + size:], encoding='utf-8')
        filed_path.write_text(dump_ledger(filed_auto))
        genre_path.write_text(dump_ledger(genre_ledger))
        summary['applied'] = True
        summary['backup'] = '_backup-pre-enrich-%s.html' % stamp
    for change in changes[:12]:
        print(change['a'], '|', change['t'], '|', {f: v['after'] for f, v in change['fill'].items()})
    print(json.dumps(summary))


if __name__ == '__main__':
    main()
