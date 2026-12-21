/* The same list controls lead into different tools. Keep the selection
   in the room history so returning restores the list the user left. */
const wikiLists={
  sounds:['Mood & genre journeys'],
  wiki:['Track ideas','Tracks','Recent plays','Vinyl','My picks'],
  mine:['My history','Playlists','Eras','Trips','Listening years'],
  web:['Network','People','Record trails','Studios','Bands & aliases','Labels'],
  links:['Connections','Shared credits','Samples & versions','My links'],
  ear:['By ear','Pairs','Favourites'],
  finds:['Finds','First plays','Played years later','On vinyl','My stories'],
  globe:['Globe','Countries','Cities & places'],
  parallel:['Parallel Universes','Release years','First plays'],
  dig:['Archaeology'],
  studio:['Set studio','Playlists','Openers','Vinyl','My picks']
};
function wikiListPage(s){
  const kind=s.v.split('~')[0];
  return kind!=='dig'&&Object.hasOwn(wikiLists,kind)?kind:'wiki';
}
function wikiListDoor(s,X,i){
  if(s.t==='surf')return '<div class="ab-return">'+X.jump('browse','wiki','← Browse tracks')+X.jump('browse','mine','Explore playlists')+'</div>';
  if(s.t==='guide'||s.t==='browse'||s.t==='dig')return '';
  const labels={wiki:'tracks',mine:'playlists, trips and eras',web:'people, labels and studios',links:'connections',
    ear:'listening pairs',globe:'countries and cities',parallel:'years',finds:'finds',studio:'playlists and openers'};
  return '<div class="ab-return">'+X.jump('browse',s.t,s.t==='wiki'?'← Track ideas':'← Browse '+labels[s.t])+
    (i>=0&&['wiki','ear','finds','mine','links'].includes(s.t)?X.link('surf',i,'Follow the music ↗'):'')+'</div>';
}
labViews.browse=function(host,seed,s,X){
  const kind=wikiListPage(s),[name,...options]=wikiLists[kind];
  if(kind==='sounds')return wikiSounds(host,s,X);
  const initial=s.v.split('~')[1],periodKey=s.v.split('~').slice(2).join('~');
  let period=kind==='mine'&&wikiPeriod(initial,periodKey,X);
  const st=s.directory||(s.directory={label:options.includes(initial)?initial:options[0],q:'',limit:16});
  if(period)st.label=period.label;
  const ref=i=>trackRef(DATA[i],i);
  const q=k=>$(k,host);
  const byPlay=(i,j)=>(DATA[j].pc||0)-(DATA[i].pc||0)||i-j;
  const eligible=i=>DATA[i]&&wikiPanelTrack(DATA[i])&&DATA[i].t&&primary(DATA[i]);
  const sample=ids=>{
    const artists=new Map();
    for(const i of ids){
      const name=primary(DATA[i]),key=searchText(name);
      if(name&&!artists.has(key))artists.set(key,name);
      if(artists.size===3)break;
    }
    return [...artists.values()].join(' · ');
  };
  const tracks=ids=>plural(ids.length,'track');
  const year=t=>+t.fp%100>=1&&+t.fp%100<=12?Math.floor(+t.fp/100):0;
  const listTitle=kind==='mine'?'My playlists':name;
  let items=[],visible=[],timer;
  function add(i,title,note,t,v,weight,o,other,ids){
    if(title&&v!=null)items.push({i,title,note,t,v,weight:weight||0,o,other,ids});
  }
  function pair(i,j,label,options){
    add(i,DATA[i].t+' ↔ '+DATA[j].t,label+' · '+primary(DATA[i])+' / '+primary(DATA[j]),'links',
      ref(i)+'~'+ref(j),(DATA[i].pc||0)+(DATA[j].pc||0),options,j);
  }
  function grouped(by){
    const g=new Map();
    for(let i=0;i<DATA.length;i++){
      if(!eligible(i))continue;
      const k=by(DATA[i],i);
      if(!k)continue;
      if(!g.has(k))g.set(k,[]);
      g.get(k).push(i);
    }
    return g;
  }
  function populate(){
    const l=st.label;
    items=[];
    if(period){
      for(const {i,why} of period.rows){
        const t=DATA[i],note=[primary(t),t.al&&t.al!==t.t?t.al:'',why].filter(Boolean).join(' · ');
        add(i,t.t,note,'mine',ref(i),0,{tab:period.pane,choice:period.key});
      }
      return;
    }
    if(l==='Playlists'){
      const si=sidIndex();
      for(const title of LEDGER?.names||[]){
        // Match wikiPlaylistWays, including songs excluded only from auto picks.
        const ids=[...new Set(Object.keys(LEDGER.byName[title]).map(k=>si[k]).filter(i=>DATA[i]))].sort(byPlay);
        if(!ids.length)continue;
        const examples=ids.filter(eligible),i=examples[0]??ids[0];
        const summary=plural(ids.length,'matched track')+' · '+sample(examples.length?examples:ids);
        if(kind==='studio')add(i,title,summary,'studio','all',ids.length,{source:'playlist',playlist:title},null,ids);
        else add(i,title,summary,'playlist',title,ids.length,null,null,ids);
      }
    }else if(kind==='mine'){
      if(l==='Trips'){
        const local=new Map(X.read('trips').filter(a=>Array.isArray(a)&&typeof a[1]==='string'));
        for(const t of window.TRIPS?.items||[]){
          const k=t.s+'_'+t.e,span=dRange(t.s,t.e);
          add(null,local.get(k)||span,(local.has(k)?span+' · ':'')+t.arts.slice(0,4).join(' · '),'browse','mine~Trips~'+k,Date.parse(t.s)||Number(t.s));
        }
      }else if(l==='Eras'){
        for(const [title,ids]of grouped(t=>t.era)){
          ids.sort(byPlay);
          add(null,title,tracks(ids)+' · '+sample(ids),'browse','mine~Eras~'+title,ids.length,null,null,ids);
        }
      }else for(const title of Object.keys(window.ERASD||{})){
        const ids=(window.ERASD[title]?.tracks||[]).map(entry=>sidIndex()[entry.sid]).filter(eligible);
        if(ids.length)add(null,title,'Most played that year · '+sample(ids),'browse','mine~Listening years~'+title,+title,null,null,ids);
      }
    }else if(kind==='globe'){

      const country=l==='Countries',all=new Map();
      for(const p of wikiPlaces()){
        if(!p.groups.some(g=>g.kind!=='area'&&(country||!g.broad)))continue;
        const k=country?p.country:p.key;
        if(!all.has(k))all.set(k,[]);
        all.get(k).push(p);
      }
      for(const places of all.values()){
        const {ids,artists,sessions}=wikiPlaceScope(places);
        const p=places[0],arr=ids.sort(byPlay);
        const kinds=artists&&sessions?'artist origins and recordings':artists?'artist origins':'recording links';
        add(arr[0],country?p.country:p.name,(country?'':p.country+' · ')+tracks(arr)+' · '+kinds+' · '+sample(arr),
          'globe',(country?'country/':'city/')+p.key,arr.length,null,null,arr);
      }
    }else if(kind==='parallel'){
      const first=l==='First plays';
      // Use the same track IDs and date exclusion as Parallel Universes.
      const byYear=new Map();
      DATA.forEach((t,i)=>{
        if(!wikiPanelTrack(t))return;
        const y=first?year(t):yr(t);
        if(!(y>1900&&y<3000)||(y===1905&&/^Kings Of Tomorrow$/i.test(t.a)&&/^Finally/i.test(t.t)))return;
        if(!byYear.has(y))byYear.set(y,new Map());
        byYear.get(y).set(trackKey(t),i);
      });
      for(const [y,recordings] of byYear){
        const ids=[...recordings.values()].sort(byPlay);
        add(ids[0],String(y),tracks(ids)+' · '+sample(ids),'parallel',(first?'first-':'')+y,+y,null,null,ids);
      }
    }else if(kind==='ear'){
      wikiEar(-1);
      const saved=new Set(X.read('favourites'));
      for(const p of wikiPairs){
        if(l==='Favourites'&&!saved.has(p.key))continue;
        add(p.left,p.title,primary(DATA[p.left])+' · '+DATA[p.left].t+' → '+primary(DATA[p.right])+' · '+DATA[p.right].t,
          'ear',ref(p.left)+'~'+ref(p.right),0,null,p.right);
      }
    }else if(l==='My links'){
      for(const i of X.annotated())for(const e of X.notes(i))if(i<e.to)pair(i,e.to,'Your connection',{showMine:true});
    }else if(kind==='web'||kind==='links'){
      const idx=wikiDigIndex();
      if(l==='Studios'){
        for(const [key,venue] of idx.extra.venues){
          const ids=[...venue.on.keys()].filter(eligible).sort(byPlay);
          if(ids.length)add(ids[0],venue.name,tracks(ids)+' · '+sample(ids),'web','rooms/'+key,ids.length,null,null,ids);
        }
      }else if(l==='Samples & versions'){
        for(const e of idx.extra.series)if(eligible(e.i)&&eligible(e.j))pair(e.i,e.j,e.kind);
      }else if(l==='Labels'){
        for(const [label,g] of idx.extra.labels){
          const ids=[...g.on.keys()].filter(eligible).sort(byPlay);
          if(!ids.length)continue;
          add(ids[0],g.name,tracks(ids)+' · '+sample(ids),'web',ref(ids[0]),ids.length,{section:'family',label},null,ids);
        }
      }else if(l==='Bands & aliases'){
        const seen=new Set();
        for(const [i,groups]of idx.extra.acts)for(const g of groups){
          const k=g.a+'|'+g.b;
          if(seen.has(k))continue;
          seen.add(k);
          const left=g.l.filter(i=>eligible(i)&&idx.rows[i].has(norm(g.a))).sort(byPlay);
          const right=g.r.filter(i=>eligible(i)&&idx.rows[i].has(norm(g.b))).sort(byPlay);
          if(!left.length||!right.length||new Set([...left,...right]).size<2)continue;
          add(left[0],g.a+' · '+g.b,g.kind,'web',ref(left[0]),left.length+right.length,{section:'family',relation:k});
        }
      }else{
        const shelf=wikiCreditShelf(idx);
        if(l==='Record trails'){
          for(const r of shelf.records)if(r.roles.length>=2)
            add(r.i,DATA[r.i].t,primary(DATA[r.i])+' · '+r.roles.slice(0,3).map(e=>e.name).join(' · '),'web','trail/'+ref(r.i),r.pc);
        }else for(const p of shelf.across){
          const es=p.on.slice().sort((a,b)=>byPlay(a.r.i,b.r.i));
          const i=es[0].r.i,other=es.find(e=>e.r.lead!==es[0].r.lead&&e.r.id!==es[0].r.id);
          if(!other)continue;
          if(l==='Shared credits')pair(i,other.r.i,p.name,{credit:p.key});
          else add(i,p.name,plural(new Set(es.map(e=>e.r.lead)).size,'artist')+' · '+primary(DATA[i])+' · '+primary(DATA[other.r.i]),
            'web',ref(i)+'~'+p.key,es.length);
        }
      }
    }else{
      const stories=new Set(X.read('stories').filter(v=>v&&v.key).map(v=>v.key));
      const month=m=>m?Math.floor(m/100)*12+(+m%100):0;
      const picks=X.picks(),rows=l==='My picks'?picks:DATA.map((_,i)=>i),seen=new Set();
      const last=t=>+t.lp>190000&&+t.lp%100>=1&&+t.lp%100<=12?+t.lp:0;
      if(l==='Recent plays')rows.sort((a,b)=>last(DATA[b])-last(DATA[a])||(DATA[b].p1||0)-(DATA[a].p1||0));
      for(const i of rows){
        if(!DATA[i]||(!eligible(i)&&l!=='My picks'&&l!=='My stories'))continue;
        const t=DATA[i],id=trackKey(t);
        if((l==='Vinyl'||l==='On vinyl')&&!t.vy||l==='Recent plays'&&!t.p1||
          l==='First plays'&&!year(t)||l==='Played years later'&&(!year(t)||month(t.lp)-month(t.fp)<36)||
          l==='My stories'&&!stories.has(id)||l==='Openers'&&!t.tp||seen.has(id))continue;
        seen.add(id);
        const recent=l==='Recent plays',pc=recent?t.p1:t.pc;
        const note=[primary(t),t.al&&t.al!==t.t?t.al:'',kind==='studio'&&t.tp?bpmTxt(t)+' BPM':'',l==='Openers'&&t.e>0?'Energy '+Math.round(t.e*100)+'/100':'',
          recent&&last(t)?'Last played '+ym(last(t)):'',kind==='finds'&&year(t)?'First played '+ym(t.fp):'',pc?plural(pc,'play')+(recent?' in 12 months':''):'',t.vy?'Vinyl':''].filter(Boolean).join(' · ');
        add(i,t.t,note,kind,ref(i),kind==='finds'?t.fp:l==='Openers'?Math.log2(1+(pc||0))*.35-(t.e>0?Math.abs(t.e-.4)*4:1.2):pc);
      }
    }
    if(l!=='My picks'&&l!=='Recent plays')items.sort((a,b)=>b.weight-a.weight||a.title.localeCompare(b.title,'en'));
  }
  function render(){
    const term=searchText(st.q);
    visible=term?items.filter(it=>{
      if(searchText(it.title+' '+it.note).includes(term))return true;
      return it.ids?.some(i=>searchText(DATA[i].a+' '+DATA[i].t).includes(term));
    }):items;
    if(term){
      const priority=it=>{
        const title=searchText(it.title);
        return title===term?3:title.startsWith(term)?2:title.includes(term)?1:0;
      };
      visible.sort((a,b)=>priority(b)-priority(a));
    }
    const label=st.label;
    q('.ag-heading h1').textContent=period?period.title:label===options[0]?listTitle:label;
    q('.ag-heading p').textContent=period?period.intro:label==='Recent plays'?
      'Latest month first. Within each month, tracks are ranked by plays over the last 12 months.':
      label==='Openers'?'Open a title to start a set. Use + to keep it in My picks for later.':
      label==='My picks'?'These are individual tracks you marked with +. Open a title for ideas or take your picks into Set studio.':
      kind==='mine'&&label==='Playlists'?'Open a playlist to explore the artists, sounds and connections inside it.':hint[kind];
    q('.db-filters input').placeholder=period?'Find a track':'Search '+label.toLowerCase();
    q('.ab-total').textContent=fmt(visible.length)+(term?(visible.length===1?' match':' matches'):' to explore');
    if(period){
      const batch=visible.slice(0,8).map(x=>x.i),queue=batch.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid);
      q('.ab-period').innerHTML=period.aside+(queue.length?'<button type="button" class="wk-button" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+'</button>':'')+
        (batch.length?'<button type="button" class="wk-button" data-ab-pick>Pick '+batch.length+'</button>':'');
    }
    const send=q('[data-ab-studio]');
    send.hidden=label!=='My picks'||!items.length;
    if(!send.hidden)send.textContent='Take '+plural(items.length,'pick')+' to Set studio →';
    const pile=q('.ab-items');
    const next={
      'My picks':['Use + on a track to keep it here.','wiki~Tracks','Choose a track'],
      'Favourites':['Star a listening pair to keep it here.','ear~Pairs','Browse pairs'],
      'My stories':['Choose a track, then select Add story. Stories stay in this browser.','finds~First plays','Choose a track for your first story'],
      'My links':typeof wikiCompareChooser==='function'?['Compare two tracks above, then choose Make a link to save a connection here.']:['Choose a pair to connect.','links~Shared credits','Find a pair']
    }[label];
    const empty=term?'Try a different name or clear the search.':next?E(next[0])+(next[1]?' '+X.jump('browse',next[1],next[2]+' →'):''):'Nothing in this list yet.';
    pile.innerHTML=visible.slice(0,st.limit).map(({i,title,note,t,v,o,other},j)=>{
      const evidence=t==='globe'?title+' · '+note:t==='ear'?title+' · '+note:
        label==='Studios'?'Studio · '+title+' · '+note:period?period.title+' · '+note:
        label==='Recent plays'?'Recent plays · '+note:label==='My picks'?'From your picks':label==='Vinyl'?'In your vinyl collection':'';
      const key=E(title),start=o?'<button type="button" data-ab-open="'+j+'">'+key+'</button>':X.jump(t,v,title);
      const tools=other!=null&&isSp(DATA[i])&&isSp(DATA[other])&&DATA[i].sid!==DATA[other].sid?
        '<button class="wk-button" data-q="'+E(JSON.stringify([DATA[i].sid,DATA[other].sid]))+'">Play pair</button>':
        ((period||['wiki','studio','finds'].includes(kind))&&st.label!=='Playlists'?X.play(i)+X.pick(i)+'<button class="ql-open" type="button" data-quick-track="'+i+'" aria-label="Explore connections for '+E(title)+'" title="Explore connections">'+quickIcon()+'</button>':'');
      return '<article'+(evidence?' data-route-why="'+E(evidence)+'"':'')+(i==null?' class="ab-group"':'')+'><div class="ab-art">'+(i==null?'':X.cover(i,54))+(other!=null?X.cover(other,42):'')+'</div><div><h2>'+start+'</h2><p>'+E(note)+'</p></div>'+
        (tools?'<div class="ab-tools">'+tools+'</div>':'')+'</article>';
    }).join('')||'<p class="ab-empty">'+empty+'</p>';
    q('[data-ab-more]').hidden=visible.length<=st.limit;
    for(const b of host.querySelectorAll('[data-ab-label]'))b.setAttribute('aria-pressed',String(b.dataset.abLabel===st.label));
    markPlaying();
    if(kind==='links' && typeof wikiCompareChooser==='function')wikiCompareChooser(host,X,s,label);
  }
  const hint={wiki:'Start with a favourite. Open a title to see what to play next.',mine:'Revisit the playlists, trips and eras that brought these records together.',
    web:'Follow a name, explore a studio or start a trail from a track.',links:'Choose two records to see how they connect.',ear:'Compare two records and read what to listen for.',
    finds:'See when a record first appeared in your listening history, or add a memory.',globe:'Each track counts once, even when both a musician and a recording session link it to the same place.',
    parallel:'See what was released around the world in one year, or revisit what you first played then.',
    studio:'Use a playlist as your pool, or open a track in Set studio. Your existing set stays in place.'};
  host.innerHTML='<header class="ag-heading"><div class="wk-kicker">Browse the archive</div><h1>'+E(listTitle)+'</h1><p>'+E(hint[kind])+'</p></header>'+
    '<button type="button" class="wk-button primary" data-ab-studio hidden></button>'+
    '<div class="db-tabs">'+options.map(n=>'<button type="button" class="wk-button" data-ab-label="'+E(n)+'">'+E(n)+'</button>').join('')+
    (kind==='wiki'?X.jump('surf','all','Follow the music ↗'):'')+
    (kind==='web'?X.jump('web','songs','Samples & versions')+X.jump('web','playlists','Between playlists'):'')+
    (kind==='studio'?X.jump('studio','all','Open Set studio →'):'')+'</div>'+
    '<div class="db-filters"><input type="search" aria-label="Filter this list" placeholder="Search this list" autocomplete="off" value="'+E(st.q)+'"><span role="status" class="ab-total"></span></div>'+
    '<section class="ab-items"></section><button class="wk-button" type="button" data-ab-more hidden>Show more</button>';
  if(period){
    q('.wk-kicker').textContent=initial;
    q('.db-tabs').outerHTML='<div class="ab-period"></div>';
  }
  const field=q('.db-filters input');
  field.oninput=()=>{st.q=field.value;st.limit=16;clearTimeout(timer);timer=setTimeout(render,100);};
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);render();q('.ab-items h2')?.firstElementChild.focus();}};
  host.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if('abStudio' in b.dataset)return X.open('studio',-1,{source:'picks'});
    if('abPick' in b.dataset){
      X.collect(visible.slice(0,8).map(item=>item.i));b.textContent='Picked ✓';
    }
    if('abRename' in b.dataset&&period?.rename)period.rename(()=>{
      period=wikiPeriod(initial,periodKey,X);render();
    });
    if(b.dataset.abLabel){
      clearTimeout(timer);st.label=b.dataset.abLabel;st.q=field.value='';st.limit=16;populate();render();
    }
    if(b.dataset.abOpen!=null){const it=visible[+b.dataset.abOpen];if(it)go(it.t,it.v,it.o);}
    if(b.hasAttribute('data-ab-more')){
      const n=st.limit;st.limit+=24;render();host.querySelectorAll('.ab-items h2')[n]?.firstElementChild.focus({preventScroll:true});
    }
  };
  function refreshPicks(){
    if(st.label!=='My picks')return;
    const buttons=[...host.querySelectorAll('.ab-items [data-wk-pick]')],idx=buttons.indexOf(document.activeElement);
    populate();render();
    if(idx>=0){
      const after=host.querySelectorAll('.ab-items [data-wk-pick]');
      (after[Math.min(idx,after.length-1)]||q('.ab-empty a')||field).focus({preventScroll:true});
    }
  }
  if(options.includes('My picks'))document.addEventListener('wiki-picks',refreshPicks);
  populate();render();return ()=>{clearTimeout(timer);document.removeEventListener('wiki-picks',refreshPicks);};
};
