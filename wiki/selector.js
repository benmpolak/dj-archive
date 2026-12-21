function wikiMusicKey(s){
  return norm(s)||String(s||'').normalize('NFKC').trim().toLowerCase();
}
/* The old saved key is a playback ID. If an import reuses it on a
   different cut, carry that edition explicitly into Set studio. */
var wikiEditionKeys;
function wikiStudioKey(i){
  if(!wikiEditionKeys){
    const ids=new Set();
    wikiEditionKeys=DATA.map(t=>{
      const key=trackKey(t);
      if(!ids.has(key)){ids.add(key);return key;}
      return 'edition:'+JSON.stringify([t.sid,t.a,t.t,t.al,String(t.did||''),!!t.vy]);
    });
  }
  return wikiEditionKeys[i];
}

/* All selection happens in this browser. A record can be a musical relation
   without being a plausible transition. Keep the two judgements separate. */
function wikiSelector(){
  const index=wikiDigIndex();
  if(index.selector&&index.selector.ledger===LEDGER)return index.selector;
  const {rows,people,extra}=index;
  const lists=new Map(),counts=new Map();
  const track=e=>e.parts.find(p=>/track/i.test(p.scope));
  const front=e=>e.parts.find(p=>p.scope==='Artist');
  const clean=a=>[...new Set(a.map(x=>String(x).trim()).filter(x=>x&&!/^uncategori[sz]ed$|^unknown$/i.test(x)))];
  const field=(name,items)=>clean(items).map(s=>name+'|'+s.toLowerCase());
  const present=n=>n>0&&n<=1?n:null;
  const records=DATA.map((t,i)=>{
    const lead=wikiMusicKey(primary(t));
    const features=[...field('genre',String(t.g||'').split(',')),...field('tag',t.tags||[]),
      ...field('crate',t.c||[]),...field('mood',[t.vb||''])];
    for(const key of features)counts.set(key,(counts.get(key)||0)+1);
    const playlists=clean(plOf(t).map(([name])=>name));
    for(const name of playlists){
      if(!lists.has(name))lists.set(name,[]);
      lists.get(name).push(i);
    }
    const song=lead+'|'+wikiMusicKey(t.t.replace(/\s*(?:\(|\[| - )(?:(?:\d{4} )?remaster(?:ed)?(?: \d{4})?|radio edit|album version|original mix|explicit)\s*[\])]?\s*$/i,''));
    return {lead,features,playlists,song,eligible:!!(lead&&t.t&&wikiPanelTrack(t)),
      tempo:+t.tp>0?+t.tp:0,energy:present(t.e),dance:present(t.d),valence:present(t.v)};
  });
  function sound(a,b){
    const x=records[a],y=records[b];
    if(!x||!y)return 0;
    let total=0,n=0;
    for(const key of ['energy','dance','valence']){
      if(x[key]==null||y[key]==null)continue;
      const weight=key==='valence'?.5:1;
      total+=weight*(1-Math.min(2,Math.abs(x[key]-y[key])*4));n+=weight;
    }
    return n?total/n:0;
  }
  function roles(e){
    const p=track(e)||front(e);
    return p.roles[0].replace(/^Written[- ]By$/i,'Writer').replace(/^Composed By$/i,'Composer').replace(/^Arranged By$/i,'Arranger');
  }
  const cache=new Map();
  function links(i){
    if(cache.has(i))return cache.get(i);
    const result=new Map(), x=records[i];
    if(!x)return result;
    function put(j,kind,label,note,weight,key=''){
      if(!records[j]?.eligible || records[j].song===x.song)return;
      const item=result.get(j);
      if(!item||item.weight<weight)result.set(j,{i,j,kind,label,note,weight,key});
    }
    for(const a of rows[i].values()){
      if(!track(a)&&!front(a))continue;
      const person=people.get(a.key);
      for(const b of person.on.values()){
        if(!(track(a)&&track(b)||track(a)&&front(b)||front(a)&&track(b)))continue;
        if(x.lead===records[b.i].lead)continue;
        const l=roles(a),r=roles(b);
        const technical=/master|mix(?:ed|ing)|engineer|recorded by|assist/i.test(l+' '+r);
        const weight=(technical?2:6.2)*Math.max(.45,1-Math.log2(person.on.size)/20);
        put(b.i,'person',person.name,l===r?l+' on both':l+' → '+r,weight,a.key);
      }
    }
    for(const e of extra.relations.get(i)||[]){
      const from=e.i===i;
      put(from?e.j:e.i,'song',from?e.kind:e.inverse||e.kind,e.caption||e.detail||DATA[i].t,4.4);
    }
    for(const e of extra.acts.get(i)||[]){
      const from=e.l.includes(i);
      for(const j of from?e.r:e.l)put(j,'group',from?e.kind:e.inverse,(from?e.a:e.b)+' → '+(from?e.b:e.a),3.3);
    }
    for(const e of wikiApi.ear(i))put(e.to,'ear','By ear',e.note,8);
    for(const e of wikiApi.notes(i))put(e.to,'mine','Your connection',e.note,11);
    if(cache.size>80)cache.delete(cache.keys().next().value);
    cache.set(i,result);
    return result;
  }
  function shared(a,b,omit){
    const x=records[a],y=records[b];
    if(!x||!y)return null;
    let best='';
    for(const l of x.playlists){
      if(l===omit||!y.playlists.includes(l))continue;
      if(!best||lists.get(l).length<lists.get(best).length)best=l;
    }
    return best?{label:'Filed together',note:best,weight:Math.max(.4,4.3-Math.log2(lists.get(best).length)*.42)}:null;
  }
  function playlist(name,ids){
    const anchors=[],sids=new Set(),songs=new Set(),leads=new Set();
    for(const i of ids){
      const x=records[i];
      if(!x||sids.has(DATA[i].sid))continue;
      sids.add(DATA[i].sid);songs.add(x.song);leads.add(x.lead);
      if(x.eligible)anchors.push(i);
    }
    if(!anchors.length)return [];
    const months=new Map(),years=new Map(),eras=new Map();
    const tally=(map,k)=>{if(k)map.set(k,1+(map.get(k)||0));};
    const profile=new Map(),touch=new Map(),related=new Map(),buckets=new Map();
    const ignore=wikiMusicKey(name.replace(/&/g,'')),n=anchors.length;
    for(const i of anchors){
      const x=records[i],t=DATA[i];
      tally(months,t.fp);tally(years,Math.floor(+t.fp/100));tally(eras,t.era);
      for(const k of x.features)if(!k.startsWith('tag|')||wikiMusicKey(k.slice(4).replace(/&/g,''))!==ignore)profile.set(k,(profile.get(k)||0)+1);
      for(const l of x.playlists)if(l!==name)related.set(l,(related.get(l)||0)+1);
      for(const [j,e] of links(i)){
        if(!touch.has(j))touch.set(j,{best:e,hits:0});
        const v=touch.get(j);v.hits++;
        if(e.weight>v.best.weight)v.best=e;
      }
      if(x.tempo){
        const k=Math.round(x.tempo/5);
        buckets.set(k,(buckets.get(k)||0)+1);
      }
    }
    // A small crate with several of these records tells us more than a
    // catch-all playlist. Shrink one-off overlaps and ignore the target.
    const affinities=new Map(), albums=new Map(), visits=new Map(), peers=new Map();
    const monthOf=m=>m?Math.floor(m/100)*12+m%100:0;
    for(const j of anchors){
      const y=records[j],u=DATA[j];
      if(u.al)albums.set(y.lead+'|'+u.al,j);
      if(u.fp)tally(visits,monthOf(u.fp));
      for(const l of y.playlists)if(l!==name){
        if(!peers.has(l))peers.set(l,[]);
        peers.get(l).push(j);
      }
    }
    for(const [l,h] of related){
      const total=lists.get(l).length, background=total/records.length;
      const lift=(h+2*background)/(n+2)/background;
      affinities.set(l,Math.max(0,Math.log2(lift))*Math.sqrt(h/Math.max(n,total))*h/(h+2));
    }
    const calendar=/^(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}$/i.test(name);
    const weight={tag:4.2,genre:4,crate:2,mood:1.7};
    const values=new Map();
    for(const [k,hits] of profile){
      const freq=counts.get(k)/records.length,ratio=hits/n;
      const lift=(hits+2*freq)/(n+2)/freq;
      values.set(k,weight[k.split('|')[0]]*Math.sqrt(ratio)*Math.max(.15,Math.min(2.6,Math.log2(lift+1)-.65)));
    }
    const monthPeak=Math.max(1,...months.values()),yearPeak=Math.max(1,...years.values());
    const dated=calendar&&monthPeak>=Math.max(3,n*.12);
    const peak=Math.max(1,...buckets.values());
    const palette=anchors.length<=48?anchors:Array.from({length:48},(_,j)=>anchors[Math.floor(j*n/48)]);
    const out=[];
    for(let i=0;i<records.length;i++){
      const t=DATA[i],x=records[i];
      if(!isSp(t)||!x.eligible||sids.has(t.sid)||songs.has(x.song))continue;
      const ranks=x.features.filter(k=>values.has(k)).sort((a,b)=>values.get(b)-values.get(a));
      const touchpoint=touch.get(i),cue=touchpoint?.best;
      let other='',history=0,overlap=0,breadth=0;
      for(const l of x.playlists){
        if(l===name)continue;
        breadth++;
        if(!related.has(l))continue;
        overlap+=affinities.get(l);
        const count=related.get(l),size=lists.get(l).length;
        const value=9*count/Math.sqrt(n*(size+2));
        if(value>history){history=value;other=l;}
      }
      if(!ranks.length&&!cue&&!other&&!leads.has(x.lead))continue;
      const featureScore=ranks.slice(0,4).reduce((a,k,j)=>a+values.get(k)*(j?.65:1),0);
      const bin=Math.round(x.tempo/5);
      const tempo=x.tempo?Math.max(buckets.get(bin)||0,(buckets.get(bin-1)||0)*.6,(buckets.get(bin+1)||0)*.6)/peak:0;
      const similarity=palette.reduce((v,j)=>v+sound(i,j),0)/palette.length;
      const backing=cue?cue.weight*.78+Math.min(2.5,Math.log2(touchpoint.hits)):0;
      const same=leads.has(x.lead);
      const fit=featureScore+Math.min(history*1.7,5.5)+tempo*2.6+similarity*2.5;
      // Allow a hand-picked connection to venture further. A sole technical
      // credit or a shared birthplace never suffices for a suggestion.
      if(fit<1.35&&cue?.kind!=='mine'&&cue?.kind!=='ear')continue;
      const reason=ranks.slice(0,2).map(k=>k.split('|')[1]).join(' · ');
      // A month in the playlist title isn't evidence of a listen. Use the
      // distribution of logged first plays for the *other* tracks instead.
      const hits=months.get(t.fp)||0, yearly=years.get(Math.floor(+t.fp/100))||0;
      const sameEra=eras.get(t.era)||0;
      const chronology=(monthPeak>=Math.max(3,n*.12)?8*hits/monthPeak:0)+
        (yearPeak>=Math.max(4,n*.35)?3*yearly/yearPeak:0)+
        (sameEra>=Math.max(3,n*.3)?1.8*sameEra/n:0);
      const when=monthOf(t.fp), adjacent=when?((visits.get(when-1)||0)+(visits.get(when+1)||0))/monthPeak:0;
      const first=hits/monthPeak, album=t.al?albums.get(x.lead+'|'+t.al):null;
      const period=(chronology>=3||hits>=2&&first>=.6)&&t.fp?'First played '+ym(t.fp):'';
      const breadthPenalty=Math.log2(1+breadth);
      // Calendar lists care most about when these records came into play.
      // On other lists use the company they keep and a capped listening
      // signal. Repeated filing alone should not make a record universal.
      const personal=dated?chronology*1.1-3*breadthPenalty-featureScore*.42-history:
        Math.min(3,Math.log2(1+(t.pc||0))*.6)+(album!=null?2.6:0)-Math.min(4,breadthPenalty*1.55)+
        Math.min(3,overlap)*2.6+(n>=8?2.6*first+2.5*adjacent:0);
      const score=personal+fit+Math.min(history,3)+chronology+backing*(cue?.kind==='mine'||cue?.kind==='ear'?.75:.16)+(same?2.5:0);
      out.push({i,same,cue,album,peers:peers.get(other),score,fit,backing,history,chronology,period,reason,other,song:x.song,lead:x.lead});
    }
    return out.sort((a,b)=>b.score-a.score||a.i-b.i);
  }
  // A temporary listening direction. It never changes the ledger or the
  // stored graph, and the original playlist still sets the shortlist.
  function towards(from,e,omit){
    const x=records[from],y=records[e.i],cue=links(from).get(e.i),list=shared(from,e.i,omit);
    const gap=x.tempo&&y.tempo?Math.abs(x.tempo-y.tempo):null;
    let affinity=0;
    for(const k of x.features){
      if(!y.features.includes(k)||k.startsWith('tag|')&&wikiMusicKey(k.slice(4))===wikiMusicKey(omit))continue;
      affinity+=Math.min(2,Math.log2(records.length/counts.get(k))*.48);
    }
    const pull=Math.min(5,affinity)+(list?.weight||0)*1.6+(cue?.weight||0)*1.25+
      sound(from,e.i)*3+(gap==null?0:Math.max(-2,3-gap*.4));
    return {...e,cue:cue||e.cue,focus:cue||list,score:e.score+pull};
  }
  const model=index.selector={ledger:LEDGER,records,links,shared,sound,playlist,towards};
  index.selectorOff?.();
  index.selectorOff=wikiApi.onLinks(()=>cache.clear());
  return model;
}

