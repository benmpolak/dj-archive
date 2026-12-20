/* A browsable front door to Record Archaeology. Only named, song-level
   roles are used to connect two different lead artists here. */
function wikiCreditShelf(index){
  if(index.shelf)return index.shelf;
  const people=new Map(),records=[];
  const tidy=r=>r.replace(/^written[- ]by$/i,'Writer').replace(/^composed by$/i,'Composer')
    .replace(/^arranged by$/i,'Arranger').replace(/^lyrics by$/i,'Lyrics');
  function family(role){
    if(/remix|re-?edit|rework|^(?:dj )?edit$/i.test(role))return 'Remixers';
    if(/songwrit|writ|compos|lyric|music by|author/i.test(role))return 'Writers';
    if(/produc|arrang|orchestrat/i.test(role))return 'Producers';
    if(/vocal|singer|voice|choir|chorus|rap\b/i.test(role))return 'Voices';
    if(/bass|guitar|drum|piano|keys|synth|horn|trumpet|rhodes|sax|organ|trombone|keyboard|percussion|strings|flute|violin|vibra|conga|clavinet|sitar|instrument|harp|cello|fiddle/i.test(role))return 'Players';
    return '';
  }
  for(let i=0;i<DATA.length;i++){
    const t=DATA[i],lead=wikiMusicKey(primary(t));
    if(!lead||!t.t||!wikiPanelTrack(t))continue;
    const r={i,lead,id:trackKey(t),pc:+t.pc||0,vy:!!t.vy,year:+t.p1||0,roles:[],
      key:searchText(primary(t)+' '+t.t+' '+t.al)};
    for(const e of index.rows[i].values()){
      const parts=e.parts.filter(p=>/track/i.test(p.scope));
      const roles=[...new Set(parts.flatMap(p=>p.roles).map(tidy))];
      if(!roles.length)continue;
      const entry={r,roles,kinds:roles.map(family),key:e.key,name:e.name};
      r.roles.push(entry);
      if(!people.has(e.key))people.set(e.key,{name:e.name,key:e.key,query:searchText(e.name),on:[]});
      people.get(e.key).on.push(entry);
    }
    if(r.roles.length||index.stories.has(i))records.push(r);
  }
  const across=[...people.values()].filter(p=>p.on.length>1&&p.on.some(e=>e.r.lead!==p.on[0].r.lead));
  return index.shelf={across,records};
}
function wikiBrowseCredits(host,s,X){
  const index=wikiDigIndex(),{across,records}=wikiCreditShelf(index);
  const st=s.shelf||(s.shelf={tab:'All names',lens:'All records',sort:'Most artists',q:'',limit:12,turn:0});
  const q=k=>$(k,host), tabs=['All names','Writers','Producers','Players','Voices','Remixers','Big line-ups','Stories'];
  const ref=i=>trackRef(DATA[i],i);
  const options=(name,items,v)=>'<select aria-label="'+name+'" data-db="'+name+'">'+items.map(n=>'<option'+(n===v?' selected':'')+'>'+E(n)+'</option>').join('')+'</select>';
  const pairPath=(e,text)=>X.jump('dig',ref(e.r.i)+'~'+e.key,text);
  const role=(e,large)=>{
    const main=e.roles[e.kinds.indexOf(st.tab)]||e.roles[0];
    return large?[...new Set([main,...e.roles])].slice(0,3).join(' · '):main;
  };
  const source=i=>X.link('dig',i,DATA[i].t);
  function listen(a,b){
    if(![a,b].every(i=>isSp(DATA[i]))||DATA[a].sid===DATA[b].sid)return '';
    return '<button class="wk-button" type="button" data-q="'+E(JSON.stringify([DATA[a].sid,DATA[b].sid]))+'">Play pair</button>';
  }
  function person(p,group){
    const ids=new Set(),leads=new Set(),entries=[];
    let plays=0;
    for(const e of group){
      const r=e.r;
      if(ids.has(r.id))continue;
      ids.add(r.id);leads.add(r.lead);entries.push(e);
      plays+=st.lens==='Last 12 months'?r.year:r.pc;
    }
    if(leads.size<2)return;
    entries.sort((a,b)=>(st.lens==='Last 12 months'?b.r.year-a.r.year:b.r.pc-a.r.pc)||b.r.vy-a.r.vy||a.r.i-b.r.i);
    const first=entries[0],second=entries.find(e=>e.r.lead!==first.r.lead);
    return {p,first,second,entries,count:leads.size,plays,title:p.name};
  }
  const example=across.find(p=>p.key==='leon ware');
  const pick=sid=>example?.on.find(e=>e.r.i===trackIdx(sid));
  const a=pick('5J5OBEBN7EIbwI6zvqfquG'),b=pick('52xaJc4wvVDV4KJMEnerF1');
  const eligible=r=>st.lens==='All records'||(st.lens==='On vinyl'?r.vy:r.year>0);
  let matches=[],timer;
  function search(){
    const term=searchText(st.q.trim());
    matches=[];
    const line=st.tab==='Big line-ups',stories=st.tab==='Stories';
    if(line||stories){
      for(const r of records){
        const story=index.stories.get(r.i);
        if(!eligible(r)||(stories?!story:r.roles.length<4))continue;
        if(term&&!r.key.includes(term)&&!(story&&searchText(story[0]).includes(term))&&!r.roles.some(e=>searchText(e.name).includes(term)))continue;
        matches.push({r,story:stories?story:null,title:DATA[r.i].t,count:r.roles.length,plays:st.lens==='Last 12 months'?r.year:r.pc});
      }
    }else{
      for(const p of across){
        const group=p.on.filter(e=>eligible(e.r)&&(st.tab==='All names'||e.kinds.includes(st.tab)));
        if(group.length<2)continue;
        if(term&&!p.query.includes(term)&&!group.some(e=>e.r.key.includes(term)))continue;
        const result=person(p,group);
        if(result)matches.push(result);
      }
    }
    matches.sort((a,b)=>st.sort==='A–Z'?a.title.localeCompare(b.title,'en'):
      (st.sort==='Most played'?b.plays-a.plays:b.count-a.count)||b.plays-a.plays||a.title.localeCompare(b.title));
  }
  const preview=(e,large)=>{
    const i=e.r.i,t=DATA[i];
    return '<div class="db-cut">'+X.cover(i,large?100:46)+'<div>'+pairPath(e,t.t)+'<small>'+E(primary(t))+'</small>'+
      '<em>'+E(role(e,large))+'</em></div></div>';
  };
  function feature(){
    const top=q('.db-feature'),pool=matches.slice(0,Math.min(matches.length,60));
    const initial=st.tab==='All names'&&!st.q&&st.lens==='All records'&&!st.turn&&a&&b;
    const hit=initial?{first:a,second:b,p:example}:pool[st.turn%pool.length];
    if(!hit?.p){top.hidden=true;top.innerHTML='';return;}
    top.hidden=false;
    const {first,second,p}=hit;
    top.dataset.routeKind='Credit';top.dataset.routeWhy=p.name;
    top.dataset.routeDetail=DATA[first.r.i].t+' ↔ '+DATA[second.r.i].t;
    top.innerHTML='<div class="db-banner"><div><div class="wk-kicker">On both records</div><h2>'+E(p.name)+'</h2></div>'+
      (pool.length>1?'<button type="button" data-db-next class="wk-button">Another pair ↻</button>':'')+'</div>'+
      '<div class="db-ends">'+preview(first,true)+'<span aria-hidden="true">↔</span>'+preview(second,true)+'</div>'+
      '<div class="db-actions">'+pairPath(first,'Follow '+p.name+' →')+listen(first.r.i,second.r.i)+
      wikiToWeb(first.r.i,p.key,'Map the connections')+'</div>';
  }
  function row(hit,j){
    const no='<span class="db-number">'+String(j+1).padStart(2,'0')+'</span>';
    if(hit.r){
      const {r,story}=hit,i=r.i,t=DATA[i];
      return '<article class="db-record">'+no+X.cover(i,54)+'<div><h3>'+source(i)+'</h3><small>'+E(primary(t))+
        (t.al?' · '+E(t.al):'')+'</small><div class="db-roster">'+(story?E(story[0]):r.roles.slice(0,4).map(e=>E(e.name)).join(' · ')+' · '+plural(r.roles.length,'name'))+
        '</div></div><div class="db-tools">'+X.play(i)+X.pick(i)+'</div></article>';
    }
    const {p,first,second,plays,count,entries}=hit;
    return '<article class="db-person">'+no+'<div class="db-who"><h3>'+pairPath(first,p.name)+'</h3><small>'+plural(count,'artist')+' · '+plural(entries.length,'track')+
      (plays?' · '+plural(plays,'play'):'')+'</small></div>'+preview(first)+preview(second)+
      '<div class="db-tools">'+listen(first.r.i,second.r.i)+wikiToWeb(first.r.i,p.key,'Map →')+'</div></article>';
  }
  function show(){
    q('.db-total').textContent=plural(matches.length,st.tab==='Stories'||st.tab==='Big line-ups'?'record':'name');
    q('.db-list').innerHTML=matches.slice(0,st.limit).map(row).join('')||'<p>No matches here. Try a different list or clear the filters.</p>';
    q('[data-db-more]').hidden=matches.length<=st.limit;
    q('[data-db-clear]').hidden=!st.q&&st.lens==='All records'&&st.tab==='All names'&&st.sort==='Most artists';
    markPlaying();
  }
  function refresh(reset=true){
    if(reset){st.limit=12;st.turn=0;}
    const byRecord=st.tab==='Stories'||st.tab==='Big line-ups';
    const sorts=['Most artists','Most played','A–Z'];
    if(byRecord)sorts[0]='Most credits';
    if(!sorts.includes(st.sort))st.sort=sorts[0];
    q('.db-sort').innerHTML=options('Sort',sorts,st.sort);
    q('.db-note').textContent=byRecord?(st.tab==='Stories'?'Read the story behind a recording and follow its sources.':'Records with at least four names credited on the track.'):
      'Choose a name to follow it across different artists. Only track credits count here.';
    for(const btn of host.querySelectorAll('[data-db-tab]'))btn.setAttribute('aria-pressed',String(btn.dataset.dbTab===st.tab));
    search();feature();show();
  }
  host.innerHTML='<div class="db-index"><div class="da-heading"><h1>Record Archaeology</h1><div class="da-search"></div><div class="da-scan"></div></div>'+
    '<section class="db-feature" aria-label="Featured connection"></section>'+
    '<div class="db-indexhead"><h2>Browse the credits</h2><span class="db-total" role="status"></span></div>'+
    '<div class="db-tabs">'+tabs.map(n=>'<button type="button" class="wk-button" data-db-tab="'+n+'">'+n+'</button>').join('')+'</div>'+
    '<p class="db-note"></p><div class="db-filters"><input type="search" autocomplete="off" placeholder="Filter by name, artist or record" aria-label="Filter credits" value="'+E(st.q)+'">'+
    options('Collection',['All records','On vinyl','Last 12 months'],st.lens)+'<span class="db-sort"></span><button type="button" class="wk-button" data-db-clear hidden>Clear</button></div>'+
    '<div class="db-list"></div><button type="button" class="wk-button" data-db-more hidden>Show more</button></div>';
  const lookup=wikiRecordLookup(q('.da-search'),X,index);
  const scan=wikiScanner(q('.da-scan'),X,i=>X.open('dig',i),text=>lookup.search(text));
  refresh(false);
  const field=q('.db-filters input');
  field.oninput=()=>{st.q=field.value;clearTimeout(timer);timer=setTimeout(refresh,130);};
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);refresh();q('.db-list h3 a')?.focus();}};
  host.onchange=e=>{
    if(!e.target.dataset.db)return;
    if(e.target.dataset.db==='Sort')st.sort=e.target.value;
    else st.lens=e.target.value;
    refresh();
  };
  host.onclick=ev=>{
    const el=ev.target.closest('button');
    if(!el)return;
    if(el.dataset.dbTab){st.tab=el.dataset.dbTab;refresh();}
    if(el.hasAttribute('data-db-next')){st.turn++;feature();markPlaying();q('[data-db-next]')?.focus({preventScroll:true});}
    if(el.hasAttribute('data-db-more')){
      const n=st.limit;st.limit+=24;show();
      host.querySelectorAll('.db-list h3 a')[n]?.focus({preventScroll:true});
    }
    if(el.hasAttribute('data-db-clear')){
      st.q=field.value='';st.lens=q('[data-db=Collection]').value='All records';st.sort='Most artists';st.tab='All names';refresh();field.focus();
    }
  };
  return ()=>{clearTimeout(timer);scan();lookup();};
}
