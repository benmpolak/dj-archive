/* One edge per credited person and archive row. Never turn a release-wide
   credit into a part on a particular song or add a missing album track. */
var digCache;
function wikiDigIndex() {
  if (digCache && digCache.notes===NOTES && digCache.extra.raw===wikiExtra) return digCache;
  const extra=wikiCrosswalk();
  const people=new Map(), rows=DATA.map(()=>new Map()), albumKeys=new Map();
  const raw=NOTES?.raw?.notes||{}, seen=new Set(), clashes=new Set();
  const verified=new Map(wikiVerifiedCredits.map(row=>[row[0],row]));
  const excluded=new Set();
  const album=t=>JSON.stringify([t.a,t.al]);
  DATA.forEach((t,i)=>{
    const key=NOTES?.byTrack[i];
    const checked=verified.get(t.sid);
    if(checked && checked[1]===t.t && checked[2]===t.a && checked[6])excluded.add(i);
    if (key && !excluded.has(i) && t.al && !t.did && !/^various/i.test(t.a)) {
      const a=album(t);
      if (!albumKeys.has(a)) albumKeys.set(a,new Set());
      albumKeys.get(a).add(key);
    }
    if (isSp(t)) {
      if(seen.has(t.sid))clashes.add(t.sid);
      seen.add(t.sid);
    }
  });
  DATA.forEach((t,i)=>{
    const key=NOTES?.byTrack[i], note=raw[key], title=normTitle(t.t);
    function add(who,role,scope,source){
      let name=cleanName(who), k=wikiMusicKey(name);
      const identity=extra.identities.get(i)?.get(k);
      if(identity){
        name=identity.name;k=norm(name);
        if(scope==='Artist')source=identity;
      }
      const alias=CREDIT_ALIAS[k];
      if(alias && NOTES?.people[alias]){k=alias;name=NOTES.people[alias].name;}
      if(!k || /^(?:various(?: artists)?|unknown(?: artist)?|anonymous|uncredited|traditional|public domain|va|none)$/.test(k))return;
      // Don't guess which Jones, J. Smith, or anonymised writer is meant.
      if (scope!=='Artist' && ((!Array.isArray(source) && !source?.url && !nameTokens(name.toLowerCase())) || /^[a-z] /.test(k) && !(name==='A-Plus' && source?.url)) && !rows[i].has(k)) return;
      const person=people.get(k)||{name,on:new Map()};
      people.set(k,person);
      let entry=rows[i].get(k);
      if (!entry) {
        entry={key:k,name:person.name,i,parts:[]};
        person.on.set(i,entry); rows[i].set(k,entry);
      }
      let part=entry.parts.find(p=>p.scope===scope && p.source===source);
      if (!part) {part={scope,source,roles:[]};entry.parts.push(part);}
      if (!part.roles.includes(role))part.roles.push(role);
    }
    function scan(credits,scope,source) {
      for(const [role,list] of credits||[]) {
        if ((NONMUSIC.test(role)&&!/^remix(?:er)?$/i.test(role))||/reissue|compil|presented by|supervis|research|publis|thanks|translat|interview|sélection/i.test(role))continue;
        for (const name of source?.url?list:creditNames(list)) add(name,role,scope,source);
      }
    }
    for (const name of names(t.a)) add(name,'Artist','Artist',null);
    const checked=verified.get(t.sid);
    const proven=checked && checked[1]===t.t && checked[2]===t.a;
    if (proven) scan(checked[5],'Track',checked);
    for(const [source,cr] of extra.additions.get(i)||[])scan(cr,source.scope,source);
    if (!note || excluded.has(i) || clashes.has(t.sid) && !t.did) return;
    const exact=title && title===String(t.t).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    if(exact && !proven){
      const credit=note.tc?.[title];
      const position=credit?.p && note.tl?.find(row=>row[0]===credit.p);
      const own=credit?.cr;
      // Position-specific mixes often share the same abbreviated title key.
      if(!position || norm(position[1])===norm(t.t))scan(own,'Track',key);
      scan(note.otc?.[title],'Original track',key);
      // A vinyl purchase can hide the original track credits on the digital
      // album. Only borrow a unique song match on the identical artist + LP.
      if (!own && !note.otc?.[title] && t.did && !clashes.has(t.sid)) {
        const matches=[...(albumKeys.get(album(t))||[])].filter(k=>k!==key && raw[k]?.tc?.[title]?.cr);
        if(matches.length===1)scan(raw[matches[0]].tc[title].cr.filter(([role])=>/writ|compos|lyrics|music by/i.test(role)),'Album track',matches[0]);
      }
    }
    // An ambiguous pressing can contain different albums or compilations.
    // Keep the exact song evidence above and withhold generic sleeve roles.
    const onRelease=NOTES.tracksOf[key]||[];
    if (onRelease.some(j=>DATA[j].al!==t.al))return;
    scan(note.cr,'Sleeve',key);
    scan(note.ocr,'Original sleeve',key);
  });
  const stories=new Map();
  for (const [sid,...note] of wikiDigStories) {
    const i=sidIndex()[sid];
    if(DATA[i] && !clashes.has(sid))stories.set(i,note);
  }
  return digCache={notes:NOTES,people,rows,stories,clashes,excluded,extra};
}

