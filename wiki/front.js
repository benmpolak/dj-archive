/* Discover's front page and the five places behind it (22 Dec 2026).
   The top is the title, one search box and one line of links, so the sleeves
   come first. Every tool still has a home: a place, or All tools. */
var PLACES={
  playlists:['Playlists','Every playlist, and what holds it together.',[
    ['go:browse:mine','Open a playlist','See inside it, and what each tune connects to'],
    ['go:index:playlists','','When each was put together'],
    ['go:web:playlists','','The tracks that join two of them']]],
  people:['People','Who wrote, played on and produced the records.',[
    ['go:browse:web','Look someone up','Any player, writer or producer'],
    ['go:web:all','','Musicians and records through shared credits'],
    ['go:dig:all','','Everyone on one record, or scan a sleeve'],
    ['go:web:songs','','One song through its other recordings'],
    ['go:browse:web~Bands & aliases','','Who played together, and under which names'],
    ['go:index:walk','','Artists linked by players, producers and labels'],
    ['go:browse:web~Record trails','','From one track to another record, by who made it'],
    ['go:browse:links','','How a pair of tracks connect'],
    ['go:browse:links~My links','','Connections you made yourself']]],
  places:['Places','Where the music was made and where you heard it.',[
    ['go:globe:all','','Where artists come from and records were made'],
    ['go:browse:globe','','The artists from one country'],
    ['go:browse:globe~Cities & places','','Straight to a city or region'],
    ['go:browse:web~Studios','','Records by where they were recorded'],
    ['go:browse:parallel','','The same year in two parts of the world'],
    ['go:browse:mine~Trips','','The music you heard on a trip']]],
  years:['Your years','Your listening since 2012.',[
    ['go:issues:all','The yearly issues','A magazine for every year'],
    ['shelf:recent','','The records played most in the past year'],
    ['shelf:long','','This decade, or all time'],
    ['go:browse:wiki~Recent plays','','Start from something you heard lately'],
    ['today','','What was playing on this date'],
    ['go:remember:1','','Old favourites that slipped away'],
    ['go:browse:mine~Eras','','The periods in your listening life'],
    ['go:browse:parallel~First plays','','What you discovered in the same year'],
    ['go:browse:finds','','First plays, and records you came back to'],
    ['go:browse:finds~My stories','','Memories saved with the music'],
    ['go:drift:all','','How your genres changed'],
    ['stats','','Decades, tempo, mood and deep cuts']]],
  sets:['Sets','Build one, or let the archive make one.',[
    ['go:studio:all','','Build, sequence and audition'],
    ['mix','Make me a mix','25 tracks from a mood, place or artist'],
    ['go:browse:studio','','Use a playlist as the pool'],
    ['go:browse:studio~Openers','','Choose how it starts'],
    ['go:browse:ear','','Compare two tracks by sound'],
    ['go:night:mine','','A party or dinner in timed parts'],
    ['go:browse:wiki~My picks','','Tracks put aside for later'],
    ['saved','','Mixes saved in this browser']]]
};
/* All tools uses the same places as headings. The old heading stays searchable. */
function placeOfTool(route){
  for(const k in PLACES)if(PLACES[k][2].some(x=>x[0]===route))return PLACES[k][0];
  return /^(href:|go:guide:)/.test(route)?'More':'Records';
}
(function(){
  if(!FEATURES)return;
  const order=['Records',...Object.values(PLACES).map(p=>p[0]),'More'];
  FEATURES.forEach(f=>{f[4]+=' '+f[0];f[0]=placeOfTool(f[3]);});
  FEATURES.sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0]));
})();

