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
  const additions=new Map(),acts=new Map(),relations=new Map(),imprints=new Map(),labels=new Map(),series=[],seen=new Set();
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
    DATA.forEach((t,i)=>ids.set(JSON.stringify([t.sid,t.a,t.t,t.al]),i));
    for(const [n,k] of Object.entries(raw.tracks)){
      const i=ids.get(JSON.stringify(k));
      if(i!=null)map.set(+n,i);
    }
    const refs=raw.sources.map(([k,id])=>({
      scope:/^[sv]$/.test(k)?'Sleeve':'Track',
      url:/^[dv]$/.test(k)?dg+id:mb+(k==='s'?'release/':'recording/')+id,
      label:/^[dv]$/.test(k)?'Discogs':k==='w'?'MusicBrainz · song':'MusicBrainz'
    }));
    for(const [idx,s,cr] of raw.credits)if(map.has(idx)&&refs[s])put(additions,map.get(idx),[refs[s],cr]);
    const types={103:['Member of','Member'],108:['Performs as','Also known as'],895:['Founded','Founded by'],1079:['Renamed','Previously'],722:['Part of','Subgroup']};
    for(const [a,b,lt,gid,left,right] of raw.acts){
      const l=left.map(v=>map.get(v)).filter(Number.isInteger), r=right.map(v=>map.get(v)).filter(Number.isInteger);
      if(!l.length||!r.length||!types[lt])continue;
      const url=mb+'artist/'+gid+'/relationships';
      const pair={a,b,url,kind:types[lt][0],inverse:types[lt][1],l,r};
      for(const i of new Set([...l,...r]))put(acts,i,pair);
    }
    for(const [i,j,k,id] of raw.links)from(map.get(i),map.get(j),k,'',mb+'recording/'+id,'MusicBrainz',inv[k]);
    for(const [name,id,cuts] of raw.works){
      for(let a=0;a<cuts.length;a++)for(let b=0;b<a;b++){
        let [i]=cuts[a],[j]=cuts[b];
        from(map.get(i),map.get(j),'Same composition','',mb+'work/'+id,'MusicBrainz','Same composition',name);
      }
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
  return {raw,additions,acts,relations,imprints,labels,series};
}

function crossSource(url,label){
  return '<a class="wk-link nw-cite" target="_blank" rel="noreferrer noopener" href="'+E(url)+'">'+E(label)+' ↗</a>';
}
function wikiToWeb(i,k,text){
  const v=trackRef(DATA[i],i)+(k?'~'+k:'');
  return '<a class="wk-link nw-open" data-go="web" data-v="'+E(v)+'" href="'+E(pageUrl({t:'web',v}))+'">'+E(text)+'</a>';
}
function wikiFamily(index,i,X){
  const cuts=index.extra.relations.get(i)||[];
  if(!cuts.length)return '';
  return '<section class="nw-family"><h3>Other versions and sources in your archive</h3>'+cuts.slice(0,8).map(e=>{
    const j=i===e.i?e.j:e.i;
    return '<div class="nw-relative">'+X.cover(j,52)+'<div><div class="wk-kicker">'+E(i===e.i?e.kind:e.inverse)+'</div>'+
      wikiToWeb(j,'',primary(DATA[j])+' · '+DATA[j].t)+(e.detail?'<p>'+E(e.detail)+'</p>':'')+' '+crossSource(e.url,e.label)+'</div>'+X.play(j)+X.pick(j)+'</div>';
  }).join('')+'</section>';
}
/* Several views of the same index. Stable hashes open a selected name, a
   specific song or the hand-picked samples directly, even after a refresh. */
