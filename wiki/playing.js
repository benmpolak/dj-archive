/* What's on (22 Dec 2026): the tune that is playing, who is on it, what comes next. */

/* Play one sleeve on a shelf and the rest of the shelf follows it. */
function shelfQueue(btn,sid){
  const card=btn.closest?.('.gh-bin .gh-card');if(!card)return null;
  const list=[...new Set([...card.closest('.gh-bin').querySelectorAll('.gh-card-play')].map(b=>/playPreview\('(\w{22})'/.exec(b.getAttribute('onclick')||'')?.[1]).filter(Boolean))];
  const pos=list.indexOf(sid),head=card.closest('.gh-shelf')?.querySelector('.gh-shelf-title');
  return pos<0?null:{mode:'queue',list,pos,flow:false,name:head?.childNodes[0]?.textContent.trim()||'this shelf'};
}
function leaveSet(){if(_setPlaying){_setPlaying=false;_setIndex=-1;_highlightSetTrack(-1);}}
/* Coming back to a shelf that had finished starts it again. */
function toggleFlow(){
  Q.flow=!Q.flow;
  if(!Q.flow&&Q.mode==='queue'&&Q.list[Q.pos]!==_nowPlayingSid&&Q.pos>=Q.list.length-1)Q.pos=-1;
  paintBar();
}
/* Is this tune in the list or shelf it came from? The list may have been filtered or sorted since. */
function playingPlace(){
  if(Q.mode==='queue')return Q.list[Q.pos]===_nowPlayingSid;
  if(Q.mode!=='list')return false;
  if(filtered[Q.pos]?.sid===_nowPlayingSid)return true;
  Q.pos=filtered.findIndex(t=>t.sid===_nowPlayingSid);
  return Q.pos>=0;
}
/* Everything after this tune, and how to jump to each one. */
function playingNext(){
  if(_setPlaying)return {name:'your set',at:_setIndex+1,of:djSet.length,rows:djSet.map((t,n)=>({t,n})).slice(_setIndex+1).filter(x=>isSp(x.t))};
  if(!Q.mode||Q.flow)return null;
  const here=playingPlace();
  if(Q.mode==='queue')return {name:Q.name||'this page',at:here?Q.pos+1:0,of:Q.list.length,rows:Q.list.map((sid,n)=>({t:trackBySid(sid),n})).slice(Q.pos+1).filter(x=>x.t)};
  const rows=[];for(let n=Q.pos+1;n<filtered.length&&rows.length<24;n++)if(isSp(filtered[n]))rows.push({t:filtered[n],n});
  return {name:'the full archive list',at:here?Q.pos+1:0,of:filtered.length,rows};
}
function playingJump(n){
  if(_setPlaying){_playSetTrack(n);return;}
  if(Q.mode==='queue'||Q.mode==='list'){Q.pos=n-1;step(1);}
}
function playingTrack(){return typeof _nowPlayingSid!=='undefined'&&_nowPlayingSid?trackBySid(_nowPlayingSid):null;}
function playingPage(){
  const t=playingTrack();
  if(!t)return '<article class="rp on is-empty"><h2>Nothing playing</h2><p>Press play on any sleeve or track, then come back here to see who is on it and what comes next.</p></article>';
  const i=sidIndex()[t.sid],next=playingNext(),art=sleeve([t],t.did||'',560,'',null),pic=/url\(&quot;(.*?)&quot;\)/.exec(art)?.[1]||'',v=t.al?recordRef(i):'';
  const where=next?.at?fmt(next.at)+' of '+fmt(next.of)+' in '+E(next.name):next?'Playing now':'Flow';
  const facts=[t.pc?'<b>'+fmt(t.pc)+'</b> '+(t.pc===1?'play':'plays')+(t.fp?' since '+ym(t.fp):''):'Not in your play history yet',t.da?'added '+ym(t.da):'',t.vy?'on vinyl':'',t.tp>0?bpmTxt(t)+' BPM':''].filter(Boolean).join(dot());
  const lists=plOf(t).map(x=>x[0]);
  const up=next?'<section class="rf-s rp-shelf on-next"><h3><span class="rf-s-t">Coming up</span><small>from '+E(next.name)+'</small>'+(_setPlaying?'':'<button type="button" class="on-mode" data-on="mode">Switch to Flow</button>')+(next.rows.length?recordArrows:'')+'</h3>'+
      (next.rows.length?'<div class="rp-row">'+next.rows.slice(0,24).map(x=>{const u=artFor([x.t],x.t.did);return '<button type="button" class="rp-c" data-on="jump" data-n="'+x.n+'" aria-label="Play '+E(x.t.t)+' by '+E(primary(x.t))+'"><span class="rp-ca'+(u?'':' is-none')+'">'+(u?'<img src="'+E(u.replace('ab67616d0000b273','ab67616d00001e02'))+'" alt="" loading="lazy">':'<em>'+E(x.t.t)+'</em>')+'</span><b>'+E(x.t.t)+'</b><span>'+E(primary(x.t))+'</span></button>';}).join('')+'</div>'
        :'<p class="rp-none">This is the last one. '+(_setPlaying?'The set ends here.':Q.mode==='queue'?'Flow takes over after it, with tunes that fit.':'The list ends here.')+'</p>')+'</section>'
    :'<section class="rf-s on-next"><h3><span class="rf-s-t">Coming up</span>'+(Q.mode?'<button type="button" class="on-mode" data-on="mode">Back to '+E(Q.name||(Q.mode==='list'?'the list':'this page'))+'</button>':'')+'</h3><p class="rp-none">Flow is on. When this ends it picks a tune close in tempo, mood and genre.</p></section>';
  return '<article class="rp on" data-on-sid="'+t.sid+'">'+(pic?'<div class="rp-wash" aria-hidden="true"><img src="'+pic+'" alt=""></div>':'')+
    '<header class="on-h"><div class="on-art">'+(v?'<a href="'+E(pageUrl({t:'record',v}))+'" data-go="record" data-v="'+E(v)+'" aria-label="Open the record, '+E(t.al)+'">'+art+'</a>':art)+'</div>'+
      '<div class="on-t"><p class="on-k">'+where+'</p><h2 tabindex="-1"'+(t.t.length>30?' class="is-long"':'')+'>'+E(t.t)+'</h2>'+
      '<p class="rp-by">'+names(t.a).map(a=>link('artist',a)).join(', ')+'</p>'+
      '<div class="rp-m"><p>'+[v?link('record',v,t.al):'',yr(t)?link('year',yr(t)):''].filter(Boolean).join(dot())+'</p><p>'+facts+'</p>'+
        (lists.length?'<p class="on-pls">On '+lists.slice(0,3).map(k=>link('playlist',k)).join(', ')+(lists.length>3?' and '+plural(lists.length-3,'other playlist'):'')+'</p>':'')+'</div>'+
      '<div class="rp-acts"><button type="button" class="rp-a" data-on="set">Add to set</button><button type="button" class="rp-a" data-go="surf" data-v="'+E(trackRef(t,i))+'">Follow this tune</button><a class="rp-a" href="https://open.spotify.com/track/'+t.sid+'" target="_blank" rel="noopener">Spotify ↗</a></div>'+
      '<div class="on-who" aria-live="off"></div></div></header>'+up+
    '<section class="rf-s rp-shelf rp-dig"><h3><span class="rf-s-t">Keep digging</span></h3><div class="rp-row is-wait">'+'<span class="rp-c"><span class="rp-ca"></span></span>'.repeat(6)+'</div></section></article>';
}
/* Is this person on this tune? A remix credit belongs to one mix, so when a record has
   several, the remixer has to be named in the title that is playing. */
function playingOn(m,t,p){
  if(p.kind==='tech')return false;
  const me=normTitle(t.t),rows=[...m.rows,...m.extra],mixes=rows.filter(r=>normTitle(r.title)===me).length,title=' '+norm(t.t)+' ';
  const tag=s=>norm((String(s).match(/[\(\[][^\)\]]*[\)\]]|\s-\s.*$/g)||[]).filter(x=>/mix|dub|edit|rework|version|instrumental/i.test(x)).join(' '));
  const named=norm(p.name).split(' ').some(w=>w.length>2&&(title.includes(' '+w+' ')||title.includes(' '+w+'s ')));
  if(p.roles.some(r=>recordRole(r)==='remix')&&!named&&(mixes>1||p.whole&&rows.length>1))return false;
  const mine=tag(t.t);
  return p.whole||[...p.lines].some(x=>{if(normTitle(x)!==me)return false;const other=tag(x);return !other||!mine||other===mine||other.includes(mine)||mine.includes(other);});
}
function mountPlaying(host){
  const t=playingTrack();if(!host||!t)return;
  const i=sidIndex()[t.sid],v=t.al?recordRef(i):'',m=v?recordModel(v):null,live=()=>host.isConnected;
  const arrows=row=>{const bs=$$('[data-rp=scroll]',row.closest('.rp-shelf'));if(!bs.length)return;const max=row.scrollWidth-row.clientWidth;bs[0].parentNode.hidden=max<4;bs[0].disabled=row.scrollLeft<4;bs[1].disabled=row.scrollLeft>max-4;};
  const wire=()=>$$('.rp-row',host).forEach(row=>{if(!row.dataset.on){row.dataset.on='1';row.addEventListener('scroll',()=>arrows(row),{passive:true});}arrows(row);});
  const paint=()=>{
    if(!live())return;
    const box=$('.rp-dig',host),who=$('.on-who',host);
    if(!m){box.hidden=true;return;}
    try{
      m.people=null;
      const me=normTitle(t.t),order=RECORD_GROUPS.map(g=>g[0]);
      const people=recordPeople(m).filter(p=>playingOn(m,t,p)).sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||b.others.length-a.others.length);
      const row=p=>'<li><a href="#" class="rf-l" data-go="'+(artistIndex()[norm(p.name)]?'artist':'person')+'" data-v="'+E(p.name)+'">'+E(p.name)+'</a><span>'+E(p.says.join(', '))+'</span>'+(p.others.length?'<small>'+plural(p.others.length,'other record')+'</small>':'')+'</li>';
      who.innerHTML=people.length?'<h3>Who is on it</h3><ul>'+people.slice(0,8).map(row).join('')+'</ul>'+(people.length>8?link('record',v,'All '+people.length+' names on the record page'):''):'';
      const mix=recordDig(m).mix;
      box.hidden=!mix.length;
      if(mix.length)box.innerHTML='<h3><span class="rf-s-t">Keep digging</span><small>from '+E(recordPlain(t.al))+'</small>'+recordArrows+'</h3><div class="rp-row">'+mix.map(x=>recordCard(x.id,x.head,x.line,{i:x.i,from:x.from,why:x.head+', '+x.line})).join('')+'</div>';
    }catch(err){console.error(err);box.hidden=true;}
    wire();
  };
  wire();
  Promise.all([loadLedger(),loadArt()]).then(paint).then(()=>wikiExtra?null:loadWikiExtra().catch(()=>null).then(paint));
  host.addEventListener('click',e=>{
    const b=e.target.closest('[data-on],[data-rp=scroll]');if(!b||!host.contains(b)||b.classList.contains('rp-row'))return;
    e.preventDefault();
    if(b.dataset.rp){const row=$('.rp-row',b.closest('.rp-shelf'));row.scrollBy({left:+b.dataset.d*row.clientWidth*.85,behavior:'smooth'});}
    else if(b.dataset.on==='jump')playingJump(+b.dataset.n);
    else if(b.dataset.on==='mode')toggleFlow();
    else if(b.dataset.on==='set')addToSet(t);
  });
}
/* The page keeps up with the music. */
let playingShown='';
const playingKey=()=>[_nowPlayingSid,Q.mode,Q.flow,Q.pos,_setPlaying&&_setIndex].join();
/* A set can end without anything new starting. */
setInterval(()=>{if(playingShown&&playingShown!==playingKey())paintBar();},700);
function followPlaying(){
  const on=current?.t==='playing'&&room.classList.contains('open'),btn=$('.on-open',mp);
  if(btn)btn.setAttribute('aria-pressed',String(on));
  if(!on){playingShown='';return;}
  const key=playingKey();
  if(key===playingShown||!$('.rp.on',roomBody))return;
  const first=!playingShown;playingShown=key;
  if(first&&$('.rp.on',roomBody).dataset.onSid===(_nowPlayingSid||undefined))return;
  const had=roomBody.contains(doc.activeElement);
  roomBody.innerHTML=playingPage();mountPlaying($('.rp.on',roomBody));roomBody.scrollTop=0;
  if(had)$('.on h2',roomBody)?.focus({preventScroll:true});
}
if(mp&&$('.rf-mp-right',mp)){
  const b=doc.createElement('button');b.type='button';b.className='on-open';b.textContent='What’s on';b.title='The sleeve, who is on it and what comes next';
  b.onclick=()=>{
    if(current?.t==='playing'&&room.classList.contains('open')){if(pos>0)history.back();else shut();}
    else go('playing','now');
  };
  $('.rf-mp-right',mp).prepend(b);
}
/* The sleeve you press grows into the one on its page. */
let sleeveFrom=null;
doc.addEventListener('click',e=>{
  const c=e.target.closest?.('.gh-card,a.rp-c');
  if(!c||e.target.closest('.gh-card-play'))return;
  const p=c.querySelector('.gh-card-art,.rp-ca'),u=p&&(p.querySelector('img')?.currentSrc||/url\("?(.*?)"?\)/.exec(p.style.backgroundImage)?.[1]);
  sleeveFrom=u?{u,r:p.getBoundingClientRect(),at:performance.now()}:null;
},true);
function landSleeve(host){
  const f=sleeveFrom;sleeveFrom=null;
  const to=f&&performance.now()-f.at<1500&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&$('.rp-art',host);
  if(!to||!to.animate)return;
  /* The page is already where it belongs; only the sleeve travels. */
  room.classList.add('is-landing');
  const r=to.getBoundingClientRect();if(!r.width){room.classList.remove('is-landing');return;}
  const fly=doc.createElement('img');fly.src=f.u;fly.alt='';fly.className='rp-fly';
  Object.assign(fly.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  body.appendChild(fly);to.style.opacity='0';
  const done=()=>{fly.remove();to.style.opacity='';room.classList.remove('is-landing');};
  fly.animate([{transform:'translate('+(f.r.left-r.left)+'px,'+(f.r.top-r.top)+'px) scale('+f.r.width/r.width+')'},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.then(done,done);
}
playingReady=true;
