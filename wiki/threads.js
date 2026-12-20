/* Data has its own request and revision. No listening history is sent.
   Resolve against the full artist, track, album and stable identifier so a
   subsequent import or a duplicate Spotify ID cannot silently move an edge. */
var wikiExtra, wikiPending;
function loadWikiExtra(){
  if(wikiExtra)return Promise.resolve(wikiExtra);
  if(!wikiPending)wikiPending=loadJSON('wiki/constellation.json?v=__CREDITS_REV__').then(raw=>{
    if(raw?.tracks)wikiExtra=raw;
    return wikiExtra;
  }).finally(()=>{wikiPending=null;});
  return wikiPending;
}
function wikiCrosswalk(){
  const identities=new Map(),venues=new Map(),rooms=new Map(),additions=new Map(),acts=new Map(),relations=new Map(),imprints=new Map(),labels=new Map(),series=[],seen=new Set();
  const put=(map,i,item)=>{if(!map.has(i))map.set(i,[]);map.get(i).push(item);};
  const mb='https://musicbrainz.org/', dg='https://www.discogs.com/release/';
  const from=(i,j,kind,detail,url,label,inverse,caption)=>{
    if(!DATA[i]||!DATA[j]||i===j||trackKey(DATA[i])===trackKey(DATA[j]))return;
    const key=Math.min(i,j)+'/'+Math.max(i,j);
    if(seen.has(key))return;
    seen.add(key);
    const edge={i,j,kind,detail,url,label,inverse,caption};
    put(relations,i,edge);put(relations,j,edge);series.push(edge);
  };
  const inv={Sample:'Sampled by',Cover:'Covered by',Remix:'Remixed as',Interpolation:'Interpolated by',Version:'Another version',Remaster:'Remastered as',Edit:'Edited as','A cappella':'A cappella version','Instrumental':'Instrumental version'};
  const sids=new Map();
  DATA.forEach((t,i)=>{if(isSp(t))sids.set(t.sid,sids.has(t.sid)?-1:i);});
  for(const [a,b,k,desc,u,l] of wikiLineage)from(sids.get(a),sids.get(b),k,desc,u,l,inv[k]);
  const raw=wikiExtra;
  if(raw){
    const map=new Map(), ids=new Map();
    const copies=new Map();
    const index=(m,k,i)=>m.set(k,m.has(k)?-1:i);
    DATA.forEach((t,i)=>{
      const k=JSON.stringify([t.sid,t.a,t.t,t.al]);
      index(ids,k,i);
      if(ids.get(k)<0)copies.set(k,true);
    });
    // Do not let the final duplicate silently inherit every edition's credits.
    const edition=new Map();
    DATA.forEach((t,i)=>{
      const k=[t.sid,t.a,t.t,t.al];
      if(copies.has(JSON.stringify(k))||t.did)
        index(edition,JSON.stringify([...k,String(t.did||''),Number(!!t.vy)]),i);
    });
    for(const [n,k] of Object.entries(raw.tracks)){
      const copy=raw.copies?.[n];
      let i=copy?edition.get(JSON.stringify([...k,...copy])):ids.get(JSON.stringify(k));
      // The page removes a misfiled composer from the artist display on
      // Blue Note Sessions. Apply only that same correction to the join.
      if(i==null&&!copy&&k[3]==='Blue Note Sessions'&&k[1].startsWith('Duke Pearson;Nigel Kennedy;')){
        i=ids.get(JSON.stringify([k[0],k[1].slice('Duke Pearson;'.length),k[2],k[3]]));
      }
      if(i!=null&&i>=0)map.set(+n,i);
    }
    // Keep a name shared by unrelated performers separate at the source.
    for(const [n,artist,qualifier,gid] of raw.qualified||[]){
      const i=map.get(n);
      if(i==null||!names(DATA[i].a).some(a=>norm(a)===norm(artist)))continue;
      if(!identities.has(i))identities.set(i,new Map());
      identities.get(i).set(norm(artist),{name:artist+' ('+qualifier+')',url:mb+'artist/'+gid,label:'MusicBrainz'});
    }
    const refs=raw.sources.map(([k,id])=>({
      scope:/^[svb]$/.test(k)?'Sleeve':'Track',
      url:/^[ub]$/.test(k)?id.slice(id.indexOf('|')+1):k==='t'?'https://open.spotify.com/track/'+id:/^[dva]$/.test(k)?dg+id:mb+(k==='s'?'release/':'recording/')+id,
      label:/^[ub]$/.test(k)?id.split('|')[0]:k==='t'?'Spotify · version title':k==='a'?'Discogs · same track on another release':/^[dv]$/.test(k)?'Discogs':k==='w'?'MusicBrainz · song':'MusicBrainz'
    }));
    for(const [idx,s,cr] of raw.credits)if(map.has(idx)&&refs[s])put(additions,map.get(idx),[refs[s],cr]);
    const types={9002:['Solo project of a member of','Member’s solo project'],9001:['Also records as','Also records as'],103:['Member of','Member'],108:['Performs as','Also known as'],895:['Founded','Founded by'],1079:['Renamed','Previously'],722:['Part of','Subgroup']};
    for(const [a,b,lt,gid,left,right] of raw.acts){
      const l=left.map(v=>map.get(v)).filter(Number.isInteger), r=right.map(v=>map.get(v)).filter(Number.isInteger);
      if(!l.length||!r.length||!types[lt])continue;
      const url=gid.startsWith('https://')?gid:gid.startsWith('dg:')?'https://www.discogs.com/artist/'+gid.slice(3):mb+'artist/'+gid+'/relationships';
      const pair={a,b,url,source:gid.startsWith('https://')?'Artist site':gid.startsWith('dg:')?'Discogs':'MusicBrainz',kind:types[lt][0],inverse:types[lt][1],l,r};
      for(const i of new Set([...l,...r]))put(acts,i,pair);
    }
    for(const [i,j,k,id] of raw.links)from(map.get(i),map.get(j),k,'',mb+'recording/'+id,'MusicBrainz',inv[k]);
    for(const [name,id,cuts] of raw.works){
      for(let a=0;a<cuts.length;a++)for(let b=0;b<a;b++){
        let [i]=cuts[a],[j]=cuts[b];
        from(map.get(i),map.get(j),'Same composition','',mb+'work/'+id,'MusicBrainz','Same composition',name);
      }
    }
    for(const [a,b,kind] of raw.editions||[]){
      const i=map.get(a),j=map.get(b);
      if(i==null||!isSp(DATA[i])||j==null)continue;
      const e=kind==='Edit'?'Edit':kind==='Rework'?'Rework':'Remix';
      from(i,j,e,'The named '+e.toLowerCase()+' and the same artist’s other cut are both in your archive.',
        'https://open.spotify.com/track/'+DATA[i].sid,'Spotify · version title','Another '+e.toLowerCase());
    }
    const locations=new Map();
    function locate(id,name,country){
      const key=name.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()+'|'+country.toLowerCase();
      locations.set(id,{name,country,key});
    }
    for(const row of wikiRoomTracks)if(row[9]?.startsWith('m'))locate(row[9],row[1],row[2]);
    for(const [id,,name,country] of wikiRoomLocations)locate('d'+id,name,country);
    for(const [key,name,cuts] of raw.venues||[]){
      const venue={key,name,on:new Map(),location:locations.get(key)};
      for(const [n,id] of cuts){
        const i=map.get(n);
        if(i==null||!wikiPanelTrack(DATA[i]))continue;
        const track=id.includes('-');
        venue.on.set(i,{i,track,url:track?mb+'recording/'+id:dg+id});
        put(rooms,i,venue);
      }
      if(venue.on.size)venues.set(key,venue);
    }
    function addLabel(i,n,did,cat){
      if(!DATA[i]||!n||NOT_LABEL.test(n)||NOT_LABEL2.test(n)||/not on label|unknown label|^self.released|^independent$|^unsigned$|^various$|^none$/i.test(n))return;
      const k=norm(cleanLabel(n));
      if(!k||k.length<2)return;
      if(!labels.has(k))labels.set(k,{name:n,on:new Map()});
      const group=labels.get(k);
      if(group.on.has(i))return;
      const item={k,i,name:n,cat,url:did?dg+did:isSp(DATA[i])?'https://open.spotify.com/track/'+DATA[i].sid:'',type:did?'Discogs':'Spotify edition'};
      group.on.set(i,item);put(imprints,i,item);
    }
    for(const [idx,n,did,cat] of raw.labels)addLabel(map.get(idx),n,did,cat);
    for(const [idx,key] of Object.entries(NOTES?.byTrack||{})){
      const i=+idx,t=DATA[i],d=NOTES.raw?.notes?.[key];
      if(!t||!d?.u||wikiVerifiedCredits.some(r=>r[0]===t.sid&&r[6]))continue;
      if(NOTES.tracksOf[key].some(j=>DATA[j].al!==t.al))continue;
      for(const l of NOTES.labelOf[key]||[])addLabel(i,l.name,d.u,l.cat);
    }
  }
  return {raw,identities,rooms,venues,additions,acts,relations,imprints,labels,series};
}