labViews.dig=function(host,seed,s,X){
  if(seed<0){
    const cleanup=wikiBrowseCredits(host,s,X);
    const index=host.querySelector('.db-index');
    index.querySelector('.da-heading').insertAdjacentHTML('afterend',
      '<div class="da-intro"><span>Follow a name from one record to the next, or look up a sleeve above.</span>'+
      '<button type="button" class="wk-button" data-da-find>Find a person ↓</button></div>');
    index.querySelector('[data-da-find]').onclick=()=>{
      if(s.shelf.tab==='Stories'||s.shelf.tab==='Big line-ups')index.querySelector('[data-db-tab="All names"]').click();
      const field=index.querySelector('.db-filters input');
      field.focus({preventScroll:true});
      index.querySelector('.db-indexhead').scrollIntoView({block:'start'});
    };
    return cleanup;
  }
  const index=wikiDigIndex(), {people,rows,stories}=index, t=DATA[seed];
  const st=s.digState||(s.digState={via:s.o?.via||s.v.split('~')[1]||'',limit:6,kind:'All',expanded:false});
  const q=selector=>$(selector,host);
  const key=i=>trackKey(DATA[i]);
  const getNote=i=>NOTES?.raw?.notes?.[NOTES.byTrack[i]];
  const out=(url,text)=>'<a class="wk-link" target="_blank" rel="noreferrer noopener" href="'+E(url)+'">'+E(text)+' ↗</a>';
  const role=r=>r.replace(/^rhythm arranged by$/i,'Rhythm arranger').replace(/^written[- ]by$/i,'Writer').replace(/^arranged by$/i,'Arranger').replace(/^lyrics by$/i,'Lyrics').replace(/^composed by$/i,'Composer');
  const badge=p=>p.scope==='Artist'?'Artist':p.roles.map(role).join(', ');
  const song=e=>e.parts.some(p=>/track/i.test(p.scope));
  const artist=e=>e.parts.some(p=>p.scope==='Artist');
  const here=rows[seed];
  const source=k=>NOTES?.raw?.notes[k]?.u;
  function proof(entry){
    return entry.parts.map(p=>{
      if(p.scope==='Artist')return '<span>Artist</span>';
      if (Array.isArray(p.source))return '<span>'+out(p.source[3],'Track · '+p.source[4])+' · '+E(badge(p))+'</span>';
      if(p.source?.url)return '<span>'+crossSource(p.source.url,p.scope+' · '+p.source.label)+' · '+E(badge(p))+'</span>';
      const id=source(p.source);
      const label=/^\d+$/.test(id)?out('https://www.discogs.com/release/'+id,p.scope):E(p.scope);
      return '<span>'+label+' · '+E(badge(p))+'</span>';
    }).join('');
  }
  const shared=e=>[...rows[e.i].values()].filter(p=>p.key!==e.key && here.has(p.key));
  const score=e=>(song(e)?100:artist(e)?55:0)+Math.min(shared(e).length,2)*8+(stories.has(e.i)?28:0)+
    (DATA[e.i].vy?7:0)+Math.min(16,Math.log2(1+(DATA[e.i].pc||0))*3);
  const ranks=new Map();
  function ranked(k){
    if(ranks.has(k))return ranks.get(k);
    const matches=[], own=[], seen=new Set([key(seed)]);
    for(const e of people.get(k).on.values()){
      if(seen.has(key(e.i)))continue;
      seen.add(key(e.i));
      const same=(NOTES?.byTrack[e.i] && NOTES.byTrack[e.i]===NOTES.byTrack[seed]) ||
        (t.al && DATA[e.i].al===t.al && primary(DATA[e.i])===primary(t));
      (same?own:matches).push(e);
    }
    const byScore=(a,b)=>score(b)-score(a);
    const list=matches.sort(byScore).concat(own.sort(byScore));
    ranks.set(k,list);
    return list;
  }
  const reach=e=>(song(e)?14:artist(e)?5:0)+Math.log2(ranked(e.key).length+1);
  const pivots=[...here.values()].filter(e=>ranked(e.key).length).sort((a,b)=>reach(b)-reach(a));
  if(!pivots.some(e=>e.key===st.via))st.via=pivots.find(e=>e.key==='leon ware')?.key||pivots[0]?.key;
  const note=index.excluded.has(seed)?null:getNote(seed), story=stories.get(seed);
  const labels=(note && NOTES?.labelOf[NOTES.byTrack[seed]]||[]).slice(0,2);
  const details=i=>[yr(DATA[i])||'',DATA[i].vy?'Vinyl':'',DATA[i].pc?fmt(DATA[i].pc)+(DATA[i].pc===1?' play':' plays'):''].filter(Boolean).join(' · ');
  const art=(i,size)=>'<span class="da-art">'+X.cover(i,size)+'</span>';
  const jump=(i,label)=>X.link('dig',i,label);
  // Keep a sleeve role separate even when the person also has a track credit.
  function partLabel(e){
    const p=e.parts.find(p=>/track/i.test(p.scope))||e.parts.find(p=>p.scope==='Artist')||e.parts[0];
    return (/sleeve/i.test(p.scope)?'Sleeve · ':/original/i.test(p.scope)?'Original · ':'')+badge(p);
  }
  const title=i=>'<button type="button" class="da-name" data-da-record="'+i+'">'+E(DATA[i].t)+'</button>';
  const actions=i=>'<div class="da-actions">'+X.play(i)+X.pick(i)+'</div>';
  function aside(){
    const tag=labels.map(l=>X.jump('label',l.name,l.name)+(l.cat?' · '+E(l.cat):'')).join(' / ');
    const meta=[tag,E(note?.f||'')].filter(Boolean).join(' · ');
    const group=story?'<section class="da-note"><h3>'+E(story[0])+'</h3><p>'+E(story[1])+'</p>'+out(story[2],story[3])+'</section>':'';
    return '<div class="da-sleeve">'+art(seed,168)+'<div class="da-meta"><div class="wk-kicker">'+
      E(details(seed))+'</div><h2>'+X.track(seed)+'</h2><div class="da-by">'+names(t.a).map(n=>X.jump('artist',n,n)).join(' · ')+'</div>'+
      (t.al && t.al!==t.t?'<div>'+X.record(seed)+'</div>':'')+
      (meta?'<small>'+meta+'</small>':'')+'<div class="da-actions">'+X.play(seed)+X.pick(seed)+
      (yr(t)?X.jump('parallel',String(yr(t)),yr(t)+' around the world'):'')+'</div></div>'+group+'</div>';
  }
  // Contributors who appear only once still belong on this record.
  // Keep their roles and sources visible even without an onward branch.
  function listing(){
    const credited=[...here.values()].filter(e=>e.parts.some(p=>p.scope!=='Artist'))
      .sort((a,b)=>Number(song(b))-Number(song(a))||a.name.localeCompare(b.name));
    if(!credited.length)return '';
    const count=credited.length;
    return '<details class="da-listing"'+(!pivots.length||st.credits?' open':'')+'><summary>All credits &amp; sources · '+count+'</summary>'+
      '<p>Track credits name the song. Sleeve credits apply to the whole release.</p><div>'+
      credited.map(e=>{
        const other=ranked(e.key).length;
        return '<article><h3>'+(other?wikiToWeb(seed,e.key,e.name):E(e.name))+'</h3>'+
          '<div class="da-proof">'+proof(e)+'</div>'+
          (other?'<button type="button" class="da-text" data-da-via="'+E(e.key)+'">Follow to '+plural(other,'other track')+' →</button>':'')+'</article>';
      }).join('')+'</div></details>';
  }
  function shelf(){
    return '<details class="da-stories"><summary>More sleeve stories <span>'+stories.size+'</span></summary><div>'+
      [...stories].filter(([i])=>i!==seed).map(([i,n])=>'<button type="button" data-da-story="'+i+'">'+art(i,46)+
      '<span>'+E(n[0])+'<small>'+E(primary(DATA[i])+' · '+DATA[i].t)+'</small></span></button>').join('')+'</div></details>';
  }
  host.innerHTML='<div class="db-return">'+X.jump('dig','all','← Browse all credits')+X.link('surf',seed,'Follow the music ↗')+'</div><div class="da-heading da-in-record"><h1>Record Archaeology</h1><details class="da-switch"><summary>Find or scan a record</summary><div class="da-search"></div><div class="da-scan"></div></details></div>'+
    aside()+'<div class="da-branch"></div><div class="da-results"></div>'+
    '<section class="da-extras"><h3>More from '+E(t.t)+'</h3>'+wikiFamily(index,seed,X)+'<div class="da-other">'+
    wikiToWeb(seed,'','See the network')+wikiTrailLink(seed,X)+X.link('links',seed,'Connections')+X.link('wiki',seed,'Discover')+X.link('mine',seed,'My history')+
    (note?.u && /^\d+$/.test(note.u)?out('https://www.discogs.com/release/'+note.u,'Full sleeve credits'):'')+'</div>'+shelf()+'</section>';
  const lookup=wikiRecordLookup(q('.da-search'),X,index);
  q('.wlk-form button').textContent='Find record';
  const closeScan=wikiScanner(q('.da-scan'),X,i=>X.open('dig',i),text=>lookup.search(text));
  const route=(s.o?.trail||[]).filter(e=>DATA[e.i]).concat({i:seed,via:s.o?.via}).slice(-12);
  let selection=[];
  function crumb(){
    if(route.length<2)return '';
    return '<div class="da-trail">'+route.map(({i,via},n)=>(n?'<span>→ '+E(people.get(via)?.name||'')+' →</span>':'')+
      (i===seed?E(DATA[i].t):jump(i,DATA[i].t))).join('')+
      '<button class="wk-button" data-da-set="trail">Make a set from this trail</button></div>';
  }
  const cap=4;
  function namesList(){
    const term=searchText(st.nameFilter||'');
    const shown=st.expanded?pivots.filter(e=>!term||searchText(e.name+' '+partLabel(e)).includes(term)):pivots.slice(0,cap);
    if(!st.expanded&&st.via&&!shown.some(e=>e.key===st.via))shown[cap-1]=here.get(st.via);
    q('.da-people').innerHTML=shown.map(e=>'<button type="button" data-da-via="'+E(e.key)+'" aria-pressed="'+(e.key===st.via)+'">'+
      '<b>'+E(e.name)+'</b><span>'+E(partLabel(e))+'</span><small>'+plural(ranked(e.key).length,'other track')+'</small></button>').join('')||
      '<p role="status">No matching names. Try a surname or role.</p>';
  }
  function branch(){
    q('.da-branch').innerHTML=crumb()+(pivots.length?
      '<div class="da-panel"><h3>Follow a credit</h3>'+
      (pivots.length>cap?'<button type="button" class="da-text" data-da-expand aria-expanded="'+st.expanded+'">'+
      (st.expanded?'Show fewer':'All '+pivots.length+' names')+'</button>':'')+'</div>'+
      (st.expanded?'<input type="search" class="da-match" aria-label="Filter people on this record" placeholder="Name or role on this record" value="'+E(st.nameFilter||'')+'">':'')+
      '<div class="da-people" role="group" aria-label="People with other tracks in the archive"></div>':
      '<p>No other tracks with a matching credit yet. '+X.link('links',seed,'Follow your playlists and other connections ↗')+'</p>')+
      listing();
    if(pivots.length)namesList();
    const field=q('.da-match');
    if(field)field.oninput=()=>{st.nameFilter=field.value;namesList();};
    const credits=q('.da-listing');
    if(credits)credits.ontoggle=()=>{st.credits=credits.open;};
  }
  const filters={
    'All':()=>true,'Writing':roles=>/writ|compos|lyrics|music by/i.test(roles),
    'Production':roles=>/produc|arrang|remix|dj edit/i.test(roles),
    'Artist':(_,e)=>artist(e),'Track credits':(_,e)=>song(e),
    'Sleeve only':(_,e)=>!song(e)&&!artist(e)
  };
  function draw(){
    if(!st.via)return;
    const via=here.get(st.via), list=ranked(st.via);
    const kinds=Object.entries(filters).map(([kind,fn])=>[kind,list.filter(e=>fn(e.parts.flatMap(p=>p.roles).join(' '),e))])
      .filter(([kind,items])=>kind==='All'||items.length && items.length<list.length);
    const matches=(kinds.find(([k])=>k===st.kind)||kinds[0])[1];
    // Lead with different artists, then show the remaining records and versions.
    const used=new Set([norm(primary(t))]), first=[], rest=[];
    matches.forEach(e=>{
      const artistKey=norm(primary(DATA[e.i]));
      (used.has(artistKey)?rest:first).push(e);used.add(artistKey);
    });
    const shown=first.concat(rest).slice(0,st.limit);
    selection=[seed,...shown.slice(0,6).map(e=>e.i)];
    const playable=selection.filter(i=>isSp(DATA[i]));
    const next=shown[0], nextTrack=DATA[next.i];
    const creditRoute=e=>' data-route-kind="Credit" data-route-why="'+E(via.name)+'" data-route-detail="'+E(partLabel(via)+' → '+partLabel(e))+'"';
    q('.da-results').innerHTML='<div class="da-lead"><div><h3>'+(artistIndex()[via.key]||NOTES?.people[via.key]?X.jump('person',via.name,via.name):E(via.name))+'</h3>'+
      '<div class="da-proof"><span>On this record</span>'+proof(via)+'</div></div><div class="da-actions">'+
      wikiToWeb(seed,st.via,'Map connections →')+'</div></div>'+
      '<button type="button" class="da-next"'+creditRoute(next)+' data-da-record="'+next.i+'">'+art(next.i,60)+
        '<span><small>Follow '+E(via.name)+' to</small><b>'+E(nextTrack.t)+' · '+E(primary(nextTrack))+'</b><span>'+E(partLabel(next))+'</span></span>'+
        '<span aria-hidden="true">→</span></button>'+
      '<div class="da-panel da-count"><h3 role="status">'+fmt(matches.length)+' other '+(matches.length===1?'track':'tracks')+'</h3>'+
      (pivots.length>1?'<button class="da-text" data-da-change>Change person ↑</button>':'')+'</div>'+
      (kinds.length>1?'<div class="da-filters">'+kinds.map(([kind,items])=>'<button type="button" data-da-kind="'+kind+
      '" aria-pressed="'+(kind===st.kind)+'">'+kind+' '+items.length+'</button>').join('')+'</div>':'')+
      '<div class="da-actions da-batch"><span>This record + '+Math.min(6,shown.length)+' below</span>'+
      (playable.length?'<button type="button" class="wk-button" data-da-play>Play '+playable.length+'</button>':'')+
      '<button type="button" class="wk-button" data-da-set="group">Open '+selection.length+' in Set studio</button></div>'+
      '<div class="da-grid">'+shown.map(e=>{
        const i=e.i, also=shared(e).slice(0,2);
        return '<article'+creditRoute(e)+'><div class="da-line"><button class="da-cover" data-da-record="'+i+'" aria-label="Dig into '+E(DATA[i].t)+'">'+
          art(i,76)+'</button><div><div class="wk-kicker">'+E(details(i))+'</div>'+title(i)+'<div>'+X.artist(i)+'</div></div></div>'+
          '<div class="da-proof"><strong>'+E(via.name)+'</strong>'+proof(e)+'</div>'+
          (also.length?'<div class="da-shared">Also on both · '+also.map(p=>'<button data-da-via="'+E(p.key)+'">'+E(p.name)+'</button>').join(' · ')+'</div>':'')+
          '<footer>'+actions(i)+'<button data-da-record="'+i+'">Follow this record →</button></footer></article>';
      }).join('')+'</div>'+
      (shown.length<matches.length?'<button class="wk-button da-more" data-da-more>Show '+Math.min(matches.length-shown.length,12)+' more</button>':'')+
      '<div class="da-panel da-end"><button class="da-text" data-da-change>↑ Back to credits</button>'+
      X.jump('dig','all','Browse another record →')+'</div>';
    markPlaying();
  }
  branch();draw();
  function click(ev){
    const el=ev.target.closest('button');
    if(!el)return;
    const d=el.dataset;
    if(d.daStory!=null)return X.open('dig',+d.daStory);
    if(d.daRecord!=null)return X.open('dig',+d.daRecord,{via:st.via,trail:route});
    if(d.daPlay!=null)return playQueue(selection.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid),0);
    if(d.daSet)return X.open('studio',-1,{source:'route',route:(d.daSet==='trail'?route.map(e=>e.i):selection).map(wikiStudioKey)});
    if(d.daExpand!=null){
      st.expanded=!st.expanded;st.nameFilter='';branch();
      (q('.da-match')||q('[data-da-expand]')).focus({preventScroll:true});return;
    }
    if(d.daChange!=null){
      const active=q('.da-people [aria-pressed=true]')||q('.da-match');
      active?.focus({preventScroll:true});
      q('.da-branch').scrollIntoView({block:'start'});return;
    }
    if(d.daVia){
      st.via=d.daVia;st.kind='All';st.limit=6;
      st.expanded=false;st.credits=false;st.nameFilter='';
      branch();draw();
      q('.da-next').focus({preventScroll:true});
      q('.da-lead').scrollIntoView({block:'start'});
    }
    if(d.daKind){st.kind=d.daKind;st.limit=6;draw();q('.da-filters [aria-pressed=true]')?.focus({preventScroll:true});}
    if(d.daMore!=null){
      const pos=st.limit;
      st.limit+=12;draw();
      $$('.da-grid .da-name',host)[pos]?.focus({preventScroll:true});
    }
  }
  host.addEventListener('click',click);
  return ()=>{host.removeEventListener('click',click);closeScan();lookup();};
};
