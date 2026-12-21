/* Listening journeys. Membership comes from the archive as it is now. The
   editorial sequences use recording IDs. Keep playlists, tags and moods distinct. */
const soundChilled='70s and 80s Chilled';
function soundLibrary(){
  const map=new Map(), byTrack=[], done=new Set();
  const types={m:'Mood',c:'Crate',g:'Genre',t:'Tag',p:'Playlist'};
  const split=s=>String(s||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  function include(i,k,label){
    if(!label||/^uncategori[sz]ed$/i.test(label))return;
    const key=k+'-'+label.replaceAll('~',' ');
    if(!map.has(key))map.set(key,{key,k,name:label,type:types[k],ids:[]});
    const set=map.get(key);
    if(set.ids.at(-1)!==i)set.ids.push(i);
    byTrack[i].add(set);
  }
  const catalogue=new Map();
  DATA.forEach((t,i)=>{
    if(!t.t||!primary(t)||!wikiPanelTrack(t)||done.has(trackKey(t)))return;
    done.add(trackKey(t));byTrack[i]=new Set();
    if(isSp(t))catalogue.set(t.sid,i);
    include(i,'m',t.vb);
    for(const g of split(t.g))include(i,'g',g);
    for(const c of t.c||[])include(i,'c',c);
    for(const tag of t.tags||[])include(i,'t',tag);
    for(const [name] of plOf(t))include(i,'p',name);
  });
  const fromIds=ids=>ids.map(id=>catalogue.get(id)).filter(i=>i!=null);
  const runs=[...yachtRuns,...listeningRuns].map((r,n)=>({...r,key:'run'+n,items:fromIds(r.ids)})).filter(r=>r.items.length===r.ids.length);
  const shelves=yachtShelves.map(o=>({...o,ids:fromIds(o.ids)}));
  const chilled=map.get('p-'+soundChilled);
  if(chilled){
    const months=LEDGER.byName[soundChilled];
    shelves.splice(1,0,{key:'chilled',name:soundChilled,note:'Every matching track on your playlist, newest additions first. Different releases of the same song appear once when they share an archive entry.',
      ids:chilled.ids.slice().sort((a,b)=>String(months[DATA[b].sid]).localeCompare(String(months[DATA[a].sid]))||b-a)});
  }
  return {map,byTrack,runs,shelves};
}

// Make a six-song route inside one filing. Prefer a new genre within a mood
// or a different mood within a genre. Every reason refers to the actual pair.
function soundSequence(lib,group,seed,offset,omit){
  const artist=i=>norm(primary(DATA[i]));
  const title=i=>normTitle(DATA[i].t);
  const candidates=group.ids.filter(i=>isSp(DATA[i])&&!omit.has(i));
  const pool=candidates.length>=6?candidates:group.ids.filter(i=>!omit.has(i));
  const first=pool.slice().sort((a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0)||a-b);
  const start=group.ids.includes(seed)?seed:first[(offset*7)%first.length];
  if(start==null)return {items:[],why:[]};
  const items=[start],why=[group.type+' · '+group.name],artists=new Set([artist(start)]),songs=new Set([title(start)]);
  const used=new Set(),meta=i=>lib.byTrack[i]||new Set();
  const remember=i=>{for(const x of meta(i))used.add(x)};
  remember(start);
  while(items.length<6){
    const prev=items.at(-1),a=DATA[prev],lists=plOf(a).map(x=>x[0]).filter(n=>'p-'+n!==group.key&&plSize(n)<=300);
    let pick,high=-Infinity,reason='';
    for(const i of pool){
      const b=DATA[i];
      if(artists.has(artist(i))||songs.has(title(i)))continue;
      let points=Math.min(3,Math.log2(1+(b.pc||0))*.5),bridge='',direction='';
      const genre=group.k==='m',target=genre?'g':'m';
      for(const x of meta(i)){
        if(x.key===group.key||x===group.extra)continue;
        if(!direction&&x.k===target&&!used.has(x)){direction=x.name;points+=6}
        if(meta(prev).has(x)&&x.k!=='p'&&!bridge){
          bridge=x.type+' in common · '+x.name;
          points+=x.k==='g'?7:x.k==='m'?5:3;
        }
      }
      const list=lists.length&&plOf(b).find(([v])=>lists.includes(v));
      if(list){points+=6;bridge='Together on '+list[0]}
      const gap=a.tp&&b.tp?Math.abs(a.tp-b.tp):null;
      if(gap!=null&&gap<=5){
        points+=4-gap*.5;
        const bpm=t=>(t.tq?'~':'')+Math.round(t.tp);
        bridge=bridge||bpm(a)+' → '+bpm(b)+' BPM';
      }
      if(genre&&a.c?.length&&b.c?.some(c=>!a.c.includes(c)))points+=3;
      if(isSp(b))points+=2;
      if(points>high){
        high=points;pick=i;
        reason=[bridge||group.type+' · '+group.name,direction?'Into '+direction:''].filter(Boolean).join('  /  ');
      }
    }
    if(pick==null)break;
    items.push(pick);why.push(reason);artists.add(artist(pick));songs.add(title(pick));remember(pick);
  }
  return {items,why};
}
function wikiSounds(host,s,X){
  const lib=soundLibrary(), {map,byTrack,runs,shelves}=lib;
  const [,key='',ref='',narrow='']=s.v.split('~'),seed=trackIdx(ref);
  const yacht=key==='yacht',root=map.get(key),run=runs.find(r=>r.key===key);
  const filter=map.get(narrow);
  const overlap=root&&filter?root.ids.filter(i=>byTrack[i].has(filter)):[];
  const group=overlap.length?{...root,extra:filter,name:root.name+' · '+filter.name,ids:overlap}:root;
  const from=key==='from'&&!!DATA[seed], directory=!yacht&&!group&&!run&&!from;
  const collection=yacht?yachtCollection(lib):null;
  const chosen=s.sounds||(s.sounds={shelf:'all',q:'',tab:'g',page:0,limit:24,more:30});
  const title=yacht?'Yacht Rock':run?.name||group?.name||(from?DATA[seed].t:'Mood & genre journeys');
  s.directory={label:title,q:'',limit:chosen.limit};
  const route=(key,i)=>'sounds'+(key?'~'+key:'')+(DATA[i]?'~'+trackRef(DATA[i],i):'');
  const link=(key,label,i)=>X.jump('browse',route(key,i),label);
  const nav=(key,body,i,cl='')=>{
    const v=route(key,i);
    return '<a class="sj-nav '+cl+'" href="'+E(pageUrl({t:'browse',v}))+'" data-go="browse" data-v="'+E(v)+'">'+body+'</a>';
  };
  const btn=(k,label,pressed,cl='')=>'<button type="button" class="wk-button '+cl+'" data-sj="'+E(k)+'"'+(pressed==null?'':' aria-pressed="'+pressed+'"')+'>'+E(label)+'</button>';
  const deck=ids=>'<span class="sj-art" aria-hidden="true">'+ids.slice(0,3).map(i=>X.cover(i,112)).join('')+'</span>';
  const feature=(k,name,note,ids,kind)=>nav(k,deck(ids)+'<span><small>'+E(kind)+'</small><strong>'+E(name)+'</strong><span>'+E(note)+'</span></span>',null,'sj-feature');
  const rail=items=>'<nav class="sj-rail">'+items.map(r=>feature(r.key,r.name,r.note,r.items,'Six tracks ↗')).join('')+'</nav>';
  const yachtCard=()=>feature('yacht','Yacht Rock','Start with 70s and 80s Chilled. Follow the piano into soul, jazz and West Coast pop.',runs[0]?.items||shelves[0].ids,'Featured collection ↗');
  const small=(x,i)=>nav(x.key,'<span>'+E(x.name)+'</span><small>'+fmt(x.ids.length)+'</small>',i,'sj-chip');
  function related(i){
    return [...(byTrack[i]||[])].filter(x=>x!==root&&x!==filter&&x.ids.length>1);
  }
  function choices(i){
    const g=related(i);
    const section=(kind,types)=>g.some(x=>types.includes(x.k))?'<div><small>'+kind+'</small>'+g.filter(x=>types.includes(x.k)).map(x=>small(x,i)).join('')+'</div>':'';
    return '<div class="sj-turns">'+section('Stay with the mood','m')+section('Follow a genre','g')+section('From your shelves','ct')+section('Your playlists','p')+
      '<div>'+X.link('surf',i,'Follow the music')+X.link('links',i,'Connections')+wikiTrailLink(i,X,'Record trail')+X.record(i)+'</div>'+soundExits(lib,X,[i],[i])+'</div>';
  }
  function row(i,n,why=''){
    const t=DATA[i];
    const sub=[t.vb,(t.g||'').split(',')[0].trim(),t.tp?(t.tq?'~':'')+Math.round(t.tp)+' BPM':''].filter(Boolean);
    const pair=collection?.pairs.get(i);
    const proof=' data-route-to="'+i+'" data-route-kind="Listening journey" data-route-why="'+E(why||sub.join(' · ')||title)+'"';
    return '<li class="sj-row" data-sj-row="'+i+'"'+proof+'><div class="sj-line"><span class="sj-order">'+String(n+1).padStart(2,'0')+'</span>'+
      X.cover(i,55)+'<div class="sj-tune">'+X.track(i)+X.artist(i)+'</div><div class="sj-why">'+E(why||sub.join(' · ')||t.al)+(pair?' '+X.jump('links',trackRef(DATA[pair.i],pair.i)+'~'+trackRef(t,i),'Compare ↗'):'')+'</div>'+
      '<div class="sj-act">'+X.play(i)+X.pick(i)+'</div><button class="sj-turn" type="button" aria-expanded="'+(chosen.branch===i)+'" data-sj-turn="'+i+'">Branch '+(chosen.branch===i?'−':'+')+'</button></div>'+
      (chosen.branch===i?choices(i):'')+'</li>';
  }
  let showing=[],sequence=null;
  const actions=(ids,extra='')=>{
    const queue=[...new Set(ids.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid))];
    return '<div class="sj-actions">'+(queue.length?'<button type="button" class="wk-button primary rf-play" data-q="'+E(JSON.stringify(queue))+'">▶︎ &nbsp;Play '+queue.length+'</button>':'')+
      (ids.length?btn('studio','Take to Set studio'):'')+extra+'</div>';
  };
  const heading=(over,name,note,ids=[])=>'<header class="sj-head"><div><small>'+E(over)+'</small><h1>'+E(name)+'</h1><p>'+E(note)+'</p></div>'+(ids.length?deck(ids):'')+'</header>';
  const top=()=>'<div class="sj-top">'+link('','← All journeys')+(yacht||root?.k==='p'?X.jump('playlist',yacht?soundChilled:root.name,'Original playlist ↗'):run&&yachtRuns.some(r=>r.name===run.name)?link('yacht','← Yacht Rock'):'')+'</div>';
  function directoryView(){
    const featured=runs.slice(yachtRuns.length);
    return heading('From your collection',title,'Pick a starting point. Play six tracks in order or branch off from any song.')+
      '<nav class="sj-rail">'+yachtCard()+featured.slice(0,2).map(r=>feature(r.key,r.name,r.note,r.items,'Six tracks ↗')).join('')+'</nav>'+
      '<section class="sj-browse"><h2>Start with a mood</h2><div class="sj-cloud">'+[...map.values()].filter(x=>x.k==='m').map(x=>small(x)).join('')+'</div>'+
      '<h2>Find a sound</h2><div class="sj-filters"><div>'+[['g','Genres'],['c','Crates'],['t','Tags'],['p','Playlists']].map(([k,l])=>btn('tab-'+k,l,chosen.tab===k)).join('')+'</div>'+
      '<input type="search" aria-label="Find a sound" placeholder="Try deep house or Brazilian boogie" value="'+E(chosen.q)+'"></div><div class="sj-results"></div></section>'+
      '<h2>More listening journeys</h2>'+rail(featured.slice(2));
  }
  function results(){
    const term=norm(chosen.q),matches=[...map.values()].filter(x=>term?norm(x.name).includes(term):x.k===chosen.tab)
      .sort((a,b)=>Number(norm(b.name)===term)-Number(norm(a.name)===term)||b.ids.length-a.ids.length||a.name.localeCompare(b.name));
    const yachtMatch=(!term&&chosen.tab==='g')||(term&&'yacht rock west coast aor chilled 70s and 80s'.includes(term));
    $('.sj-results',host).innerHTML='<div class="sj-grid">'+(yachtMatch?nav('yacht','<span>Yacht Rock</span><small>Collection ↗</small>'):'')+
      matches.slice(0,chosen.more).map(x=>nav(x.key,'<span>'+E(x.name)+'</span><small>'+E(term?x.type+' · ':'')+fmt(x.ids.length)+'</small>')).join('')+'</div>'+
      (matches.length>chosen.more?btn('more','Show more ('+fmt(matches.length-chosen.more)+' left)'):'')+
      (!matches.length&&!yachtMatch?'<p>No matching sound. Try a shorter name.</p>':'');
  }
  function catalogue(){
    if(!yacht&&!group)return '';
    const shelf=shelves.find(o=>o.key===chosen.shelf)||shelves[0];
    const ids=yacht?shelf.ids:group.ids;
    const msg=yacht?shelf.note:'All the recordings behind this journey, in archive order.';
    return '<section class="sj-browse sj-catalogue"><h2>'+(yacht?'Explore all '+fmt(collection.total):'Explore all '+fmt(ids.length))+'</h2>'+
      (yacht?'<nav class="sj-tabs" aria-label="Yacht Rock selections">'+shelves.map(o=>btn('shelf-'+o.key,o.name+' · '+fmt(o.ids.length),o===shelf)).join('')+'</nav>':'')+
      '<div class="sj-filters"><p>'+E(msg)+'</p><input type="search" aria-label="Search these tracks" placeholder="'+(yacht?'Search tracks, artists or connections':'Search track, artist or album')+'" value="'+E(chosen.q)+'"></div>'+
      '<div class="sj-matches"></div></section>';
  }
  function tracks(){
    const shelf=shelves.find(o=>o.key===chosen.shelf)||shelves[0],term=norm(chosen.q);
    const pool=(yacht?shelf:group).ids;
    const evidence=i=>collection?.reasons.get(i)?.join('  /  ')||'';
    const matches=term?pool.filter(i=>norm([DATA[i].a,DATA[i].t,DATA[i].al,evidence(i)].join(' ')).includes(term)):pool;
    showing=matches.slice(0,chosen.limit);
    const remainder=matches.length-showing.length;
    $('.sj-matches',host).innerHTML='<p role="status">'+(matches.length?fmt(showing.length)+' of '+fmt(matches.length)+' tracks':'No matching tracks in this selection.')+'</p>'+
      '<ol>'+showing.map((i,n)=>row(i,n,evidence(i))).join('')+'</ol>'+(remainder?btn('expand','Show '+Math.min(24,remainder)+' more'):'');
  }
  function refine(){
    if(!root)return '';
    const kind=root.k==='m'?'c':'m',counts=new Map();
    for(const i of root.ids)for(const x of byTrack[i]){
      if(x.k===kind)counts.set(x,(counts.get(x)||0)+1);
    }
    const options=[...counts].sort((a,b)=>b[1]-a[1]);
    if(!options.length)return '';
    return '<label class="sj-refine">Choose a '+(kind==='m'?'mood':'crate')+'<select data-sj-refine>'+
      '<option value="">All · '+fmt(root.ids.length)+'</option>'+
      options.map(([x,n])=>'<option value="'+E(x.key)+'"'+(x===filter?' selected':'')+'>'+E(x.name)+' · '+fmt(n)+'</option>').join('')+'</select></label>';
  }
  function journey(){
    if(group){
      if(!chosen.takes)chosen.takes=[];
      const omit=new Set(chosen.takes.slice(0,chosen.page).flatMap(o=>o.items));
      if(!chosen.takes[chosen.page]){
        const take=soundSequence(lib,group,seed,chosen.page,omit);
        if(chosen.page&&(!take.items.length||take.items.every(i=>omit.has(i)))){
          chosen.page--;chosen.finished=true;
        }else chosen.takes.push(take);
      }
      sequence=chosen.takes[chosen.page];
    }else sequence=run;
    const {items,why}=sequence;
    const count=items.length;
    const note=run?run.note:count<2?'Explore this recording or follow one of its other sounds.':group!==root?'Hear how these records fit both choices. Change the selection to take another route.':group.k==='m'?'Keep the mood. Follow different artists across the shelves.':'Stay with '+group.name+' and hear how the feel changes from record to record.';
    const used=new Set((chosen.takes||[]).slice(0,chosen.page+1).flatMap(o=>o.items));
    const canContinue=group&&(!chosen.finished||chosen.page+1<chosen.takes.length)&&group.ids.some(i=>!used.has(i)&&(!DATA[seed]||
      norm(primary(DATA[i]))!==norm(primary(DATA[seed]))&&normTitle(DATA[i].t)!==normTitle(DATA[seed].t)));
    const next=canContinue?btn('next','Another selection →'):'';
    const previous=chosen.page?btn('previous','← Previous'):'';
    const relatedRuns=run?(yachtRuns.some(o=>o.name===run.name)?runs.slice(0,3):runs.slice(3)):runs;
    const others=relatedRuns.filter(r=>r!==run).slice(0,3);
    return heading((run?'Selected by hand':group.type+' · '+fmt(group.ids.length)+' available')+'  /  '+plural(count,'track'),title,note,items)+
      actions(items,previous+next+refine())+'<ol class="sj-route">'+items.map((i,n)=>row(i,n,why[n])).join('')+'</ol>'+
      (items.length?'<div class="sj-finish">Continue from '+link('from',DATA[items.at(-1)].t+' →',items.at(-1))+'</div>':'')+
      (items.length?soundExits(lib,X,items,group?.ids||items):'')+
      (run?'<h2>Another way in</h2>'+rail(others):catalogue());
  }
  function draw(){
    const yachtView=()=>heading(fmt(collection.total)+' tracks across the archive','Yacht Rock',
      'Start with the '+collection.original+' songs on 70s and 80s Chilled. Follow their sound into AOR, soul and city pop, or follow a musician onto another record.')+
      rail(runs.filter(r=>yachtRuns.some(o=>o.name===r.name)))+catalogue();
    const trackView=()=>heading(primary(DATA[seed]),title,'Start a new selection with this track. Choose the sound you want to keep.',[seed])+
      '<div class="sj-actions">'+X.play(seed)+X.pick(seed)+X.track(seed)+'</div>'+choices(seed)+'<h2>Try another direction</h2>'+rail(runs.slice(0,3));
    host.innerHTML='<div class="sj">'+(directory?directoryView():top()+(yacht?yachtView():from?trackView():journey()))+'</div>';
    if(directory)results();
    if(yacht||group)tracks();
    markPlaying();
  }
  host.onchange=e=>{
    if(!e.target.matches('[data-sj-refine]'))return;
    const val=e.target.value;
    const keep=DATA[seed]&&(!val||byTrack[seed]?.has(map.get(val)));
    go('browse',route(key,keep?seed:undefined)+(val?(keep?'~':'~all~')+val:''));
  };
  host.oninput=e=>{
    if(!e.target.closest('.sj-filters'))return;
    chosen.q=e.target.value;chosen.limit=24;chosen.more=30;chosen.branch=null;
    if(directory)results();else tracks();
    markPlaying();
  };
  host.onclick=e=>{
    const turn=e.target.closest('[data-sj-turn]');
    if(turn){
      const i=+turn.dataset.sjTurn,on=turn.getAttribute('aria-expanded')==='true';
      chosen.branch=on?null:i;
      for(const b of $$('.sj-turn[aria-expanded=true]',host)){
        b.setAttribute('aria-expanded','false');b.textContent='Branch +';$('.sj-turns',b.closest('li'))?.remove();
      }
      if(!on){
        turn.setAttribute('aria-expanded','true');turn.textContent='Branch −';
        const row=turn.closest('li');row.insertAdjacentHTML('beforeend',choices(i));
        if(row.getBoundingClientRect().bottom>roomBody.getBoundingClientRect().bottom)row.scrollIntoView({block:'start'});
      }
      return;
    }
    const button=e.target.closest('[data-sj]');
    if(!button)return;
    const action=button.dataset.sj;
    if(action==='studio'){X.open('studio',-1,{source:'route',route:sequence.items.map(wikiStudioKey)});return}
    if(action==='more'){chosen.more+=60;results();return}
    if(action==='expand'){chosen.limit+=24;tracks();markPlaying();return}
    const offset=button.getBoundingClientRect().top;
    if(action.startsWith('tab-')){chosen.tab=action.slice(4);chosen.q='';chosen.more=30}
    if(action.startsWith('shelf-')){chosen.shelf=action.slice(6);chosen.q='';chosen.limit=24}
    if(action==='next')chosen.page++;
    if(action==='previous'&&chosen.page)chosen.page--;
    chosen.branch=null;
    draw();
    const replacement=$('[data-sj="'+action+'"]',host);
    if(replacement){roomBody.scrollTop+=replacement.getBoundingClientRect().top-offset;replacement.focus({preventScroll:true})}
  };
  draw();
}


