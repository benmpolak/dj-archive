/* Show the route the room actually took. Use the existing history entries,
   including the user's chosen list, playlist, tab and scroll position. */
var routePanel,routeRecent=[],routeResume,routeOrigin;
function stopName(s){
  if(!s)return '';
  if(s.t==='browse')return s.directory?.label||wikiTitle(s);
  if(s.t==='contents')return 'All tools';
  if(s.t==='parallel'&&s.parallelState?.year)return String(s.parallelState.year);
  if(s.t==='web'){
    const mode=s.networkState?.mode;
    if(mode&&mode!=='map')return s.routeTitle||({rooms:'Recording studios',mine:'Between playlists',songs:'Samples & versions',trails:'Record trails',family:'Bands & labels'}[mode]);
  }
  if(s.routeTitle)return s.routeTitle;
  if(isWiki(s.t)&&!['guide','studio'].includes(s.t)){
    const i=trackIdx(s.v.split('~')[0]);
    if(i>=0&&DATA[i])return DATA[i].t;
  }
  return label(s);
}
function routeKind(s){
  return ({browse:'Browse',wiki:'Track ideas',track:'Track',record:'Record',person:'Credits',artist:'Artist',playlist:'Playlist',label:'Label',web:'The network',dig:'Record Archaeology',
    mine:'My history',ear:'By ear',parallel:'Parallel Universes',links:'Connections',finds:'Finds',surf:'Follow the music',globe:'Globe',studio:'Set studio',
    crate:'Crate',cratepage:'Crate',year:'Release year',lyear:'Listening year',index:'Browse',night:'Build a night',day:'On this day'})[s.t]||'Archive';
}
function captureStop(s){
  if(!s||s!==current||!room.classList.contains('open'))return;
  const get=sel=>$(sel,roomBody)?.textContent?.trim();
  const t=s.t;
  let name;
  if(t==='surf')name=get('.sf-now h1');
  if(t==='globe')name=get('.wg-people h2');
  if(t==='web'){
    const mode=s.networkState?.mode;
    name=mode==='map'?get('.ww-hub .ww-copy>span')||$('.ww-hub',roomBody)?.innerText.split('\n')[0]:
      mode==='rooms'?get('.nw-main h2'):mode==='trails'?get('.nw-main h2'):null;
    s.routeTitle='';
  }
  if(t==='dig'){
    name=get('.da-meta h2')||get('.da-head h1');
    s.routeDetail=get('.da-lead h3')||'';
  }
  if(t==='links'){
    const ids=s.v.split('~').map(k=>trackIdx(k));
    if(ids.length===2&&ids.every(i=>DATA[i]))name=ids.map(i=>DATA[i].t).join(' ↔ ');
  }
  if(name)s.routeTitle=name.slice(0,135);
  if(t==='playlist'){
    s.routeDetail=get('.pw-caption span')||'';
  }
  if(t==='browse')s.routeDetail=s.directory?.q||'';
  if(t==='contents')s.routeDetail=s.tools?.term||'';
  if(t==='wiki')s.routeDetail=get('.lr-tabs [aria-pressed=true]')||'';
  if(t==='surf'||t==='track'){
    const i=t==='surf'?s.surf?.ids?.at(-1):trackIdx(s.v);
    if(DATA[i])s.routeDetail=primary(DATA[i]);
  }
  if(t==='mine')s.routeDetail=s.mineChoice?.[s.minePane]||'';
}
function rememberStops(){
  if(!current||!room.classList.contains('open'))return;
  rememberBin();
  const entries=stack.slice(0,pos+1).filter(s=>s&&s.t!=='contents'&&s.t!=='guide'&&!['shop','take','deck','jacket'].includes(s.t));
  if(!entries.length)return;
  routeRecent=entries.slice(-32);routeOrigin=roomDestination();
  const slot=$('#guest-hero .ax-resume');
  if(!slot)return;
  const last=routeRecent.length-1;
  slot.innerHTML='<button type="button" data-resume-stop="'+last+'"><span>Reopen</span> '+E(stopName(routeRecent[last]))+' ↗</button>'+
    (last>0?'<button type="button" data-recent-trail>Last trail ('+routeRecent.length+')</button>':'');
  slot.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-recent-trail'))showRoute(true);
    else resumeStop(routeRecent[+b.dataset.resumeStop]);
  };
}
function resumeStop(s){
  if(!s||current)return;
  routeResume=s;
  try{openFeature('go:'+s.t+':'+s.v);}finally{routeResume=null;}
}
function routeSections(){
  const headings=$$('.rf-s>.rf-s-t,.rf-s>h3>.rf-s-t,.pw-ways h3,.wp-shelf h3,.wk-view h2,.wk-view .wk-kicker',roomBody);
  return headings.filter(el=>el.getClientRects().length&&el.textContent.trim()&&
    !el.closest('.ab-items,.lr-list,.wk-tile,.pu-pair,.da-row,.wk-track,.db-list')).slice(0,22);
}
function routeDialog(){
  if(routePanel)return routePanel;
  const panel=doc.createElement('dialog');routePanel=panel;
  panel.id='ax-trail';panel.setAttribute('aria-labelledby','ax-route-title');
  body.appendChild(panel);
  panel.addEventListener('cancel',e=>{e.preventDefault();setTrail(false);});
  panel.addEventListener('click',e=>{if(e.target===panel)setTrail(false);});
  return panel;
}
function showRoute(last=false){
  if(!last)captureStop(current);
  const panel=routeDialog(), path=last?routeRecent:stack,at=last?path.length-1:pos;
  const landing=last?routeOrigin:roomDestination();
  const root=path.findIndex((s,j)=>j<at&&s.t==='playlist');
  const start=root>=0?root:path.findIndex((s,j)=>j<at&&!['contents','browse','guide'].includes(s.t));
  const sections=last?[]:routeSections();
  panel.innerHTML='<div class="ax-route-card"><header><div><h2 id="ax-route-title">'+(last?'Last trail':'Your trail')+'</h2>'+
    '<span>From '+E(landing)+' · '+(last?path.length+' stops':'Stop '+(at+1)+' of '+path.length)+'</span></div>'+
    '<button type="button" data-dismiss aria-label="Close trail" autofocus>×</button></header>'+
    (start>=0&&at-start>=2?'<button type="button" class="ax-anchor" data-stop="'+start+'">'+(last?'Reopen ':'Back to ')+E(stopName(path[start]))+' ↗</button>':'')+
    '<ol>'+path.map((s,j)=>{
      const title=stopName(s),detail=s.routeDetail;
      const selected=j===at;
      const kind=routeKind(s);
      return '<li><button type="button" data-stop="'+j+'"'+(selected?' aria-current="step"':'')+'>'+
        '<span class="ax-ordinal">'+(j+1)+'</span><span><small>'+E(kind===title?'Archive':kind)+'</small><strong>'+E(title)+'</strong>'+
        (detail?'<span>'+E(String(detail))+'</span>':'')+'</span><em>'+(last?'Open':selected?'You’re here':j<at?'Back':'Forward')+'</em></button></li>';
    }).join('')+'</ol>'+
    (last?'':'<footer><button type="button" data-leave>'+E(landing)+'</button><button type="button" data-copy>Copy page link</button></footer>')+
    (sections.length>1?'<details><summary>Jump within this page</summary>'+sections.map((el,i)=>'<button type="button" data-section="'+i+'">'+E(el.textContent.trim())+'</button>').join('')+'</details>':'')+'</div>';
  panel.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    setTrail(false);
    if(b.dataset.stop!=null){
      const j=+b.dataset.stop;
      if(last)resumeStop(path[j]);
      else if(j!==pos)history.go(j-pos);
    }else if(b.dataset.section!=null){
      const h=sections[+b.dataset.section];if(!h?.isConnected)return;
      h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start',behavior:'instant'});
    }else if(b.hasAttribute('data-leave'))shut();
    else if(b.hasAttribute('data-copy'))shareLink();
  };
  if(!panel.open)panel.showModal();
  const list=$('ol',panel),row=$('[aria-current=step]',list);
  if(row)list.scrollTop=Math.max(0,row.offsetTop-list.clientHeight/2+row.offsetHeight/2);
}
// A changed view (for example a different city) is still the same stop.
function routeChanged(){
  const page=current;
  if(!page||!isWiki(page.t))return;
  requestAnimationFrame(()=>{
    if(page!==current||!room.classList.contains('open'))return;
    const before=stopName(page);captureStop(page);
    if(stopName(page)!==before||page.t==='browse'||page.t==='parallel')paintCrumbs();
  });
}
roomBody.addEventListener('change',routeChanged);
roomBody.addEventListener('click',routeChanged);
function routeBar(){
  captureStop(current);
  const btn=$('.rf-trailbtn',room),counter=$('b',btn);
  if(!$('.ax-trail-title',btn)){
    counter.before(Object.assign(doc.createElement('span'),{className:'ax-trail-title',textContent:'Trail'}));
    btn.setAttribute('aria-haspopup','dialog');
    btn.setAttribute('aria-controls','ax-trail');
  }
  btn.title='Your trail · '+(pos+1)+' of '+stack.length;
  btn.setAttribute('aria-label',btn.title);
  counter.textContent=stack.length>1?String(stack.length):'';
  const prev=pos>0?stack[pos-1]:null;
  let line=$('.ax-location',room);
  if(!line){
    line=doc.createElement('div');line.className='ax-location';
    $('.rf-room-bar',room).after(line);
  }
  line.hidden=!prev;
  if(!prev)return;
  const from=stopName(prev),here=stopName(current);
  line.innerHTML='<button type="button" title="'+E(from)+'">'+E(from)+'</button><span aria-hidden="true">›</span><strong>'+E(from===here?routeKind(current):here)+'</strong>';
  line.firstChild.onclick=()=>{if(pos>0)history.back();};
  line.lastChild.title=here;
}
