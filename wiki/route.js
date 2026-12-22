/* Show the route the room actually took. Use the existing history entries,
   including the user's chosen list, playlist, tab and scroll position. */
var routePanel,routeRecent=[],routeResume,routeOrigin;
function stopName(s){
  if(!s)return '';
  if(s.t==='browse'&&s.routeTitle&&s.v.split('~').length>2)return s.routeTitle;
  if(s.t==='browse')return wikiListPage(s)==='wiki'&&s.directory?.label==='Tracks'?'Track ideas':s.directory?.label||wikiTitle(s);
  if(s.t==='contents')return 'All tools';
  if(s.t==='parallel'&&s.parallelState?.year)return String(s.parallelState.year);
  if(s.t==='web'){
    const mode=s.networkState?.mode||s.pathMode;
    if(mode&&mode!=='map')return s.routeTitle||({rooms:'Recording studios',mine:'Between playlists',songs:'Samples & versions',trails:'Record trails',family:'Bands & aliases'}[mode]);
  }
  if(s.routeTitle)return s.routeTitle;
  if(isWiki(s.t)&&!['guide','studio'].includes(s.t)){
    const i=trackIdx(s.v.split('~')[0]);
    if(i>=0&&DATA[i])return DATA[i].t;
  }
  return label(s);
}
function routeKind(s){
  return ({browse:'Browse',place:'Place',wiki:'Track ideas',track:'Track',record:'Record',person:'Credits',artist:'Artist',playlist:'Playlist',label:'Label',web:'The network',dig:'Record Archaeology',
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
      ['rooms','trails','family'].includes(mode)?get('.nw-main h2'):null;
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
  if(t==='browse'){
    s.routeDetail=s.directory?.q||'';
    if(s.v.split('~').length>2)s.routeTitle=get('.ag-heading h1')||s.routeTitle;
  }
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
  const entries=stack.slice(0,pos+1).filter(s=>s&&s.t!=='contents'&&s.t!=='place'&&s.t!=='playing'&&s.t!=='guide'&&!['shop','take','deck','jacket'].includes(s.t));
  if(!entries.length)return;
  routeRecent=entries.slice(-32);routeOrigin=roomDestination();
  cachePath(routeRecent,routeOrigin);pathHome();
}
function routeSections(){
  const headings=$$('.rf-s>.rf-s-t,.rf-s>h3>.rf-s-t,.pw-ways h3,.wp-shelf,.wk-view h2,.da-results .da-lead h3,.da-extras>h3,.wk-view .wk-kicker',roomBody);
  return headings.filter(el=>el.getClientRects().length&&el.textContent.trim()&&
    !el.closest('.ab-items,.lr-list,.wk-tile,.pu-pair,.da-row,.wk-track,.db-list')).slice(0,22);
}
// Index the visible sections on long pages. Keep this in the existing
// location bar, so it can be reached from the bottom of a playlist too.
function mountSectionIndex(s){
  if(!s||s!==current)return;
  const parts=routeSections();
  const seen=new Set(),items=[];
  for(const h of parts){
    const name=h.classList.contains('wp-shelf')?'Suggestions':h.textContent.trim();
    if(!name||name.length>90||seen.has(name))continue;
    seen.add(name);items.push([h,name]);
  }
  if(items.length<3||roomBody.scrollHeight<=roomBody.clientHeight+80)return;
  function menu(parent,compact){
    if(!parent||$('.ax-section',parent))return;
    const label=doc.createElement('label');
    label.className='ax-section';
    label.innerHTML='<span>Jump to</span>⌄<select aria-label="Jump to a section on this page"></select>';
    const sel=$('select',label);
    sel.add(new Option('Jump to a section',''));
    sel.options[0].disabled=true;
    sel.add(new Option('Top of page','top'));
    items.forEach(([,name],n)=>sel.add(new Option(name,String(n))));
    sel.onchange=()=>{
      const el=sel.value==='top'?null:items[Number(sel.value)]?.[0];
      sel.selectedIndex=0;
      if(current!==s)return;
      if(!el)roomBody.scrollTop=0;
      else if(el.isConnected){
        el.tabIndex=-1;el.focus({preventScroll:true});
        el.scrollIntoView({block:'start',behavior:'instant'});
      }
    };
    parent.appendChild(label);
    if(compact)parent.hidden=false;
  }
  menu(crumbs,false);
  const line=$('.ax-location',room);
  if(line){
    if(pos<1)line.innerHTML='<strong>'+E(stopName(s))+'</strong>';
    menu(line,true);
  }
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
function showRoute(last=false,bundle=null,visit=-1){
  if(!last)captureStop(current);
  const panel=routeDialog(), path=bundle?bundle.path:last?routeRecent:stack,at=bundle?visit:last?path.length-1:pos;
  const outside=!!bundle||last;
  const landing=bundle?bundle.landing:last?routeOrigin:roomDestination();
  let boundary=0;
  for(let k=at;k>=0;k--)if(['contents','place'].includes(path[k]?.t)||path[k]?.newStart){boundary=k;break;}
  const root=path.findIndex((s,j)=>s&&j>=boundary&&j<at&&s.t==='playlist');
  const start=root>=0?root:path.findIndex((s,j)=>s&&j>=boundary&&j<at&&!['contents','place','browse','guide'].includes(s.t));
  const sections=outside?[]:routeSections();
  panel.innerHTML='<div class="ax-route-card"><header><div><h2 id="ax-route-title">'+(bundle?E(bundle.name):last?'Last trail':'Your trail')+'</h2>'+
    '<span>From '+E(landing)+' · '+(last?path.length+' stops':'Stop '+(at+1)+' of '+path.length)+'</span></div>'+
    '<button type="button" data-dismiss aria-label="Close trail" autofocus>×</button></header>'+
    pathTabs(last,bundle?'': 'now')+
    (start>=0&&at-start>=2?'<button type="button" class="ax-anchor" data-stop="'+start+'">'+(outside?'Reopen ':'Back to ')+E(stopName(path[start]))+' ↗</button>':'')+
    '<ol>'+path.map((s,j)=>{
      const title=stopName(s),detail=s.routeDetail&&!arrivalLine(s.arrival).includes(s.routeDetail)?s.routeDetail:'';
      const selected=j===at;
      const kind=routeKind(s);
      return '<li><button type="button" data-stop="'+j+'"'+(selected?' aria-current="step"':'')+'>'+
        '<span class="ax-ordinal">'+(j+1)+'</span><span><small>'+E(kind===title?'Archive':kind)+'</small><strong>'+E(title)+'</strong>'+
        (detail?'<span>'+E(String(detail))+'</span>':'')+arrivalTrailItem(s)+'</span><em>'+(outside?'Open':selected?'You’re here':j<at?'Back':'Forward')+'</em></button></li>';
    }).join('')+'</ol>'+
    pathFooter(path,at)+
    (outside?'':'<footer><button type="button" data-leave>'+E(landing)+'</button><button type="button" data-copy>Copy page link</button></footer>')+
    (sections.length>1?'<details><summary>Jump within this page</summary>'+sections.map((el,i)=>'<button type="button" data-section="'+i+'">'+E(el.classList.contains('wp-shelf')?'Suggestions':el.textContent.trim().slice(0,90))+'</button>').join('')+'</details>':'')+'</div>';
  panel.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(pathControl(panel,b,path,at,last,landing))return;
    setTrail(false);
    if(b.dataset.stop!=null){
      const j=+b.dataset.stop;
      if(outside)followStop(bundle||{name:'Last trail',path,landing},j);
      else if(j!==pos)history.go(j-pos);
    }else if(b.dataset.section!=null){
      const h=sections[+b.dataset.section];if(!h?.isConnected)return;
      h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start',behavior:'instant'});
    }else if(b.hasAttribute('data-leave'))shut();
    else if(b.hasAttribute('data-copy'))shareLink();
  };
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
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
// One stable way back to the music, even after many detours. The
// adjacent Back button still travels just one step at a time.
function musicOrigin(){
  if(pos<1)return -1;
  // A new tool or search starts a new musical question. Stops before
  // that boundary are still in Trail, but no longer head the current page.
  let boundary=0;
  for(let j=pos;j>=0;j--){
    if(['contents','place'].includes(stack[j]?.t)||stack[j]?.newStart){boundary=j;break;}
  }
  if(boundary===pos)return pos-1;
  for(const kinds of [['playlist'],['artist','record','globe','parallel','dig','web','track','ear','surf','wiki','mine','links','finds'],['browse','index','year','lyear','cratepage']]){
    const j=stack.findIndex((s,k)=>s&&k>=boundary&&k<pos&&kinds.includes(s.t)&&s.v!=='all'&&stopName(s)!==stopName(current));
    if(j>=0)return j;
  }
  return pos-1;
}
function routeBar(){
  captureStop(current);pathRibbon();schedulePath();
  const btn=$('.rf-trailbtn',room),counter=$('b',btn);
  if(!$('.ax-trail-title',btn)){
    counter.before(Object.assign(doc.createElement('span'),{className:'ax-trail-title',textContent:'Trail'}));
    btn.setAttribute('aria-haspopup','dialog');
    btn.setAttribute('aria-controls','ax-trail');
  }
  const branches=pathBranches?.length||0;
  btn.classList.toggle('ap-forks',!!branches);
  btn.title='Your trail · '+(pos+1)+' of '+stack.length+(branches?' · '+branches+(branches===1?' other path':' other paths'):'');
  btn.setAttribute('aria-label',btn.title);
  counter.textContent=stack.length>1?String(stack.length):'';
  const anchor=musicOrigin(),prev=stack[anchor];
  let line=$('.ax-location',room);
  if(!line){
    line=doc.createElement('div');line.className='ax-location';
    $('.rf-findbtn',room).before(line);
  }
  const stop=current;
  requestAnimationFrame(()=>mountSectionIndex(stop));
  line.hidden=!prev;
  if(!prev){line.classList.remove('is-far');line.replaceChildren();return;}
  const from=stopName(prev),here=stopName(current);
  line.innerHTML='<button type="button" title="'+E(from)+'">'+E(from)+'</button><span aria-hidden="true">›</span><strong>'+E(from===here?routeKind(current):here)+'</strong>';
  line.firstChild.setAttribute('aria-label','Return to '+from);
  line.firstChild.dataset.origin=anchor;
  /* One page on, Back already goes there, so the bar can name this page instead. */
  line.classList.toggle('is-far',pos-anchor>1);
  line.firstChild.onclick=()=>{if(anchor>=0&&anchor<pos)history.go(anchor-pos);};
  line.lastChild.title=here;
}