// Get outside the initial selection without copying an artist's genre to a
// different track. Use attributed track credits, never generic sleeve credits.
function soundLinks(lib,anchors,exclude,limit=Infinity){
  const model=wikiSelector(),blocked=new Set(exclude.map(i=>model.records[i].song));
  const best=new Map();
  for(const i of anchors){
    for(const [j,e] of model.links(i)){
      if(!lib.byTrack[j]||blocked.has(model.records[j].song))continue;
      if(!['person','song'].includes(e.kind)||e.kind==='person'&&e.weight<2.5)continue;
      const strength=e.weight+model.sound(i,j)+Math.min(1,Math.log2((DATA[j].pc||0)+1)/5);
      if((best.get(j)?.strength??-Infinity)>=strength)continue;
      best.set(j,{i,j,strength,label:e.label,why:DATA[i].t+' → '+e.label+' · '+e.note});
    }
  }
  return [...best.values()].sort((a,b)=>b.strength-a.strength||a.j-b.j).slice(0,limit);
}
function yachtCollection(lib){
  const {shelves,map}=lib;
  const reasons=new Map(),pairs=new Map(),add=(i,why)=>{
    if(!reasons.has(i))reasons.set(i,[]);
    if(!reasons.get(i).includes(why))reasons.get(i).push(why);
  };
  const hand=shelves.filter(o=>o.key!=='chilled').flatMap(o=>o.ids);
  const original=shelves.find(o=>o.key==='chilled')?.ids||[];
  for(const o of shelves)for(const i of o.ids)add(i,o.name);
  function combine(key,name,note,keys){
    const ids=new Set();
    for(const k of keys){
      const group=map.get(k);
      if(!group)continue;
      for(const i of group.ids){
        ids.add(i);
        add(i,group.type+' · '+group.name);
      }
    }
    if(ids.size)shelves.push({key,name,note,ids:[...ids]});
  }
  combine('styles','Yacht, soft rock & AOR','Tracks with at least one of these three genre descriptions, including later releases and edits.',['g-yacht rock','g-soft rock','g-aor']);
  combine('gliding','Yacht Rock & Soul Gliding','The whole archive tag, including its soul side. No tempo or energy cut-off.',['t-Yacht Rock & Soul Gliding']);
  combine('near','Related sounds','Follow the softer side into city pop, quiet storm, blue-eyed soul and sophisti-pop.',['g-city pop','g-quiet storm','g-blue-eyed soul','g-sophisti-pop']);
  const connections=soundLinks(lib,hand,[...new Set([...hand,...original])]);
  for(const e of connections){pairs.set(e.j,e);add(e.j,e.why)}
  if(connections.length)shelves.push({key:'links',name:'Shared credits & songs',note:'The song on the left is your starting point. Compare the pair to see the credited roles or song connection.',ids:connections.map(e=>e.j)});
  // Mix the different routes into the first page, counting each playback ID only once.
  const all=new Set(),pools=shelves.map(o=>o.ids);
  for(let n=0;all.size<reasons.size;n++){
    let more=false;
    for(const pool of pools)if(n<pool.length){all.add(pool[n]);more=true}
    if(!more)break;
  }
  shelves.unshift({key:'all',name:'All connections',ids:[...all],
    note:'The shelves overlap. Each track appears once here, with its connection to the collection.'});
  return {reasons,pairs,original:original.length,total:all.size};
}