function wikiPlaylistDoor(name,ids){
  if(!ids.length)return '';
  return '<div class="ab-return">'+wikiApi.jump('browse','mine','All playlists & listening history')+
    (name===soundChilled?wikiApi.jump('browse','sounds~yacht','Explore Yacht Rock →'):wikiApi.jump('browse','sounds~p-'+name,'Journey through this playlist →'))+'</div><section class="wp-shelf" data-wp-name="'+E(name)+'"><button type="button" data-wp="open" class="rf-btn">Find more for this playlist →</button> <button type="button" class="rf-btn" data-wp="from">Use this playlist in Set studio</button></section>';
}
function wikiPlaylistMount(s){
  const box=$('.wp-shelf',roomBody);
  if(!box)return;
  const name=box.dataset.wpName;
  const st=s.playlistState?.name===name?s.playlistState:(s.playlistState={name,mode:'fit',page:0});
  let entries,shown=[],anchors=[];
  const skipped=st.skipped||(st.skipped=[]);
  const modes={fit:'Closest fit',credits:'Through the credits',fresh:'Different lead artists'};
  const act=(k,text,sel)=>'<button type="button" class="rf-btn" data-wp="'+k+'"'+(sel==null?'':' aria-pressed="'+sel+'"')+'>'+text+'</button>';
  function paint(){
    const X=wikiApi,m=wikiSelector(),focus=st.focus,skip=new Set(skipped);
    let choices=entries.filter(e=>!skip.has(e.song));
    if(focus!=null)choices=choices.filter(e=>e.song!==m.records[focus].song&&DATA[e.i].sid!==DATA[focus].sid)
      .map(e=>m.towards(focus,e,name)).sort((a,b)=>b.score-a.score||a.i-b.i);
    const items=st.mode==='credits'?choices.filter(e=>e.cue&&['person','group','song'].includes(e.cue.kind))
      .sort((a,b)=>b.score+b.cue.weight*2-a.score-a.cue.weight*2):st.mode==='fresh'?choices.filter(e=>!e.same):choices;
    const used=new Set(),songs=new Set(),sids=new Set(),unique=[];
    for(const e of items){
      if(used.has(e.lead)||songs.has(e.song)||sids.has(DATA[e.i].sid))continue;
      sids.add(DATA[e.i].sid);
      unique.push(e);used.add(e.lead);songs.add(e.song);
    }
    if(st.page>=unique.length)st.page=0;
    shown=unique.slice(st.page,st.page+6);
    const controls=Object.entries(modes).map(([k,m])=>act(k,m,st.mode===k)).join('');
    const label=i=>E(primary(DATA[i])+' - '+DATA[i].t);
    const options=anchors.map(i=>'<option value="'+i+'"'+(i===focus?' selected':'')+'>'+label(i)+'</option>').join('');
    box.innerHTML='<div class="wp-top"><h3>Try these next</h3>'+controls+act('from','Use original in Set studio')+'</div>'+
      '<p>From your archive, outside this playlist. Your original stays as it is.</p>'+
      '<div class="wp-aim"><label>Lean towards <select data-wp-aim><option value="">Whole playlist</option>'+
      (focus!=null&&!anchors.includes(focus)?'<option selected value="'+focus+'">'+label(focus)+'</option>':'')+options+'</select></label>'+
      (focus!=null?act('reset','Whole playlist'):'')+(skipped.length?act('undo','Undo skip'):'')+'</div>'+
      '<div class="wp-grid">'+(shown.map(({i,cue,reason,other,period,album,peers,focus:direct})=>{
        const a=DATA[i], anchor=cue?.i;
        const match=focus??anchor??album??peers?.reduce((j,k)=>m.sound(i,k)>m.sound(i,j)?k:j);
        const pair=match!=null&&isSp(DATA[match])?'<button class="rf-btn" type="button" data-q="'+E(JSON.stringify([DATA[match].sid,a.sid]))+'">Play pair</button>':'';
        const context=match==null?'':X.link('dig',match,DATA[match].t);
        const clue=direct?.label==='Filed together'?'Together on '+E(direct.note):
          focus!=null&&m.records[focus].tempo&&m.records[i].tempo?bpmTxt(DATA[focus])+' → '+bpmTxt(a)+' BPM':
          focus!=null?'Your choice':album!=null?'Same release':other?'Together on '+E(other):'';
        const link=cue?X.link('dig',anchor,DATA[anchor].t)+' → '+(cue.key?wikiToWeb(i,cue.key,cue.label):E(cue.label))+' · '+E(cue.note):'';
        const via=cue?.kind==='mine'?'Your connection':cue?[cue.label,cue.note].filter(Boolean).join(' · '):reason;
        return '<article data-wp-track="'+i+'" data-route-kind="Playlist suggestion" data-route-why="'+E(via||'Suggested for this playlist')+'"'+
          (match!=null?' data-route-from="'+match+'" data-route-to="'+i+'"':'')+'>'+X.cover(i,56)+'<div><h4>'+X.track(i)+'</h4>'+X.artist(i)+
          '<small>'+E([reason,period,a.tp?bpmTxt(a)+' BPM':'',match==null&&other?'Also on '+other:''].filter(Boolean).join(' · '))+'</small>'+
          '</div><div class="wp-actions">'+X.play(i)+X.pick(i)+'</div>'+
          (link?'<div class="wp-proof">'+link+'</div>':'')+
          (context&&match!==anchor?'<div class="wp-with">'+context+' · '+clue+'</div>':'')+
          '<footer>'+pair+act('closer','More like this')+act('skip','Skip')+X.link('surf',i,'Follow this track →')+'</footer></article>';
      }).join('')||'<p>No matches on this setting. Try Closest fit.</p>')+'</div>'+
      '<div class="wp-top">'+(shown.length?'<button type="button" class="rf-btn rf-play" data-q="'+E(JSON.stringify(shown.map(v=>DATA[v.i].sid)))+'">Play suggestions</button>'+
      act('studio','Try suggestions in Set studio')+act('picks','Keep in picks'):'')+
      (unique.length>6?act('more',st.page+6>=unique.length?'First six':'More suggestions →'):'')+'</div><small role="status"></small>';
    markPlaying();
  }
  async function start(){
    box.setAttribute('aria-busy','true');
    const open=$('[data-wp=open]',box);
    open.textContent='Checking your records…';open.disabled=true;
    await loadWikiExtra();
    if(!box.isConnected)return;
    const si=sidIndex(), ids=Object.keys(LEDGER.byName[name]).map(k=>si[k]).filter(Number.isInteger);
    const m=wikiSelector();
    anchors=ids.filter(i=>m.records[i].eligible).sort((a,b)=>primary(DATA[a]).localeCompare(primary(DATA[b])));
    entries=m.playlist(name,ids);
    st.open=true;box.removeAttribute('aria-busy');paint();
  }
  box.onchange=ev=>{
    if(!ev.target.matches('[data-wp-aim]'))return;
    st.focus=ev.target.value===''?null:Number(ev.target.value);
    st.page=0;paint();
    box.querySelector('[data-wp-aim]')?.focus({preventScroll:true});
  };
  box.onclick=ev=>{
    const b=ev.target.closest('[data-wp]');
    if(!b)return;
    const k=b.dataset.wp;
    if(k==='from'){wikiApi.open('studio',-1,{source:'playlist',playlist:name});return;}
    if(k==='open'){start();return;}
    if(k==='studio'){wikiApi.open('studio',-1,{source:'route',route:shown.map(e=>wikiStudioKey(e.i))});return;}
    if(k==='picks'){
      const n=wikiApi.collect(shown.map(e=>e.i));
      $('[role=status]',box).textContent=n?plural(n,'track')+' added to picks.':'Already in picks.';return;
    }
    if(k==='closer'||k==='skip'){
      const i=Number(b.closest('[data-wp-track]').dataset.wpTrack);
      if(k==='skip')skipped.push(wikiSelector().records[i].song);
      else {st.focus=i;st.page=0;}
    }
    else if(k==='reset'){st.focus=null;st.page=0;}
    else if(k==='undo')skipped.pop();
    else if(k==='more')st.page+=6;
    else{st.mode=k;st.page=0;}
    paint();
    if(k==='closer'){
      box.querySelector('[data-wp-aim]')?.focus({preventScroll:true});
      box.scrollIntoView({block:'start'});
    }else if(k==='skip'){
      box.querySelector('[data-wp=undo]')?.focus({preventScroll:true});
    }else box.querySelector('[data-wp][aria-pressed=true]')?.focus({preventScroll:true});
  };
  const list=Object.keys(LEDGER.byName[name]).map(k=>sidIndex()[k]).filter(Number.isInteger);
  wikiPlaylistWays(box,s,name,list,wikiApi);
  wikiCoach(s,box.previousElementSibling?.classList.contains('pw-ways')?box.previousElementSibling:box);
  if(st.open||s.o?.lesson)start();
}

