/* Browser-side playlist cuts. Dates here are playlist additions, not library saves. */
function wikiPlaylistWays(box,s,name,ids,X){
  const prev=box.previousElementSibling;
  if(prev?.classList.contains('pw-ways'))prev.remove();
  const all=[...new Set(ids)].filter(i=>DATA[i]);
  if(!all.length)return;
  const st=s.ways?.name===name?s.ways:(s.ways={name,page:0,expanded:false});
  const el=document.createElement('section');
  el.className='pw-ways';
  el.setAttribute('aria-label','Explore this playlist');
  box.before(el);
  const size=6, added=new Map(), years=new Map(), families=new Map(), shared=new Map();
  const famNames=new Map(DRIFT_FAM.map(([k,n])=>[k,n]));
  const group=(map,key,i)=>{
    if(!map.has(key))map.set(key,[]);
    map.get(key).push(i);
  };
  for(const i of all){
    const t=DATA[i],date=String(LEDGER?.byName[name]?.[t.sid]||'');
    if(/^(19|20)\d\d-?(0[1-9]|1[0-2])/.test(date)){
      added.set(i,date.replace(/^(\d{4})(\d{2})/,'$1-$2'));
      group(years,date.slice(0,4),i);
    }
    const f=trackFam(t);
    if(f&&f!=='other')group(families,famNames.get(f)||f,i);
    for(const p of new Set(plOf(t).map(pair=>pair[0])))if(p&&p!==name)group(shared,p,i);
  }
  const month=m=>12*Math.floor(m/100)+m%100;
  const latest=DATA.reduce((m,t)=>Math.max(m,+t.lp||0),0);
  const popular=(a,b)=>(+DATA[b].pc||0)-(+DATA[a].pc||0);
  const recent=(a,b)=>added.get(b).localeCompare(added.get(a));
  const choices=[];
  function add(key,label,items,hint,groups){
    if(items.length)choices.push({key,label,items,hint,groups});
  }
  // Interleave styles, and within each one span the years the listener built the list.
  // This is an invitation to explore. Repeat plays do not set the order.
  const sound=i=>famNames.get(trackFam(DATA[i]))||'';
  const byDate=(a,b)=>(added.get(b)||'').localeCompare(added.get(a)||'')||a-b;
  function variety(items){
    const bins=new Map(),order=[];
    for(const i of items.slice().sort(byDate))group(bins,sound(i),i);
    const pools=[...bins.values()].sort((a,b)=>b.length-a.length);
    const seen=new Set();
    for(let turn=0;order.length<items.length;turn++){
      for(const pool of pools){
        if(!pool.length)continue;
        if(order.length%size===0)seen.clear();
        const at=(turn%2===0)?pool.findIndex(i=>!seen.has(primary(DATA[i]))):pool.findLastIndex(i=>!seen.has(primary(DATA[i])));
        const [i]=pool.splice(at<0?0:at,1);
        seen.add(primary(DATA[i]));order.push(i);
      }
    }
    return order;
  }
  add('all','Across the list',variety(all),'Choose a track to see where it leads.');
  add('vinyl','On vinyl',variety(all.filter(i=>DATA[i].vy)),'From your vinyl collection.');
  add('new','Newest first',[...added.keys()].sort(recent),'By month added to this playlist, newest first.');
  const lost=all.filter(i=>DATA[i].pc>=5&&DATA[i].lp&&month(latest)-month(DATA[i].lp)>=12);
  add('lost','Old favourites',lost.sort(popular),'5+ plays, then at least a year away. Listening history to '+ym(latest)+'.');
  add('fresh','Played lately',all.filter(i=>DATA[i].lp&&month(latest)-month(DATA[i].lp)<3)
    .sort((a,b)=>DATA[b].lp-DATA[a].lp||popular(a,b)),'Last played in the three months to '+ym(latest)+'.');
  add('rest','No plays logged',all.filter(i=>!DATA[i].pc),'No plays in your imported Spotify history.');
  const facets={years,families,shared};
  function facet(key,label,map,order){
    const groups=[...map.keys()].sort(order||((a,b)=>map.get(b).length-map.get(a).length||a.localeCompare(b)));
    if(!groups.length)return;
    const active=map.has(st[key])?st[key]:groups[0];
    add(key,label,map.get(active).slice().sort(key==='years'?recent:byDate),active,groups.map(k=>[k,map.get(k).length]));
  }
  facet('years','Year added',years,(a,b)=>+b-+a);
  facet('families','Sound',families);
  facet('shared','Also on',shared);
  if(!choices.length){el.remove();return;}
  const provenance=' data-source="'+E(name)+'"';
  const simplify=v=>String(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const terms=new Map();
  function matched(i,words){
    if(!terms.has(i)){
      const t=DATA[i];
      terms.set(i,simplify([t.a,t.t,t.al].join(' ')));
    }
    return words.every(w=>terms.get(i).includes(w));
  }
  // The search is independent of the current six. Clearing it takes the listener
  // back to the same filters, page and expanded state, even after a round trip.
  let shown=[];
  el.innerHTML='<header><h3>Where to start</h3><span>'+plural(all.length,'matched track')+'</span>'+
    (all.length>1?'<label class="pw-find"><input type="search" autocomplete="off" aria-label="Find a song in this playlist" placeholder="Find an artist, track or album here" value="'+E(st.query||'')+'"></label>':'')+
    '</header><div class="pw-body"></div>';
  const body=el.querySelector('.pw-body'),field=el.querySelector('.pw-find input');
  if(field)field.oninput=()=>{st.query=field.value;st.searchPage=0;render();};
  const button=(id,label,attrs='')=>'<button type="button" class="rf-btn" data-pw="'+id+'" '+attrs+'>'+label+'</button>';
  function render(focus){
    const words=simplify(st.query||'').split(' ').filter(Boolean);
    const searching=!!words.length;
    const active=searching?{items:all.filter(i=>matched(i,words)),key:'search',hint:'Across the whole playlist'}:choices.find(o=>o.key===st.key)||choices[0];
    const {items,key,hint}=active;
    if(!searching)st.key=key;
    const cursor=searching?'searchPage':'page';
    if(!st[cursor]||st[cursor]>=items.length)st[cursor]=0;
    const page=st[cursor];
    shown=items.slice(page,page+size);
    const queue=[...new Set(shown.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid))];
    const tabs=choices.filter(o=>!o.groups&&!['lost','fresh','rest'].includes(o.key)).map(o=>button(o.key,o.label+' <b>'+fmt(o.items.length)+'</b>','aria-pressed="'+(key===o.key)+'"')).join('');
    const past=choices.filter(o=>['lost','fresh','rest'].includes(o.key));
    const history=past.length?'<select data-pwf="history" aria-label="Listening history" class="pw-history"><option value="" disabled'+
      (!past.includes(active)?' selected':'')+'>Listening history…</option>'+past.map(o=>'<option value="'+o.key+'"'+(key===o.key?' selected':'')+'>'+o.label+' ('+fmt(o.items.length)+')</option>').join('')+'</select>':'';
    const filters=choices.filter(o=>o.groups).map(o=>'<select data-pwf="'+o.key+'" aria-label="'+o.label+'" class="'+(key===o.key?'pw-on':'')+'">'+
      '<option value="" disabled'+(o.key!==key?' selected':'')+'>'+o.label+'…</option>'+
      o.groups.map(([k,n],j)=>'<option value="'+j+'"'+(o.key===key&&k===hint?' selected':'')+'>'+E(k)+' ('+fmt(n)+')</option>').join('')+'</select>').join('');
    const mobile='<select data-pwf="menu" aria-label="Choose where to start">'+choices.map(o=>o.groups?
      '<optgroup label="'+o.label+'">'+o.groups.map(([k,n],j)=>'<option value="'+o.key+':'+j+'"'+(o.key===key&&k===hint?' selected':'')+'>'+E(k)+' ('+fmt(n)+')</option>').join('')+'</optgroup>':
      '<option value="'+o.key+'"'+(key===o.key?' selected':'')+'>'+o.label+' ('+fmt(o.items.length)+')</option>').join('')+'</select>';
    const desc=key==='shared'?'Also on '+X.jump('playlist',hint,hint):key==='years'?'Added here in '+E(hint):E(hint);
    const info=items.length?(shown.length===1?String(page+1):page+1+'–'+(page+shown.length))+' of '+fmt(items.length):'No matches';
    const fan=!st.expanded&&key==='all'&&shown.length>1;
    const sleeves=fan?'<div class="pw-six">'+shown.map(i=>
      '<button type="button" data-wk-open="surf"'+provenance+' data-idx="'+i+'" title="'+E(DATA[i].t+' · '+primary(DATA[i]))+'">'+X.cover(i,80)+
      '<span>'+E(DATA[i].t)+'</span><small>'+E(primary(DATA[i]))+'</small></button>').join('')+'</div>':'';
    const rows=(searching||st.expanded?shown:shown.slice(0,1)).map(i=>{
      const t=DATA[i],history=['lost','fresh','rest'].includes(key);
      const facts=[sound(i),yr(t)>1900?yr(t):'',t.tp?bpmTxt(t)+' BPM':'',added.has(i)?'Added '+ymS(added.get(i)):'',
        history&&t.pc?plural(t.pc,'play'):'',history&&t.lp?'Last played '+ym(t.lp):''].filter(Boolean);
      return '<li>'+X.cover(i,52)+'<div class="pw-title"><strong>'+X.track(i)+'</strong> '+X.artist(i)+
        '<small>'+E(facts.join(' · '))+'</small></div><div class="pw-icons">'+X.play(i)+X.pick(i)+'</div>'+
        '<button type="button" class="wk-link pw-follow" data-wk-open="surf"'+provenance+' data-idx="'+i+'">Follow this track →</button></li>';
    }).join('');
    const peek=!searching&&!fan&&!st.expanded&&shown.length>1?'<div class="pw-peek" aria-hidden="true">'+shown.slice(1,5).map(i=>X.cover(i,29)).join('')+'</div>':'';
    body.innerHTML=(searching?button('clear','← Back to my selection'):'<div class="pw-tabs">'+tabs+filters+history+'</div>'+mobile)+
      '<div class="pw-caption" role="status"><span>'+desc+'</span><b>'+info+'</b></div>'+
      (sleeves||(shown.length?'<ul>'+rows+'</ul>':'<p>Try a shorter name, or clear the search to see your selection.</p>'))+'<footer>'+peek+(!searching&&shown.length>1?button('expand',st.expanded?'Show less':fan?'Track details':'Show all '+shown.length,'aria-expanded="'+st.expanded+'"'):'')+
      (queue.length?'<button type="button" class="rf-btn rf-play" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+'</button>':'')+
      (shown.length?button('studio','Take '+shown.length+' to Set studio'):'')+
      (items.length>size?'<div class="pw-pages">'+(page?button('back','← Back'):'')+button('next',page+size>=items.length?'First six':'Next '+Math.min(size,items.length-page-size)+' →')+'</div>':'')+'</footer>';
    if(focus)(el.querySelector('[data-pw="'+focus+'"],[data-pwf="'+focus+'"]')||el.querySelector('[data-pw="next"]'))?.focus({preventScroll:true});
    markPlaying();
  }
  el.onchange=ev=>{
    const control=ev.target.dataset.pwf;
    if(!control)return;
    const [key,n]=['menu','history'].includes(control)?ev.target.value.split(':'):[control,ev.target.value];
    const facet=choices.find(o=>o.key===key);
    if(facet.groups){
      st[key]=facet.groups[+n][0];
      facet.hint=st[key];
      facet.items=facets[key].get(st[key]).slice().sort(key==='years'?recent:byDate);
    }
    st.key=key;st.page=0;render(control);
  };
  el.onclick=ev=>{
    const b=ev.target.closest('[data-pw]');
    if(!b)return;
    const key=b.dataset.pw;
    const cursor=simplify(st.query||'')?'searchPage':'page';
    if(key==='clear'){
      st.query='';field.value='';st.searchPage=0;render();field.focus({preventScroll:true});return;
    }
    if(key==='studio'){X.open('studio',-1,{source:'route',route:shown.map(wikiStudioKey)});return;}
    if(key==='expand')st.expanded=!st.expanded;
    else if(key==='next')st[cursor]+=size;
    else if(key==='back')st[cursor]=Math.max(0,st[cursor]-size);
    else {st.key=key;st.page=0;}
    render(key);
    if(el.getBoundingClientRect().top<0)el.querySelector('.pw-caption').scrollIntoView({block:'start'});
  };
  el.addEventListener('keydown',ev=>{
    if(ev.key===' ')ev.stopPropagation();
    if(ev.target!==field||ev.isComposing)return;
    if(ev.key==='Escape'&&field.value){ev.preventDefault();ev.stopPropagation();field.value='';field.oninput();}
    if(ev.key==='Enter'&&st.query?.trim()&&shown.length){
      ev.preventDefault();ev.stopPropagation();el.querySelector('.pw-follow')?.click();
    }
  });
  function entry(node,key,label){
    const facet=choices.find(c=>c.key===key);
    if(!facet?.groups.some(([n])=>n===label))return;
    node.setAttribute('role','button');node.tabIndex=0;
    const desc='Explore '+label+' · '+plural(facets[key].get(label).length,'matched track');
    node.title=desc;
    node.setAttribute('aria-label',desc);
    node.classList.add('pw-choice');
    node.onclick=()=>{
      if(field)field.value='';st.query='';
      st.key=key;st[key]=label;st.page=0;st.expanded=true;
      facet.hint=label;
      facet.items=facets[key].get(label).slice().sort(key==='years'?recent:byDate);
      render();
      el.scrollIntoView({block:'start'});
      el.querySelector('.pw-title a')?.focus({preventScroll:true});
    };
    node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();node.click();}};
  }
  for(const bar of roomBody.querySelectorAll('.rf-bars .rf-bar')){
    const label=bar.querySelector('span')?.textContent?.slice(-2);
    const year=[...years.keys()].find(y=>y.slice(-2)===label);
    if(year)entry(bar,'years',year);
  }
  for(const chip of roomBody.querySelectorAll('.rf-plmade > span')){
    const label=Array.from(chip.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    if(families.has(label))entry(chip,'families',label);
  }
  render();
}
