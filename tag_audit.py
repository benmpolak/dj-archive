#!/usr/bin/env python3
"""Tag accuracy pass over the whole archive (19 Dec 2026, Ben: "tagging or updating tags so they are more accurate generally").

The tags are the words the mood folders filter on (MOODS in index.html). They were assigned in bulk
from playlists, and some contradict the record itself. This fixes only what the record's own data
proves, and lists every change so it can be read and undone:

  era     a "new" tag on an old record. The release year of an old record is reliable (a 1977 album
          cannot be New Jazz), so the tag moves to its classic counterpart.
          New Jazz -> Classic Jazz (before 1990), Modern Hip Hop -> Classic Hip Hop (before 2000),
          Modern Indie -> Classic Indie (before 1995), New Wave Soul -> Neo Soul Classics (before 1995).
          The counterpart goes on only where the record sits in that crate (Jazz, Hip Hop, Indie & Rock,
          Soul & R&B); on any other record the wrong tag is simply taken off.
  modern  Classic Jazz on a record from 2010 on whose genre words are all modern (nu jazz, jazz house,
          lo-fi, neo soul, hip hop ...). A reissue of an old record keeps the tag: its words are
          classic ones. New Jazz is added when the words say nu jazz, indie jazz or uk jazz.
  stray   Classic Jazz on a record with genre words, none of them jazz, and no Jazz crate;
          Soulful House on a record with genre words, none of them house, garage or disco, and no
          House crate.

Nothing else is touched: no crates, moods, genre words, plays or dates, and never a track's last tag
unless a replacement goes in. The other direction (Classic Hip Hop on a 2014 release) is NOT changed:
the year of a recent release is often a reissue.

    python3 tag_audit.py            preview with counts and examples
    python3 tag_audit.py --apply    back up index.html, write it and tag-fixes.json;
                                    then run: python3 build.py --catalogue-only
    python3 tag_audit.py --undo     put back every tag recorded in tag-fixes.json that is still as this left it
"""
import collections
import datetime as dt
import json
from pathlib import Path
import random
import shutil
import sys

ROOT = Path(__file__).resolve().parent
# (new tag, classic counterpart, year the new tag starts, crate the record must sit in to get the counterpart)
ERA = (('New Jazz', 'Classic Jazz', 1990, 'Jazz'), ('Modern Hip Hop', 'Classic Hip Hop', 2000, 'Hip Hop'),
       ('Modern Indie', 'Classic Indie', 1995, 'Indie & Rock'), ('New Wave Soul', 'Neo Soul Classics', 1995, 'Soul & R&B'))
MODERN_WORDS = ('nu jazz', 'indie jazz', 'jazz house', 'jazz rap', 'jazz beats', 'uk jazz', 'lo-fi', 'house', 'neo soul',
                'r&b', 'hip hop', 'broken beat', 'ambient jazz', 'experimental jazz')
NEW_JAZZ_WORDS = ('nu jazz', 'indie jazz', 'uk jazz')
JAZZ_WORDS = ('jazz', 'bop', 'fusion', 'swing', 'big band')
HOUSE_WORDS = ('house', 'garage', 'disco', 'techno', 'uk funky')


def words(track):
    return [w.strip().lower() for w in (track.get('g') or '').split(',') if w.strip()]


