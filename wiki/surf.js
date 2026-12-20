// A path belongs to this visit. History remembers the branch, never the
// contents of a private note. The URL always points to the current track.
labViews.surf=function(host,seed,s,X){
  const M=wikiSelector(),R=M.records,idx=wikiDigIndex(),geo=wikiLocationIndex();
  const ok=j=>R[j]?.eligible,ref=j=>trackRef(DATA[j],j);
  const starts=()=>DATA.map((_,i)=>i).filter(j=>ok(j)&&idx.extra.relations.has(j)&&R[j].playlists.length);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  // An explicit choice always wins. The automatic picker alone applies the panel filter.
  const initial=s.v==='all'||!DATA[seed]?s.startHere??(s.startHere=pick(starts())??R.findIndex(x=>x.eligible)):seed;
  const st=s.surf||(s.surf={ids:[...(s.o?.stops||[]).filter(j=>DATA[j]),initial],page:0,
    direction:s.o?.direction||'all',source:s.o?.source||'',connections:s.o?.connections||[]});
  const connections=st.connections||[], source=st.source&&LEDGER?.byName?.[st.source]?st.source:'';
  wikiLast=st.ids.at(-1);
  const ids=st.ids,i=ids[ids.length-1],t=DATA[i],x=R[i],past=new Set(ids.map(j=>R[j].song));
  const leads=new Set(ids.map(j=>R[j].lead)),venues=idx.extra.rooms.get(i)||[];
  const bins=new Map(),q=key=>$(key,host);
  const month=t=>+t.fp>190000&&+t.fp%100>=1&&+t.fp%100<=12?+t.fp:0;
  function add(kind,j,why,note,bonus=0,more=''){
    if(!ok(j)||past.has(R[j].song))return;
    if(!bins.has(kind))bins.set(kind,[]);
    const y=R[j],a=DATA[j];
    const w=bonus+(a.vy?1:0)+M.sound(i,j)*1.7+Math.min(1.5,idx.rows[j].size*.12)-
      (leads.has(y.lead)?6:0);
    bins.get(kind).push({kind,j,why,note,w,more});
  }
  for(const e of X.notes(i))add('Your link',e.to,'You connected these',e.note,10);
  for(const e of idx.extra.relations.get(i)||[]){
    const j=e.i===i?e.j:e.i;
    add('The song',j,e.i===i?e.kind:e.inverse||e.kind,e.detail||e.caption||'Follow the recording back to its source.',5,
      X.jump('links',ref(i)+'~'+ref(j),'See the link'));
  }
  for(const e of M.links(i).values()){
    if(e.kind==='person')add('On both records',e.j,e.label,e.note,e.weight,
      X.jump('dig',ref(i)+'~'+e.key,'Read the credits'));
    if(e.kind==='ear')add('By ear',e.j,'Listen for this',e.note,4);
    if(e.kind==='group')add('The artists',e.j,e.label,e.note,3,X.jump('links',ref(i)+'~'+ref(e.j),'See the link'));
  }
  for(const v of venues)for(const [j,on] of v.on){
    const exact=v.on.get(i)?.track&&on.track;
    add('The studio',j,v.name,exact?'Both recordings name this studio.':'Both have links to this studio. Check the session notes.',exact?4:0,
      X.jump('web','rooms/'+v.key,'Inside the studio'));
  }
  for(const {p,group} of geo.get(i)||[]){
    if(group.broad)continue;
    for(const g of p.groups){
      if(g.broad||g.kind!==group.kind)continue;
      for(const j of g.ids)if(x.lead!==R[j]?.lead)add('Same place',j,p.name,
        g.kind==='session'?'Both have recording links here.':'Both have artist links here.',0,X.jump('globe','city/'+p.key,'Explore the place'));
    }
  }
  const tempo=j=>R[j].tempo>0?bpmTxt(DATA[j]):'';
  // Keep a door into the playlist even after following links beyond its edges.
  if(source)for(const sid of Object.keys(LEDGER.byName[source])){
    const j=sidIndex()[sid];
    if(!ok(j)||past.has(R[j].song))continue;
    const when=ymS(LEDGER.byName[source][sid]);
    const note=(x.playlists.includes(source)?'You filed both tracks here.':'Back to your starting playlist.')+
      (when?' Added '+when+'.':'');
    add('Starting playlist',j,source,note,1);
  }
  for(let j=0;j<DATA.length;j++){
    if(!ok(j)||past.has(R[j].song))continue;
    if(x.lead===R[j].lead){
      const same=t.al&&t.al===DATA[j].al;
      add('Same artist',j,primary(t),same?'Another track from '+t.al+'.':'Another track by the same lead artist.',same?2:0,X.jump('artist',primary(t),'Artist page'));
      continue;
    }
    const y=R[j],a=DATA[j],list=M.shared(i,j,source);
    if(list)add('Your playlists',j,list.note,'You put both tracks here.',list.weight,X.jump('playlist',list.note,'Explore this list'));
    if(month(t)&&month(t)===month(a))add('Your history',j,ym(t.fp),'The first logged play of both tracks falls in this month.',0,X.link('mine',j,'Go back in time'));
    if(x.tempo&&y.tempo&&Math.abs(x.tempo-y.tempo)<=3&&M.sound(i,j)>.58&&x.energy&&y.energy)
      add('Try the mix',j,tempo(i)+' → '+tempo(j)+' BPM','Energy '+Math.round(x.energy*100)+' → '+Math.round(y.energy*100)+' out of 100. Check the change by ear.',M.sound(i,j)*3);
  }
  for(const l of idx.extra.imprints.get(i)||[])for(const j of idx.extra.labels.get(l.k).on.keys())
    if(x.lead!==R[j]?.lead)add('Same label',j,l.name,'Both releases are on this label.',1);
  for(const v of bins.values())v.sort((a,b)=>b.w-a.w||a.j-b.j);
  const directions=[
    ['list','This playlist',['Starting playlist']],
    ['credits','Credits & songs',['Your link','The song','On both records','The artists']],
    ['mine','My history',['Your playlists','Your history']],
    ['mix','Sound & tempo',['By ear','Try the mix']],
    ['place','Places & labels',['Same place','The studio','Same label']],
    ['artist','Same artist',['Same artist']]
  ];
  // Keep a separate cursor for each kind of evidence. Round-robin avoids
  // crowding out a single writer or sample with hundreds of city matches.
  const merge=arrays=>{
    const offsets=arrays.map(()=>0),items=[],used=new Set();
    let found;
    do {
      found=false;
      arrays.forEach((pool,k)=>{
        while(offsets[k]<pool.length){
          const e=pool[offsets[k]++], key=R[e.j].song;
          if(used.has(key))continue;
          used.add(key);items.push(e);found=true;break;
        }
      });
    } while(found);
    return items;
  };
  const pools=new Map(directions.map(([key,,kinds])=>[key,merge(kinds.map(k=>bins.get(k)||[]))]));
  const available=directions.filter(([key])=>pools.get(key).length);
  const order=['credits','list','mine','mix','place','artist'];
  pools.set('all',merge(order.map(key=>pools.get(key))));
  if(!pools.get(st.direction)?.length){st.direction='all';st.page=0;}
  const last=connections.at(-1),previous=ids.at(-2);
  const incoming=last&&DATA[previous]?'<span class="sf-incoming"><b>'+E(last.kind)+'</b>'+
    (last.why&&last.why!==last.kind?' · '+E(last.why):'')+'</span>':'';
  const choices=[['all','All links'],...available];
  const badge=key=>['Your link','Your playlists','Your history','Starting playlist'].includes(key)?'#dca3ba':key==='Try the mix'||key==='By ear'?'#8ed5b5':['Same place','The studio','Same label'].includes(key)?'#9ac8ef':'#f1c17c';
  const pair=(a,b)=>isSp(DATA[a])&&isSp(DATA[b])&&DATA[a].sid!==DATA[b].sid?
    '<button class="wk-button" type="button" data-q="'+E(JSON.stringify([DATA[a].sid,DATA[b].sid]))+'">Play pair</button>':'';
  const nav=(act,title)=>'<button type="button" class="wk-button" data-sf="'+act+'">'+E(title)+'</button>';
  const join=(j,crumb)=>'<button type="button" data-sf-'+(crumb?'back':'next')+'="'+j+'"'+
    (crumb&&j===ids.length-1?' aria-current="step" disabled':'')+'>';
  const queue=ids.filter(j=>isSp(DATA[j])).map(j=>DATA[j].sid);

  const route=ids.length>1?'<details class="sf-path"'+(st.routeOpen?' open':'')+'><summary>'+
    '<span class="sf-count">Route · '+ids.length+'</span>'+incoming+'</summary><div class="sf-stops">'+ids.map((j,n)=>
    join(n,true)+X.cover(j,34)+'<span>'+E(DATA[j].t)+(n&&connections[n-1]?'<small>'+E(arrivalLine(connections[n-1]))+'</small>':'')+'</span></button>').join('<i aria-hidden="true">→</i>')+'</div><div class="sf-line">'+
    (queue.length>1?'<button class="wk-button" type="button" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+' in order</button>':'')+
    nav('set','Take '+ids.length+' into Set studio')+'</div></details>':'';
  host.innerHTML='<div class="sf-head"><div class="sf-now">'+X.cover(i,78)+'<div><div class="wk-kicker">Follow the music</div><h1>'+X.track(i)+'</h1>'+
    '<p>'+X.artist(i)+(t.al&&t.al!==t.t?' · '+X.record(i):'')+'</p></div></div>'+
    '<div class="sf-line">'+X.play(i)+X.pick(i)+'</div><div class="sf-small">'+X.link('dig',i,'Credits')+X.link('wiki',i,'Track ideas')+
    X.link('mine',i,'My history')+'</div></div>'+route+
    '<div class="sf-line sf-choose"><h2>Where next?</h2>'+
    (choices.length>1?'<select class="sf-filter" aria-label="Choose a direction">'+choices.map(([key,label])=>
      '<option value="'+key+'"'+(st.direction===key?' selected':'')+'>'+E(label)+' ('+fmt(pools.get(key).length)+')</option>').join('')+'</select>':'')+
    '<div class="sf-direction" role="group" aria-label="Choose a direction"></div></div>'+
    '<div class="sf-grid" aria-live="polite"></div><div class="sf-options"></div>'+
    '<details class="sf-manual"'+(st.manual||!pools.get('all').length?' open':'')+'><summary>Choose the next track yourself</summary>'+
    '<input type="search" autocomplete="off" aria-label="Find the next track" placeholder="Find a track, album or artist in the archive" value="'+E(st.needle||'')+'">'+
    '<div class="sf-hits" aria-live="polite"></div></details><div class="sf-line sf-source">'+
    (source?'<span>Started in '+X.jump('playlist',source,source)+'</span>':'')+nav('random','New starting point ↗')+'</div>';
  const manual=q('.sf-manual'),field=q('.sf-manual input');
  function manualHits(){
    const needle=field.value.trim();
    const hits=needle?X.find(needle,40).filter(j=>!past.has(R[j].song)).slice(0,6):[];
    q('.sf-hits').innerHTML=hits.map(j=>
      '<button type="button" data-sf-manual="'+j+'">'+X.cover(j,42)+'<span>'+E(DATA[j].t)+
      '<small>'+E(primary(DATA[j]))+(DATA[j].al?' · '+E(DATA[j].al):'')+'</small></span><b>→</b></button>'
    ).join('')||(needle?'<p>No new matches. Try another artist or a shorter title.</p>':'<p>Add a track to this route without starting over.</p>');
  }
  manual.ontoggle=()=>{st.manual=manual.open;};
  field.oninput=()=>{st.needle=field.value;manualHits();};
  field.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();manual.open=false;manual.querySelector('summary').focus();}
    if(e.key==='Enter'){e.preventDefault();q('[data-sf-manual]')?.click();}
  };
  manualHits();
  const path=q('.sf-path');
  if(path){
    const stops=q('.sf-stops');
    const align=()=>{if(path.open)stops.scrollLeft=stops.scrollWidth;};
    path.ontoggle=()=>{st.routeOpen=path.open;align();};
    align();
  }
  const filter=q('.sf-filter');
  if(filter)filter.onchange=()=>{st.direction=filter.value;st.page=0;paint();};

  let shown=[];
  function paint(){
    const pool=pools.get(st.direction);
    if(!Number.isInteger(st.page)||st.page<0||st.page*4>=pool.length)st.page=0;
    const start=4*st.page;
    shown=pool.slice(start,start+4);
    q('.sf-direction').innerHTML=choices.length<2?'':choices.map(([key,label])=>
      '<button type="button" data-sf-direction="'+key+'" aria-pressed="'+(key===st.direction)+'">'+label+
      ' <small>'+fmt(pools.get(key).length)+'</small></button>').join('');
    const controls=(st.page?nav('prev','← Previous'):'')+(pool.length>4?nav('more',start+4<pool.length?'Next '+Math.min(4,pool.length-start-4)+' →':'First four ↻'):'');
    q('.sf-options').innerHTML=pool.length?'<span role="status">'+(pool.length>4?(start+1)+'–'+(start+shown.length)+' of ':'')+
      plural(pool.length,'track')+'</span>'+controls:'';
    if(filter)filter.value=st.direction;
    q('.sf-grid').innerHTML=shown.map(({kind,j,why,note,more})=>
      '<article style="--sf-colour:'+badge(kind)+'">'+join(j,false)+'<span class="sf-side">'+X.cover(j,72)+'</span><span class="sf-copy">'+
      '<strong class="sf-title">'+E(DATA[j].t)+'</strong><span class="sf-artist">'+E(primary(DATA[j]))+'</span></span>'+
      '<span class="sf-arrow" aria-hidden="true">↗</span><span class="sf-reason"><b>'+E(kind)+'</b> · '+E(why)+
      (note?'<span>'+E(note)+'</span>':'')+'</span></button><div class="sf-bottom">'+(more||'')+(pair(i,j)||X.play(j))+X.pick(j)+'</div></article>'
    ).join('')||'<p class="sf-end">No more direct links here. Choose an earlier track to branch off, or '+X.jump('browse','wiki','browse all tracks')+'.</p>';
    markPlaying();
  }
  host.onclick=ev=>{
    const b=ev.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.sfDirection||d.sf==='more'||d.sf==='prev'){
      const bottom=b.closest('.sf-options');
      if(d.sfDirection){st.direction=d.sfDirection;st.page=0;}
      else st.page+=d.sf==='more'?1:-1;
      paint();
      const target=d.sfDirection?q('[data-sf-direction][aria-pressed=true]'):q('.sf-options [data-sf="'+d.sf+'"]')||q('.sf-options button');
      if(bottom){
        q('.sf-choose').scrollIntoView({block:'start'});
        q('[data-sf-next]')?.focus({preventScroll:true});
      }else target?.focus({preventScroll:true});
    }
    if(d.sf==='set')X.open('studio',-1,{source:'route',route:ids.map(wikiStudioKey)});
    if(d.sf==='random'){
      const j=pick(starts().filter(j=>!past.has(R[j].song)))??R.findIndex((r,j)=>ok(j)&&j!==i);
      if(j>=0)go('surf',ref(j),{});
    }
    if(d.sfNext!=null&&ok(+d.sfNext)||d.sfManual!=null&&DATA[+d.sfManual]){
      if(ids.length>=32)toast('Your route holds the latest 32 tracks. Back brings the previous route back.');
      const link=d.sfManual!=null?{j:+d.sfManual,kind:'Your choice',why:'Added by hand'}:shown.find(e=>e.j===+d.sfNext);
      if(!link)return;
      // Store the short public explanation only, never the body of a personal link.
      go('surf',ref(link.j),{stops:ids.slice(-31),connections:[...connections.slice(-30),safeFollowLink({kind:link.kind,why:link.why,detail:link.note})],
        direction:d.sfManual!=null?'all':st.direction,source});
    }
    if(d.sfBack!=null&&+d.sfBack<ids.length-1)go('surf',ref(ids[+d.sfBack]),{stops:ids.slice(0,+d.sfBack),
      connections:connections.slice(0,+d.sfBack),source});
  };
  paint();
};