labViews.web=function(host,seed,s,X){
  const idx=wikiDigIndex(),{people,rows,extra}=idx;
  const q=sel=>$(sel,host), state=s.networkState||(s.networkState={
    mode:s.v==='songs'?'songs':s.v==='playlists'?'mine':'map',limit:9,shuffle:0,filter:'All'
  });
  const focus=s.v==='all'?'leon ware':s.v.split('~')[1]||'';
  const who=people.get(focus);
  const memo=()=>roomBody.scrollTop;
  const modeNames={map:'Credit map',songs:'Samples & versions',mine:'Between playlists',family:'Bands & labels'};
  const queue=new Map();
  let close, seq=0;
  const order=i=>(isSp(DATA[i])?6:0)+Math.log2(1+(DATA[i].pc||0))*3+(DATA[i].vy?3:0);
  const trail=(ids,label)=>{
    const id=++seq;
    queue.set(id,ids);
    return '<button type="button" class="wk-button" data-nw-set="'+id+'">'+E(label)+'</button>';
  };
  function target(k,i){go('web',trackRef(DATA[i],i)+(k?'~'+k:''),{});}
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
    return '<div class="nw-mini">'+X.cover(i,48)+'<div>'+wikiToWeb(i,'',DATA[i].t)+'<small>'+E(primary(DATA[i]))+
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
    q('.nw-short').innerHTML='<span>Across artists</span>'+names.map(({k,p,n})=>wikiToWeb(best(p),k,p.name+' · '+n)).join('')+
      '<button data-nw-shuffle type="button" class="wk-button">More names ↻</button>';
  }
  host.innerHTML='<div class="nw-main"><div class="nw-head"><h1>The network</h1><div class="nw-search">'+
    '<input type="search" autocomplete="off" placeholder="Find a player, writer, artist or track…" aria-label="Search the credit network" aria-controls="nw-hits" aria-expanded="false"><div id="nw-hits" hidden></div></div></div>'+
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
    hits.innerHTML=(results.map(([k,p])=>wikiToWeb(best(p),k,p.name+' · '+plural(p.on.size,'track'))).join('')+
      X.find(input.value,5).map(i=>wikiToWeb(i,'',DATA[i].t+' · '+primary(DATA[i]))).join(''))||'<span>No matching credit or song.</span>';
    hits.hidden=false;input.setAttribute('aria-expanded','true');
  }
  input.onfocus=input.oninput=search;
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
    panel.innerHTML='<div class="nw-short"></div><div class="nw-drawing"></div><div class="nw-handoff">'+
      X.link('dig',seed,'Read the credits')+X.link('links',seed,'Connect to another record')+X.link('globe',seed,'See the places')+
      X.link('parallel',seed,'Compare its year')+'</div>'+wikiFamily(idx,seed,X);
    shortcuts();
    close=wikiWeb(q('.nw-drawing'),X,idx,seed,focus,target,i=>target('',i));
  }
  function lineage(){
    if(state.filter!=='All')return '';
    const chains=[];
    const hand=extra.series.filter(e=>e.detail);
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
        return '<div><div class="wk-kicker">0'+(j+1)+' · '+(e?E(e.kind):'Start here')+'</div>'+mini(i)+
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
    panel.innerHTML=lineage()+'<p>Both recordings are in your collection. “Same composition” identifies a shared song credit. It doesn’t establish who influenced whom.</p>'+
      pills('filter',options,state.filter)+'<div class="nw-cards">'+list.slice(0,state.limit).map(e=>{
        const named=e.kind==='Same composition';
        return '<article><div class="wk-kicker">'+E(e.kind)+'</div>'+mini(e.i)+
          '<div class="nw-rel">'+E(e.detail||(named?'Two recordings of '+e.caption+'.':e.kind+' link listed by MusicBrainz.'))+'</div>'+
          mini(e.j)+'<footer>'+crossSource(e.url,e.label)+trail([e.j,e.i],named||e.kind==='Version'?'Pair in Set studio':'Build from the source')+'</footer></article>';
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
    const visible=[...acts].sort((a,b)=>b.l.length+b.r.length-a.l.length-a.r.length);
    const start=who?who.name:primary(DATA[seed]);
    const anchor=i=>wikiToWeb(i,'',DATA[i].t);
    const choices=ids=>ids.slice().sort((a,b)=>order(b)-order(a));
    const side=(n,ids)=>{
      const valid=choices(ids).filter(i=>rows[i].has(norm(n)));
      return valid.find(i=>norm(primary(DATA[i]))===norm(n))??valid[0];
    };
    const peopleHTML=visible.map(r=>{
      const a=side(r.a,r.l), b=side(r.b,r.r);
      if(a==null||b==null||a===b)return '';
      return '<article><div class="wk-kicker">'+E(r.kind)+'</div><h3>'+wikiToWeb(a,norm(r.a),r.a)+' → '+wikiToWeb(b,norm(r.b),r.b)+'</h3>'+
      mini(a)+mini(b)+'<footer>'+crossSource(r.url,'MusicBrainz')+trail([a,b],'Pair in Set studio')+'</footer></article>';
    }).filter(Boolean);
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
          return '<article>'+mini(i)+'<footer>'+crossSource(source.url,source.type)+(source.cat?E(source.cat):'')+'</footer></article>';
        }).join('')+'</div>'+more(ordered.length):'<p>No other matches on this label yet.</p>');
    }
    panel.innerHTML='<h2>'+E(start)+'</h2>'+
      (peopleHTML.length?'<p>These links describe the people and bands. Check the credits on each record for the actual line-up.</p><div class="nw-cards">'+peopleHTML.slice(0,state.limit).join('')+'</div>'+more(peopleHTML.length):'')+
      (labelHTML?'<h2>On the same label</h2>'+labelHTML:'')+
      (!peopleHTML.length&&!labelHTML?'<p>No verified band or label links here yet. Try another name or record.</p>':'');
    const chooser=q('.nw-label select');
    if(chooser)chooser.onchange=()=>{state.label=chooser.value;state.limit=9;drawFamily();q('.nw-label select')?.focus({preventScroll:true});};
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
      (filtered.length?'<div class="nw-cards">'+filtered.slice(0,state.limit).map(({x,y})=>'<article><h3>'+mapLink(x)+'</h3>'+
        mini(x.i,role(x))+mini(y.i,role(y))+'<footer>'+X.jump('links',trackRef(DATA[x.i],x.i)+'~'+trackRef(DATA[y.i],y.i),'How they connect →')+trail([x.i,y.i],'Pair in Set studio')+'</footer></article>').join('')+'</div>'+more(filtered.length):
      '<p>No distinct records share an artist or a track credit here. Try another playlist or era.</p>');
    $$('[data-nw-list]',host).forEach(el=>el.onchange=()=>{
      const k=el.dataset.nwList;
      state[k==='From'?'left':'right']=+el.value;state.limit=9;
      drawMine();q('[data-nw-list="'+k+'"]').focus({preventScroll:true});
    });
  }
  function paint(){
    if(close)close();close=null;queue.clear();
    q('.nw-tabs').innerHTML=pills('mode',modeNames,state.mode);
    ({map:drawMap,songs:drawSongs,mine:drawMine,family:drawFamily})[state.mode]();
    q('.nw-foot').innerHTML=(extra.raw?'':'Extra catalogue unavailable. Showing local credits. ')+
      'Track roles refer to the recording or song. Sleeve roles apply to the release. Sources include '+
      crossSource('https://musicbrainz.org/','MusicBrainz')+', '+crossSource('https://www.discogs.com/','Discogs')+' and the linked label and artist credits.';
    markPlaying();
  }
  function click(ev){
    const btn=ev.target.closest('button');
    if(!btn)return;
    const d=btn.dataset;
    if(d.nwSet){
      const ids=queue.get(+d.nwSet);
      if(ids)X.open('studio',-1,{source:'route',route:ids.map(i=>trackKey(DATA[i]))});
      return;
    }
    if(d.nwChain!=null){state.chain=(state.chain||0)+1;paint();q('[data-nw-chain]')?.focus({preventScroll:true});return;}
    if(d.nwShuffle!=null){state.shuffle+=5;shortcuts();return;}
    if(d.nwMode){state.mode=d.nwMode;state.limit=9;paint();q('.nw-tabs [aria-pressed=true]').focus({preventScroll:true});}
    if(d.nwFilter){state.filter=d.nwFilter;state.limit=9;paint();q('.nw-content [aria-pressed=true]')?.focus({preventScroll:true});}
    if(d.nwMore!=null){const pos=memo();state.limit+=12;paint();roomBody.scrollTop=pos;}
  }
  host.addEventListener('click',click);paint();
  return ()=>{close?.();host.removeEventListener('click',click);doc.removeEventListener('pointerdown',outside);doc.removeEventListener('focusin',outside);};
};
