#!/usr/bin/env python3
"""Covers for the records Ben owns, from his Discogs collection listing (28 Nov 2026).

The collection endpoint returns each release's cover image and thumbnail, 100 records a page, so the whole
collection is a handful of requests. Writes discogs-covers.json at the archive root: {did: [cover, thumb]}.
The archive uses these only where Spotify has no sleeve (vinyl-only records such as Suze Ijó's Ritual Of Dance).
Reads the token from ~/desk-screen/.secrets/discogs-token (never printed). One Discogs script at a time.
"""
import json
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'discogs-covers.json'
UA = 'DJArchiveEnrichment/0.1'
USER = 'benmpolak'
TOKEN_FILE = Path.home() / 'desk-screen' / '.secrets' / 'discogs-token'
SLEEP = 1.3


def get(path, token):
    time.sleep(SLEEP)
    req = urllib.request.Request('https://api.discogs.com' + path, headers={'User-Agent': UA, 'Accept': 'application/json', 'Authorization': 'Discogs token=' + token})
    with urllib.request.urlopen(req, timeout=25) as r:
        remaining = r.headers.get('X-Discogs-Ratelimit-Remaining')
        if remaining is not None and int(remaining) < 6:
            time.sleep(12)
        return json.loads(r.read().decode('utf-8'))


def main():
    token = TOKEN_FILE.read_text().strip()
    covers, page, pages = {}, 1, 1
    while page <= pages:
        try:
            d = get('/users/%s/collection/folders/0/releases?per_page=100&page=%d&sort=added&sort_order=desc' % (USER, page), token)
        except urllib.error.HTTPError as e:
            print('stopped at page %d: HTTP %d' % (page, e.code))
            break
        pages = int(d.get('pagination', {}).get('pages', 1))
        for it in d.get('releases', []):
            b = it.get('basic_information') or {}
            cover, thumb = b.get('cover_image') or '', b.get('thumb') or ''
            if cover and 'spacer.gif' not in cover:
                covers[str(it.get('id') or b.get('id'))] = [cover, thumb or cover]
        print('page %d of %d: %d covers so far' % (page, pages, len(covers)))
        page += 1
    out = {'version': 1, 'updated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'source': 'Discogs collection of ' + USER, 'covers': covers}
    tmp = OUT.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':'), sort_keys=True))
    os.replace(tmp, OUT)
    print('wrote %d covers to %s' % (len(covers), OUT.name))


if __name__ == '__main__':
    main()
