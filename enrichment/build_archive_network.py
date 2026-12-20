"""Build arc data from a single snapshot of MusicBrainz core tables (Parquet).

python3 enrichment/build_archive_network.py PROJECT MB_DIR OUTPUT
Needs DuckDB. Use a public release checkout for PROJECT. MB_DIR contains
artist, artist_alias, artist_credit_name, aa (l_artist_artist), release_group,
release, link, link_type, aw (l_artist_work), crec (l_artist_recording),
crel (l_artist_release), attrs (link_attribute), attrtypes (link_attribute_type),
rr (l_recording_recording), rw (l_recording_work) and recording shards t0...t3.
Set DG_CREDITS to an optional folder with locally checked dg.json and labels.json.
Keep snapshots and intermediate tables outside the project. Only names, source
IDs, roles and public track identifiers go into the web bundle.
"""
import collections as C
import json
import os
from pathlib import Path
import re
import sys
import unicodedata
import duckdb

repo, folder, output = map(lambda x: Path(x).resolve(), sys.argv[1:4])
data = json.JSONDecoder().raw_decode((repo/'index.html').read_text().split('const DATA=',1)[1])[0]
d = duckdb.connect()
d.execute("SET threads=3; SET memory_limit='1600MB'; SET preserve_insertion_order=false")
run = d.execute
def rows(sql):
    return run(sql).fetchall()
def table(k):
    p = folder/(k+'.parquet')
    return str(p if p.exists() else folder.parent/p.name).replace("'", "''")
for k in ('artist','artist_alias','artist_credit_name','aa','release_group','release','link','link_type','crel','attrs','attrtypes','aw','crec','rr','rw','work'):
    if Path(table(k)).exists():
        run('create view mb_'+k+" as from '"+table(k)+"'")

def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if c.isalnum())
def artist(s):
    return re.sub('^the(?=.{4})','',norm(s.replace('&',' and ')))
def song(s):
    # Leave all performance, mix, edit, translation and arrangement qualifiers intact.
    return norm(re.sub(r'(?i)(?:\s+[-–]\s+|\s*[\[(])(?:(?:19|20)\d\d\s+)?(?:digitally\s+)?(?:re-?master(?:ed)?(?:\s+(?:version|in|\d{4}))*|feat\.? .+|ft\.? .+|featuring .+)[\])]*$','',s))
def album(s):
    return song(re.sub(r'(?i)(?:\s+[-–]\s+|\s*[\[(])(?:deluxe|super deluxe|expanded|anniversary|special edition|\d+th anniversary).*','',s))
def make_key(t):
    return [t['sid'],t['a'],t['t'],t['al']]
bad = {'va','various','variousartists','anonymous','unknown','traditional','unknownartist','none','orchestra','band','uncredited','untitled','noartist','soundtrack','publicdomain','anonymousartist'}
T = [(artist(t['a'].split(';')[0]),song(t['t']),album(t['al'])) for t in data]
# Do not infer the members of a comma-separated joint artist.
wanted = {k for k,_,_ in T if len(k)>1 and k not in bad}
titles = C.defaultdict(set)
albums = C.defaultdict(set)
for k,n,a in T:
    titles[k].add(n)
    if a and a not in {'greatesthits','live','anthology','singles','collection','bestof','essentials','untitled'}: albums[k].add(a)
def put(name,fields,values):
    run('create or replace temp table '+name+'('+fields+')')
    if values: d.executemany('insert into '+name+' values ('+','.join('?' for _ in values[0])+')',values)
put('wanted','k varchar',[(k,) for k in sorted(wanted)])
def sql_norm(col):
    return "regexp_replace(regexp_replace(lower(strip_accents(replace("+col+",'&',' and '))), '[^\\p{L}\\p{N}]','','g'), '^the(.{4,})$', '\\1')"
run('create temp table candidates as select w.k,a.id,0 as alias from mb_artist a join wanted w on w.k='+sql_norm('a.name')+
    ' union all select w.k,a.artist,1 from mb_artist_alias a join wanted w on w.k='+sql_norm('a.name')+' where a.type=1')
run('create temp table cand as select k,id,min(alias) as alias from candidates group by all')
run("""create temp table ac as select distinct a.artist_credit, a.artist, k, c.alias
    from mb_artist_credit_name a join cand c on a.artist=c.id where a.position=0""")
