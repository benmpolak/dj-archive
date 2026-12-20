/* Authored listening notes describe a proposed order. The index works both
   ways and only resolves exact recordings that still exist in this collection. */
var wikiPairs, wikiBySong;
function wikiEar(i) {
  if (!wikiPairs) {
    wikiPairs=[]; wikiBySong=new Map();
    const seen=new Set(), si=sidIndex();
    for (const [a,b,title,note] of [...wikiPairList,...wikiTurns]) {
      const left=si[a],right=si[b],key=[a,b].sort().join(':');
      if (!DATA[left] || !DATA[right] || left===right || seen.has(key)) continue;
      seen.add(key); wikiPairs.push({left,right,title,note,key});
      for (const [from,to] of [[left,right],[right,left]]) {
        if(!wikiBySong.has(from)) wikiBySong.set(from,[]);
        wikiBySong.get(from).push({to,note:from===left?note:'Try '+primary(DATA[left])+' first. '+note});
      }
    }
  }
  return wikiBySong.get(i)||[];
}
labViews.ear = function(host, seed,s,X) {
  const t=DATA[seed], genre=x=>String(x.g||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
  const seedTags=genre(t), pls=new Set(plOf(t).map(x=>x[0])), fav=new Set(X.read('favourites'));
  wikiEar(seed);
  function affinity(i) {
    const r=DATA[i], cues=[];
    if(i===seed) return {w:1000,why:'Featuring '+t.t};
    const shared=names(r.a).find(n=>names(t.a).includes(n));
    if(shared) cues.push([50,'More by '+shared]);
    const same=plOf(r).find(x=>pls.has(x[0]));
    if(same) cues.push([10+100/(plSize(same[0])+10),'Both on '+same[0]]);
    const g=genre(r).find(x=>seedTags.includes(x));
    if(g) cues.push([9,'Both filed as '+g]);
    const c=(r.c||[]).find(x=>(t.c||[]).includes(x));
    if(c) cues.push([5,'Both in '+c]);
    if(t.vb && t.vb===r.vb) cues.push([3,'Both tagged '+t.vb]);
    if(t.fp && t.fp===r.fp) cues.push([8,'First played in '+ym(t.fp)]);
    if(t.era && t.era===r.era) cues.push([2,'Both from '+t.era]);
    return {w:cues.reduce((sum,x)=>sum+x[0],0),why:cues.sort((a,b)=>b[0]-a[0])[0]?.[1]||''};
  }
  const ranked=wikiPairs.map(p=>{
    const a=affinity(p.left), b=affinity(p.right);
    const match=a.w>=b.w?p.left:p.right, best=a.w>=b.w?a:b;
    return {...p,rank:Math.max(a.w,b.w)+Math.min(a.w,b.w)/3,match,why:best.why};
  }).sort((a,b)=>b.rank-a.rank);
  const target=trackIdx(s.v.split('~')[1]||'');
  const state=s.earState||(s.earState={filter:'all',pos:Math.max(0,ranked.findIndex(p=>p.left===seed&&p.right===target))});
  const crates=[...new Set(ranked.flatMap(p=>[p.left,p.right].flatMap(i=>DATA[i].c||[])))].sort();
  host.innerHTML='<div class="we-head"><div><h1>By ear</h1><p>'+ranked.length+' hand-picked pairings. Try the two records in order and listen for the change.</p></div><select aria-label="Filter pairings"><option value="all">Closest to '+E(t.t)+'</option><option value="star">Favourites</option>'+crates.map(c=>'<option value="'+E(c)+'">'+E(c)+'</option>').join('')+'</select></div><div class="we-show"></div>';
  const root=$('.we-show',host),filter=$('select',host);
  filter.value=state.filter;
  const bpm=i=>DATA[i].tp>0?bpmTxt(DATA[i])+' BPM':'';
  const key=(i,label,reason)=>'<div class="we-deck" data-route-why="'+E(reason)+'"><div class="wk-kicker">'+label+'</div><a data-go="track" data-v="'+E(trackRef(DATA[i],i))+'" href="'+E(pageUrl({t:'track',v:trackRef(DATA[i],i)}))+'" aria-label="'+E(DATA[i].t)+'">'+X.cover(i,245)+'</a><h3>'+X.link('wiki',i,DATA[i].t)+'</h3><div>'+X.artist(i)+'</div><div class="we-row">'+X.play(i)+X.pick(i)+'<small>'+E(bpm(i))+'</small></div></div>';
  let rows,pair;
  function draw(){
    rows=ranked.filter(p=>state.filter==='all'||(state.filter==='star'?fav.has(p.key):[p.left,p.right].some(i=>DATA[i].c?.includes(state.filter))));
    if(!rows.length) {s.routeTitle='By ear';root.innerHTML='<p>No favourites yet. Use ☆ on a pairing to keep it here.</p><button class="wk-button" data-we="all">All pairings</button>';return;}
    state.pos=(state.pos+rows.length)%rows.length;
    pair=rows[state.pos];
    s.routeTitle=pair.title;s.earPair=[pair.left,pair.right];
    const {left,right,title,note,match,why,key:id}=pair;
    const starred=fav.has(id);
    const context=why && match!==seed?'<p class="we-why">'+X.link('wiki',seed,t.t)+' ↔ '+X.link('wiki',match,DATA[match].t)+' · '+E(why)+'</p>':'';
    root.innerHTML='<div class="we-case">'+key(left,'01 · Start here',title+' · Before '+DATA[right].t)+'<div class="we-copy"><div class="we-row"><button class="wk-icon" data-we="prev" aria-label="Previous pairing">←</button><span>'+(state.pos+1)+' / '+rows.length+'</span><button class="wk-icon" data-we="next" aria-label="Next pairing">→</button><button class="wk-icon" aria-pressed="'+starred+'" data-we="star" aria-label="Favourite pairing">'+(starred?'★':'☆')+'</button></div>'+
      '<h2>'+E(title)+'</h2><p class="we-listen">'+E(note)+'</p><div class="we-row"><button class="wk-button primary" data-we="play">▶ Play both</button><button class="wk-button" data-we="pick">Pick both</button></div>'+
      '<div class="we-foot"><button class="wk-link" data-route-why="'+E(title+' · '+DATA[left].t+' → '+DATA[right].t)+'" data-we="route">Trace credits ↗</button><button class="wk-link" data-we="note">'+(X.notes(left).some(n=>n.to===right)?'Edit my link':'Add my link')+'</button></div>'+context+'</div>'+key(right,'02 · Follow with',title+' · After '+DATA[left].t)+'</div>'+
      '<div class="we-more"><h3>More pairings</h3><div>'+rows.map((p,j)=>'<button data-we="show" data-we-idx="'+j+'" aria-pressed="'+(p===pair)+'">'+X.cover(p.left,46)+X.cover(p.right,46)+'<span>'+E(p.title)+'<small>'+E(primary(DATA[p.left]))+' → '+E(primary(DATA[p.right]))+'</small></span></button>').join('')+'</div></div>';
  }
  filter.onchange=()=>{state.pos=0;state.filter=filter.value;draw();};
  root.onclick=ev=>{
    const b=ev.target.closest('[data-we]');if(!b)return;
    const a=b.dataset.we;
    if(a==='all'){state.filter=filter.value='all';state.pos=0;draw();return;}
    if(a==='next'||a==='prev'||a==='show'){
      state.pos=a==='show'?+b.dataset.weIdx:state.pos+(a==='next'?1:-1);
      draw();
      if(a==='show') root.scrollIntoView({block:'start'});
      else $('[data-we="'+a+'"]',root).focus({preventScroll:true});
    }
    if(a==='star'){if(fav.has(pair.key))fav.delete(pair.key);else fav.add(pair.key);X.save('favourites',[...fav]);draw();}
    if(a==='play')playQueue([DATA[pair.left].sid,DATA[pair.right].sid],0);
    if(a==='pick'){X.collect([pair.left,pair.right]);b.textContent='Picked ✓';}
    if(a==='route') X.open('links',pair.left,{to:pair.right});
    if(a==='note') X.connect(pair.left,pair.right);
  };
  draw();
  return X.onLinks(draw);
};