function crossSource(url,label){
  return '<a class="wk-link nw-cite" target="_blank" rel="noreferrer noopener" href="'+E(url)+'">'+E(label)+' ↗</a>';
}
function wikiToWeb(i,k,text,{why='',credit='',partner=''}={}){
  const v=trackRef(DATA[i],i)+(k?'~'+k:'');
  return '<a class="wk-link nw-open" data-go="web"'+(why?' data-route-why="'+E(why)+'"':'')+
    (credit?' data-nw-credit="'+E(credit)+'" data-nw-partner="'+E(partner)+'"':'')+' data-v="'+E(v)+'" href="'+E(pageUrl({t:'web',v}))+'">'+E(text)+'</a>';
}
function wikiSongContext(edge){
  const title=i=>primary(DATA[i])+' · '+DATA[i].t;
  const why=edge.kind+' · '+title(edge.j)+' / '+title(edge.i);
  return ' data-route-why="'+E(why)+'" data-nw-song="'+edge.j+','+edge.i+'"';
}
function wikiFamily(index,i,X){
  const cuts=index.extra.relations.get(i)||[];
  const locations=index.extra.rooms.get(i)||[];
  const venue=locations.length?'<div class="nw-handoff"><span>Recording credits</span>'+
    locations.map(v=>X.jump('web','rooms/'+v.key,v.name+' · '+(v.on.get(i).track?'track':'release'))).join('')+'</div>':'';
  if(!cuts.length)return venue;
  return venue+'<section class="nw-family"><h3>Other versions and sources in your archive</h3>'+cuts.slice(0,8).map(e=>{
    const j=i===e.i?e.j:e.i;
    return '<div class="nw-relative"'+wikiSongContext(e)+'>'+X.cover(j,52)+'<div><div class="wk-kicker">'+E(i===e.i?e.kind:e.inverse)+'</div>'+
      wikiToWeb(j,'',primary(DATA[j])+' · '+DATA[j].t)+(e.detail?'<p>'+E(e.detail)+'</p>':'')+' '+crossSource(e.url,e.label)+'</div>'+X.play(j)+X.pick(j)+'</div>';
  }).join('')+'</section>';
}
/* Several views of the same index. Stable hashes open a selected name, a
   specific song or the hand-picked samples directly, even after a refresh. */
