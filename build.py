#!/usr/bin/env python3
"""Rebuild source modules and the small shared desk-screen catalogue.
No fetching, credentials, playlist mutations or deployment.
"""
import argparse, hashlib, importlib.util, json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent

def assemble_wiki():
    """Keep room helpers private to refresh.js. Playlist-only staging can omit the UI sources."""
    if not (ROOT / 'wiki').is_dir():
        return
    for ext in ('js', 'css'):
        target = ROOT / ('refresh.' + ext)
        source = target.read_text()
        begin, end = '/* BEGIN MUSIC WIKI (generated from wiki/) */', '/* END MUSIC WIKI */'
        modules = ['shell', 'mine', 'discover', 'connections', 'studio', 'ear', 'finds', 'globe', 'network', 'parallel', 'scan', 'dig', 'web', 'threads', 'trail', 'selector', 'shelves', 'guide', 'browse', 'surf', 'playlistways', 'front', 'welcome', 'route', 'look', 'paths', 'arrival', 'sounds', 'record', 'playing']
        if ext == 'js':
            modules.extend(['yacht', 'listening', 'dance-runs', 'groove-runs', 'world-runs', 'mood-journeys', 'quiet-moods', 'warm-moods', 'night-moods', 'pairs', 'turns', 'land', 'origins', 'recordings', 'atlas', 'research', 'infobox', 'geography', 'venues', 'sphere', 'stories', 'credits', 'lookup', 'lineage'])
        parts = [(ROOT / 'wiki' / (module + '.' + ext)).read_text().rstrip() for module in modules]
        body = '\n\n'.join([begin, *parts, end])
        if ext == 'js':
            graph = ROOT / 'wiki' / 'constellation.json'
            rev = hashlib.sha256(graph.read_bytes()).hexdigest()[:12]
            body = body.replace('__CREDITS_REV__', rev)
        if source.count(begin) != 1 or source.count(end) != 1:
            raise RuntimeError('Missing wiki markers in ' + target.name)
        updated = source[:source.index(begin)] + body + source[source.index(end) + len(end):]
        if updated != source:
            target.write_text(updated)


def main(catalogue_only=False):
    assemble_wiki()
    path = ROOT / 'index.html'
    html = path.read_text()
    start = html.index('const DATA=') + len('const DATA=')
    data, _ = json.JSONDecoder().raw_decode(html[start:])
    before = hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()
    for name, tag, ident in [('dealer.js', 'script', 'dealer-js'), ('guest.js', 'script', 'guest-js'), ('design-pass.css', 'style', 'design-pass')]:
        source = (ROOT / name).read_text()
        if name == 'guest.js':
            source = source.replace('/*__GUEST_ART__*/{}', (ROOT / 'guest-art.json').read_text().strip())
            records = ROOT / 'vinyl-records.json'
            source = source.replace('/*__VINYL_RECORDS__*/[]', records.read_text().strip().replace('<', '\\u003c') if records.exists() else '[]')
            if '/*__ROTATION_EVIDENCE__*/{}' in source:
                # Loaded by path: the daily job runs this file with -I, which hides the script's own folder.
                spec = importlib.util.spec_from_file_location('rotation_evidence', ROOT / 'rotation_evidence.py')
                rotation_evidence = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(rotation_evidence)
                notes = json.loads((ROOT / 'sleeve-notes.json').read_text())
                vinyl = json.loads(records.read_text()) if records.exists() else []
                joins = rotation_evidence.joins(data, notes, vinyl)
                public = json.dumps(joins, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
                source = source.replace('/*__ROTATION_EVIDENCE__*/{}', public)
        pattern = rf'<{tag} id="{ident}">.*?</{tag}>'
        html, n = re.subn(pattern, lambda _: f'<{tag} id="{ident}">\n{source}\n</{tag}>', html, count=1, flags=re.S)
        if n != 1:
            raise RuntimeError(f'Missing injection marker: {ident}')
    # Version the refresh files in the page's hook so a new page never runs with a cached old refresh.
    for name, attr in (('refresh.css', 'href'), ('refresh.js', 'src'), ('music-core.js', 'src'), ('music-home.js', 'src')):
        if (ROOT / name).exists():
            v = hashlib.sha256((ROOT / name).read_bytes()).hexdigest()[:10]
            html = re.sub(rf'{attr}="{re.escape(name)}(?:\?v=[0-9a-f]+)?"', f'{attr}="{name}?v={v}"', html, count=1)
    after, _ = json.JSONDecoder().raw_decode(html[html.index('const DATA=') + len('const DATA='):])
    assert hashlib.sha256(json.dumps(after, sort_keys=True).encode()).hexdigest() == before
    path.write_text(html)
    # Small device requests a shard using the first character of a Spotify ID.
    # Public musical metadata only; no tokens, private notes or listening history.
    out = ROOT / 'music'
    out.mkdir(exist_ok=True)
    shards = {}
    art = json.loads((ROOT / 'guest-art.json').read_text())
    for t in data:
        sid = t.get('sid', '')
        if not re.fullmatch(r'[A-Za-z0-9]{22}', sid):
            continue
        row = {k: t.get(k) for k in ['a','t','al','r','tp','vb','c','vy','did']}
        row.update({'id': 'sp:' + sid, 'sid': sid})
        if sid in art: row['art'] = art[sid]
        shards.setdefault(sid[0], {})[sid] = row
    for key, rows in shards.items():
        (out / f'tracks-{key}.json').write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
    manifest = {'version': 1, 'trackCount': len(data), 'spotifyTracks': sum(len(s) for s in shards.values()),
                'catalogueRevision': before[:16], 'shards': sorted(shards), 'lookup': 'tracks-{firstCharacterOfSpotifyId}.json',
                'gigs': '../gigs-data.json', 'selectionContract': '../music-core.js'}
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=2))
    if catalogue_only:
        print(f'Built {len(data):,} unchanged tracks and {len(shards)} catalogue shards; Gig Radar untouched.')
        return
    spec = importlib.util.spec_from_file_location('gigs', ROOT / 'gigs-fetch.py')
    gigs = importlib.util.module_from_spec(spec);spec.loader.exec_module(gigs)
    payload = json.loads((ROOT / 'gigs-data.json').read_text())
    artists = gigs.load_artists();matches = gigs.hydrate_saved_matches(payload, artists)
    gigs.save_matches(matches, payload['generated'], payload['events'],
                      payload.get('source_counts', {}), payload.get('carried_from', {}))
    for filename, public in [('gigs.html', False), ('gigs-share.html', True)]:
        gigs.render(matches, payload['events'], len(artists), gigs.existing_sources_note(), str(ROOT / filename), public=public, generated=payload['generated'])
    print(f'Built {len(data):,} unchanged tracks, {len(matches)} verified gigs and {len(shards)} catalogue shards.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--catalogue-only', action='store_true', help='Rebuild music without refreshing unrelated Gig Radar content')
    main(parser.parse_args().catalogue_only)
