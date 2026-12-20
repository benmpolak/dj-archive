/* Public dates document listening and filing. Only a saved memory says how
   the record was found. No notes go into the catalogue or page URL. */
labViews.finds = function (host,seed,s,X) {
  const routes=['Record shop','Recommendation','Radio','Dancefloor','Trip','Gig','DJ set','Playlist','Online','Other'];
  const evidence=['All finds','First play','On a playlist','On vinyl','Played years later','My stories'];
  const state=s.finds || (s.finds={type:'',year:'',via:'',place:'',page:0});
  const opts=(xs,blank)=>'<option value="">'+blank+'</option>'+xs.map(x=>'<option value="'+E(x)+'">'+E(x)+'</option>').join('');
  const key=i=>trackKey(DATA[i]);
  const lookup=()=>new Map(X.read('stories').filter(r=>r && typeof r.key==='string').map(r=>[r.key,r]));
  let stories=lookup(),shown=[];
  const stamp=x=>+x>190000 && +x%100>0 && +x%100<13 ? +x : 0;
  const month=x=>Math.floor(x/100)*12+x%100;
  const firstList=t=>plOf(t)[0] || (t.playlists?.length ? [t.playlists[0],''] : []);
  const dated=l=>stamp(String(l[1]||'').replace('-','').slice(0,6));
  const make=(t,i)=>{
    const list=firstList(t),fp=stamp(t.fp),lp=stamp(t.lp),da=stamp(t.da);
    const start=[fp,da,dated(list)].filter(Boolean).sort((a,b)=>a-b)[0]||0;
    return {i,t,list,start,fp,lp,da,again:fp && month(lp)-month(fp)>=36};
  };
  const all=DATA.map(make),main=all[seed];
  const note=row=>stories.get(key(row.i));
  const playDate=d=>X.jump('lyear',Math.floor(d/100),ym(d));
  const actions=i=>'<div class="wf-actions">'+X.play(i)+X.pick(i)+'<button type="button" class="wk-button" data-wf-edit="'+i+'">'+(stories.has(key(i))?'Edit story':'Add story')+'</button></div>';
  const story=row=>{
    const {i,fp,lp,list,t,da,again}=row, n=note(row);
    const facts=[];
    if(fp) facts.push('First Spotify play in '+playDate(fp));
    if(da) facts.push('Archived in '+E(ym(da)));
    if(list[0]) facts.push('On the playlist “'+X.jump('playlist',list[0],list[0])+'”'+(dated(list)?' since '+E(ym(dated(list))):''));
    if(again) facts.push('Played again in '+playDate(lp));
    if(t.vy) facts.push('On vinyl');
    return (n?'<blockquote><small>'+[n.via,n.place].filter(Boolean).map(E).join(' · ')+'</small>'+E(n.words)+'</blockquote>':'')+
      '<p class="wf-facts">'+facts.join('. ')+(facts.length?'.':'')+'</p>';
  };
  const intro=()=>'<header class="wf-head">'+X.cover(seed,210)+'<div><div class="wk-kicker">Finds / How I came across it</div><h1>'+X.track(seed)+'</h1><div class="wf-by">'+X.artist(seed)+' · '+X.record(seed)+'</div>'+
    story(main)+actions(seed)+'</div><aside><h2>Where did you hear it?</h2><p>A friend’s tip, a late show, the B-side you turned over in a shop. Keep the story in your own words, only in this browser.</p>'+X.link('mine',seed,'Trace this track →')+'</aside></header>';
  const card=row=>{
    const {i,t,start}=row;
    return '<article class="wf-card" data-wf-id="'+i+'"><div class="wf-sleeve"><button type="button" data-wk-open="finds" data-idx="'+i+'" aria-label="Feature '+E(t.t)+'">'+X.cover(i,94)+'</button><div><div class="wk-kicker">'+E(start?ym(start):'Undated')+'</div><h3>'+X.track(i)+'</h3>'+X.artist(i)+'</div></div>'+
      story(row)+actions(i)+'<div class="wf-tail">'+X.link('wiki',i,'Related records →')+X.link('mine',i,'My history')+'</div></article>';
  };
  const years=[...new Set(all.filter(row=>row.start).map(row=>Math.floor(row.start/100)))].sort((a,b)=>b-a);
  const val=(k)=>[...new Set([...stories.values()].map(n=>n[k]).filter(x=>typeof x==='string' && x))].sort();
  function render() {
    const selects=[['type','Archive clues',evidence.slice(1),evidence[0]],['year','Earliest archive evidence',years,'Any year'],['via','How I found it',val('via'),'Any route'],['place','Where I found it',val('place'),'Any place']];
    host.innerHTML=intro()+'<section class="wf-file"><h2>Back through the crates</h2><div class="wf-filters">'+
      selects.map(([k,label,xs,blank])=>'<label>'+label+'<select data-wf-filter="'+k+'">'+opts(xs,blank)+'</select></label>').join('')+
      '<button type="button" class="wk-button" data-wf-clear>Reset</button></div><div class="wf-results"></div></section>';
    host.querySelectorAll('[data-wf-filter]').forEach(el=>{
      const k=el.dataset.wfFilter;
      el.value=state[k]; if(!el.value) state[k]='';
      el.onchange=()=>{state[k]=el.value; state.page=0; results();};
    });
    results();
  }
  function results(){
    const pool=all.filter(row=>{
      const n=note(row);
      if(!n && (!row.start || !wikiPanelTrack(row.t))) return false;
      if(state.year && Math.floor(row.start/100)!==+state.year) return false;
      if(state.via && n?.via!==state.via || state.place && n?.place!==state.place) return false;
      return !state.type || [true,row.fp,row.list[0],row.t.vy,row.again,n][evidence.indexOf(state.type)];
    });
    // Take one track per sleeve in the sampler. Keep every personal entry.
    const score=row=>(note(row)?1000000:0)+(row.t.pc||0)*3+Number(!!row.t.vy)+Number(!!row.list[0]);
    pool.sort((a,b)=>score(b)-score(a)||b.start-a.start||a.i-b.i);
    const seen=new Set(),unique=pool.filter(row=>{
      const k=key(row.i),album='album:'+slvKey(row.t);
      if(seen.has(k)||(!note(row)&&seen.has(album)))return false;
      seen.add(k);seen.add(album);return true;
    });
    const n=unique.length;
    state.page=Math.min(state.page,Math.max(0,Math.ceil(n/6)-1));
    const begin=state.page*6;
    shown=unique.slice(begin,begin+6).map(r=>r.i);
    const queue=shown.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid);
    host.querySelector('.wf-results').innerHTML=n?
      '<div class="wf-tools"><span role="status">'+(begin+1)+'–'+(begin+shown.length)+' of '+n.toLocaleString('en-GB')+' finds</span>'+
      (queue.length?'<button type="button" class="wk-button rf-play" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+'</button>':'')+
      '<button type="button" class="wk-button primary" data-wf-collect>Pick '+shown.length+'</button>'+
      (n>6?'<button type="button" class="wk-button" data-wf-page="-1" '+(!begin?'disabled':'')+'>Previous</button><button type="button" class="wk-button" data-wf-page="1" '+(begin+6>=n?'disabled':'')+'>Next</button>':'')+
      '</div><div class="wf-grid">'+unique.slice(begin,begin+6).map(card).join('')+'</div>':
      '<p role="status">No finds here yet. Add a story to a track or reset the filters.</p>';
    markPlaying();
  }
  function edit(i){
    const id=key(i),old=lookup().get(id);
    const modal=X.dialog(old?'Edit story':'How I found it',
      '<form><div class="wk-pair">'+X.cover(i,50)+'<span>'+E(DATA[i].t)+'<small>'+E(primary(DATA[i]))+'</small></span></div>'+
      '<label>How<select name="via">'+opts(routes,'Choose a route')+'</select></label>'+
      '<label>Where<input name="place" maxlength="120" autocomplete="off" placeholder="Town, venue, station or shop"></label>'+
      '<label>In my own words<textarea name="words" rows="5" maxlength="1500" placeholder="What do you remember?"></textarea></label>'+
      '<p role="status">Only saved in this browser.</p><footer>'+(old?'<button type="button" class="wk-button" data-wf-delete>Delete story</button>':'')+
      '<button class="wk-button primary" type="submit">Save story</button></footer></form>');
    modal.classList.add('wk-finds');
    const form=modal.querySelector('form'), f=form.elements,status=form.querySelector('[role=status]');
    for(const k of ['via','place','words'])f[k].value=old?.[k]||'';
    function commit(remove){
      const next={key:id,via:f.via.value,place:f.place.value.trim(),words:f.words.value.trim()};
      if(!remove&&!next.via&&!next.place&&!next.words){status.textContent='Choose a route, a place or a few words.';return;}
      const records=X.read('stories');
      if(JSON.stringify(records.find(n=>n?.key===id))!==JSON.stringify(old)){
        status.textContent='This story changed in another tab. Copy your words before reopening.'; return;
      }
      const updated=records.filter(n=>n?.key!==id);
      if(!remove)updated.push(next);
      X.save('stories',updated);
      if(JSON.stringify(X.read('stories'))!==JSON.stringify(updated)){
        status.textContent='Could not save in this browser. Copy your words before closing.';return;
      }
      stories=lookup(); modal.close(); render();
      (host.querySelector('[data-wf-edit="'+i+'"]')||host.querySelector('[data-wf-clear]')).focus({preventScroll:true});
      toast(remove?'Story deleted':'Story saved in this browser');
    }
    form.onsubmit=e=>{e.preventDefault();commit(false);};
    const del=form.querySelector('[data-wf-delete]');
    if(del)del.onclick=()=>{if(del.dataset.confirm)commit(true);else{del.dataset.confirm='1';del.textContent='Confirm deletion';}};
    f.via.focus();
  }
  host.onclick=e=>{
    const el=e.target.closest('button');if(!el)return;
    if(el.hasAttribute('data-wf-edit'))edit(+el.dataset.wfEdit);
    if(el.hasAttribute('data-wf-collect'))toast(X.collect(shown)+' added to picks');
    if(el.hasAttribute('data-wf-clear')){Object.assign(state,{type:'',year:'',via:'',place:'',page:0});render();host.querySelector('[data-wf-filter]').focus();}
    if(el.hasAttribute('data-wf-page')){
      state.page+=+el.dataset.wfPage;results();
      const next=host.querySelector('[data-wf-page="'+el.dataset.wfPage+'"]:enabled')||host.querySelector('[data-wf-page]:enabled');
      if(next)next.focus({preventScroll:true});
    }
  };
  render();
};
