/* The card that was actually followed is the source of truth for a step.
   An overlap found afterwards is additional evidence, never a made-up reason.
   Record IDs use the studio's edition-safe keys. Keep note bodies out of paths. */
var arrivalTrigger,arrivalLookup;
function arrivalText(t,limit=240){
  return typeof t==='string'?t.replace(/\s+/g,' ').trim().slice(0,limit):'';
}
function arrivalIndex(key){
  if(!key)return -1;
  if(!arrivalLookup)arrivalLookup=new Map(DATA.map((_,i)=>[wikiStudioKey(i),i]));
  return arrivalLookup.get(key)??-1;
}
function arrivalTrack(s){
  if(!s)return -1;
  if(s.t==='surf'&&s.surf?.ids?.length)return s.surf.ids.at(-1);
  if(!/^(track|wiki|dig|surf|mine|web|finds|ear|studio|parallel|globe)$/.test(s.t))return -1;
  if(s.t==='web'&&(s.v.includes('~')||s.networkState?.mode&&s.networkState.mode!=='map'))return -1;
  const i=trackIdx(String(s.v).split('~')[0].replace(/^trail\//,''));
  return DATA[i]?i:-1;
}
function arrivalStored(a){
  if(!a||typeof a!=='object')return;
  const out={};
  for(const k of ['from','why','detail','kind','left','right']){
    const value=k==='left'||k==='right'?(typeof a[k]==='string'&&a[k].length<=800?a[k]:''):arrivalText(a[k],260);
    if(value)out[k]=value;
  }
  if(out.why&&out.from)return out;
}
function safeFollowLink(x){
  const kind=arrivalText(x?.kind,80);
  if(!kind)return null;
  if(kind==='Your link')return {kind,why:'You connected these tracks'};
  return {kind,why:arrivalText(x.why),detail:arrivalText(x.detail)};
}
// Capture before a view updates its buttons or closes a sheet. It is only
// valid for the same event, never for a future search or browser Back.
window.addEventListener('click',ev=>{
  arrivalTrigger=null;
  if(ev.button||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
  const node=ev.target.closest?.('a,button,[data-go]');
  if(!node)return;
  const parent=node.closest('[data-route-why]');
  const look=node.closest('#ax-look')&&lookState;
  const stamp=arrivalTrigger={
    why:parent?.dataset.routeWhy,kind:parent?.dataset.routeKind,detail:parent?.dataset.routeDetail,
    left:parent?.dataset.routeFrom,right:parent?.dataset.routeTo,
    release:node.closest('[data-record-role]')?.dataset.recordRole,
    door:node.closest('.rf-nd')?.querySelector('span:last-child')?.textContent,
    search:!!node.closest('.wk-search,.rf-suggest,.rf-search'),
    random:node.dataset.lr==='surprise'||node.dataset.sf==='random',
    back:node.hasAttribute('data-sf-back'),
    playlist:!!node.closest('.pw-ways'),mix:!!(node.closest('.rf-mixlist')||look?.source?.closest('.rf-mixlist')),
    note:node.closest('.rf-tlcr')?.closest('li')?.querySelector('.rf-tt a')?.textContent,
    source:node.closest('[data-wk-open=dig][data-via]')?.dataset.via,
    pair:node.hasAttribute('data-cq-go'),
    look:look&&look.chain.length?{i:look.chain.at(-2)?.i??look.at(look.pos),j:look.chain.at(-1).i,why:look.chain.at(-1).via,detail:look.chain.at(-1).detail}:null
  };
  // Click handlers at later phases run synchronously. A timer also works
  // for native clicks, where microtasks can run between event listeners.
  setTimeout(()=>{if(arrivalTrigger===stamp)arrivalTrigger=null;},0);
},true);
function arrivalJoin(a,b){
  if(!a||!b)return '';
  return a===b?a+' on both tracks':a+' → '+b;
}
function arrivalFacts(i,j){
  const l=DATA[i],r=DATA[j],facts=[];
  if(!l||!r||i===j)return facts;
  const add=(kind,why,detail='')=>{if(why)facts.push({kind,why:arrivalText(why),detail:arrivalText(detail)});};
  if(wikiApi.notes(i).some(x=>x.to===j))add('Your link','You connected these tracks');
  const idx=wikiDigIndex();
  for(const rel of idx.extra.relations.get(i)||[]){
    if(!(rel.i===i&&rel.j===j||rel.i===j&&rel.j===i))continue;
    add('Recording',rel.i===i?rel.kind:rel.inverse||rel.kind,rel.detail||rel.caption);
  }
  // Use only the roles on these two exact tracks. A sleeve, original or
  // different mix can be investigated on the credit page separately.
  const part=e=>e?.parts.find(p=>p.scope==='Track')||e?.parts.find(p=>p.scope==='Artist');
  const shared=[];
  for(const a of idx.rows[i].values()){
    const b=idx.rows[j].get(a.key),x=part(a),y=part(b);
    if(!x||!y||x.scope==='Artist'&&y.scope==='Artist')continue;
    const role=p=>p.roles.filter(k=>!NONMUSIC.test(k)).slice(0,2).join(', ');
    const detail=arrivalJoin(role(x),role(y));
    if(detail)shared.push({name:a.name,detail,score:(x.scope==='Track')+(y.scope==='Track')});
  }
  shared.sort((a,b)=>b.score-a.score);
  for(const x of shared.slice(0,3))add('Credit',x.name,x.detail);
  for(const rel of idx.extra.acts.get(i)||[]){
    if(rel.l.includes(i)&&rel.r.includes(j))add('Artists',rel.a+' · '+rel.kind+' · '+rel.b);
    else if(rel.r.includes(i)&&rel.l.includes(j))add('Artists',rel.b+' · '+(rel.inverse||rel.kind)+' · '+rel.a);
  }
  if(l.al&&recordId(l)===recordId(r)&&primary(l)===primary(r))add('Same release',l.al);
  else if(primary(l)&&primary(l)===primary(r))add('Same artist',primary(l));
  const labels=new Set((idx.extra.imprints.get(j)||[]).map(v=>v.k));
  for(const v of idx.extra.imprints.get(i)||[])if(labels.has(v.k))add('Label',v.name,'Both releases are on this label');
  for(const v of idx.extra.rooms.get(i)||[])if(v.on.has(j)){
    add('Studio',v.name,v.on.get(i)?.track&&v.on.get(j)?.track?'Both tracks have a recording credit here':'Both releases have a link to this studio');
  }
  const right=new Set(plOf(r).map(x=>x[0]));
  const lists=plOf(l).map(x=>x[0]).filter(k=>right.has(k));
  if(lists.length)add('Your playlists',lists.slice(0,2).join(' · ')+(lists.length>2?' and '+(lists.length-2)+' more':''),'You filed both tracks here');
  if(l.fp&&+l.fp===+r.fp&&+l.fp%100>0&&+l.fp%100<=12)add('Your history','Both first played in '+ym(l.fp));
  if(l.tp>0&&r.tp>0&&Math.abs(l.tp-r.tp)<=3)add('Tempo',bpmTxt(l)+' → '+bpmTxt(r)+' BPM','Try the change by ear');
  return facts;
}
function arriveFrom(s,e){
  const d=arrivalTrigger||{};
  if(d.search||d.random)e.newStart=true;
  if(!s&&!d.look)return;
  if(s&&same(s,e)){if(s.arrival)e.arrival=s.arrival;return;}
  const type=s?.t,t=e.t;
  if(['contents','place','playing','index','guide','browse','shop','wall','flip','deck','jacket'].includes(t))return;
  let i=arrivalTrack(s),j=arrivalTrack(e),from=s?stopName(s):'Full archive';
  let kind='',why='',detail='';
  const supply=(k,w,a='')=>{kind=k;why=w;detail=a;};
  const a=DATA[i],b=DATA[j];
  if(e.o?.inspect&&s?.arrival){
    e.arrival={...s.arrival,from:stopName(s)};
    return;
  }
  if(e.o?.lesson&&e.o.lesson[0]===0&&(e.v.endsWith('~leon ware'))){
    const target=trackIdx(e.v.split('~')[0]);
    if(DATA[target])j=target;
    supply('Quick guide','Leon Ware',a&&DATA[j]&&i!==j?a.t+' → '+DATA[j].t:'Follow the writing credits');
  }else if(d.look){
    i=d.look.i;j=d.look.j;from=DATA[i].t;
    supply('Quick look',d.look.why,d.look.detail);
  }else if(d.search||d.random||d.back){
    i=-1;
    if(d.search)from='Music search';
    supply('Your choice',d.search?'You chose a search result':d.random?'You chose a new starting point':'You went back to an earlier record');
  }else if(d.pair&&t==='links'){
    [i,j]=e.v.split('~').map(trackIdx);
    supply('Your choice','You picked both tracks to compare');
  }else if(t==='surf'&&e.o?.connections?.length){
    const link=safeFollowLink(e.o.connections.at(-1));
    if(link){
      i=e.o.stops?.at(-1)??i;
      if(DATA[i])from=DATA[i].t;
      supply(link.kind,link.why||link.kind,link.detail);
    }
  }else if(d.mix&&a&&b){
    const crate=(a.c||[]).find(k=>b.c?.includes(k));
    supply('Mixes into',bpmTxt(a)+' → '+bpmTxt(b)+' BPM',[
      'Energy '+Math.round(100*a.e)+' → '+Math.round(100*b.e)+' out of 100',crate||a.vb].filter(Boolean).join(' · '));
  }else if(d.why){
    if(d.left!=null&&DATA[+d.left])i=+d.left;
    if(d.right!=null&&DATA[+d.right])j=+d.right;
    if(type==='ear'&&s.earPair){i=s.earPair[0];j=s.earPair[1];}
    if(t==='links'&&e.v.includes('~'))[i,j]=e.v.split('~').map(trackIdx);
    supply(d.kind||routeKind(s),d.why,d.detail);
  }else if(d.note){
    supply('Credits','You followed a credit on '+d.note);
  }else if(e.via?.role){
    i=-1;
    from=e.via.rec||from;
    const origin=type==='track'&&a&&NOTES?.byTrack?.[arrivalTrack(s)];
    const note=origin&&NOTES.raw?.notes?.[origin];
    const explicit=a&&note?.tc?.[normTitle(a.t)]?.cr?.some?.(([role,list])=>role===e.via.role&&list.some(n=>norm(n)===norm(e.v)));
    supply(explicit?'Track credit':'Release credit',e.v+' · '+e.via.role);
  }else if(d.door){
    supply('Where next',d.door);
  }else if(type==='playlist'&&b){
    const included=plOf(b).find(([name])=>name===s.v);
    if(included||d.playlist){
      const when=ymS(included?.[1]||'');
      supply('Your playlist',when?'Added '+when:'You chose a track from this playlist',d.playlist?s.routeDetail:'');
    }else supply('Playlist suggestion','You followed a suggestion outside the playlist');
  }else if(type==='links'&&s.v.includes('~')){
    const pair=s.v.split('~').map(trackIdx);
    if(pair.includes(j)){i=pair.find(x=>x!==j)??-1;supply('Comparison','You opened one of the two records');}
  }else if(type==='parallel'&&s.parallelState?.year){
    const st=s.parallelState;
    supply('Parallel Universes',st.mode==='first'?'From your first listens in '+st.year:'From releases in '+st.year);
  }else if(type==='browse'&&wikiListPage(s)==='mine'&&s.v.split('~').length>2&&b){
    supply('My history','You opened a track from this period');
  }else if(type==='web'&&s.networkState?.mode==='trails'){
    const st=s.trailState,link=st?.links?.[st.step];
    if(link&&st.ids.slice(st.step,st.step+2).includes(j)){
      i=st.ids[st.step];j=link.j;
      supply(link.type,link.name,link.left&&link.right?arrivalJoin(link.left.roles.join(', '),link.right.roles.join(', ')):link.detail);
    }
  }else if(type==='artist'&&t==='dig'&&d.source){
    supply('Record Archaeology','You followed '+s.v+' into the credits');
  }else if(type==='record'&&b&&recordId(b)===s.v){
    supply('Record','You chose a track on this release');
  }else if(type==='artist'&&b&&names(b.a).includes(s.v)){
    supply('Artist',s.v+' is billed on this track');
  }else if(['person','artist'].includes(type)&&t==='record'){
    const prefix=s.arrival?.kind?.endsWith('credit')&&s.arrival.from!==e.v.split('|')[0]?s.arrival.from+' → ':'';
    const role=d.release;
    supply(role?'Credits on this record':routeKind(s),prefix+s.v,role||'A record from this page');
  }else if(type==='label'&&['record','track','artist'].includes(t)){
    supply('Label','You followed '+s.v+' to this '+routeKind(e).toLowerCase());
  }else if(type==='crate'&&b&&(b.c||[]).includes(s.v)){
    supply('Crate','Filed under '+s.v);
  }else if(type==='studio'&&b){
    supply('Set studio','You opened a track from Set studio');
  }else if(type==='night'&&b){
    supply('Build a night','You opened a track from your plan');
  }else if(a&&t==='record'&&recordId(a)===e.v){
    supply('Record','This is the release for '+a.t);
  }else if(a&&t==='artist'&&names(a.a).includes(e.v)){
    supply('Artist',e.v+' is billed on this track');
  }else if(a&&t==='playlist'&&plOf(a).some(([name])=>name===e.v)){
    supply('Your playlist','You filed this track on '+e.v);
  }else if(t==='studio'&&e.o?.source==='route'){
    supply('Set studio','You took '+plural(e.o.route.length,'track')+' into Set studio');
  }
  if(!why&&a&&b&&i!==j){
    const fact=arrivalFacts(i,j)[0];
    if(fact)supply('In common',fact.kind+' · '+fact.why,fact.detail);
    else supply('Browsing','You opened another track');
  }
  if(!why&&s&&['track','record','artist','person','label','playlist','web','dig','links','ear','mine','wiki','surf','globe','finds'].includes(type)
      &&['artist','person','label','playlist','track','record'].includes(t)){
    supply(routeKind(s),'You opened the '+routeKind(e).toLowerCase()+' page');
  }
  if(!why)return;
  e.arrival=arrivalStored({from,kind,why,detail,left:DATA[i]?wikiStudioKey(i):'',right:DATA[j]?wikiStudioKey(j):''});
}
function arrivalLine(a){
  if(!a)return '';
  return [a.kind,a.why,a.detail].filter((x,k,all)=>x&&all.indexOf(x)===k).join(' · ');
}
// A short explanation stays alongside the music. Expand it for the
// two actual records, other things they have in common and ways onward.
function mountArrival(s){
  const a=s.arrival;
  if(!a||s!==current||$('.rf-loading',roomBody))return;
  if($('.nw-origin,.cx-arrival',roomBody))return;
  const i=arrivalIndex(a.left),j=arrivalIndex(a.right),pair=DATA[i]&&DATA[j]&&i!==j;
  const kind=a.kind||'Link';
  const quick=$('.wk-shell',roomBody);
  const detail=doc.createElement('details');
  detail.className='aw-link';
  const from=a.from===a.why?'':a.from;
  const note=[a.kind==='Your choice'&&a.why==='Added by hand'?'You chose the next record':a.why,a.detail].filter(Boolean).join(' · ');
  detail.innerHTML='<summary><span class="aw-cue">'+(from?'From '+E(from):E(kind))+'</span>'+
    '<span class="aw-reason">'+E(note)+'</span><span class="aw-more">How you got here</span></summary><div class="aw-body"></div>';
  const content=$('.aw-body',detail);
  const button=(act,label)=>'<button type="button" data-aw="'+act+'">'+E(label)+'</button>';
  function draw(){
    const ctx=pathContexts.get(s),previous=ctx?ctx.bundle.path[ctx.j-1]:stack[pos-1];
    const track=i=>'<div class="aw-record">'+wikiApi.cover(i,44)+'<span><strong>'+E(DATA[i].t)+'</strong><small>'+E(primary(DATA[i]))+'</small></span></div>';
    const proof=(tag,reason,note)=>'<li><span>'+E(tag)+'</span><div>'+E(reason)+(note?' · '+E(note):'')+'</div></li>';
    const facts=pair?arrivalFacts(i,j).filter(f=>f.kind!=='Your link'&&!note.toLowerCase().includes(f.why.toLowerCase())):[];
    const personal=pair&&wikiApi.notes(i).find(x=>x.to===j);
    const compare=pair&&s.t!=='links';
    const play=pair&&isSp(DATA[i])&&isSp(DATA[j])&&DATA[i].sid!==DATA[j].sid;
    content.innerHTML=(pair?'<div class="aw-pair">'+track(i)+'<b aria-hidden="true">→</b>'+track(j)+'</div>':'')+
      '<ul>'+proof(kind,a.why,a.detail)+(personal?.note?proof('Your note',personal.note):'')+'</ul>'+
      (facts.length?'<p>Also in common</p><ul>'+facts.map(f=>proof(f.kind,f.why,f.detail)).join('')+'</ul>':'')+
      '<div class="aw-actions">'+(previous?button('back','← '+stopName(previous)):'')+
      (compare?button('compare','Compare records'):'')+(play?button('play','Play in order'):'')+
      (pair?button('set','Pair in Set studio'):'')+button('trail','See whole trail')+'</div>';
  }
  detail.ontoggle=()=>{s.whyOpen=detail.open;if(detail.open)draw();};
  detail.onclick=ev=>{
    const b=ev.target.closest('[data-aw]');if(!b)return;
    const ctx=pathContexts.get(s);
    switch(b.dataset.aw){
      case 'back':if(ctx)followStop(ctx.bundle,ctx.j-1);else if(pos>0)history.back();break;
      case 'compare':go('links',trackRef(DATA[i],i)+'~'+trackRef(DATA[j],j),{inspect:true});break;
      case 'play':playQueue([DATA[i].sid,DATA[j].sid],0);break;
      case 'set':wikiApi.open('studio',-1,{source:'route',route:[wikiStudioKey(i),wikiStudioKey(j)]});break;
      case 'trail':if(ctx)showRoute(false,ctx.bundle,ctx.j);else showRoute();break;
    }
  };
  if(s.whyOpen){detail.open=true;draw();}
  if(quick)$('.wk-bar',quick).after(detail);
  else roomBody.prepend(detail);
}
function arrivalTrailItem(s){
  const a=s.arrival;
  if(!a)return '';
  const line=arrivalLine(a);
  return '<span class="aw-step">'+E(line)+'</span>';
}
function arrivalPlay(path,at){
  const ids=pathTracks(path.slice(0,at+1)),sids=[...new Set(ids.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid))];
  return sids.length<2?'':'<button type="button" data-aw-listen>Play '+sids.length+' in order</button>';
}
