/* Each walk uses the same routes as browsing. No sample library, no writes
   to the queue, saved picks or working set just for opening a lesson. */
var wikiGuideVisit=0;
function wikiWalks(){
  const song='5J5OBEBN7EIbwI6zvqfquG',next='52xaJc4wvVDV4KJMEnerF1';
  const base='7k6phfGndOSCfL4TZRtLft';
  const list=LEDGER?.byName['Soul & Disco revival']?'Soul & Disco revival':
    LEDGER?.names.find(n=>Object.keys(LEDGER.byName[n]||{}).length>=20);
  const step=(t,v,label,hint,opts)=>({t,v,label,hint,opts});
  return [
    {title:'Who’s behind this tune?',label:'Record Archaeology',image:song,colour:'#ecba74',
      intro:'Follow Leon Ware from Marcos Valle to Marvin Gaye, then see where else he turns up.',
      steps:[
        step('dig','all','Browse the credits','Choose Writers, Producers or Players. Each name connects different artists in your archive. You can also look up a record or scan a sleeve.'),
        step('dig',song+'~leon ware','Read the small print','Open I Want You under Leon Ware. Expand “From Feels So Good” to see his roles on both tracks, then open Trail to retrace your steps. The source beside each role opens the evidence.'),
        step('web',next+'~leon ware','See the network','Choose a record around Leon Ware. The detail below shows which part he played and where that connection comes from.'),
        step('web','trail/'+next,'Take a different turn','Go back and choose a different record. Open Trail, then Other paths to return to the route you left.')
      ]},
    {title:'What else would fit?',label:'Playlists & sets',image:next,colour:'#90c9ab',
      intro:'Find a companion for a favourite, then put your choices in order.',
      steps:[
        ...(list?[step('playlist',list,'Steer a playlist','Search for a tune or choose a sound or year. Open a track and try a connected record. Trail lets you keep your finds or take them into Set studio.')]:[]),
        step('web','playlists','Between playlists','Look for the records connecting two of your playlists. Try a pair that you wouldn’t normally put together.'),
        step('studio','all','Shape your set','Start with Picks or search for an opener. Pin the must-haves with ◇. Build fills the gaps. With 3–32 tracks, Resequence keeps them all. Try Follow credits, then Undo to compare.')
      ]},
    {title:'What was happening elsewhere?',label:'Globe & Parallel Universes',image:'1Xtk804406CcOtMTZ1OWTw',colour:'#88b8dd',
      intro:'Explore a country, a city and a studio through the records you own.',
      steps:[
        step('globe','all','Start in Brazil','Zoom into a cluster or choose a country and city. Switch between artists and recordings to see where people come from and where the music was made.'),
        step('parallel','1976','Compare places in 1976','Move the year and switch between countries and cities. Compare release years with the years you first played those records.'),
        step('web','rooms/d274478','Inside a studio','Explore Van Gelder Studio. Compare session evidence with release credits, then follow a musician out of the room.')
      ]},
    {title:'Where does it fit in my life?',label:'My history & Connections',image:base,colour:'#e0a1ac',
      intro:'Revisit a playlist, a trip or the month a track clicked for you.',
      steps:[
        step('mine',base,'Travel back through your archive','Choose a playlist, then try Eras, Trips or Listening history. The view changes around the record you started with.'),
        step('links',base,'Find your own link','Explore a second record. Compare your playlists with the musical links, or add a connection of your own. Personal notes stay in this browser.'),
        step('surf',base,'Follow the music','Choose a tune by its connection. Each jump adds to your route. Tap an earlier track to try a different turn, or take the sequence into Set studio.')
      ]},
    {title:'Where have I heard this before?',label:'Samples, versions & listening',image:'4RY7JyzWaluUWKg3zPKOdk',colour:'#bea9e6',
      intro:'Trace a sample, compare versions or listen for a connection beyond the credits.',
      steps:[
        step('web','songs','Follow a song','Open a chain and compare the recordings. Check the link type. Two tracks sharing a composition can sound very different.'),
        step('ear',song,'Go by ear','Compare a suggested pair. Use the listening note to hear what connects them, then use ☆ to keep a favourite.'),
        step('finds',song,'Who put you onto it?','Add a memory of a radio show, record shop or friend. Open My stories to find those records again.')
      ]}
  ];
}
function wikiStep(walk,n){
  const row=wikiWalks()[walk]?.steps[n];
  if(row)go(row.t,row.v,{...row.opts,lesson:[walk,n,wikiGuideVisit]});
}
function wikiCoach(s,target){
  const lesson=s.o?.lesson;
  if(!Array.isArray(lesson)||lesson[2]!==wikiGuideVisit)return;
  const [w,n]=lesson,walk=wikiWalks()[w],item=walk?.steps[n];
  if(!item||item.t!==s.t||item.v!==s.v)return;
  const next=walk.steps[n+1],panel=doc.createElement('aside');
  panel.className='ag-coach';
  panel.setAttribute('aria-label','Quick guide');
  panel.style.setProperty('--ag-hue',walk.colour);
  panel.innerHTML='<div><button type="button" data-ag-menu>Quick guide</button><small> / '+(n+1)+' of '+walk.steps.length+'</small>'+
    '<h2>'+E(item.label)+'</h2><p>'+E(item.hint)+'</p></div><div class="ag-nav">'+
    (n?'<button type="button" data-ag-prev>Previous</button>':'')+
    '<button type="button" data-ag-next>'+(next?'Next · '+E(next.label)+' →':'More guides →')+'</button></div>'+
    '<button type="button" data-ag-close aria-label="Leave quick guide" title="Leave quick guide">×</button>';
  target.before(panel);
  panel.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.hasAttribute('data-ag-close')){
      wikiGuideVisit++;panel.remove();return;
    }
    if(btn.hasAttribute('data-ag-prev'))wikiStep(w,n-1);
    else if(btn.hasAttribute('data-ag-next')&&next)wikiStep(w,n+1);
    else go('guide','all');
  };
}
labViews.guide=function(host,seed,s,X){
  const walks=wikiWalks(),state=s.guide||(s.guide={active:0});
  const open=(idx,focus=false)=>{
    state.active=idx;
    const walk=walks[idx];
    host.style.setProperty('--ag-hue',walk.colour);
    const i=trackIdx(walk.image);
    host.innerHTML='<header class="ag-heading"><div class="wk-kicker">Quick guide</div><h1>Where do you want to start?</h1>'+
      '<p>Choose a question. Try each step in the archive or jump straight to the bit you want.</p></header>'+
      '<div class="ag-layout"><nav aria-label="Choose a guide">'+walks.map((w,j)=>
        '<button type="button" data-ag-choose="'+j+'" style="--ag-dot:'+w.colour+'" aria-pressed="'+(j===idx)+'"><span>'+
        '<small>'+E(w.label)+'</small>'+E(w.title)+'</span><span aria-hidden="true">↗</span></button>').join('')+'</nav>'+
      '<section class="ag-feature" aria-live="polite"><div class="ag-lead">'+(DATA[i]?X.cover(i,100):'')+'<div><div class="wk-kicker">'+walk.steps.length+' steps</div>'+
      '<h2>'+E(walk.intro)+'</h2></div></div>'+
      '<button type="button" class="ag-start" data-ag-start="0">Start the guide →</button>'+
      '<ol>'+walk.steps.map((r,j)=>'<li><button type="button" data-ag-start="'+j+'"><span>0'+(j+1)+'</span>'+E(r.label)+'<span aria-hidden="true">→</span></button></li>').join('')+'</ol></section></div>'+
      '<div class="ag-shortcuts"><h2>Jump straight in</h2>'+X.jump('surf','all','Follow the music')+X.jump('browse','sounds','Mood & genre journeys')+X.jump('browse','wiki','Browse the archive')+X.jump('dig','all','Browse credits')+X.jump('web','songs','Samples & versions')+
      X.jump('web','playlists','Between playlists')+X.jump('index','playlists','All playlists')+X.jump('studio','all','Set studio')+
      X.jump('globe','all','Globe')+X.jump('parallel','all','Parallel Universes')+'</div>';
    if(focus){
      const start=$('.ag-start',host);
      start.focus({preventScroll:true});
      if(start.getBoundingClientRect().bottom>innerHeight-40)$('.ag-feature',host).scrollIntoView({block:'start'});
    }
  };
  host.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.agChoose!=null)open(+b.dataset.agChoose,true);
    if(b.dataset.agStart!=null){wikiGuideVisit++;wikiStep(state.active,+b.dataset.agStart);}
  };
  open(state.active);
};