print('artist candidates',rows('select count(*) from cand'),flush=True)
by_id={}; by_name=C.defaultdict(set)
for k,i,al,n,g in rows('select c.k,c.id,c.alias,a.name,a.gid from cand c join mb_artist a on a.id=c.id'):
    by_id[k,i]=(al,n,g)
    by_name[k].add(i)
confirmed = C.defaultdict(set)
for k,i,name in rows("select ac.k,ac.artist,r.name from mb_release_group r join ac using(artist_credit)"):
    a=album(name)
    if a and a in albums[k] and len(a)>=4 and a!=k:
        confirmed[k,i].add(a)
print('album checks',len(confirmed),flush=True)
mrel = C.defaultdict(set)
run("""create temp table relevant_release as select distinct entity1 as id from mb_crel e
       join mb_link l on l.id=e.link where l.link_type in (30,34,37,40,41,44,45,46,47,51,53,54,55,56,57,60,295,296)""")
for k,i,name,rid,g,rg in rows('''select ac.k,ac.artist,r.name,r.id,r.gid,r.release_group from mb_release r join ac using(artist_credit)
    semi join relevant_release rel on rel.id=r.id where r.status=1'''):
    n=album(name)
    if n and n in albums[k]:
        mrel[k,i,n].add((rid,g,rg,norm(name)))
print('release candidates',len(mrel),flush=True)
recordings=C.defaultdict(dict)
possible=C.defaultdict(set)
skip=re.compile(r'(?i)\b(?:instrumental|reprise|karaoke|concert|alternate|alternative|dub|acoustic|live|demo|version|edit|take|intro|outro|rehearsal|mix|remix|rerecording|re-recording|outtake|session|cover|rework|excerpt|medley|bootleg|mono)\b')
def take(k,i,name,rid,g,comment):
    key=song(name)
    if key not in titles[k] or not key: return
    if skip.search(comment or '') and norm(comment) not in norm(name):return
    recordings[k,i,key][rid]=(g,norm(name),comment or '')
    possible[k,i].add(key)

for j in range(4):
    f=Path(table('t'+str(j)))
    # Cheap semi-join by credited artist before normalising recording titles.
    query="""select ac.k,ac.artist,r.name,r.id,r.gid,r.comment
             from '""" + str(f).replace("'","''") + """' r join ac using(artist_credit) where not r.video"""
    cur=run(query)
    while True:
        chunk=cur.fetchmany(5000)
        if not chunk:break
        for part in chunk:take(*part)
    print('recording shard',j,len(recordings),flush=True)
def select(ti):
    k,n,a=T[ti]
    if k not in by_name:return
    candidates=[]
    for i in by_name[k]:
        alias,canonical,gid=by_id[k,i]
        album_hit=a in confirmed.get((k,i),set())
        hit=recordings.get((k,i,n))
        hits=len(possible.get((k,i),set()))
        if not hit and not album_hit:continue
        if alias and not album_hit and hits<2:continue
        if not album_hit and not (hits>=2 or (len(n)>=5 and len(k)>=4 and n!=k and n not in ('intro','outro','untitled','interlude','prelude','bonus','instrumental','originalmix'))):continue
        score=(int(bool(hit)),int(album_hit),1-alias)
        candidates.append((score,i))
    if not candidates:return
    candidates.sort(reverse=True)
    if len(candidates)>1 and candidates[0][0]==candidates[1][0]:return
    return candidates[0][1]

chosen={}
recids=C.defaultdict(dict)
relids=C.defaultdict(dict)
def choose(ti):
    t=data[ti]
    k,n,a=T[ti]
    aid=select(ti)
    if not aid:return
    chosen[ti]=aid
    recs=recordings.get((k,aid,n),{})
    # Prefer verbatim titles. Do not transfer a role onto an unlisted version.
    full={rid:row for rid,row in recs.items() if row[1]==norm(t['t'])}
    for rid,(gid,_,comment) in (full or recs).items():
        recids[ti][rid]=(gid,comment)
    releases=mrel.get((k,aid,a),set())
    if len({x[2] for x in releases})!=1 or len(a)<2:return
    for rid,gid,rg,nm in releases:
        if nm==norm(t['al']):relids[ti][rid]=gid
