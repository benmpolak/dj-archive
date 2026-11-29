#!/usr/bin/env python3
"""Build sleeve-notes.json for the archive's record viewer.

Offline only: reads the Discogs files already in this folder and the archive's
DATA line, writes ../sleeve-notes.json. No network, no tokens.

Vinyl tracks (with a Discogs release id) use the exact pressing Ben owns
(discogs-releases.json), plus the original pressing from discogs-masters.json:
its year and label, and (since 29 Nov 2026) its credits where the copy on the
shelf is a reissue that does not print them ('ocr' for the record, 'otc' by
track title), so the sleeve wall and Sleeve notes can show who played on the
first release.
Other tracks use the earliest matching pressing found by discogs_search.py, and
are marked as such so the page never claims it is the copy on the shelf.
"""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.dont_write_bytecode = True

SKIP_ROLES = re.compile(r'management|a&r|coordinat|legal|copyright|licensed|marketing|booking|executive|admin|other|liner notes', re.I)
FIRST_ROLES = ['producer', 'produced', 'arranged', 'written', 'composed', 'lyrics', 'music by', 'remix', 'mixed', 'vocals', 'featuring']
LAST_ROLES = ['engineer', 'recorded', 'mastered', 'lacquer', 'artwork', 'design', 'photography', 'painting', 'illustration', 'layout']
COMPANY_TYPES = ('Recorded At', 'Mixed At', 'Pressed By', 'Mastered At')


def clean_name(person):
    name = (person.get('anv') or person.get('name') or '').strip()
    name = re.sub(r'\s*\(\d+\)$', '', name).rstrip('*').strip()
    return name


def clean_role(role):
    role = re.sub(r'\s*\[[^\]]*(?:\]|$)', '', role or '').strip()  # also an unclosed [.. from Discogs
    return role.rstrip(',').strip()


def role_rank(role):
    low = role.lower()
    for i, key in enumerate(FIRST_ROLES):
        if key in low:
            return (0, i)
    for i, key in enumerate(LAST_ROLES):
        if key in low:
            return (2, i)
    return (1, 0)


def group(people, limit_names=6):
    """[(role, [names])] in a useful reading order, roles merged, duplicates dropped."""
    roles = {}
    for p in people:
        for role in (clean_role(r) for r in re.split(r',(?![^\[]*\])', p.get('role') or '')):  # commas inside [..] belong to one role
            if not role or SKIP_ROLES.search(role):
                continue
            name = clean_name(p)
            if not name:
                continue
            names = roles.setdefault(role, [])
            if name not in names:
                names.append(name)
    ordered = sorted(roles.items(), key=lambda kv: role_rank(kv[0]))
    return [[role, names[:limit_names]] for role, names in ordered]