/* Keep the older mix buttons synchronous once ready. Build all indices outside
   withPool, which temporarily limits the table's map method to filtered rows. */
(function(){
  let currentMix,preparing,version=0;
  const prepare=()=>{
    if(!preparing)preparing=Promise.all([loadNotes(),loadLedger(),loadWikiExtra()]).then(()=>{
      const model=wikiSelector(),lookup=new WeakMap();
      DATA.forEach((t,i)=>lookup.set(t,i));
      currentMix={model,lookup};
    }).catch(()=>{preparing=null;});
    return preparing;
  };
  window.archiveMixAffinity=function(seed){
    if(!currentMix){
      prepare();
      return null;
    }
    const {model,lookup}=currentMix;
    const i=lookup.get(seed);
    if(i==null)return null;
    const relations=model.links(i), base=model.records[i];
    return t=>{
      const j=lookup.get(t);
      if(j==null)return 0;
      const next=model.records[j];
      if(!next.eligible||base.song===next.song||seed.sid&&seed.sid===t.sid)return -Infinity;
      const gap=base.tempo&&next.tempo?Math.abs(base.tempo-next.tempo):null;
      const cue=relations.get(j);
      const weight=Math.min(6,(cue?.weight||0)*.72+(model.shared(i,j)?.weight||0));
      return weight*(gap==null?.4:gap<=5?1:gap<=10?.55:.15)+model.sound(i,j)-Math.min(3,(gap||0)*.18);
    };
  };
  const transitions=window._renderTransitions;
  let lastRequest=0;
  if(typeof transitions==='function')window._renderTransitions=function(){
    const request=++lastRequest;
    if(currentMix||!djSet.length)return transitions.apply(this,arguments);
    const end=djSet[djSet.length-1];
    Promise.race([prepare(),new Promise(resolve=>setTimeout(resolve,2400))]).then(()=>{
      if(request===lastRequest&&djSet.length&&djSet[djSet.length-1]===end)transitions.call(this);
    });
  };
  for(const key of ['buildSetFrom','instantMix','extendSetlist']){
    const action=window[key];
    if(typeof action!=='function')continue;
    window[key]=function(...args){
      const token=++version;
      if(currentMix)return action.apply(this,args);
      const draft=djSet, before=draft.slice();
      // A slow or unavailable catalogue should never block an offline mix.
      return Promise.race([prepare(),new Promise(resolve=>setTimeout(resolve,2400))]).then(()=>{
        if(token===version&&djSet===draft&&before.length===draft.length&&before.every((t,j)=>draft[j]===t))
          return action.apply(this,args);
      });
    };
  }
})();
