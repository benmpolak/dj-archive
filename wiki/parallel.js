/* Two independent timelines. A sleeve date can be a reissue, and the first
   observed Spotify play need not be the first time a listener heard the song. */
labViews.parallel = function (host, seed, s, X) {
  const geo=wikiLocationIndex();
  const key=i=>trackKey(DATA[i]);
  const logged=t=>+t.fp%100>=1 && +t.fp%100<=12 ? Math.floor(+t.fp/100) : 0;
  const years={release:new Map(),first:new Map()};
  DATA.forEach((t,i)=>{
    if(!wikiPanelTrack(t))return;
    for(const [mode,y] of [['release',yr(t)],['first',logged(t)]]){
      // A stray 1905 value on Kings of Tomorrow’s Finally is a date error.
      if(!(y>1900 && y<3000) || (y===1905 && /^Kings Of Tomorrow$/i.test(t.a) && /^Finally/i.test(t.t)))continue;
      const by=years[mode];
      if(!by.has(y))by.set(y,[]);
      by.get(y).push(i);
    }
  });
  const arg=/^(first-)?(\d{4})$/.exec(s.v);
  const start=(s.v!=='all' && !arg && DATA[seed] && wikiPanelTrack(DATA[seed]))?seed:-1;
  const startPin=geo.get(start)?.[0];
  const startYear=yr(DATA[start]);
  const byPlay=arg?.[1] || (!s.o?.year && start>=0 && !years.release.has(startYear) && logged(DATA[start]));
  const state=s.parallelState||(s.parallelState={
    mode:byPlay?'first':'release',layer:startPin?.group.kind||'artist',cities:false,
    year:+s.o?.year||+arg?.[2]||(byPlay?logged(DATA[start]):startYear)||1976, chosen:[], anchor:start
  });
  const el=q=>host.querySelector(q);
  const b=(action,text,cls='wk-button',label='')=>'<button type="button" class="'+cls+'" data-pu="'+action+'"'+(label?' aria-label="'+E(label)+'"':'')+'>'+text+'</button>';
  const pair=(name,a,z)=>'<div class="pu-pair" role="group" aria-label="'+name+'">'+b(...a)+b(...z)+'</div>';
  const options=(list,selected)=>list.map(([v,name])=>'<option value="'+E(v)+'"'+(selected===v?' selected':'')+'>'+E(name)+'</option>').join('');
  const unique=items=>new Set(items.map(key)).size;
  const byName=(a,z)=>a.name.localeCompare(z.name);
  const random=list=>list[Math.floor(Math.random()*list.length)];
  const first=()=>state.mode==='first';
  let axis=[], places=[], route=[];
  host.innerHTML='<header class="pu-head"><h1>Parallel Universes</h1>'+
    pair('Timeline',['release','Release year'],['first','First play'])+'</header>'+
    '<div class="pu-time"><div class="pu-number">'+b('previous','‹','wk-icon','Previous year')+
    '<label><span></span><select aria-label="Choose a year"></select></label>'+b('next','›','wk-icon','Next year')+'</div>'+
    '<div class="pu-strip"><div class="pu-bars" aria-hidden="true"></div><input aria-label="Scrub through years" type="range" min="0" step="1"><div class="pu-decades"></div></div></div>'+
    '<div class="pu-summary" role="status"></div><div class="pu-tools">'+
    pair('Geography',['artist','Artist origins'],['session','Recorded in'])+
    pair('Compare places',['country','Countries'],['city','Cities'])+
    '<div class="pu-random">'+b('shuffle','Shuffle places')+b('surprise','Surprise year ↗')+'</div>'+'</div><div class="pu-map" role="group" aria-label="Jump to a place"></div><div class="pu-board"></div><div class="pu-after"></div>';
  function timeline(){
    const map=years[state.mode];
    axis=Array.from(map.keys()).sort((a,z)=>a-z);
    if(!axis.length)return;
    if(!map.has(state.year))state.year=axis.reduce((a,y)=>Math.abs(y-state.year)<Math.abs(a-state.year)?y:a);
    const counts=axis.map(y=>unique(map.get(y))), peak=Math.max(...counts);
    el('.pu-bars').innerHTML=axis.map((y,n)=>'<i style="height:'+Math.max(6,Math.round(100*Math.sqrt(counts[n]/peak)))+'%"></i>').join('');
    el('.pu-strip input').max=axis.length-1;
    el('.pu-number select').innerHTML=options(axis.map(y=>[y,y]),state.year);
    const decades=[...new Set(axis.map(y=>y-y%10))];
    el('.pu-decades').innerHTML=decades.map(d=>b('decade-'+d,d+'s')).join('');
  }
  function showYear(){
    const y=state.year, n=axis.indexOf(y), rows=years[state.mode].get(y)||[];
    el('.pu-number span').textContent=y;
    el('.pu-number select').value=y;
    el('.pu-strip input').value=n;
    el('.pu-strip input').setAttribute('aria-valuetext',String(y));
    el('[data-pu=previous]').disabled=n<=0;
    el('[data-pu=next]').disabled=n>=axis.length-1;
    el('.pu-bars').querySelectorAll('i').forEach((i,j)=>i.classList.toggle('on',j===n));
    const pressed=[state.mode,state.layer,state.cities?'city':'country','decade-'+(y-y%10)];
    host.querySelectorAll('.pu-pair button,.pu-decades button').forEach(btn=>btn.setAttribute('aria-pressed',pressed.includes(btn.dataset.pu)));
    const table=new Map(), located=[];
    for(const i of rows){
      const k=key(i);
      for(const {p,group:g} of geo.get(i)||[]){
        if(g.kind!==state.layer || (state.cities && g.broad))continue;
        const id=state.cities?p.key:p.country;
        if(!table.has(id))table.set(id,{id,name:state.cities?p.name:p.country,items:new Map()});
        const map=table.get(id).items, old=map.get(k);
        if(!old || (old.g.broad&&!g.broad) || (old.g.scope!=='track'&&g.scope==='track'))map.set(k,{i,p,g,k});
        located.push(i);
      }
    }
    const score=r=>r.i===state.anchor?1e8:(+DATA[r.i].pc||0)*10+(isSp(DATA[r.i])?2:0)+Number(!!DATA[r.i].vy);
    places=[...table.values()].map(p=>{
      p.items=[...p.items.values()].sort((a,z)=>score(z)-score(a)||a.i-z.i);
      return p;
    }).sort((a,z)=>score(z.items[0])-score(a.items[0]) || z.items.length-a.items.length || byName(a,z));
    const total=unique(rows);
    const unplaced=state.anchor>=0 && !located.includes(state.anchor);
    el('.pu-summary').innerHTML=X.jump(first()?'lyear':'year',String(y),plural(total,'track')+(first()?' first played in ':' released in ')+y)+
      ' · '+fmt(unique(located))+' with '+(state.layer==='session'?'recording':'artist origin')+' evidence across '+
      (state.cities?plural(places.length,'city','cities'):plural(places.length,'country','countries'))+
      '<small>'+(first()?'First logged Spotify play. Play counts span your whole history.':'Archive release years can include reissues. Recording dates may differ.')+'</small>'+
      (unplaced?'<small>'+X.track(state.anchor)+' has no matching place on this timeline. '+X.link('dig',state.anchor,'Dig into the record →')+'</small>':'');
    choose(false);
  }
  // Choose one recording per place. Prefer three different artists and countries
  // even when the listener's most played songs are all from the same city.
  function choose(shuffle){
    const next=[], seen=new Set(), acts=new Set(), countries=new Set();
    function add(p,item){
      if(!item || !p || next.length>=3)return;
      next.push({id:p.id,i:item.i});
      seen.add(item.k);acts.add(norm(primary(DATA[item.i])));countries.add(item.p.country);
    }
    if(!shuffle) for(const old of state.chosen){
      const p=places.find(v=>v.id===old.id);
      add(p,p?.items.find(r=>r.i===old.i));
    }
    while(next.length<3){
      const pool=places.filter(p=>!next.some(v=>v.id===p.id)).map(p=>{
        const usable=p.items.filter(r=>!seen.has(r.k));
        const other=usable.filter(r=>!acts.has(norm(primary(DATA[r.i]))));
        return {p,items:other.length?other:usable};
      }).filter(a=>a.items.length);
      if(!pool.length)break;
      const fresh=pool.filter(a=>!countries.has(a.items[0].p.country));
      const candidates=fresh.length?fresh:pool;
      const old=state.chosen[next.length];
      const others=candidates.filter(a=>a.p.id!==old?.id);
      const chosen=shuffle?random(others.length ? others : candidates):candidates[0];
      const alt=chosen.items.filter(r=>r.i!==old?.i);
      add(chosen.p,shuffle?random(alt.length?alt:chosen.items):chosen.items[0]);
    }
    state.chosen=next;
    board();
  }
  function panel(sel,n){
    const place=places.find(p=>p.id===sel.id), rows=place.items;
    const j=rows.findIndex(r=>r.i===sel.i), {i,p,g}=rows[j], t=DATA[i];
    const kind=g.kind==='artist'?'Artist origin':g.scope==='track'?'Track recorded':'Album sessions';
    const area=state.cities?p.country:p.name;
    const label=g.kind==='artist'?g.name+' · '+g.label:g.label;
    const pick=places.slice().sort(byName).map(a=>[a.id,a.name+(state.cities?' · '+a.items[0].p.country:'')+' ('+a.items.length+')']);
    const tag=String(t.g||'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,2).join(' / ');
    const listen=logged(t)?'First play '+X.jump('lyear',String(logged(t)),ym(t.fp)):'No first play logged';
    const target=t.al?{t:'record',v:recordId(t)}:{t:'track',v:trackRef(t,i)};
    const jacket='<a href="'+E(pageUrl(target))+'" data-go="'+target.t+'" data-v="'+E(target.v)+'" aria-label="Open '+E(t.al||t.t)+'">'+X.cover(i,300)+'</a>';
    const ref=X.jump('globe',(state.cities?'city/':'country/')+p.key,'Explore '+place.name+' →');
    const why=(first()?'First played in ':'Released in ')+state.year+' · '+(g.kind==='session'?'Recording link':'Artist origin')+' · '+place.name;
    return '<section class="pu-panel" data-route-kind="Parallel Universes" data-route-why="'+E(why)+'" data-column="'+n+'" aria-label="'+E(place.name)+'" data-sid="'+E(t.sid)+'">'+
      '<div class="pu-place"><span>0'+(n+1)+'</span><select aria-label="Place '+(n+1)+'" data-place="'+n+'">'+options(pick,sel.id)+'</select></div>'+
      '<div class="pu-visual"><div class="pu-jacket">'+jacket+'</div>'+
      '<div class="pu-transport">'+X.play(i)+X.pick(i)+'</div></div>'+
      '<div class="pu-caption"><div class="wk-kicker">'+E(tag||t.vb||area)+'</div><h2>'+X.artist(i)+'</h2><div class="pu-title">'+X.track(i)+'</div>'+
      '<div class="pu-album">'+(t.al?X.record(i)+' · ':'')+(yr(t)?X.jump('year',String(yr(t)),String(yr(t))):'Release year unknown')+'</div></div>'+
      '<div class="pu-memory">'+listen+' · '+(t.pc?plural(t.pc,'play')+' all time':'No plays logged')+(t.vy?' · Vinyl':'')+'</div>'+
      '<div class="pu-credit"><span>'+kind+' · '+E(area)+'</span><a target="_blank" rel="noopener noreferrer" href="'+E(g.url)+'">'+E(label)+' ↗</a></div>'+
      '<div class="pu-links">'+ref+X.link('dig',i,'Dig into this track')+X.link('surf',i,'Follow the music ↗')+'</div>'+
      (rows.length>1?'<div class="pu-turn">'+b('prev-'+n,'←','wk-icon','Previous track in '+place.name)+
        '<select data-song="'+n+'" aria-label="Track in '+E(place.name)+'">'+options(rows.map((r,k)=>[r.i,(k+1)+' / '+rows.length+' · '+primary(DATA[r.i])+' - '+DATA[r.i].t]),i)+'</select>'+
        b('next-'+n,'→','wk-icon','Next track in '+place.name)+'</div>':'')+'</section>';
  }
  // A shared playlist or first-play month is about the listener’s history.
  // Never infer that two players worked together or heard one another.
  function commonStory(){
    const dated=new Map(), lists=new Map();
    function group(map,label,i){
      if(!map.has(label))map.set(label,new Set());
      map.get(label).add(i);
    }
    for(const i of route){
      const t=DATA[i];
      if(logged(t))group(dated,+t.fp,i);
      for(const [name] of plOf(t))if(name)group(lists,name,i);
    }
    function lead(map){
      return [...map].filter(pair=>pair[1].size>=2).sort((a,b)=>b[1].size-a[1].size)[0];
    }
    const month=lead(dated), list=lead(lists), fact=month||list;
    if(!fact)return '';
    const [label,ids]=fact;
    const titles=[...ids].map(i=>X.track(i));
    const names=titles.slice(0,-1).join(', ')+' and '+titles[titles.length-1];
    return '<p class="pu-story"><span class="wk-kicker">In your collection</span> '+
      names+(month?' first appear in your listening history in '+X.jump('lyear',String(Math.floor(label/100)),ym(label)):
      ' share a playlist, '+X.jump('playlist',label,label))+'.</p>';
  }
  function board(){
    const n=state.chosen.length;
    route=[...new Map(state.chosen.map(v=>[key(v.i),v.i])).values()];
    el('[data-pu=shuffle]').disabled=places.length<=n&&places.every(p=>p.items.length<=1);
    el('.pu-map').innerHTML=n<2?'':state.chosen.map((a,j)=>{
      const place=places.find(p=>p.id===a.id);
      return b('jump-'+j,'<span>'+E(place.name)+'</span>'+E(primary(DATA[a.i])),'pu-hop');
    }).join('');
    el('.pu-board').innerHTML=n?state.chosen.map(panel).join(''):
      '<div class="pu-empty">No matching '+(state.layer==='session'?'sessions':'artist origins')+' for '+state.year+'. '+
        (state.cities||state.layer==='session'?b('reset','Show all artist origins'):b('surprise','Try a different year'))+'</div>';
    const queue=route.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid);
    const dates=route.map(i=>first()?yr(DATA[i]):logged(DATA[i])).filter(Boolean);
    const lo=Math.min(...dates), hi=Math.max(...dates);
    const note=lo<hi && dates.length===route.length?(first()?'These releases span '+lo+' to '+hi+'.':'First logged plays span '+lo+' to '+hi+'.'):'';
    el('.pu-after').innerHTML=n?commonStory()+'<div class="pu-mix"><div><div class="wk-kicker">'+(first()?'First plays':'Releases')+' / '+state.year+'</div><h2>'+plural(route.length,'track')+' for a set</h2>'+note+'</div>'+
      '<div class="pu-actions">'+(queue.length?'<button type="button" class="wk-button rf-play" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+'</button>':'')+
      b('pick','Pick '+route.length)+b('studio','Set studio →','wk-button primary')+'</div></div>'+
      '<p class="pu-foot">A shared year can link entirely different scenes. Artist origins describe the people credited on a track. Recording credits describe a track or an album session. Open the source on each sleeve for details.</p>':'';
    markPlaying();
  }
  function remember(){
    if(current!==s)return;
    if(state.anchor<0)s.v=(first()?'first-':'')+state.year;
    fixUrl({rf:{pos,e:s}});
    doc.title='Parallel Universes · '+state.year+' · DJ Archive';
  }
  function year(value){
    if(!axis.includes(value))return;
    state.year=value;state.anchor=-1;state.chosen=[];showYear();remember();
  }
  function handle(event){
    const node=event.target.closest('[data-pu]');
    if(!node)return;
    const [action,num]=node.dataset.pu.split('-'), n=+num;
    const sel=state.chosen[n], index=axis.indexOf(state.year);
    if(action==='jump'){
      const target=el('[data-column="'+n+'"]');
      target.scrollIntoView({block:'start'});
      target.querySelector('select').focus({preventScroll:true});return;
    }
    if(action==='studio'){X.open('studio',-1,{source:'route',route:route.map(key)});return;}
    if(action==='pick'){X.collect(route);node.textContent='Picked ✓';return;}
    if(action==='shuffle'){state.anchor=-1;choose(true);}
    if(action==='surprise'){
      const matches=axis.filter(y=>{
        const ids=new Set();
        if(y===state.year)return false;
        for(const i of years[state.mode].get(y)){
          for(const {group:g,p} of geo.get(i)||[]){
            if(g.kind===state.layer && (!state.cities||!g.broad))ids.add(state.cities?p.key:p.country);
          }
          if(ids.size>=3)return true;
        }
        return false;
      });
      if(matches.length){year(random(matches));choose(true);}
      else toast('No other year has three places with these filters.');
    }
    if((action==='previous'||action==='next') && !sel){year(axis[index+(action==='previous'?-1:1)]);return;}
    if(action==='decade'){year(axis.find(y=>y>=n));return;}
    if(action==='release'||action==='first'){
      if(action===state.mode)return;
      const focus=DATA[route[0]], other=action==='first'?logged(focus||{}):yr(focus);
      state[state.mode+'Year']=state.year;
      state.mode=action;state.anchor=-1;
      state.year=state[action+'Year']||other||(first()?Math.max(...years.first.keys()):1976);
      state.chosen=[];timeline();showYear();
    }
    if(['city','country','artist','session','reset'].includes(action)){
      if(action==='city'||action==='country')state.cities=action==='city';
      else state.layer=action==='session'?'session':'artist';
      if(action==='reset')state.cities=false;
      state.chosen=[];showYear();
    }
    if(sel && (action==='next'||action==='prev')){
      const rows=places.find(p=>p.id===sel.id).items, j=rows.findIndex(r=>r.i===sel.i);
      sel.i=rows[(j+rows.length+(action==='next'?1:-1))%rows.length].i;
      board();
    }
    if(!node.isConnected)(el('[data-pu="'+node.dataset.pu+'"]')||el('[data-pu=artist]')).focus({preventScroll:true});
    remember();
  }
  host.addEventListener('click',handle);
  host.addEventListener('change',e=>{
    const v=e.target, {place,song}=v.dataset;
    if(v===el('.pu-number select'))year(+v.value);
    else if(place!==undefined){
      const old=state.chosen.findIndex(a=>a.id===v.value);
      if(old>=0)[state.chosen[old],state.chosen[+place]]=[state.chosen[+place],state.chosen[old]];
      else state.chosen[+place]={id:v.value,i:places.find(p=>p.id===v.value).items[0].i};
      board();el('[data-place="'+place+'"]').focus({preventScroll:true});
    } else if(song!==undefined){
      state.chosen[+song].i=+v.value;
      board();el('[data-song="'+song+'"]').focus({preventScroll:true});
    } else return;
    remember();
  });
  const slider=el('.pu-strip input');
  slider.oninput=()=>year(axis[+slider.value]);
  timeline();showYear();
};
