/* An in-place look at a track. Keep list selection, the current room and
   playback intact while browsing. Opening a full page is a separate choice. */
var lookDialog, lookState, lookTableIndex;
function quickIcon(){
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="6" cy="5" r="2.7"/><circle cx="6" cy="19" r="2.7"/><circle cx="18" cy="5" r="2.7"/><path d="M6 8v8M6 16C6 10 18 14 18 8"/></svg>';
}
function quickIndex(t){
  if(!lookTableIndex)lookTableIndex=new WeakMap(DATA.map((t,i)=>[t,i]));
  return lookTableIndex.get(t);
}
function quickOpen(source){
  const table=source.hasAttribute('data-quick-row');
  const row=source.closest('tr[data-i]');
  const scope=source.closest('.rf-s,.rf-tracks,.ab-items,.pw-ways,.wk-view')||roomBody;
  const item=b=>Number(b.dataset.quickTrack??b.dataset.v);
  const list=table?filtered.slice():Array.from(new Set($$('[data-quick-track],a.rf-jump[data-go=jump]',scope).map(item).filter(i=>DATA[i])));
  const initial=table?+row.dataset.i:list.indexOf(item(source));
  const at=n=>table?quickIndex(list[n]):list[n];
  if(initial<0||!DATA[at(initial)])return;
  const title=table?(filtered.length===DATA.length?'Full archive':'Filtered list'):current?stopName(current):'Archive';
  const st=lookState={pos:initial,list,at,source,table,title,chain:[],seq:0};
  const d=lookDialog||(lookDialog=doc.createElement('dialog'));
  if(!d.isConnected){
    d.id='ax-look';d.setAttribute('aria-label','Explore tracks');body.appendChild(d);
    d.addEventListener('click',lookClick);
    d.addEventListener('keydown',ev=>{
      if(ev.altKey||ev.ctrlKey||ev.metaKey||!['ArrowRight','ArrowLeft'].includes(ev.key))return;
      ev.preventDefault();ev.stopPropagation();
      $(ev.key==='ArrowRight'?'[data-look=next]':'[data-look=prev]',d)?.click();
    });
    d.addEventListener('cancel',ev=>{ev.preventDefault();endLook();});
    window.addEventListener('popstate',()=>{if(d.open)endLook();});
  }
  paintLook(st);
  if(!d.open)d.showModal();
}
function previewPath(st){
  const path=[st.at(st.pos),...st.chain.map(x=>x.i)].map((i,j)=>({
    t:'track',v:trackRef(DATA[i],i),routeTitle:DATA[i].t,routeDetail:primary(DATA[i]),
    arrival:j?arrivalStored({kind:'Quick look',from:DATA[st.chain[j-2]?.i??st.at(st.pos)].t,
      why:st.chain[j-1].via,detail:st.chain[j-1].detail,left:wikiStudioKey(st.chain[j-2]?.i??st.at(st.pos)),right:wikiStudioKey(i)}):null
  }));
  return {path,name:stopName(path[0])+' → '+stopName(path.at(-1)),landing:st.title};
}
function endLook(){
  const old=lookState;
  if(old?.chain.length)storeBranch(previewPath(old));
  lookState=null;
  if(lookDialog?.open)lookDialog.close();
  if(old?.source.isConnected)old.source.focus({preventScroll:true});
}
function lookLink(type,value,copy,cls=''){
  return '<a class="'+cls+'" href="'+E(pageUrl({t:type,v:value}))+'" data-look-page="'+type+'" data-ref="'+E(String(value))+'">'+copy+'</a>';
}
function lookClick(ev){
  const st=lookState,el=ev.target.closest('button,a');
  if(!st||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;
  if(ev.target===lookDialog){endLook();return;}
  if(!el||el.disabled)return;
  const i=st.chain.at(-1)?.i??st.at(st.pos),k=el.dataset.look;
  if(el.dataset.lookPage){
    ev.preventDefault();
    const type=el.dataset.lookPage,v=el.dataset.ref;
    if(st.table){
      const tr=st.source.closest('tr');
      if(tr)cameFromRow={track:filtered[+tr.dataset.i],y:tr.getBoundingClientRect().top,x:$('#table-wrap').scrollLeft};
    }
    const stops=[st.at(st.pos),...st.chain.map(x=>x.i)];
    const source=current?.t==='playlist'?current.v:null;
    const opts=type==='surf'?{stops:stops.slice(-32,-1),connections:st.chain.slice(-31).map(x=>({kind:'Connected records',why:x.via,detail:x.detail})),source}:null;
    endLook();
    go(type,v,opts);
    return;
  }
  if(k==='trail'){
    const bundle=previewPath(st);
    showRoute(!current,bundle,bundle.path.length-1);
    return;
  }
  if(k==='play'){playQueue([DATA[i].sid],0);return;}
  if(k==='close'){endLook();return;}
  if(k==='list'){endLook();if(!st.table){keepList=true;if(wallOn)setWall(false);jumpTo(i);}return;}
  if(k==='back'){storeBranch(previewPath(st));st.chain.pop();}
  else if(k==='prev'||k==='next'){
    const n=st.pos+(k==='prev'?-1:1);
    if(n<0||n>=st.list.length)return;
    if(st.chain.length)storeBranch(previewPath(st));
    st.pos=n;st.chain=[];
  }else if(k==='follow'){
    const j=+el.dataset.follow;
    if(!DATA[j])return;
    st.chain.push({i:j,via:el.dataset.via,detail:el.dataset.detail});
  }else return;
  paintLook(st);
  ($(k==='prev'||k==='next'?'[data-look='+k+']:not(:disabled)':'h2',lookDialog)||$('h2',lookDialog)).focus({preventScroll:true});
}
function paintLook(st){
  const d=lookDialog,X=wikiApi,seq=++st.seq;
  const i=st.chain.at(-1)?.i??st.at(st.pos),t=DATA[i],ref=trackRef(t,i),artist=primary(t);
  const btn=(k,txt,disabled=false)=>'<button type="button" data-look="'+k+'"'+(disabled?' disabled':'')+'>'+txt+'</button>';
  const previous=st.chain.length?DATA[st.chain.at(-2)?.i??st.at(st.pos)]:null;
  d.innerHTML='<div class="ql-card"><header><div><small>'+E(st.title)+'</small><span>'+fmt(st.pos+1)+' of '+fmt(st.list.length)+'</span></div>'+
    (st.list.length>1?btn('prev','Previous',st.pos===0)+btn('next','Next',st.pos===st.list.length-1):'')+
    '<button type="button" data-look="close" aria-label="Close and return to '+E(st.title)+'" autofocus>×</button></header>'+
    '<div class="ql-scroll">'+(previous?'<div class="ql-return">'+btn('back','← '+E(previous.t))+'<span>'+E([st.chain.at(-1).via,st.chain.at(-1).detail].filter(Boolean).join(' · '))+'</span></div>':'')+
    '<div class="ql-song">'+X.cover(i,92)+'<div><h2 tabindex="-1">'+E(t.t)+'</h2>'+
    (artist?lookLink('artist',artist,E(artist)+' ↗'):'')+(t.al?' · '+lookLink('record',recordId(t),E(t.al)):'')+'</div></div>'+
    '<div class="ql-primary">'+(isSp(t)?btn('play','▶ Play'):'')+X.pick(i)+
    (previous?btn('trail','Trail · '+(1+st.chain.length)):'')+lookLink('surf',ref,'Follow the music →')+'</div>'+
    '<div class="ql-related"><p role="status">Finding connections…</p></div>'+
    '<div class="ql-links">'+lookLink('track',ref,'Track page')+lookLink('dig',ref,'Credits')+lookLink('mine',ref,'My history')+
    lookLink('wiki',ref,'Track ideas')+lookLink('links',ref,'Compare two tracks')+
    (!st.table?btn('list','Show in full archive'):'')+'</div></div></div>';
  Promise.all([loadNotes(),loadWikiExtra(),loadLedger(),loadArt()]).then(()=>{
    if(lookState!==st||st.seq!==seq)return;
    const model=wikiSelector(),record=model.records[i];
    const seen=new Set([st.at(st.pos),...st.chain.map(a=>a.i)].map(j=>model.records[j]?.song));
    const edges=Array.from(model.links(i).values()).filter(e=>!seen.has(model.records[e.j]?.song));
    edges.sort((a,b)=>b.weight-a.weight||a.j-b.j);
    const out=[],reasons=new Set();
    const add=(j,why,extra)=>{
      const x=model.records[j];if(!x||seen.has(x.song)||out.length>=3)return;
      seen.add(x.song);reasons.add(why);out.push({j,why,extra});
    };
    for(const e of edges)if(!reasons.has(e.label))add(e.j,e.label,e.kind==='mine'?'Your own link':e.note);
    if(out.length<3){
      for(const name of record.playlists){
        const ids=Object.keys(LEDGER?.byName[name]||{}).map(s=>sidIndex()[s]).filter(j=>model.records[j]?.eligible);
        const next=ids.find(j=>!seen.has(model.records[j].song)&&model.records[j].lead!==record.lead);
        if(next!=null)add(next,name,'Together on this playlist');
        if(out.length>=3)break;
      }
    }
    for(const e of edges){if(out.length>=3)break;add(e.j,e.label,e.kind==='mine'?'Your own link':e.note);}
    if(!out.length)for(const j of artistIndex()[norm(artist)]||[]){add(j,artist,'Same artist');if(out.length>=3)break;}
    const links=out.map(({j,why,extra})=>{
      const u=DATA[j];
      return '<button type="button" class="ql-follow" data-look="follow" data-follow="'+j+'" data-via="'+E(why)+'" data-detail="'+E(extra||'')+'">'+X.cover(j,49)+'<span><strong>'+E(u.t)+' · '+E(primary(u))+'</strong><small>'+E(why)+(extra?' · '+E(extra):'')+'</small></span><i aria-hidden="true">→</i></button>';
    }).join('');
    const places=new Map();
    for(const {p,group} of wikiLocationIndex().get(i)||[]){
      if(!group.broad&&!places.has(p.key))places.set(p.key,lookLink('globe','city/'+p.key,E(p.name)));
    }
    const lists=record.playlists.map(n=>lookLink('playlist',n,E(n)));
    const routes=[...places.values(),...lists];
    $('.ql-related',d).innerHTML=(links?'<h3>Connected records</h3>'+links:'')+
      (routes.length?'<h3>Places & playlists</h3><div class="ql-links">'+routes.slice(0,5).join('')+
        (routes.length>5?'<details><summary>Show '+(routes.length-5)+' more</summary>'+routes.slice(5).join('')+'</details>':'')+'</div>':'');
  }).catch(()=>{if(lookState===st&&st.seq===seq)$('.ql-related',d).textContent='Use the track page to explore this record.';});
}
window.addEventListener('click',ev=>{
  const el=ev.target.closest?.('[data-quick-row],[data-quick-track],.rf-room a.rf-jump[data-go=jump]');
  if(!el||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||ev.button)return;
  ev.preventDefault();ev.stopPropagation();quickOpen(el);
},true);
