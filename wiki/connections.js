/* Connections. A record belongs to several named groups. Visit each group once
   in cost order, rather than building a quadratic list of pairs per playlist. */
labViews.links = function(host, seed, s, X) {
  function buildIndex() {
    const byTrack = [], records = new Map(), groups = new Map(), pressings = new Map();
    const raw = NOTES && NOTES.raw, dig=wikiDigIndex();
    function member(rec, kind, key, name, proof) {
      if (!key) return;
      const id = kind + ':' + key;
      let g = groups.get(id);
      if (!g) { g = {id,kind,name,entries:new Map()}; groups.set(id,g); }
      const old = g.entries.get(rec);
      if (!old) rec.groups.push(g);
      if (!old || old.rank > proof.rank) g.entries.set(rec,proof);
    }
    function person(rec, who, role, i, cue, original, source) {
      let key = norm(who);
      const identity=dig.extra.identities.get(i)?.get(key);
      if(identity){who=identity.name;key=norm(who);}
      if (!key || /^(various( artists)?|unknown( artist)?|anonymous|untitled|va|traditional|uncredited)$/.test(key)) return;
      const alias = CREDIT_ALIAS[key];
      if (alias && NOTES.people[alias]) { key = alias; who = NOTES.people[alias].name; }
      // A credit made up of a surname or initials cannot identify a player.
      if (role !== 'Artist' && (!nameTokens(who.toLowerCase()) || /^[a-z] /.test(key))) return;
      const rank = role === 'Artist' ? 30 : (cue?0:12) + crOrd(role);
      member(rec,'music',key,who,{i,role,rank,cue,original,source});
    }
    DATA.forEach((t,i)=>{
      const noteKey = !dig.excluded.has(i) && NOTES && NOTES.byTrack[i], note = noteKey && raw && raw.notes[noteKey];
      const album = normTitle(t.al) || norm(t.al) || ('track:'+(t.sid || i));
      const key = (noteKey ? 'release:'+noteKey : 'artist:'+norm(primary(t))+'|'+yr(t))+'|'+album;
      let rec = records.get(key);
      if (!rec) {
        rec = {key,noteKey,note,items:[],groups:[],best:i};
        records.set(key,rec);
        if (noteKey) {
          if (!pressings.has(noteKey)) pressings.set(noteKey,[]);
          pressings.get(noteKey).push(rec);
        }
      }
      rec.items.push(i); byTrack[i] = rec;
      const best = DATA[rec.best];
      if (isSp(t) && (!isSp(best) || (t.pc||0)>(best.pc||0))) rec.best=i;
      for(const e of dig.rows[i].values())if(e.parts.some(p=>p.scope==='Artist'))person(rec,e.name,'Artist',i,true,false);
      // Use the same song-specific sources as Record Archaeology. Never
      // give every mix a credit whose key dropped a version suffix.
      for(const e of dig.rows[i].values())for(const p of e.parts){
        if(/sleeve/i.test(p.scope)&&p.source?.url){
          for(const role of p.roles)if(rolePriority(role)<=5)person(rec,e.name,role,i,false,false,p.source);
        }
        if(!/track/i.test(p.scope))continue;
        for(const role of p.roles)if(rolePriority(role)<=5 || /^remix/i.test(role))
          person(rec,e.name,role,i,true,p.scope==='Original track',p.source);
      }
      for(const label of dig.extra.imprints.get(i)||[]){
        if(label.k.length>=3)member(rec,'label',label.k,label.name,{i,cat:label.cat,rank:2,source:{url:label.url,label:label.type}});
      }
      plOf(t).forEach(([name,date])=>member(rec,'playlist',name,name,{i,date,rank:0}));
    });
    // Some bought compilations reuse tracks whose archive album is different.
    // A release-wide credit or label must not be attributed to those albums.
    pressings.forEach((recs,key)=>{
      const rec = recs[0], n = rec.note;
      if (recs.length !== 1 || !n) return;
      rec.release = n;
      (NOTES.labelOf[key] || []).forEach(l=>{
        if (/\b(mastering|pressing|distribution|studios?|publishing|rights|manufacturing|licensing|pressings|records inc|limited|labs|productions)\b/i.test(l.name) || !/^[^0-9]/.test(l.name)) return;
        member(rec,'label',norm(l.name),l.name,{i:rec.best,cat:cleanCat(l.cat),rank:0});
      });
      function add(rows,i,cue,original) {
        (rows || []).forEach(([role,who])=>{
          if (rolePriority(role)>5 || /master|technical|pressing|compil|reissue|executive|recorded|engineer|design|coordinat|supervis|production|manager|mix|lacquer|photogr|cover|sleeve|artwork|liner|technician|consultant|assistant/i.test(role)) return;
          creditNames(who).forEach(name=>person(rec,name,role,i,cue,original));
        });
      }
      add(n.cr,rec.best,false,false); add(n.ocr,rec.best,false,true);

    });
    // A place link describes two separate sources. A country or broad
    // region alone does not establish a shared city.
    const regions = new Set(['Texas','New Jersey','Long Island','Upstate New York','Oxfordshire','Isle of Wight']);
    wikiPlaces().forEach(place=>{
      if (norm(place.name)===norm(place.country) || regions.has(place.name)) return;
      place.groups.forEach(item=>{
        if(item.broad)return;
        if (!/^https:\/\//i.test(item.url)) return;
        item.ids.forEach(i=>{
          if (byTrack[i]) member(byTrack[i],'place',place.key,place.name,{
            i,place:place.key,item,rank:item.scope==='track'?0:item.kind==='artist'?1:2
          });
        });
      });
    });
    // Two specific saved tracks, connected by a source. Keep the exact
    // endpoints even when the surrounding path is displayed at album level.
    dig.extra.series.forEach((edge,n)=>{
      const a=byTrack[edge.i],b=byTrack[edge.j];
      if(a===b||!a||!b)return;
      for(const i of [edge.i,edge.j])member(byTrack[i],'song',String(n),edge.kind,{i,rank:-1,edge,cue:true});
    });
    // An alias, member or group can bridge the two records without
    // claiming that every band member performed on both songs.
    const acts=new Set();
    for(const list of dig.extra.acts.values())for(const edge of list)acts.add(edge);
    let seq=0;
    for(const edge of acts){
      const id=String(++seq);
      for(const [side,act,cuts] of [[0,edge.a,edge.l],[1,edge.b,edge.r]]){
        for(const i of cuts){
          const e=dig.rows[i].get(norm(act));
          if(!e||!byTrack[i])continue;
          const part=e.parts.find(p=>p.scope==='Artist')||e.parts.find(p=>/track/i.test(p.scope));
          if(!part)continue;
          member(byTrack[i],'act',id,edge.a+' / '+edge.b,{
            i,edge,side,act,role:part.roles[0],rank:part.scope==='Artist'?4:5
          });
        }
      }
    }
    records.forEach(rec=>{
      rec.groups = rec.groups.filter(g=>g.entries.size>1);
      // Break equal-distance ties in favour of the record's own artist.
      const own='music:'+norm(primary(DATA[rec.best]));
      rec.groups.sort((a,b)=>Number(b.id===own)-Number(a.id===own) ||
        a.entries.get(rec).rank-b.entries.get(rec).rank || a.entries.size-b.entries.size);
    });
    return {byTrack,notes:NOTES,ledger:LEDGER};
  }
  let index = labViews.links.cache;
  if (!index || index.notes!==NOTES || index.ledger!==LEDGER || index.rawNetwork!==wikiExtra) index = labViews.links.cache = Object.assign(buildIndex(),{rawNetwork:wikiExtra});
  const byTrack = index.byTrack;
  const examples = [
    ['0sCeNwt8xRCMR4NhKpMyBe','65a0UfvZLC3awOCB9ZlmbV'],
    ['0sCeNwt8xRCMR4NhKpMyBe','3s8Anp8dKObIw8Zy8uGgYC'],
    ['1vq6x0VSLtVUHMbNKHh9sF','3s8Anp8dKObIw8Zy8uGgYC']
  ].map(pair=>pair.map(id=>DATA.findIndex(t=>t.sid===id))).filter(pair=>pair.every(i=>i>=0));
  const start = byTrack[seed];
  if (!start) {host.textContent='Choose a record from the archive to begin.';return;}
  const demo = examples.find(pair=>byTrack[pair[0]]===start);
  const requested = s.o && s.o.to!=null ? +s.o.to : -1;
  const target = byTrack[requested] ? requested : demo ? demo[1] : examples.length && byTrack[examples[0][0]]!==start ? examples[0][0] : seed;
  const finish = byTrack[target];
  // The room controller retains the entry object for Back, Forward and Reopen.
  // Keep visit-only choices out of serialised navigation, storage and URLs.
  const visits=labViews.links.visits||(labViews.links.visits=new WeakMap());
  const pending=labViews.links.next;
  labViews.links.next=null;
  const prior=visits.get(s), carry=prior||(pending?.from===seed && pending.to===target?pending:null);
  let mine=carry?.mine??!!s.o?.showMine, ear=!!carry?.ear, mode=carry?.mode||'music';
  let skipped=new Set(carry?.skipped), preferred=carry?.preferred??(s.o?.credit?'music:'+s.o.credit:'');
  let chosenMode=!!carry?.chosenMode, expanded=prior?.expanded??-1;
  if(!carry&&s.o?.songPair){
    const cut=start.groups.find(g=>g.kind==='song'&&g.entries.get(start)?.i===seed&&g.entries.get(finish)?.i===target);
    if(cut)preferred=cut.id;
  }
  const opened=new Set(prior?.opened);
  s.routeTitle=[seed,target].map(i=>DATA[i].t||DATA[i].al).join(' ↔ ').slice(0,135);
  const extraGroups = new Map(), samples = [];
  // Personal notes are never cached in the public index, links or history.
  function extraLinks() {
    extraGroups.clear(); samples.length=0;
    const seen = new Set();
    function add(i,kind,items) {
      for (const note of items||[]) {
        const j=+note.to, rec=byTrack[i], other=byTrack[j];
        const id=kind+':'+Math.min(i,j)+'-'+Math.max(i,j);
        if (!other || seen.has(id) || i===j) continue;
        if (rec===other) {
          if ((seed===i && target===j) || (seed===j && target===i))
            samples.push({i,j,g:{kind,name:kind==='mine'?'My link':'By ear',note:note.note,entries:new Map([[rec,{i}]])}});
          continue;
        }
        seen.add(id);
        const g={id,kind,name:kind==='mine'?'My link':'By ear',note:note.note,entries:new Map([[rec,{i}],[other,{i:j}]])};
        for (const node of [rec,other]) {
          if (!extraGroups.has(node)) extraGroups.set(node,[]);
          extraGroups.get(node).push(g);
        }
        samples.push({i,j,g});
      }
    }
    if (mine || ear) byTrack.forEach((r,i)=>{
      if (mine) add(i,'mine',X.notes(i));
      if (ear && X.ear) add(i,'ear',X.ear(i));
    });
  }
  function groupsOf(rec) {return (extraGroups.get(rec)||[]).concat(rec.groups);}
  const costs = {act:3,song:2,mine:1,ear:2,music:2,label:7,place:9,playlist:13};
  const modes = {music:'Artists & credits',label:'Include labels',playlist:'Include playlists',place:'Include places'};
  // Geography is opt-in. Playlist searches never broaden to city links.
  const eligible=(g,limit)=>(g.kind!=='place'||limit==='place') && (g.kind==='act'||costs[g.kind]<=costs[limit]);
  const across=(g,a,b)=>g.kind!=='act'||g.entries.get(a).side!==g.entries.get(b).side;
  function route(limit) {
    // Follow the reason shown on the chosen card, even if a cheaper route
    // exists. If a personal link was removed, fall back to the live evidence.
    if(preferred && start!==finish && !skipped.has(preferred)){
      const direct=groupsOf(start).find(g=>g.id===preferred&&eligible(g,limit)&&g.entries.has(finish)&&across(g,start,finish));
      if(direct)return {stops:[start,finish],hops:[direct]};
    }
    // When places are explicitly selected, show a shared place on the
    // requested records before detouring via a third record.
    if(limit==='place'&&start!==finish){
      const direct=groupsOf(start).find(g=>g.kind==='place'&&g.entries.has(finish)&&!skipped.has(g.id));
      if(direct)return {stops:[start,finish],hops:[direct]};
    }
    // Prefer the pair the listener chose over another equally short
    // album-level route. Skipping that step still finds alternatives.
    if(start!==finish&&limit==='music'&&!mine){
      const direct=start.groups.find(g=>!skipped.has(g.id)&&g.entries.has(finish)&&(
        (s.o?.credit&&g.kind==='music'&&g.id==='music:'+s.o.credit)||
        (!s.o?.credit&&g.kind==='song'&&g.entries.get(start).i===seed&&g.entries.get(finish).i===target)));
      if(direct)return {stops:[start,finish],hops:[direct]};
    }
    const queues=[[start]], distance=new Map([[start,0]]), via=new Map(), used=new Set();
    for (let d=0;d<queues.length;d++) for (const rec of queues[d]||[]) {
      if (distance.get(rec)!==d) continue;
      if (rec===finish) {
        const stops=[rec], hops=[];
        while (via.has(stops[0])) {
          const {prev,g}=via.get(stops[0]);
          stops.unshift(prev); hops.unshift(g);
        }
        return {stops,hops};
      }
      for (const g of groupsOf(rec)) {
        const edgeKey=g.kind==='act'?g.id+'/'+g.entries.get(rec).side:g;
        if (used.has(edgeKey) || skipped.has(g.id) || !eligible(g,limit)) continue;
        used.add(edgeKey);
        const nd=d+costs[g.kind];
        for (const next of g.entries.keys()) {
          if (!across(g,rec,next))continue;
          if (distance.has(next) && distance.get(next)<=nd) continue;
          distance.set(next,nd); via.set(next,{prev:rec,g});
          (queues[nd]||(queues[nd]=[])).push(next);
        }
      }
    }
    return null;
  }
  if(mine||ear)extraLinks();
  let path=null;
  if(carry?.mode)path=route(mode);
  else for(const key of ['music','label','playlist']){
    mode=key;
    if((path=route(key)))break;
  }
  const nameOf = i=>primary(DATA[i]) || DATA[i].a;
  const titleOf = i=>DATA[i].al || DATA[i].t;
  const button = (action,content,cls='',extra='')=>'<button type="button" class="cx-'+action+' '+cls+'" data-cx="'+action+'" '+extra+'>'+content+'</button>';
  const art = (i,n)=>'<span class="cx-art" aria-hidden="true">'+X.cover(i,n)+'</span>';
  const goTo = (a,b,edge='',swap=false)=>{
    if(a===seed && b===target)return;
    labViews.links.next={from:a,to:b,mine,ear,chosenMode,
      mode:chosenMode||edge||swap?mode:null,preferred:edge,skipped:swap?[...skipped]:[]};
    X.open('links',a,swap?{to:b,fromList:s.o?.toList,toList:s.o?.fromList,credit:s.o?.credit,songPair:s.o?.songPair}:{to:b});
  };
  const tracks = ()=>path ? path.stops.map((r,j)=>{
    if (!j) return seed;
    if (j===path.stops.length-1) return target;
    const cue=[path.hops[j-1],path.hops[j]].map(g=>g.entries.get(r))
      .find(p=>(p.cue || !p.role) && isSp(DATA[p.i]));
    return cue ? cue.i : r.best;
  }) : [];
  function endpoint(side,i) {
    const list=side==='From'?s.o?.fromList:s.o?.toList;
    const label=side+(list?' · '+list:'');
    const byline=nameOf(i)+(DATA[i].t&&DATA[i].t!==titleOf(i)?' · '+DATA[i].t:'');
    return button('edit',art(i,48)+'<span><small'+(list?' class="cx-list-name"':'')+'>'+E(label)+'</small><b>'+E(titleOf(i))+'</b><em>'+E(byline)+'</em></span><span class="cx-change">Change</span>',
      '', 'data-side="'+side+'" aria-expanded="false" aria-label="Change '+side.toLowerCase()+' record, '+E(titleOf(i)+' · '+byline+(list?' · '+list:''))+'"');
  }
  function evidence(g,rec) {
    const p=g.entries.get(rec);
    if (g.kind==='mine'||g.kind==='ear') return X.track(p.i);
    if (g.kind==='playlist') return X.track(p.i)+(p.date?' · '+E(ymS(p.date)):'');
    if (g.kind==='place') {
      const item=p.item;
      return (item.kind==='session'?'Recording session':'Artist origin')+' · '+E(item.name)+' · '+
        '<a class="cx-evidence" target="_blank" rel="noopener noreferrer" href="'+E(item.url)+'">'+E(item.label)+' ↗</a>';
    }
    if (g.kind==='label') return E(p.cat||'Label credit')+(p.source?' · '+crossSource(p.source.url,p.source.label):'');
    let role = p.role==='Artist'?'Artist':p.role.replace(/^Written[- ]By$/i,'Writer').replace(/ By$/,'');
    const on = p.cue && (p.role!=='Artist' || norm(nameOf(rec.best))!==norm(g.name));
    const citation=p.source?.url?' · '+crossSource(p.source.url,p.source.label):Array.isArray(p.source)?' · <a class="cx-evidence" target="_blank" rel="noopener noreferrer" href="'+E(p.source[3])+'">'+E(p.source[4])+' ↗</a>':'';
    return E(role)+(on?' on '+X.track(p.i):!p.cue?' · sleeve':'')+(p.original?' · original release':'')+citation;
  }
  function groupName(g,rec) {
    if (g.kind==='place') {
      const p=g.entries.get(rec);
      return button('globe',E(g.name),'','data-i="'+p.i+'" data-place="'+E(p.place)+'"');
    }
    if (g.kind==='mine'||g.kind==='ear') return g.name;
    const kind=g.kind==='music'?(artistIndex()[norm(g.name)]?'artist':'person'):g.kind;
    if(kind==='label' && !NOTES?.labels[norm(g.name)]){
      const label=g.id.slice(6);
      return wikiDigIndex().extra.labels.has(label)?
        button('label',E(g.name),'','data-i="'+g.entries.get(rec).i+'" data-label="'+E(label)+'"'):E(g.name);
    }
    if (kind==='person' && !NOTES?.people[norm(g.name)]) {
      const i=g.entries.get(rec).i;
      return wikiDigIndex().rows[i].has(norm(g.name))?wikiToWeb(i,norm(g.name),g.name):E(g.name);
    }
    return X.jump(kind,g.name,g.name);
  }
  function reason(g,a,b){
    if(!g)return '';
    const x=g.entries.get(a),y=g.entries.get(b);
    if(g.kind==='act')return x.edge.a+' · '+x.edge.kind.toLowerCase()+' · '+x.edge.b;
    if(g.kind==='song')return DATA[x.i].t+' · '+(x.i===x.edge.i?x.edge.kind:x.edge.inverse)+' · '+DATA[y.i].t;
    if(g.kind==='music')return g.name+' · '+[x,y].map(p=>p.role+(p.cue?'':' (sleeve)')).join(' / ');
    return ({playlist:'Playlist · ',label:'Label · ',place:'Shared place · '}[g.kind]||'')+g.name;
  }
  function proof(g,a,b) {
    const attr=' data-route-why="'+E(reason(g,a,b))+'"';
    if(g.kind==='act'){
      const from=g.entries.get(a),to=g.entries.get(b),e=from.edge;
      const cut=x=>wikiToWeb(x.i,norm(x.act),x.act)+' · '+E(x.role)+' on '+X.track(x.i);
      return '<div class="cx-proof"'+attr+'><span class="cx-type">Artist link</span>'+
        '<span class="cx-proof-name">'+E(from.act+' → '+to.act)+'</span>'+
        '<span class="cx-credit">'+cut(from)+' → '+cut(to)+'<span class="cx-note">'+
        E(from.act+' · '+(from.side?e.inverse:e.kind)+' · '+to.act)+' · '+crossSource(e.url,e.source)+'</span></span></div>';
    }
    if(g.kind==='song'){
      const x=g.entries.get(a), y=g.entries.get(b), e=x.edge;
      return '<div class="cx-proof"'+attr+'><span class="cx-type">Song</span><span class="cx-proof-name">'+
        E(x.i===e.i?e.kind:e.inverse)+'</span><span class="cx-credit">'+X.track(x.i)+' → '+X.track(y.i)+
        ' · '+crossSource(e.url,e.label)+(e.detail?'<span class="cx-note">'+E(e.detail)+'</span>':'')+'</span></div>';
    }
    const p=evidence(g,a), q=evidence(g,b);
    const type={music:'Credit',label:'Label',playlist:'Playlist',place:'Place',mine:'Private',ear:'Listening note'}[g.kind];
    const follow=g.kind==='music' && index.byTrack[g.entries.get(a).i] && wikiDigIndex().rows[g.entries.get(a).i].has(norm(g.name)) ?
      ' · '+wikiToWeb(g.entries.get(a).i,norm(g.name),'Map')+' · <button class="cx-evidence" type="button" data-wk-open="dig" data-idx="'+g.entries.get(a).i+'" data-via="'+E(norm(g.name))+'">Follow this credit →</button>':'';
    return '<div class="cx-proof"'+attr+'><span class="cx-type">'+type+'</span><span class="cx-proof-name">'+groupName(g,a)+'</span><span class="cx-credit">'+
      (p===q && g.kind==='music'?p+' on both':p+' <span aria-label="then">→</span> '+q)+
      ((g.kind==='mine'||g.kind==='ear')&&g.note?'<span class="cx-note">'+E(g.note)+'</span>':'')+follow+'</span></div>';
  }
  function bridge(g,a,b,n) {
    const others=groupsOf(a).filter(h=>h!==g && h.entries.has(b) && across(h,a,b) && eligible(h,mode) && !skipped.has(h.id));
    return '<li class="cx-bridge" data-kind="'+g.kind+'" data-route-why="'+E(reason(g,a,b))+'"><div>'+proof(g,a,b)+
      (path.hops.length>1?button('segment','See this pair →','','data-n="'+n+'"'):'')+
      (others.length?'<details data-bridge="'+n+'"'+(opened.has(n)?' open':'')+'><summary>'+others.length+' more '+(others.length===1?'link':'links')+'</summary>'+others.map(h=>proof(h,a,b)).join('')+'</details>':'')+
      '</div>'+button('avoid','Try another','', 'data-n="'+n+'" aria-label="Find a route without '+E(g.name)+'"')+'</li>';
  }
  function stop(i,n) {
    const t=DATA[i], rec=byTrack[i], press=rec.release;
    const y=(press && press.o && press.o.y) || yr(t);
    const source = press && /^\d+$/.test(String(press.u)) ?
      '<a class="cx-source" target="_blank" rel="noopener" href="https://www.discogs.com/release/'+press.u+'">'+(press.k==='owned'?'Pressing':'Matched release')+' ↗</a>' : '';
    const h=Math.max(0,n-1);
    const via=path?.hops[h]?reason(path.hops[h],path.stops[h],path.stops[h+1]):'';
    return '<li class="cx-stop" data-index="'+i+'"'+(via?' data-route-why="'+E(via)+'"':'')+'><span class="cx-no">'+String(n+1).padStart(2,'0')+'</span>'+
      button('wiki',art(i,78),'','data-i="'+i+'" aria-label="Explore '+E(t.t)+'"')+
      '<div class="cx-record"><div class="cx-meta">'+X.artist(i)+(y?' · '+X.jump('year',String(y),String(y)):'')+'</div>'+
      '<div class="cx-album">'+(t.al?X.record(i):X.track(i))+'</div><div class="cx-tune">'+X.link('wiki',i,t.t)+' '+source+'</div></div>'+
      '<div class="cx-listen">'+X.play(i)+X.pick(i)+button('onward','Continue <span aria-hidden="true">⌄</span>','',
      'data-i="'+i+'" aria-label="Continue from '+E(t.t||t.al)+'" aria-expanded="false" aria-controls="cx-stop-'+i+'"')+'</div>'+
      '<section class="cx-steps" id="cx-stop-'+i+'" hidden></section></li>';
  }
  function suggestions(from,limit) {
    const rec=byTrack[from], seen=new Set([start,finish,...(path?.stops||[])]), choices=[];
    // Prefer a different artist. Use the exact credited cut, rather than
    // substituting another track from the same album for the destination.
    const gs=groupsOf(rec).filter(g=>eligible(g,mode)&&!skipped.has(g.id)&&
      (!['ear','mine'].includes(g.kind)||g.entries.get(rec).i===from));
    const order=g=>costs[g.kind]+(g.entries.get(rec).i!==from?4:0);
    gs.sort((a,b)=>order(a)-order(b));
    for (const g of gs) {
      let match,score=-1;
      for (const [other,entry] of g.entries) {
        if (seen.has(other)||!across(g,rec,other))continue;
        const i=entry.i;
        if(!DATA[i].t&&!DATA[i].al)continue;
        const weight=(norm(nameOf(i))!==norm(nameOf(from))?100:0)+(entry.cue?15:0)+Math.log2(1+(DATA[i].pc||0));
        if(weight>score){score=weight;match=other;}
      }
      if(!match)continue;
      seen.add(match);
      const p=g.entries.get(rec), q=g.entries.get(match), i=q.i;
      const hint={act:'Artist link · ',song:'',music:'Via ',label:'Label · ',playlist:'Playlist · ',place:'Place · ',mine:'',ear:''}[g.kind];
      const what=g.kind==='song'&&p.i!==p.edge.i?p.edge.inverse:g.name;
      const cue=p.i!==from&&p.cue?' · from '+DATA[p.i].t:'';
      const why=hint+what+(g.kind==='music'&&!q.cue?' · sleeve':'')+cue;
      choices.push(button('destination',art(i,46)+'<span><b>'+E(DATA[i].t||titleOf(i))+'</b><em>'+E(nameOf(i))+'</em><small>'+E(why)+'</small></span><span aria-hidden="true">→</span>','',
        'data-route-why="'+E(why)+'" data-from="'+from+'" data-i="'+i+'" data-edge="'+E(g.id)+'"'));
      if(choices.length===limit)break;
    }
    return choices.join('');
  }
  function onward(i,focus=false){
    expanded=i;
    for(const b of $$('.cx-onward',host)){
      const on=+b.dataset.i===i, box=$('#'+b.getAttribute('aria-controls'),host);
      b.setAttribute('aria-expanded',String(on));box.hidden=!on;
      box.closest('.cx-stop').classList.toggle('cx-current',on);
      if(!on){box.innerHTML='';continue;}
      const options=suggestions(i,3);
      box.innerHTML='<h3>Continue from '+E(DATA[i].t||titleOf(i))+'</h3>'+
        (options?'<div class="cx-choices">'+options+'</div>':'')+
        '<nav aria-label="Explore this stop">'+X.link('dig',i,'Credits')+X.link('surf',i,'Follow the music ↗')+
        (i!==seed&&i!==target?button('start','Make start','','data-i="'+i+'"')+button('end','Make end','','data-i="'+i+'"'):'')+
        button('choose','Choose where next…','','data-i="'+i+'"')+'</nav>';
      if(focus){
        const first=$('button,a',box);
        first.focus({preventScroll:true});
        box.scrollIntoView({block:'nearest'});
      }
    }
    const last=$('.cx-side .cx-branch',host);
    if(last)last.hidden=i===target;
  }
  function sidePanel() {
    const audition=examples.filter(([a,b])=>byTrack[a]!==start||byTrack[b]!==finish);
    const extras=samples.filter(x=>start!==finish ? !x.g.entries.has(start)||!x.g.entries.has(finish) : byTrack[x.i]!==start||byTrack[x.j]!==finish)
      .sort((a,b)=>Number(b.g.entries.has(start))-Number(a.g.entries.has(start))).slice(0,3);
    const heard=extras.length?'<section class="cx-examples"><h3>Listening notes</h3>'+extras.map(({i,j,g})=>
      button('demo','<small>'+g.name+'</small><br>'+E(DATA[i].t)+' → '+E(DATA[j].t)+'<em>'+E(g.note||'')+'</em>','','data-from="'+i+'" data-to="'+j+'" data-extra="'+g.kind+'"')).join('')+'</section>':'';
    const onward=suggestions(target,4);
    return '<aside class="cx-side">'+heard+
      (onward?'<section class="cx-branch"><h3>Continue from '+E(DATA[target].t||titleOf(target))+'</h3>'+onward+'</section>':'')+
      (audition.length?'<section><h3>Try these routes</h3>'+audition.map(([a,b])=>
        button('demo',E(DATA[a].t)+' <span aria-hidden="true">→</span> '+E(DATA[b].t),'','data-from="'+a+'" data-to="'+b+'"')).join('')+'</section>':'')+
      '<details class="cx-method"><summary>How the links work</summary><p>Each step joins two records through a named artist or musical credit. Artist links trace an alias, group or band member. Each record keeps its own line-up. Labels, playlists and places can bridge gaps when you include them. The route favours musicians over shorter links through a label or playlist. By ear adds listening notes as a separate kind of link.</p>'+
      '<p>Credits come from the release matched in the archive. Where several albums share one pressing, only the track artists and playlists are used. A playlist link means the two tracks appear on that list.</p>'+
      '<p>Include places adds artist origins and recording sessions to artists, credits and labels. A shared city does not establish a collaboration or a shared label. Select the city to explore the globe.</p>'+
      '<p>Each play button starts the track named under its record. My links stay on this device.</p></details></aside>';
  }
  let editing = '', anchor=null;
  function search(q) {
    const ids=q.trim()?X.find(q.trim(),40):X.picks().concat(examples.flat());
    const options=[], seen=new Set();
    for (const i of ids) {
      const fixed=anchor??(editing==='From'?target:seed);
      if (!byTrack[i] || seen.has(i) || i===fixed || (anchor==null&&i===(editing==='From'?seed:target)))continue;
      seen.add(i);
      options.push(button('result',art(i,42)+'<span><b>'+E(titleOf(i))+'</b><em>'+E(nameOf(i))+' · '+E(DATA[i].t)+'</em></span>','','data-i="'+i+'"'));
      if (options.length===8) break;
    }
    $('.cx-options',host).innerHTML=options.join('')||'<p>No records found. Try an artist or a song title.</p>';
  }
  function editor(side,from=null) {
    const box=$('.cx-editor',host);
    editing=editing===side&&anchor===from?'':side;
    anchor=editing?from:null;
    $$('[data-side]',host).forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.side===editing)));
    box.hidden=!editing;
    if (!editing) {box.innerHTML='';return;}
    const fixed=anchor??(editing==='From'?target:seed);
    box.innerHTML='<h3>'+(editing==='From'?'Find a starting point for ':'Choose where to go from ')+E(DATA[fixed].t||titleOf(fixed))+'</h3><div class="cx-input"><input type="search" aria-label="Search '+editing.toLowerCase()+' records" placeholder="Artist, record or song" autocomplete="off">'+button('close','Cancel')+'</div><div class="cx-options"></div>';
    search(''); $('input',box).focus({preventScroll:true});
    box.scrollIntoView({block:'nearest'});
  }
  function draw() {
    editing='';anchor=null;
    const ids=tracks(), playable=ids.filter(i=>isSp(DATA[i]));
    const reset=skipped.size?button('reset','Restore links','wk-button'):'';
    let bodyHtml='';
    if (path && path.hops.length) {
      bodyHtml='<div class="cx-summary"><h3>'+ids.length+' records <span>·</span> '+plural(path.hops.length,'link')+'</h3><div>'+
        (playable.length?button('play','▶ Play '+playable.length,'wk-button primary'):'')+
        button('collect','Pick all','wk-button')+'</div></div>'+
        '<ol class="cx-line">'+ids.map((i,j)=>(j?bridge(path.hops[j-1],path.stops[j-1],path.stops[j],j-1):'')+stop(i,j)).join('')+'</ol>';
    } else {
      const msg=start===finish?'These tracks are on the same record. Choose a different destination.':
        skipped.size?'No other route found. Restore the omitted links or choose another record.':
        mode==='music'?'No path through shared artists or musical credits. Try including labels, playlists or places.':
        mode==='label'?'No route through artists, credits or labels. Try including playlists or places.':
        'There is no recorded connection between these records in the archive. Choose another record or make a personal link.';
      const sameRecord=samples.filter(x=>byTrack[x.i]===start && byTrack[x.j]===start)
        .map(x=>'<p class="cx-note">'+x.g.name+' · '+E(x.g.note)+'</p>').join('');
      bodyHtml='<p class="cx-empty">'+msg+'</p>'+sameRecord+'<ol class="cx-line">'+stop(seed,0)+(seed!==target?stop(target,1):'')+'</ol>';
    }
    host.innerHTML='<div class="cx-shell"><div class="cx-pair">'+endpoint('From',seed)+
      button('swap','<span aria-hidden="true">⇄</span>','','aria-label="Swap records" title="Swap records"')+endpoint('To',target)+'</div>'+
      '<div class="cx-editor" hidden></div><div class="cx-bar"><div class="cx-modes" role="group" aria-label="Types of link">'+
      Object.keys(modes).map(k=>button('mode',modes[k],'','data-mode="'+k+'" aria-pressed="'+(k===mode)+'"')).join('')+
      (X.ear?button('ear','By ear','','aria-pressed="'+ear+'" title="Include listening notes"'):'')+
      button('private','My links','','aria-pressed="'+mine+'" title="Include my private links"')+'</div>'+reset+
      (seed!==target?button('connect','+ Make a link','wk-button'):'')+'</div>'+
      '<div class="cx-grid"><section class="cx-main">'+bodyHtml+'</section>'+sidePanel()+'</div></div>';
    if(expanded>=0)onward(expanded);
  }
  function refresh() {
    opened.clear();expanded=-1;
    path=route(mode);draw();
  }
  function closeEditor(){
    const control=anchor==null?$('[data-side="'+editing+'"]',host):$('.cx-choose[data-i="'+anchor+'"]',host);
    editor('');control?.focus();
  }
  function click(e) {
    const b=e.target.closest('[data-cx]'); if (!b || !host.contains(b)) return;
    const d=b.dataset,i=+d.i;
    switch (d.cx) {
      case 'edit': editor(d.side); break;
      case 'close':closeEditor();break;
      case 'swap':goTo(target,seed,preferred||(!skipped.size&&path?.hops.length===1?path.hops[0].id:''),true);break;
      case 'result':editing==='From'?goTo(i,target):goTo(anchor??seed,i);break;
      case 'onward':if(editing)editor('');onward(expanded===i?-1:i,true);break;
      case 'start':goTo(i,target);break;
      case 'end':goTo(seed,i);break;
      case 'choose':editor('To',i);break;
      case 'segment':{
        const ids=tracks(),j=+d.n;
        goTo(ids[j],ids[j+1],path.hops[j].id);break;
      }
      case 'destination':goTo(+d.from,i,d.edge);break;
      case 'label':X.open('web',i,{section:'family',label:d.label});break;
      case 'demo':goTo(+d.from,+d.to);break;
      case 'globe':X.open('globe',i,{key:d.place});break;
      case 'wiki':X.open('wiki',i);break;
      case 'collect':{
        const count=X.collect(tracks());
        toast(count?plural(count,'track')+' added to picks':'Already in picks');
        break;
      }
      case 'play':playQueue(tracks().filter(j=>isSp(DATA[j])).map(j=>DATA[j].sid),0);break;
      case 'connect':X.connect(seed,target);break;
      case 'mode': chosenMode=true;preferred='';mode=d.mode;skipped.clear();refresh();break;
      case 'ear':ear=!ear;extraLinks();skipped.clear();refresh();break;
      case 'private':mine=!mine;extraLinks();skipped.clear();refresh();break;
      case 'avoid':skipped.add(path.hops[+d.n].id);refresh();break;
      case 'reset':skipped.clear();refresh();break;
    }
  }
  function onInput(e) {if(e.target.matches('.cx-input input')) search(e.target.value);}
  function key(e) {
    if(!editing){
      if(e.key==='Escape'&&expanded>=0&&e.target.closest('.cx-current')){
        e.preventDefault();e.stopPropagation();
        const trigger=$('.cx-current .cx-onward',host);
        onward(-1);trigger.focus();
      }
      return;
    }
    const options=$$('.cx-result',host),n=options.indexOf(e.target);
    if (e.key==='Escape') {
      e.preventDefault();e.stopPropagation();
      closeEditor();
    } else if (e.key==='Enter' && n<0 && e.target.matches('input') && options.length) {
      e.preventDefault();options[0].click();
    } else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      const j=n+(e.key==='ArrowDown'?1:-1);
      (j<0||!options.length?$('.cx-input input',host):options[Math.min(j,options.length-1)]).focus();
    }
  }
  host.addEventListener('click',click);
  host.addEventListener('input',onInput);
  host.addEventListener('keydown',key);
  const unsubscribe=X.onLinks(()=>{if(mine){extraLinks();refresh();}});
  draw();
  return ()=>{
    const details=$$('details[data-bridge][open]',host).map(el=>+el.dataset.bridge);
    visits.set(s,{mine,ear,mode,chosenMode,preferred,skipped:[...skipped],expanded,opened:details});
    unsubscribe();host.removeEventListener('click',click);host.removeEventListener('input',onInput);host.removeEventListener('keydown',key);
  };
};