/* ---------- a place ---------- */
function placeShelf(title){
  return '<section class="rf-s rp-shelf pl-shelf"><h3><span class="rf-s-t">'+E(title)+'</span>'+recordArrows+'</h3><div class="rp-row is-wait">'+'<span class="rp-c"><span class="rp-ca"></span></span>'.repeat(7)+'</div></section>';
}
function placePage(v){
  const p=PLACES[v];if(!p)return '';
  const shelf={playlists:'The big ones',people:'On the most tracks',years:'Year by year'}[v];
  return '<article class="rp pl" data-place="'+E(v)+'"><header class="pl-h"><h2 tabindex="-1">'+E(p[0])+'</h2><p>'+E(p[1])+'</p></header>'+
    (shelf?placeShelf(shelf):'')+
    '<nav class="pl-tools" aria-label="'+E(p[0])+'">'+p[2].map(([r,name,line])=>toolLink(r,'<b>'+E(name||FEATURES.find(f=>f[3]===r)?.[1]||'')+'</b><span>'+E(line)+'</span>')).join('')+'</nav></article>';
}
function placeCard(go,v,pics,head,line,small){
  return '<a class="rp-c" href="'+E(pageUrl({t:go,v}))+'" data-go="'+go+'" data-v="'+E(v)+'"><span class="rp-ca'+(pics.length>1?' is-four':'')+'">'+pics.map(u=>'<img src="'+E(u)+'" alt="" loading="lazy">').join('')+'</span>'+
    '<b>'+E(head)+'</b><span>'+E(line)+'</span>'+(small?'<small>'+E(small)+'</small>':'')+'</a>';
}
const placeSleeve=i=>artFor([DATA[i]],DATA[i].did);
const placeTop=(a,b)=>(DATA[b].pc||0)-(DATA[a].pc||0)||a-b;
function placeSleeves(ids,n){
  const out=[],seen=new Set();
  for(const i of ids.filter(i=>wikiPanelTrack(DATA[i])).sort(placeTop)){
    const id=recordIndex().ids[i],u=seen.has(id)?'':placeSleeve(i);
    if(!u)continue;
    if(out.some(x=>x[0]===u))continue;
    seen.add(id);out.push([u,i]);if(out.length===n)break;
  }
  return out;
}
const placeCards={
  playlists(){
    const at=sidIndex(),month=/^(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]*\.?\s*(?:'|’)?\d{2,4}$/i;
    return LEDGER.names.filter(n=>!month.test(n.trim())).map(n=>[n,Object.keys(LEDGER.byName[n])]).sort((a,b)=>b[1].length-a[1].length).slice(0,30)
      .map(([n,sids])=>[n,sids.length,placeSleeves(sids.map(s=>at[s]).filter(i=>i!=null),4)]).filter(x=>x[2].length===4).slice(0,18)
      .map(([n,c,pics])=>placeCard('playlist',n,pics.map(p=>p[0]),n,plural(c,'track'),''));
  },
  people(){
    const ids=recordIndex().ids,rows=[],used=new Set();
    for(const [key,p] of wikiDigIndex().people){
      if(!p.name.includes(' '))continue;
      const on=new Map(),jobs={};
      for(const [i,entry] of p.on){
        const roles=entry.parts.filter(x=>x.scope!=='Artist').flatMap(x=>x.roles).filter(r=>recordRole(r)!=='tech');
        if(!roles.length)continue;
        if(!on.has(ids[i])){on.set(ids[i],[]);const w=recordWord(roles[0]).replace(/^remix$/,'remixer');jobs[w]=(jobs[w]||0)+1;}
        on.get(ids[i]).push(i);
      }
      if(on.size>9)rows.push([key,p.name,on,jobs,new Set([...p.on.keys()].map(i=>trackKey(DATA[i]))).size]);
    }
    return rows.sort((a,b)=>b[4]-a[4]||(a[1]<b[1]?-1:1)).slice(0,18).map(([key,name,on,jobs,tracks])=>{
      /* Someone else's record, so the sleeve says something the name doesn't. */
      const all=[...on.values()].flat(),guest=all.filter(i=>!norm(DATA[i].a).includes(norm(name)));
      const pick=placeSleeves(guest,12).find(x=>!used.has(ids[x[1]]))||placeSleeves(all,1)[0];
      if(!pick)return '';
      used.add(ids[pick[1]]);
      const job=Object.keys(jobs).sort((a,b)=>jobs[b]-jobs[a])[0];
      return placeCard('dig',trackRef(DATA[pick[1]],pick[1])+'~'+key,[pick[0]],name,job.charAt(0).toUpperCase()+job.slice(1)+', '+plural(tracks,'track'),recordPlain(DATA[pick[1]].al||DATA[pick[1]].t));
    }).filter(Boolean);
  },
  years(){
    const by=new Map(),now=new Date().getFullYear();
    DATA.forEach((t,i)=>{const y=Math.floor((t.da||0)/100);if(y>=2012&&y<=now){if(!by.has(y))by.set(y,[]);by.get(y).push(i);}});
    return [...by].sort((a,b)=>b[0]-a[0]).map(([y,ids])=>{
      const n=((window.ERAS||{}).adds||[]).find(a=>+a.y===y)?.n,tops=((window.ERASD||{})[y]?.tracks||[]).map(x=>sidIndex()[x.sid]).filter(i=>i!=null),pick=placeSleeves(tops,1)[0]||placeSleeves(ids,1)[0];
      return pick?placeCard('lyear',String(y),[pick[0]],String(y),n?plural(n,'track')+' added':'',recordPlain(DATA[pick[1]].al)+', '+primary(DATA[pick[1]])):'';
    }).filter(Boolean);
  }
};
function mountPlace(s){
  const host=$('.pl',roomBody),row=host&&$('.rp-row',host);if(!row)return;
  const arrows=()=>{const b=$$('[data-rp=scroll]',host),max=row.scrollWidth-row.clientWidth;b[0].parentNode.hidden=max<4;b[0].disabled=row.scrollLeft<4;b[1].disabled=row.scrollLeft>max-4;};
  row.addEventListener('scroll',arrows,{passive:true});
  host.addEventListener('click',e=>{const b=e.target.closest('[data-rp=scroll]');if(b)row.scrollBy({left:+b.dataset.d*row.clientWidth*.85,behavior:'smooth'});});
  row.addEventListener('error',e=>{if(e.target.matches('img'))e.target.remove();},true);
  Promise.all([loadLedger(),loadArt(),s.v==='people'?loadWikiExtra().catch(()=>null):null]).then(()=>{
    if(!host.isConnected)return;
    let cards=[];
    try{cards=placeCards[s.v]();}catch(err){console.error(err);}
    if(!cards.length){row.closest('.pl-shelf').remove();return;}
    row.classList.remove('is-wait');row.innerHTML=cards.join('');
    row.scrollLeft=s.placeLeft||0;row.addEventListener('scroll',()=>{s.placeLeft=row.scrollLeft;},{passive:true});
    arrows();
  });
}

/* ---------- Discover ---------- */
const FRONT_SHELVES=[
  ['.gh-shelf-first','New in','Recent releases'],
  ['.gh-new-source:not(:has(.gh-rotation)):not(.gh-shelf-first)','Just bought on vinyl','The physical records'],
  ['.gh-shelf:has([data-period=recent])','Heavy rotation',to=>'Most played, the 12 months to '+to],
  ['.gh-shelf:has([data-period=previous])','Heavy rotation, the year before','Most played, the 12 months before that'],
  ['.gh-shelf:not(.gh-new-source):not(.gh-long-shelf):not(#gh-rifle-results)','Unearthed recently','Older records dug up in the last three months'],
  ['.gh-long-shelf[data-long=decade]','This decade',()=>'Released since '+Math.floor(new Date().getFullYear()/10)*10+', returned to most'],
  ['.gh-long-shelf[data-long=ever]','Ever','Returned to most across every year']
];
function frontShelves(hero){
  const to=/to (\w+ \d{4})/.exec($('.gh-shelf:has([data-period=recent]) .gh-shelf-note',hero)?.textContent||'')?.[1]||'now';
  for(const [sel,title,line] of FRONT_SHELVES){
    const shelf=$(sel,hero),head=shelf&&$('.gh-shelf-title',shelf);if(!head)continue;
    head.childNodes[0].textContent=title;
    const note=$('.gh-shelf-note',head);note.textContent=typeof line==='function'?line(to):line;note.dataset.rfv='1';
    const all=$('.gh-expand',shelf);if(all){const bin=$('.gh-bin',shelf),count=()=>{all.dataset.n=bin.childElementCount;};count();new MutationObserver(count).observe(bin,{childList:true});}
    const rank=$('.gh-rotation',shelf);
    if(rank&&!rank.hidden){
      const yearly=/recent|previous/.test(rank.dataset.period),b=doc.createElement('button');
      rank.hidden=true;rank.id='gh-rank-'+rank.dataset.period;
      b.type='button';b.className='gh-expand gh-ranking';b.textContent='Full ranking';b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',rank.id);
      b.onclick=()=>{
        const open=rank.hidden,all=$('[data-gr-all]',rank);
        rank.hidden=!open;b.setAttribute('aria-expanded',String(open));b.textContent=open?'Close ranking':'Full ranking';
        if(all&&(all.getAttribute('aria-expanded')==='true')!==open)all.click();
      };
      all.before(b);
      /* The sleeves carry what the top three used to: the place and the plays. */
      $$('.gh-card',shelf).forEach(c=>{
        const plays=/([\d,]+ plays?)$/.exec(c.dataset.meta||'')?.[1],meta=$('.gh-card-meta',c);if(!plays||!meta)return;
        meta.textContent=[yearly&&c.dataset.rank?'No. '+c.dataset.rank:'',yearly?plays:'',c.dataset.meta.replace(/\s*·?\s*[\d,]+ plays?$/,''),yearly?'':plays].filter(Boolean).join(' · ');
      });
    }
  }
  const long=$('.gh-longview',hero);
  if(long){long.open=true;$$('.gh-long-shelf',long).forEach(s=>{s.hidden=false;});}
}
function frontBrowse(hero){
  const tools=$('.gh-browse-tools',hero),rifle=tools&&$('.gh-rifle',tools);if(!rifle)return;
  const n={};DATA.forEach(t=>(t.c||[]).forEach(c=>{if(!/^(uncategori[sz]ed|vinyl)$/i.test(c))n[c]=(n[c]||0)+1;}));
  const line=doc.createElement('div');line.className='fr-crates';
  line.innerHTML='<div role="group" aria-label="Crates"><strong>Crates</strong>'+Object.keys(n).sort((a,b)=>n[b]-n[a]).map(c=>toolLink('go:crate:'+c,E(c))).join('')+'</div>'+
    '<div role="group" aria-label="Other ways in"><strong>Or start with</strong>'+toolLink('go:browse:sounds','A mood')+'<button type="button" data-fr="artist">An artist</button>'+toolLink('go:surf:all','One tune')+'<button type="button" data-fr="rifle" aria-expanded="false">New arrivals by genre and mood</button><button type="button" data-fr="surprise">Surprise me</button></div>';
  tools.prepend(line);
  const b=$('[data-fr=rifle]',line);
  rifle.addEventListener('toggle',()=>b.setAttribute('aria-expanded',String(rifle.open)));
  line.addEventListener('click',e=>{
    const k=e.target.closest('[data-fr]')?.dataset.fr;
    if(k==='rifle')rifle.open=!rifle.open;
    else if(k==='artist')$('#gh-artist-btn',tools).click();
    else if(k==='surprise')$('#gh-surprise-btn',tools).click();
  });
}
/* "house", "dub" or "90s deep house" ask for a mix. "Soul II Soul" is a name. */
function frontMood(q){
  if(/^like |\b\d0s\b|\bbpm\b|\bon vinyl\b/i.test(q))return true;
  const p=window._dlrParse?.(q);
  if(!p||p.artist||p.ignored.length||!(p.crates.length||p.vibes.length||p.mood||p.gf.length))return false;
  return !/\s/.test(q.trim())||!artistIndex()[norm(q)];
}
/* One box for finding things and for making a mix. */
function frontSearch(hero){
  const row=$('.gh-inputrow',hero),old=row&&$('#gh-input',row);if(!old||!window._ghMix)return;
  const field=old.cloneNode(false);old.replaceWith(field);
  field.type='search';field.spellcheck=false;
  field.placeholder=matchMedia('(max-width:370px)').matches?'Artist, record or mood':matchMedia('(max-width:640px)').matches?'Artist, record, player or mood':'Artist, record, player, or a mood like late-night jazz';
  row.insertAdjacentHTML('afterbegin','<svg class="fr-glass" viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><path d="m12 12 5.5 5.5"/></svg>');
  sgMount(field,row,{
    label:'Search the archive, or describe a mix',
    starts:$$('.gh-chip',hero).map(c=>c.dataset.q),
    art:o=>o.t==='track'?(trackIdx(o.v)>=0?placeSleeve(trackIdx(o.v)):''):doorArt([o.t,o.v]),
    mix:q=>window._ghMix(q),
    /* "90s deep house" is a mix. "Deep Purple" is a search. */
    mixFirst:(q,items)=>frontMood(q)||!items.some(o=>/^(track|record)$/.test(o.t)?norm(o.n).startsWith(norm(q)):(' '+norm(o.n)).includes(' '+norm(q))),
    leave:()=>{if(body.classList.contains('guest-focus')&&window._ghExplore){window._ghExplore();syncScope();}}
  });
}
function frontPage(hero){
  const start=doc.createElement('section');start.className='ax-welcome';start.id='rf-contents';
  start.innerHTML='<nav class="fr-ways" aria-label="Explore the archive">'+Object.keys(PLACES).map(k=>toolLink('go:place:'+k,E(PLACES[k][0]))).join('')+
    toolLink('go:wall:all','Sleeve wall')+toolLink('go:contents:all','All tools')+'</nav><div id="ax-pins" hidden></div><div class="ax-resume"></div>';
  $('.gh-inputrow',hero).after(start);
  hero.classList.add('fr');
  frontSearch(hero);frontShelves(hero);frontBrowse(hero);
}