def fix(track):
    """Return (new tags, reasons) for one track; ([same list], []) when nothing is wrong."""
    tags = list(track.get('tags') or [])
    if not tags:
        return tags, []
    year, crates, ws, why = track.get('r') or 0, track.get('c') or [], words(track), []
    for new, classic, before, crate in ERA:
        if new in tags and 0 < year < before:
            # the classic counterpart only where the record sits in that crate; otherwise the tag just goes
            swap = crate in crates and classic not in tags and not (classic == 'Neo Soul Classics' and year < 1988)
            tags = [classic if (t == new and swap) else t for t in tags if t != new or swap]
            why.append('era: %s on a %d record' % (new, year))
    if 'Classic Jazz' in tags and year >= 2010 and ws and all(any(k in w for k in MODERN_WORDS) for w in ws):
        tags.remove('Classic Jazz')
        if 'New Jazz' not in tags and any(k in w for w in ws for k in NEW_JAZZ_WORDS):
            tags.append('New Jazz')
        why.append('modern: Classic Jazz on a %d record filed as %s' % (year, ', '.join(ws[:3])))
    if 'Classic Jazz' in tags and ws and 'Jazz' not in crates and not any(k in w for w in ws for k in JAZZ_WORDS):
        tags.remove('Classic Jazz')
        why.append('stray: Classic Jazz, but no Jazz crate and no jazz word (%s)' % ', '.join(ws[:3]))
    if 'Soulful House' in tags and ws and 'House' not in crates and not any(k in w for w in ws for k in HOUSE_WORDS):
        tags.remove('Soulful House')
        why.append('stray: Soulful House, but no House crate and no house word (%s)' % ', '.join(ws[:3]))
    if not tags:  # never strip a track bare
        return list(track.get('tags') or []), []
    return tags, why


def propose(data):
    changes = []
    for index, track in enumerate(data):
        after, why = fix(track)
        if why and after != (track.get('tags') or []):
            changes.append({'i': index, 'sid': track.get('sid'), 'a': track.get('a'), 't': track.get('t'), 'r': track.get('r') or 0,
                            'before': list(track.get('tags') or []), 'after': after, 'why': why})
    return changes


def load():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    start = html.index('const DATA=') + len('const DATA=')
    data, size = json.JSONDecoder().raw_decode(html[start:])
    return html, start, size, data


def save(html, start, size, data, label):
    stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S')
    shutil.copy2(ROOT / 'index.html', ROOT / ('_backup-pre-%s-%s.html' % (label, stamp)))
    packed = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    (ROOT / 'index.html').write_text(html[:start] + packed + html[start + size:], encoding='utf-8')
    return '_backup-pre-%s-%s.html' % (label, stamp)


def main():
    html, start, size, data = load()
    ledger_path = ROOT / 'tag-fixes.json'
    ledger = json.loads(ledger_path.read_text()) if ledger_path.exists() else {}
    if '--undo' in sys.argv:
        by_sid = {t.get('sid'): t for t in data}
        undone = 0
        for sid, entry in ledger.items():
            track = by_sid.get(sid)
            if track is not None and (track.get('tags') or []) == entry['after']:
                track['tags'] = list(entry['before'])
                undone += 1
        if undone:
            print('backup', save(html, start, size, data, 'tagundo'))
        print('%d of %d recorded tag changes put back.' % (undone, len(ledger)))
        return
    changes = propose(data)
    kinds = collections.Counter(w.split(':')[0] for c in changes for w in c['why'])
    print('%d tracks would change: %s' % (len(changes), dict(kinds)))
    random.seed(19)
    for kind in ('era', 'modern', 'stray'):
        some = [c for c in changes if any(w.startswith(kind) for w in c['why'])]
        for c in random.sample(some, min(6, len(some))):
            print('  %-6s %s — %s (%s): %s -> %s' % (kind, (c['a'] or '')[:26], (c['t'] or '')[:26], c['r'], c['before'], c['after']))
    if '--apply' in sys.argv and changes:
        today = dt.date.today().isoformat()
        for c in changes:
            data[c['i']]['tags'] = list(c['after'])
            ledger[c['sid']] = {'a': c['a'], 't': c['t'], 'before': c['before'], 'after': c['after'], 'why': c['why'], 'on': today}
        print('backup', save(html, start, size, data, 'tagfix'))
        ledger_path.write_text(json.dumps(ledger, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
        print('applied; every change is in tag-fixes.json')


if __name__ == '__main__':
    main()
