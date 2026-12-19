"""Compare the working index.html with the published one: what changed, track by track.

    python3 compare_published.py            against the last commit (HEAD)
    python3 compare_published.py origin/main

Use it before publishing any filing or tag change. Expect: the same number of tracks, page code
identical unless you changed the page on purpose, and only blanks filled (tag fixes from tag_audit.py
show as overwritten tags and are listed in tag-fixes.json).
"""
import json, subprocess, collections, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
def load(html):
    s = html.index('const DATA=') + 11
    data, size = json.JSONDecoder().raw_decode(html[s:])
    return data, html[:s], html[s+size:]
ref = sys.argv[1] if len(sys.argv) > 1 else 'HEAD'
old, oh, ot = load(subprocess.check_output(['git', 'show', ref + ':index.html'], cwd=ROOT).decode('utf-8'))
new, nh, nt = load((ROOT/'index.html').read_text(encoding='utf-8'))
print('tracks: %d before, %d now' % (len(old), len(new)))
print('page code outside the track data identical:', oh == nh and ot == nt)
if not (oh == nh and ot == nt):
    import difflib
    a, b = (oh + ot).splitlines(), (nh + nt).splitlines()
    d = [l for l in difflib.unified_diff(a, b, lineterm='', n=0) if l[:1] in '+-' and l[:3] not in ('+++', '---')]
    print('  changed lines outside the data:', len(d)); [print('   ', l[:200]) for l in d[:8]]
fields = collections.Counter(); filled = collections.Counter(); overw = []; older = 0
for o, n in zip(old, new):
    if o == n: continue
    for k in set(o) | set(n):
        if o.get(k) != n.get(k):
            fields[k] += 1
            was_blank = o.get(k) in (None, '', 0, [], ['Uncategorized'])
            if was_blank: filled[k] += 1
            else: overw.append((o.get('a'), o.get('t'), k, o.get(k), n.get(k)))
    if (o.get('da') or 0) < 202609: older += 1
print('tracks changed:', sum(1 for o, n in zip(old, new) if o != n), '| of them added before Sep 2026:', older)
print('fields changed:', dict(fields)); print('blank before:', dict(filled))
print('non-blank values overwritten:', len(overw), dict(collections.Counter(x[2] for x in overw))); [print('   ', x) for x in overw[:10]]
def blank(t, f): return t.get(f) in (None, '', 0, [], ['Uncategorized'])
for label, data in (('before', old), ('now', new)):
    since = [t for t in data if (t.get('da') or 0) >= 202609]
    print('%s: since-Sep tracks %d | no mood %d, no crate %d, no tags %d, no genre %d, no tempo %d' % (label, len(since), sum(blank(t,'vb') for t in since), sum(blank(t,'c') for t in since), sum(blank(t,'tags') for t in since), sum(blank(t,'g') for t in since), sum(blank(t,'tp') for t in since)))
