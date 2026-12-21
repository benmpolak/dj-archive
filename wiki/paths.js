/* There is only one browser Forward stack. Keep the forks we left in
   memory. Saving is deliberate and local. Never copy the user's notes,
   search queries, listening ledger, set or credentials into a saved path. */
var pathBranches=[],pathContexts=new WeakMap(),pathTimer;
var pathKey='dj.archive.kept.paths.v1',recentKey='dj.archive.last.path.v1';
function readPaths(){
  try{
    const saved=JSON.parse(localStorage.getItem(pathKey));
    return Array.isArray(saved)?saved.filter(p=>typeof p?.name==='string'&&Array.isArray(p.rows)):[];
  }catch(_){return [];}
}
function writePaths(saved){
  try{localStorage.setItem(pathKey,JSON.stringify(saved));return true;}catch(_){return false;}
}
function pathFields(obj,fields){
  const copy={};
  if(obj)for(const key of fields.split(' ')){
    const v=obj[key];
    if(typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&v.length<=360)copy[key]=v;
  }
  return copy;
}
function pathRow(s){
  if(!s||!s.v||!/^(track|artist|person|label|record|playlist|year|lyear|day|month|week|season|drift|issues|remember|crate|cratepage|index|browse|mine|ear|links|wiki|surf|web|globe|dig|parallel|finds|studio|flip|wall)$/.test(s.t))return null;
  if(s.t==='flip'&&s.v!=='all')return null;
  const r={t:s.t,v:String(s.v),scroll:Math.max(0,s.scroll||0)};
  const arrival=arrivalStored(s.arrival);
  if(arrival)r.arrival=arrival;
  if(s.newStart)r.newStart=true;
  if(s.t==='studio'){r.v='all';r.studioVisited=true;}
  if((s.t==='browse'&&s.v.startsWith('sounds~'))||['track','mine','ear','links','wiki','surf','web','globe','dig','parallel','finds'].includes(s.t)){
    r.local=[];
    for(const ref of r.v.split('~')){
      const n=trackIdx(ref);
      if(/^i\d+$/.test(ref)&&DATA[n])r.local.push([ref,wikiStudioKey(n)]);
    }
  }
  if(s.t==='browse'&&s.v.startsWith('sounds')&&s.sounds)r.sounds={...pathFields(s.sounds,'shelf tab limit more'),q:'',page:0};
  if(s.directory)r.directory={...pathFields(s.directory,'label limit'),q:''};
  if(s.ways)r.ways=pathFields(s.ways,'name key page expanded years shared families');
  if(s.digState)r.digState=pathFields(s.digState,'via limit kind expanded');
  if(s.globeState)r.globeState=pathFields(s.globeState,'selected layer offset tour');
  if(s.t==='web'&&s.networkState)r.mode=s.networkState.mode;
  // Keep the selected relationship on a saved visit, never its HTML or playlist contents.
  if(s.t==='web'&&s.o)r.o=pathFields(s.o,'credit partner song relation label section');
  if(s.t==='links'&&s.o)r.o=pathFields(s.o,'credit fromList toList songPair');
  if(s.lrDirection)r.lrDirection=s.lrDirection;
  if(s.roomDisplay)r.roomDisplay=pathFields(s.roomDisplay,'view sortBy showAll');
  if(s.t==='surf'&&s.surf){
    r.stops=s.surf.ids.slice(-32).map(i=>wikiStudioKey(i));
    r.connections=(s.surf.connections||[]).slice(-31).map(safeFollowLink);
    r.page=pathFields(s.surf,'direction source page');
  }
  if(s.t==='mine'){
    r.minePane=s.minePane;
    r.mineChoice=pathFields(s.mineChoice,'playlists eras trips listening');
  }
  if(s.t==='dig'&&s.o?.via)r.o={via:s.o.via};
  if(s.t==='parallel'&&s.parallelState){
    const y=s.parallelState.year;
    if(Number.isInteger(y))r.v=(s.parallelState.mode==='first'?'first-':'')+y;
  }
  return r;
}
function pathBundle(name,path,landing){
  return {name,landing,rows:path.map(pathRow).filter(Boolean).slice(-40)};
}
function pathOpen(data){
  if(!data||!Array.isArray(data.rows))return null;
  let ids;
  function resolve(k){
    if(!ids)ids=new Map(DATA.map((_,i)=>[wikiStudioKey(i),i]));
    return ids.get(k);
  }
  const path=[];
  for(const row of data.rows){
    if(!row||typeof row.v!=='string'||row.v.length>2048||typeof row.t!=='string')continue;
    const s=pathRow(row);if(!s)continue;
    if(Array.isArray(row.local)&&row.local.length){
      const fixes=new Map();
      for(const pair of row.local){
        if(!Array.isArray(pair)||!/^i\d+$/.test(pair[0]))continue;
        const i=resolve(pair[1]);
        if(DATA[i])fixes.set(pair[0],trackRef(DATA[i],i));
      }
      if(fixes.size!==new Set(row.local.map(pair=>pair?.[0])).size)continue;
      s.v=s.v.split('~').map(ref=>fixes.get(ref)||ref).join('~');
    }
    if(s.t==='surf'&&Array.isArray(row.stops)){
      const stops=row.stops.map(resolve).filter(i=>DATA[i]);
      if(stops.length){
        s.v=trackRef(DATA[stops.at(-1)],stops.at(-1));
        const links=Array.isArray(row.connections)&&row.stops.length===stops.length?row.connections.slice(-31).map(safeFollowLink):[];
        s.surf={...pathFields(row.page,'direction source page'),ids:stops,connections:links};
      }
    }
    if(s.t==='web'&&['family','songs','rooms','mine','trails','map'].includes(row.mode))s.pathMode=row.mode;
    if(s.directory&&!s.directory.label)delete s.directory;
    if(s.ways)s.ways.query='';
    if(s.t==='globe'&&s.globeState?.selected)s.routeTitle=s.globeState.selected.replace(/^.*\//,'');
    path.push(s);
  }
  return path.length?{name:data.name,landing:data.landing||'Archive',path}:null;
}
function pathTracks(path){
  const tracks=[];
  for(const s of path){
    if(!s)continue;
    if(s.arrival?.left&&s.arrival?.right){
      const a=arrivalIndex(s.arrival.left),b=arrivalIndex(s.arrival.right);
      if(DATA[a]&&DATA[b]&&a!==b)tracks.push(a,b);
    }
    if(s.t==='surf'&&s.surf?.ids?.length){tracks.push(...s.surf.ids.filter(i=>DATA[i]));continue;}
    if(!['wiki','mine','track','links','surf','ear','dig','web','finds','globe'].includes(s.t))continue;
    for(const v of s.v.split('~')){
      const i=trackIdx(v.replace(/^trail\//,''));
      if(DATA[i])tracks.push(i);
    }
  }
  return [...new Set(tracks)].slice(0,250);
}
function pathFork(){
  if(!current||pos<0||pos>=stack.length-1)return;
  const start=stack[pos],next=stack[pos+1];
  if(!start||!next)return;
  const path=stack.filter(Boolean).map(pathSnapshot);
  const name=stopName(start)+' → '+stopName(next);
  storeBranch({path,name,landing:roomDestination()});
}
function storeBranch({path,name,landing}){
  const signature=path.map(s=>s.t+':'+s.v).join('|');
  pathBranches=[{path,name,signature,landing},...pathBranches.filter(p=>p.signature!==signature)].slice(0,8);
  pathHome();
  $('.rf-trailbtn',room)?.classList.add('ap-forks');
}
// Remember this tab's last path. Only the "Keep trail" action writes it
// to permanent browser storage.
function cachePath(path,landing){
  if(!path?.length)return;
  try{
    const data=pathBundle('Last trail',path,landing);
    if(data.rows.length)sessionStorage.setItem(recentKey,JSON.stringify(data));
  }catch(_){}
}
function cacheCurrent(){
  if(!current||!room.classList.contains('open')||pos<0||$('.rf-loading',roomBody))return;
  captureStop(current);current.scroll=roomBody.scrollTop;
  cachePath(stack.slice(0,pos+1),roomDestination());
}
function schedulePath(){
  clearTimeout(pathTimer);
  if(current)pathTimer=setTimeout(cacheCurrent,450);
}
function pathHome(){
  const slot=$('#guest-hero .ax-resume');
  if(!slot)return;
  const last=routeRecent.length-1,saved=readPaths();
  slot.innerHTML=(last>=0?'<button type="button" data-resume-stop="'+last+'"><span>Reopen</span> '+E(stopName(routeRecent[last]))+' ↗</button>':'')+
    (last>0?'<button type="button" data-recent-trail>Last trail ('+routeRecent.length+')</button>':'')+
    (pathBranches.length&&routeRecent.length<2?'<button type="button" data-other-home>Other paths ('+pathBranches.length+')</button>':'')+
    (saved.length?'<button type="button" data-kept-home>Saved trails ('+saved.length+')</button>':'');
  slot.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-kept-home'))showPathLibrary(true,'saved');
    else if(b.hasAttribute('data-other-home'))showPathLibrary(true,'forks');
    else if(b.hasAttribute('data-recent-trail'))showRoute(true);
    else followStop({path:routeRecent,name:'Last trail',landing:routeOrigin},+b.dataset.resumeStop);
  };
}
function recoverPath(){
  try{
    const data=pathOpen(JSON.parse(sessionStorage.getItem(recentKey)));
    if(data&&!routeRecent.length){routeRecent=data.path;routeOrigin=data.landing;}
  }catch(_){}
  pathHome();
}
function followStop(bundle,j){
  if(!bundle?.path[j])return;
  const page=pathSnapshot(bundle.path[j]);
  pathContexts.set(page,{bundle,j});
  setTrail(false);
  if(lookDialog?.open)endLook();
  routeResume=page;
  try{openFeature('go:'+page.t+':'+page.v);}finally{routeResume=null;}
}
function pathSnapshot(old){
  const page={...old};
  // Do not mutate the old stop when another direction is chosen.
  for(const k in old)if(old[k]&&typeof old[k]==='object'){
    try{page[k]=structuredClone(old[k]);}catch(_){}
  }
  return page;
}
function pathRibbon(){
  let el=$('.ap-ribbon',room);
  const ctx=current&&pathContexts?.get(current);
  if(!ctx){el?.remove();return;}
  if(!el){
    el=doc.createElement('div');el.className='ap-ribbon';
    $('.rf-room-bar',room).after(el);
  }
  const {bundle,j}=ctx;
  el.innerHTML='<button data-path-inspect type="button">'+E(bundle.name)+' · '+(j+1)+' / '+bundle.path.length+'</button>'+
    '<button type="button" data-path-dir="-1"'+(j===0?' disabled':'')+'>Previous</button>'+
    '<button type="button" data-path-dir="1"'+(j+1===bundle.path.length?' disabled':'')+'>Next →</button>';
  el.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-path-inspect'))showRoute(false,bundle,j);
    else followStop(bundle,j+Number(b.dataset.pathDir));
  };
}
function pathTabs(last,selected='now'){
  const b=(k,n)=>'<button type="button" data-library="'+k+'" aria-pressed="'+(k===selected)+'">'+n+'</button>';
  return '<div class="ap-tabs">'+(last&&!routeRecent.length?'':b('now',last?'Last trail':'This trail'))+
    (pathBranches.length?b('forks','Other paths · '+pathBranches.length):'')+b('saved','Saved · '+readPaths().length)+'</div>';
}
function pathFooter(path,at){
  const ids=pathTracks(path.slice(0,at+1));
  return '<div class="ap-actions"><button type="button" data-keep>Keep trail</button>'+arrivalPlay(path,at)+
    (ids.length>=2?'<button type="button" data-path-set>'+ids.length+' tracks → Set studio</button>':'')+'</div>'+
    '<div class="ap-save" hidden><label>Trail name<input maxlength="88" autocomplete="off" type="text" aria-label="Trail name"></label>'+
    '<button type="button" data-path-save>Save</button><small>Saved on this device. Up to 40 stops, without private notes or searches.</small></div>'+
    '<div role="status" class="ap-status"></div>';
}
function pathControl(panel,b,path,at,last,landing){
  if(b.hasAttribute('data-aw-listen')){
    const ids=pathTracks(path.slice(0,at+1));
    const songs=[...new Set(ids.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid))];
    if(songs.length){setTrail(false);playQueue(songs,0);}
    return true;
  }
  const key=b.dataset.library;
  if(key){
    if(key==='now')showRoute(last);
    else showPathLibrary(last,key);
    return true;
  }
  if(b.hasAttribute('data-path-set')){
    const ids=pathTracks(path.slice(0,at+1));
    setTrail(false);if(lookDialog?.open)endLook();
    wikiApi.open('studio',-1,{source:'route',route:ids.map(wikiStudioKey)});
    return true;
  }
  const field=$('.ap-save input',panel);
  if(b.hasAttribute('data-keep')){
    const slot=$('.ap-save',panel);
    slot.hidden=!slot.hidden;
    if(!slot.hidden){
      const title=stopName(path[0]),end=stopName(path[at]);
      field.value=(title===end?title:title+' → '+end).slice(0,88);
      field.focus();field.select();
      field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('[data-path-save]',panel).click();}};
    }
    return true;
  }
  if(b.hasAttribute('data-path-save')){
    const rows=readPaths(),name=field.value.trim();
    const status=$('.ap-status',panel);
    if(!name){field.focus();status.textContent='Give the trail a name.';return true;}
    const data=pathBundle(name,path.slice(0,at+1),landing);
    if(!data.rows.length){status.textContent='Open a record or playlist first.';return true;}
    if(rows.some(p=>p.name===name)){status.textContent='That name is taken. Try another.';field.select();return true;}
    if(!writePaths([data,...rows])){status.textContent='Browser storage unavailable. Your current trail is still here.';return true;}
    $('.ap-save',panel).hidden=true;
    $('.ap-tabs',panel).outerHTML=pathTabs(last);
    status.textContent='Saved on this device. Find it under Saved or on Discover.';
    pathHome();
    return true;
  }
  return false;
}
function showPathLibrary(last,mode){
  const panel=routeDialog(),saved=mode==='saved';
  const items=saved?readPaths():pathBranches;
  function draw(){
    panel.innerHTML='<div class="ax-route-card"><header><div><h2 id="ax-route-title">'+(saved?'Saved trails':'Other paths')+'</h2>'+
      '<span>'+(saved?'Kept on this device':'Routes you left when you took a different turn')+'</span></div><button data-dismiss type="button" aria-label="Close" autofocus>×</button></header>'+
      pathTabs(last,mode)+'<div class="ap-paths">'+(items.map((p,i)=>{
        const n=saved?p.rows.length:p.path.length;
        return '<div><button type="button" data-path-view="'+i+'"><strong>'+E(p.name)+'</strong><small>'+n+(n===1?' stop':' stops')+' · Open trail →</small></button>'+
          (saved?'<button type="button" data-path-remove="'+i+'" aria-label="Remove '+E(p.name)+' from saved trails">Remove</button>':'')+'</div>';
      }).join('')||'<p>Use Keep trail while exploring to find your way back here.</p>')+'</div></div>';
    panel.scrollTop=0;
  }
  draw();
  panel.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const key=b.dataset.library;
    if(key==='now'){showRoute(last);return;}
    if(key){showPathLibrary(last,key);return;}
    if(b.dataset.pathView!=null){
      const p=items[+b.dataset.pathView],bundle=saved?pathOpen(p):p;
      if(bundle)showRoute(last,bundle,bundle.path.length-1);
      else b.textContent='These records are no longer available.';
      return;
    }
    if(b.dataset.pathRemove!=null){
      const idx=+b.dataset.pathRemove;
      if(!b.hasAttribute('data-confirm')){
        b.setAttribute('data-confirm','');b.textContent='Confirm removal';return;
      }
      const copy=readPaths().filter(p=>p.name!==items[idx].name);
      if(writePaths(copy)){pathHome();showPathLibrary(last,mode);}
      else b.textContent='Could not remove';
      return;
    }
    setTrail(false);
  };
  if(!panel.open)panel.showModal();
}
window.addEventListener('pagehide',cacheCurrent);
roomBody.addEventListener('scroll',schedulePath,{passive:true});
window.addEventListener('storage',ev=>{if(ev.key===pathKey)pathHome();});
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',recoverPath);
else queueMicrotask(recoverPath);