labViews.web=function(host,seed,s,X){
  const idx=wikiDigIndex(),{people,rows,extra}=idx;
  const q=sel=>$(sel,host), state=s.networkState||(s.networkState={
    room:s.v.startsWith('rooms/')?s.v.slice(6):'',mode:s.pathMode||(s.v.startsWith('trail/')?'trails':s.v.startsWith('rooms/')?'rooms':s.v==='songs'?'songs':s.v==='playlists'?'mine':s.o?.section==='family'?'family':'map'),label:s.o?.label,relation:s.o?.relation,limit:9,shuffle:0,filter:'All'
  });
  const focus=s.v==='all'?'leon ware':s.v.split('~')[1]||'';
  const who=people.get(focus);
  const memo=()=>roomBody.scrollTop;
  const modeNames={map:'Credit map',trails:'Record trails',songs:'Samples & versions',mine:'Between playlists',family:'Bands & labels',rooms:'Recording studios'};
  const queue=new Map();
  const views=state.views||(state.views={});
  const view=()=>views[state.mode]||(views[state.mode]={});
  const changed=()=>{if(typeof routeChanged==='function')routeChanged();};
  let close, seq=0;
  const order=i=>(isSp(DATA[i])?6:0)+Math.log2(1+(DATA[i].pc||0))*3+(DATA[i].vy?3:0);
  const trail=(ids,label)=>{
    const id=++seq;
    queue.set(id,ids);
    return '<button type="button" class="wk-button" data-nw-set="'+id+'">'+E(label)+'</button>';
  };
  function target(k,i,options={}){go('web',trackRef(DATA[i],i)+(k?'~'+k:''),options);}
  function best(p){
    const pinned=p?.on.has(seed)?seed:null;
    return pinned??[...p.on.keys()].sort((a,b)=>order(b)-order(a))[0];
  }
  const mapLink=(e,text)=>wikiToWeb(e.i,e.key,text||e.name);
  const direct=e=>e.parts.some(p=>p.scope==='Artist'||/track/i.test(p.scope));
  const role=e=>{
    const p=e.parts.find(p=>/track/i.test(p.scope))||e.parts.find(p=>p.scope==='Artist')||e.parts[0];
    return (direct(e)?'':'Sleeve · ')+p.roles.slice(0,3).join(', ').replace(/Written[- ]By/ig,'Writer').replace(/Arranged By/ig,'Arranger');
  };
  function mini(i,sub=''){
    return '<div class="nw-mini">'+wikiTrailCover(i,X,48)+'<div>'+wikiToWeb(i,'',DATA[i].t)+'<small>'+X.artist(i)+
      (yr(DATA[i])?' · '+yr(DATA[i]):'')+'</small>'+(sub?'<small class="nw-role">'+E(sub)+'</small>':'')+'</div>'+X.play(i)+X.pick(i)+'</div>';
  }
  function more(n){
    return n<=state.limit?'':'<button class="wk-button nw-more" data-nw-more>Show '+Math.min(12,n-state.limit)+' more</button>';
  }
  function pills(field,options,on){
    return '<div class="nw-pills">'+Object.entries(options).map(([key,label])=>'<button type="button" data-nw-'+field+'="'+E(key)+'" aria-pressed="'+(key===on)+'">'+E(label)+'</button>').join('')+'</div>';
  }
  const star=()=>[...people].filter(([,p])=>p.on.size>=5).map(([k,p])=>{
    const across=new Set(),roles=new Set();
    let known=0;
    for(const e of p.on.values()){
      if(!direct(e))continue;
      across.add(norm(primary(DATA[e.i])));
      if(e.parts.some(part=>/track/i.test(part.scope)))known++;
      e.parts.forEach(part=>part.roles.forEach(r=>roles.add(r)));
    }
    return {k,p,n:across.size,score:across.size+Math.min(roles.size,5)+Math.min(known,6)};
  }).filter(r=>r.n>2).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name));
  const stars=idx.stars||(idx.stars=star());
  function shortcuts(){
    const top=stars.slice(0,90),from=state.shuffle%Math.max(1,top.length);
    const names=top.slice(from).concat(top.slice(0,from)).filter(e=>e.k!==focus).slice(0,5);
    q('.nw-short').innerHTML='<span>Other people to follow</span>'+names.map(({k,p,n})=>wikiToWeb(best(p),k,p.name+' · '+n)).join('')+
      '<button data-nw-shuffle type="button" class="wk-button">More names ↻</button>';
  }
  host.innerHTML='<div class="nw-main"><div class="nw-head"><h1>The network</h1><div class="nw-search">'+
    '<input type="search" autocomplete="off" placeholder="Find a player, artist, track, studio or city…" aria-label="Search the credit network" aria-controls="nw-hits" aria-expanded="false"><div id="nw-hits" hidden></div></div></div>'+
    '<div class="nw-tabs"></div><div class="nw-content"></div><div class="nw-foot"></div></div>';
  const input=q('.nw-search input'),hits=q('#nw-hits');
  function hide(){hits.hidden=true;input.setAttribute('aria-expanded','false');}
  function search(){
    const term=norm(input.value), found=[];
    if(!term){hide();return;}
    for(const [k,p] of people){
      if(!k.includes(term))continue;
      found.push([k,p,k===term?4:k.startsWith(term)?3:k.includes(' '+term)?2:1]);
    }
    const results=found.sort((a,b)=>b[2]-a[2]||b[1].on.size-a[1].on.size).slice(0,6);
    const rooms=[...extra.venues.values()].filter(v=>norm(v.name+' '+(v.location?.name||'')).includes(term))
      .sort((a,b)=>Number(norm(b.name).startsWith(term))-Number(norm(a.name).startsWith(term))||b.on.size-a.on.size).slice(0,4);
    const studios=rooms.map(v=>X.jump('web','rooms/'+v.key,'Studio · '+v.name+(v.location?' · '+v.location.name:''))).join('');
    if(state.mode==='trails'){
      hits.innerHTML=X.find(input.value,8).map(i=>wikiTrailLink(i,X,DATA[i].t+' · '+primary(DATA[i]))).join('') ||
        results.map(([k,p])=>wikiTrailLink(best(p),X,p.name+' · '+DATA[best(p)].t)).join('') || '<span>No matching track.</span>';
    }else hits.innerHTML=(results.map(([k,p])=>wikiToWeb(best(p),k,p.name+' · '+plural(p.on.size,'track'))).join('')+
      studios+X.find(input.value,5).map(i=>wikiToWeb(i,'',DATA[i].t+' · '+primary(DATA[i]))).join(''))||'<span>No matching credit, studio or song.</span>';
    hits.hidden=false;input.setAttribute('aria-expanded','true');
  }
  input.onfocus=search;
  input.oninput=()=>{view().term=input.value;search();};
  q('.nw-search').onkeydown=e=>{
    if(e.key==='Escape'){hide();e.stopPropagation();input.focus();hide();return;}
    if(hits.hidden)return;
    const links=$$('a',hits);
    if(e.key==='Enter'&&e.target===input&&links.length){e.preventDefault();links[0].click();}
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();(links[links.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)]||input).focus();
    }
  };
  const outside=e=>{
    // Safari focuses the scroll container between pointerdown and click
    // on an anchor. Hiding results at that instant loses the click.
    if(e.type==='focusin' && e.target===roomBody)return;
    if(!e.target.closest('.nw-search'))hide();
  };
  doc.addEventListener('pointerdown',outside);doc.addEventListener('focusin',outside);
  const panel=q('.nw-content');
  function drawMap(){
    panel.innerHTML='<div class="nw-drawing"></div><div class="nw-handoff nw-context"></div><div class="nw-short"></div>';
    const rels=new Map();
    for(const i of who?who.on.keys():[seed])for(const r of extra.acts.get(i)||[]){
      for(const [a,b,cuts,description] of [[r.a,r.b,r.r,r.kind],[r.b,r.a,r.l,r.inverse]]){
        if(who?norm(a)!==focus:norm(a)!==norm(primary(DATA[seed])))continue;
        const to=cuts.find(j=>rows[j].has(norm(b))&&j!==seed);
        if(to!=null)rels.set(norm(b),{to,b,description,r});
      }
    }
    const directLinks=[...rels.values()].sort((a,b)=>Number(/also|performs/i.test(b.description))-Number(/also|performs/i.test(a.description)));
    if(directLinks.length)q('.nw-drawing').insertAdjacentHTML('afterend','<div class="nw-handoff">'+
      directLinks.slice(0,4).map(({to,b,description,r})=>'<span data-nw-act="'+E(r.a+'|'+r.b)+'" data-route-why="'+E(relationship(r))+'">'+wikiToWeb(to,norm(b),description+' · '+b)+'</span>').join('')+
      '<button class="wk-button" data-nw-bands>See sources &amp; bands →</button></div>');
    shortcuts();
    q('.nw-short').scrollLeft=view().slider||0;
    q('.nw-short').onscroll=()=>{const strip=q('.nw-short');if(strip)view().slider=strip.scrollLeft;};
    const follow=i=>{
      const t=DATA[i], ref=trackRef(t,i), here=q('.nw-context');
      if(here.dataset.ref===ref)return;
      here.dataset.ref=ref;
      here.innerHTML='<span>Explore '+E(t.t)+'</span>'+X.link('wiki',i,'Track ideas')+
        X.link('mine',i,'My history')+X.link('links',i,'Connect two records')+X.link('globe',i,'Places')+
        X.link('parallel',i,'Compare years')+wikiFamily(idx,i,X);
    };
    close=wikiWeb(q('.nw-drawing'),X,idx,seed,focus,target,(i,opt)=>target('',i,opt),follow);
  }
  function lineage(){
    if(state.filter!=='All')return '';
    const chains=[];
    const hand=extra.series.filter(e=>e.detail&&e.label!=='Spotify · version title');
    for(const middle of hand)for(const last of hand){
      if(middle.i!==last.j||last.i===middle.j)continue;
      chains.push({ids:[middle.j,middle.i,last.i],middle,last});
    }
    if(!chains.length)return '';
    const first=chains.findIndex(c=>c.ids.includes(seed));
    const landing=chains.findIndex(c=>DATA[c.ids[0]].sid==='2B2MpyO86cVAVjNyBDhXYc');
    const n=((first>=0?first:Math.max(0,landing))+(state.chain||0))%chains.length;
    const {ids,middle,last}=chains[n];
    const playable=ids.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid);
    return '<section class="nw-chain"><div class="nw-handoff"><h3>Follow the song</h3><span>'+(n+1)+' / '+chains.length+'</span>'+
      (playable.length===3?'<button class="wk-button rf-play" data-q="'+E(JSON.stringify(playable))+'">Play in order</button>':'')+
      trail(ids,'Open three in Set studio')+(chains.length>1?'<button class="wk-button" data-nw-chain>Another trail →</button>':'')+'</div>'+
      '<div class="nw-sequence">'+ids.map((i,j)=>{
        const e=[null,middle,last][j];
        return '<div'+wikiSongContext(e||middle)+'><div class="wk-kicker">0'+(j+1)+' · '+(e?E(e.kind):'Start here')+'</div>'+mini(i)+
          (e?'<p>'+E(e.detail)+' '+crossSource(e.url,e.label)+'</p>':'')+'</div>';
      }).join('')+'</div></section>';
  }
  function drawSongs(){
    const groups={All:()=>true,Samples:e=>/sample|interpolat/i.test(e.kind),Covers:e=>/cover/i.test(e.kind),
      Versions:e=>!/sample|interpolat|cover/i.test(e.kind)};
    const list=extra.series.filter(groups[state.filter]);
    const other=e=>e.i===seed||e.j===seed?1:0;
    list.sort((a,b)=>other(b)-other(a)||Number(!!b.detail)-Number(!!a.detail)||
      order(b.i)+order(b.j)-order(a.i)-order(a.j));
    const options={};
    for(const [k,filter] of Object.entries(groups)){
      const n=extra.series.filter(filter).length;
      if(n)options[k]=k+' '+n;
    }
    panel.innerHTML='<p class="nw-guide">Choose a <b>title</b> for its credit map or the <b>artwork</b> to start a record trail.</p>'+lineage()+
      '<p>“Same composition” means a shared song credit. It doesn’t establish who influenced whom.</p>'+
      pills('filter',options,state.filter)+'<div class="nw-cards">'+list.slice(0,state.limit).map(e=>{
        const named=e.kind==='Same composition';
        return '<article'+wikiSongContext(e)+'><div class="wk-kicker">'+E(e.kind)+'</div>'+mini(e.i)+
          '<div class="nw-rel">'+E(e.detail||(named?'Two recordings of '+e.caption+'.':e.kind+' link listed by MusicBrainz.'))+'</div>'+
          mini(e.j)+'<footer>'+crossSource(e.url,e.label)+X.jump('links',trackRef(DATA[e.j],e.j)+'~'+trackRef(DATA[e.i],e.i),'Compare →')+trail([e.j,e.i],named||e.kind==='Version'?'Pair in Set studio':'Build from the source')+'</footer></article>';
      }).join('')+'</div>'+more(list.length);
  }
  function drawFamily(){
    const tracks=who?[...who.on.keys()]:[seed], acts=new Set(),labs=new Map();
    for(const i of [seed,...tracks]){
      for(const rel of extra.acts.get(i)||[]){
        if(who && norm(rel.a)!==focus&&norm(rel.b)!==focus)continue;
        if(!who && ![rel.a,rel.b].some(n=>rows[i].has(norm(n))))continue;
        acts.add(rel);
      }
      for(const l of extra.imprints.get(i)||[])if(!labs.has(l.k))labs.set(l.k,l);
    }
    const visible=[...acts].sort((a,b)=>Number(/Also records|Performs/.test(b.kind))-Number(/Also records|Performs/.test(a.kind))||b.l.length+b.r.length-a.l.length-a.r.length);
    const selected=visible.find(r=>r.a+'|'+r.b===state.relation);
    const start=selected?selected.a+' · '+selected.b:who?who.name:primary(DATA[seed]);
    const anchor=i=>wikiToWeb(i,'',DATA[i].t);
    const choices=ids=>ids.slice().sort((a,b)=>order(b)-order(a));
    const side=(n,ids,skip)=>{
      const valid=choices(ids).filter(i=>i!==skip&&rows[i].has(norm(n)));
      return valid.find(i=>norm(primary(DATA[i]))===norm(n))??valid[0];
    };
    const makeCard=r=>{
      let a=side(r.a,r.l), b=side(r.b,r.r,a);
      if(b==null){b=side(r.b,r.r);a=side(r.a,r.l,b);}
      if(a==null||b==null||a===b)return '';
      return '<article data-nw-act="'+E(r.a+'|'+r.b)+'" data-route-why="'+E(relationship(r))+'"><div class="wk-kicker">'+E(r.kind)+'</div><h3>'+wikiToWeb(a,norm(r.a),r.a)+' → '+wikiToWeb(b,norm(r.b),r.b)+'</h3>'+
      mini(a)+mini(b)+'<footer>'+crossSource(r.url,r.source)+trail([a,b],'Pair in Set studio')+'</footer></article>';
    };
    if(state.relation)visible.sort((a,b)=>Number(b.a+'|'+b.b===state.relation)-Number(a.a+'|'+a.b===state.relation));
    const peopleHTML=visible.map(makeCard).filter(Boolean);
    const options=[...labs.values()].sort((a,b)=>Number(b.i===seed)-Number(a.i===seed)||extra.labels.get(b.k).on.size-extra.labels.get(a.k).on.size);
    const lab=options.find(l=>l.k===state.label)||options[0];
    let labelHTML='';
    if(lab){
      const set=extra.labels.get(lab.k);
      const ids=choices([...set.on.keys()]).filter(i=>i!==lab.i);
      const used=new Set(),rest=[],top=[];
      for(const i of ids){const a=norm(primary(DATA[i]));(used.has(a)?rest:top).push(i);used.add(a);}
      const ordered=top.concat(rest);
      labelHTML='<div class="nw-label"><select aria-label="Choose a record label">'+options.map(l=>'<option value="'+E(l.k)+'"'+(lab===l?' selected':'')+'>'+E(l.name)+' ('+extra.labels.get(l.k).on.size+')</option>').join('')+
        '</select><span>On '+anchor(lab.i)+' · '+crossSource(lab.url,lab.type)+'</span></div>'+
        (ordered.length?'<div class="nw-cards">'+ordered.slice(0,state.limit).map(i=>{
          const source=set.on.get(i);
          return '<article data-route-why="'+E('Label · '+lab.name)+'">'+mini(i)+'<footer>'+crossSource(source.url,source.type)+(source.cat?E(source.cat):'')+'</footer></article>';
        }).join('')+'</div>'+more(ordered.length):'<p>No other matches on this label yet.</p>');
    }
    panel.innerHTML=(selected?'<div class="wk-kicker">Bands &amp; aliases</div>':'')+'<h2>'+E(start)+'</h2>'+
      (peopleHTML.length?'<p>These links describe the people and bands. Check the credits on each record for the actual line-up.</p><div class="nw-cards">'+peopleHTML.slice(0,state.limit).join('')+'</div>'+more(peopleHTML.length):'')+
      (labelHTML?'<h2>On the same label</h2>'+labelHTML:'')+
      (!peopleHTML.length&&!labelHTML?'<p>No verified band or label links here yet. Try another name or record.</p>':'');
    const chooser=q('.nw-label select');
    if(chooser)chooser.onchange=()=>{state.label=chooser.value;state.limit=9;drawFamily();changed();q('.nw-label select')?.focus({preventScroll:true});};
  }
  // A room may have one directly credited song and several whole releases.
  // Never upgrade the other cuts on an album to the stronger claim.
  function drawRooms(){
    const all=[...extra.venues.values()];
    if(!all.length){panel.innerHTML='<p>No recording studio credits available.</p>';return;}
    const near=new Set(),selected=who?[...who.on.keys()]:[seed];
    for(const i of selected)for(const v of extra.rooms.get(i)||[])near.add(v);
    const leads=v=>new Set([...v.on.keys()].map(i=>norm(primary(DATA[i])))).size;
    for(const v of all)if(v.leads==null)v.leads=leads(v);
    all.sort((a,b)=>b.leads-a.leads||b.on.size-a.on.size||a.name.localeCompare(b.name));
    const local=all.filter(v=>near.has(v));
    const v=extra.venues.get(state.room)||local[0]||all[0];
    const location=v.location;
    const link=(v,text)=>X.jump('web','rooms/'+v.key,text||v.name);
    const route=s.v.startsWith('rooms/');
    const cuts=[...v.on.values()].sort((a,b)=>Number(b.track)-Number(a.track)||order(b.i)-order(a.i));
    const specific=cuts.filter(e=>e.track);
    const base=state.onlyTracks?specific:cuts;
    const display=state.person?base.filter(({i})=>rows[i].get(state.person)?.parts.some(p=>/track/i.test(p.scope))):base;
    const shelves=new Map();
    for(const e of display){
      const id=slvKey(DATA[e.i]);
      if(!shelves.has(id))shelves.set(id,[]);
      shelves.get(id).push(e);
    }
    const moreByArtist=[],records=[],artists=new Set();
    for(const shelf of shelves.values()){
      const a=norm(primary(DATA[shelf[0].i]));
      (artists.has(a)?moreByArtist:records).push(shelf);
      artists.add(a);
    }
    const set=records.slice(0,8).map(list=>list[0].i);
    records.push(...moreByArtist);
    // Find credited players spanning more than one of the artists here.
    const players=new Map();
    for(const {i} of base)for(const e of rows[i].values()){
      if(!e.parts.some(p=>/track/i.test(p.scope)))continue;
      if(!players.has(e.key))players.set(e.key,{e,leads:new Set()});
      players.get(e.key).leads.add(norm(primary(DATA[i])));
    }
    const shared=[...players.values()].filter(x=>x.leads.size>1).sort((a,b)=>b.leads.size-a.leads.size);
    const covers=records.map(shelf=>shelf[0].i).filter(i=>X.art(i)).slice(0,3);
    const art=covers.length===3?'<div class="nw-stack" aria-hidden="true">'+covers.map(i=>X.cover(i,74)).join('')+'</div>':'';
    const venueUrl=v.key[0]==='d'?'https://www.discogs.com/label/'+v.key.slice(1):'https://musicbrainz.org/place/'+v.key.slice(1);
    const options=route?all:local.concat(all.filter(v=>!near.has(v)));
    const recLink=e=>crossSource(e.url,e.track?'Track · MusicBrainz':'Release · Discogs');
    const row=e=>'<div data-route-why="'+E((e.track?'Recording studio · ':'Studio on the release · ')+v.name)+'">'+
      mini(e.i,state.person?role(rows[e.i].get(state.person)):'')+'<div class="nw-source">'+recLink(e)+'</div></div>';
    panel.innerHTML='<div class="nw-venue-select"><label>Recording studio<select aria-label="Recording studio">'+
      options.map(p=>'<option value="'+E(p.key)+'"'+(p===v?' selected':'')+'>'+E(p.name+(p.location&&!norm(p.name).includes(norm(p.location.name))?' · '+p.location.name:'')+' ('+p.on.size+')')+'</option>').join('')+
      '</select></label><small>Find a studio or city in the search above.</small></div>'+
      (!route&&local.length?'<div class="nw-handoff"><span>On records with '+E(who?.name||primary(DATA[seed]))+'</span>'+local.slice(0,6).map(x=>link(x)).join('')+'</div>':
       !route?'<p>No studio confirmed for this selection. Explore another recording credit below.</p>':'')+
      '<header class="nw-venue-head">'+art+'<div class="nw-head-name"><div class="wk-kicker">Recording credits</div><h2>'+E(v.name)+'</h2>'+
      '<div class="nw-handoff">'+(location?X.jump('globe','city/'+location.key,location.name+' · '+location.country+' ↗'):'')+
      crossSource(venueUrl,'Studio profile')+'</div></div><div>'+
      '<span>'+plural(v.leads,'artist')+' · '+plural(cuts.length,'track')+'</span>'+
      (set.length>1?trail(set,'One per artist · '+set.length+' in Set studio'):'')+'</div></header>'+
      '<p>Some albums were made in several studios. Choose track credits to see which cuts were recorded here.</p>'+
      '<div class="nw-handoff"><button class="wk-button" data-nw-exact aria-pressed="'+!!state.onlyTracks+'"'+(!specific.length&&!state.onlyTracks?' disabled':'')+'>Track credits only · '+specific.length+'</button>'+
      '<span>'+plural(shelves.size,'record')+' shown</span></div>'+
      (shared.length?'<div class="nw-handoff nw-players"><span>Filter by musician</span>'+
        shared.slice(0,6).map(x=>'<button class="wk-button" data-nw-who="'+E(x.e.key)+'" aria-pressed="'+(state.person===x.e.key)+'">'+E(x.e.name)+' · '+x.leads.size+'</button>').join('')+'</div>':'')+
      (state.person?'<div class="nw-handoff">'+mapLink(players.get(state.person).e,'Open '+people.get(state.person).name+' in the network →')+
        '<button class="wk-button" data-nw-who="">All musicians ×</button></div>':'')+
      (records.length?'<div class="nw-cards">'+records.slice(0,state.limit).map(list=>{
        const e=list[0],t=DATA[e.i];
        return '<article data-route-why="'+E((e.track?'Recording studio · ':'Studio on the release · ')+v.name)+'"><h3>'+X.link('wiki',e.i,t.al||t.t)+'</h3>'+row(e)+
          (list.length>1?'<details data-nw-cut="'+e.i+'"'+(state.expanded?.includes(e.i)?' open':'')+'><summary>'+plural(list.length-1,'more track')+'</summary>'+list.slice(1).map(row).join('')+'</details>':'')+'</article>';
      }).join('')+'</div>'+more(records.length):'<p>No individually credited recordings for this studio.</p>')+
      '<h2>More places to dig</h2><div class="nw-handoff">'+all.filter(x=>x!==v&&x.leads>1).slice(state.nextPlace||0,(state.nextPlace||0)+6).map(x=>link(x,x.name+' · '+x.leads)).join('')+
      '<button class="wk-button" data-nw-places>Other studios ↻</button></div>';
    for(const details of $$('[data-nw-cut]',host))details.ontoggle=()=>{
      if(!details.isConnected)return;
      const cuts=new Set(state.expanded||[]),i=+details.dataset.nwCut;
      if(details.open)cuts.add(i);else cuts.delete(i);
      state.expanded=[...cuts];
    };
    q('.nw-venue-select select').onchange=e=>go('web','rooms/'+e.target.value,{});
  }
  function drawMine(){
    // Build a reverse index of direct artist and song credits on the two
    // selected lists. A track saved to both lists cannot bridge itself.
    if(!idx.archiveLists){
      const lists=[];
      for(const name of LEDGER?.names||[]){
        const ids=Object.keys(LEDGER.byName[name]||{}).map(sid=>sidIndex()[sid]).filter(i=>DATA[i]&&wikiPanelTrack(DATA[i])&&!idx.clashes.has(DATA[i].sid));
        if(ids.length)lists.push({name,ids,type:'Playlists'});
      }
      const eras=new Map();
      DATA.forEach((t,i)=>{if(t.era && wikiPanelTrack(t)){
        if(!eras.has(t.era))eras.set(t.era,[]);
        eras.get(t.era).push(i);
      }});
      for(const [name,ids] of eras)lists.push({name,ids,type:'Eras'});
      idx.archiveLists=lists.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
    }
    const lists=idx.archiveLists;
    if(lists.length<2){panel.innerHTML='<p>Add two playlists to compare their credits.</p>';return;}
    const big=lists.map((l,n)=>({l,n})).filter(x=>x.l.type==='Playlists').sort((a,b)=>b.l.ids.length-a.l.ids.length);
    const left=state.left??big.find(x=>x.l.ids.includes(seed)&&x.l.ids.length>=20)?.n??big[0]?.n??0;
    const right=state.right??big.find(x=>x.n!==left)?.n??(left?0:1);
    state.left=left;state.right=right;
    const a=lists[left],b=lists[right],keys=new Set(a.ids.map(i=>trackKey(DATA[i]))),shared=new Set(b.ids.filter(i=>keys.has(trackKey(DATA[i]))).map(i=>trackKey(DATA[i])));
    const invert=l=>{
      const out=new Map();
      for(const i of l.ids){
        if(shared.has(trackKey(DATA[i])))continue;
        for(const [k,e] of rows[i])if(direct(e)){
          if(!out.has(k))out.set(k,[]);
          out.get(k).push(e);
        }
      }
      return out;
    };
    const A=invert(a),B=invert(b), pairs=[];
    const part=e=>e.parts.some(p=>/track/i.test(p.scope));
    const weight=e=>(part(e)?30:0)+order(e.i)+(e.i===seed?22:0);
    const sort=(a,b)=>weight(b)-weight(a);
    for(const [k,list] of A){
      if(!B.has(k))continue;
      let best=null;
      for(const x of list.sort(sort).slice(0,5))for(const y of B.get(k).sort(sort).slice(0,5)){
        if(trackKey(DATA[x.i])===trackKey(DATA[y.i]))continue;
        const across=norm(primary(DATA[x.i]))!==norm(primary(DATA[y.i]));
        const score=(across?85:0)+weight(x)+weight(y);
        if(!best||score>best.score)best={x,y,score,across};
      }
      if(best)pairs.push(best);
    }
    const seen=new Set();
    const filtered=pairs.sort((x,y)=>y.score-x.score).filter(({x,y})=>{
      const id=x.i+'/'+y.i;
      if(seen.has(id))return false;
      seen.add(id);return true;
    });
    function selector(k,n,except){
      return '<label>'+k+'<select data-nw-list="'+k+'">'+['Playlists','Eras'].map(type=>'<optgroup label="'+type+'">'+
        lists.map((l,i)=>l.type===type?'<option value="'+i+'"'+(n===i?' selected':'')+(except===i?' disabled':'')+'>'+E(l.name)+' ('+l.ids.length+')</option>':'').join('')+'</optgroup>').join('')+'</select></label>';
    }
    const sequence=[...new Set(filtered.slice(0,4).flatMap(({x,y})=>[x.i,y.i]))];
    panel.innerHTML='<p>Pick two playlists or eras. Find a musician who connects a record exclusive to each side.</p>'+
      '<div class="nw-choose">'+selector('From',left,right)+selector('To',right,left)+'</div>'+
      '<div class="nw-handoff"><span>'+plural(filtered.length,'pair')+' · '+shared.size+' shared tracks left out</span>'+
      (sequence.length?trail(sequence,'Build a '+sequence.length+'-track set'):'')+'</div>'+
      (filtered.length?'<div class="nw-cards">'+filtered.slice(0,state.limit).map(({x,y})=>'<article data-nw-lists="'+E(x.key)+'" data-route-why="'+E(x.name+' · '+role(x)+' on '+DATA[x.i].t+' / '+role(y)+' on '+DATA[y.i].t)+'"><h3>'+mapLink(x)+'</h3>'+
        mini(x.i,role(x))+mini(y.i,role(y))+'<footer>'+X.jump('links',trackRef(DATA[x.i],x.i)+'~'+trackRef(DATA[y.i],y.i),'How they connect →')+trail([x.i,y.i],'Pair in Set studio')+'</footer></article>').join('')+'</div>'+more(filtered.length):
      '<p>No distinct records share an artist or a track credit here. Try another playlist or era.</p>');
    $$('[data-nw-list]',host).forEach(el=>el.onchange=()=>{
      const k=el.dataset.nwList;
      state[k==='From'?'left':'right']=+el.value;state.limit=9;
      drawMine();changed();q('[data-nw-list="'+k+'"]').focus({preventScroll:true});
    });
  }
  const relationship=r=>r.a+' · '+r.kind.toLowerCase()+' · '+r.b;
  // Look up both endpoints in the current catalogue. Only display a reason
  // when this exact recording still belongs to the original relationship.
  function origin(){
    if(!['map','trails'].includes(state.mode))return '';
    const rel=state.relation&&(extra.acts.get(seed)||[]).find(r=>r.a+'|'+r.b===state.relation);
    if(rel)return '<aside class="nw-origin"><span>Artist connection</span>'+E(relationship(rel))+' '+crossSource(rel.url,rel.source)+'</aside>';
    const edge=s.o?.song&&(extra.relations.get(seed)||[]).find(e=>trackKey(DATA[seed===e.i?e.j:e.i])===s.o.song);
    if(!edge)return '';
    const title=i=>i===seed&&state.mode==='map'?E(DATA[i].t+' · '+primary(DATA[i])):wikiToWeb(i,'',DATA[i].t+' · '+primary(DATA[i]));
    const pair=[edge.j,edge.i].map(i=>trackRef(DATA[i],i)).join('~');
    return '<aside class="nw-origin"'+wikiSongContext(edge)+'>'+title(edge.j)+' <span>'+E(edge.inverse||edge.kind)+'</span> '+
      title(edge.i)+' '+crossSource(edge.url,edge.label)+' '+X.jump('links',pair,'Compare →')+'</aside>';
  }
  function paint(){
    if(close)close();close=null;queue.clear();q('.nw-origin')?.remove();
    q('.nw-tabs').innerHTML=pills('mode',modeNames,state.mode);
    // Keep the active mode in sight when returning to a narrow view.
    const tabs=q('.nw-tabs .nw-pills'), active=tabs.querySelector('[aria-pressed=true]');
    if(active&&tabs.scrollWidth>tabs.clientWidth){
      tabs.scrollLeft=active.getBoundingClientRect().left-tabs.getBoundingClientRect().left-(tabs.clientWidth-active.offsetWidth)/2;
    }
    input.value=view().term||'';
    hide();
    input.placeholder=state.mode==='trails'?'Start a trail from a track or artist…':'Find a player, artist, track, studio or city…';
    input.setAttribute('aria-label',input.placeholder);
    ({map:drawMap,trails:()=>{close=wikiTrail(panel,X,idx,seed,s);},songs:drawSongs,mine:drawMine,family:drawFamily,rooms:drawRooms})[state.mode]();
    panel.insertAdjacentHTML('beforebegin',origin());
    q('.nw-foot').innerHTML=(extra.raw?'':'Extra catalogue unavailable. Showing local credits. ')+
      'Track roles refer to the recording or song. Sleeve roles apply to the release. Sources include '+
      crossSource('https://musicbrainz.org/','MusicBrainz')+', '+crossSource('https://www.discogs.com/','Discogs')+' and the linked label and artist credits.';
    markPlaying();
    changed();
  }
  function switchTo(mode){
    if(mode===state.mode)return;
    Object.assign(view(),{limit:state.limit,scroll:memo()});
    state.mode=mode;
    state.limit=view().limit||9;
    paint();
    roomBody.scrollTop=view().scroll||0;
    q('.nw-tabs [aria-pressed=true]').focus({preventScroll:true});
  }
  function click(ev){
    const route=ev.target.closest('a[data-go="web"]');
    const link=ev.target.closest('a[data-go="links"]');
    if((route||link)&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey){
      const node=route||link,opt={};
      const list=node.closest('[data-nw-lists]')?.dataset.nwLists;
      if(link&&link.closest('[data-nw-song]'))opt.songPair=true;
      if(link&&list){
        opt.credit=list;
        const names=[state.left,state.right].map(index=>idx.archiveLists[index].name);
        opt.fromList=names[0];opt.toList=names[1];
      }
      if(route){
        const root=route.closest('[data-nw-credit]')?.dataset;
        const rel=route.closest('[data-nw-act]')?.dataset.nwAct;
        const pair=route.closest('[data-nw-song]')?.dataset.nwSong;
        if(rel)opt.relation=rel;
        if(root){opt.credit=root.nwCredit;opt.partner=root.nwPartner;}
        if(pair){
          const i=trackIdx(route.dataset.v.replace(/^trail\//,''));
          const [a,b]=pair.split(',').map(Number);
          if(i===a||i===b)opt.song=trackKey(DATA[i===a?b:a]);
        }
      }
      if(Object.keys(opt).length&&node.dataset.v!==s.v){
        ev.preventDefault();ev.stopPropagation();hide();
        go(node.dataset.go,node.dataset.v,opt);return;
      }
    }
    if(route&&route.dataset.v===s.v&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey){
      ev.preventDefault();ev.stopPropagation();hide();
      if(route.classList.contains('nw-open'))switchTo('map');
      else if(route.dataset.v.startsWith('trail/'))switchTo('trails');
      else if(route.dataset.v.startsWith('rooms/'))switchTo('rooms');
      q('.nw-content').scrollIntoView({block:'start'});
      return;
    }
    const btn=ev.target.closest('button');
    if(!btn)return;
    const d=btn.dataset;
    if(d.nwSet){
      const ids=queue.get(+d.nwSet);
      if(ids)X.open('studio',-1,{source:'route',route:ids.map(wikiStudioKey)});
      return;
    }
    if(d.nwChain!=null){state.chain=(state.chain||0)+1;paint();q('[data-nw-chain]')?.focus({preventScroll:true});return;}
    if(d.nwShuffle!=null){state.shuffle+=5;shortcuts();return;}
    if(d.nwWho!=null){
      const saved=memo();state.person=state.person===d.nwWho?'':d.nwWho;
      state.limit=9;paint();roomBody.scrollTop=saved;
      $$('[data-nw-who]',host).find(b=>b.dataset.nwWho===d.nwWho)?.focus({preventScroll:true});return;
    }
    if(d.nwExact!=null){
      state.person='';
      state.onlyTracks=!state.onlyTracks;state.limit=9;paint();
      q('[data-nw-exact]').focus({preventScroll:true});return;
    }
    if(d.nwPlaces!=null){
      const saved=memo();
      state.nextPlace=(state.nextPlace||0)+6;
      if(state.nextPlace>=Array.from(extra.venues.values()).filter(v=>v.leads>1).length-1)state.nextPlace=0;
      paint();roomBody.scrollTop=saved;q('[data-nw-places]').focus({preventScroll:true});return;
    }
    if(d.nwMode||d.nwBands!=null)switchTo(d.nwMode||'family');
    if(d.nwFilter){state.filter=d.nwFilter;state.limit=9;paint();q('.nw-content [aria-pressed=true]')?.focus({preventScroll:true});}
    if(d.nwMore!=null){
      const pos=memo(),n=state.limit,section=$$('.nw-cards',panel).indexOf(btn.previousElementSibling);
      state.limit+=12;paint();roomBody.scrollTop=pos;
      $$('.nw-cards',panel)[section]?.children[n]?.querySelector('a')?.focus({preventScroll:true});
    }
  }
  host.addEventListener('click',click);paint();
  return ()=>{close?.();host.removeEventListener('click',click);doc.removeEventListener('pointerdown',outside);doc.removeEventListener('focusin',outside);};
};
