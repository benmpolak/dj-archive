/* A trail is local to this visit. Keep the proof for each hop, including after
   a fork. Never promote album credits or playlist overlap to track credits. */
function wikiTrailLink(i,X,label='Start a record trail'){
  return X.jump('web','trail/'+trackRef(DATA[i],i),label);
}
function wikiTrailCover(i,X,size){
  const v='trail/'+trackRef(DATA[i],i), label='Start a record trail from '+DATA[i].t+' by '+primary(DATA[i]);
  return '<a class="rt-cover" href="'+E(pageUrl({t:'web',v}))+'" data-go="web" data-v="'+E(v)+'" aria-label="'+E(label)+'" title="'+E(label)+'">'+X.cover(i,size)+'</a>';
}
function wikiTrail(panel,X,idx,seed,s){
  const {rows,people,extra}=idx;
  const st=s.trailState||(s.trailState={ids:[seed],links:[],step:0,lens:'p1',offset:0});
  const back=st.back||(st.back=[]),ahead=st.ahead||(st.ahead=[]);
  const lead=i=>wikiMusicKey(primary(DATA[i])), id=i=>trackKey(DATA[i]);
  const exact=e=>e.parts.find(p=>/track/i.test(p.scope));
  const bill=e=>e.parts.find(p=>p.scope==='Artist');
  const part=e=>exact(e)||bill(e);
  const album=i=>DATA[i].al?slvKey(DATA[i]):id(i);
  const btn=(key,val,label,on)=>'<button type="button" data-rt-'+key+'="'+E(String(val))+'"'+
    (on==null?'':' aria-pressed="'+on+'"')+'>'+label+'</button>';
  const cite=(u,n)=>/^https:\/\//i.test(u)?crossSource(u,n):'';
  function proof(p){
    if(!p)return '';
    const src=p.source;
    const ref=typeof src==='object'?null:idx.notes?.raw?.notes?.[src]?.u;
    const url=Array.isArray(src)?src[3]:src?.url||(/^\d+$/.test(ref)?'https://www.discogs.com/release/'+ref:'');
    const name=Array.isArray(src)?src[4]:src?.label||'Discogs';
    return '<span class="rt-role">'+E((p.scope==='Original track'?'Original · ':'')+p.roles.join(' / '))+'</span>'+cite(url,name);
  }
  // Rank direct credits ahead of connections that only exist in this library.
  // A given person can anchor one hop. A spotlight deliberately follows one
  // contributor through several artists instead.
  function choices(n){
    const past=st.ids.slice(0,n+1), i=past[n], blocked=new Set(past.map(id)), albums=new Set(past.map(album));
    const artists=new Set(past.map(lead)), used=new Set(st.links.slice(0,n).map(e=>e.key));
    const candidates=new Map();
    function offer(j,link,score){
      if(!wikiPanelTrack(DATA[j])||blocked.has(id(j))||albums.has(album(j))||used.has(link.key))return;
      if(!lead(j)||artists.has(lead(j))&&link.type!=='Song')return;
      score+=Math.min(12,Math.log2(1+(+DATA[j].pc||0))*2)+(DATA[j].vy?3:0)+Math.min(6,rows[j].size);
      if(artists.has(lead(j)))score-=35;
      if(!candidates.has(id(j))||score>candidates.get(id(j)).score)candidates.set(id(j),{...link,j,score});
    }
    for(const a of rows[i].values()){
      if(!part(a))continue;
      const who=people.get(a.key);
      for(const b of who.on.values()){
        if(!part(b)||!exact(a)&&!exact(b))continue;
        // A repeated lead writing their own material is a poor bridge.
        if(bill(a)&&bill(b)&&lead(i)===lead(b.i))continue;
        const shift=part(a).roles[0]!==part(b).roles[0];
        offer(b.i,{key:'p'+a.key,type:'Credit',name:a.name,k:a.key,left:part(a),right:part(b)},
          80+(shift?11:0)+(exact(a)&&exact(b)?6:0)-Math.log2(who.on.size));
      }
    }
    for(const e of extra.relations.get(i)||[]){
      const from=e.i===i;
      offer(from?e.j:e.i,{key:'r'+e.i+'-'+e.j,type:'Song',name:from?e.kind:e.inverse||e.kind,
        url:e.url,source:e.label,detail:e.detail||e.caption},/remaster|edition/i.test(e.kind)?57:93);
    }
    for(const e of extra.acts.get(i)||[]){
      const from=e.l.includes(i);
      for(const j of from?e.r:e.l)offer(j,{key:'a'+e.url,type:'Artists',name:(from?e.a:e.b)+' · '+(from?e.kind:e.inverse)+' · '+(from?e.b:e.a),url:e.url,source:e.source},68);
    }
    if(!candidates.size){
      for(const l of extra.imprints.get(i)||[]){
        const label=extra.labels.get(l.k);
        for(const [j,r] of label.on)offer(j,{key:'l'+l.k,type:'Label',name:l.name,
          leftRef:l,rightRef:r},40-Math.log2(label.on.size));
      }
      const lists=plOf(DATA[i]).map(([name])=>name);
      if(lists.length){
        if(!idx.trailLists){
          idx.trailLists=new Map();
          DATA.forEach((t,j)=>{for(const [name] of plOf(t)){
            if(!idx.trailLists.has(name))idx.trailLists.set(name,new Set());
            idx.trailLists.get(name).add(j);
          }});
        }
        for(const name of lists){
          const group=idx.trailLists.get(name);
          for(const j of group)offer(j,{key:'m'+name,type:'Your playlist',name},42-Math.log2(group.size));
        }
      }
    }
    const sorted=[...candidates.values()].sort((a,b)=>b.score-a.score||a.j-b.j);
    const seen=new Set(),out=[],more=[];
    for(const e of sorted){(seen.has(e.key)?more:out).push(e);seen.add(e.key);}
    return out.concat(more);
  }
  function extend(){
    while(st.ids.length<6){
      const e=choices(st.ids.length-1)[0];
      if(!e)break;
      st.links.push(e);st.ids.push(e.j);
    }
  }
  if(!st.links.length)extend();
  function note(i){
    const t=DATA[i],list=plOf(t)[0];
    return [t.pc?plural(t.pc,'Spotify play'):'',t.vy?'Vinyl':'',list?.[0]].filter(Boolean).join(' · ');
  }
  function card(i,role,ref){
    const t=DATA[i];
    return '<article class="rt-card"><a class="rt-cover" data-wk-open="surf" data-idx="'+i+'" href="'+E(pageUrl({t:'surf',v:trackRef(t,i)}))+'" aria-label="Follow the music from '+E(t.t)+'" title="Follow the music from this track">'+X.cover(i,132)+'</a><div><small>'+X.artist(i)+(yr(t)?' · '+yr(t):'')+'</small>'+
      '<h3>'+X.link('dig',i,t.t)+'</h3>'+proof(role)+(ref?cite(ref.url,ref.type):'')+
      '<small>'+E(note(i))+'</small><div class="rt-line">'+X.play(i)+X.pick(i)+wikiToWeb(i,'','Credit map')+X.link('surf',i,'Follow →')+'</div></div></article>';
  }
  function spotlight(){
    // Only count each Spotify item once. Catalogue ownership alone carries no play weight.
    const cache=idx.trailRank||(idx.trailRank={});
    if(!cache[st.lens]){
      const result=[];
      for(const [key,p] of people){
        if(p.on.size<2)continue;
        const songs=new Map(),artists=new Set();
        let count=0;
        for(const e of p.on.values()){
          const i=e.i,t=DATA[i];
          if(!exact(e)||bill(e)||!wikiPanelTrack(t)||songs.has(id(i))||!lead(i))continue;
          const v=st.lens==='vy'?(t.vy?1:0):isSp(t)?+t[st.lens]||0:0;
          if(!v)continue;
          songs.set(id(i),{i,v});count+=v;artists.add(lead(i));
        }
        if(artists.size>=2)result.push({key,p,count,artists:artists.size,songs:[...songs.values()].sort((a,b)=>b.v-a.v||a.i-b.i)});
      }
      cache[st.lens]=result.sort((a,b)=>b.count-a.count||b.artists-a.artists||a.p.name.localeCompare(b.p.name));
    }
    return cache[st.lens];
  }
  function follow(row){
    const used=new Set(),ids=[],cuts=new Set();
    for(const {i} of row.songs){
      if(used.has(lead(i))||cuts.has(id(i)))continue;
      cuts.add(id(i));
      used.add(lead(i));ids.push(i);
      if(ids.length>=6)break;
    }
    st.ids=ids;st.step=0;st.spot=row.key;
    st.links=ids.slice(1).map((j,k)=>({key:'p'+row.key,type:'Credit',name:row.p.name,k:row.key,
      left:exact(row.p.on.get(ids[k])),right:exact(row.p.on.get(j)),j}));
  }
  let options=[],ranked=[];
  function draw(){
    const {ids,links,step:n}=st, edge=links[n], i=ids[n];
    const queue=ids.filter(j=>isSp(DATA[j])).map(j=>DATA[j].sid);
    const bridge=edge?'<div class="rt-bridge"><small>'+E(edge.type)+'</small><h3>'+
      (edge.k?wikiToWeb(i,edge.k,edge.name):E(edge.name))+'</h3>'+
      (edge.detail?'<small>'+E(edge.detail)+'</small>':'')+(edge.type==='Your playlist'?X.jump('playlist',edge.name,'Open playlist'):cite(edge.url,edge.source))+
      X.jump('links',trackRef(DATA[i],i)+'~'+trackRef(DATA[edge.j],edge.j),'Compare these tracks →')+'</div>':'';
    options=choices(n).filter(e=>e.j!==edge?.j);
    ranked=spotlight();
    panel.innerHTML='<section class="rt"><div class="rt-line rt-top"><h2>'+(st.spot?'Following '+E(people.get(st.spot).name):'From '+E(DATA[ids[0]].t))+'</h2>'+
      (back.length?btn('undo','','↶ Undo'):'')+(ahead.length?btn('redo','','Redo ↷'):'')+
      (queue.length?'<button type="button" class="wk-button rf-play" data-q="'+E(JSON.stringify(queue))+'">'+
        (queue.length===ids.length?'Play in order':'Play '+queue.length+' on Spotify')+'</button>':'')+
      (ids.length>1?btn('set','','Open '+ids.length+' in Set studio'):'')+'</div>'+
      (ids.length>1?'<p class="rt-invite">Choose a record to see how it connects to the next one.</p>':'')+
      '<div class="rt-strip" aria-label="Records in order">'+ids.map((j,h)=>
        btn('step',h,X.cover(j,42)+'<span><small>'+('0'+(h+1))+' · '+E(primary(DATA[j]))+'</small>'+E(DATA[j].t)+'</span>',h===n||h===n+1)).join('')+'</div>'+
      '<div class="rt-pair" aria-live="polite">'+card(i,edge?.left,edge?.leftRef)+bridge+(edge?card(edge.j,edge.right,edge.rightRef):
        '<p>No further link here yet. Start from a name below or search for another track.</p>')+'</div>'+
      (edge?'<div class="rt-line rt-move">'+(n>0?btn('move',-1,'← Previous'):'')+'<small>Link '+(n+1)+' of '+links.length+'</small>'+
      (n+1<links.length?btn('move',1,'Next link →'):btn('start',edge.j,'Start from here →'))+'</div>':'')+
      (options.length?'<div class="rt-line rt-fork"><h3>Go another way</h3><small>Choose what follows '+E(DATA[i].t)+'. You can undo a change.</small>'+
        (options.length>3?btn('more','','More choices · '+fmt(options.length)):'')+'</div><div class="rt-choices">'+options.slice(st.page||0,(st.page||0)+3).map((e,z)=>
          btn('fork',z+(st.page||0),X.cover(e.j,42)+'<span><small>'+E(e.type+' · '+e.name)+'</small>'+E(primary(DATA[e.j])+' - '+DATA[e.j].t)+'</span>')).join('')+'</div>':'')+
      '<section class="rt-spot"><div class="rt-line"><h2>Who keeps turning up?</h2>'+
        [['p1','Last 12 months'],['pc','All plays'],['vy','On vinyl']].map(([key,name])=>btn('lens',key,name,key===st.lens)).join('')+'</div>'+
      '<p>People credited on tracks by different artists '+(st.lens==='vy'?'in your vinyl collection':'you’ve played on Spotify')+'. Choose a name to hear one track per artist.</p>'+
      '<div class="rt-choices">'+(ranked.slice(st.offset,st.offset+3).map((row,z)=>btn('person',z+st.offset,
        X.cover(row.songs[0].i,48)+'<span>'+E(row.p.name)+'<small>'+E(plural(row.count,st.lens==='vy'?'track':'play')+' · '+plural(row.artists,'artist'))+'</small></span>',st.spot===row.key)).join('')||
        '<p>No cross-artist credits in this selection.</p>')+'</div>'+(ranked.length>3?btn('names','','More names ↻'):'')+'</section></section>';
    markPlaying();
    if(typeof routeChanged==='function')routeChanged();
  }
  // Branching should never cost the listener a route they liked. Keep
  // the links and their original source scopes, even across room changes.
  function snapshot(){
    return {ids:st.ids.slice(),links:st.links.slice(),step:st.step,spot:st.spot,page:st.page||0,lens:st.lens,offset:st.offset};
  }
  function remember(){
    ahead.length=0;
    back.push(snapshot());
    if(back.length>12)back.shift();
  }
  function click(ev){
    const b=ev.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    let focus='[data-rt-step][aria-pressed=true]',top=false;
    if(d.rtSet!=null){X.open('studio',-1,{source:'route',route:st.ids.map(wikiStudioKey)});return;}
    if(d.rtMove!=null)st.step+=+d.rtMove;
    else if(d.rtStep!=null)st.step=Math.max(0,Math.min(+d.rtStep,st.links.length-1));
    else if(d.rtMore!=null){st.page=((st.page||0)+3)<options.length?(st.page||0)+3:0;focus='[data-rt-more]';}
    else if(d.rtFork!=null){
      remember();
      const e=options[+d.rtFork];
      st.spot='';st.ids=st.ids.slice(0,st.step+1).concat(e.j);st.links=st.links.slice(0,st.step).concat(e);
      extend();top=true;
    }else if(d.rtStart!=null){
      remember();st.ids=[+d.rtStart];st.links=[];st.spot='';st.step=0;extend();top=true;
    }else if(d.rtUndo!=null||d.rtRedo!=null){
      const undo=d.rtUndo!=null,from=undo?back:ahead;
      if(!from.length)return;
      (undo?ahead:back).push(snapshot());
      Object.assign(st,from.pop());top=true;
    }
    else if(d.rtLens!=null){st.lens=d.rtLens;st.offset=0;focus='[data-rt-lens][aria-pressed=true]';}
    else if(d.rtNames!=null){st.offset=st.offset+3<ranked.length?st.offset+3:0;focus='[data-rt-names]';}
    else if(d.rtPerson!=null){remember();follow(ranked[+d.rtPerson]);top=true;}
    else return;
    if(d.rtMore==null&&d.rtUndo==null&&d.rtRedo==null&&d.rtLens==null&&d.rtNames==null)st.page=0;
    draw();
    panel.querySelector(focus)?.focus({preventScroll:true});
    if(top)panel.querySelector('.rt-top').scrollIntoView({block:'start'});
    else if(d.rtMove!=null||d.rtStep!=null)panel.querySelector('.rt-pair')?.scrollIntoView({block:'nearest'});
  }
  panel.addEventListener('click',click);draw();
  return ()=>panel.removeEventListener('click',click);
}
