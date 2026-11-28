#!/usr/bin/env python3
"""Build on-this-day.json: for each calendar day, your most-played archive track that day in each past year.

Reads the latest Spotify Extended Streaming History (~/desk-screen/data/spotify-history) plus the private
recently-played log after it (~/desk-screen/data/spotify-recent/plays.json). Counts plays of 30 s or more,
archive tracks only, and leaves out the same tracks the Stats panels leave out (children's songs, football).
Output, compact: {"version": 1, "to": "YYYY-MM-DD", "days": {"MM-DD": [[year, sid, plays_that_day, tracks_that_day], ...]}}
newest year first. No times of day, no other detail.
"""
import collections, glob, importlib.util, json, os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOME = Path.home()
EXPORT = HOME / 'desk-screen' / 'data' / 'spotify-history'
LOG = HOME / 'desk-screen' / 'data' / 'spotify-recent' / 'plays.json'

_spec = importlib.util.spec_from_file_location('refresh_listening', ROOT / 'refresh-listening.py')
rl = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rl)


def main():
    html = (ROOT / 'index.html').read_text()
    start = html.index('const DATA=') + len('const DATA=')
    data, _ = json.JSONDecoder().raw_decode(html[start:])
    archive = {t['sid'] for t in data if len(t.get('sid') or '') == 22}
    skip = rl.excluded_sids(data)
    rows = []
    for path in sorted(glob.glob(str(EXPORT / 'Streaming_History_Audio_*.json'))):
        rows += json.load(open(path))
    end = max((r.get('ts') or '') for r in rows) if rows else ''
    try:
        rows += [p for p in json.load(open(LOG))['plays'] if p['ts'] > end]
    except FileNotFoundError:
        pass
    per = collections.defaultdict(collections.Counter)
    last = ''
    for r in rows:
        uri = r.get('spotify_track_uri') or ''
        if not uri.startswith('spotify:track:') or (r.get('ms_played') or 0) < 30000:
            continue
        sid = uri.split(':')[-1]
        if sid not in archive or not rl.in_panels(r, skip):
            continue
        day = (r.get('ts') or '')[:10]
        if len(day) == 10:
            per[day][sid] += 1
            last = max(last, day)
    days = collections.defaultdict(list)
    for day, c in per.items():
        sid, n = c.most_common(1)[0]
        days[day[5:]].append([int(day[:4]), sid, n, len(c)])
    for k in days:
        days[k].sort(key=lambda x: -x[0])
    out = {'version': 1, 'to': last, 'days': dict(sorted(days.items()))}
    text = json.dumps(out, separators=(',', ':'))
    (ROOT / 'on-this-day.json').write_text(text)
    print(f'{len(per)} days with plays, to {last}; {len(text) / 1e3:.0f} KB')


if __name__ == '__main__':
    main()
