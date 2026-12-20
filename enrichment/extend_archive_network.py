"""Extend a published catalogue with independently verified musical evidence.

Run with python3 enrichment/extend_archive_network.py PROJECT EVIDENCE OUTPUT.
EVIDENCE contains a before.json snapshot, optional reviewed credits and the
version-specific extracts from the documented sources. All track indices
refer to that exact catalogue. No downloads or updates to personal data.
"""
from collections import Counter,defaultdict
from pathlib import Path
import json,re,sys,unicodedata
from urllib.parse import urlparse
repo,root,dest=[Path(p).resolve() for p in sys.argv[1:4]]
def read(name,fallback=None):
    p=root/(name+'.json')
    return json.loads(p.read_text()) if p.exists() else fallback
def key(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold()) if c.isalnum())
def identity(t):
    return [t[k] for k in ('sid','a','t','al')]
def role(s):
    k=key(s)
    return {'producedby':'producer','writtenby':'writer','songwriter':'writer','arrangedby':'arranger',
        'composedby':'composer','remixer':'remix','lyricsby':'lyricist','songwriting':'writer'}.get(k,k)
data=json.JSONDecoder().raw_decode((repo/'index.html').read_text().split('const DATA=',1)[1])[0]
x=read('before')
assert all(identity(data[int(k)])==v for k,v in x['tracks'].items())
assert read('identity')==[identity(t)for t in data], 'Rebuild evidence against current catalogue first'
counts=Counter(tuple(identity(t)) for t in data)
def full_identity(t):
    return (*identity(t),str(t.get('did') or ''),int(bool(t.get('vy'))))
editions=Counter(full_identity(t) for t in data)
def track(i):
    assert 0<=i<len(data)
    assert unique(i)
    x['tracks'][str(i)]=identity(data[i])
    return i
def unique(i):
    return editions[full_identity(data[i])]==1
def source(k,u):
    ref=(k,str(u))
    if ref not in refs:
        refs[ref]=len(x['sources'])
        x['sources'].append(list(ref))
    return refs[ref]
refs={tuple(src):j for j,src in enumerate(x['sources'])}
checked=json.loads((repo/'wiki/credits.js').read_text().split('=',1)[1].strip()[:-1])
editors={(s,t,a) for s,t,a,*_ in checked}
closed={i for i,t in enumerate(data) if (t['sid'],t['t'],t['a']) in editors}
scope=lambda k:'sleeve' if k in ('s','v','b') else 'track'
seen=set()
names=defaultdict(set)
for i,t in enumerate(data):
    for a in t['a'].split(';'):names[i].add(key(re.sub(r'\s*\(\d+\)$','',a)))
for i,s,parts in x['credits']:
    for r,people in parts:
        for n in people:
            seen.add((i,scope(x['sources'][s][0]),role(r),key(n)))
            names[i].add(key(n))
def add(i,k,u,parts):
    if i in closed or not unique(i):return
    result=[]
    for r,people in parts:
        selected=[]
        for n in people:
            if not key(n) or re.search(r'[\x00-\x1f<>]',n):continue
            pair=i,scope(k),role(r),key(n)
            if pair in seen:continue
            selected.append(n)
            names[i].add(key(n))
            seen.add(pair)
        if selected:result.append([r,selected])
    if result:x['credits'].append([track(i),source(k,u),result])
# Link each edition's own artist and contributor listing. No claims on
# other mixes or songs on the release. The public source is kept with it.
for lib in ['manual','more','specific']:
    for i,url,label,parts in read(lib,[]):
        assert urlparse(url).scheme=='https' and label and urlparse(url).netloc
        add(i,'u',label+'|'+url,parts)
mb=read('expanded')
readMBExclusions=set(read('skip-mb',[]))
for i,(k,u),parts in mb['credits']:
    if i not in readMBExclusions:add(i,k,u,parts)
for table in ['dg','alt-dg']:
    for i,s,did,parts in read(table,[]):
        assert s=='track' or (s=='sleeve' and table=='dg')
        add(i,'a' if table=='alt-dg' else 'd' if s=='track' else 'v',did,parts)
for i,(k,u),parts in read('mixes'):
    assert data[i]['sid']==u and k=='t'
    add(i,k,u,parts)
# Require identities at both ends. A band relationship is not a track credit.
pairs={tuple(sorted([key(a),key(b)])):row for row in x['acts'] for a,b in [row[:2]]}
for a,b,k,g,left,right in read('extraacts',[])+mb['acts']+read('artistpairs',[]):
    pair=tuple(sorted([key(a),key(b)]))
    if pair[0]==pair[1]:continue
    l={i for i in left if unique(i) and key(a) in names[i]}
    r={i for i in right if unique(i) and key(b) in names[i]}
    if not l or not r:continue
    old=pairs.get(pair)
    if old:
        if old[3]!=g or old[2]!=k or key(old[0])!=key(a):continue
        old[4]=sorted(set(old[4])|set(map(track,l)))
        old[5]=sorted(set(old[5])|set(map(track,r)))
    elif l!=r:
        pairs[pair]=[a,b,k,g,sorted(map(track,l)),sorted(map(track,r))]
        x['acts'].append(pairs[pair])
links={tuple(sorted(p[:2]))for p in x['links']}
for i,j,k,g in mb['links']:
    if not unique(i) or not unique(j) or tuple(sorted((i,j))) in links:continue
    links.add(tuple(sorted((i,j))))
    x['links'].append([track(i),track(j),k,g])
works={g:rows for name,g,rows in x['works']}
for name,g,entries in mb['works']:
    if g not in works:
        if len({i for i,_ in entries if unique(i)})<2:continue
        works[g]=[]
        x['works'].append([name,g,works[g]])
    used=set(dict(works[g]))
    for i,cover in entries:
        if i not in used and unique(i):works[g].append([track(i),cover])
x['editions']=[[track(i),track(j),k] for i,j,k in read('mixpairs')
    if unique(i) and unique(j) and i!=j and tuple(sorted((i,j))) not in links]
labels={(i,key(l)) for i,l,*_ in x['labels']}
for i,did,items in read('labels'):
    if not unique(i):continue
    for l,cat in items:
        if (i,key(l)) in labels:continue
        labels.add((i,key(l)))
        x['labels'].append([track(i),l,str(did),cat])
x['qualified']=[[track(i),name,hint,gid] for i,name,hint,gid in read('qualified',[])]
x['venues']=[]
for k,n,cuts in read('venues'):
    available=[[track(i),u] for i,u in cuts if unique(i)]
    if available:x['venues'].append([k,n,available])
# Optional incremental source listings also carry pressing identity.
# A future re-import can reorder the collection. Never trust an old row
# number when the edition has changed.
for i,reference,level,url,label,parts in read('research',[]):
    if tuple(reference)!=full_identity(data[i]):
        raise ValueError('Edition changed at index '+str(i))
    parsed=urlparse(url)
    if (parsed.scheme!='https' or not parsed.hostname or parsed.username or
        not label or '|' in label or level not in ('track','sleeve')):
        raise ValueError('Invalid credit reference at index '+str(i))
    add(i,'b' if level=='sleeve' else 'u',label+'|'+url,parts)
# Repeated recording keys from different formats need their pressing too.
x['copies']={k:list(full_identity(data[int(k)])[-2:]) for k,v in x['tracks'].items()
    if counts[tuple(v)]>1}
assert all(unique(int(k))for k in x['tracks'])
dest.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
print({k:len(v)for k,v in x.items()},dest.stat().st_size)
