/* Connections use the credited names, sleeves and playlists in the archive.
   Proximity alone never creates a collaboration. */
function wikiNetwork(root, place, pins, layer, own, X, move) {
  const fold=x=>String(x).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').trim();
  const state=own.people || (own.people={});
  const big=place.name===place.country;
  if(state.where!==place.key || state.layer!==layer){
    Object.assign(state,{where:place.key,layer,country:big||!!own.countries,at:0,needle:'',who:'',mode:own.openSessions?'sessions':'origins'});
    own.openSessions=false;
  }
  const act=(name,text,cls='wk-button',extra='')=>'<button type="button" class="'+cls+'" data-net="'+name+'" '+extra+'>'+text+'</button>';
  const local=pins.filter(p=>p.country===place.country);
  const total=wikiPlaceScope(local), town=big?total:wikiPlaceScope([place]);
  const source=g=>'<a class="wn-source" rel="noreferrer" target="_blank" href="'+E(g.url)+'">'+E(g.label)+' ↗</a>';
  const useArea=layer==='area';
  let useSessions,subject;
  // Keep evidence with the exact track even when several releases or
  // origins for the same name have been merged into one network node.
  const proof=(a,i)=>a.proofs.get(i)||a;
  const why=(a,i)=>{const {p,g}=proof(a,i);return wikiPlaceWhy(p,g);};
  const track=(a,i,kind='wiki',title=DATA[i].t)=>wikiPlaceLink(X.link(kind,i,title),why(a,i));
  const canOpen=a=>!!(norm(a)&&artistIndex()[norm(a)]?.length&&!['Ice','Hanna','Omni'].includes(a));
  function portal(a,text){
    return wikiPlaceLink(a.record?X.record(a.i):canOpen(a.name)?X.jump('artist',a.name,text||a.name):X.link('wiki',a.i,text||a.name),why(a,a.i));
  }
  function groupsFor(country){
    const byName=new Map();
    for(const p of country?local:[place])for(const g of p.groups){
      if(g.kind!==(useArea?'area':useSessions?'session':'artist'))continue;
      const id=useSessions?slvKey(DATA[g.ids[0]]):fold(g.name)+(['Ice','Hanna','Omni'].includes(g.name)?g.url:'');
      if(!byName.has(id))byName.set(id,{name:g.name||DATA[g.ids[0]].t,id,record:useSessions,p,g,items:new Set(),proofs:new Map()});
      const a=byName.get(id);
      for(const i of g.ids){
        a.items.add(i);
        if(!a.proofs.has(i)||g.scope==='track')a.proofs.set(i,{p,g});
      }
    }
    const list=Array.from(byName.values());
    for(const a of list){
      const seen=new Set();
      a.ids=[...a.items].sort((i,j)=>(+isSp(DATA[j]) - +isSp(DATA[i]))*100000+(DATA[j].pc||0)-(DATA[i].pc||0)).filter(i=>{
        const k=trackKey(DATA[i]);if(seen.has(k))return false;seen.add(k);return true;
      });
      a.i=a.ids.find(i=>norm(primary(DATA[i]))===norm(a.name)&&isSp(DATA[i]))??a.ids[0];a.score=a.ids.reduce((n,i)=>n+(DATA[i].pc||0),0);
      Object.assign(a,proof(a,a.i));
      a.tags=fold([a.name,a.p.name,...a.ids.flatMap(i=>[DATA[i].al,DATA[i].t])].join(' '));
    }
    return list.sort((a,b)=>b.score-a.score||b.ids.length-a.ids.length||a.name.localeCompare(b.name));
  }
  const lists=new Map();
  function portrait(a,px){
    return X.cover(a.i,px).replace(/data-initial="[^"]*"/,'data-initial="'+E(a.name.charAt(0))+'"').replace(/^(<span .*?>).*?<\/span>$/,'$1'+E(a.name.charAt(0))+'</span>');
  }
  const small=matchMedia('(max-width:600px)');
  const size=()=>small.matches?6:8;
  function scope(){
    const key=(state.country?'all/':'place/')+(useSessions?'sessions':'artists');
    if(!lists.has(key))lists.set(key,groupsFor(state.country));
    return lists.get(key);
  }
  const territory=()=>state.country?place.country:place.name;
  const cred=(a,b)=>{
    const direct=a.ids.find(i=>b.items.has(i));
    if(direct!=null)return {w:5,why:'Both on '+DATA[direct].t,i:direct};
    const common=(left,right)=>{for(const x of left)if(right.has(x))return x;};
    const evidence=a=>{
      if(a.signals)return a.signals;
      const sets={artists:new Set(),labels:new Set(),lists:new Set()};
      for(const i of a.ids){
        const t=DATA[i],key=NOTES?.byTrack[i];
        for(const n of names(t.a))if(n!==a.name&&!/^various artists$/i.test(n))sets.artists.add(n);
        for(const l of (key && NOTES.labelOf[key])||[])if(l.name)sets.labels.add(l.name);
        for(const [n] of plOf(t))if(n&&plSize(n)<350)sets.lists.add(n);
      }
      return a.signals=sets;
    };
    const l=evidence(a), r=evidence(b);
    const person=common(l.artists,r.artists),label=common(l.labels,r.labels),playlist=common(l.lists,r.lists);
    if(person)return {w:4,why:'Shared credit · '+person};
    if(label)return {w:3,why:'Same label · '+label};
    if(playlist)return {w:2,why:'Your playlist · '+playlist};
    return {w:0,why:b.p.name};
  };
  function listeningStory(list){
    if(!list.length)return '';
    const rows=new Map(),lists=new Map(),byTrack=new Map();
    for(const a of list)for(const i of a.ids){
      const t=DATA[i],id=trackKey(t);
      if(!rows.has(id)){rows.set(id,i);byTrack.set(i,a);}
    }
    const ids=Array.from(rows.values());
    const history=ids.filter(i=>+DATA[i].fp>190000).sort((a,b)=>DATA[a].fp-DATA[b].fp);
    for(const i of ids)for(const [name,at] of plOf(DATA[i])){
      if(!name||plSize(name)>450)continue;
      if(!lists.has(name))lists.set(name,{name,tracks:new Set(),at:at});
      const l=lists.get(name);l.tracks.add(i);if(at&&(!l.at||l.at>at))l.at=at;
    }
    const latest=ids.filter(i=>+DATA[i].p1>0).sort((a,b)=>DATA[b].p1-DATA[a].p1);
    const bought=ids.filter(i=>DATA[i].vy&&+DATA[i].da>190000&&DATA[i].al).sort((a,b)=>DATA[b].da-DATA[a].da);
    const overlap=[...lists.values()].sort((a,b)=>b.tracks.size-a.tracks.size||plSize(a.name)-plSize(b.name))[0];
    const moments=[];
    const part=(k,v)=>moments.push('<section><small>'+E(k)+'</small><p>'+v+'</p></section>');
    if(history.length){
      const i=history[0],t=DATA[i];
      part('First logged · '+ym(t.fp),track(byTrack.get(i),i,'mine')+' by '+X.artist(i));
    }
    if(overlap && overlap.tracks.size>1){
      part('On your playlists',plural(overlap.tracks.size,'track')+' on '+X.jump('playlist',overlap.name,overlap.name));
    }else if(bought.length){
      const i=bought[0];part('On vinyl · added '+ym(DATA[i].da),X.record(i)+' by '+X.artist(i));
    }
    if(latest.length){
      const i=latest[0],t=DATA[i];
      part('Last 12 months',track(byTrack.get(i),i)+' · '+plural(t.p1,'play'));
    }else if(history.length>1){
      const last=history.slice().sort((a,b)=>DATA[b].lp-DATA[a].lp)[0];
      if(DATA[last].lp>DATA[history[0]].fp)part('Played in '+ym(DATA[last].lp),track(byTrack.get(last),last,'mine')+' by '+X.artist(last));
    }
    if(moments.length<2)return '';
    return '<div class="wn-memory" aria-label="Your listening history here">'+moments.join('')+'</div>';
  }
  let intro='';
  function mount(){
    if(own.countries)state.country=true;
    const region=territory(),counts=state.country?total:town;
    useSessions=layer==='session'||(layer==='both'&&(!counts.artists||(state.mode==='sessions'&&counts.sessions>0)));
    subject=useSessions?'record':useArea?'artist link':'artist';
    const split=layer==='both'&&counts.artists&&counts.sessions;
    const explanation=split?'<div class="wn-basis"><p>'+plural(counts.ids.length,'track')+' linked to '+E(region)+
      (counts.both?' · '+fmt(counts.both)+' in both groups':'')+'</p><div role="group" aria-label="How the tracks connect">'+
      act('origins','Artist origins · '+fmt(counts.artists),'wk-button','aria-pressed="'+!useSessions+'"')+
      act('sessions','Recording links · '+fmt(counts.sessions),'wk-button','aria-pressed="'+useSessions+'"')+'</div></div>':'';
    const list=scope(),unique=[...new Set(list.flatMap(a=>a.ids.map(i=>trackKey(DATA[i]))))];
    const locs=new Set(list.map(a=>a.p.name).filter(n=>n!==place.country));
    const available=list.length;
    const url=pageUrl({t:'globe',v:(state.country?'country/':'city/')+place.key+(useSessions&&layer==='both'?'~sessions':'')});
    const first=list[0],other=list.find(a=>a.p.name!==first.p.name)||list[1];
    const anchor=first?first.ids.slice().sort((i,j)=>(DATA[j].pc||0)-(DATA[i].pc||0))[0]:null;
    const lead=anchor==null?null:DATA[anchor];
    let story='',context='';
    if(lead){
      const person=useSessions?X.artist(anchor):portal(first);
      story=(useArea?'One link in your collection is ':useSessions?'One recording here is ':first.score?'Your most played artist here is ':'Start with ')+person+'. ';
      story+=track(first,anchor)+(lead.pc?' has '+plural(lead.pc,'logged play'):' is in your collection')+'. ';
      const related=list.slice(1,60).map(a=>({a,link:cred(first,a)})).filter(x=>x.link.w>0).sort((a,b)=>b.link.w-a.link.w)[0];
      if(related){
        const {a,link}=related;
        const detail=link.why.split(' · ').slice(1).join(' · ');
        const destination=useSessions?X.artist(a.i):portal(a);
        if(link.w===5)context='Hear '+person+' and '+destination+' together on '+track(first,link.i)+'.';
        if(link.w===4)context='Look for '+E(detail)+' in the credits here and on a record by '+destination+'.';
        if(link.w===3)context='The label '+E(detail)+' connects these records to '+destination+'.';
        if(link.w===2)context='Both '+person+' and '+destination+' are on your playlist '+X.jump('playlist',detail,detail)+'.';
      }else if(other){
        context='From there, try '+track(other,other.i)+' by '+X.artist(other.i)+'.';
      }
    }
    const proofLink=first?'<a class="wn-evidence" href="'+E(proof(first,anchor).g.url)+'" target="_blank" rel="noopener noreferrer">'+E(why(first,anchor))+' ↗</a>':'';
    intro=story+context+proofLink;
    root.innerHTML='<div class="wn-head"><div><div class="wk-kicker">'+(useArea?'Wider links':useSessions?'Recorded here':'Artist network')+'</div>'+
      '<h2 tabindex="-1">'+E(region)+'</h2></div><div class="wn-scope">'+(big?'':act('city',E(place.name),'wk-button','aria-pressed="'+!state.country+'"'))+
      act('country',E(place.country),'wk-button','aria-pressed="'+state.country+'"')+'</div></div>'+
      explanation+'<div class="wn-lede">'+intro+'</div><div class="wn-count">'+plural(available,subject)+(split?'':(' · '+plural(unique.length,'track')))+(state.country&&locs.size>1?' · '+plural(locs.size,'place'):'')+
      (layer==='both'||layer==='artist'?' · <a class="wn-source" href="'+E(url)+'" data-net="copy">Copy network link</a>':'')+'</div>'+
      listeningStory(list)+(available?'<div class="wn-stage"><div class="wn-visual"></div><div class="wn-directory"><input type="search" aria-label="Search this network" placeholder="Find an artist, track or record" autocomplete="off" value="'+E(state.needle)+'"><div class="wn-index"></div></div></div><div class="wn-detail"></div>':
      '<p>Only recording credits here so far. Choose Recorded here to explore those records.</p>');
    if(!available)return;
    const search=$('input',root);
    search.oninput=()=>{state.needle=search.value;state.at=0;state.who='';render();};
    search.onkeydown=ev=>{
      if(ev.key==='Enter'){ev.preventDefault();$('[data-net=focus]',root)?.click();}
      if(ev.key==='Escape'){ev.stopPropagation();search.value='';search.oninput();search.blur();}
    };
    render();
  }
  let shown=[],centre,ordered=[];
  function render(){
    const list=scope(), take=size();
    centre=list.find(a=>a.id===state.who);
    $('.wn-lede',root).innerHTML=centre?
      '<span class="wn-open">'+portal(centre,'Open '+centre.name+' ↗')+'</span> · '+source(centre.g)+'<br>'+
      'Start with '+track(centre,centre.i)+' · '+plural(centre.ids.length,'track')+' in your archive · '+track(centre,centre.i,'surf','Follow the music ↗'):intro;
    const memory=$('.wn-memory',root);if(memory)memory.hidden=!!centre;
    const q=fold(state.needle);
    ordered=list.filter(a=>a!==centre&&a.tags.includes(q)).map(a=>({a,link:centre?cred(centre,a):{w:0,why:a.p.name}}));
    if(centre)ordered.sort((a,b)=>b.link.w-a.link.w);
    if(q)ordered.sort((a,b)=>Number(fold(b.a.name).startsWith(q))-Number(fold(a.a.name).startsWith(q)));
    if(state.at>=ordered.length)state.at=0;
    shown=ordered.slice(state.at,state.at+take);
    const count=shown.length, region=territory(), visual=$('.wn-visual',root);
    const central=centre?act('all',portrait(centre,64)+'<strong>'+E(centre.name)+'</strong><small>All '+E(region)+'</small>','wn-centre wn-return'):
      '<div class="wn-centre"><strong>'+E(region)+'</strong><small>'+plural(ordered.length,subject)+'</small></div>';
    let lines='',nodes='';
    shown.forEach(({a,link},j)=>{
      const angle=2*Math.PI*j/count-Math.PI/2;
      const x=50+37*Math.cos(angle), y=49+37*Math.sin(angle);
      lines+='<line class="'+(link.w?'wn-lit':'')+'" x1="50" y1="49" x2="'+x+'" y2="'+y+'"/>';
      nodes+=act('focus',portrait(a,54)+'<span>'+E(a.name)+'</span>','wn-node'+(link.w?' wn-kin':''),'data-n="'+j+'" style="left:'+x+'%;top:'+y+'%" title="'+E(a.name+' · '+link.why)+'"');
    });
    if(!centre){
      const paths=[];
      for(let j=0;j<count;j++)for(let k=j+1;k<count;k++){
        const link=cred(shown[j].a,shown[k].a);
        if(!link.w)continue;
        const pt=i=>[50+37*Math.sin(2*Math.PI*i/count),49-37*Math.cos(2*Math.PI*i/count)];
        const [x,y]=pt(j), [u,v]=pt(k);
        paths.push({w:link.w,line:'<path class="wn-lit" opacity=".7" d="M'+x+' '+y+' Q'+(x+u+50)/3+' '+(y+v+49)/3+' '+u+' '+v+'"><title>'+E(shown[j].a.name+' · '+shown[k].a.name+' · '+link.why)+'</title></path>'});
      }
      lines+=paths.sort((a,b)=>b.w-a.w).slice(0,6).map(q=>q.line).join('');
    }
    visual.innerHTML='<div class="wn-graph"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="50" cy="49" rx="37" ry="37"/>'+lines+'</svg>'+central+nodes+'</div>'+
      '<div class="wn-legend">'+((centre?'':'Choose a sleeve. ')+(lines.includes('wn-lit')?'Gold lines link credits, labels or playlists. Dotted lines show a shared place.':'Explore the music in '+E(region)+'.'))+'</div>';
    const paging=act('prev','←','wk-icon','aria-label="Previous names" '+(!state.at?'disabled':''))+act('next','→','wk-icon','aria-label="Next names" '+(state.at+count>=ordered.length?'disabled':''));
    $('.wn-index',root).innerHTML='<div class="wn-page"><span aria-live="polite">'+(count?(state.at+1)+'–'+(state.at+count)+' of '+fmt(ordered.length):q?'No matches':'All names shown')+'</span>'+paging+'</div>'+
      (centre?'<div class="wn-selected">'+act('all','← '+E(region))+' '+portal(centre)+'</div>':'')+
      shown.map(({a,link},j)=>'<div class="wn-row">'+act('focus','<span>'+E(a.name)+'</span><small>'+E(link.w?link.why:(state.country&&a.p.name!==region?a.p.name+' · ':'')+plural(a.ids.length,'track'))+'</small>','wn-focus','data-n="'+j+'"')+
        '<span class="wn-door">'+(a.record?track(a,a.i,'wiki','Open ↗'):portal(a,'Open ↗'))+'</span></div>').join('')+
      (q&&!count?act('clear','Clear search'):'');
    const route=choices();
    $('.wn-detail',root).innerHTML=(centre?'<div class="wn-feature"><div><div class="wk-kicker">'+E(centre.p.name)+'</div><h3>'+portal(centre)+'</h3>'+source(centre.g)+'</div><div class="wn-tracks">'+
      centre.ids.slice(0,3).map(i=>'<div>'+X.play(i)+'<span>'+track(centre,i)+
        (proof(centre,i).g!==centre.g?'<small>'+source(proof(centre,i).g)+'</small>':'')+'</span>'+X.pick(i)+'</div>').join('')+'</div>'+
      (state.country&&centre.p.key!==place.key&&pins.some(p=>p.key===centre.p.key)?act('visit','Go to '+E(centre.p.name)):'')+'</div>':'')+
      (route.length?'<div class="wn-tools">'+act('studio','Build a set from '+plural(route.length,'track'),'wk-button primary')+act('pick','Pick these tracks')+'</div>':'');
  }
  function choices(){
    const keep=new Set();
    for(const a of [centre,...shown.map(o=>o.a)].filter(Boolean)){
      const i=a.ids.find(i=>![...keep].some(j=>trackKey(DATA[i])===trackKey(DATA[j])));
      if(i!=null)keep.add(i);
    }
    return [...keep];
  }
  root.onclick=ev=>{
    const b=ev.target.closest('[data-net]');if(!b)return;
    const k=b.dataset.net;
    if(k==='copy'&&navigator.clipboard){
      ev.preventDefault();
      navigator.clipboard.writeText(b.href).then(()=>{b.textContent='Link copied';},()=>{b.removeAttribute('data-net');b.textContent='Open network link';});
      return;
    }
    if(k==='city'&&own.countries){move(place.key);return;}
    if(k==='visit'){move(centre.p.key);return;}
    if(k==='pick'){X.collect(choices());b.textContent='Picked ✓';return;}
    if(k==='studio'){X.open('studio',-1,{source:'route',route:choices().map(wikiStudioKey)});return;}
    if(k==='next'||k==='prev'){state.at=Math.max(0,state.at+(k==='next'?size():-size()));render();$('.wn-page [data-net='+k+']:enabled',root)?.focus({preventScroll:true});return;}
    state.who=k==='focus'?shown[+b.dataset.n].a.id:'';
    if(k==='country'||k==='city')state.country=k==='country';
    if(k==='origins'||k==='sessions')state.mode=k;
    state.at=0;state.needle='';mount();
    const title=$('.wn-head h2',root);
    title.focus({preventScroll:true});
    if(k==='origins'||k==='sessions')$('[data-net="'+k+'"]',root)?.focus({preventScroll:true});
    else if(k==='focus'||k==='all'||k==='city'||k==='country')root.scrollIntoView({block:'start',behavior:'instant'});
  };
  mount();
}
