#!/usr/bin/env python3
"""Genre words for new tracks that arrived without any (28 Nov 2026, Ben: "update genres for the more recent tracks").

Since the direct Spotify sync started (Sep 2026) new tracks come in with no genre words. This fills `g` only where it
is empty, for tracks added from September 2026 with a real Spotify id, from sources already on disk, best first:

  A  the same artist's genre words on their other tracks (Spotify genres are per artist, so this is near certain)
  D  the Discogs styles of the release the track was matched to (enrichment/discogs-search.json)
  N  the genre tags NTS hosts used when they played the artist (enrichment/genre-dryrun-20261120.json)
  Z  Deezer's broad genre for the track, from the same dry run, only when nothing else exists

Nothing else on a track is touched. Every fill is listed in genre-ledger.json with its source.

    python3 genre_fill.py            preview
    python3 genre_fill.py --apply    back up index.html, write it and genre-ledger.json;
                                     then run: python3 filing.py --apply and python3 build.py --catalogue-only
"""
import collections
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SINCE = 202609


def words(items, limit=3):
    out = []
    for w in items:
        w = str(w or '').strip().lower()
        if w and w not in out:
            out.append(w)
    return ', '.join(out[:limit])


def propose(data, search, dry, since=SINCE):
    by_artist = {}
    for t in data:
        g = (t.get('g') or '').strip()
        if g:
            by_artist.setdefault(t['a'].split(';')[0].strip().lower(), collections.Counter())[g] += 1
    by_sid = {}
    for r in search.values():
        if r.get('id'):
            for sid in r.get('sids') or []:
                by_sid[sid] = r
    changes = []
    for i, t in enumerate(data):
        if (t.get('da') or 0) < since or (t.get('g') or '').strip() or len(t.get('sid') or '') != 22:
            continue
        a = t['a'].split(';')[0].strip().lower()
        g, src = '', ''
        if a in by_artist:
            g, src = by_artist[a].most_common(1)[0][0], 'A'
        elif t['sid'] in by_sid:
            r = by_sid[t['sid']]
            styles = r.get('style') or []
            g = words(styles) if styles else words(x.strip() for gg in (r.get('genre') or []) for x in str(gg).split('/'))
            src = 'D' if g else ''
        if not g and t['sid'] in dry:
            row = dry[t['sid']]
            nts = (row.get('nts') or {}).get('genres') or []
            strong = [w for w, n in nts if n >= 2]
            pick = strong[:3] if strong else [w for w, _ in nts[:2]]
            if pick:
                g, src = words(pick), 'N'
            elif (row.get('deezer') or {}).get('broad'):
                g, src = words(row['deezer']['broad']), 'Z'
        if g:
            changes.append({'i': i, 'sid': t['sid'], 'a': t['a'], 't': t['t'], 'g': g, 'src': src})
    return changes


def main():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    start = html.index('const DATA=') + len('const DATA=')
    data, size = json.JSONDecoder().raw_decode(html[start:])
    search = json.loads((ROOT / 'enrichment' / 'discogs-search.json').read_text())['records']
    dry_path = ROOT / 'enrichment' / 'genre-dryrun-20261120.json'
    dry = {r['sid']: r for r in json.loads(dry_path.read_text())['rows']} if dry_path.exists() else {}
    changes = propose(data, search, dry)
    by_src = collections.Counter(c['src'] for c in changes)
    blank = sum(1 for t in data if (t.get('da') or 0) >= SINCE and not (t.get('g') or '').strip() and len(t.get('sid') or '') == 22)
    print('%d blanks since Sep 2026; filling %d (artist %d, Discogs %d, NTS %d, Deezer %d); %d left blank'
          % (blank, len(changes), by_src['A'], by_src['D'], by_src['N'], by_src['Z'], blank - len(changes)))
    for c in changes[:8]:
        print('  %s  %s — %s  ->  %s' % (c['src'], c['a'][:28], c['t'][:30], c['g']))
    if '--apply' not in sys.argv:
        return
    stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S')
    shutil.copy2(ROOT / 'index.html', ROOT / ('_backup-pre-genres-%s.html' % stamp))
    for c in changes:
        data[c['i']]['g'] = c['g']
    packed = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    (ROOT / 'index.html').write_text(html[:start] + packed + html[start + size:], encoding='utf-8')
    ledger_path = ROOT / 'genre-ledger.json'
    ledger = json.loads(ledger_path.read_text()) if ledger_path.exists() else {}
    for c in changes:
        ledger[c['sid']] = {'g': c['g'], 'src': c['src'], 'on': stamp[:8]}
    ledger_path.write_text(json.dumps(ledger, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
    print('applied; backup _backup-pre-genres-%s.html' % stamp)


if __name__ == '__main__':
    main()