def norm_title(s):
    s = (s or '').lower()
    s = re.sub(r'\s*[\(\[].*?[\)\]]', '', s)
    s = re.sub(r'\s+-\s+.*$', '', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def label_line(labels):
    seen = []
    for lab in labels or []:
        name = re.sub(r'\s*\(\d+\)$', '', lab.get('name', '')).strip()
        cat = (lab.get('catno') or '').strip()
        text = name + (' ' + cat if cat and cat.lower() != 'none' else '')
        if name and text not in seen:
            seen.append(text)
    return ' / '.join(seen[:2])


def positions(tracks):
    """Exact positions named in a credit's `tracks`. Ranges are ignored rather than guessed."""
    if not tracks or ' to ' in tracks:
        return set()
    return {t.strip() for t in tracks.split(',') if t.strip()}


def from_owned(rel, masters, originals):
    fmt = []
    for f in rel.get('formats') or []:
        desc = [d for d in f.get('descriptions') or [] if d not in ('Stereo', 'Album')]
        fmt.append(', '.join(([f['name']] if f.get('name') and f['name'] != 'Vinyl' else []) + desc))
    note = {
        'u': rel['id'], 'k': 'owned',
        'l': label_line(rel.get('labels')),
        'y': rel.get('year') or None, 'co': rel.get('country') or None,
        'f': '; '.join(x for x in fmt if x) or None,
        'st': (rel.get('styles') or [])[:4],
        'cr': group([p for p in rel.get('extraartists') or [] if not p.get('tracks')]),
        'at': [[c['type'].replace(' At', '').replace(' By', ''), re.sub(r'\s*\(\d+\)$', '', c['name'])]
               for c in rel.get('companies') or [] if c.get('type') in COMPANY_TYPES][:4],
    }
    master = masters.get(str(rel.get('master_id'))) if rel.get('master_id') else None
    if master:
        orig = originals.get(str(master.get('main_release')))
        oy = master.get('year')
        olabel = label_line(orig.get('labels')[:1]) if orig and orig.get('labels') else ''
        if oy and (oy != rel.get('year') or (olabel and olabel.split(' ')[0] not in note['l'])):
            note['o'] = {'y': oy, 'l': olabel or None, 'co': (orig or {}).get('country') or None}
        if orig and str(orig.get('id')) != str(rel.get('id')):
            have = {(r, n) for r, ns in note['cr'] for n in ns}
            for t in rel.get('tracklist') or []:
                for p in t.get('extraartists') or []:
                    for r in re.split(r',(?![^\[]*\])', p.get('role') or ''):
                        have.add((clean_role(r), clean_name(p)))
            for p in rel.get('extraartists') or []:
                for r in re.split(r',(?![^\[]*\])', p.get('role') or ''):
                    have.add((clean_role(r), clean_name(p)))
            ocr = [[r, [n for n in ns if (r, n) not in have]] for r, ns in group([p for p in orig.get('extraartists') or [] if not p.get('tracks')])]
            ocr = [x for x in ocr if x[1]]
            if ocr:
                note['ocr'] = ocr
            obp = {}
            for p in orig.get('extraartists') or []:
                for pos in positions(p.get('tracks')):
                    obp.setdefault(pos, []).append(p)
            otc = {}
            for t in orig.get('tracklist') or []:
                if t.get('type', 'track') != 'track':
                    continue
                g = [[r, [n for n in ns if (r, n) not in have]] for r, ns in group(list(t.get('extraartists') or []) + obp.get(t.get('position', ''), []))]
                g = [x for x in g if x[1]]
                key = norm_title(t.get('title'))
                if key and g:
                    otc[key] = g
            if otc:
                note['otc'] = otc
    tc = {}
    by_pos = {}
    for p in rel.get('extraartists') or []:
        for pos in positions(p.get('tracks')):
            by_pos.setdefault(pos, []).append(p)
    for t in rel.get('tracklist') or []:
        if t.get('type', 'track') != 'track':
            continue
        people = list(t.get('extraartists') or []) + by_pos.get(t.get('position', ''), [])
        g = group(people)
        key = norm_title(t.get('title'))
        if key:
            tc[key] = {'p': t.get('position') or None, 'cr': g}
    note['tc'] = tc
    # full tracklist of the copy on the shelf, for opening a record in place on the archive's pages
    note['tl'] = [[t.get('position') or '', t.get('title') or '', t.get('duration') or '']
                  for t in rel.get('tracklist') or [] if t.get('type', 'track') == 'track' and t.get('title')]
    return note


def from_search(rec):
    note = {
        'u': rec['id'], 'k': 'found',
        'l': label_line([{'name': n, 'catno': rec.get('catno') if i == 0 else ''} for i, n in enumerate((rec.get('label') or [])[:2])]),
        'y': int(rec['year']) if str(rec.get('year') or '').isdigit() else None,
        'co': rec.get('country') or None,
        'f': ', '.join(rec.get('format') or []) or None,
        'st': (rec.get('style') or [])[:4],
        'cr': group([p for p in rec.get('credits') or [] if not p.get('tracks')]),
        'n': rec.get('tracks') if isinstance(rec.get('tracks'), int) else None,
    }
    tc = {}
    for t in rec.get('track_credits') or []:
        key = norm_title(t.get('title'))
        if key:
            tc[key] = {'cr': group(t.get('people') or [])}
    note['tc'] = tc
    return note


def prune(note):
    out = {k: v for k, v in note.items() if v not in (None, '', [], {})}
    if 'tc' in out:
        out['tc'] = {k: {kk: vv for kk, vv in v.items() if vv not in (None, [], '')} for k, v in out['tc'].items() if v.get('cr')}
        if not out['tc']:
            del out['tc']
    return out


def main():
    html = (ROOT / 'index.html').read_text()
    start = html.index('const DATA=') + len('const DATA=')
    data, _ = json.JSONDecoder().raw_decode(html[start:])
    releases = json.loads((HERE / 'discogs-releases.json').read_text())['releases']
    deeper = json.loads((HERE / 'discogs-masters.json').read_text())
    search = json.loads((HERE / 'discogs-search.json').read_text())['records']

    notes, by_did, by_sid = {}, {}, {}
    for did, rel in releases.items():
        notes['d' + str(rel['id'])] = prune(from_owned(rel, deeper['masters'], deeper['originals']))
        by_did[str(rel['id'])] = 'd' + str(rel['id'])
    for rec in search.values():
        # A match found only through a track on a differently titled release may be another record.
        if not rec.get('id') or rec.get('matched_by') == 'artist+track, different release title':
            continue
        key = 's' + str(rec['id'])
        if key not in notes:
            notes[key] = prune(from_search(rec))
        for sid in rec.get('sids') or []:
            by_sid.setdefault(sid, key)
    # Owned pressings win over search matches for the same track.
    for t in data:
        did, sid = str(t.get('did') or ''), t.get('sid') or ''
        if did in by_did and len(sid) == 22:
            by_sid[sid] = by_did[did]
    used = set(by_did.values()) | set(by_sid.values())
    notes = {k: v for k, v in notes.items() if k in used}
    out = {'version': 1, 'source': 'Discogs (owned pressings for vinyl; earliest matching pressing otherwise)',
           'notes': notes, 'did': by_did, 'sid': by_sid}
    text = json.dumps(out, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'sleeve-notes.json'
    out_path.write_text(text)
    print(f'{len(notes)} records, {len(by_did)} owned pressings, {len(by_sid)} tracks; {len(text.encode()) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
