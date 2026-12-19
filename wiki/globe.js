/* Geography here describes people and recording sessions. Release markets,
   manufacturing, record shops and playback locations are deliberately absent. */
function wikiPlaces() {
  if(wikiPlaces.cache)return wikiPlaces.cache;
  const byName=artistIndex(), byPlace=new Map();
  const textKey=x=>String(x||'').trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const keyFor=(place,country)=>textKey(place)+'|'+textKey(country);
  const active=i=>DATA[i]&&wikiPanelTrack(DATA[i]);
  function add(entry,kind,rows){
    const [name,place,nation,lon,lat,label,url]=entry;
    const country=({'United Kingdom':'UK','United States':'US'})[nation]||nation;
    const ids=[...new Set(rows)].filter(active);
    if(!ids.length||!/^https:\/\//.test(url))return;
    let key=keyFor(place,country);
    const same=byPlace.get(key);
    if(same && place!==country && Math.hypot(same.lon-lon,same.lat-lat)>.65)key+='|'+lon+'|'+lat;
    if(!byPlace.has(key))byPlace.set(key,{key,name:place,country,lon:+lon,lat:+lat,groups:[]});
    const display=kind==='artist'?name:DATA[ids[0]].al;
    const groups=byPlace.get(key).groups;
    if(groups.some(g=>g.kind===kind && g.name===display && g.ids[0]===ids[0]))return;
    const broad=!!entry[7]||place===country||['Texas','Upstate New York','Oxfordshire'].includes(place);
    groups.push({kind,name:display,label,url,ids,broad});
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
  const records=new Map();
  DATA.forEach((t,i)=>{
    const k=slvKey(t);
    if(!records.has(k))records.set(k,[]);
    records.get(k).push(i);
  });
  for(const entry of sessions){
    const i=sidIndex()[entry[0]];
    if(DATA[i])add(entry,'session',[i,...(records.get(slvKey(DATA[i]))||[]).filter(k=>DATA[k].al&&yr(DATA[k])===yr(DATA[i]))]);
  }
  return wikiPlaces.cache=[...byPlace.values()];
}
function wikiLocationIndex(){
  if(wikiLocationIndex.cache)return wikiLocationIndex.cache;
  const places=new Map();
  for(const p of wikiPlaces()) for(const group of p.groups) for(const i of group.ids){
    if(!places.has(i))places.set(i,[]);
    places.get(i).push({p,group});
  }
  return wikiLocationIndex.cache=places;
}
labViews.globe = function(host, seed, s, X) {
  const own=s.globeState||(s.globeState={layer:'both',selected:s.o?.key||'',offset:0,tour:0});
  const cardKey=i=>trackKey(DATA[i]);
  const rank=i=>(i===seed?1e6:0)+(isSp(DATA[i])?1e4:0)+(DATA[i].p1||0)*5+(DATA[i].pc||0);
  const all=wikiPlaces();
  const btn=(name,text,cls='wk-button')=>'<button type="button" class="'+cls+'" data-gl="'+name+'">'+text+'</button>';
  const count=key=>new Set(all.flatMap(p=>p.groups.filter(g=>g.kind===key).map(g=>key==='artist'&&g.url.includes('musicbrainz.org/artist/')?g.url:key==='session'?slvKey(DATA[g.ids[0]]):g.name))).size;
  host.innerHTML='<div class="wg-top"><div><div class="wk-kicker">Music globe</div><h1>Where the music came from</h1></div>'+
    '<div class="wg-modes">'+[['both','All places'],['artist','Artist origins'],['session','Recorded here']].map(([k,v])=>btn(k,v)).join('')+'</div></div>'+
    '<div class="wg-shortcuts">'+btn('world','World')+btn('uk','UK')+btn('br','Brazil')+btn('closer','Zoom to place')+'<span class="wg-near"></span></div>'+
    '<div class="wg-stage"><div class="wg-map"><div class="wg-stat" aria-live="polite"></div><canvas aria-label="Drag the globe to turn it or select a place in the list"></canvas>'+
    '<div class="wg-zoom">'+btn('minus','−','wk-icon')+btn('plus','+','wk-icon')+'</div>'+
    '<div class="wg-base"><span>Drag to spin · Pinch to zoom</span>'+btn('random','Take me somewhere')+'</div></div>'+
    '<div class="wg-results"><label class="wk-kicker" for="wg-place">Choose a place</label><div class="wg-filter"><input type="search" aria-label="Find a place or artist" placeholder="Find a city, country or artist" autocomplete="off"><div class="wg-matches" hidden></div></div><select id="wg-place"></select><div class="wg-place"></div></div></div>'+
    '<section class="wg-tour"></section><p class="wg-credit">Session credits refer to the album. Each track is a way in to that record. Pins represent the city, region or country named in the source. '+fmt(count('artist'))+' artists and '+fmt(count('session'))+' records mapped. '+fmt(wikiLocationIndex().size)+' of '+fmt(DATA.length)+' archive tracks have a location. Some matches are automatic. Follow the credit on each track to check its source. Sources include <a href="https://musicbrainz.org/" target="_blank" rel="noopener">MusicBrainz</a>. Locations adapted from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) and <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.</p>';
  const canvas=$('canvas',host), dropdown=$('#wg-place',host);
  $('[data-gl=minus]',host).setAttribute('aria-label','Zoom out');
  $('[data-gl=plus]',host).setAttribute('aria-label','Zoom in');
  let pins=[],currentPlace,engine,visible=[],stops=[];
  function arrange(p){
    const groups=p.groups.filter(g=>own.layer==='both'||own.layer===g.kind).map(g=>({...g,ids:g.ids.slice().sort((a,b)=>rank(b)-rank(a))})).sort((a,b)=>rank(b.ids[0])-rank(a.ids[0]));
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
    $$('.wg-modes button',host).forEach(b=>b.setAttribute('aria-pressed',b.dataset.gl===layer));
    dropdown.innerHTML=pins.map(p=>'<option value="'+E(p.key)+'">'+E(p.name===p.country?p.country:p.name+' · '+p.country)+' ('+p.count+')</option>').join('');
    const hit=p=>p.songs.some(r=>r.i===seed);
    const p=pins.find(p=>own.selected===p.key)||pins.find(hit)||pins.find(p=>p.name==='Rio de Janeiro')||pins[0];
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
    const neighbours=pins.filter(p=>p.key!==k&&p.country===currentPlace.country).sort((a,b)=>{
      const distance=p=>Math.hypot(p.lat-currentPlace.lat,(p.lon-currentPlace.lon)*Math.cos(currentPlace.lat*Math.PI/180));
      return distance(a)-distance(b);
    }).slice(0,4);
    $('.wg-near',host).innerHTML=neighbours.map(p=>'<button type="button" data-gl-near="'+E(p.key)+'">'+E(p.name)+'</button>').join('');
    engine?.focus(k);draw();tour();
  }
  function queue(items){return items.filter(x=>isSp(DATA[x.i])).map(x=>DATA[x.i].sid)}
  function draw(){
    const p=currentPlace,rows=p.songs;
    if(own.offset>=rows.length)own.offset=0;
    visible=rows.slice(own.offset,own.offset+4);
    const q=queue(visible);
    const fromSeed=all.some(p=>p.groups.some(g=>g.ids.includes(seed)));
    const noPin=!fromSeed && s.v!=='all' && s.v!=='i-1';
    $('.wg-place',host).innerHTML='<h2>'+E(p.name)+'</h2><div class="wg-summary">'+E(p.country)+' · '+plural(rows.length,'track')+'</div>'+
      (noPin?'<small class="wg-missing">No verified location yet for '+E(DATA[seed].t)+'. Showing other records.</small>':'')+
      visible.map(({i,group:g})=>'<article class="wg-song">'+X.cover(i,52)+'<div><h3>'+X.link('wiki',i,DATA[i].t)+'</h3><div>'+X.artist(i)+'</div>'+
        '<a class="wg-source" href="'+E(g.url)+'" target="_blank" rel="noopener noreferrer">'+E(g.kind==='artist'?g.name+' · '+g.label:'Album · '+g.name+' · '+g.label)+' ↗</a></div>'+X.play(i)+X.pick(i)+'</article>').join('')+
      '<div class="wg-actions">'+(q.length?btn('play','▶ Play '+q.length,'wk-button primary'):'')+btn('pick','Pick '+visible.length)+
      (rows.length>4?btn('more',own.offset+4>=rows.length?'Start again':'More →'):'')+'</div>';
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
          const common=(t.c||[]).find(c=>(u.c||[]).includes(c));
          const mood=t.vb && t.vb===u.vb, same=t.tp>0&&u.tp>0&&Math.abs(t.tp-u.tp)<=4;
          const reason=common?'Also '+common:mood?'Also '+t.vb:same?'Within 4 BPM':'Change of scene';
          const weight=(countries.has(place.country)?0:9)+(common?4:0)+(same?3:0)+(mood?3:0)+Math.sin((1+own.tour)*(row.i+13))*2;
          if(!best||weight>best.weight)best={place,row,reason,weight};
        }
      }
      if(!best)break;
      take(best.place,best.row,best.reason);
    }
    const q=queue(stops);
    final.innerHTML='<div class="wg-top"><div><div class="wk-kicker">Across the collection</div><h2>'+E(currentPlace.name)+' and beyond</h2></div><div class="wg-actions">'+(q.length?btn('listen','▶ Play route','wk-button primary'):'')+btn('toset','Open in Set studio')+btn('picktour','Pick route')+btn('another','Another route')+'</div></div>'+
      '<div class="wg-line">'+stops.map(({place:p,i,why},k)=>'<div><button type="button" data-gl-hop="'+k+'"><span>'+String(k+1).padStart(2,'0')+' · '+E(p.name)+'</span>'+X.cover(i,154)+'</button><h3>'+X.link('wiki',i,DATA[i].t)+'</h3>'+X.artist(i)+'<small>'+E(why)+'</small></div>').join('')+'</div>';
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
    if(b.dataset.glNear){select(b.dataset.glNear);return;}
    if(k==='world'||k==='closer'){
      engine.setZoom(k==='world'?1:22); engine.focus(own.selected);return;
    }
    if(k==='uk'||k==='br'){
      const country=k==='uk'?'UK':'Brazil';
      const centre=pins.find(p=>p.name===(k==='uk'?'London':'Rio de Janeiro'))||pins.find(p=>p.country===country);
      if(centre){engine.setZoom(k==='uk'?7:2.8);select(centre.key);}
      return;
    }
    if('glHop' in b.dataset){select(stops[+b.dataset.glHop].place.key);$('.wg-stage',host).scrollIntoView({block:'start'});return;}
    if(['both','artist','session'].includes(k)){own.offset=0;changeLayer(k);}
    if(k==='plus'||k==='minus')engine.zoom(k==='plus'?1.55:1/1.55);
    if(k==='more'){own.offset=own.offset+4>=currentPlace.count?0:own.offset+4;draw();tour();}
    if(k==='toset')X.open('studio',-1,{source:'route',route:stops.map(x=>cardKey(x.i))});
    if(k==='another'){own.tour++;tour();}
    if(k==='random'&&pins.length>1){
      const other=pins.filter(p=>p.key!==own.selected);select(other[Math.floor(Math.random()*other.length)].key);
    }
    if(k==='play'||k==='listen')playQueue(queue(k==='play'?visible:stops),0);
    if(k==='pick'||k==='picktour'){X.collect((k==='pick'?visible:stops).map(x=>x.i));b.textContent='Picked ✓';}
  };
  changeLayer(own.layer);
  return ()=>engine?.destroy();
};
