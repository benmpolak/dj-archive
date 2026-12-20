/* A musical diary. Playlist months, listening dates and artist-level trips
   deliberately stay separate. Each entry describes what we actually know. */
function wikiPanelTrack(t) {
  return t && !/^everton f\.c\./i.test(t.a) && !/paddington bear/i.test(t.t) &&
    !(/^daft punk(;|$)/i.test(t.a) && /^(one more time|around the world)$/i.test(t.t)) &&
    !(/^bill withers(;|$)/i.test(t.a) && /^lovely day - studio rio version$/i.test(t.t) && +t.lp>=202301);
}
// A period is a collection in its own right. Never use one artist's first
// archive entry to stand in for the music heard on a trip or during an era.
function wikiPeriod(section,key,X) {
  if(!key||!['Trips','Eras','Listening years'].includes(section))return null;
  const si=sidIndex(), rows=[];
  const scope={title:key,label:key,pane:'eras',rows,aside:'',key};
  const valid=i=>wikiPanelTrack(DATA[i])&&DATA[i].t&&primary(DATA[i]);
  const popular=(i,j)=>(DATA[j].pc||0)-(DATA[i].pc||0)||i-j;
  if(section==='Eras'){
    const ids=DATA.map((_,i)=>i).filter(i=>valid(i)&&DATA[i].era===key).sort(popular);
    if(!ids.length)return null;
    scope.intro='Tracks filed under this era, ordered by plays across your whole listening history.';
    for(const i of ids){
      const t=DATA[i];
      rows.push({i,why:[t.pc?plural(t.pc,'play'):'',t.da?'Added '+ym(t.da):''].filter(Boolean).join(' · ')});
    }
  }else if(section==='Listening years'){
    const year=window.ERASD?.[key];
    if(!year||!/^\d{4}$/.test(key))return null;
    scope.pane='listening';
    scope.title='On repeat in '+key;
    scope.intro='Your most played tracks in '+key+' that match the archive.';
    scope.aside=X.jump('lyear',key,'Read the '+key+' issue →');
    for(const entry of year.tracks||[]){
      const i=si[entry.sid];
      if(valid(i))rows.push({i,why:plural(entry.n,'play')+' in '+key});
    }
  }else{
    const trip=window.TRIPS?.items?.find(t=>t.s+'_'+t.e===key);
    if(!trip)return null;
    const local=new Map(X.read('trips').filter(a=>Array.isArray(a)&&typeof a[1]==='string'));
    scope.pane='trips';
    scope.label=dRange(trip.s,trip.e);
    scope.title=local.get(key)||scope.label;
    scope.aside=trip.arts.map(a=>X.jump('artist',a,a)).join('')+
      '<button type="button" class="wk-button" data-ab-rename>'+(local.has(key)?'Rename trip':'Name this trip')+'</button>';
    scope.rename=update=>wikiNameTrip(key,scope.label,local,X,update);
    // The day file contains just one highlight per day. Other recordings by
    // the featured artists are suggestions and have no claimed play date.
    const highlights=[];
    for(const [md,years] of Object.entries(OTD?.days||{}))for(const [y,sid,n] of years){
      const date=y+'-'+md,i=si[sid];
      if(date>=trip.s&&date<=trip.e&&valid(i))highlights.push({date,i,md,n});
    }
    const featured=new Map();
    for(const hit of highlights.sort((a,b)=>a.date.localeCompare(b.date))){
      if(!featured.has(hit.i))featured.set(hit.i,[]);
      featured.get(hit.i).push(dayLabel(hit.md)+' · '+plural(hit.n,'play'));
    }
    for(const [i,days] of featured)rows.push({i,why:days.join(' / ')});
    const seen=new Set(featured.keys());
    const bands=trip.arts.map(a=>(artistIndex()[norm(a)]||[]).filter(valid).sort(popular));
    for(let n=0;n<Math.max(0,...bands.map(ids=>ids.length));n++){
      for(const ids of bands){
        const i=ids[n];
        if(i==null||seen.has(i))continue;
        seen.add(i);
        rows.push({i,why:'More by a featured artist'});
      }
    }
    scope.intro=(local.has(key)?scope.label+' · ':'')+plural(trip.n,'play')+'. '+
      (highlights.length?'Dated tracks are daily highlights. Other tracks are suggestions by artists from this trip.':
        'No daily highlights available. These are suggestions by artists from this trip.');
  }
  return scope;
}
function wikiNameTrip(key,range,tripNames,X,done){
  const box=X.dialog('Name this trip','<form><label for="wm-trip">'+E(range)+'</label><input id="wm-trip" maxlength="80" autocomplete="off" value="'+E(tripNames.get(key)||'')+'"><p>Only saved in this browser. Leave blank to restore the dates.</p><button class="wk-button primary">Save name</button></form>');
  $('input',box).focus();
  $('form',box).onsubmit=ev=>{ev.preventDefault();const name=$('input',box).value.trim();if(name)tripNames.set(key,name);else tripNames.delete(key);X.save('trips',[...tripNames]);box.close();done();};
}
labViews.mine = function (host,seed,s,X) {
  const t=DATA[seed], si=sidIndex(), ps=plOf(t), trips=window.TRIPS?.items||[];
  const byYear=window.ERASD||{}, eras=new Map(), namesHere=names(t.a).map(norm);
  const birth=x=>Number(String(x||'').replace('-','').slice(0,6));
  const month=x=>+x%100>=1 && +x%100<=12 && +x>190000 ? ym(x) : '';
  const months=x=>Math.floor(+x/100)*12+(+x%100);
  const songs=ids=>[...new Set(ids)].filter(i=>i!==seed && wikiPanelTrack(DATA[i]));
  const popular=(a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0);
  const clean=n=>E(n||'');
  const mini=(title,value)=>value?'<div><dt>'+title+'</dt><dd>'+clean(value)+'</dd></div>':'';
  let tripNames=new Map(X.read('trips').filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&typeof p[1]==='string'));
  const stamp=tr=>tr.s+'_'+tr.e;
  const tripHits=tr=>tr.arts.some(n=>namesHere.includes(norm(n)));
  const ordered=trips.slice().sort((a,b)=>+tripHits(b)-+tripHits(a));
  const days=[];
  Object.entries(OTD?.days||{}).forEach(([md,rows])=>rows.forEach(row=>{
    const i=si[row[1]];
    if(DATA[i]) days.push({i,ym:row[0]*100+Number(md.slice(0,2)),date:row[0]+'-'+md,n:row[2],md});
  }));
  const diary=days.filter(x=>x.i===seed).sort((a,b)=>a.date.localeCompare(b.date));
  DATA.forEach((x,i)=>{if(x.era && wikiPanelTrack(x)){ if(!eras.has(x.era)) eras.set(x.era,[]);eras.get(x.era).push(i); }});
  const sections=[['playlists','Playlists'],['eras','Eras'],['trips','Trips'],['listening','Listening history'],['notes','My links']];
  let pane=s.minePane || s.o?.tab || (ps.length?'playlists':t.era?'eras':'listening');
  const sel=s.mineChoice || (s.mineChoice=s.o?.choice?{[pane]:s.o.choice}:{});
  const option=(key,v)=>'<option value="'+E(key)+'">'+E(v)+'</option>';
  const firstYear=Math.floor((t.fp||t.da||0)/100);
  const years=Object.keys(byYear).sort((a,b)=>b-a);
  const ownDates=[];
  if(t.fp) ownDates.push(['First played',+t.fp]);
  if(t.lp && t.lp!==t.fp) ownDates.push(['Last played',+t.lp]);
  const examples=[...new Set(ownDates.map(x=>x[1]).concat(t.da?[+t.da]:[]))];
  host.innerHTML='<div class="wm-head">'+X.cover(seed,118)+'<div><div class="wk-kicker">My history</div><h1>'+X.track(seed)+'</h1><div class="wm-sub">'+X.artist(seed)+X.play(seed)+X.pick(seed)+'</div></div>'+
    '<dl>'+mini('Era',t.era)+mini('Added',month(t.da))+mini('First play',month(t.fp))+mini('Last play',month(t.lp))+mini('Spotify plays',t.pc?fmt(t.pc):'')+mini('Playlists',ps.length)+'</dl></div>'+
    '<div class="wm-tabs" aria-label="Browse personal history">'+sections.map(([k,v])=>'<button type="button" data-m-pane="'+k+'">'+v+'</button>').join('')+'</div><div class="wm-body"></div>';
  const area=$('.wm-body',host);
  let ids=[],page=0,detail=()=>'',head='',sub='',extra='',selectedTrip,notesOnly=false;
  const normalYear=y=>years.includes(String(y))?String(y):years[0];
  function row(i,note,edit=false) {
    const reason=edit?'You connected these tracks':[(pane==='trips'?'Listening trip':head),note].filter(Boolean).join(' · ');
    return '<article class="wm-row" data-route-kind="My history" data-route-why="'+E(reason)+'">'+X.cover(i,54)+'<div class="wm-name">'+X.link('mine',i,DATA[i].t)+'<small>'+X.artist(i)+'</small></div>'+
      '<div class="wm-why">'+E(note)+'</div><div class="wm-actions">'+X.play(i)+X.pick(i)+'<button type="button" class="wk-button" data-m-note="'+i+'" title="Connect to '+E(t.t)+'">'+(edit?'Edit':'Link')+'</button></div></article>';
  }
  function paintRows(){
    const visible=ids.slice(page*8,page*8+8);
    const playing=visible.filter(i=>isSp(DATA[i]));
    $('.wm-results',area).innerHTML='<div class="wm-summary"><div><h2>'+E(head)+'</h2><p>'+E(sub)+'</p></div>'+
      (visible.length?'<div class="wm-actions">'+(playing.length?'<button type="button" class="wk-button" data-m-play>Play '+playing.length+'</button>':'')+
      '<button type="button" class="wk-button primary" data-m-pick>Pick '+visible.length+'</button></div>':'')+'</div>'+extra+
      (visible.length?visible.map(i=>row(i,detail(i),notesOnly)).join('')+(ids.length>8?'<div class="wm-pages"><button class="wk-button" data-m-shift="-1" '+(page?'':'disabled')+'>← Previous</button><span>'+(page*8+1)+'–'+(page*8+visible.length)+' of '+fmt(ids.length)+'</span><button class="wk-button" data-m-shift="1" '+(page*8+8<ids.length?'':'disabled')+'>Next →</button></div>':''):'');
  }
  function draw(reset=true) {
    if(reset) s.minePage=0;
    page=s.minePage||0; s.minePane=pane;
    let choices=[],intro='',label='',choice=sel[pane];
    ids=[]; extra=''; selectedTrip=null; detail=()=>''; notesOnly=false;
    $$('.wm-tabs button',host).forEach(b=>b.setAttribute('aria-pressed',b.dataset.mPane===pane));
    if(pane==='playlists'){
      const seen=new Set(ps.map(p=>p[0]));
      label='Your playlists';
      choices=ps.map(([name,date])=>[name,name,ymS(date)]).concat((LEDGER?.names||[]).filter(name=>!seen.has(name)).sort().map(n=>[n,n,plural(plSize(n),'track')]));
      choice=choice||ps[0]?.[0]||choices[0]?.[0];
      const list=LEDGER?.byName[choice]||{},when=birth(list[t.sid]),direct=seen.has(choice);
      if(pane==='playlists' && choice && !direct && !choices.some(x=>x[0]===choice)) choice=choices[0]?.[0];
      intro=ps.length?'You put this track on '+plural(ps.length,'playlist')+'.'+(ps.length>1?' Follow a different one to hear how its company changed.':''):'No recorded playlist for this track. Browse the rest of your playlists.';
      const shared=i=>plOf(DATA[i]).filter(p=>p[0]!==choice&&seen.has(p[0]));
      ids=songs(Object.keys(list).map(k=>si[k])).sort((a,b)=> {
        const dist=i=>when?Math.abs(months(birth(list[DATA[i].sid]))-months(when)):0;
        return dist(a)-dist(b)||shared(b).length-shared(a).length||popular(a,b);
      });
      head=choice||'Playlists unavailable';
      sub=direct?'You added '+t.t+(month(when)?' in '+month(when):'')+'. '+(ids.length?'Nearest additions first.':'No other matched tracks here.'):'Tracks in this playlist, ordered by your plays.';
      detail=i=>{const m=ymS(list[DATA[i].sid]),also=shared(i);return [m?'Added '+m:'',also.length?'Also on '+also[0][0]+(also.length>1?' + '+(also.length-1):''):''].filter(Boolean).join(' · ');};
      if(choice) extra='<div class="wm-inline">'+X.jump('playlist',choice,'Open full playlist ↗')+'</div>';
    } else if(pane==='eras'){
      label='Archive eras';
      choices=[...eras].map(([k,v])=>[k,k,plural(v.length,'track')]);
      choice=choice||t.era||choices[0]?.[0];
      intro='These are the chapters you filed the music under. Choose a different era to hear what carried across.';
      const currentEra=eras.get(choice)||[];
      const samePlaylist=i=>plOf(DATA[i]).find(p=>ps.some(x=>p[0]===x[0]));
      const crate=i=>(DATA[i].c||[]).find(c=>(t.c||[]).includes(c));
      const table=songs(currentEra).map(i=>{const r=DATA[i], name=names(r.a).find(a=>namesHere.includes(norm(a))),both=samePlaylist(i),shared=crate(i),match=t.vb&&r.vb===t.vb;
        const near=t.da&&r.da?Math.max(0,8-Math.abs(months(t.da)-months(r.da))):0;
        return {i,weight:(name?8:0)+(both?5:0)+(match?3:0)+(shared?3:0)+near,why:[name||both?.[0]||shared||'',match?t.vb:'',month(r.da)].filter(Boolean).join(' · ')};
      }).sort((a,b)=>b.weight-a.weight||popular(a.i,b.i));
      const why=new Map(table.map(x=>[x.i,x.why]));
      ids=table.map(x=>x.i);detail=i=>why.get(i);
      head=choice;sub=plural(currentEra.length,'track')+'. Sorted by shared artists, playlists, crates, feel and how close together you added them.';
    } else if(pane==='trips'){
      label='Listening trips';
      choices=ordered.map(tr=>[stamp(tr),tripNames.get(stamp(tr))||dRange(tr.s,tr.e),tripHits(tr)?'Features '+tr.arts.find(a=>namesHere.includes(norm(a))):tr.arts.slice(0,2).join(' · ')]);
      selectedTrip=ordered.find(tr=>stamp(tr)===choice)||ordered[0];
      const tr=selectedTrip;choice=tr&&stamp(tr);
      intro='Multi-day spells of listening to the same artists. Name a trip to remember where you were. Names stay in this browser.';
      head=tripNames.get(choice)||'Listening trip';sub='';
      if(tr){
        const byArtist=tr.arts.map(a=>songs(artistIndex()[norm(a)]||[]).sort(popular));
        const winners=days.filter(x=>x.date>=tr.s&&x.date<=tr.e);
        const highlights=new Map(winners.map(x=>[x.i,x]));
        const suggestions=[];
        for(let j=0;j<Math.max(0,...byArtist.map(a=>a.length));j++) byArtist.forEach(group=>{if(group[j]!=null)suggestions.push(group[j]);});
        ids=songs([...highlights.keys(),...suggestions]);
        detail=i=>highlights.has(i)?'Day pick · '+dayLabel(highlights.get(i).md)+' · '+plural(highlights.get(i).n,'play'):'From your collection · '+tr.arts.find(a=>names(DATA[i].a).map(norm).includes(norm(a)));
        head=tripNames.get(choice)||dRange(tr.s,tr.e);
        sub=(tripNames.has(choice)?dRange(tr.s,tr.e)+' · ':'')+plural(tr.n,'play')+'. Day picks are tracks you played on those dates. The other suggestions are by the featured artists.';
        extra='<div class="wm-inline">'+tr.arts.map(a=>X.jump('artist',a,a)).join('')+'<button type="button" class="wk-button" data-m-rename>'+(tripNames.has(choice)?'Rename trip':'Name this trip')+'</button></div>';
      }
    } else if(pane==='listening'){
      label='Listening history';
      intro='Go back to the music you first played in the same month, or hear the tracks that defined a year.';
      choices=examples.map(m=>[String(m),month(m),ownDates.find(a=>a[1]===m)?.[0]||'Added']).concat(years.map(y=>[y,y,'Most played that year']));
      choice=String(choice||examples[0]||normalYear(firstYear)||'');
      const m=Number(choice), y=choice.slice(0,4), when=month(m);
      if(when){
        const featured=new Map(days.filter(x=>x.ym===m).map(x=>[x.i,x]));
        const fresh=[]; DATA.forEach((x,i)=>{if(+x.fp===m)fresh.push(i);});
        ids=songs([...featured.keys(),...fresh.sort(popular)]);
        head=when;sub='Daily highlights, followed by tracks with their first logged Spotify play that month.';
        detail=i=>featured.has(i)?dayLabel(featured.get(i).md)+' · '+plural(featured.get(i).n,'play'):'First play · '+when;
      } else {
        const rows=byYear[y]?.tracks||[], scores=new Map(rows.map(r=>[si[r.sid],r.n]));
        ids=songs([...scores.keys()]); head='On repeat in '+y; sub='Your most played tracks that year, where the recording matches the archive.';
        detail=i=>plural(scores.get(i),'play')+' in '+y;
      }
      extra='<div class="wm-inline">'+X.jump('lyear',y,'Open '+y+' ↗')+diary.slice(0,5).map(d=>X.jump('day',d.md,t.t+' · '+dayLabel(d.md)+' '+d.date.slice(0,4))).join('')+'</div>';
    } else {
      label='My links'; intro='Connect two tracks in your own words. Your notes live in this browser and appear on both pages.';
      head='Linked to '+t.t; sub='Use Link beside a track or find one below.';
      const mine=X.notes(seed); ids=mine.map(x=>x.to); notesOnly=true;detail=i=>mine.find(x=>x.to===i).note;
      if(ids.length) sub=plural(ids.length,'personal connection');
      extra='<div class="wm-find"><input type="search" placeholder="Find a track to connect" aria-label="Find a track to connect"><div></div></div>';
      choices=X.annotated().filter(i=>i!==seed).map(i=>[String(i),DATA[i].t,primary(DATA[i])]);
    }
    sel[pane]=choice;
    const buttons=choices.slice(0,pane==='playlists'?Math.min(ps.length,10):8);
    if(choice!=null && !buttons.some(x=>x[0]===choice) && choices.some(x=>x[0]===choice)) buttons.unshift(choices.find(x=>x[0]===choice));
    area.innerHTML='<aside><p>'+E(intro)+'</p>'+(choices.length>buttons.length?'<select aria-label="'+E(label)+'"><option value="" disabled>All '+fmt(choices.length)+' entries</option>'+choices.map(([key,text])=>option(key,text)).join('')+'</select>':'')+
      '<div class="wm-list">'+buttons.map(([key,text,info])=>'<button type="button" data-m-sel="'+E(key)+'" aria-pressed="'+(key===choice)+'">'+E(text)+'<small>'+E(info)+'</small></button>').join('')+'</div></aside><div class="wm-results"></div>';
    const drop=$('select',area); if(drop) {drop.value=choice??'';drop.onchange=()=>choose(drop.value);}
    paintRows();
  }
  function choose(key) {
    if(pane==='notes') return X.open('mine',+key,{tab:'notes'});
    sel[pane]=key;draw();
  }
  function handle(e){
    const pivot=e.target.closest('.wm-name [data-wk-open="mine"]');
    if(pivot && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
      e.preventDefault(); e.stopPropagation();
      const i=+pivot.dataset.idx;
      if(pane==='playlists' || pane==='trips' || pane==='notes') {
        X.open('mine',i,{tab:pane,choice:pane==='notes'?null:sel[pane]});
      } else X.open('mine',i,{tab:pane});
      return;
    }
    const b=e.target.closest('button');
    if(!b) return;
    const d=b.dataset, batch=ids.slice(page*8,page*8+8);
    if (d.mPane) {pane=d.mPane;draw();}
    else if('mSel' in d) choose(d.mSel);
    else if('mShift' in d) {page+=Number(d.mShift);s.minePage=page;paintRows(); $('.wm-results',area).scrollIntoView({block:'start'});}
    else if('mPlay' in d) playQueue(batch.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid),0);
    else if('mPick' in d) {X.collect(batch);b.textContent='Picked ✓';}
    else if('mNote' in d) X.connect(seed,+d.mNote);
    else if('mRename' in d && selectedTrip){
      const key=stamp(selectedTrip);
      wikiNameTrip(key,dRange(selectedTrip.s,selectedTrip.e),tripNames,X,()=>draw(false));
    }
  }
  host.addEventListener('click',handle);
  host.addEventListener('input',e=>{
    if(!e.target.matches('.wm-find input'))return;
    e.target.nextElementSibling.innerHTML=songs(X.find(e.target.value)).slice(0,5).map(i=>row(i,'')).join('');
  });
  draw(false);
  return X.onLinks(()=>draw());
};
