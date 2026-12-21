/* Music wiki. This lives inside the archive's room controller. */
var labViews = Object.create(null), wikiCleanup, wikiLast = -1;
function isWiki(kind) { return /^(wiki|mine|links|studio|ear|finds|globe|parallel|dig|web|guide|browse|surf)$/.test(kind); }
function wikiTitle(s) {
  if(s.t==='links'&&s.v.includes('~')){
    const pair=s.v.split('~').map(k=>DATA[trackIdx(k)]?.t);
    if(pair.every(Boolean))return pair.join(' ↔ ');
  }
  if(s.t==='browse'){
    if(wikiListPage(s)==='sounds')return s.directory?.label||'Mood & genre journeys';
    const [name,...choices]=wikiLists[wikiListPage(s)],preset=s.v.split('~')[1];
    return choices.includes(preset)?preset:wikiListPage(s)==='mine'?'Playlists':name;
  }
  var name = {surf:'Follow the music',guide:'Quick guide',wiki:'Track ideas', mine:'My history', links:'Connections', studio:'Set studio', ear:'By ear', finds:'Finds', globe:'Globe',parallel:'Parallel Universes',dig:'Record Archaeology',web:'The network'}[s.t];
  if(s.t==='web'&&s.v.startsWith('trail/'))return 'Record trails · '+DATA[wikiSeed(s)].t;
  if(s.t==='web'&&s.v.startsWith('rooms/'))return wikiDigIndex().extra.venues.get(s.v.slice(6))?.name||'Recording studios';
  if(s.t==='web'&&s.v.includes('~'))return name+' · '+s.v.split('~')[1];
  if(s.t==='parallel')return name+(/^\d{4}$/.test(s.v)?' · '+s.v:'');
  var i = trackIdx(s.v.split('~')[0]);
  return name + (DATA[i] && s.t !== 'studio' ? ' · ' + DATA[i].t : '');
}
function unmountWiki() {
  if (wikiCleanup) wikiCleanup();
  wikiCleanup = null;
  room.classList.remove('wk-active');
  var modal = $('#wk-dialog');
  if (modal) modal.close();
}
var wikiApi = (function () {
  const index = new Map(), keys = DATA.map(trackKey);
  keys.forEach((k,i) => { if (!index.has(k)) index.set(k,i); });
  const read = (key) => { try { const a = JSON.parse(localStorage.getItem('archive_wiki_' + key + '_1')); if (Array.isArray(a)) return a; } catch (_) {} return []; };
  const save = (key, a) => { try { localStorage.setItem('archive_wiki_' + key + '_1', JSON.stringify(a)); } catch (_) { toast('Storage unavailable. Changes will last until you close this page.'); } };
  const ref = i => DATA[i] ? trackRef(DATA[i],i) : 'all';
  function openPage(kind,i,opts) {
    if (!isWiki(kind)) return;
    if (body.classList.contains('guest-focus') && window._ghExplore) { window._ghExplore(); syncScope(); }
    if(kind==='browse'){go('browse','wiki');return;}
    const v = ref(i) + (kind === 'links' && opts && DATA[opts.to] ? '~' + ref(opts.to) : '');
    if(kind==='surf'&&current?.t==='playlist'&&!opts)opts={source:current.v};
    if(kind==='mine' && current?.t==='playlist' && !opts) opts={tab:'playlists',choice:current.v};
    go(kind, v, opts || {});
  }
  doc.addEventListener('keydown',e=>{
    if(e.key===' ' && e.target.closest?.('.wk-shell button, .wk-dialog button, .gh-rotation button, .wk-doors button')) e.stopPropagation();
  },true);
  doc.addEventListener('error',event=>{
    const img=event.target;
    if(!img.matches?.('img.wk-cover')) return;
    const blank=doc.createElement('span');
    blank.className='wk-cover wk-fallback';blank.style.cssText=img.style.cssText;
    blank.setAttribute('aria-hidden','true'); blank.textContent=img.dataset.initial||'♪';
    img.replaceWith(blank);
  },true);
  const art = i => DATA[i] ? artFor([DATA[i]], DATA[i].did) : '';
  function cover(i,size=56) {
    const u = art(i), style = ' class="wk-cover" style="width:' + size + 'px;height:' + size + 'px"';
    return u ? '<img loading="lazy" data-initial="' + E(primary(DATA[i]).slice(0,1)) + '" alt=""' + style + ' src="' + E(u) + '">' :
      '<span aria-hidden="true"' + style + '>' + E((primary(DATA[i]) || '♪').slice(0,1)) + '</span>';
  }
  function jump(kind,v,text) {
    return '<a class="wk-link" href="' + E(pageUrl({t:kind,v:v})) + '" data-go="' + kind + '" data-v="' + E(v) + '">' + E(text) + '</a>';
  }
  const page = (kind,i,text) => '<a class="wk-link" href="' + E(pageUrl({t:kind,v:ref(i)})) + '" data-wk-open="' + kind + '" data-idx="' + i + '">' + E(text) + '</a>';
  const track = i => jump('track',ref(i),DATA[i].t);
  const artist = i => jump('artist',primary(DATA[i]),primary(DATA[i]));
  const record = i => DATA[i].al ? jump('record',recordId(DATA[i]),DATA[i].al) : track(i);
  const play = i => isSp(DATA[i]) ? '<button type="button" class="wk-icon rf-play" data-q="' + E(JSON.stringify([DATA[i].sid])) + '" title="Play ' + E(DATA[i].t) + '" aria-label="Play ' + E(DATA[i].t) + '"><svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5 3l12 7-12 7Z"/></svg></button>' :
    '<a class="wk-icon" title="Look up on YouTube" aria-label="Search YouTube for ' + E(DATA[i].t) + '" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(primary(DATA[i]) + ' ' + DATA[i].t) + '">↗</a>';
  const chosen = new Set(read('picks').filter(k=>index.has(k)));
  const picks = () => [...chosen].map(k=>index.get(k));
  function pick(i) {
    const on = chosen.has(keys[i]), title = on ? 'Remove from picks' : 'Add to picks';
    return '<button class="wk-icon wk-pick" type="button" data-wk-pick="' + i + '" title="' + title + '" aria-label="' + title + ' · ' + E(DATA[i].t) + '" aria-pressed="' + on + '">' + (on?'✓':'+') + '</button>';
  }
  function count(notify=true) {
    $$('[data-wk-count]').forEach(el=>el.textContent=chosen.size);
    $$('[data-wk-pick]').forEach(el=>{
      const i = +el.dataset.wkPick, on = chosen.has(keys[i]), title = on ? 'Remove from picks' : 'Add to picks';
      el.title=title; el.setAttribute('aria-pressed',on); el.setAttribute('aria-label',title+' · '+DATA[i].t); el.textContent=on?'✓':'+';
    });
    if(notify)document.dispatchEvent(new CustomEvent('wiki-picks'));
  }
  doc.addEventListener('wiki-picks-refresh',()=>count(false));
  function collect(ids) {
    const old = chosen.size;
    ids.forEach(i=>{ if(DATA[i]) chosen.add(keys[i]); });
    save('picks',[...chosen]); count();
    return chosen.size - old;
  }
  let searchRows;
  function find(q,limit=8) {
    const key=searchText(q || '');
    if (!key) return [];
    const words=musicWords(key).split(/\s+/).map(w=>' '+w);
    if (!searchRows) searchRows=DATA.map(t=>[t.a,t.t,t.al].map(searchText));
    const ranked=[];
    DATA.forEach((t,i)=>{
      const row=searchRows[i];
      if (!matchesTrack(t,key,words)) return;
      const rank = row[1] === key ? 8 : row[0] === key ? 7 : row[2] === key ? 6 :
        row[1].startsWith(key) ? 5 : row[0].startsWith(key) ? 4 : row[1].includes(key) ? 3 : 2;
      ranked.push({i,rank,p:+t.pc||0});
    });
    return ranked.sort((a,b)=>b.rank-a.rank || b.p-a.p || a.i-b.i).slice(0,limit).map(r=>r.i);
  }
  const callbacks=new Set(), links = new Map();
  let annotations = read('notes').filter(n=>n && typeof n.note==='string');
  function hydrate() {
    links.clear();
    annotations.forEach(n=>{
      const i=index.get(n.a), j=index.get(n.b);
      if (!DATA[i] || !DATA[j]) return;
      for (const [from,to] of [[i,j],[j,i]]) {
        if (!links.has(from)) links.set(from,[]);
        links.get(from).push({to,note:n.note});
      }
    });
  }
  hydrate();
  function dialog(title,html) {
    const d=doc.createElement('dialog');
    d.className='wk-dialog'; d.id='wk-dialog';
    d.setAttribute('aria-labelledby','wk-caption');
    d.innerHTML='<header><h2 id="wk-caption">'+E(title)+'</h2><button type="button" class="wk-icon" aria-label="Close" data-wk-close>×</button></header>'+html;
    doc.body.append(d);
    d.querySelector('[data-wk-close]').onclick=()=>d.close();
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.addEventListener('click',e=>{if(e.target===d && e.clientX < d.getBoundingClientRect().left) d.close();});
    d.showModal(); return d;
  }
  function connect(i,j) {
    if (!DATA[i] || !DATA[j] || i===j) return;
    const a=keys[i], b=keys[j], old=annotations.find(n=>n.a===a&&n.b===b||n.a===b&&n.b===a);
    const d=dialog(old?'Edit connection':'Connect these tracks',[i,j].map(k=>'<div class="wk-pair">'+cover(k,44)+'<span>'+E(DATA[k].t)+'<small>'+E(primary(DATA[k]))+'</small></span></div>').join('')+
      '<form><label for="wk-note">What brings them together?</label><textarea required maxlength="500" id="wk-note" rows="4" placeholder="A memory, a place or a mix that works…">'+E(old?.note||'')+'</textarea><p>Saved in this browser. Visible from both tracks.</p><footer>'+(old?'<button class="wk-button" type="button">Remove link</button>':'')+'<button class="wk-button primary">Save link</button></footer></form>');
    const form=$('form',d), input=$('textarea',d);
    function commit(note) {
      annotations=annotations.filter(n=>n!==old);
      if(note) annotations.unshift({a,b,note});
      save('notes',annotations); hydrate(); d.close(); callbacks.forEach(cb=>cb()); toast(note?'Connection saved':'Connection removed');
    }
    if(old) $('footer button',d).onclick=function(){ if(this.dataset.sure) commit(''); else { this.dataset.sure='1';this.textContent='Confirm removal'; } };
    form.onsubmit=ev=>{ev.preventDefault(); if(input.value.trim()) commit(input.value.trim());else input.focus();};
    input.focus();
  }
  function revealSetBuilder(){
    const reveal=()=>{
      if(body.classList.contains('guest-focus')&&window._ghExplore)window._ghExplore();
      if(sb?.classList.contains('minimised'))toggleSetMinimise();
      sb?.scrollIntoView({block:'nearest'});
      sb?.querySelector('.set-minimise')?.focus({preventScroll:true});
    };
    if(current&&room.classList.contains('open')){
      setFromRoom=false;afterListReturn=reveal;shut();
    }else reveal();
  }
  if(window.MusicHome)window.MusicHome.revealBuilder=revealSetBuilder;
  if(window.MusicHome)window.MusicHome.toStudio = tracks => {
    const route=tracks.map(t=>DATA.indexOf(t)).filter(i=>i>=0).map(i=>wikiStudioKey(i));
    if(route.length)openPage('studio',-1,{source:'route',route});
  };
  function tray() {
    const d=dialog('Picks','<div class="wk-pitems"></div>');
    function paint() {
      const items=picks();
      $('.wk-pitems',d).innerHTML=items.length?'<p>Kept in this browser, in the order you picked them.</p><button class="wk-button primary" data-wk-studio>Take '+plural(items.length,'pick')+' to Set studio →</button>'+
        items.map(i=>'<div class="wk-pair">'+cover(i,42)+'<span>'+page('wiki',i,DATA[i].t)+'<small>'+E(primary(DATA[i]))+'</small></span>'+pick(i)+'</div>').join(''):'<p>Use + beside any track to collect music here. Then take your picks into Set studio.</p>';
    }
    paint(); doc.addEventListener('wiki-picks',paint);
    d.addEventListener('close',()=>doc.removeEventListener('wiki-picks',paint),{once:true});
  }
  doc.addEventListener('click',ev=>{
    const a=ev.target.closest('[data-wk-open],[data-wk-pick],[data-wk-tray],[data-wk-studio]');
    if (!a || ev.button || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    ev.preventDefault();
    if(a.hasAttribute('data-wk-index')){openFeature('go:contents:all');return;}
    if(a.hasAttribute('data-wk-pick')) {
      const key=keys[+a.dataset.wkPick];
      if (!key) return;
      if (chosen.has(key)) chosen.delete(key); else chosen.add(key);
      save('picks',[...chosen]); count();
    } else if (a.hasAttribute('data-wk-tray')) tray();
    else if(a.hasAttribute('data-wk-studio')) openPage('studio',-1,{source:'picks'});
    else openPage(a.dataset.wkOpen, a.dataset.idx==='last' ? wikiLast : +a.dataset.idx, a.dataset.via ? {via:a.dataset.via} : a.dataset.source ? {source:a.dataset.source} : null);
  });
  return {open:openPage,art,cover,play,pick,picks,collect,link:page,jump,track,artist,record,find,connect,
    notes:i=>links.get(i)||[], ear:i=>typeof wikiEar==='function'?wikiEar(i):[], annotated:()=>[...links.keys()],
    onLinks:cb=>{callbacks.add(cb);return ()=>callbacks.delete(cb);}, read,save,dialog};
})();
function wikiSeed(s) {
  if(s.t==='surf'&&s.v==='all')return s.startHere??-1;
  if(s.t==='guide'||s.t==='browse'||(s.t==='dig'&&s.v==='all'))return -1;
  if(s.t==='parallel' && (s.v==='all'||s.v.startsWith('first-')||/^\d{4}$/.test(s.v)))return -1;
  if(s.t==='web' && s.v.startsWith('trail/')){
    const i=trackIdx(s.v.slice(6));
    if(DATA[i])return i;
  }
  if(s.t==='web' && s.v.startsWith('rooms/')){
    const v=wikiDigIndex().extra.venues.get(s.v.slice(6));
    if(v)return [...v.on.keys()].sort((a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0))[0];
  }
  if(s.t==='web' && trackIdx(s.v.split('~')[0])<0)return sidIndex()['5J5OBEBN7EIbwI6zvqfquG']??0;
  if(s.t==='dig'&&!DATA[trackIdx(s.v.split('~')[0])])return -1;
  const arg=s.v.split('~')[0], idx=/^\d+$/.test(arg)?+arg:trackIdx(arg);
  if (DATA[idx]) return idx;
  if (s.t==='studio') return -1;
  return sidIndex()[s.t==='links'?'0sCeNwt8xRCMR4NhKpMyBe':'7k6phfGndOSCfL4TZRtLft'] ?? 0;
}
function mountWiki(s) {
  const X=wikiApi, i=wikiSeed(s), to=s.v.split('~')[1];
  if (to && s.t==='links') s.o=Object.assign({},s.o,{to:trackIdx(to)});
  if (i>=0) wikiLast=i;
  const tabs=[['wiki','Track ideas'],['mine','My history'],['web','Network'],['links','Connections'],['ear','By ear'],['finds','Finds'],['globe','Globe'],['parallel','Parallel Universes'],['dig','Archaeology'],['studio','Set studio']];
  const listNav=s.t==='browse'||s.t==='guide'||(s.t==='dig'&&i<0);
  const navEntry=([kind,text])=>{
    const attrs=listNav&&kind!=='dig'?'data-go="browse" data-v="'+kind+'" data-list-tab="'+kind+'"':
      'data-wk-open="'+kind+'" data-idx="'+(kind==='studio'||kind==='parallel'||kind==='dig'?-1:wikiLast)+'"';
    const active=s.t==='browse'?wikiListPage(s)===kind:s.t===kind;
    return '<button type="button" '+attrs+(active?' aria-current="page"':'')+'>'+text+'</button>';
  };
  room.classList.add('wk-active'); room.classList.remove('rf-tinted');
  const compact=true;
  roomBody.innerHTML='<section class="wk-shell"><div class="wk-bar'+(compact?' wk-compact'+(listNav?' wk-list-nav':''):'')+'">'+
    (compact?'<button type="button" aria-expanded="false" aria-controls="wk-lists" class="wk-more">'+(listNav?'Explore more':'Other views')+'</button>':'')+
    '<nav aria-label="Music wiki" id="wk-lists">'+
    '<button type="button" data-go="browse" data-v="sounds"'+(s.t==='browse'&&wikiListPage(s)==='sounds'?' aria-current="page"':'')+'>Mood &amp; genre</button>'+
    tabs.filter(([kind])=>labViews[kind]).map(navEntry).join('')+
    '</nav><div class="wk-search"><input type="search" autocomplete="off" placeholder="Search music, labels, playlists…" aria-label="Search the music wiki" aria-expanded="false" aria-controls="wk-hits"><div id="wk-hits" hidden></div></div><button class="ag-door" type="button" data-wk-open="guide" data-idx="-1"'+(s.t==='guide'?' aria-current="page"':'')+'>Quick guide</button>'+wikiTrayButton()+'</div>'+wikiListDoor(s,X,i)+'<div class="wk-view wk-'+s.t+'"></div></section>';
  const host=$('.wk-view',roomBody), input=$('.wk-search input',roomBody), hits=$('#wk-hits',roomBody);
  const more=$('.wk-more',roomBody);
  if(more)more.onclick=()=>{
    const open=more.getAttribute('aria-expanded')!=='true';
    more.setAttribute('aria-expanded',String(open));
    more.parentNode.classList.toggle('wk-expanded',open);
    if(quick)more.textContent=open?'Close':'More views';
  };
  function hide(){hits.hidden=true; input.setAttribute('aria-expanded','false');}
  function closeOutside(e){if(!e.target.closest('.wk-search')) hide();}
  function search(){
    const q=input.value.trim(), ids=q?X.find(q,9):[];
    const pages=q?sgFind(q).filter(item=>item.tool||/^(artist|record|person|label|playlist|crate|year|lyear|index)$/.test(item.t)).slice(0,4):
      [['records','Sleeve notes'],['walk','Artists and players'],['labels','Labels'],['playlists','Playlists'],['crates','Crates']].map(([v,n])=>({v,n,t:'index'}));
    const results=pages.map(item=>'<button type="button" data-go="'+(item.t==='crate'?'cratepage':item.t)+'" data-v="'+E(item.v)+'"><span class="wk-kind">'+E(item.tool?'Tool':SGKIND[item.t])+'</span><span>'+E(item.n)+'</span></button>').join('');
    hits.hidden=false; input.setAttribute('aria-expanded','true');
    const tracks=ids.map(j=>'<button type="button" data-wk-open="'+(/^(links|mine|ear|finds|globe|dig|parallel|web|surf)$/.test(s.t)?s.t:'wiki')+'" data-idx="'+j+'">'+X.cover(j,40)+'<span>'+E(DATA[j].t)+'<small>'+E(primary(DATA[j]))+' · '+E(DATA[j].al)+'</small></span></button>').join('');
    hits.innerHTML=(results+tracks)||'<p>No results. Try a title, artist or label.</p>';
  }
  input.oninput=search; input.onfocus=search;
  $('.wk-search',roomBody).onfocusout=e=>{if(!e.relatedTarget?.closest('.wk-search'))setTimeout(()=>{if(!doc.activeElement?.closest('.wk-search'))hide();},160);};
  $('.wk-search',roomBody).onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();input.blur();}
    if(hits.hidden) return;
    const buttons=$$('button',hits);
    if(e.key==='Enter' && e.target===input && buttons.length){e.preventDefault();buttons[0].click();}
    if(/^Arrow(Up|Down)$/.test(e.key)){e.preventDefault();const next=buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);(buttons[next]||input).focus();}
  };
  doc.addEventListener('pointerdown',closeOutside);
  const clean=labViews[s.t](host,i,s,X);
  // Keep the section index beside the view switcher. The full controls
  // live under Explore so the record comes first at every screen size.
  const bar=$('.wk-bar',roomBody),quick=$('.ab-return,.db-return',roomBody);
  if(quick){
    bar.classList.add('ax-local');
    bar.prepend(quick);
    const label=({wiki:'Track ideas',mine:'Playlists & eras',surf:'All tracks',web:'Browse network',links:'All connections',ear:'All pairs',finds:'All finds',globe:'Countries & cities',parallel:'All years',dig:'All credits',studio:'Playlists & openers'})[s.t];
    const link=$('a,button',quick);
    if(label&&link)link.textContent=label;
    if(more)more.textContent='More views';
  }
  wikiCoach(s,host);
  mountArrival(s);
  wikiCleanup=()=>{doc.removeEventListener('pointerdown',closeOutside); if(typeof clean==='function') clean();};
  roomBody.scrollTop=s.scroll||0;
  markPlaying(); paintCrumbs(); doc.title=wikiTitle(s)+' · DJ Archive';
}
function wikiTrayButton(){
  return '<button type="button" class="wk-tray" data-wk-tray>Picks <span data-wk-count>'+wikiApi.picks().length+'</span></button>';
}
function wikiDoors(s) {
  const record=s.t==='record',actions=$(record?'.rp-doors':'.rf-h .rf-actions',roomBody);
  if (!actions || !/^(artist|track|record|playlist)$/.test(s.t)) return;
  const ids=s.t==='track'?[trackIdx(s.v)]:s.t==='artist'?(artistIndex()[norm(s.v)]||[]):s.t==='playlist'?Object.keys(LEDGER?.byName[s.v]||{}).map(k=>sidIndex()[k]):
    recordModel(s.v)?.ids||[];
  const available=Array.from(new Set(ids.filter(j=>DATA[j]&&(s.t==='track'||wikiPanelTrack(DATA[j])))));
  if(!available.length)return;
  const i=available.includes(s.routePick)?s.routePick:available[0];
  const X=wikiApi;
  const artist=s.t==='artist',track=s.t==='track';
  const lead=artist?'<button class="wk-link da-door" data-wk-open="dig" data-idx="'+i+'" data-via="'+E(norm(s.v))+'">Follow '+E(s.v)+'’s credits</button>'+
    wikiToWeb(i,norm(s.v),'Artist network'):'';
  const group=doc.createElement('div');group.className='wk-doors';
  function options(j){
    return X.link('surf',j,'Follow the music ↗')+X.link('dig',j,'Record Archaeology')+X.link('links',j,'Connections')+
      X.link('wiki',j,'Track ideas')+X.jump('browse','sounds~from~'+trackRef(DATA[j],j),'Journey by mood or genre')+X.link('mine',j,'My history')+wikiToWeb(j,'','Network')+X.link('parallel',j,'Parallel Universes')+X.pick(j)+wikiTrayButton();
  }
  if(track)group.innerHTML='<div class="wk-kicker">Explore this track</div><div>'+options(i)+'</div>';
  else{
    group.innerHTML=(lead?'<div class="ax-artist">'+lead+'</div>':'')+
      '<details class="ax-choose"><summary>Follow a track from this '+(artist?'artist':s.t)+'</summary>'+
      '<label>Start from<select></select></label><div class="ax-actions"></div></details>';
    const select=$('select',group),actions=$('.ax-actions',group);
    const reveal=()=>{
      if(select.options.length)return;
      for(const j of available){
        const t=DATA[j];
        select.add(new Option(t.t+' · '+primary(t)+(t.al&&t.al!==t.t?' · '+t.al:''),String(j),false,j===i));
      }
      actions.innerHTML=options(i);
    };
    const fold=$('details',group);
    fold.ontoggle=()=>{s.trackMenu=fold.open;if(fold.open)reveal();};
    if(s.trackMenu){fold.open=true;reveal();}
    select.onchange=()=>{s.routePick=+select.value;actions.innerHTML=options(s.routePick);};
  }
  if(record)actions.append(group);else actions.after(group);
}
function wikiNav(){
  const a=$('.music-nav [href="?view=records"]');
  if(a) a.insertAdjacentHTML('afterend','<a data-wk-open="wiki" data-wk-index href="?view=records#room=contents:all"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M1 1h5v5H1zM10 1h5v5h-5zM1 10h5v5H1zM10 10h5v5h-5z"/></svg>All tools</a><a class="ax-playlists" href="?view=records#room=browse:mine" data-feat="go:browse:mine">Playlists</a><a class="wk-studio-nav" data-wk-open="studio" data-idx="-1" href="?view=records#room=studio:all">Set studio</a>');
  const set=$('#set-builder .set-actions');
  if(set) set.insertAdjacentHTML('afterbegin','<button type="button" class="wk-draft" data-wk-open="studio" data-idx="-1" data-source="draft">Set studio</button>');
}
if(doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',wikiNav); else wikiNav();
