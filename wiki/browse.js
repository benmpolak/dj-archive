/* The same list controls lead into different tools. Keep the selection
   in the room history so returning restores the list the user left. */
const wikiLists={
  wiki:['Track ideas','Tracks','Recent plays','Vinyl','My picks'],
  mine:['My history','Playlists','Eras','Trips','Listening years'],
  web:['Network','People','Record trails','Studios','Bands & aliases','Labels'],
  links:['Connections','Shared credits','Samples & versions','My links'],
  ear:['By ear','Pairs','Favourites'],
  finds:['Finds','First plays','Played years later','On vinyl','My stories'],
  globe:['Globe','Countries','Cities & places'],
  parallel:['Parallel Universes','Release years','First plays'],
  dig:['Archaeology'],
  studio:['Set studio','Playlists','Openers','Vinyl','My picks']
};
function wikiListPage(s){
  const kind=s.v.split('~')[0];
  return kind!=='dig'&&Object.hasOwn(wikiLists,kind)?kind:'wiki';
}
function wikiListDoor(s,X,i){
  if(s.t==='surf')return '<div class="ab-return">'+X.jump('browse','wiki','← Browse tracks')+X.jump('browse','mine','Explore playlists')+'</div>';
  if(s.t==='guide'||s.t==='browse'||s.t==='dig')return '';
  const labels={wiki:'tracks',mine:'playlists, trips and eras',web:'people, labels and studios',links:'connections',
    ear:'listening pairs',globe:'countries and cities',parallel:'years',finds:'finds',studio:'playlists and openers'};
  return '<div class="ab-return">'+X.jump('browse',s.t,'← Browse '+labels[s.t])+
    (i>=0&&['wiki','ear','finds','mine','links'].includes(s.t)?X.link('surf',i,'Follow the music ↗'):'')+'</div>';
}
labViews.browse=function(host,seed,s,X){
  const kind=wikiListPage(s),[name,...options]=wikiLists[kind];
  const initial=s.v.split('~')[1];
  const st=s.directory||(s.directory={label:options.includes(initial)?initial:options[0],q:'',limit:16});
  const ref=i=>trackRef(DATA[i],i);
  const q=k=>$(k,host);
  const byPlay=(i,j)=>(DATA[j].pc||0)-(DATA[i].pc||0)||i-j;
  const eligible=i=>DATA[i]&&wikiPanelTrack(DATA[i])&&DATA[i].t&&primary(DATA[i]);
  const sample=ids=>ids.slice(0,3).map(i=>primary(DATA[i])).join(' · ');
  const tracks=ids=>plural(ids.length,'track');
  const year=t=>+t.fp%100>=1&&+t.fp%100<=12?Math.floor(+t.fp/100):0;
  const listTitle=kind==='mine'?'My playlists':name;
  let items=[],visible=[],timer;
  function add(i,title,note,t,v,weight,o,other,ids){
    if(title&&v!=null)items.push({i,title,note,t,v,weight:weight||0,o,other,ids});
  }
  function pair(i,j,label,options){
    add(i,DATA[i].t+' ↔ '+DATA[j].t,label+' · '+primary(DATA[i])+' / '+primary(DATA[j]),'links',
      ref(i)+'~'+ref(j),(DATA[i].pc||0)+(DATA[j].pc||0),options,j);
  }
  function grouped(by){
    const g=new Map();
    for(let i=0;i<DATA.length;i++){
      if(!eligible(i))continue;
      const k=by(DATA[i],i);
      if(!k)continue;
      if(!g.has(k))g.set(k,[]);
      g.get(k).push(i);
    }
    return g;
  }
  function populate(){
    const l=st.label;
    items=[];
    if(l==='Playlists'){
      const si=sidIndex();
      for(const title of LEDGER?.names||[]){
        const ids=Object.keys(LEDGER.byName[title]).map(k=>si[k]).filter(eligible).sort(byPlay);
        if(!ids.length)continue;
        const i=ids[0],summary=tracks(ids)+' · '+sample(ids);
        if(kind==='studio')add(i,title,summary,'studio','all',ids.length,{source:'playlist',playlist:title},null,ids);
        else add(i,title,summary,'playlist',title,ids.length,null,null,ids);
      }
    }else if(kind==='mine'){
      if(l==='Trips'){
        const local=new Map(X.read('trips').filter(a=>Array.isArray(a)&&typeof a[1]==='string'));
        for(const t of window.TRIPS?.items||[]){
          const k=t.s+'_'+t.e,span=dRange(t.s,t.e);
          const i=t.arts.flatMap(a=>artistIndex()[norm(a)]||[]).find(eligible)??DATA.findIndex((t,i)=>eligible(i));
          add(i,local.get(k)||span,(local.has(k)?span+' · ':'')+t.arts.slice(0,4).join(' · '),'mine',ref(i),Date.parse(t.s)||Number(t.s),{tab:'trips',choice:k});
        }
      }else if(l==='Eras'){
        for(const [title,ids]of grouped(t=>t.era)){
          const i=ids.sort(byPlay)[0];
          add(i,title,tracks(ids)+' · '+sample(ids),'mine',ref(i),ids.length,{tab:'eras',choice:title},null,ids);
        }
      }else for(const title of Object.keys(window.ERASD||{})){
        const i=DATA.findIndex((t,i)=>eligible(i)&&year(t)===+title);
        if(i>=0)add(i,title,'Most played that year','mine',ref(i),+title,{tab:'listening',choice:title});
      }
    }else if(kind==='globe'){
      const all=new Map();
      for(const p of wikiPlaces()){
        const groups=p.groups.filter(g=>g.kind!=='area'&&(l==='Countries'||!g.broad));
        if(!groups.length)continue;
        const k=l==='Countries'?p.country:p.key;
        if(!all.has(k))all.set(k,{p,ids:new Set(),top:0,acts:new Set()});
        const x=all.get(k),ids=new Set(groups.flatMap(g=>g.ids));
        for(const i of ids){x.ids.add(i);x.acts.add(primary(DATA[i]));}
        if(ids.size>x.top){x.p=p;x.top=ids.size;}
      }
      for(const {p,ids,acts} of all.values()){
        const country=l==='Countries',arr=[...ids].sort(byPlay);
        add(arr[0],country?p.country:p.name,(country?'':p.country+' · ')+tracks(arr)+' · '+[...acts].slice(0,3).join(' · '),
          'globe',(country?'country/':'city/')+p.key,arr.length,null,null,arr);
      }
    }else if(kind==='parallel'){
      const first=l==='First plays';
      for(const [y,ids]of grouped(t=>first?year(t):yr(t))){
        if(!(y>1900&&y<3000)||(+y===1905&&ids.length===1&&/Kings Of Tomorrow/i.test(DATA[ids[0]].a)))continue;
        ids.sort(byPlay);
        add(ids[0],String(y),tracks(ids)+' · '+sample(ids),'parallel',(first?'first-':'')+y,+y,null,null,ids);
      }
    }else if(kind==='ear'){
      wikiEar(-1);
      const saved=new Set(X.read('favourites'));
      for(const p of wikiPairs){
        if(l==='Favourites'&&!saved.has(p.key))continue;
        add(p.left,p.title,primary(DATA[p.left])+' · '+DATA[p.left].t+' → '+primary(DATA[p.right])+' · '+DATA[p.right].t,
          'ear',ref(p.left)+'~'+ref(p.right),0,null,p.right);
      }
    }else if(l==='My links'){
      for(const i of X.annotated())for(const e of X.notes(i))if(i<e.to)pair(i,e.to,'Your connection',{showMine:true});
    }else if(kind==='web'||kind==='links'){
      const idx=wikiDigIndex();
      if(l==='Studios'){
        for(const [key,venue] of idx.extra.venues){
          const ids=[...venue.on.keys()].filter(eligible).sort(byPlay);
          if(ids.length)add(ids[0],venue.name,tracks(ids)+' · '+sample(ids),'web','rooms/'+key,ids.length,null,null,ids);
        }
      }else if(l==='Samples & versions'){
        for(const e of idx.extra.series)if(eligible(e.i)&&eligible(e.j))pair(e.i,e.j,e.kind);
      }else if(l==='Labels'){
        for(const [label,g] of idx.extra.labels){
          const ids=[...g.on.keys()].filter(eligible).sort(byPlay);
          if(!ids.length)continue;
          add(ids[0],g.name,tracks(ids)+' · '+sample(ids),'web',ref(ids[0]),ids.length,{section:'family',label},null,ids);
        }
      }else if(l==='Bands & aliases'){
        const seen=new Set();
        for(const [i,groups]of idx.extra.acts)for(const g of groups){
          const k=g.a+'|'+g.b;
          if(seen.has(k))continue;
          seen.add(k);
          const left=g.l.filter(i=>eligible(i)&&idx.rows[i].has(norm(g.a))).sort(byPlay);
          const right=g.r.filter(i=>eligible(i)&&idx.rows[i].has(norm(g.b))).sort(byPlay);
          if(!left.length||!right.length||new Set([...left,...right]).size<2)continue;
          add(left[0],g.a+' · '+g.b,g.kind,'web',ref(left[0]),left.length+right.length,{section:'family',relation:k});
        }
      }else{
        const shelf=wikiCreditShelf(idx);
        if(l==='Record trails'){
          for(const r of shelf.records)if(r.roles.length>=2)
            add(r.i,DATA[r.i].t,primary(DATA[r.i])+' · '+r.roles.slice(0,3).map(e=>e.name).join(' · '),'web','trail/'+ref(r.i),r.pc);
        }else for(const p of shelf.across){
          const es=p.on.slice().sort((a,b)=>byPlay(a.r.i,b.r.i));
          const i=es[0].r.i,other=es.find(e=>e.r.lead!==es[0].r.lead&&e.r.id!==es[0].r.id);
          if(!other)continue;
          if(l==='Shared credits')pair(i,other.r.i,p.name,{credit:p.key});
          else add(i,p.name,plural(new Set(es.map(e=>e.r.lead)).size,'artist')+' · '+primary(DATA[i])+' · '+primary(DATA[other.r.i]),
            'web',ref(i)+'~'+p.key,es.length);
        }
      }
    }else{
      const stories=new Set(X.read('stories').filter(v=>v&&v.key).map(v=>v.key));
      const month=m=>m?Math.floor(m/100)*12+(+m%100):0;
      const picks=X.picks(),rows=l==='My picks'?picks:DATA.map((_,i)=>i),seen=new Set();
      for(const i of rows){
        if(!eligible(i))continue;
        const t=DATA[i],id=trackKey(t);
        if((l==='Vinyl'||l==='On vinyl')&&!t.vy||l==='Recent plays'&&!t.p1||
          l==='First plays'&&!year(t)||l==='Played years later'&&(!year(t)||month(t.lp)-month(t.fp)<36)||
          l==='My stories'&&!stories.has(id)||l==='Openers'&&!t.tp||seen.has(id))continue;
        seen.add(id);
        const recent=l==='Recent plays',pc=recent?t.p1:t.pc;
        const note=[primary(t),t.al&&t.al!==t.t?t.al:'',kind==='studio'&&t.tp?bpmTxt(t)+' BPM':'',l==='Openers'&&t.e>0?'Energy '+Math.round(t.e*100)+'/100':'',
          kind==='finds'&&year(t)?'First played '+ym(t.fp):'',pc?plural(pc,'play')+(recent?' in 12 months':''):'',t.vy?'Vinyl':''].filter(Boolean).join(' · ');
        add(i,t.t,note,kind,ref(i),kind==='finds'?t.fp:l==='Openers'?Math.log2(1+(pc||0))*.35-(t.e>0?Math.abs(t.e-.4)*4:1.2):pc);
      }
    }
    if(l!=='My picks')items.sort((a,b)=>b.weight-a.weight||a.title.localeCompare(b.title,'en'));
  }
  function render(){
    const term=searchText(st.q);
    visible=term?items.filter(it=>{
      if(searchText(it.title+' '+it.note).includes(term))return true;
      return it.ids?.some(i=>searchText(DATA[i].a+' '+DATA[i].t).includes(term));
    }):items;
    const label=st.label;
    q('.ag-heading h1').textContent=label===options[0]?listTitle:label;
    q('.ag-heading p').textContent=kind==='mine'&&label==='Playlists'?'Open a playlist to explore the artists, sounds and connections inside it.':hint[kind];
    q('.db-filters input').placeholder='Search '+label.toLowerCase();
    q('.ab-total').textContent=fmt(visible.length)+(term?' matches':' to explore');
    const pile=q('.ab-items');
    const empty=term?'Try a different name or clear the search.':
      st.label==='My picks'?'Use + on a record to keep it in Picks.':st.label==='Favourites'?'Star a listening pair to keep it here.':
      st.label==='My stories'?'Add a memory to a record in Finds.':st.label==='My links'?'Add a connection between two tracks in Connections.':'Nothing in this list yet.';
    pile.innerHTML=visible.slice(0,st.limit).map(({i,title,note,t,v,o,other},j)=>{
      const key=E(title),start=o?'<button type="button" data-ab-open="'+j+'">'+key+'</button>':X.jump(t,v,title);
      const tools=other!=null&&isSp(DATA[i])&&isSp(DATA[other])&&DATA[i].sid!==DATA[other].sid?
        '<button class="wk-button" data-q="'+E(JSON.stringify([DATA[i].sid,DATA[other].sid]))+'">Play pair</button>':
        (['wiki','studio','finds'].includes(kind)&&st.label!=='Playlists'?X.play(i)+X.pick(i)+'<button class="ql-open" type="button" data-quick-track="'+i+'" aria-label="Explore connections for '+E(title)+'" title="Explore connections">'+quickIcon()+'</button>':'');
      return '<article><div class="ab-art">'+X.cover(i,54)+(other!=null?X.cover(other,42):'')+'</div><div><h2>'+start+'</h2><p>'+E(note)+'</p></div>'+
        (tools?'<div class="ab-tools">'+tools+'</div>':'')+'</article>';
    }).join('')||'<p>'+empty+'</p>';
    q('[data-ab-more]').hidden=visible.length<=st.limit;
    for(const b of host.querySelectorAll('[data-ab-label]'))b.setAttribute('aria-pressed',String(b.dataset.abLabel===st.label));
    markPlaying();
  }
  const hint={wiki:'Start with a favourite. Open a title to see what to play next.',mine:'Revisit the playlists, trips and eras that brought these records together.',
    web:'Follow a name, explore a studio or start a trail from a track.',links:'Choose two records to see how they connect.',ear:'Compare two records and read what to listen for.',
    finds:'See when a record first appeared in your listening history, or add a memory.',globe:'Choose a country or place to explore its network of artists and recordings.',
    parallel:'See what was released around the world in one year, or revisit what you first played then.',
    studio:'Use a playlist as your pool, or open a track in Set studio. Your existing set stays in place.'};
  host.innerHTML='<header class="ag-heading"><div class="wk-kicker">Browse the archive</div><h1>'+E(listTitle)+'</h1><p>'+E(hint[kind])+'</p></header>'+
    '<div class="db-tabs">'+options.map(n=>'<button type="button" class="wk-button" data-ab-label="'+E(n)+'">'+E(n)+'</button>').join('')+
    (kind==='wiki'?X.jump('surf','all','Follow the music ↗'):'')+
    (kind==='web'?X.jump('web','songs','Samples & versions')+X.jump('web','playlists','Between playlists'):'')+
    (kind==='studio'?X.jump('studio','all','Open Set studio →'):'')+'</div>'+
    '<div class="db-filters"><input type="search" aria-label="Filter this list" placeholder="Search this list" autocomplete="off" value="'+E(st.q)+'"><span role="status" class="ab-total"></span></div>'+
    '<section class="ab-items"></section><button class="wk-button" type="button" data-ab-more hidden>Show more</button>';
  const field=q('.db-filters input');
  field.oninput=()=>{st.q=field.value;st.limit=16;clearTimeout(timer);timer=setTimeout(render,100);};
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);render();q('.ab-items h2')?.firstElementChild.focus();}};
  host.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.abLabel){
      clearTimeout(timer);st.label=b.dataset.abLabel;st.q=field.value='';st.limit=16;populate();render();
    }
    if(b.dataset.abOpen!=null){const it=visible[+b.dataset.abOpen];if(it)go(it.t,it.v,it.o);}
    if(b.hasAttribute('data-ab-more')){
      const n=st.limit;st.limit+=24;render();host.querySelectorAll('.ab-items h2')[n]?.firstElementChild.focus({preventScroll:true});
    }
  };
  populate();render();return ()=>clearTimeout(timer);
};