// Cross the current boundary from any recording or six-song selection.
// Give concrete reasons and keep the relationship in the archive trail.
function soundExits(lib,X,anchors,exclude){
  const model=wikiSelector(),taken=new Set(exclude.map(i=>model.records[i].song));
  const hits=[],leads=new Set(),anchorsSet=new Set(anchors.map(i=>model.records[i].lead));
  function offer(i,j,why,credit){
    if(!lib.byTrack[j]||!isSp(DATA[j])||taken.has(model.records[j].song)||leads.has(model.records[j].lead)||anchorsSet.has(model.records[j].lead))return false;
    hits.push({i,j,why,credit});leads.add(model.records[j].lead);taken.add(model.records[j].song);return true;
  }
  for(const e of soundLinks(lib,anchors,exclude)){
    offer(e.i,e.j,e.why,true);
    if(hits.length>=2)break;
  }
  const options=[];
  for(const i of anchors){
    const seen=new Set(),left=lib.byTrack[i];
    if(!left)continue;
    for(const common of left){
      if(!['p','g','t'].includes(common.k)||common.ids.length>1600)continue;
      for(const j of common.ids){
        if(seen.has(j)||taken.has(model.records[j].song)||anchorsSet.has(model.records[j].lead))continue;
        seen.add(j);
        const matches=[...lib.byTrack[j]].filter(x=>left.has(x));
        const list=matches.find(x=>x.k==='p'&&x.ids.length<350);
        const genre=matches.filter(x=>x.k==='g').sort((a,b)=>a.ids.length-b.ids.length)[0];
        const mood=matches.find(x=>x.k==='m'),tag=matches.find(x=>x.k==='t'&&x.ids.length<1200);
        const cues=[list?'On '+list.name:'',genre?.name,mood?.name,tag?.name].filter(Boolean);
        if(cues.length<2)continue;
        const score=(list?4:0)+(genre?4:0)+(mood?3:0)+(tag?2:0)+model.sound(i,j);
        options.push({i,j,why:DATA[i].t+' → '+cues.slice(0,3).join(' · '),score});
      }
    }
  }
  for(const e of options.sort((a,b)=>b.score-a.score||a.j-b.j)){
    offer(e.i,e.j,e.why,false);
    if(hits.length>=4)break;
  }
  if(!hits.length)return '';
  return '<div class="sj-exits"><small>Elsewhere in the archive</small><ul>'+hits.map(({i,j,why,credit})=>
    '<li data-route-kind="'+(credit?'Credits &amp; songs':'Filed together')+'" data-route-from="'+i+'" data-route-to="'+j+'" data-route-why="'+E(why)+'">'+
      X.cover(j,42)+'<div>'+X.track(j)+' · '+X.artist(j)+'<p>'+E(why)+'</p>'+
      X.jump('links',trackRef(DATA[i],i)+'~'+trackRef(DATA[j],j),'Compare')+
      X.jump('browse','sounds~from~'+trackRef(DATA[j],j),'Continue →')+'</div>'+X.play(j)+X.pick(j)+'</li>').join('')+'</ul></div>';
}
