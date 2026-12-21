/* One page per record (21 Dec 2026). It takes in what used to be three views:
   the pop-up on Discover, Sleeve notes and the old record page. Every sleeve
   and record link comes here. The shop floor and the sleeve wall keep their own
   full-screen sleeve, because the deck and the wall cues live there. */
var recordCache=null;
/* album|year, or album|year|artist. A few titles have a bar of their own. */
function recordParts(v){const m=/^(.*?)\|(\d{4}|)(?:\|(.*))?$/.exec(String(v));return m?[m[1],m[2],m[3]||'']:[String(v),'',''];}
/* Titles in Japanese, Hebrew and so on have nothing left once simplified, so keep them as written. */
function recordAlbumKey(al){
  /* Editions of an album share a page. A volume, or one of several untitled records, is its own. */
  if(/^untitled\s*\(|[\(\[]\s*vol(?:ume)?\b/i.test(al||''))return norm(al);
  const plain=String(al||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
  return normTitle(plain)||norm(al)||String(al||'').trim().toLowerCase();
}
/* Which tracks make up which record: the one answer the page, every card and every
   shelf walk share. Built from the catalogue, then again once the sleeve notes are in. */
const RECORD_COMMON=/^(?:the )?(?:very |ultimate |all time |original )*(?:best|greatest|hits|singles|remixes|gold|essential|collection|anthology|classics|live|untitled|ep)\b|greatest hits|^best of/;
function recordIndex(){
  if(recordCache&&recordCache.notes===!!NOTES)return recordCache;
  const albums=new Map(),byRecord=new Map(),ids=DATA.map((t,i)=>{
    const k=recordAlbumKey(t.al);
    if(!t.al||!k)return '~'+recordAlbumKey(t.t)+'|'+recordWho(t);
    if(!albums.has(k))albums.set(k,[]);
    albums.get(k).push(i);
    return k+'|'+recordWho(t);
  });
  albums.forEach((all,k)=>{
    const who=i=>recordWho(DATA[i]);
    if(new Set(all.map(who)).size<2)return;
    /* Three artists on one title in one year is a compilation, unless it is the kind of title everyone has. */
    const years=new Map();
    if(!RECORD_COMMON.test(k))for(const i of all){const y=yr(DATA[i]);if(y){if(!years.has(y))years.set(y,new Set());years.get(y).add(who(i));}}
    const comps=[];
    for(const y of [...years.keys()].sort())if(years.get(y).size>=3){const last=comps.at(-1);if(last&&y-last.to<=1){last.to=y;years.get(y).forEach(w=>last.who.add(w));}else comps.push({from:y,to:y,who:new Set(years.get(y))});}
    for(const i of all){
      const y=yr(DATA[i]),c=comps.find(c=>y&&y>=c.from-1&&y<=c.to+1)||comps.length===1&&(!y||comps[0].who.has(who(i)))&&comps[0];
      if(c)ids[i]=k+'|'+c.from+'|various';
    }
    /* Tracks matched to one pressing belong together, whoever they are by. */
    const press=new Map(),moved=new Map();
    for(const i of all){const n=DATA[i].did||NOTES?.byTrack[i];if(!n)continue;const key=String(n).replace(/^d/,'');if(!press.has(key))press.set(key,new Set());press.get(key).add(ids[i]);}
    for(const set of press.values()){
      const now=new Set([...set].map(id=>moved.get(id)||id));if(now.size<2)continue;
      const mine=all.filter(i=>now.has(ids[i])),leads=new Set(mine.map(who)),home=[...now].find(id=>id.endsWith('|various'))||(leads.size>=3?k+'|'+(yr(DATA[mine[0]])||'')+'|various':[...now].sort((a,b)=>mine.filter(i=>ids[i]===b).length-mine.filter(i=>ids[i]===a).length||(a<b?-1:1))[0]);
      for(const id of now)moved.set(id,home);
      for(const i of mine)ids[i]=home;
    }
  });
  ids.forEach((id,i)=>{if(!byRecord.has(id))byRecord.set(id,[]);byRecord.get(id).push(i);});
  return recordCache={notes:!!NOTES,albums,ids,byRecord,refs:new Map()};
}
const recordWho=t=>norm(primary(t)).replace(/^the /,'');
function recordLabel(v){const m=/^pressing:(\d+)$/.exec(v);return m?shelfCredits[m[1]]?.album||'Record':recordParts(v)[0];}
/* The records that share a title and year, each with all its own tracks. */
function recordIdsFor(v){
  const parts=recordParts(v),k=recordAlbumKey(parts[0]),year=+parts[1]>1900?+parts[1]:0,at=recordIndex();
  return [...new Set((k&&at.albums.get(k)||[]).filter(i=>!year||!yr(DATA[i])||Math.abs(yr(DATA[i])-year)<=1).map(i=>at.ids[i]))];
}
function recordGroups(v){
  if(/^pressing:\d+$/.test(v)){const own=recsForId(v)[0];return own?[[own]]:[];}
  return recordIdsFor(v).map(id=>groupRecords(recordTracksOf(id)));
}
/* A link to a record. The artist is only added when two records share a name and year. */
function recordRef(i){
  const t=DATA[i];if(!t||!t.al)return '';
  const base=recordId(t),cache=recordIndex().refs,key=base+'|'+primary(t);
  if(!cache.has(key))cache.set(key,recordIdsFor(base).length>1?key:base);
  return cache.get(key);
}
function recordAlike(a,b){
  const words=s=>recordAlbumKey(s).split(' ').filter(w=>w&&!/^(?:the|a|and|of)$/.test(w)),x=words(a),y=words(b);
  if(recordAlbumKey(a)===recordAlbumKey(b))return true;
  const small=x.length<y.length?x:y,big=small===x?y:x;
  return small.length>0&&small.filter(w=>big.includes(w)).length/small.length>=.75;
}
function recordPressing(key,idx){
  const note=NOTES?.raw?.notes?.[key],owned=note?.k==='owned',did=owned?String(note.u||key.replace(/^d/,'')):'';
  return {key,note:note||{},idx,did,owned,labels:NOTES?.labelOf[key]||[],title:did&&shelfCredits[did]?.album||'',met:0,fits:false};
}
function recordPressings(ids){
  const by=new Map();
  for(const i of ids){const k=NOTES?.byTrack[i];if(!k||!NOTES.raw.notes[k])continue;if(!by.has(k))by.set(k,[]);by.get(k).push(i);}
  return [...by].map(([k,idx])=>recordPressing(k,idx));
}
function recordModel(v){
  const groups=recordGroups(v);if(!groups.length)return null;
  const who=norm(recordParts(v)[2]).replace(/^the /,'');
  const plays=g=>g.reduce((n,r)=>n+r.plays,0);
  const rank=g=>(ownedRec(g)?1e6:0)+plays(g)*10+g.reduce((n,r)=>n+r.idx.length,0);
  const mine=who&&groups.find(g=>g.some(r=>r.idx.some(i=>recordWho(DATA[i])===who)))||
    groups.slice().sort((a,b)=>rank(b)-rank(a))[0];
  const r=ownedRec(mine)||mine.slice().sort((a,b)=>b.idx.length-a.idx.length)[0];
  const ids=[...new Set([].concat(r.idx,...mine.map(x=>x.idx)))];
  /* A track can be tied to a pressing of something else: a 12", a compilation, or
     another LP by the same artist. Only a pressing whose title or running order
     agrees speaks for this record. The rest are named for what they are. */
  const all=r.pressing?[recordPressing(r.key,r.idx)]:recordPressings(ids),titles=new Set(ids.map(i=>recordAlbumKey(DATA[i].t))),name=recordAlbumKey(r.album);
  for(const p of all){
    const tl=(p.note.tl||[]).map(x=>recordAlbumKey(x[1]));
    p.met=new Set(tl.filter(k=>titles.has(k))).size;
    const most=p.met*2>=titles.size;
    /* With the pressing's own name to go on, a couple of shared songs is not enough: that is how a compilation passes for an album. */
    p.fits=!!r.pressing||(p.title?recordAlike(p.title,r.album)||most&&p.met>2&&p.met*2>=tl.length:!tl.length||most);
  }
  all.sort((a,b)=>b.fits-a.fits||b.met-a.met||b.owned-a.owned||b.idx.length-a.idx.length);
  const best=all[0]?.fits?all[0]:null,note=best?.note||null,recs=all.filter(p=>p.fits),strays=all.filter(p=>!p.fits),lines=recordLines(ids,note?.tl||[]);
  const m={v,r,recs,strays,ids,lines,note,others:groups.filter(g=>g!==mine).map(g=>g[0]),plays:lines.reduce((n,l)=>n+l.pc,0)};
  m.owned=best?.owned?best:recs.find(p=>p.owned)||null;
  const id=recordIndex().ids[ids[0]];
  m.title=r.album;m.various=r.pressing?r.various:id.endsWith('|various');m.artist=r.pressing?r.artist:recordBy(id);
  m.did=m.owned?.did||(note?.u?String(note.u):'');
  m.labels=best?.labels.length?best.labels:recs.find(p=>p.labels.length)?.labels||[];
  const years=ids.map(i=>yr(DATA[i])).filter(Boolean),first=+note?.o?.y>1900?+note.o.y:0;
  m.year=first||(years.length?Math.min(...years):+note?.y>1900?+note.y:0);
  m.id=recordIndex().ids[ids[0]];
  const credit={};lines.forEach(l=>{const k=norm(l.t.a);credit[k]=(credit[k]||0)+1;});
  m.usual=Object.keys(credit).sort((a,b)=>credit[b]-credit[a])[0];
  recordTracks(m);
  return m;
}
/* One line a track. Keep mixes apart when the sleeve lists them apart, and count
   a Spotify track once when it is filed under two spellings of the artist. */
function recordLines(ids,tl){
  const listed={};for(const x of tl){const k=recordAlbumKey(x[1]);listed[k]=(listed[k]||0)+1;}
  const groups=[];
  for(const l of foldLines(ids)){
    const plain=normTitle(l.t.t);
    if(plain&&!(listed[plain]>1)){groups.push([...l.idx]);continue;}
    const by=new Map();
    for(const i of l.idx){const k=norm(DATA[i].t)||recordAlbumKey(DATA[i].t);if(!by.has(k))by.set(k,[]);by.get(k).push(i);}
    groups.push(...by.values());
  }
  const out=[],at=new Map();
  for(const g of groups){
    const sid=g.map(i=>DATA[i]).find(isSp)?.sid,home=sid&&at.get(sid);
    if(home){home.push(...g);continue;}
    if(sid)at.set(sid,g);
    out.push(g);
  }
  return out.map(g=>{
    const idx=g.slice().sort((a,b)=>isSp(DATA[b])-isSp(DATA[a])||(DATA[b].pc||0)-(DATA[a].pc||0)),t=DATA[idx[0]],plays=new Map();
    for(const i of idx){const k=DATA[i].sid||'i'+i;plays.set(k,Math.max(plays.get(k)||0,DATA[i].pc||0));}
    return {i:idx[0],t,idx,versions:plays.size,pc:[...plays.values()].reduce((a,b)=>a+b,0),vy:idx.some(i=>DATA[i].vy)?1:0,sp:isSp(t)};
  });
}
/* Set the archive's tracks against the sleeve's running order. Take exact titles
   first, so a 12" with three mixes of one song keeps them apart. */
function recordTracks(m){
  const n=m.note,tl=n&&n.tl||[],exact=s=>norm(s)||recordAlbumKey(s),free=new Set(m.lines);
  const rows=tl.map(x=>({pos:String(x[0]||''),title:x[1],time:x[2]||'',line:null}));
  const guest=s=>recordAlbumKey(String(s).replace(/\s+(?:feat\.?|featuring|ft\.?)\s.*$/i,''));
  /* A named mix never stands in for a different named mix. */
  const mix=s=>{const x=(String(s).match(/[\(\[][^\)\]]*[\)\]]|\s-\s.*$/g)||[]).filter(x=>/mix|dub|edit|rework|version|instrumental|vocal|take\b/i.test(x)&&!/remaster|original|album|single|radio|mono|stereo|full.length|lp version|feat/i.test(x));return norm(x.join(' '));};
  const clash=(a,b)=>{const x=mix(a),y=mix(b);return x&&y&&!x.includes(y)&&!y.includes(x);};
  for(const same of [(a,b)=>exact(a)===exact(b),(a,b)=>!clash(a,b)&&recordAlbumKey(a)===recordAlbumKey(b),(a,b)=>!clash(a,b)&&guest(a)===guest(b)])
    for(const row of rows){
      if(row.line)continue;
      const l=[...free].find(l=>same(row.title,l.t.t));
      if(l){row.line=l;free.delete(l);}
    }
  const met=rows.filter(x=>x.line).length;
  /* Some notes belong to a different record by the same artist. If most of what is
     filed here is missing from the sleeve, show the filed tracks and keep the sleeve apart. */
  m.fits=!!met&&met*2>=m.lines.length;
  const rest=(m.fits?[...free]:m.lines).map(l=>({pos:'',title:l.t.t,time:'',line:l}));
  if(m.fits){m.rows=rows;m.extra=rest;m.sleeve=[];}
  else{m.rows=rest;m.extra=[];m.sleeve=rows;}
  m.met=met;
}

const recordRole=r=>{
  const x=String(r).toLowerCase();
  if(/remix|rework|re-edit/.test(x))return 'remix';
  if(NONMUSIC.test(x)||/mix(ed|ing)|record(ed|ing)|compil|cover|text|notes|technic|supervis|research|curat|publish|legal|logo|paint|image|other|assist|label|reissue|presented|thanks|consult|stylist|assemblage|collage|lettering|handwrit/.test(x))return 'tech';
  if(/produc/.test(x))return 'producer';
  if(/writ|compos|lyric|music by|words by/.test(x))return 'writer';
  if(/arrang|conduct|orchestrat|director|concertmaster/.test(x))return 'arranger';
  if(/vocal|voice|choir|chorus|\brap|sing|narrat|\bmc\b/.test(x))return 'voice';
  return 'player';
};
const RECORD_WORDS={'written by':'writer','songwriter':'writer','composed by':'composer','music by':'composer','lyrics by':'lyricist','words by':'lyricist','arranged by':'arranger','instrument arranger':'arranger','programmed by':'programming','drums (drum set)':'drums','electric guitar':'guitar','bass guitar':'bass','electric bass guitar':'bass','electric bass':'bass','lead vocals':'vocals','lead vocal':'vocals','vocal':'vocals','voice':'vocals','background vocals':'backing vocals','synth':'synthesizer','keyboard':'keyboards','membranophone':'percussion','featuring':'guest','instrumentalist':'instruments','musician':'performer','produced by':'producer','strings arranged by':'string arranger','horns arranged by':'horn arranger','rhythm arranged by':'rhythm arranger','arranged by [strings]':'string arranger'};
const recordWord=r=>{const x=String(r).toLowerCase().replace(/^written-by$/,'written by').split(' [')[0].trim();return RECORD_WORDS[x]||x.replace(/ by$/,'');};
const RECORD_GROUPS=[['player','Players'],['voice','Voices'],['writer','Writers'],['producer','Producers'],['arranger','Arrangers'],['remix','Remixers']];
const recordPersonKey=name=>{const k=wikiMusicKey(cleanName(name));return typeof CREDIT_ALIAS!=='undefined'&&CREDIT_ALIAS[k]||k;};

const recordAka=name=>{snAkaSeen={};return snAka(name);};
/* Everyone credited: the sleeve, each track on it, the first release, and the wiki's own sources. */
/* Tracks to take the cover from: the copy on the shelf first, never a stray's. */
function recordFront(m){const off=new Set(m.strays.flatMap(p=>p.idx)),own=m.owned?.idx||[],rest=m.ids.filter(i=>!off.has(i));return (own.length?own:rest.length?rest:m.ids).map(i=>DATA[i]);}
function recordPeople(m){
  if(m.people)return m.people;
  const map=new Map(),index=wikiDigIndex();
  const strayUrl=new RegExp('release/(?:'+(m.strays.map(p=>p.note.u).filter(Boolean).join('|')||'none')+')(?:\\D|$)');
  const put=(name,role,line,first)=>{
    const key=recordPersonKey(name);
    if(!key||/^(?:various(?: artists)?|unknown(?: artist)?|anonymous|uncredited|traditional|trad|no artist|none)$/.test(key))return;
    const p=map.get(key)||{key,name:snAkaFix(cleanName(name)),roles:[],lines:new Set(),first:true,whole:false};
    map.set(key,p);
    if(!first)p.first=false;
    for(const x of /\[/.test(role)?[role]:String(role).split(/,\s*/))if(x&&!p.roles.includes(x))p.roles.push(x);
    if(line)p.lines.add(line);else if(recordRole(role)!=='tech')p.whole=true;
  };
  const scan=(list,line,first)=>{for(const [role,who] of list||[])for(const name of creditSplit(who))put(name,role,line,first);};
  for(const rec of m.recs){
    const n=rec.note;if(!n)continue;
    scan(n.cr,null,false);
    for(const row of [...m.rows,...m.sleeve]){
      const title=row.title;
      scan(n.tc?.[normTitle(title)]?.cr,title,false);
    }
    scan(n.ocr,null,true);
    for(const row of [...m.rows,...m.sleeve])scan(n.otc?.[snKey(row.title)],row.title,true);
  }
  for(const l of m.lines)for(const i of l.idx)for(const e of index.rows[i].values())
    for(const p of e.parts)if(p.scope!=='Artist'&&!(p.source?.url&&!/track/i.test(p.scope)&&strayUrl.test(p.source.url)))for(const role of p.roles)put(e.name,role,/track/i.test(p.scope)?l.t.t:null,/original/i.test(p.scope));
  const people=recordOnce([...map.values()]);
  for(const p of people){
    const kinds=p.roles.map(recordRole),order=['player','voice','producer','arranger','writer','remix','tech'];
    p.kind=order.find(k=>kinds.includes(k));
    const mine=p.roles.filter(r=>p.kind==='tech'||recordRole(r)!=='tech').sort((a,b)=>order.indexOf(recordRole(a))-order.indexOf(recordRole(b)));
    p.words=[...new Set(mine.map(recordWord))].filter((w,i,a)=>!a.some(x=>x!==w&&x.endsWith(' '+w)));
    if(p.words.length>1){const some=p.words.filter(x=>!['performer','instruments','guest'].includes(x));if(some.length)p.words=some;}
    p.says=p.words.map(w=>{const d=[...new Set(p.roles.filter(r=>recordWord(r)===w).map(r=>/\[(.+?)\]/.exec(r)?.[1]).filter(Boolean))];return w+(d.length?' ('+d.join(', ')+')':'');});
    p.others=recordsWithAny(p.keys||[p.key],m);
  }
  return m.people=people;
}
/* The same person credited two ways on one record: a nickname, or an initial in the same job. */
const RECORD_SHORT={dave:'david',mike:'michael',bob:'robert',rob:'robert',bobby:'robert',bill:'william',billy:'william',jim:'james',jimmy:'james',tom:'thomas',tommy:'thomas',steve:'steven',stephen:'steven',ken:'kenneth',kenny:'kenneth',joe:'joseph',dan:'daniel',danny:'daniel',ed:'edward',eddie:'edward',nick:'nicholas',tony:'anthony',andy:'andrew',matt:'matthew',greg:'gregory',pete:'peter',ron:'ronald',ronnie:'ronald',don:'donald',larry:'lawrence',rick:'richard',dick:'richard',phil:'philip',sam:'samuel',ben:'benjamin',alex:'alexander',chris:'christopher',tim:'timothy',jeff:'jeffrey'};
function recordOnce(people){
  const parts=p=>{const w=norm(p.name.replace(/["“”'‘’(][^"“”'‘’()]{2,}["“”'‘’)]/g,' ')).split(' ').filter(Boolean);return w.length>=2&&w.length<=3?{first:RECORD_SHORT[w[0]]||w[0],last:w.at(-1)}:null;};
  const jobs=p=>new Set(p.roles.map(recordRole)),out=[],full=[];
  const join=(to,p)=>{
    to.keys=[...new Set([...(to.keys||[to.key]),...(p.keys||[p.key])])];
    for(const r of p.roles)if(!to.roles.includes(r))to.roles.push(r);
    p.lines.forEach(x=>to.lines.add(x));to.first=to.first&&p.first;to.whole=to.whole||p.whole;
    if(p.name.length>to.name.length&&!/\b[A-Z]\.?\s/.test(p.name))to.name=p.name;
  };
  for(const p of people){
    const w=parts(p),all=norm(p.name).split(' ').sort().join(' ');p.w=w;p.set=all;
    const twin=all.includes(' ')&&out.find(x=>x.set===all);if(twin){join(twin,p);continue;}
    if(w&&w.first.length>1){const same=full.find(x=>x.w.first===w.first&&x.w.last===w.last);if(same){join(same,p);continue;}full.push(p);}
    out.push(p);
  }
  return out.filter(p=>{
    if(!p.w||p.w.first.length>1)return true;
    const like=full.filter(x=>x.w.last===p.w.last&&x.w.first[0]===p.w.first),mine=jobs(p);
    if(like.length!==1||![...jobs(like[0])].some(j=>mine.has(j)))return true;
    join(like[0],p);return false;
  });
}
function recordsWithAny(keys,m){
  if(keys.length===1)return recordsWith(keys[0],m);
  const all=new Map();
  for(const k of keys)for(const o of recordsWith(k,m)){const x=all.get(o.id);if(!x)all.set(o.id,o);else{x.lead=x.lead||o.lead;for(const r of o.roles)if(!x.roles.includes(r))x.roles.push(r);}}
  return [...all.values()].sort((a,b)=>b.vinyl-a.vinyl||b.plays-a.plays||a.i-b.i);
}
function creditSplit(who){
  const out=[];
  for(const n of who||[]){
    const parts=String(n).split(/\s+(?:&|And)\s+/);
    if(parts.length>1&&parts.every(p=>/\s/.test(p.trim())&&!/,/.test(p)&&!/^The\s/i.test(p.trim())))out.push(...parts.map(p=>p.trim()));
    else out.push(String(n).trim());
  }
  return out.filter(Boolean);
}
/* The other records in the archive with this person on them, and what they did there. */
function recordsWith(key,m){
  const person=wikiDigIndex().people.get(key),out=new Map(),at=recordIndex();
  if(!person)return [];
  for(const e of person.on.values()){
    const id=at.ids[e.i];
    if(id===m.id||m.ids.includes(e.i)||!wikiPanelTrack(DATA[e.i]))continue;
    const rec=out.get(id)||{id,i:e.i,roles:[],lead:false};
    out.set(id,rec);
    if((DATA[e.i].pc||0)>(DATA[rec.i].pc||0))rec.i=e.i;
    for(const p of e.parts){
      if(p.scope==='Artist'){rec.lead=true;continue;}
      for(const r of p.roles)if(recordRole(r)!=='tech'){const w=recordWord(r);if(!rec.roles.includes(w))rec.roles.push(w);}
    }
  }
  return [...out.values()].map(x=>({...x,plays:recordPlays(x.id),vinyl:recordVinyl(x.id)}))
    .sort((a,b)=>b.vinyl-a.vinyl||b.plays-a.plays||a.i-b.i);
}
const recordTracksOf=id=>recordIndex().byRecord.get(id)||[];
function recordPlays(id){
  const seen=new Map();
  for(const i of recordTracksOf(id)){const t=DATA[i],k=t.sid||'i'+i;seen.set(k,Math.max(seen.get(k)||0,t.pc||0));}
  return [...seen.values()].reduce((a,b)=>a+b,0);
}
const recordVinyl=id=>recordTracksOf(id).some(i=>DATA[i].vy);
function recordArt(id,big){
  for(const i of recordTracksOf(id)){const u=artFor([DATA[i]],DATA[i].did);if(u)return big?u:u.replace('ab67616d0000b273','ab67616d00001e02');}
  return '';
}
const recordBest=id=>recordTracksOf(id).slice().sort((a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0)||a-b)[0];
const recordBy=id=>id.endsWith('|various')?'Various Artists':primary(DATA[recordBest(id)]);
const recordName=id=>DATA[recordBest(id)].al||DATA[recordBest(id)].t;
const recordPlain=s=>String(s).replace(/\s*[\(\[].*$/,'').trim()||String(s);

/* Keep digging: a few records, each with the reason it is there. */
function recordDig(m){
  const at=recordIndex(),X=wikiSelector(),used=new Set([m.id]),titles=new Set([recordAlbumKey(m.title)]),me=norm(m.artist);
  const covers=new Set([recordArt(m.id)]),pools={song:[],people:[],playlists:[],label:[],sound:[]};
  const take=(kind,id,head,line,limit,i,from)=>{
    const key=recordAlbumKey(recordName(id));
    if(pools[kind].length>=limit||used.has(id)||titles.has(key))return false;
    const art=recordArt(id);if(!art||covers.has(art))return false;
    used.add(id);titles.add(key);covers.add(art);
    pools[kind].push({kind,id,head,line,i:i??recordBest(id),from:from??m.lines[0].i});
    return true;
  };
  const lead=(id)=>norm(recordBy(id));
  /* your own links, samples, covers and versions */
  for(const l of m.lines.slice(0,60)){
    const links=[...X.links(l.i).values()].filter(e=>['mine','ear','song'].includes(e.kind)).sort((a,b)=>b.weight-a.weight);
    for(const e of links){
      const y=DATA[e.j];if(!y.al)continue;
      take('song',at.ids[e.j],e.kind==='song'?e.label:e.kind==='ear'?'Listen for this':'You linked these',
        e.kind==='song'?l.t.t+(norm(y.t)!==norm(l.t.t)?' and '+y.t:''):e.kind==='mine'?l.t.t+' and '+y.t:e.note||y.t,8,e.j,l.i);
    }
  }
  const act=(a,b)=>{const x=norm(a).split(' ').filter(w=>w!=='and'),y=norm(b).split(' ').filter(w=>w!=='and');return x.every(w=>y.includes(w))||y.every(w=>x.includes(w));};
  const people=[];
  for(const p of recordPeople(m)){
    if(p.kind==='tech'||!/\s/.test(p.name)||/ (?:and|&) /i.test(p.name))continue;
    const far=p.others.filter(o=>!act(recordBy(o.id),m.artist));
    for(const o of far){
      const both=p.words.find(w=>o.roles.includes(w)),front=o.lead&&lead(o.id)===norm(p.name)&&norm(p.name)!==me;
      if(!both&&!o.roles.length&&!front)continue;
      let score=6-1.1*Math.log(1+far.length)+(both?1.3:0)+(o.vinyl?1:0)+Math.min(2,o.plays/15)+(front?1.5:0);
      if(both&&/^(writer|composer|lyricist|producer)$/.test(both))score-=.7;
      if(o.id.endsWith('|various'))score-=2.5;
      if(norm(p.name)===me)score-=.8;
      people.push({score,p,o,line:both?both+' on both':p.words[0]+' here, '+(front?'their own record':o.roles[0]+' there')});
    }
  }
  people.sort((a,b)=>b.score-a.score||a.o.i-b.o.i);
  const names=new Set();
  const byWho=p=>{const w=norm(p.name).split(' ');return w[0].slice(0,2)+' '+w.at(-1);};
  /* one card a person first, then a second record from the strongest */
  for(const first of [true,false])for(const x of people){
    if(first&&names.has(byWho(x.p)))continue;
    if(take('people',x.o.id,x.p.name,x.line,12,x.o.i))names.add(byWho(x.p));
  }
  /* two records you keep filing together; big and dated lists say little */
  if(LEDGER){
    const dated=/^(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}$|^\d\d\/\d\d\/\d\d$|^\d+$/i,si=sidIndex(),score=new Map();
    const lists=new Set(m.ids.flatMap(i=>plOf(DATA[i]).map(x=>x[0])).filter(n=>!dated.test(n)&&plSize(n)<=400));
    for(const name of lists){
      const seen=new Set(Object.keys(LEDGER.byName[name]).map(s=>at.ids[si[s]]).filter(Boolean));
      for(const id of seen){
        if(used.has(id)||id===m.id||lead(id)===me||id[0]==='~')continue;
        const s=score.get(id)||{n:0,lists:[]};score.set(id,s);
        s.n+=1/Math.log(6+plSize(name));s.lists.push(name);
      }
    }
    for(const [id,s] of [...score].sort((a,b)=>b[1].n+(recordVinyl(b[0])?.15:0)-a[1].n-(recordVinyl(a[0])?.15:0)||(a[0]<b[0]?-1:1)).slice(0,30)){
      const l=s.lists.sort((a,b)=>plSize(a)-plSize(b));
      take('playlists',id,'Your playlists','both on '+l[0]+(l.length>1?' and '+plural(l.length-1,'other'):''),12);
    }
  }
  const major=/universal|island|polydor|columbia|sony|warner|\bemi\b|virgin|mercury|parlophone|bmg|atlantic|\brca\b|capitol|\bepic\b|interscope|\bumc\b|because|not on label|self.released|white label/i;
  for(const l of m.labels){
    if(major.test(l.name))continue;
    const e=NOTES.labels[norm(l.name)],ids=new Set();
    if(e)for(const k of Object.keys(e.keys))for(const i of NOTES.tracksOf[k]||[])ids.add(at.ids[i]);
    for(const i of wikiDigIndex().extra.labels.get(norm(l.name))?.on.keys()||[])ids.add(at.ids[i]);
    [...ids].filter(id=>lead(id)!==me).sort((a,b)=>recordPlays(b)+(recordVinyl(b)?8:0)-recordPlays(a)-(recordVinyl(a)?8:0)||(a<b?-1:1))
      .forEach(id=>take('label',id,l.name,'the same label',12));
  }
  recordSounds(m,used).forEach(x=>take('sound',x.id,'Sounds close',x.line,12,x.i));
  const when=BOUGHT&&m.did&&BOUGHT[m.did]&&!catalogued(BOUGHT[m.did])?String(BOUGHT[m.did]).slice(0,7):'';
  pools.month=[];
  if(when){
    const same=Object.keys(BOUGHT).filter(d=>String(BOUGHT[d]).slice(0,7)===when).map(d=>(didIndex()[d]||[])[0]).filter(i=>i!=null).map(i=>at.ids[i]);
    [...new Set(same)].sort((a,b)=>recordPlays(b)-recordPlays(a)||(a<b?-1:1)).forEach(id=>take('month',id,'Same month','you bought both in '+ym(+when.replace('-','')),12));
  }
  const mix=[...pools.song.slice(0,2),...pools.people.slice(0,5),...pools.playlists.slice(0,2),...pools.label.slice(0,1),...pools.sound.slice(0,1)];
  for(const x of [...pools.month.slice(0,3),...pools.sound.slice(1),...pools.label.slice(1)])if(mix.length<8)mix.push(x);
  return {pools,mix};
}
function recordSounds(m,used){
  const feel=ids=>{
    const a=ids.map(i=>DATA[i]).filter(t=>t.e>0&&t.tp>0);if(!a.length)return null;
    const mean=k=>a.reduce((n,t)=>n+(+t[k]||0),0)/a.length;
    return {e:mean('e'),v:mean('v'),d:mean('d'),tp:mean('tp'),ins:mean('ins')};
  };
  const top=(ids,f)=>{const c={};ids.forEach(i=>[].concat(f(DATA[i])||[]).slice(0,2).forEach(x=>{if(x)c[x]=(c[x]||0)+1;}));return Object.keys(c).sort((a,b)=>c[b]-c[a]);};
  const x=feel(m.ids),mood=top(m.ids,t=>t.vb)[0],crates=new Set(top(m.ids,t=>t.c).slice(0,2)),me=norm(m.artist),out=[];
  if(!x||!mood)return out;
  for(const [id,ids] of recordIndex().byRecord){
    if(used.has(id)||id[0]==='~'||norm(primary(DATA[ids[0]]))===me||!ids.some(i=>DATA[i].vb===mood)||!ids.some(i=>(DATA[i].c||[]).slice(0,2).some(c=>crates.has(c))))continue;
    if(top(ids,t=>t.vb)[0]!==mood||!wikiPanelTrack(DATA[ids[0]]))continue;
    const y=feel(ids);if(!y)continue;
    const d=2*(x.e-y.e)**2+(x.v-y.v)**2+(x.d-y.d)**2+((x.tp-y.tp)/40)**2+.6*(x.ins-y.ins)**2-Math.min(.03,recordPlays(id)/600);
    if(d<.12)out.push({id,d,line:'both '+mood+', '+Math.round(x.tp)+' and '+Math.round(y.tp)+' BPM'});
  }
  return out.sort((a,b)=>a.d-b.d||(a.id<b.id?-1:1)).slice(0,16);
}

/* ---------- the page ---------- */
const recordArrows='<span class="rp-arr"><button type="button" data-rp="scroll" data-d="-1" aria-label="Scroll back" disabled>'+'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg></button><button type="button" data-rp="scroll" data-d="1" aria-label="Scroll on"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6"/></svg></button></span>';
function recordCard(id,head,line,opt={}){
  const u=recordArt(id),i=opt.i??recordBest(id),t=DATA[i],v=recordRef(t.al?i:recordBest(id)),name=recordPlain(recordName(id)),by=recordBy(id);
  const why=opt.why?' data-route-why="'+E(opt.why)+'" data-route-kind="'+E(opt.kind||'Keep digging')+'"'+(opt.from!=null?' data-route-from="'+opt.from+'" data-route-to="'+i+'"':''):'';
  const to=v?['record',v]:['track',trackRef(t,i)];
  return '<a class="rp-c" href="'+E(pageUrl({t:to[0],v:to[1]}))+'" data-go="'+to[0]+'" data-v="'+E(to[1])+'"'+why+'>'+
    '<span class="rp-ca'+(u?'':' is-none')+'">'+(u?'<img src="'+E(u)+'" alt="" loading="lazy">':'<em>'+E(name)+'</em>')+(recordVinyl(id)?'<i>Vinyl</i>':'')+'</span>'+
    (head?'<b>'+E(head)+'</b><span>'+E(line)+'</span><small>'+E(name)+(norm(by)===norm(name)?'':', '+E(by))+'</small>':'<b>'+E(name)+'</b><span>'+E(line)+'</span>')+'</a>';
}
function recordShelf(title,note,cards,cls=''){
  return cards.length?'<section class="rf-s rp-shelf '+cls+'"><h3><span class="rf-s-t">'+E(title)+'</span>'+(note?'<small>'+note+'</small>':'')+recordArrows+'</h3><div class="rp-row">'+cards.join('')+'</div></section>':'';
}
function recordPage(v){
  const m=recordModel(v);if(!m)return '';
  const {r,lines}=m,n=m.note||{},tracks=m.ids.map(i=>DATA[i]),q=queueOf(lines),saved=savedMap();
  const art=sleeve(recordFront(m),m.owned?.did||'',320,'',m.r),pic=/url\(&quot;(.*?)&quot;\)/.exec(art)?.[1]||'';
  const by=m.various?'Various Artists':link('artist',m.artist);
  const own=m.owned,pressed=own?.note?.y||'';
  const year=m.year;
  const one=[
    m.labels.map(l=>link('label',l.name)+(cleanCat(l.cat)?' <span class="rp-cat">'+E(cleanCat(l.cat))+'</span>':'')).join(' / '),
    year?link('year',year):'',
    own?'on vinyl'+(pressed&&year&&+pressed>+year?', '+E(pressed)+' pressing':''):''
  ].filter(Boolean).join(dot());
  let from=Infinity,to=0;tracks.forEach(t=>{if(t.fp&&t.fp<from)from=t.fp;if(t.lp>to)to=t.lp;});
  const two=m.plays?'<b>'+fmt(m.plays)+'</b> '+(m.plays===1?'play':'plays')+(from<Infinity?from===to?', in '+ym(from):' since '+ym(from)+(to?', last in '+ym(to):''):''):'Not played on Spotify yet';
  const lead=lines.slice().sort((a,b)=>b.sp-a.sp||b.pc-a.pc)[0];
  const wall=own?.did&&(!pressingAtlas.ids.length||pressingAtlas.ids.indexOf(String(own.did))>=0)?own.did:'';
  const discogs=m.did||n.u||'';
  const act=(go,v,text)=>'<button type="button" class="rp-a" data-go="'+go+'" data-v="'+E(v)+'">'+text+'</button>';
  const out=(url,text)=>'<a class="rp-a" href="'+E(url)+'" target="_blank" rel="noopener">'+text+' ↗</a>';
  const long=m.title.length>30;
  const hero='<header class="rp-h"><div class="rf-mosaic is-one rp-art"><button type="button" class="rp-artb" data-rp="big" aria-label="See the sleeve of '+E(m.title)+' full size, front and back">'+art+'</button></div>'+
    '<div class="rp-t"><p class="rp-by">'+by+'</p><h2'+(long?' class="is-long"':'')+' tabindex="-1">'+E(m.title)+'</h2></div>'+
    '<div class="rp-m">'+(one?'<p>'+one+'</p>':'')+'<p>'+two+'</p><div class="rp-gigs"></div></div>'+
    '<div class="rp-acts">'+(q.length?'<button type="button" class="rp-play rf-play" data-q="'+E(JSON.stringify(q))+'" data-qi="0"'+'>'+SVG.play+(q.length<lines.length?'Play '+q.length+' of '+lines.length:'Play')+'</button>':'<span class="rp-off">Not on Spotify</span>')+
    '<button type="button" class="rp-a" data-rp="set">Add to set</button>'+(lead.sp?out('https://open.spotify.com/track/'+lead.t.sid,'Spotify'):'')+
    (discogs?out('https://www.discogs.com/release/'+discogs,'Discogs'):'')+(wall?act('wall',wall,'Sleeve wall'):'')+'</div></header>';
  return '<article class="rp" data-record="'+E(v)+'">'+(pic?'<div class="rp-wash" aria-hidden="true"><img src="'+pic+'" alt=""></div>':'')+'<div class="rp-walk"></div>'+hero+
    '<section class="rf-s rp-shelf rp-dig"><h3><span class="rf-s-t">Keep digging</span></h3><div class="rp-row is-wait">'+'<span class="rp-c"><span class="rp-ca"></span></span>'.repeat(6)+'</div></section>'+
    '<div class="rp-two">'+recordTrackList(m,q,saved)+'<section class="rf-s rp-people"><h3><span class="rf-s-t">Who made it</span></h3><p class="rp-none">Reading the sleeve…</p></section></div>'+
    recordHistory(m)+recordCopy(m)+recordMore(m)+'</article>';
}
function recordRow(m,row,q,saved){
  const l=row.line,t=l?.t,n=m.note||{},title=l?t.t:row.title;
  const credits=snTrackCredits(n,row.title)||l&&normTitle(row.title)!==normTitle(t.t)&&snTrackCredits(n,t.t)||'';
  const who=l&&(m.various||norm(t.a)!==m.usual)?names(t.a).map(a=>link('artist',a)).join(', '):'';
  const sub=[who,row.time?'<span class="rp-time">'+E(row.time)+'</span>':'',l&&l.versions>1?l.versions+' versions':'',l&&l.vy&&!m.owned&&m.lines.some(x=>!x.vy)?'on vinyl':'',l&&saved[trackKey(t)]?'saved in '+E(saved[trackKey(t)].join(', ')):''].filter(Boolean).join(dot());
  return '<li class="'+(l?'is-mine':'is-not')+'"'+(l?.sp?' data-sid="'+t.sid+'"':'')+'>'+
    (l?.sp?'<button type="button" class="rf-tplay rf-play" data-q="'+E(JSON.stringify(q))+'" data-qi="'+q.indexOf(t.sid)+'" aria-label="Play '+E(title)+'"></button>':'<span class="rf-tplay is-off" title="'+(l?'Not on Spotify':'Not in the archive')+'"></span>')+
    '<span class="rp-pos">'+E(row.pos)+'</span><span class="rp-tt">'+
    (l?'<a href="#" class="rf-jump" data-go="jump" data-v="'+l.i+'" aria-haspopup="dialog" title="Explore this track and its connections">'+E(title)+'</a>':'<span>'+E(title)+'</span>')+
    (sub?'<small>'+sub+'</small>':'')+credits+'</span>'+
    '<span class="rp-n">'+(l&&t.tp>0?bpmTxt(t):'')+'</span>'+
    (l?'<a href="#" class="rp-n rp-pc" data-go="track" data-v="'+E(trackRef(t,l.i))+'" title="Open this track: your plays and where it sits" aria-label="'+E(title)+', '+(l.pc?plural(l.pc,'play'):'no plays')+'. Open the track page">'+(l.pc?fmt(l.pc):'–')+'</a>'+
      '<button type="button" class="rf-tadd" data-i="'+l.i+'" title="Add to set" aria-label="Add '+E(title)+' to set">'+SVG.plus+'</button>':'<span></span><span></span>')+'</li>';
}
function recordTrackList(m,q,saved){
  snAkaSeen={};
  const note=m.fits&&m.met<m.rows.length?m.met+' of '+m.rows.length+' in the archive'+(m.extra.length?', and '+m.extra.length+' more filed here':''):plural(m.lines.length,'track')+' in the archive';
  const list=rows=>'<ol class="rf-tracks rp-tr'+([...m.rows,...m.extra].some(x=>x.pos)?'':' no-pos')+'">'+rows.map(x=>recordRow(m,x,q,saved)).join('')+'</ol>';
  const sides=rows=>{
    const out=[];let cur=null;
    for(const x of rows){const s=/^([A-Z])\d*/.exec(x.pos),k=s&&!/^(?:CD|DVD|MP3)/.test(x.pos)?s[1]:'';if(!cur||cur.k!==k)out.push(cur={k,rows:[]});cur.rows.push(x);}
    return out.map(s=>(s.k&&out.length>1?'<h4>Side '+s.k+'</h4>':'')+list(s.rows)).join('');
  };
  return '<section class="rf-s rp-tracks"><h3><span class="rf-s-t">Tracks</span><small>'+note+'</small></h3><div class="rp-key">'+(m.lines.some(l=>l.t.tp>0)?'<span>BPM</span>':'')+'<span>Plays</span></div>'+
    sides(m.rows)+(m.extra.length?'<h4>'+(m.rows.length?'Also filed here':'')+'</h4>'+list(m.extra):'')+
    (m.sleeve.length?'<details class="rp-fold"><summary>'+(m.note.k==='owned'?'The running order on your copy':'The running order on the pressing we matched')+' <small>'+plural(m.sleeve.length,'track')+'</small></summary>'+sides(m.sleeve)+'</details>':'')+
    m.recs.filter(p=>p.note!==m.note&&String(p.note.u||p.key)!==String(m.note?.u)).map(p=>recordStray(m,p,true)).join('')+m.strays.map(p=>recordStray(m,p)).join('')+'<div class="rp-doors"></div></section>';
}
/* Tracks filed here that are matched to a different record. */
function recordStray(m,p,edition){
  const on=m.lines.filter(l=>l.idx.some(i=>p.idx.includes(i))),what=on.length===1?'“'+on[0].t.t+'”':plural(on.length,'track');
  const name=p.title||'',cat=p.labels.map(l=>l.name+(cleanCat(l.cat)?' '+cleanCat(l.cat):'')).join(' / ');
  const url=p.note.u?'https://www.discogs.com/release/'+p.note.u:'';
  return '<details class="rp-fold rp-stray"><summary>'+E(what)+(on.length===1?' is':' are')+(edition?p.owned?' matched to another copy on your shelf':' matched to another pressing of it':p.owned?' matched to your copy of '+E(name||'another record'):' matched to a different release')+'</summary><p>'+
    [E(cat),E([p.note.f,p.note.co,p.note.y].filter(Boolean).join(', ')),p.owned&&!m.r.pressing?link('record','pressing:'+p.did,'Open that record'):'',url?'<a class="rf-l" href="'+E(url)+'" target="_blank" rel="noopener">Discogs ↗</a>':''].filter(Boolean).join(dot())+'</p>'+
    '<ol class="rp-order">'+(p.note.tl||[]).map(x=>'<li><span>'+E(x[0]||'')+'</span>'+E(x[1])+(x[2]?' <small>'+E(x[2])+'</small>':'')+'</li>').join('')+'</ol></details>';
}
function recordHistory(m){
  const stand=recordStand(m.recs.map(p=>({did:p.did,idx:[]})),m.lines),fit=fitRecord(m.ids);
  let da=Infinity;m.ids.forEach(i=>{if(DATA[i].da&&DATA[i].da<da)da=DATA[i].da;});
  const c={};m.ids.forEach(i=>plOf(DATA[i]).forEach(x=>{c[x[0]]=(c[x[0]]||0)+1;}));
  const lists=Object.keys(c).sort((a,b)=>c[b]-c[a]||(a<b?-1:1)),chip=k=>link('playlist',k,k,'rp-pl')+(c[k]>1?'<small>'+c[k]+'</small>':'');
  const text=[da<Infinity?'In the archive since '+ym(da)+'.':'',stand].filter(Boolean).join(' ');
  return '<section class="rf-s rp-hist"><h3><span class="rf-s-t">Your history</span></h3>'+(text?'<p>'+text+'</p>':'')+fit+
    (lists.length?'<p class="rp-pls"><span>On '+plural(lists.length,'playlist')+':</span> '+lists.slice(0,16).map(chip).join(' ')+'</p>'+(lists.length>16?'<details class="rp-fold"><summary>'+(lists.length-16)+' more playlists</summary><p class="rp-pls">'+lists.slice(16).map(chip).join(' ')+'</p></details>':''):'')+
    band(m.ids,null)+'<div class="rp-sits"><p>Filed under <small>tap to filter the list</small></p>'+shelfChips(m.lines,{t:'record',v:m.v})+'</div></section>';
}
function recordCopy(m){
  const facts=[],n=m.note;if(!n)return '';
  const add=(k,v)=>{if(!v)return;const f=facts.find(f=>f[0]===k);if(!f)facts.push([k,v]);else if(!f[1].split(', ').includes(v))f[1]+=', '+v;};
  add('Format',E(n.f||''));add('Country',E(n.co||''));
  if(n.o&&n.o.y)add('First released',E([n.o.y,n.o.l,n.o.co].filter(Boolean).join(' · ')));
  if(n.y&&(!n.o||+n.y!==+n.o.y))add('This pressing',E(n.y));
  if(n.st&&n.st.length)add('Style',E(n.st.join(', ')));
  (n.at||[]).forEach(c=>add(c[0],E(c[1])));
  if(n.n&&!(n.tl||[]).length)add('On the release',plural(+n.n||0,'track'));
  if(n.k==='owned'){const b=boughtText(m.did||n.u);add('Shelf',E(b.replace(/^, /,'')||'on your shelf'));}
  return facts.length?'<section class="rf-s rp-copy"><h3><span class="rf-s-t">'+(n.k==='owned'?'Your copy':'The pressing')+'</span>'+(n.k==='owned'?'':'<small>the closest match on Discogs</small>')+'</h3><dl>'+facts.map(f=>'<div><dt>'+E(f[0])+'</dt><dd>'+f[1]+'</dd></div>').join('')+'</dl></section>':'';
}
function recordSiblings(m){
  if(m.various)return [];
  const at=recordIndex(),ids=new Set((artistIndex()[norm(m.artist)]||[]).filter(i=>norm(primary(DATA[i]))===norm(m.artist)).map(i=>at.ids[i]));
  return [...ids].filter(id=>id!==m.id&&id[0]!=='~').sort((a,b)=>(yr(DATA[recordBest(a)])||9999)-(yr(DATA[recordBest(b)])||9999)||(a<b?-1:1));
}
function recordMore(m){
  const more=recordSiblings(m).sort((a,b)=>recordVinyl(b)-recordVinyl(a)||recordPlays(b)-recordPlays(a)),fact=id=>[yr(DATA[recordBest(id)])||'',recordPlays(id)?plural(recordPlays(id),'play'):''].filter(Boolean).join(' · ');
  const twins=m.others.map(r=>recordIndex().ids[r.idx[0]]);
  const arts=m.various||m.lines.some(l=>norm(primary(l.t))!==norm(m.artist))?counts(m.lines,t=>names(t.a)):[];
  return (arts.length>1?'<section class="rf-s"><h3><span class="rf-s-t">Artists on it</span></h3><div class="rf-chips">'+chipList('artist',arts,60)+'</div></section>':'')+
    recordShelf('More by '+m.artist,plural(more.length,'other record'),more.slice(0,24).map(id=>recordCard(id,'',fact(id),{why:'Also by '+m.artist,kind:'Same artist'})))+
    recordShelf('Also filed under this title','',twins.map(id=>recordCard(id,'',recordBy(id)+(fact(id)?' · '+fact(id):''),{why:'Shares its title',kind:'Same name'})));
}
function recordPeopleHtml(m,all){
  const people=recordPeople(m).filter(p=>p.kind!=='tech'),tech=recordPeople(m).filter(p=>p.kind==='tech');
  const cap=12;let show=people;
  if(!all&&people.length>cap+2){const top=new Set(people.slice().sort((a,b)=>b.others.length-a.others.length).slice(0,cap));show=people.filter(p=>top.has(p));}
  const door=p=>'<a href="#" class="rf-l" data-go="'+(artistIndex()[norm(p.name)]?'artist':'person')+'" data-v="'+E(p.name)+'">'+E(p.name)+'</a>';
  const on=p=>{const a=[...p.lines];return !p.whole&&a.length&&a.length<m.rows.length+m.extra.length?a.length===1?'on '+recordPlain(a[0]):'on '+a.length+' tracks':'';};
  const row=p=>'<div class="rp-p"><span class="rp-nm">'+door(p)+recordAka(p.name)+'</span><span class="rp-role">'+E(p.says.join(', '))+(on(p)?' <small title="'+E([...p.lines].join(', '))+'">'+E(on(p))+'</small>':'')+(p.first?' <small>on the first release</small>':'')+'</span>'+
    (p.others.length?'<button type="button" class="rp-x" data-rp="person" data-k="'+E(p.key)+'" aria-expanded="false" aria-label="'+plural(p.others.length,'other record')+' with '+E(p.name)+'">'+plural(p.others.length,'other record')+CHEV+'</button>':'')+'</div>';
  let html='<h3><span class="rf-s-t">Who made it</span>'+(people.length?'<small>'+plural(people.length,'name')+'</small>':'')+'</h3>';
  if(!people.length)html+='<p class="rp-none">No players or writers on file for this one yet.</p>';
  for(const [k,name] of RECORD_GROUPS){const a=show.filter(p=>p.kind===k);if(a.length)html+='<h4>'+name+'</h4>'+a.map(row).join('');}
  if(show.length<people.length)html+='<button type="button" class="rp-more" data-rp="names">All '+people.length+' names</button>';
  if(tech.length){
    const by=new Map();tech.forEach(p=>p.roles.forEach(r=>{const k=r.charAt(0).toUpperCase()+r.slice(1);if(!by.has(k))by.set(k,[]);by.get(k).push(p);}));
    html+='<details class="rp-fold"'+(people.length?'':' open')+'><summary>Studio, sleeve and pressing credits <small>'+plural(tech.length,'name')+'</small></summary>'+[...by].map(([r,a])=>'<div class="rp-p is-tech"><span class="rp-role">'+E(r)+'</span><span class="rp-nm">'+a.map(door).join(', ')+'</span></div>').join('')+'</details>';
  }
  return html;
}

/* ---------- walking along a shelf ---------- */
/* From Discover you walk the shelf you came from. Anywhere else, the artist's own records in order. */
function recordWalk(m,s){
  const w=s?.o?.walk;
  if(w&&w.ids.length>1)return {name:w.name,ids:w.ids,at:w.at};
  const at=recordIndex(),all=[...recordSiblings(m),m.id];
  if(all.length<2||m.various)return null;
  const year=id=>yr(DATA[recordBest(id)])||9999;
  all.sort((a,b)=>year(a)-year(b)||(a<b?-1:1));
  return {name:'by '+m.artist,ids:all.map(id=>recordRef(recordBest(id))),at:all.indexOf(m.id),own:true};
}
function recordStep(d){
  const s=current;if(!s||s.t!=='record'||!s.walkNow)return false;
  const w=s.walkNow,n=w.at+d;if(n<0||n>=w.ids.length)return false;
  const e=entry('record',w.ids[n],w.own?null:{walk:{name:w.name,ids:w.ids,at:n}});
  if(!w.own&&recordShelfCards)recordShelfCards.at=n;
  stack[pos]=current=e;
  try{history.replaceState({rf:{pos,e:entry(e.t,e.v,e.o),depth:pushed}},'');}catch(_){}
  fixUrl();
  Promise.resolve(render(e)).then(()=>{if(current===e)$('.rp-walk [data-d="'+d+'"]:not(:disabled),.rp-h h2',roomBody)?.focus({preventScroll:true});});
  return true;
}
window.addEventListener('keydown',e=>{
  const big=e.key==='Escape'&&$('.rp-big[open]');
  if(big){e.preventDefault();e.stopImmediatePropagation();big.close();return;}
  if(!/^Arrow(Left|Right)$/.test(e.key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
  /* Elsewhere the arrows skip tracks, so they only walk a shelf you came from. */
  if(current?.t!=='record'||!current.o?.walk||!room.classList.contains('open')||body.classList.contains('rf-split')||doc.querySelector('dialog[open]'))return;
  if(e.target.closest?.('input,textarea,select,[contenteditable],[role=slider],.rp-row'))return;
  if(recordStep(e.key==='ArrowRight'?1:-1)){e.preventDefault();e.stopImmediatePropagation();}
},true);

/* The whole sleeve, front and back. */
function recordBig(m,from){
  const u=bigArt(m.r.pressing?m.r:{idx:recordFront(m).map(t=>DATA.indexOf(t)),did:m.owned?.did||''}),n=m.note||{},d=doc.createElement('dialog');
  d.className='rp-big';d.setAttribute('aria-label',m.title+' sleeve');
  d.innerHTML='<div class="rp-bigbox"><div class="rf-turn"><div class="rf-turn-f">'+(u?'<img src="'+E(u)+'" alt="'+E(m.title)+' cover">':sleeve(recordFront(m),m.owned?.did||'',480,'',m.r))+'</div><div class="rf-turn-b">'+backSleeve({a:m.artist,al:m.title,art:u,n})+'</div></div></div>'+
    '<div class="rp-bigact"><button type="button" class="rf-btn" data-big="turn">Turn it over</button><button type="button" class="rf-btn" data-big="close">Close</button></div>';
  const turn=()=>{const on=$('.rf-turn',d).classList.toggle('on');$('[data-big=turn]',d).textContent=on?'Turn it back':'Turn it over';};
  d.addEventListener('click',e=>{if(e.target.closest('[data-big=close]')||e.target===d)d.close();else if(e.target.closest('[data-big=turn],.rf-turn'))turn();});
  d.addEventListener('close',()=>{window.removeEventListener('popstate',gone);d.remove();if(from?.isConnected)from.focus({preventScroll:true});});
  const gone=()=>{if(d.open)d.close();};window.addEventListener('popstate',gone,{once:true});
  const img=$('.rf-turn-f>img',d);if(img)img.onerror=()=>{img.outerHTML=sleeve(recordFront(m),'',480,'',m.r);};
  body.appendChild(d);d.showModal();fitBack($('.rf-turn-b',d));
}

/* Fill in what needs the bigger indexes, then listen for clicks. */
function mountRecord(host,s){
  if(!host)return;
  const v=host.dataset.record,m=recordModel(v),st=s?(s.recordState||(s.recordState={kind:'all',all:false})):{kind:'all',all:false};
  if(!m)return;
  const live=()=>host.isConnected;
  const walk=s?recordWalk(m,s):null;
  if(s)s.walkNow=walk;
  if(walk){
    const near=d=>walk.ids[walk.at+d]?recordLabel(walk.ids[walk.at+d]):'';
    const b=(d,mark)=>'<button type="button" data-rp="step" data-d="'+d+'"'+(near(d)?' title="'+E(near(d))+'" aria-label="'+(d<0?'Previous':'Next')+' record: '+E(near(d))+'"':' disabled aria-label="No more records"')+'>'+mark+'</button>';
    $('.rp-walk',host).innerHTML=b(-1,'‹')+'<span>'+(walk.at+1)+' of '+walk.ids.length+' '+(walk.own?'':'in ')+E(walk.name)+'</span>'+b(1,'›');
  }
  const arrows=row=>{const bs=$$('[data-rp=scroll]',row.closest('.rp-shelf'));if(!bs.length)return;const max=row.scrollWidth-row.clientWidth;bs[0].parentNode.hidden=max<4;bs[0].disabled=row.scrollLeft<4;bs[1].disabled=row.scrollLeft>max-4;};
  const wire=()=>$$('.rp-row',host).forEach(row=>{if(!row.dataset.on){row.dataset.on='1';row.addEventListener('scroll',()=>arrows(row),{passive:true});}arrows(row);});
  let dig=null,tried=false;
  const paintDig=()=>{
    const box=$('.rp-dig',host),names=[['all','All'],['song','Songs'],['people','People'],['playlists','Playlists'],['label','Label'],['sound','Sound'],['month','Same month']];
    const kinds=names.filter(([k])=>k==='all'||dig.pools[k].length);
    if(st.kind!=='all'&&!dig.pools[st.kind]?.length)st.kind='all';
    const list=st.kind==='all'?dig.mix:dig.pools[st.kind];
    /* Wait for the wiki's credits before giving up on a record with nothing else to go on. */
    if(!list.length){box.hidden=!!wikiExtra||tried;return;}
    box.hidden=false;
    box.innerHTML='<h3><span class="rf-s-t">Keep digging</span>'+(kinds.length>2?'<span class="rp-filt" role="group" aria-label="Why the records are linked">'+kinds.map(([k,n])=>'<button type="button" data-rp="kind" data-k="'+k+'" aria-pressed="'+(k===st.kind)+'">'+n+'</button>').join('')+'</span>':'')+recordArrows+'</h3><div class="rp-row">'+
      list.map(x=>recordCard(x.id,x.head,x.line,{i:x.i,from:x.from,why:x.kind==='playlists'?'You put '+x.line:x.head+', '+x.line})).join('')+'</div>';
    wire();
  };
  const paintPeople=()=>{const box=$('.rp-people',host);if(box)box.innerHTML=recordPeopleHtml(m,st.all);};
  const paint=()=>{if(!live())return;try{m.people=null;const old=dig?.mix||[];dig=recordDig(m);
    /* what is already on show stays put; anything new joins the end */
    if(old.length)dig.mix=[...old,...dig.mix.filter(x=>!old.some(o=>o.id===x.id))].slice(0,12);
    paintPeople();paintDig();}catch(err){console.error(err);$('.rp-dig',host).hidden=true;const p=$('.rp-people .rp-none',host);if(p)p.textContent='The credits could not be read.';}};
  wire();
  /* The page first, then the links. The wiki's own credits are a bigger file, so
     they are only fetched when the sleeve leaves gaps. Give them a moment to arrive
     so the best reasons lead; if they are late, they join the end. */
  Promise.all([loadLedger(),loadArt()]).then(()=>new Promise(r=>setTimeout(r,30))).then(()=>{
    if(!live())return;
    const thin=!wikiExtra&&(recordPeople(m).filter(p=>p.kind!=='tech').length<3||recordDig(m).mix.length<6);
    if(!thin){tried=true;paint();return;}
    const more=loadWikiExtra().catch(()=>null).then(()=>{tried=true;});
    Promise.race([more,new Promise(r=>setTimeout(r,1500))]).then(()=>{
      paint();
      if(!tried)more.then(()=>{if(live()&&(!dig?.mix.length||st.kind==='all'&&!st.all&&!$('.rp-strip',host)))paint();});
    });
  });
  if(!m.various)loadGigs().then(()=>{if(live())$('.rp-gigs',host).innerHTML=artistGigs(m.artist);});
  if(s?.o?.walk)$('.rp-h h2',host).focus({preventScroll:true});
  let x0=null,y0=0;
  const pic=$('.rp-art',host);
  pic.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY;},{passive:true});
  pic.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)&&s&&recordStep(dx<0?1:-1))e.preventDefault();});
  host.addEventListener('click',e=>{
    const b=e.target.closest('[data-rp]');if(!b||!host.contains(b))return;
    const k=b.dataset.rp;e.preventDefault();
    if(k==='step')recordStep(+b.dataset.d);
    else if(k==='big')recordBig(m,b);
    else if(k==='scroll'){const row=$('.rp-row',b.closest('.rp-shelf'));row.scrollBy({left:+b.dataset.d*row.clientWidth*.85,behavior:'smooth'});}
    else if(k==='kind'){st.kind=b.dataset.k;paintDig();$('.rp-filt [aria-pressed=true]',host)?.focus({preventScroll:true});}
    else if(k==='names'){st.all=true;paintPeople();$('.rp-people .rf-l',host)?.focus({preventScroll:true});}
    else if(k==='set'){
      if(!(sb&&sb.classList.contains('visible')))setFromRoom=true;
      const n=djSet.length;m.lines.forEach(l=>{if(!djSet.some(t=>t.a===l.t.a&&t.t===l.t.t))addToSet(l.t);});
      flash(djSet.length>n?plural(djSet.length-n,'track')+' added to your set':'Already in your set');
    }
    else if(k==='person'){
      const row=b.closest('.rp-p'),open=b.getAttribute('aria-expanded')==='true';
      if(open){row.nextElementSibling.remove();b.setAttribute('aria-expanded','false');return;}
      const p=recordPeople(m).find(p=>p.key===b.dataset.k);if(!p)return;
      const line=o=>{const both=p.words.find(w=>o.roles.includes(w));return both?both+' on both':o.roles.length?o.roles[0]+' there':norm(recordBy(o.id))===norm(p.name)?'their own record':'guest artist';};
      row.insertAdjacentHTML('afterend','<div class="rp-strip">'+p.others.slice(0,8).map(o=>recordCard(o.id,'',(norm(recordBy(o.id))===norm(p.name)?'':recordBy(o.id)+' · ')+line(o),{i:o.i,from:m.lines[0].i,why:p.name+', '+line(o),kind:'Credit'})).join('')+
        '<a href="#" class="rf-l rp-all" data-go="'+(artistIndex()[norm(p.name)]?'artist':'person')+'" data-v="'+E(p.name)+'">Everything with '+E(p.name)+' →</a></div>');
      b.setAttribute('aria-expanded','true');
    }
  });
}

