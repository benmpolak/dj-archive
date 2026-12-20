/* Geography here describes people and recording sessions. Release markets,
   manufacturing, record shops and playback locations are deliberately absent. */
function wikiPlaces() {
  if(wikiPlaces.cache)return wikiPlaces.cache;
  const byName=artistIndex(), byPlace=new Map();
  const textKey=x=>String(x||'').trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const keyFor=(place,country)=>textKey(place)+'|'+textKey(country);
  const active=i=>DATA[i]&&wikiPanelTrack(DATA[i]);
  function add(entry,kind,rows,scope=kind){
    const [name,place,nation,lon,lat,label,url]=entry;
    const country=({'United Kingdom':'UK','United States':'US'})[nation]||nation;
    const ids=[...new Set(rows)].filter(active);
    if(!ids.length||!/^https:\/\//.test(url))return;
    let key=keyFor(place,country);
    const same=byPlace.get(key);
    if(same && place!==country && Math.hypot(same.lon-lon,same.lat-lat)>.65)key+='|'+lon+'|'+lat;
    if(!byPlace.has(key))byPlace.set(key,{key,name:place,country,lon:+lon,lat:+lat,groups:[]});
    const display=kind==='session'?(DATA[ids[0]].al||DATA[ids[0]].t):name;
    const groups=byPlace.get(key).groups;
    const existing=groups.find(g=>g.kind===kind&&g.name===display&&g.url===url&&g.scope===scope&&g.label===label);
    if(existing){existing.ids=[...new Set(existing.ids.concat(ids))];return;}
    const broad=!!entry[7]||place===country||['Texas','Upstate New York','Oxfordshire'].includes(place);
    groups.push({kind,name:display,label,url,ids,broad,scope,venue:entry[9]});
  }
  for(const entry of wikiOrigins.concat(wikiAdditionalArtists)){
    const exact=textKey(entry[0]);
    const ids=byName[norm(entry[0])]||[];
    add(entry,'artist',ids.filter(i=>names(DATA[i].a).some(a=>textKey(a)===exact)));
  }
  const sessions=wikiRecordingPlaces.concat(wikiAdditionalSessions,[
    ['0XAE68MXSExTol52J2C32P','Rio de Janeiro','Brazil',-43.17,-22.91,'Vila sessions in Rio and Los Angeles','https://fabianodonascimento.bandcamp.com/album/vila'],
    ['0XAE68MXSExTol52J2C32P','Los Angeles','US',-118.24,34.05,'Vila sessions in Rio and Los Angeles','https://fabianodonascimento.bandcamp.com/album/vila'],
    ['0sCeNwt8xRCMR4NhKpMyBe','Englewood Cliffs','US',-73.95,40.88,'Van Gelder Studio · June 1964','https://www.herbiehancock.com/music/discography/album/empyrean-isles/']
  ]);
  const records=new Map(), copies=new Map();
  const identity=t=>isSp(t)?t.sid:[t.a,t.al,t.t].join('\x1f');
  DATA.forEach((t,i)=>{
    const k=slvKey(t), ref=identity(t);
    if(!copies.has(ref))copies.set(ref,[]);
    copies.get(ref).push(i);
    if(!records.has(k))records.set(k,[]);
    records.get(k).push(i);
  });
  for(const entry of sessions){
    for(const i of copies.get(entry[0])||[]){
      const t=DATA[i], anchor=DATA[sidIndex()[entry[0]]];
      if(!anchor||textKey(t.al)!==textKey(anchor.al))continue;
      const ids=(records.get(slvKey(t))||[]).filter(k=>t.al&&yr(DATA[k])===yr(t));
      add(entry,'session',[i,...ids]);
    }
  }
  // Keep matches scoped to the actual recordings. A namesake can have a
  // different origin, and a studio credit can belong to a single track.
  const grounded=new Set();
  for(const [kind,rows] of [['artist',wikiGeoArtist],['artist',wikiGeoInfobox],['artist',wikiGeo5Artists],['track',wikiGeo5Tracks],['session',wikiGeo5Sessions],['track',wikiRoomTracks],['track',wikiGeoTrack],['session',wikiGeoSession]]){
    for(const entry of rows){
      const ids=entry[8].flatMap(ref=>copies.get(ref)||[]);
      add(entry,kind==='track'?'session':kind,ids,kind);
    }
  }
  for(const [id,studio,place,country,lon,lat,albums] of wikiRoomLocations){
    for(const [release,refs] of albums){
      const ids=refs.flatMap(ref=>copies.get(ref)||[]);
      add([studio,place,country,lon,lat,'Recorded at '+studio,'https://www.discogs.com/release/'+release,0,refs,'d'+id],'session',ids);
    }
  }
  for(const p of byPlace.values())for(const g of p.groups)for(const i of g.ids)grounded.add(i);
  for(const entry of wikiGeoArea){
    const ids=entry[8].flatMap(ref=>copies.get(ref)||[]).filter(i=>!grounded.has(i));
    add(entry,'area',ids);
  }
  return wikiPlaces.cache=[...byPlace.values()];
}
// Count recordings once per place even if several musicians and the sleeve
// all identify it. The directory, globe and network use the same denominator.
function wikiPlaceScope(places){
  const tracks=new Map(),artists=new Set(),sessions=new Set();
  for(const p of places)for(const g of p.groups){
    if(g.kind==='area')continue;
    for(const i of g.ids){
      const id=trackKey(DATA[i]);
      if(!tracks.has(id))tracks.set(id,i);
      (g.kind==='artist'?artists:sessions).add(id);
    }
  }
  return {ids:[...tracks.values()],artists:artists.size,sessions:sessions.size,both:artists.size+sessions.size-tracks.size};
}
function wikiPlaceWhy(p,g){
  const kind=g.kind==='session'?(g.scope==='track'?'Track':'Album'):g.kind==='area'?'Artist association':'Artist';
  const location=searchText(g.label).includes(searchText(p.name))?'':' · '+p.name;
  return kind+' · '+g.name+' · '+g.label+location;
}
function wikiPlaceLink(markup,reason){
  return markup.replace(/^<a /,()=>'<a data-route-why="'+E(reason)+'" ');
}
function wikiLocationIndex(){
  if(wikiLocationIndex.cache)return wikiLocationIndex.cache;
  const places=new Map();
  for(const p of wikiPlaces()) for(const group of p.groups) if(group.kind!=='area')for(const i of group.ids){
    if(!places.has(i))places.set(i,[]);
    places.get(i).push({p,group});
  }
  return wikiLocationIndex.cache=places;
}
labViews.globe = function(host, seed, s, X) {
  const target=/^(city|country)\/(.+)$/.exec(s.v.replace(/~sessions$/,''));
  const follow=target&&!s.globeState;
  const own=s.globeState||(s.globeState={layer:'both',selected:s.o?.key||target?.[2]||'',offset:0,tour:0});
  const cardKey=i=>trackKey(DATA[i]);
  const rank=i=>(i===seed?1e6:0)+(isSp(DATA[i])?1e4:0)+(DATA[i].p1||0)*5+(DATA[i].pc||0);
  const all=wikiPlaces();
  const wider=new Set(all.flatMap(p=>p.groups.filter(g=>g.kind==='area').flatMap(g=>g.ids)));
  if(!s.globeState.started){
    if(!target&&wider.has(seed)&&s.v!=='all')own.layer='area';
    own.countries=target?.[1]==='country';
    own.openSessions=!!target&&s.v.endsWith('~sessions');
    own.started=true;
  }
  const btn=(name,text,cls='wk-button')=>'<button type="button" class="'+cls+'" data-gl="'+name+'">'+text+'</button>';
  const count=key=>new Set(all.flatMap(p=>p.groups.filter(g=>g.kind===key).map(g=>key==='artist'&&g.url.includes('musicbrainz.org/artist/')?g.url:key==='session'?slvKey(DATA[g.ids[0]]):g.name))).size;
  host.innerHTML='<div class="wg-top"><div><div class="wk-kicker">Music globe</div><h1 tabindex="-1">Where the music came from</h1></div>'+
    '<div class="wg-modes">'+[['both','All places'],['artist','Artist origins'],['session','Recorded here'],['area','Wider links']].map(([k,v])=>btn(k,v)).join('')+'</div></div>'+
    '<div class="wg-switch" role="group" aria-label="Explore by">'+btn('places','Globe &amp; places')+btn('countries','Countries')+'</div>'+
    '<div class="wg-caveat" hidden></div><div class="wg-countries" hidden></div><div class="wg-shortcuts">'+btn('world','World')+btn('uk','UK')+btn('br','Brazil')+btn('closer','Zoom to place')+'</div>'+
    '<div class="wg-stage"><div class="wg-map"><div class="wg-stat" aria-live="polite"></div><canvas aria-label="Drag the globe to turn it or select a place in the list"></canvas>'+
    '<div class="wg-zoom">'+btn('minus','−','wk-icon')+btn('plus','+','wk-icon')+'</div>'+
    '<div class="wg-base"><span>Drag to spin · Tap a dot</span>'+btn('random','Take me somewhere')+'</div></div>'+
    '<div class="wg-results"><label class="wk-kicker" for="wg-place">Choose a place</label><div class="wg-filter"><input type="search" aria-label="Find a place or artist" placeholder="Find a city, country or artist" autocomplete="off"><div class="wg-matches" hidden></div></div><select id="wg-place"></select><div class="wg-place"></div><div class="wg-near" role="group" aria-label="Nearby places"></div></div></div>'+
    '<section class="wg-people" aria-label="Place network"><nav class="wg-change" aria-label="Explore another place"></nav><div class="wg-net"></div></section><section class="wg-tour"></section><p class="wg-credit">An album session can cover several tracks. Individual track credits are marked separately. Pins represent the city, region or country named in the source. '+fmt(count('artist'))+' artists and '+fmt(count('session'))+' records mapped. '+fmt(wikiLocationIndex().size)+' of '+fmt(DATA.length)+' tracks have an artist origin or recording location. The Wider links view adds '+fmt(wider.size)+' tracks with a source for an artist association only. Some matches are automatic. Follow the credit on each track to check its source. Sources include <a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a>, Wikipedia contributors via <a href="https://huggingface.co/datasets/CleverThis/dbpedia-core-en" target="_blank" rel="noopener">DBpedia Core 2022-12</a> (matched and geocoded, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>) and <a href="https://musicbrainz.org/" target="_blank" rel="noopener">MusicBrainz</a>. Locations adapted from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) and <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.</p>';
  const canvas=$('canvas',host), dropdown=$('#wg-place',host);
  $('[data-gl=minus]',host).setAttribute('aria-label','Zoom out');
  $('[data-gl=plus]',host).setAttribute('aria-label','Zoom in');
  let pins=[],currentPlace,engine,visible=[],stops=[];
  const territory=$('.wg-countries',host), map=$('.wg-stage',host);
  let countries=[];
  const network=$('.wg-people',host), area=$('.wg-net',host), switcher=$('.wg-change',host);
  const heading=$('.wg-top h1',host);
  function showAt(el,focus){
    focus?.focus({preventScroll:true});
    el.scrollIntoView({block:'start',behavior:'instant'});
  }
  function controls(){
    const p=currentPlace, region=own.people.country;
    const country=countries.find(c=>c.name===p.country);
    const towns=country.pins.filter(t=>t.name!==t.country);
    const record=$('.wn-lede [data-wk-open="wiki"]',area);
    const option=(key,name,on)=>'<option value="'+E(key)+'"'+(on?' selected':'')+'>'+E(name)+'</option>';
    switcher.innerHTML='<div class="wg-cross">'+btn('map','↑ Globe','wg-return')+
      '<button type="button" class="wg-return" data-gl="change" aria-expanded="false" aria-controls="wg-change-place">Change place ▾</button>'+
      (record&&!own.people.who?'<span class="wg-follow">'+X.link('surf',+record.dataset.idx,'Follow the music →')+'</span>':'')+'</div>'+
      '<div id="wg-change-place" hidden><label>Country<select data-wg-country>'+
      countries.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>option(c.name,c.name,c===country)).join('')+'</select></label>'+
      (towns.length?'<label>City or place<select data-wg-town>'+option('','All of '+country.name,region)+
        towns.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(t=>option(t.key,t.name,!region&&t===p)).join('')+'</select></label>':'')+
      btn('search','Search all places','wg-return')+'</div>';
    const follow=$('.wg-follow a',switcher);
    if(follow){
      follow.title='Follow the music from '+record.textContent;
      if(record.dataset.routeWhy)follow.dataset.routeWhy=record.dataset.routeWhy;
    }
    const graph=$('.wn-stage',area);
    if(graph){
      $('.wg-hint',area)?.remove();
      const hint=doc.createElement('p');
      hint.className='wg-hint';
      hint.textContent=own.people.who?'Choose another name to follow a connection, or the centre to start again.':
        'Choose a name or cover to see its connections. You can also search the list.';
      graph.before(hint);
    }
  }
  function changePlace(open){
    const b=$('[data-gl=change]',switcher), picker=$('#wg-change-place',switcher);
    b.setAttribute('aria-expanded',String(open));
    picker.hidden=!open;
    if(open)$('select',picker).focus({preventScroll:true});else b.focus({preventScroll:true});
  }
  switcher.onkeydown=e=>{
    if(e.key==='Escape'&&!$('#wg-change-place',switcher).hidden){
      e.preventDefault();e.stopPropagation();changePlace(false);
    }
  };
  switcher.onchange=e=>{
    if(e.target.matches('[data-wg-town]')&&e.target.value){goTown(e.target.value);return;}
    const country=e.target.matches('[data-wg-country]')?e.target.value:currentPlace.country;
    chooseCountry(country);
    showAt(network,$('.wn-head h2',area));
    if($('[data-wg-town]',switcher)) {
      changePlace(true);
      $('[data-wg-town]',switcher).focus({preventScroll:true});
    }
  };
  // The network replaces its contents when a name or scope is selected.
  network.addEventListener('click',ev=>{
    const action=ev.target.closest('[data-net]')?.dataset.net;
    if(['city','country','focus','all','clear','origins','sessions'].includes(action))controls();
  });
  function groupCountries(){
    const table=new Map();
    for(const pin of pins){
      if(!table.has(pin.country))table.set(pin.country,{name:pin.country,pins:[],ids:new Set(),acts:new Set()});
      const part=table.get(pin.country);
      part.pins.push(pin);
      for(const {i} of pin.songs)part.ids.add(cardKey(i));
      for(const g of pin.groups)if(g.kind!=='session')part.acts.add(g.name);
    }
    countries=[...table.values()].sort((a,b)=>b.ids.size-a.ids.size||a.name.localeCompare(b.name));
    for(const group of countries)group.pins.sort((a,b)=>b.count-a.count);
  }
  function chooseCountry(name){
    const c=countries.find(c=>c.name===name);
    if(!c)return;
    const centre=c.pins.find(p=>p.key===currentPlace.key&&p.name!==p.country)||c.pins.find(p=>p.name!==p.country&&p.groups.some(g=>g.kind!=='session'))||c.pins[0];
    own.people=null;own.countries=true;
    select(centre.key);
  }
  function countryPanel(){
    const country=countries.find(c=>c.name===currentPlace.country);
    const all=!!own.countries;
    $$('.wg-switch .wk-button',host).forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.gl==='countries')===all)));
    for(const selector of ['.wg-shortcuts','.wg-stage','.wg-tour'])$(selector,host).hidden=all;
    territory.hidden=!all;
    if(!all)return;
    const option=(key,name,selected)=>'<option value="'+E(key)+'"'+(selected?' selected':'')+'>'+E(name)+'</option>';
    const popular=countries.slice(0,7);
    const towns=country.pins.filter(p=>p.name!==p.country);
    const pill=(attr,k,label,pressed)=>'<button type="button" class="wk-button" data-'+attr+'="'+E(k)+'" aria-pressed="'+!!pressed+'">'+E(label)+'</button>';
    territory.innerHTML='<div class="wc-filters"><label><span>Country · '+countries.length+'</span><select aria-label="Choose a country" id="wc-country">'+
      countries.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>option(c.name,c.name+' · '+plural(c.ids.size,'track')+(own.layer==='both'?' incl. sessions':''),c===country)).join('')+'</select></label>'+
      (towns.length?'<label><span>Cities and places · '+fmt(towns.length)+'</span><select aria-label="Explore a place in this country" id="wc-town"><option value="">All of '+E(country.name)+'</option>'+
         towns.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>option(p.key,p.name+' ('+fmt(p.count)+')',false)).join('')+'</select></label>':'')+
      '<label class="wc-find"><span>Search countries</span><input type="search" placeholder="Type a country…" autocomplete="off"></label></div>'+
      '<div class="wc-popular">'+popular.map(c=>pill('wc-country',c.name,c.name,c===country)).join('')+'</div>'+
      (towns.length?'<div class="wc-dive"><span>Explore '+E(country.name)+'</span>'+towns.slice(0,6).map(p=>pill('wc-town',p.key,p.name+' ↗',false)).join('')+'</div>':'');
    $('#wc-country',territory).onchange=e=>chooseCountry(e.target.value);
    const town=$('#wc-town',territory);
    if(town)town.onchange=e=>{if(e.target.value)goTown(e.target.value);};
    const search=$('input',territory);
    search.oninput=()=>{
      const q=fold(search.value);
      const list=q?countries.filter(c=>fold(c.name+' '+({UK:'Britain England Wales Scotland United Kingdom',US:'United States USA America',Brazil:'Brasil'}[c.name]||'')).includes(q)).slice(0,16):popular;
      $('.wc-popular',territory).innerHTML=list.map(c=>pill('wc-country',c.name,c.name,c===country)).join('')||'<small>No country match in this view</small>';
    };
    search.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();$('[data-wc-country]',territory)?.click();}
      if(e.key==='Escape'){e.stopPropagation();search.value='';search.oninput();}
    };
    territory.onclick=e=>{
      const b=e.target.closest('[data-wc-country],[data-wc-town]');
      if(!b)return;
      if(b.dataset.wcCountry)chooseCountry(b.dataset.wcCountry);else goTown(b.dataset.wcTown);
    };
  }
  function goTown(key){
    const fromDirectory=own.countries;
    own.countries=false;own.people=null;select(key);
    const p=pins.find(p=>p.key===key);
    if(fromDirectory && p)engine.setZoom(p.country==='UK'?8:4);
    showAt(network,$('.wn-head h2',area));
  }
  function arrange(p){
    const groups=p.groups.filter(g=>own.layer==='both'?g.kind!=='area':own.layer===g.kind).map(g=>({...g,ids:g.ids.slice().sort((a,b)=>rank(b)-rank(a))})).sort((a,b)=>rank(b.ids[0])-rank(a.ids[0]));
    const songs=[],seen=new Set();
    for(let j=0;j<Math.max(0,...groups.map(g=>g.ids.length));j++){
      for(const group of groups){
        const i=group.ids[j];if(i==null||seen.has(cardKey(i)))continue;
        seen.add(cardKey(i));songs.push({i,group});
      }
    }
    return {...p,groups,songs,count:songs.length};
  }
  function changeLayer(layer){
    own.layer=layer;field.value="";hide();
    pins=all.map(arrange).filter(p=>p.count).sort((a,b)=>a.country.localeCompare(b.country)||a.name.localeCompare(b.name));
    groupCountries();
    $$('.wg-modes button',host).forEach(b=>b.setAttribute('aria-pressed',b.dataset.gl===layer));
    dropdown.innerHTML=pins.map(p=>'<option value="'+E(p.key)+'">'+E(p.name===p.country?p.country:p.name+' · '+p.country)+' ('+p.count+')</option>').join('');
    const tip=$('.wg-caveat',host);
    tip.hidden=layer!=='area';
    tip.textContent='Only artists in your collection. These sources describe an artist’s wider links to a place, without confirming where they grew up, formed or recorded. They stay out of the other maps and shared-city suggestions.';

    const hit=p=>p.songs.some(r=>r.i===seed);
    const p=pins.find(p=>own.selected===p.key)||countries.find(c=>c.name===currentPlace?.country)?.pins[0]||(!target&&s.v!=='all'&&pins.find(hit))||pins.find(p=>p.name==='Rio de Janeiro'&&p.country==='Brazil')||pins[0];
    if(!p)return;
    $('.wg-stat',host).innerHTML='<b>'+fmt(pins.length)+'</b> places · '+fmt(new Set(pins.map(p=>p.country)).size)+' countries';
    if(!engine)engine=wikiSphere(canvas,pins,p.key,select);else engine.set(pins,p.key);
    select(p.key,true);
  }
  function select(k,restore=false){
    currentPlace=pins.find(p=>p.key===k);
    if(!currentPlace)return;
    if(!restore)own.offset=0;
    own.selected=k;dropdown.value=k;
    const neighbours=pins.filter(p=>p.key!==k&&p.country===currentPlace.country&&p.name!==p.country&&p.groups.some(g=>!g.broad)).sort((a,b)=>{
      const distance=p=>Math.hypot(p.lat-currentPlace.lat,(p.lon-currentPlace.lon)*Math.cos(currentPlace.lat*Math.PI/180));
      return distance(a)-distance(b);
    }).slice(0,4);
    $('.wg-near',host).innerHTML=!neighbours.length?'':'<span>'+(currentPlace.groups.every(g=>g.broad)?'In '+E(currentPlace.country):'Nearby')+'</span>'+neighbours.map(p=>'<button type="button" data-gl-near="'+E(p.key)+'">'+E(p.name)+'</button>').join('');
    countryPanel();engine?.focus(k);draw();tour();
    wikiNetwork(area,currentPlace,pins,own.layer,own,X,goTown);
    controls();
  }
  function queue(items){return items.filter(x=>isSp(DATA[x.i])).map(x=>DATA[x.i].sid)}
  function draw(){
    const p=currentPlace,rows=p.songs;
    if(own.offset>=rows.length)own.offset=0;
    visible=rows.slice(own.offset,own.offset+4);
    const q=queue(visible);
    const fromSeed=!!(target||s.v==='all'||pins.some(p=>p.groups.some(g=>g.ids.includes(seed))));
    const noPin=!target && !fromSeed && s.v!=='all' && s.v!=='i-1' && DATA[seed];
    $('.wg-place',host).innerHTML='<h2 tabindex="-1">'+E(p.name)+'</h2><div class="wg-summary">'+E(p.country)+' · '+plural(rows.length,'track')+'<br>'+btn('network',E(p.name)+' network ↓','wg-network-jump')+(p.country!==p.name?btn('country','All of '+E(p.country)+' ↓','wg-country-jump'):'')+'</div>'+
      (noPin?'<small class="wg-missing">No match in this view for '+E(DATA[seed].t)+'. Showing other records.</small>':'')+
      visible.map(({i,group:g})=>'<article class="wg-song">'+X.cover(i,52)+'<div><h3>'+wikiPlaceLink(X.link('wiki',i,DATA[i].t),wikiPlaceWhy(p,g))+'</h3><div>'+X.artist(i)+'</div>'+
        '<a class="wg-source" href="'+E(g.url)+'" target="_blank" rel="noopener noreferrer">'+E(wikiPlaceWhy(p,g))+' ↗</a>'+(g.venue?X.jump('web','rooms/'+g.venue,'Other records here →'):'')+'</div>'+X.play(i)+X.pick(i)+'</article>').join('')+
      '<div class="wg-actions">'+(q.length?btn('play','▶ Play '+q.length,'wk-button primary'):'')+btn('pick','Pick '+visible.length)+
      (rows.length>4||own.offset?'<span class="wg-page">'+(own.offset+1)+'–'+(own.offset+visible.length)+' of '+fmt(rows.length)+'</span>'+(own.offset?btn('earlier','← Previous'):'')+btn('more',own.offset+4>=rows.length?'Start again':'Next →'):'')+'</div>';
  }
  function tour(){
    const final=$('.wg-tour',host);
    const used=new Set(),artists=new Set(),tracks=new Set(),countries=new Set();
    stops=[];
    function take(place,row,why){
      stops.push({...row,place,why});used.add(place.key);countries.add(place.country);
      tracks.add(cardKey(row.i));artists.add(norm(primary(DATA[row.i])));
    }
    const opening=currentPlace.songs[own.offset]||currentPlace.songs[0];
    take(currentPlace,opening,'Start here');
    while(stops.length<6){
      const prev=stops[stops.length-1], t=DATA[prev.i];
      let best;
      for(const place of pins){
        if(used.has(place.key))continue;
        for(const row of place.songs){
          const u=DATA[row.i];
          if(!isSp(u)||tracks.has(cardKey(row.i))||artists.has(norm(primary(u))))continue;
          const common=(t.c||[]).find(c=>c&&!/^uncategori[sz]ed$/i.test(c)&&(u.c||[]).includes(c));
          const mood=t.vb && t.vb===u.vb, same=t.tp>0&&u.tp>0&&Math.abs(t.tp-u.tp)<=4;
          const reason=common?'Also '+common:mood?'Also '+t.vb:same?bpmTxt(t)+' → '+bpmTxt(u)+' BPM':'A different scene';
          const weight=(countries.has(place.country)?0:9)+(common?4:0)+(same?3:0)+(mood?3:0)+Math.sin((1+own.tour)*(row.i+13))*2;
          if(!best||weight>best.weight)best={place,row,reason,weight};
        }
      }
      if(!best)break;
      take(best.place,best.row,best.reason);
    }
    const q=queue(stops);
    final.innerHTML='<div class="wg-top"><div><div class="wk-kicker">Across the collection</div><h2>'+E(currentPlace.name)+' and beyond</h2></div><div class="wg-actions">'+(q.length?btn('listen','▶ Play route','wk-button primary'):'')+btn('toset','Open in Set studio')+btn('picktour','Pick route')+btn('another','Another route')+'</div></div>'+
      '<p class="wg-hint">Choose a cover to visit that place, or a track title for related music.</p><div class="wg-line">'+stops.map(({place:p,i,why,group:g},k)=>'<div><button type="button" data-gl-hop="'+k+'"><span>'+String(k+1).padStart(2,'0')+' · '+E(p.name)+'</span>'+X.cover(i,154)+'</button><h3>'+wikiPlaceLink(X.link('wiki',i,DATA[i].t),why+' · '+wikiPlaceWhy(p,g))+'</h3>'+X.artist(i)+'<small>'+E(why)+'</small><a class="wg-source" href="'+E(g.url)+'" target="_blank" rel="noopener noreferrer">'+E(wikiPlaceWhy(p,g))+' ↗</a></div>').join('')+'</div>';
  }
  const field=$('.wg-filter input',host), results=$('.wg-matches',host);
  const fold=str=>String(str).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').trim();
  field.oninput=field.onfocus=()=>{
    const q=fold(field.value);
    if(!q){results.hidden=true;return;}
    const found=[];
    for(const p of pins){
      const n=fold(p.name), c=fold(p.country);
      const person=p.groups.find(g=>fold(g.name)===q)||p.groups.find(g=>fold(g.name).includes(q));
      if(!person&&!n.includes(q)&&!c.includes(q))continue;
      const weight=n===q?6:person&&fold(person.name)===q?5:n.startsWith(q)?4:n.includes(q)?3:c.startsWith(q)?2:1;
      let song=person&&weight!==6?p.songs.findIndex(r=>r.group===person):-1;
      // A track may be credited to several people from the same place.
      if(person&&weight!==6&&song<0)song=p.songs.findIndex(r=>person.ids.includes(r.i));
      found.push({p,weight,song,name:person&&weight!==6?person.name:''});
    }
    found.sort((a,b)=>b.weight-a.weight||b.p.count-a.p.count);
    results.innerHTML=found.slice(0,14).map(({p,name,song})=>'<button type="button" data-wg-find="'+E(p.key)+'" data-song="'+song+'">'+E(name?name+' · ':'')+E(p.name)+(p.name===p.country?'':' · '+E(p.country))+'</button>').join('')||'<p>No mapped match. Try another name.</p>';
    results.hidden=false;
  };
  field.onsearch=field.oninput;
  const hide=()=>{results.hidden=true;};
  const filter=$('.wg-filter',host);
  filter.onfocusout=()=>setTimeout(()=>{if(!filter.contains(doc.activeElement))hide();},180);
  filter.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();field.blur();return;}
    if(results.hidden)return;
    const hits=$$('button',results);
    if(e.key==='Enter'&&e.target===field){e.preventDefault();hits[0]?.click();}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const j=hits.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);(hits[j]||field).focus();}
  };
  results.onclick=e=>{
    const hit=e.target.closest('[data-wg-find]');
    if(!hit)return;
    const key=hit.dataset.wgFind;
    own.offset=Math.max(0,+hit.dataset.song);
    const p=pins.find(pin=>pin.key===key), song=p?.songs[own.offset];
    const person=+hit.dataset.song>=0&&p?.groups.find(g=>g.ids.includes(song.i)&&hit.textContent.startsWith(g.name+' · '));
    if(person)song.group=person;
    select(key,true);
    field.value='';hide();
  };
  dropdown.onchange=()=>select(dropdown.value);
  host.onclick=ev=>{
    const b=ev.target.closest('[data-gl],[data-gl-hop],[data-gl-near]');if(!b)return;
    const k=b.dataset.gl;
    if(k==='map'||k==='search'){
      if(!$('#wg-change-place',switcher).hidden)changePlace(false);
      if(own.countries){own.countries=false;own.people=null;select(currentPlace.key,true);}
      if(k==='search')showAt($('.wg-filter',host),field);else{engine.focus(currentPlace.key);showAt(host,heading);}
      return;
    }
    if(k==='change'){changePlace(b.getAttribute('aria-expanded')!=='true');return;}
    if(b.dataset.glNear){select(b.dataset.glNear);return;}
    if(k==='countries'){chooseCountry(currentPlace.country);return;}
    if(k==='places'){own.countries=false;own.people=null;select(currentPlace.key);return;}
    if(k==='network'||k==='country'){
      const n=$('.wg-people',host);
      if(k==='country')$('[data-net=country]',n)?.click();
      else $('[data-net=city]',n)?.click();
      $('.wn-head h2',n)?.focus({preventScroll:true});n.scrollIntoView({block:'start'});return;
    }
    if(k==='world'||k==='closer'){
      engine.setZoom(k==='world'?1:22); engine.focus(own.selected);return;
    }
    if(k==='uk'||k==='br'){
      const country=k==='uk'?'UK':'Brazil';
      const centre=pins.find(p=>p.country===country&&p.name===(k==='uk'?'London':'Rio de Janeiro'))||pins.find(p=>p.country===country);
      if(centre){engine.setZoom(k==='uk'?7:2.8);select(centre.key);}
      return;
    }
    if('glHop' in b.dataset){
      const {place,i}=stops[+b.dataset.glHop];
      own.offset=Math.max(0,place.songs.findIndex(r=>r.i===i));
      select(place.key,true);
      showAt(map,$('.wg-place h2',host));return;
    }
    if(['both','artist','session','area'].includes(k)){own.offset=0;changeLayer(k);}
    if(k==='plus'||k==='minus')engine.zoom(k==='plus'?1.55:1/1.55);
    if(k==='more'||k==='earlier'){
      own.offset=k==='earlier'?Math.max(0,own.offset-4):own.offset+4>=currentPlace.count?0:own.offset+4;
      draw();tour();
      showAt($('.wg-place',host),$('.wg-place h2',host));
    }
    if(k==='toset')X.open('studio',-1,{source:'route',route:stops.map(x=>cardKey(x.i))});
    if(k==='another'){own.tour++;tour();}
    if(k==='random'&&pins.length>1){
      const other=pins.filter(p=>p.key!==own.selected);select(other[Math.floor(Math.random()*other.length)].key);
    }
    if(k==='play'||k==='listen')playQueue(queue(k==='play'?visible:stops),0);
    if(k==='pick'||k==='picktour'){X.collect((k==='pick'?visible:stops).map(x=>x.i));b.textContent='Picked ✓';}
  };
  changeLayer(own.layer);
  let scroll;
  if(follow&&target[1]==='city'&&own.selected===target[2])scroll=requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!host.isConnected)return;
    const button=$(target[1]==='country'?'[data-net=country]':'[data-gl=network]',host);
    button?.click();
  }));
  return ()=>{if(scroll)cancelAnimationFrame(scroll);engine?.destroy();};
};
