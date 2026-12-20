// A path belongs to this visit. History remembers the branch, never the
// contents of a private note. The URL always points to the current track.
labViews.surf=function(host,seed,s,X){
  const M=wikiSelector(),R=M.records,idx=wikiDigIndex(),geo=wikiLocationIndex();
  const ok=j=>R[j]?.eligible,ref=j=>trackRef(DATA[j],j);
  const starts=()=>DATA.map((_,i)=>i).filter(j=>ok(j)&&idx.extra.relations.has(j)&&R[j].playlists.length);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const initial=s.v==='all'||!ok(seed)?s.startHere??(s.startHere=pick(starts())??R.findIndex(x=>x.eligible)):seed;
  wikiLast=initial;
  const st=s.surf||(s.surf={ids:[...(s.o?.stops||[]).filter(ok),initial],page:0});
  const ids=st.ids,i=ids[ids.length-1],t=DATA[i],x=R[i],past=new Set(ids.map(j=>R[j].song));
  const leads=new Set(ids.map(j=>R[j].lead)),venues=idx.extra.rooms.get(i)||[];
  const bins=new Map(),q=key=>$(key,host);
  const month=t=>+t.fp>190000&&+t.fp%100>=1&&+t.fp%100<=12?+t.fp:0;
  function add(kind,j,why,note,bonus=0,more=''){
    if(!ok(j)||past.has(R[j].song))return;
    if(!bins.has(kind))bins.set(kind,[]);
    const y=R[j],a=DATA[j];
    const w=bonus+(a.vy?1:0)+M.sound(i,j)*1.7+Math.min(1.5,idx.rows[j].size*.12)-
      (leads.has(y.lead)?6:0);
    bins.get(kind).push({kind,j,why,note,w,more});
  }
  for(const e of X.notes(i))add('Your link',e.to,'You connected these',e.note,10);
  for(const e of idx.extra.relations.get(i)||[]){
    const j=e.i===i?e.j:e.i;
    add('The song',j,e.i===i?e.kind:e.inverse||e.kind,e.detail||e.caption||'Follow the recording back to its source.',5,
      X.jump('links',ref(i)+'~'+ref(j),'See the link'));
  }
  for(const e of M.links(i).values()){
    if(e.kind==='person')add('On both records',e.j,e.label,e.note,e.weight,
      X.jump('dig',ref(i)+'~'+e.key,'Read the credits'));
    if(e.kind==='ear')add('By ear',e.j,'Listen for this',e.note,4);
    if(e.kind==='group')add('The artists',e.j,e.label,e.note,3,X.jump('links',ref(i)+'~'+ref(e.j),'See the link'));
  }
  for(const v of venues)for(const [j,on] of v.on){
    const exact=v.on.get(i)?.track&&on.track;
    add('The studio',j,v.name,exact?'Both recordings name this studio.':'Both have links to this studio. Check the session notes.',exact?4:0,
      X.jump('web','rooms/'+v.key,'Inside the studio'));
  }
  for(const {p,group} of geo.get(i)||[]){
    if(group.broad)continue;
    for(const g of p.groups){
      if(g.broad||g.kind!==group.kind)continue;
      for(const j of g.ids)if(x.lead!==R[j]?.lead)add('Same place',j,p.name,
        g.kind==='session'?'Both have recording links here.':'Both have artist links here.',0,X.jump('globe','city/'+p.key,'Explore the place'));
    }
  }
  const tempo=j=>R[j].tempo>0?bpmTxt(DATA[j]):'';
  for(let j=0;j<DATA.length;j++){
    if(!ok(j)||past.has(R[j].song)||x.lead===R[j].lead)continue;
    const y=R[j],a=DATA[j],list=M.shared(i,j);
    if(list)add('Your playlists',j,list.note,'You put both tracks here.',list.weight,X.jump('playlist',list.note,'Explore this list'));
    if(month(t)&&month(t)===month(a))add('Your history',j,ym(t.fp),'The first logged play of both tracks falls in this month.',0,X.link('mine',j,'Go back in time'));
    if(x.tempo&&y.tempo&&Math.abs(x.tempo-y.tempo)<=3&&M.sound(i,j)>.58&&x.energy&&y.energy)
      add('Try the mix',j,tempo(i)+' → '+tempo(j)+' BPM','Similar energy. Try them back to back.',M.sound(i,j)*3);
  }
  for(const l of idx.extra.imprints.get(i)||[])for(const j of idx.extra.labels.get(l.k).on.keys())
    if(x.lead!==R[j]?.lead)add('Same label',j,l.name,'Both releases are on this label.',1);
  for(const v of bins.values())v.sort((a,b)=>b.w-a.w||a.j-b.j);
  const groups=[...bins.keys()];
  const lanes=[['Your link','The song','On both records','The artists','By ear'],['Your playlists','Your history'],['Same place','The studio','Same label'],['Try the mix','By ear']];
  const badge=key=>['Your link','Your playlists','Your history'].includes(key)?'#dca3ba':key==='Try the mix'||key==='By ear'?'#8ed5b5':lanes[2].includes(key)?'#9ac8ef':'#f1c17c';
  const pair=(a,b)=>isSp(DATA[a])&&isSp(DATA[b])&&DATA[a].sid!==DATA[b].sid?
    '<button class="wk-button" type="button" data-q="'+E(JSON.stringify([DATA[a].sid,DATA[b].sid]))+'">Play pair</button>':'';
  const nav=(act,title)=>'<button type="button" class="wk-button" data-sf="'+act+'">'+E(title)+'</button>';
  const join=(j,crumb)=>'<button type="button" data-sf-'+(crumb?'back':'next')+'="'+j+'">';
  const queue=ids.filter(j=>isSp(DATA[j])).map(j=>DATA[j].sid);
  const route=ids.length>1?'<div class="sf-route"><div class="sf-line"><h3>Your route</h3>'+
    (queue.length>1?'<button class="wk-button" type="button" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+' in order</button>':'')+
    nav('set','Take '+ids.length+' into Set studio')+'</div><div class="sf-path">'+ids.map((j,n)=>
    join(n,true)+X.cover(j,34)+'<span>'+E(DATA[j].t)+'</span></button>').join('<i aria-hidden="true">→</i>')+'</div></div>':'';
  host.innerHTML='<div class="sf-head"><div class="sf-now">'+X.cover(i,98)+'<div><div class="wk-kicker">Follow the music</div><h1>'+X.track(i)+'</h1>'+
    '<p>'+X.artist(i)+(t.al&&t.al!==t.t?' · '+X.record(i):'')+'</p><div class="sf-small">'+X.link('dig',i,'Credits')+X.link('wiki',i,'Track ideas')+
    X.link('mine',i,'My history')+'</div></div></div><div class="sf-line">'+X.play(i)+X.pick(i)+nav('random','New starting point ↗')+'</div></div>'+
    route+'<div class="sf-line sf-choose"><h2>Where next?</h2><div class="sf-options"></div></div><div class="sf-grid" aria-live="polite"></div>';
  const path=q('.sf-path');
  if(path)path.scrollLeft=path.scrollWidth;
  function paint(){
    const shown=[],used=new Set(),seen=new Set();
    function give(k){
      if(used.has(k)||shown.length>=4)return;
      const pool=bins.get(k);if(!pool)return;
      const base=st.page%pool.length;
      for(let n=0;n<pool.length;n++){
        const e=pool[(base+n)%pool.length];
        if(!seen.has(R[e.j].song)){
          seen.add(R[e.j].song);used.add(k);shown.push(e);break;
        }
      }
    }
    for(const lane of lanes){
      const l=lane.filter(k=>bins.has(k)),size=shown.length;
      for(let n=0;n<l.length&&size===shown.length;n++)give(l[(st.page+n)%l.length]);
    }
    for(const k of groups)give(k);
    for(const pool of bins.values())for(const e of pool){
      if(shown.length>=4)break;
      if(!seen.has(R[e.j].song)){shown.push(e);seen.add(R[e.j].song);}
    }
    q('.sf-options').innerHTML=groups.length>shown.length||[...bins.values()].some(v=>v.length>4)?nav('more','Other routes ↻'):'';
    q('.sf-grid').innerHTML=shown.map(({kind,j,why,note,more})=>
      '<article style="--sf-colour:'+badge(kind)+'">'+join(j,false)+'<span class="sf-side">'+X.cover(j,72)+'</span><span class="sf-copy">'+
      '<small>'+E(kind)+'</small><strong>'+E(why)+'</strong><span>'+E(note)+'</span><span class="sf-title">'+E(DATA[j].t)+' →</span>'+
      '<span>'+E(primary(DATA[j]))+'</span></span></button><div class="sf-bottom">'+(more||'')+pair(i,j)+X.pick(j)+'</div></article>'
    ).join('')||'<p>Try another starting point, or '+X.jump('browse','wiki','browse all tracks')+'.</p>';
    markPlaying();
  }
  host.onclick=ev=>{
    const b=ev.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.sf==='more'){st.page++;paint();q('[data-sf=more]')?.focus({preventScroll:true});}
    if(d.sf==='set')X.open('studio',-1,{source:'route',route:ids.map(wikiStudioKey)});
    if(d.sf==='random'){
      const j=pick(starts().filter(j=>!past.has(R[j].song)))??R.findIndex((r,j)=>ok(j)&&j!==i);
      if(j>=0)go('surf',ref(j),{});
    }
    if(d.sfNext!=null&&ok(+d.sfNext)){
      if(ids.length>=32)toast('Your route holds the latest 32 tracks. Back brings the previous route back.');
      go('surf',ref(+d.sfNext),{stops:ids.slice(-31)});
    }
    if(d.sfBack!=null&&+d.sfBack<ids.length-1)go('surf',ref(ids[+d.sfBack]),{stops:ids.slice(0,+d.sfBack)});
  };
  paint();
};