for ti in range(len(T)):choose(ti)
print('matched artists, tracks, albums',len(chosen),len(recids),len(relids),flush=True)
def idtable(name,source):
    put(name,'id int',[(i,) for i in sorted({v for group in source.values() for v in group})])
idtable('recid',recids)
idtable('relid',relids)
attrs=C.defaultdict(list)
for link,root,name in rows("""select a.link,t.root,t.name from mb_attrs a join mb_attrtypes t on a.attribute_type=t.id
    where root in (1,3,14,424,425,526,578,579,567,750,580,194,596)"""):
    attrs[link].append((root,name))
def has(ln,*kinds):
    return any(r in kinds for r,_ in attrs[ln])
def role(lt,ln,name):
    if has(ln,425,526):return ''
    if lt in (148,149,44,60):
        r=14 if lt in (148,44) else 3
        instruments=sorted(set(s for root,s in attrs[ln] if root==r))
        if instruments: name=', '.join(instruments[:3])
    if name=='instrument':name='Instrumentalist'
    if name=='vocal':name='Vocals'
    if name=='performance':name='Performer'
    if name=='samples from artist':name='Sampled artist'
    if name=='remixer':name='Remix'
    if has(ln,424):name='co-'+name
    if has(ln,1):name='additional '+name
    if has(ln,194):name='guest '+name
    return name[:1].upper()+name[1:]
def credits(table,src,allowed):
    rels=rows(f"""select x.entity1,x.entity0,a.name,l.link_type,x.link,lt.name
        from mb_{table} x semi join {src} s on s.id=x.entity1
        join mb_link l on l.id=x.link join mb_link_type lt on lt.id=l.link_type
        join mb_artist a on a.id=x.entity0 where l.link_type in ({allowed})
        order by 1,2,4,5""")
    out=C.defaultdict(set)
    for target,aid,name,lt,ln,r in rels:
        if not name or name.startswith('[') or artist(name) in bad:continue
        part=role(lt,ln,r)
        if not part:continue
        out[target].add((aid,name,part))
    return out
cw=C.defaultdict(set); covers=set()
for rid,wid,ln in rows('''select x.entity0,x.entity1,x.link from mb_rw x semi join recid r on r.id=x.entity0
    join mb_link l on l.id=x.link where l.link_type=278'''):
    if has(ln,578,579,750): continue
    cw[rid].add(wid)
    if has(ln,567):covers.add(rid)
idtable('workid',cw)
writers=credits('aw','workid','165,167,168,169,170')
players=credits('crec','recid','122,132,141,148,149,150,151,152,153,154,156,158,297,298,300,760')
sleeves=credits('crel','relid','30,34,37,40,41,44,45,46,47,51,53,54,55,56,57,60,295,296')
print('matched credits',len(writers),len(players),len(sleeves),flush=True)
# Closed-world corrections from editor research always win.
checks=json.loads((repo/'wiki/credits.js').read_text().split('=',1)[1].strip()[:-1])
override={i for i,t in enumerate(data) for sid,title,act,*_ in checks if t['sid']==sid and t['t']==title and t['a']==act}
keys={}
sources=[]
seen={}
entries=[]
etal=C.defaultdict(set)
for i,k in chosen.items():etal[k].add(i)
def register(i):
    if i not in keys: keys[i]=make_key(data[i])
    return i
def source(kind,gid):
    k=(kind,str(gid))
    if k not in seen:
        seen[k]=len(sources)
        sources.append(k)
    return seen[k]
# A shared spelling does not identify a person. Suppress the additional
# role for names that identify multiple MusicBrainz artists here.
identities=C.defaultdict(set)
for i,aid in chosen.items():
    identities[T[i][0]].add(aid)
for source_set in [players,writers,sleeves]:
    for group in source_set.values():
        for aid,name,_ in group:
            identities[artist(name)].add(aid)
def pack(i,kind,gid,parts):
    if not parts or i in override:return
    groups=C.defaultdict(list)
    for aid,name,r in sorted(parts,key=lambda x:(x[2],x[1])):
        if len(identities[artist(name)])!=1:continue
        groups[r].append(name)
        etal[aid].add(i)
    if groups:entries.append([register(i),source(kind,gid),list(groups.items())])