/* Discover's sleeves open the same page. Anything the archive can't place says no,
   and the old pop-up shows it instead. */
var recordShelfCards=null;
function recordForCard(card){
  const d=card.dataset,k=recordAlbumKey(d.album||'');let i=null;
  if(d.did)i=(didIndex()[d.did]||[]).find(j=>recordAlbumKey(DATA[j].al)===k);
  if(i==null&&d.sid)i=sidIndex()[d.sid];
  return i!=null&&DATA[i].al&&recordAlbumKey(DATA[i].al)===k?recordRef(i):'';
}
function openCard(card){
  const v=recordForCard(card);if(!v)return false;
  const cards=Array.from(card.closest('.gh-bin')?.querySelectorAll('.gh-card')||[card]),ids=[],from=[];let at=0;
  for(const c of cards){const x=recordForCard(c);if(c===card)at=ids.length;if(x){ids.push(x);from.push(c);}}
  const head=card.closest('.gh-shelf')?.querySelector('.gh-shelf-title');
  const name=head?.childNodes[0]?.textContent.trim()||'Discover';
  go('record',v,{walk:{name,ids,at}});
  recordShelfCards={cards:from,at};
  return true;
}
/* Closing the page puts you back on the sleeve you had walked to. */
function returnToCard(){
  const w=recordShelfCards;recordShelfCards=null;
  const card=w?.cards[w.at];
  if(!card||!body.classList.contains('guest-focus'))return;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(current||!card.isConnected)return;
    card.focus({preventScroll:true});
    const bin=card.closest('.gh-bin'),a=card.getBoundingClientRect(),b=bin?.getBoundingClientRect();
    if(b&&(a.left<b.left||a.right>b.right))bin.scrollLeft+=a.left-b.left-16;
  }));
}