/* Keep a comparison in its browse entry. Suggestions remain an independent
   list, so filtering them or returning from a route won't discard the pair. */
function wikiCompareChooser(host,X,s,label){
  const old=$('.cq-chooser',host), mine=label==='My links';
  if(!mine&&label!=='Shared credits'){old?.remove();return;}
  const filters=$('.db-filters',host);
  if(!filters)return;
  if(!mine)$('input',filters).placeholder='Filter suggested pairs';
  if(old?.dataset.tab===label)return;
  old?.remove();
  const pair=s.comparePair||(s.comparePair=[-1,-1]);
  const box=doc.createElement('section');
  box.className='cq-chooser';
  box.dataset.tab=label;
  box.setAttribute('aria-label','Compare two records');
  filters.before(box);
  let side=-1;
  const line=i=>X.cover(i,40)+'<span><b>'+E(DATA[i].t)+'</b><small>'+
    E([primary(DATA[i]),DATA[i].al,yr(DATA[i])].filter(Boolean).join(' · '))+'</small></span>';
  function paint(){
    box.innerHTML='<div class="cq-grid">'+pair.map((i,j)=>{
      const name=j?'To':'From';
      return '<div><label for="cq-'+j+'">'+name+'</label>'+
        (DATA[i]?'<button type="button" class="cq-card" data-cq-edit="'+j+'" aria-label="Change '+name.toLowerCase()+' record, '+E(DATA[i].t)+'">'+line(i)+'<em>Change</em></button>':
        '<input id="cq-'+j+'" data-cq-input="'+j+'" type="search" autocomplete="off" placeholder="Artist, album or track" aria-controls="cq-results" aria-expanded="false">')+'</div>';
    }).join('')+'<button type="button" class="wk-button primary" data-cq-go'+(pair.every(i=>DATA[i])?'':' disabled')+'>Compare records →</button></div>'+
      '<div id="cq-results" hidden></div>';
  }
  const field=j=>$('[data-cq-input="'+j+'"]',box);
  function hide(){
    $('#cq-results',box).hidden=true;
    for(const f of $$('input',box))f.setAttribute('aria-expanded','false');
  }
  function search(input){
    side=+input.dataset.cqInput;
    hide();
    const term=input.value.trim(), ids=term?X.find(term,24):X.picks();
    if(!term&&!ids.length)return;
    const other=DATA[pair[1-side]], seen=new Set(other?[trackKey(other)]:[]);
    const candidates=ids.filter(i=>{
      if(!DATA[i]||seen.has(trackKey(DATA[i])))return false;
      seen.add(trackKey(DATA[i]));return true;
    }).slice(0,6);
    const list=$('#cq-results',box);
    list.innerHTML=(!term?'<small>From Picks</small>':'')+
      (candidates.map(i=>'<button type="button" class="cq-card" data-cq-result="'+i+'">'+line(i)+'</button>').join('')||
        '<span role="status">'+(ids.length?'Choose a different track.':'No matches. Try another title or artist.')+'</span>');
    list.hidden=false;
    input.setAttribute('aria-expanded','true');
  }
  box.oninput=e=>search(e.target);
  box.onfocusin=e=>{if(e.target.matches('input'))search(e.target);};
  box.onfocusout=()=>setTimeout(()=>{if(box.isConnected&&!box.contains(doc.activeElement))hide();},160);
  box.onkeydown=e=>{
    if(e.isComposing||$('#cq-results',box).hidden)return;
    const choices=$$('[data-cq-result]',box), k=choices.indexOf(e.target);
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();field(side)?.focus();hide();}
    else if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();choices[0]?.click();}
    else if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();e.stopPropagation();
      (choices[k+(e.key==='ArrowDown'?1:-1)]||field(side))?.focus();
    }
  };
  box.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.cqEdit!=null){const j=+d.cqEdit;pair[j]=-1;paint();field(j).focus();return;}
    if(d.cqResult!=null){
      pair[side]=+d.cqResult;paint();
      (field(1-side)||$('[data-cq-go]',box)).focus({preventScroll:true});
    }else if(d.cqGo!=null&&pair.every(i=>DATA[i])){
      go('links',pair.map(i=>trackRef(DATA[i],i)).join('~'),{showMine:mine});
    }
  };
  paint();
}
