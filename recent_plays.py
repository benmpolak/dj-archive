#!/usr/bin/env python3
"""Keep the archive's play counts current between Spotify history exports.

  python3 recent_plays.py connect          one-time: approve Spotify's "recently played" permission
  python3 recent_plays.py poll             read the last 50 plays and add new ones to the private log
  python3 recent_plays.py apply [--publish]
                                           fold logged plays newer than the export into index.html
                                           (play counts, windows and panels, via refresh-listening.py),
                                           rebuild, test, and with --publish commit index.html and push

The play log lives outside the repository (~/desk-screen/data/spotify-recent/plays.json), in the same
format as Spotify's Extended Streaming History, so refresh-listening.py reads it unchanged. Only plays
after the last full export are added, so nothing is counted twice. Spotify's recently-played list only
holds 50 tracks, so poll every couple of hours. Stops at the first HTTP 429 and does nothing else.
"""
import datetime as dt
import glob
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOME = Path.home()
PRIVATE = HOME / 'desk-screen' / '.secrets' / 'archive-recent'
DATA_DIR = HOME / 'desk-screen' / 'data' / 'spotify-recent'
LOG = DATA_DIR / 'plays.json'
EXPORT = HOME / 'desk-screen' / 'data' / 'spotify-history'   # latest Extended Streaming History, unzipped
SCOPE = 'user-read-recently-played'

_spec = importlib.util.spec_from_file_location('spotify_sync', ROOT / 'spotify_sync.py')
sync = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sync)


def config():
    return json.loads((ROOT / 'spotify-sync.json').read_text())


def load_log():
    try:
        return json.loads(LOG.read_text())
    except FileNotFoundError:
        return {'cursor_ms': 0, 'plays': []}


def to_row(item):
    """One recently-played item as an Extended Streaming History row."""
    tr = item.get('track') or {}
    ts = dt.datetime.fromisoformat(item['played_at'].replace('Z', '+00:00')).astimezone(dt.timezone.utc)
    return {
        'ts': ts.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'ms_played': int(tr.get('duration_ms') or 30000),   # the list only holds plays Spotify counted (30 s or more)
        'master_metadata_track_name': tr.get('name'),
        'master_metadata_album_artist_name': ((tr.get('artists') or [{}])[0]).get('name'),
        'master_metadata_album_album_name': (tr.get('album') or {}).get('name'),
        'spotify_track_uri': 'spotify:track:' + tr['id'] if tr.get('id') else None,
        'source': 'recently-played',
    }


def merge(log, items):
    """Add new plays, keyed by time and track, newest cursor kept. Returns how many were new."""
    seen = {(p['ts'], p['spotify_track_uri']) for p in log['plays']}
    added = 0
    for item in items:
        if not (item.get('track') or {}).get('id'):
            continue
        row = to_row(item)
        key = (row['ts'], row['spotify_track_uri'])
        if key in seen:
            continue
        seen.add(key)
        log['plays'].append(row)
        added += 1
        ms = int(dt.datetime.fromisoformat(item['played_at'].replace('Z', '+00:00')).timestamp() * 1000)
        log['cursor_ms'] = max(log.get('cursor_ms', 0), ms)
    log['plays'].sort(key=lambda r: r['ts'])
    return added


def poll():
    cfg = config()
    token = sync.access_token(cfg, PRIVATE)
    log = load_log()
    url = sync.API + 'me/player/recently-played?' + urllib.parse.urlencode({'limit': 50})
    try:
        data = sync.request_json(url, token=token)
    except urllib.error.HTTPError as e:
        if e.code == 429:
            print('Spotify asked us to slow down (429). Stopped; next poll will try again.')
            return 0
        raise
    added = merge(log, data.get('items') or [])
    log['polled_at'] = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    sync.private_json(LOG, log)
    print(f'{added} new plays logged ({len(log["plays"])} in the log).')
    return added


def export_end(folder):
    last = ''
    for path in glob.glob(os.path.join(folder, 'Streaming_History_Audio_*.json')):
        if os.path.basename(path).startswith('Streaming_History_Audio_zz'):
            continue
        for r in json.load(open(path)):
            if r.get('ts', '') > last:
                last = r['ts']
    return last


def newer_rows(log, end):
    return [p for p in log['plays'] if p['ts'] > end]


def apply(publish=False):
    if not glob.glob(str(EXPORT / 'Streaming_History_Audio_*.json')):
        raise SystemExit(f'No Spotify history export in {EXPORT}. Unzip the latest "Spotify Extended Streaming History" there.')
    end = export_end(str(EXPORT))
    rows = newer_rows(load_log(), end)
    print(f'Export runs to {end[:10]}; {len(rows)} logged plays since then.')
    if not rows:
        return
    if publish:
        dirty = subprocess.run(['git', 'status', '--porcelain', '--', 'index.html'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if dirty:
            raise SystemExit('index.html has unpublished changes; not touching it. Publish or discard those first.')
    with tempfile.TemporaryDirectory(prefix='archive-plays-') as tmp:
        for path in glob.glob(str(EXPORT / 'Streaming_History_Audio_*.json')):
            os.symlink(path, os.path.join(tmp, os.path.basename(path)))
        with open(os.path.join(tmp, 'Streaming_History_Audio_zz_recent.json'), 'w') as f:
            json.dump(rows, f)
        subprocess.run([sys.executable, '-I', str(ROOT / 'refresh-listening.py'), tmp, '--apply'], cwd=ROOT, check=True)
    subprocess.run([sys.executable, '-I', str(ROOT / 'build_on_this_day.py')], cwd=ROOT, check=True)
    subprocess.run([sys.executable, '-I', str(ROOT / 'build.py'), '--catalogue-only'], cwd=ROOT, check=True)
    subprocess.run([sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-q'], cwd=ROOT, check=True)
    if not publish:
        print('Applied locally. Run with --publish to commit and push.')
        return
    changed = subprocess.run(['git', 'status', '--porcelain', '--', 'index.html', 'music', 'on-this-day.json'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if not changed:
        print('No change to publish.')
        return
    day = rows[-1]['ts'][:10]
    subprocess.run(['git', 'add', 'index.html', 'music', 'on-this-day.json'], cwd=ROOT, check=True)
    subprocess.run(['git', 'commit', '-q', '-m', f'Play counts to {day} (recently played, {len(rows)} plays since the {end[:10]} export)'], cwd=ROOT, check=True)
    subprocess.run(['git', 'push', '-q', 'origin', 'main'], cwd=ROOT, check=True)
    print(f'Published play counts to {day}.')


def main():
    args = sys.argv[1:]
    if not args or args[0] not in ('connect', 'poll', 'apply'):
        print(__doc__)
        sys.exit(2)
    try:
        if args[0] == 'connect':
            sync.SCOPES = SCOPE
            sync.connect(config(), PRIVATE)
        elif args[0] == 'poll':
            poll()
        else:
            apply(publish='--publish' in args)
    except sync.SyncError as e:
        print('Stopped: ' + str(e), file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
