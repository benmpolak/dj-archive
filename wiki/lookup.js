// The release lookup is separate from image matching. Enter and scanner
// callbacks only search local data. Requests leave the device on explicit click.
function wikiRecordLookup(host,X,index) {
  const root=document.createElement('section');
  root.className='wlk';
  root.innerHTML=`
    <form class="wlk-form" role="search">
      <input type="search" aria-label="Artist, title, catalogue number or barcode" placeholder="Artist, title, catalogue no. or barcode" maxlength="160" autocomplete="off" autocorrect="off" spellcheck="false">
      <button type="submit" class="wk-button primary">Find here</button>
    </form>
    <div class="wlk-actions" hidden>
      <button type="button" class="wk-button" data-wlk-remote>Search MusicBrainz</button>
      <button type="button" class="wk-button" data-wlk-cancel hidden>Cancel</button>
      <a class="wk-link" target="_blank" rel="noopener noreferrer">Search Discogs ↗</a>
      <small>These searches share only the text above.</small>
    </div>
    <div class="wlk-state" role="status"></div>
    <div class="wlk-local"></div>
    <div class="wlk-remote"></div>`;
  host.appendChild(root);
  const get=sel=>root.querySelector(sel);
  const input=get('input'),local=get('.wlk-local'),remote=get('.wlk-remote'),state=get('.wlk-state');
  const actions=get('.wlk-actions'), mb=get('[data-wlk-remote]'),cancel=get('[data-wlk-cancel]');
  const text=()=>input.value.trim();
  const compact=s=>norm(String(s||'')).replace(/ /g,'');
  const labels=NOTES?.labelOf||{}, tracks=NOTES?.tracksOf||{}, notes=NOTES?.raw?.notes||{};
  let request, pending, catalogue, gone=false;
  const recordKey=i=>index.excluded.has(i)?"track"+i:NOTES?.byTrack?.[i] || (DATA[i].did?'d'+DATA[i].did:
    norm(DATA[i].a)+'|'+norm(DATA[i].al || DATA[i].t));
  function localResults() {
    clearTimeout(pending);
    if(gone) return;
    const q=text(), term=compact(q), rows=new Map();
    if(!q) {local.replaceChildren();return;}
    const add=(i,detail)=>{
      if(!DATA[i]) return;
      const key=recordKey(i);
      if(rows.has(key)||rows.size>=6) return;
      const t=DATA[i];
      const title=t.al||t.t;
      const track=t.t!==title&&norm(t.t).includes(norm(q))?t.t:'';
      rows.set(key,'<button type="button" class="wlk-row" data-wlk-i="'+i+'"><strong>'+E(title)+
        '</strong><small>'+E([String(t.a||'').replace(/;/g,' / '),track,detail].filter(Boolean).join(' · '))+'</small></button>');
    };
    if(term.length>=2) {
      if(!catalogue) catalogue=Object.keys(tracks).map(k=>{
        const raw=String(notes[k]?.l||'');
        const lab=labels[k]||[];
        return {k,raw,phrases:raw.split(' / ').map(compact),
          cats:lab.map(l=>compact(l.cat)).filter(Boolean),names:lab.map(l=>compact(l.name))};
      });
      // A catalogue number can be split across the parser's label and
      // catalogue fields. Keep individual raw label strings as a fallback.
      const matches=[];
      for(const row of catalogue) {
        const rank=row.cats.includes(term)?5:
          /\d/.test(term)&&row.phrases.some(s=>s.endsWith(term))?4:
          row.names.includes(term)?3:
          term.length>=3&&row.cats.some(s=>s.startsWith(term))?2:
          term.length>=4&&row.phrases.some(s=>s.includes(term))?1:0;
        if(rank) matches.push({row,rank});
      }
      matches.sort((a,b)=>b.rank-a.rank);
      matches.filter(x=>x.rank>=4).forEach(({row})=>add(tracks[row.k].find(i=>!index.excluded.has(i)),row.raw));
      X.find(q,48).forEach(i=>add(i,notes[recordKey(i)]?.l));
      matches.forEach(({row})=>add(tracks[row.k].find(i=>!index.excluded.has(i)),row.raw));
    } else X.find(q,20).forEach(i=>add(i,notes[recordKey(i)]?.l));
    local.innerHTML=rows.size?'<h3>In your archive</h3>'+[...rows.values()].join(''):
      '<small>No local match. Try a title, or look up the release above.</small>';
  }
  function stop() {
    if(!request) return;
    const r=request;
    request=null;
    clearTimeout(r.delay);clearTimeout(r.timeout);
    r.controller.abort();
    mb.disabled=false;cancel.hidden=true;
  }
  function changed(immediate=false) {
    stop();clearTimeout(pending);
    state.textContent='';remote.replaceChildren();local.replaceChildren();
    const q=text();
    actions.hidden=!q;
    get('.wlk-actions a').href='https://www.discogs.com/search/?type=release&q='+encodeURIComponent(q);
    if(immediate) localResults();
    else if(q) pending=setTimeout(localResults,140);
  }
  function query(q) {
    // Build literal Lucene terms, never interpret pasted query operators.
    const digits=q.replace(/[\s-]/g,'');
    if(/^(?:\d{8}|\d{12,14})$/.test(digits)) {
      const codes=[digits];
      if(digits.length===12) codes.push('0'+digits);
      if(/^0\d{12}$/.test(digits)) codes.push(digits.slice(1));
      return codes.map(n=>'barcode:"'+n+'"').join(' OR ')+' OR catno:"'+digits+'"';
    }
    const clean=q.replace(/[\u0000-\u001f"\\]/g,' ').trim();
    const words=clean.split(/\s+/).filter(Boolean).slice(0,14);
    const terms=words.map(w=>'(release:"'+w+'" OR artist:"'+w+'" OR label:"'+w+'")');
    return (terms.length?'('+terms.join(' AND ')+') OR ':'')+'catno:"'+clean+'"';
  }
  function paths(artists,imprints,title) {
    const links=new Map(), titleKey=norm(title);
    const albumMatch=i=>titleKey && [norm(DATA[i].al),norm(String(DATA[i].al||'').replace(/\s*[(\[][^)\]]*(?:deluxe|expanded|edition|remaster)[^)\]]*[)\]]$/i,''))].includes(titleKey);
    const exact=i=>titleKey && norm(DATA[i].t)===titleKey;

    for(const name of artists) {
      const key=norm(name);
      if(!key||/^(various( artists)?|unknown( artist)?)$/.test(key)) continue;
      const person=index.people.get(key);
      if(!person?.on?.size) continue;
      const ids=[...person.on.keys()].filter(i=>DATA[i]);
      const own=ids.filter(i=>names(DATA[i].a).some(n=>norm(n)===key));
      const match=own.find(i=>exact(i)&&albumMatch(i))??own.find(i=>albumMatch(i))??own.find(exact);
      if(match!=null) {
        const t=DATA[match], caption=exact(match)?t.t:t.al;
        links.set('track'+match,'<button type="button" class="wk-link" data-wlk-i="'+match+'">'+E(caption)+' · '+E(t.a.replace(/;/g,' / '))+' →</button>');
      }
      const i=own.find(j=>!albumMatch(j)&&!exact(j))??ids.find(j=>!albumMatch(j)&&!exact(j));
      if(i==null) continue;
      links.set('p'+key,'<button type="button" class="wk-link" data-wlk-i="'+i+'" data-wlk-via="'+E(key)+'">'+E(person.name)+' · '+E(DATA[i].al||DATA[i].t)+' →</button>');
    }
    for(const name of imprints) {
      const key=norm(name), entry=NOTES?.labels?.[key];
      if(!entry||!key) continue;
      const release=Object.keys(entry.keys||{}).find(k=>tracks[k]?.some(i=>!index.excluded.has(i) && !albumMatch(i)));
      if(!release) continue;
      const i=tracks[release].find(i=>!index.excluded.has(i) && !albumMatch(i));
      links.set('l'+key,X.jump('label',entry.name,'Label · '+entry.name)+
        '<button type="button" class="wk-link" data-wlk-i="'+i+'">'+E(DATA[i].al||DATA[i].t)+' →</button>');
    }
    return links.size?'<div class="wlk-paths"><small>Explore your archive</small>'+[...links.values()].slice(0,5).join('')+'</div>':'';
  }
  function externalResults(releases) {
    const rows=[];
    for(const r of releases.slice(0,8)) {
      if(!r?.title||!/^([0-9a-f]{8}-)([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(r.id)) continue;
      const credits=r['artist-credit']||[], info=r['label-info']||[];
      const artists=credits.map(c=>c.name||c.artist?.name).filter(Boolean);
      const imprints=info.map(l=>l.label?.name).filter(Boolean);
      const cats=info.map(l=>[l.label?.name,l['catalog-number']].filter(Boolean).join(' ')).filter(Boolean);
      const formats=[...new Set((r.media||[]).map(m=>m.format).filter(Boolean))];
      const md=[r.date,r.country,...formats,...cats,r.barcode].filter(Boolean).join(' · ');
      rows.push('<article class="wlk-row"><strong>'+E([artists.join(' / '),r.title].filter(Boolean).join(' - '))+
        '</strong><small>'+E(md)+'</small><a class="wk-link" href="https://musicbrainz.org/release/'+r.id+
        '" target="_blank" rel="noopener noreferrer">View release ↗</a>'+paths(artists,imprints,r.title)+'</article>');
    }
    state.textContent=rows.length?'Check the edition against the catalogue number on the sleeve.':
      'No matching release on MusicBrainz. Try Discogs or another spelling.';
    remote.innerHTML=rows.length?'<h3>MusicBrainz releases</h3>'+rows.join(''):'';
  }
  async function lookup(r) {
    if(request!==r) return;
    const wait=(wikiRecordLookup.next||0)-Date.now();
    if(wait>0) { r.delay=setTimeout(()=>{r.delay=null;lookup(r);},wait); return; }
    wikiRecordLookup.next=Date.now()+1100;
    r.timeout=setTimeout(()=>r.controller.abort(),10000);
    const params=new URLSearchParams({query:query(r.q),fmt:'json',limit:'8'});
    try {
      const response=await fetch('https://musicbrainz.org/ws/2/release/?'+params,{
        signal:r.controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'
      });
      if(request!==r)return;
      if(response.status===503){
        const after=response.headers.get('Retry-After');
        const delay=after==null?2600:/^\d+$/.test(after)?Number(after)*1000:Date.parse(after)-Date.now();
        if(!r.retried && Number.isFinite(delay) && delay<=5000) {
          clearTimeout(r.timeout);
          r.retried=true;
          state.textContent='MusicBrainz is busy. Trying once more…';
          r.delay=setTimeout(()=>{r.delay=null;lookup(r);},Math.max(2100,delay));
        } else state.textContent='MusicBrainz is busy. Your archive results are still available. Try Discogs or search again later.';
        return;
      }
      if(!response.ok) throw Error('MusicBrainz unavailable');
      const json=await response.json();
      if(request===r) externalResults(json.releases||[]);
    } catch(_) {
      if(request===r) state.textContent='Couldn’t reach MusicBrainz. Try again later or search Discogs.';
    } finally {
      if(request===r && !r.delay) stop();
    }
  }
  mb.onclick=()=>{
    const q=text();
    if(!q||request||gone) return;
    localResults();remote.replaceChildren();
    state.textContent='Searching MusicBrainz…';
    cancel.hidden=false;mb.disabled=true;
    request={controller:new AbortController(),q};
    lookup(request);
  };
  cancel.onclick=()=>{stop();state.textContent='Lookup cancelled.';mb.focus();};
  input.oninput=()=>changed();
  get('form').onsubmit=e=>{e.preventDefault();changed(true);};
  root.addEventListener('click',e=>{
    const hit=e.target.closest('[data-wlk-i]');
    if(hit) {
      const i=Number(hit.dataset.wlkI),via=hit.dataset.wlkVia;
      if(via) X.open('dig',i,{via});
      else X.open('dig',i);
    }
  });
  function cleanup() {gone=true;clearTimeout(pending);stop();root.remove();}
  cleanup.search=q=>{
    if(gone) return;
    input.value=String(q||'').slice(0,160);
    changed(true);
    input.scrollIntoView({block:'nearest'});
  };
  return cleanup;
}
