/* One catalogue for Discover, the directory, music search and the list tools.
   Only store the route to a tool, never a query, music, notes or listening data. */
function featureHref(route){
  if(route.startsWith('go:')){
    const [,t,...v]=route.split(':');
    return pageUrl({t,v:v.join(':')});
  }
  if(route.startsWith('href:'))return route.slice(5);
  if(route.startsWith('shelf:'))return 'index.html?discover#'+route;
  return {records:'?view=records',saved:'?view=saved',mix:'#selector'}[route];
}
function toolLink(route,content,attr=''){
  const href=featureHref(route),tag=href?'a':'button';
  return '<'+tag+(href?' href="'+E(href)+'"':' type="button"')+' data-feat="'+E(route)+'" '+attr+'>'+content+'</'+tag+'>';
}
function featureMatches(f,k){
  const words=norm([f[0],f[1],f[2],f[4]].join(' '));
  return k.split(' ').every(w=>words.includes(w));
}
function suggestTools(res,k){
  if(k.length<3||!FEATURES)return;
  const matches=FEATURES.filter(f=>f[3].startsWith('go:')&&
    (norm(f[1]).includes(k)||norm(f[4]).split(' ').includes(k)));
  matches.sort((a,b)=>Number(norm(b[1])===k)-Number(norm(a[1])===k));
  const f=matches[0]; if(!f)return;
  const [,t,v]=f[3].split(':');
  if(res.some(o=>o.t===t&&o.v===v))return;
  const priority=norm(f[1])===k||!res.length||(!res[0].artistKey&&norm(res[0].n)!==k);
  res.splice(priority?0:1,0,{n:f[1],t,v,c:0,tool:true});
}
function homePins(){
  try{
    const saved=JSON.parse(localStorage.getItem('rf.home-tools.v1'));
    if(Array.isArray(saved))return [...new Set(saved.filter(r=>FEATURES.some(f=>f[3]===r)))];
  }catch(_){}
  return [];
}
function drawPins(){
  const row=$('#ax-pins');if(!row)return;
  const buttons=homePins().map(r=>toolLink(r,E(FEATURES.find(f=>f[3]===r)[1])));
  row.hidden=!buttons.length;
  row.innerHTML='<span>Pinned</span>'+buttons.join('')+toolLink('go:contents:all','Edit','class="ax-edit"');
}
function contentsPage(){
  return '<section class="ax-directory" aria-label="All tools">'+
    '<header><h1>All tools</h1>'+toolLink('go:guide:all','Try the quick guide ↗')+'</header>'+
    '<p>Find a way into the music. Star a tool to keep it on Discover.</p>'+
    '<div class="ax-find"><input type="search" autocomplete="off" aria-label="Find a tool" placeholder="Try samples, trips, vinyl, radio…"><span role="status"></span></div>'+
    '<div class="ax-cats" role="group" aria-label="Show tools by category"></div><div class="ax-groups"></div></section>';
}
// Store only on this history entry. A return from Gig Radar may be a
// fresh document on mobile or a page restored by the browser's cache.
function leaveDirectory(target){
  if(current?.t!=='contents')return;
  const tools=current.tools||{}, box=$('.ax-directory',roomBody);
  if(!box)return;
  const link=target?.closest('a');
  const exit={term:tools.term||'',cat:tools.cat||'All',scroll:roomBody.scrollTop,
    target:link?.dataset.feat||'',offset:link?link.getBoundingClientRect().top-roomBody.getBoundingClientRect().top:null};
  try{history.replaceState({...history.state,rfTools:exit},'',location.href);}catch(_){}
}
function restoreDirectoryVisit(e){
  const exit=history.state?.rfTools||window._musicReturn;
  window._musicReturn=null;
  if(e.t!=='contents'||!exit||typeof exit.term!=='string'||typeof exit.cat!=='string')return;
  e.tools={cat:exit.cat,term:exit.term};
  e.scroll=Number.isFinite(exit.scroll)?exit.scroll:0;
  e.revisit=exit;
}
function focusDirectoryExit(s){
  const exit=s?.revisit;
  if(!exit)return;
  delete s.revisit;
  const a=$$('.ax-directory a[data-feat]',roomBody).find(link=>link.dataset.feat===exit.target);
  if(!a)return;
  a.focus({preventScroll:true});
  if(Number.isFinite(exit.offset))roomBody.scrollTop+=a.getBoundingClientRect().top-roomBody.getBoundingClientRect().top-exit.offset;
  const rect=a.getBoundingClientRect(),area=roomBody.getBoundingClientRect();
  if(rect.top<area.top||rect.bottom>area.bottom)a.scrollIntoView({block:'center',behavior:'instant'});
}
window.addEventListener('pageshow',ev=>{
  if(!ev.persisted||current?.t!=='contents'||!history.state?.rfTools)return;
  restoreDirectoryVisit(current);
  roomBody.scrollTop=current.scroll;
  focusDirectoryExit(current);
});
function mountDirectory(s){
  const d=$('.ax-directory',roomBody);
  const state=s.tools||(s.tools={term:'',cat:'All'});
  const field=$('input',d),out=$('.ax-groups',d),cats=$('.ax-cats',d),status=$('[role=status]',d);
  const groups=[...new Set(FEATURES.map(f=>f[0]))];
  field.value=state.term;
  cats.innerHTML=['All','Starred',...groups].map(g=>'<button type="button" data-ax-cat="'+E(g)+'">'+E(g)+'</button>').join('');
  function paint(){
    const k=norm(state.term),pins=homePins();
    const rows=FEATURES.filter(f=>(state.cat==='All'||state.cat===f[0]||state.cat==='Starred'&&pins.includes(f[3]))&&(!k||featureMatches(f,k)));
    for(const b of cats.children)b.setAttribute('aria-pressed',String(state.cat===b.dataset.axCat));
    status.textContent=rows.length+(rows.length===1?' tool':' tools');
    out.innerHTML=groups.map(g=>{
      const items=rows.filter(f=>f[0]===g);
      if(!items.length)return '';
      return '<section><h2>'+E(g)+'</h2>'+items.map(([,title,description,r])=>
        '<div class="ax-entry">'+toolLink(r,'<b>'+E(title)+'</b><small>'+E(description)+'</small>')+
        '<button type="button" class="ax-pin" data-ax-pin="'+E(r)+'" aria-label="Pin '+E(title)+' to Discover" aria-pressed="'+pins.includes(r)+'" title="'+(pins.includes(r)?'Unpin from Discover':'Pin to Discover')+'"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2l2.6 5.3 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8Z"/></svg></button></div>').join('')+'</section>';
    }).join('')||'<div class="ax-empty">'+(state.cat==='Starred'&&!pins.length?'Star a tool to add it here and on Discover.':'No matching tools. For a track or artist, use Search.')+
      '<button type="button" data-ax-cat="All">Show all tools</button><button type="button" data-ax-music>Search music</button></div>';
  }
  d.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.axCat){
      state.cat=b.dataset.axCat;state.term=field.value='';
      paint();if(!cats.contains(b))field.focus();
    }else if(b.hasAttribute('data-ax-music')){
      const input=searchInput();if(input){input.focus();input.value=field.value;input.dispatchEvent(new Event('input',{bubbles:true}));}
    }else if(b.dataset.axPin){
      const pins=homePins(),r=b.dataset.axPin,i=pins.indexOf(r);
      if(i<0)pins.push(r);else pins.splice(i,1);
      try{localStorage.setItem('rf.home-tools.v1',JSON.stringify(pins));}
      catch(_){status.textContent='Saving unavailable';return;}
      drawPins();paint();
      ($$('[data-ax-pin]',d).find(x=>x.dataset.axPin===r)||field).focus({preventScroll:true});
      status.textContent=i<0?'Pinned to Discover':'Unpinned';
    }
  };
  field.oninput=()=>{state.term=field.value;state.cat='All';paint();};
  d.addEventListener('keydown',e=>{
    const keys=$$('[data-feat]',out),i=keys.indexOf(e.target);
    if(e.key==='Escape'&&(state.term||state.cat!=='All')){
      e.preventDefault();e.stopPropagation();state.term=field.value='';state.cat='All';paint();field.focus();
    }else if(e.target===field&&e.key==='Enter'&&keys.length){
      e.preventDefault();e.stopPropagation();keys[0].click();
    }else if((i>=0||e.target===field)&&/^Arrow(Down|Up)$/.test(e.key)){
      e.preventDefault();e.stopPropagation();(keys[i+(e.key==='ArrowDown'?1:-1)]||field).focus();
    }
  },true);
  paint();
}
// A directory visit to a Discover shelf is still part of the same trip.
// Keep filters and their scroll position in memory, outside the URL.
var shelfVisits=new Map(),shelfSequence=0;
function leaveForShelf(key){
  if(current?.t!=='contents'||!window._ghBackHome)return;
  rememberBin();
  const id=++shelfSequence;
  const state=history.state||{};
  try{
    history.replaceState({...state,rfDirectory:id},'',location.href);
    history.pushState({rfView:'discover',rfShelf:key,fromTools:id},'',location.pathname+'?discover#shelf:'+key);
  }catch(_){return;}
  shelfVisits.set(id,{stack:stack.slice(),pos,pushed,origin:roomOrigin});
  if(shelfVisits.size>8)shelfVisits.delete(shelfVisits.keys().next().value);
  setTrail(false);barFind(false);unmountWiki();
  room.classList.remove('open');room.setAttribute('aria-hidden','true');
  body.classList.remove('rf-room-open','rf-split');
  current=null;pushed=0;cameFromRow=null;roomOrigin=null;
  doc.title=BASE_TITLE;
  viewPop=true;
  try{window._ghBackHome();}finally{viewPop=false;}
}
function backToDirectory(state){
  const visit=shelfVisits?.get(state?.rfDirectory);
  if(!visit)return;
  stack=visit.stack.slice();pos=visit.pos;pushed=visit.pushed;roomOrigin=visit.origin;
  cameFromRow=roomOrigin?.row||null;
  if(body.classList.contains('guest-focus')){
    viewPop=true;
    try{window._ghExplore();syncScope();}finally{viewPop=false;}
  }
}
function shelfReturn(target){
  $('.ax-shelf-back')?.remove();
  const from=shelfVisits?.get(history.state?.fromTools);
  if(!from)return;
  const b=doc.createElement('button'),g=from.stack[from.pos]?.tools?.cat;
  b.type='button';b.className='ax-shelf-back';b.textContent='← Back to '+(g&&g!=='All'?g:'All tools');
  b.onclick=()=>history.back();
  if(target.tagName==='DETAILS')$('summary',target)?.after(b);
  else target.prepend(b);
}
window.addEventListener('popstate',e=>{
  $('.ax-shelf-back')?.remove();
  if(e.state?.rfShelf)requestAnimationFrame(()=>{
    if(!current&&history.state?.rfShelf===e.state.rfShelf)jumpShelf(e.state.rfShelf);
  });
});
function jumpShelf(key){
  const selector={new:'.gh-shelf-first',style:'.gh-rifle',recent:'.gh-rotation[data-period="recent"]',long:'.gh-longview'}[key];
  if(!selector)return;
  leaveForShelf(key);
  if(!body.classList.contains('guest-focus'))$('.music-nav a[href="index.html"]:not(.music-brand)')?.click();
  syncScope(); // Measure the Discover layout after leaving the track list.
  const node=$(selector, $('#guest-hero')||doc);
  if(!node)return;
  const target=node.closest('.gh-shelf')||node;
  if(node.matches('details'))node.open=true;
  shelfReturn(target);
  target.tabIndex=-1;target.focus({preventScroll:true});
  target.scrollIntoView({block:'start',behavior:'instant'});
}
function discoverMap(){
  const hero=$('#guest-hero'),old=hero&&$('.gh-wiki-nav',hero);
  if(!old||!FEATURES)return;
  const icon=path=>'<svg viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const doors=[
    ['go:browse:mine','My playlists','See what holds a playlist together','<path d="M5 7h24M5 14h16M5 21h10M5 28h7M23 28V16l11-3v12M23 21l11-3"/><ellipse cx="19" cy="29" rx="4" ry="3"/><ellipse cx="30" cy="26" rx="4" ry="3"/>'],
    ['surf','Follow the music','Go from one tune to the next','<circle cx="7" cy="26" r="3"/><path d="M10 26h4c12 0 3-14 16-14h5m-5-5 5 5-5 5M5 12h5c11 0 7 16 20 16h5m-5-5 5 5-5 5"/>'],
    ['globe','Spin the globe','Find artists by country or city','<circle cx="20" cy="20" r="16"/><ellipse cx="20" cy="20" rx="7" ry="16"/><path d="M4 20h32M7 11q13 6 26 0M7 29q13-6 26 0"/>'],
    ['dig','Record Archaeology','Who wrote or played on it?','<circle cx="17" cy="17" r="13"/><circle cx="17" cy="17" r="5"/><path d="M26 26l10 10M8 17q0-8 9-9M17 17h.1"/>'],
    ['parallel','Parallel Universes','One year in different places','<circle cx="14" cy="20" r="11"/><circle cx="26" cy="20" r="11"/><path d="M17 14h6m-7 4h8m-8 4h8m-7 4h6"/>'],
    ['studio','Build a set','Choose tracks and try the order','<path d="M8 5v18m0 6v6M20 5v5m0 6v19M32 5v15m0 6v9M4 23h8v6H4zm12-13h8v6h-8zm12 10h8v6h-8z"/>']
  ];
  const direct=(kind,label)=>{
    const a=$('[data-wk-open="'+kind+'"]',old);
    if(!a)return toolLink('go:'+kind+':all',label);
    a.innerHTML=label;return a.outerHTML;
  };
  const start=doc.createElement('section');start.className='ax-welcome';start.id='rf-contents';
  start.innerHTML='<div class="ax-top"><h2>Start with the music</h2>'+toolLink('go:contents:all','All tools <span aria-hidden="true">→</span>')+'</div>'+
    '<nav aria-label="Explore the archive" class="ax-doors">'+doors.map(([kind,title,desc,path])=>{
      const label=icon(path)+'<span><b>'+title+'</b><small>'+desc+'</small></span>';
      return kind.startsWith('go:')?toolLink(kind,label):direct(kind,label);
    }).join('')+'</nav><div class="ax-fast">'+direct('web','The network')+toolLink('go:browse:mine~Trips','Trips')+
      toolLink('shelf:recent','Heavy rotation')+toolLink('go:browse:sounds','Mood &amp; genre journeys')+
      toolLink('go:browse:sounds~yacht','Yacht Rock')+direct('guide','Quick guide ↗')+'</div><div id="ax-pins" hidden></div><div class="ax-resume"></div>';
  old.remove();
  // The Discover chips filter recent releases. Carry the same choice into the full collection.
  const rifle=$('.gh-rifle',hero),buttons=$('.gh-rifle-result-actions',hero);
  if(rifle&&buttons){
    const open=doc.createElement('button');open.type='button';open.className='sj-rifle';open.textContent='Start a journey →';
    buttons.before(open);
    rifle.addEventListener('click',()=>{
      const crate=$('.gh-rifle-genre.active',rifle)?.dataset.value;
      const mood=$('.gh-rifle-vibe.active',rifle)?.dataset.value;
      open.dataset.feat='go:browse:sounds'+(crate?'~c-'+crate:'')+(mood?(crate?'~all~':'~')+'m-'+mood:'');
    });
  }
  $('.gh-inputrow',hero).before(start);
  const field=$('#gh-input',hero);
  field.placeholder=matchMedia('(max-width:540px)').matches?'Mood or artist…':'Make a mix by mood, place or artist…';
  $('.gh-proofline',hero).textContent=fmt(DATA.length)+' tracks';
  drawPins();queueMicrotask(pathHome);
  const hash=location.hash.match(/^#shelf:(new|long|style|recent)$/);
  if(hash)jumpShelf(hash[1]);
}
function mapGroups(){
  return '<p class="ax-more">'+toolLink('go:contents:all','Explore all tools →')+'</p>';
}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',discoverMap);
else discoverMap();
setTimeout(discoverMap,400);setTimeout(discoverMap,1500);setTimeout(discoverMap,4000);

// Keep the keyboard on the shelf switch when a grid folds back into a row.
doc.addEventListener('click',e=>{
  const toggle=e.target.closest?.('#guest-hero .gh-expanded .gh-expand');
  if(toggle)toggle.focus({preventScroll:true});
},true);