# Duplicate titles can denote different performances. Carry only shared
# credits across ambiguous matches, and never combine different works.
works=C.defaultdict(list)
ridmap={}
for i,items in recids.items():
    rids=sorted(items)
    if len(rids)>1:
        plain=[r for r in rids if not items[r][1]]
        if plain:rids=plain
    parts=set.intersection(*(players[r] for r in rids))
    if len(rids)==1:ridmap[rids[0]]=i
    pack(i,'r',items[rids[0]][0],parts)
    wids={w for r in rids for w in cw[r]}
    if len(wids)!=1:continue
    w=next(iter(wids))
    prior=next(r for r in rids if w in cw[r])
    works[w].append((i,prior in covers))
    pack(i,'w',items[prior][0],writers[w])
for i,items in relids.items():
    available=[r for r in items if sleeves[r]]
    if not available:continue
    r=max(available,key=lambda z:(len(sleeves[z]),-z))
    pack(i,'s',items[r],sleeves[r])
print('entries',len(entries),flush=True)

# These are artist relationships, never personnel claims about a recording.
put('aid','id int',[(a,) for a in sorted(etal)])
relations=[]
used=set()
for a,b,an,bn,url,lt,start,end in rows("""select e.entity0,e.entity1,aa.name,bb.name,aa.gid,l.link_type,l.begin_date_year,l.end_date_year
  from mb_aa e semi join aid x on x.id=e.entity0 semi join aid y on y.id=e.entity1
  join mb_artist aa on aa.id=e.entity0 join mb_artist bb on bb.id=e.entity1
  join mb_link l on l.id=e.link where l.link_type in (103,108,895,1079,722)
  order by l.link_type=895 desc,l.link_type=108 desc,e.entity0,e.entity1,l.begin_date_year"""):
    if len(identities[artist(an)])>1 or len(identities[artist(bn)])>1:continue
    if artist(an)==artist(bn) or (a,b) in used:continue
    if not etal[a]-etal[b] and not etal[b]-etal[a]:continue
    if an.startswith('[') or bn.startswith('[') or len(an)<2 or len(bn)<2:continue
    used.add((a,b))
    # Canonical names are for display, archive indices bind the endpoints.
    relations.append([an,bn,lt,url,sorted(map(register,etal[a])),sorted(map(register,etal[b]))])
# Direction from MusicBrainz relationship phrases, always retain the link.
links=[]
for a,b,lt,g in rows("""select x.entity0,x.entity1,l.link_type,x.link from mb_rr x
   semi join recid y on y.id=x.entity0 semi join recid z on z.id=x.entity1
   join mb_link l on l.id=x.link where l.link_type in (230,231,233,1238,1239,236,309) order by 1,2,3"""):
    if a not in ridmap or b not in ridmap:continue
    if lt in (1238,1239):a,b=b,a
    i,j=ridmap[a],ridmap[b]
    if i==j:continue
    links.append([register(i),register(j),{230:'Remix',231:'Sample',233:'Version',1238:'A cappella',1239:'Instrumental',236:'Remaster',309:'Edit'}[lt],recids[i][a][0]])
shared=[]
duets={w for w,rec in works.items() if len(rec)>1}
if duets and Path(table('work')).is_file():
    put('duets','id int',[(k,) for k in duets])
    for w,gid,name in rows('select w.id,w.gid,w.name from mb_work w semi join duets s on s.id=w.id order by 1'):
        if name.startswith('['):continue
        shared.append([name,gid,[[register(i),int(cover)] for i,cover in works[w]]])
labels=[]
extra=os.environ.get('DG_CREDITS')
if extra:
    def read(name):
        p=Path(extra)/(name+'.json')
        return json.loads(p.read_text()) if p.exists() else []
    for i,level,did,parts in read('dg'):
        if i not in override and parts and level in ('track','sleeve'):
            entries.append([register(i),source('d' if level=='track' else 'v',did),parts])
    for i,did,labs in read('labels'):
        for name,cat in labs:
            labels.append([register(i),name,str(did),cat])
    for i,name in read('spotify-labels'):
        labels.append([register(i),name,'',''])
print('artist links, song links, works, imprints',len(relations),len(links),len(shared),len(labels))
result=dict(tracks=keys,sources=sources,credits=entries,acts=relations,links=links,works=shared,labels=labels)
output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print('Total bytes',output.stat().st_size,flush=True)
