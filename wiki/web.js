/* The web has two forms: person → record → another credit, or record →
   person → another record. Each edge must come from the credit index. */
function wikiWeb(host,X,index,seed,personKey,onPerson,onRecord,onFocus){
  const {people,rows}=index;
  const focus=people.get(personKey), byPerson=!!focus;
  const eligible=i=>DATA[i] && (i===seed || wikiPanelTrack(DATA[i]));
  const key=i=>trackKey(DATA[i]);
  const front=e=>e.parts.some(p=>p.scope==='Artist');
  const exact=e=>e.parts.some(p=>/track/i.test(p.scope));
  const direct=e=>front(e)||exact(e);
  const person=e=>({type:'person',e}), record=e=>({type:'record',e});
  const id=node=>node.type==='person'?node.e.key:key(node.e.i);
  const creditScore=e=>(exact(e)?80:0)+(front(e)?55:0);
  const recordScore=e=>creditScore(e)+(index.stories?.has(e.i)?36:0)+
    Math.min(25,Math.log2(1+(DATA[e.i].pc||0))*4)+(isSp(DATA[e.i])?5:0);
  const reach=e=>people.get(e.key)?.on.size||0;
  const personScore=e=>creditScore(e)+Math.min(25,Math.log2(reach(e))*5);
  const rank=score=>(a,b)=>score(b)-score(a);
  const role=r=>r.replace(/^written[- ]by$/i,'Writer').replace(/^arranged by$/i,'Arranger')
    .replace(/^rhythm arranged by$/i,'Rhythm arranger').replace(/^lyrics by$/i,'Lyrics').replace(/^composed by$/i,'Composer');
  const group=p=>p.scope==='Artist'?'Artist':/track/i.test(p.scope)?'Track':'Sleeve';
  const short=e=>{
    const p=e.parts.find(p=>/track/i.test(p.scope))||e.parts.find(p=>p.scope==='Artist')||e.parts[0];
    return p.scope==='Artist'?'Artist':group(p)+' · '+role(p.roles[0]||'Credit');
  };
  const unique=(items,as)=>{
    const used=new Set();
    return items.filter(item=>{const k=as(item);if(used.has(k))return false;used.add(k);return true;});
  };
  // Prefer separate releases and different lead artists over a run of
  // tracks from the same album. The rest stay available on subsequent pages.
  function order(list,anchor){
    const lead=new Set(),albums=new Set(),top=[],more=[],rest=[];
    for(const e of unique(list,keyOfEntry)){
      const t=DATA[e.i], a=norm(primary(t)), album=slvKey(t);
      const bin=anchor!=null && slvKey(DATA[anchor])===album?rest:
        albums.has(album)?rest:lead.has(a)?more:top;
      bin.push(e);lead.add(a);albums.add(album);
    }
    return top.concat(more,rest);
  }
  function keyOfEntry(e){return key(e.i);}
  const noop=()=>{};
  if(!byPerson && !DATA[seed]){
    host.innerHTML='<p>Choose a record or a credited name to start.</p>';return noop;
  }
  const header=byPerson?focus.name:DATA[seed].t;
  const hub=byPerson?{type:'person',e:{key:personKey,name:header,i:seed}}:{type:'record',e:{i:seed}};
  const blank={page:0,chosen:0,direct:false,turns:{}};
  // A room entry survives Back. Keep stable keys and small offsets only.
  const memo=typeof current!=='undefined' && current?.t==='web'?current:null;
  const stateKey=JSON.stringify([seed,personKey]);
  // Keep the credit the listener actually followed. A search result or a
  // fresh map must not inherit a person merely because they were on screen.
  const via=memo?.o?.credit;
  if(!byPerson&&via&&rows[seed].has(via)&&memo.o.partner)blank.turns[via]=memo.o.partner;
  const st=memo?.webDrawing?.key===stateKey?memo.webDrawing:
    {...blank,key:stateKey,centre:personKey,via};
  if(memo)memo.webDrawing=st;
  let paths=[],visible=[],shown=[],extras=[],compact=host.clientWidth<800,frame,stop=false;
  const limit=()=>compact?4:6;
  // A drawer or side panel may have changed width while another room was open.
  if(st.size&&st.size!==limit()){
    const slot=st.page*st.size+st.chosen;
    st.page=Math.floor(slot/limit());st.chosen=slot%limit();
  }
  st.size=limit();
  const allowed=e=>eligible(e.i)&&(!st.direct||direct(e));
  const writer=a=>a.parts.some(p=>/track/i.test(p.scope)&&p.roles.some(r=>role(r)==='Writer'));
  function gather(){
    const entries=byPerson?[...focus.on.values()]:[...rows[seed].values()];
    const valid=entries.filter(allowed);
    if(byPerson){
      const top=valid.sort(rank(e=>(e.i===seed?1e6:0)+recordScore(e)));
      paths=order(top).map(record);
      // Keep a related sleeve story in the first few visible records, including
      // on a phone. The relationship still comes from two actual track credits.
      if(paths[0]?.e.i===seed&&writer(paths[0].e)){
        const companion=paths.findIndex(({e})=>e.i!==seed&&index.stories?.has(e.i)&&
          writer(e)&&primary(DATA[e.i])!==primary(DATA[seed])&&norm(primary(DATA[e.i]))!==personKey);
        if(companion>1)paths.splice(1,0,...paths.splice(companion,1));
      }
    }else{
      paths=valid.sort(rank(e=>personScore(e)+(e.key===st.via?200:0))).map(person);
    }
    st.page=Math.min(Math.max(0,Math.ceil(paths.length/limit())-1),st.page);
  }
  function neighbours(node){
    const e=node.e;
    if(byPerson){
      return [...rows[e.i].values()].filter(c=>c.key!==personKey && allowed(c))
        .sort(rank(p=>personScore(p)+(front(p)?60:0))).map(person);
    }
    const candidates=[...people.get(e.key).on.values()].filter(c=>key(c.i)!==key(seed)&&allowed(c));
    // Prefer a record with a further credit to follow over a dead end.
    const through=e=>recordScore(e)+([...rows[e.i].values()].some(c=>c.key!==e.key && allowed(c))?28:0);
    return order(candidates.sort(rank(through)),seed).map(record);
  }
  function branches(){
    const used=new Set();
    const slots=paths.slice(st.page*limit(),(st.page+1)*limit());
    visible=slots.map(mid=>({mid,all:neighbours(mid)}));
    // Honour explicit choices. Give the least-connected branches first
    // pick of any remaining credits so a popular artist cannot crowd them out.
    for(const arm of visible){
      const chosen=arm.all.find(n=>id(n)===st.turns[id(arm.mid)] && !used.has(id(n)));
      if(chosen){arm.end=chosen;used.add(id(chosen));}
    }
    for(const arm of visible.slice().sort((a,b)=>a.all.length-b.all.length)){
      if(arm.end)continue;
      arm.end=arm.all.find(o=>!used.has(id(o)));
      if(arm.end)used.add(id(arm.end));
    }
    st.chosen=Math.min(Math.max(0,visible.length-1),st.chosen);
    shown=unique([hub,...visible.flatMap(a=>[a.mid,a.end])].filter(n=>n?.type==='record').map(n=>n.e.i),key);
  }
  function proof(e){
    return e.parts.filter(p=>!st.direct||p.scope==='Artist'||/track/i.test(p.scope)).map(p=>{
      if(p.scope==='Artist')return '<span>Artist on this track'+(p.source?.url?' · '+crossSource(p.source.url,p.source.label):'')+'</span>';
      const source=p.source, data=Array.isArray(source);
      const ref=typeof source==='object'?null:index.notes?.raw?.notes?.[source]?.u;
      const url=data?source[3]:source?.url||(/^\d+$/.test(ref)?'https://www.discogs.com/release/'+ref:'');
      const publisher=data?source[4]:source?.label;
      const label=E(p.scope+(publisher?' · '+publisher:''));
      return '<span>'+(/^https:\/\//i.test(url)?'<a rel="noopener noreferrer" target="_blank" href="'+E(url)+'">'+label+' ↗</a>':label)+
        ' · '+E(p.roles.map(role).join(', '))+'</span>';
    }).join('');
  }
  const action=(k,label,cls='wk-button',extra='')=>'<button type="button" class="'+cls+'" data-ww="'+k+'" '+extra+'>'+label+'</button>';
  const q=s=>host.querySelector(s);
  host.innerHTML='<section class="ww-wrap" aria-label="Credit network"><div class="ww-lead"></div>'+
    '<div class="ww-field" role="group" aria-label="Choose a connection">'+
    '<svg class="ww-edges" aria-hidden="true" preserveAspectRatio="none"></svg><div class="ww-nodes"></div></div>'+
    '<div class="ww-top"></div><div class="ww-detail" aria-live="polite"></div><div class="ww-bottom"></div></section>';
  const shell=q('.ww-wrap'),field=q('.ww-field'),lines=q('.ww-edges');
  function controls(){
    const num=limit(), last=Math.min(paths.length,(st.page+1)*num), many=paths.length>num;
    q('.ww-top').innerHTML='<div class="ww-count">'+(many?'Showing '+(st.page*num+1)+'–'+last+' of ':'')+
      plural(paths.length,byPerson?'track':'credited name')+'</div>'+
      '<div class="ww-actions">'+action('filter','Track credits only','wk-button','aria-pressed="'+st.direct+'"')+
      (many?action('prev','←','wk-icon','aria-label="Previous connections"')+
        action('next',byPerson?'Next records →':'Next people →'):'')+'</div>';
    const queue=shown.filter(i=>isSp(DATA[i])).map(i=>DATA[i].sid);
    q('.ww-bottom').innerHTML='<div class="ww-caption"><span class="ww-dot"></span> Person or group <span class="ww-tile"></span> Track'+
      '<small>Sleeve roles cover the release. Select a branch to check its credits.</small></div>'+
      (shown.length?'<div class="ww-actions">'+(queue.length?'<button type="button" class="wk-button rf-play" data-q="'+E(JSON.stringify(queue))+'">Play '+queue.length+'</button>':'')+
       action('pick','Pick '+shown.length)+action('set','Set studio →','wk-button primary')+'</div>':'');
  }
  function node(n,j,kind){
    const centre=kind==='hub', song=n.type==='record', e=n.e, t=DATA[e.i];
    const title=song?t.t:e.name;
    const sub=centre?(song?primary(t)+' · Credits ↗':'View credits ↗'):(song?primary(t):short(e));
    const face=song?'<span class="ww-cover">'+X.cover(e.i,centre?114:76)+'</span>':'';
    const label='<span class="ww-copy"><span>'+E(title)+'</span><small>'+E(sub)+'</small></span>';
    const attrs=' data-ww-node="'+kind+'" data-slot="'+j+'" class="ww-node ww-'+n.type+' ww-'+kind+'"';
    if(centre){
      const anchor=byPerson&&!focus.on.has(seed)?focus.on.keys().next().value:seed;
      const v=trackRef(DATA[anchor],anchor)+(byPerson?'~'+personKey:'');
      return '<a'+attrs+' data-go="dig" data-v="'+E(v)+'" href="'+E(pageUrl({t:'dig',v}))+'" aria-label="Credits for '+E(title)+'">'+face+label+'</a>';
    }
    return '<button type="button"'+attrs+(song?' data-row="'+e.i+'"':' data-person="'+E(e.key)+'"')+
      ' aria-label="Inspect '+E(title)+' · '+E(sub)+'" title="'+E(title)+' · '+E(sub)+'">'+face+label+'</button>';
  }
  function layout(){
    if(stop||!field.isConnected)return;
    const box=lines.getBoundingClientRect(), w=box.width, h=box.height;
    if(!w||!h)return;
    lines.setAttribute('viewBox','0 0 '+w+' '+h);
    function point(btn){
      const rect=(btn.querySelector('.ww-cover')||btn).getBoundingClientRect();
      return {x:rect.left+rect.width/2-box.left,y:rect.top+rect.height/2-box.top};
    }
    const c=point(q('.ww-hub'));
    let ink='';
    function line(a,z,k,active,fromHub){
      const mid=(a.x+z.x)/2;
      let d='M'+a.x+','+a.y+' C'+mid+','+a.y+' '+mid+','+z.y+' '+z.x+','+z.y;
      if(compact && fromHub){
        const x=12, turn=Math.min(z.y-12,a.y+43);
        d='M'+a.x+','+a.y+' C'+a.x+','+turn+' '+x+','+turn+' '+x+','+(turn+12)+
          ' L'+x+','+(z.y-10)+' Q'+x+','+z.y+' '+(x+10)+','+z.y+' H'+z.x;
      }
      ink+='<path data-branch="'+k+'" class="'+(active?'ww-on':'')+'" d="'+d+'"/>';
    }
    visible.forEach((a,j)=>{
      const root=q('.ww-arm[data-arm="'+j+'"]'), mid=point(root.querySelector('.ww-mid'));
      line(c,mid,j,st.chosen===j,true);
      if(a.end)line(mid,point(root.querySelector('.ww-end')),j,st.chosen===j,false);
    });
    // Highlight only the selected person's other verified links. On narrow
    // screens the dotted line travels in the gap between the two columns.
    for(const item of extras.slice(0,3)){
      const a=point(q('.ww-selected .ww-person'));
      const z=point(q('[data-arm="'+item.slot+'"] .ww-record'));
      let d;
      if(compact){
        const x=(w+17)/2;
        d='M'+a.x+','+a.y+' C'+x+','+a.y+' '+x+','+z.y+' '+z.x+','+z.y;
      }else if((a.x-w/2)*(z.x-w/2)>0){
        const x= Math.abs(a.x-w/2)>Math.abs(z.x-w/2)?a.x:z.x;
        d='M'+a.x+','+a.y+' C'+x+','+z.y+' '+z.x+','+a.y+' '+z.x+','+z.y;
      }else{
        const y=a.y+z.y<h?10:h-10;
        d='M'+a.x+','+a.y+' Q'+a.x+','+y+' '+(a.x+w/2)/2+','+y+' H'+(z.x+w/2)/2+
          ' Q'+z.x+','+y+' '+z.x+','+z.y;
      }
      ink+='<path class="ww-cross" d="'+d+'"/>';
    }
    lines.innerHTML=ink;
  }
  function queueLayout(){cancelAnimationFrame(frame);frame=requestAnimationFrame(layout);}
  function draw(){
    branches();
    shell.classList.toggle('ww-compact',compact);
    shell.classList.toggle('ww-empty',!visible.length);
    shell.classList.toggle('ww-single',visible.length===1);
    controls();
    q('.ww-nodes').style.setProperty('--ww-rows',Math.max(1,Math.ceil(visible.length/2)));
    q('.ww-nodes').innerHTML=node(hub,-1,'hub')+visible.map(({mid,end},j)=>
      '<div data-arm="'+j+'" class="ww-arm">'+node(mid,j,'mid')+(end?node(end,j,'end'):'')+'</div>').join('');
    show();
  }
  function sleeve(i){
    const t=DATA[i];
    return '<div class="ww-sleeve" data-sid="'+E(t.sid)+'">'+X.cover(i,56)+'<div class="ww-info"><b>'+X.track(i)+'</b>'+
      '<small>'+X.artist(i)+(yr(t)?' · '+yr(t):'')+(t.pc?' · '+plural(t.pc,'play'):'')+'</small></div>'+X.play(i)+X.pick(i)+'</div>';
  }
  const why=e=>e.name+' · '+short(e)+' · '+DATA[e.i].t;
  function evidence(e){
    const name=e.key===personKey?X.jump('dig',trackRef(DATA[e.i],e.i)+'~'+e.key,e.name):wikiToWeb(e.i,e.key,e.name);
    return '<div class="ww-proof" data-route-why="'+E(why(e))+'" data-credit="'+E(e.key)+'"><b>'+name+'</b>'+proof(e)+'</div>';
  }
  function shared(i){
    if(!DATA[seed]||i===seed)return '';
    const here=new Set(plOf(DATA[seed]).map(p=>p[0]));
    const playlist=plOf(DATA[i]).find(p=>p[0]&&here.has(p[0]));
    return playlist?'<p class="ww-together">With '+X.track(seed)+' on '+X.jump('playlist',playlist[0],playlist[0])+'</p>':'';
  }
  function tile(e,other){
    return '<div class="ww-card" data-route-why="'+E(why(e))+'">'+sleeve(e.i)+evidence(e)+(other?evidence(other):'')+
      shared(e.i)+'<div class="ww-jump">'+X.link('dig',e.i,'Full credits ↗')+
      wikiTrailLink(e.i,X,'Record trail')+X.link('surf',e.i,'Follow the music')+(DATA[e.i].al?X.record(e.i):'')+'</div></div>';
  }
  function spares({end,all}){
    if(visible.length!==1||!end||all.length<2)return '';
    const offset=all.findIndex(n=>id(n)===id(end));
    const list=all.slice(offset+1).concat(all.slice(0,offset)).slice(0,4);
    return '<div class="ww-spares"><span class="wk-kicker">'+(byPerson?'Other names on this record':'Other tracks on this branch')+'</span><div>'+
      list.map(n=>{
        const text=byPerson?n.e.name:DATA[n.e.i].t;
        return action('spare',(byPerson?'':X.cover(n.e.i,40))+'<span>'+E(text)+'<small>'+E(short(n.e))+'</small></span>',
          'ww-spare','data-option="'+all.indexOf(n)+'"');
      }).join('')+'</div></div>';
  }
  // This is the whole branch, not another random draw. The same eligibility
  // and source scopes as the graph apply, including the direct-only filter.
  function choices(arm){
    if(!arm.all.length)return '';
    const label=byPerson?'Names on '+DATA[arm.mid.e.i].t:'Other tracks with '+arm.mid.e.name;
    const count=arm.all.length;
    return '<details class="ww-options"'+(st.opened===id(arm.mid)?' open':'')+'><summary>'+E(label)+' · '+fmt(count)+'</summary>'+
      (count>6?'<input type="search" aria-label="Filter this connection" placeholder="Filter by name, title or role" autocomplete="off" value="'+E(st.term||'')+'">':'')+
      '<div class="ww-options-list"></div></details>';
  }
  function renderChoices(arm){
    const box=q('.ww-options');
    if(!box?.open)return;
    const needle=norm(st.term||''), matches=[];
    for(const n of arm.all){
      const e=n.e,t=DATA[e.i],title=byPerson?e.name:t.t;
      const desc=(byPerson?'':primary(t)+' · ')+short(e);
      if(needle&&!norm([title,desc,...e.parts.flatMap(p=>p.roles)].join(' ')).includes(needle))continue;
      matches.push({e,title,desc});
    }
    const limit=st.shown||8;
    q('.ww-options-list').innerHTML=matches.slice(0,limit).map(({e,title,desc})=>
      '<div class="ww-option" data-route-why="'+E(why(e))+'" data-nw-credit="'+E(e.key)+'" data-nw-partner="'+E(key(seed))+'">'+(byPerson?'':X.cover(e.i,40))+'<div>'+wikiToWeb(e.i,byPerson?e.key:'',title+' →')+
      '<small>'+E(desc)+'</small></div>'+(byPerson?'':X.play(e.i)+X.pick(e.i))+'</div>').join('')+
      (!matches.length?'<p>No matches on this connection.</p>':matches.length>limit?action('more','More choices · '+fmt(matches.length-limit)):'');
  }
  function resetChoices(){
    st.opened='';st.term='';st.shown=8;
  }
  function moreCredits(personNode){
    if(!personNode)return '';
    visible.forEach(({mid,end},slot)=>{
      if(slot===st.chosen)return;
      const node=byPerson?mid:end;
      if(!node)return;
      const e=rows[node.e.i].get(personNode.e.key);
      if(e&&allowed(e)){
        extras.push({slot,e});
        q('[data-arm="'+slot+'"] .ww-record').classList.add('ww-other');
      }
    });
    if(!extras.length)return '';
    return '<div class="ww-echo"><p>'+E(personNode.e.name)+' also has credits here</p>'+
      extras.map(({e})=>'<div data-route-why="'+E(why(e))+'">'+X.track(e.i)+proof(e)+
        action('jump','Centre here','wk-button','data-row="'+e.i+'"')+'</div>').join('')+'</div>';
  }
  function describe(arm){
    const lead=q('.ww-lead');
    lead.hidden=!arm;
    if(!arm)return;
    const e=arm.mid.e, t=DATA[e.i], ref=trackRef(t,e.i);
    const credit=X.jump('dig',ref+'~'+e.key,e.name);
    const track=a=>{
      const partner=a===e?other:e;
      return wikiToWeb(a.i,'',DATA[a.i].t,{credit:a.key,partner:partner?key(partner.i):'',why:why(a)});
    };
    const person=a=>wikiToWeb(a.i,a.key,a.name,{why:why(a)});

    // Name a shared writing credit only when both tracks explicitly have it.
    const other=byPerson?visible.map(v=>v.mid.e).find(a=>a.i!==e.i&&writer(a)&&primary(DATA[a.i])!==primary(t)):arm.end?.e;
    let summary;
    if(other&&writer(e)&&writer(other)){
      const first=byPerson?track(e):X.link('dig',e.i,t.t);
      summary=(byPerson?credit:person(e))+' has writing credits on '+first+' by '+E(primary(t))+
        ' and '+track(other)+' by '+E(primary(DATA[other.i]))+'.';
    }else{
      const a=byPerson?credit:person(e);
      const b=byPerson?track(e):X.link('dig',e.i,t.t);
      const roleText=front(e)&&!exact(e)?' is an artist on ':exact(e)?' is credited on ':' has a sleeve credit for ';
      summary=a+roleText+b;
      if(arm.end){
        const z=arm.end.e;
        if(byPerson)summary+='. Another credit here is '+person(z)+' ('+E(short(z))+')';
        else summary+='. Follow '+a+' to '+track(z)+' ('+E(short(z))+')';
      }
      summary+='.';
    }
    lead.dataset.routeWhy=why(e);
    lead.innerHTML='<p>'+summary+'</p><small>Choose a name or cover on the map to see the credits.</small>';
  }
  function show(){
    extras=[];
    host.querySelectorAll('.ww-other').forEach(n=>n.classList.remove('ww-other'));
    host.querySelectorAll('.ww-arm').forEach((arm,j)=>{
      arm.classList.toggle('ww-selected',j===st.chosen);
      arm.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(j===st.chosen)));
    });
    const picked=visible[st.chosen];
    describe(picked);
    if(!picked){
      onFocus?.(seed);
      q('.ww-detail').innerHTML='<p>'+(st.direct?'No track-level credits in this view. '+action('filter','Include sleeve credits'):
        'No further credits indexed for this selection.'+(DATA[seed]?' '+X.link('dig',seed,'Open Record Archaeology →'):''))+'</p>';
      queueLayout();return;
    }
    const {mid,end,all}=picked, e=mid.e;
    const personNode=byPerson?end:mid, recordNode=byPerson?mid:end;
    onFocus?.(byPerson?e.i:seed);
    const alt=all.some(n=>!visible.some(a=>a.end&&id(a.end)===id(n)));
    const doors=(personNode?action('person','Follow '+E(personNode.e.name)+' →','wk-button primary','data-route-why="'+E(why(personNode.e))+'"'):'')+
      (recordNode?action('record','Centre on '+E(DATA[recordNode.e.i].t),'wk-button','data-route-why="'+E(why(recordNode.e))+'"'):'')+
      (alt?action('another',byPerson?'Another name':'Another track'):'');
    q('.ww-detail').innerHTML='<div class="ww-path"><span class="wk-kicker">'+(visible.length>1?'Connection '+(st.chosen+1)+' / '+visible.length:'Credit details')+'</span>'+
      action('return','Back to map ↑','ww-back')+
      '<div class="ww-actions">'+doors+'</div></div>'+choices(picked)+'<div class="ww-facts">'+
      tile(e,byPerson?end?.e:null)+(!byPerson&&end?tile(end.e):'')+'</div>'+
      spares(picked)+moreCredits(personNode)+(!end?'<small class="ww-tip">'+(byPerson?'No other distinct credit on this branch.':'No other distinct track on this branch.')+'</small>':'');
    const picker=q('.ww-options');
    if(picker){
      picker.ontoggle=()=>{
        if(!picker.isConnected)return;
        if(!picker.open){resetChoices();return;}
        st.opened=id(mid);renderChoices(picked);
      };
      const search=picker.querySelector('input');
      if(search){
        search.oninput=()=>{st.term=search.value;st.shown=8;renderChoices(picked);};
        search.onkeydown=ev=>{
          if(ev.key==='Escape'){
            ev.preventDefault();ev.stopPropagation();
            if(search.value){search.value='';search.oninput();}
            else {picker.open=false;picker.querySelector('summary').focus();}
          }else if(ev.key==='Enter'){
            ev.preventDefault();q('.ww-option .nw-open')?.click();
          }
        };
      }
      if(picker.open)renderChoices(picked);
    }
    queueLayout();markPlaying();
  }
  function select(btn){
    if(st.chosen!==+btn.dataset.slot)resetChoices();
    st.chosen=+btn.dataset.slot;show();
    const detail=q('.ww-detail');
    const top=detail.getBoundingClientRect().top;
    if(compact||top>innerHeight-150){
      detail.scrollIntoView({block:'start'});
      if(btn.matches(':focus-visible'))q('.ww-path .ww-actions button')?.focus({preventScroll:true});
    }
  }
  function handle(ev){
    const btn=ev.target.closest('[data-ww],button[data-ww-node]');
    if(!btn||!host.contains(btn))return;
    if(btn.dataset.slot!=null){select(btn);return;}
    const which=btn.dataset.ww, a=visible[st.chosen];
    if(which==='more'){
      const at=st.shown||8;
      st.shown=at+8;renderChoices(a);
      host.querySelectorAll('.ww-option .nw-open')[at]?.focus();return;
    }
    if(['next','prev','filter'].includes(which))resetChoices();
    if(which==='return'){
      q('.ww-selected button')?.focus({preventScroll:true});
      field.scrollIntoView({block:'start'});return;
    }
    if(which==='person'){
      const e=(byPerson?a.end:a.mid).e;
      onPerson(e.key,e.i);return;
    }
    if(which==='jump'||which==='record'){
      const i=which==='jump'?+btn.dataset.row:(byPerson?a.mid:a.end).e.i;
      const credit=which==='jump'&&byPerson?a.end?.e.key:a.mid.e.key;
      onRecord(i,{credit,partner:seed===i?'':key(seed)});return;
    }
    if(which==='pick'){X.collect(shown);btn.textContent='Picked ✓';return;}
    if(which==='set'){X.open('studio',-1,{source:'route',route:shown.map(key)});return;}
    if(which==='filter'){st.direct=!st.direct;st.page=0;st.chosen=0;st.turns={};gather();}
    if(which==='next'||which==='prev'){
      const pages=Math.ceil(paths.length/limit());
      st.page=(st.page+pages+(which==='next'?1:-1))%pages;st.chosen=0;
    }
    if(which==='spare')st.turns[id(a.mid)]=id(a.all[+btn.dataset.option]);
    if(which==='another'){
      const free=a.all.filter(n=>!visible.some(v=>v!==a&&v.end&&id(v.end)===id(n)));
      const pos=free.findIndex(n=>a.end&&id(a.end)===id(n));
      if(!free.length)return;
      st.turns[id(a.mid)]=id(free[(pos+1)%free.length]);
    }
    draw();
    if(which==='spare'){
      q('.ww-selected .ww-end').focus({preventScroll:true});
      field.scrollIntoView({block:'nearest'});
    }else (q('[data-ww="'+which+'"]')||q('.ww-selected button'))?.focus({preventScroll:true});
  }
  function keys(e){
    const b=e.target.closest('button[data-ww-node]');
    if(!b||!/^Arrow(Left|Right|Up|Down)$/.test(e.key))return;
    e.preventDefault();e.stopPropagation();
    const all=Array.from(host.querySelectorAll('button[data-ww-node]'));
    // Move in the same physical direction as the arrow, including mirrored arms.
    const rect=b.getBoundingClientRect(), x=rect.x+rect.width/2, y=rect.y+rect.height/2;
    const horizontal=/Left|Right/.test(e.key), sign=/Left|Up/.test(e.key)?-1:1;
    const projected=all.map(button=>{
      const r=button.getBoundingClientRect(), dx=r.x+r.width/2-x, dy=r.y+r.height/2-y;
      const along=sign*(horizontal?dx:dy), across=Math.abs(horizontal?dy:dx);
      return {button,along,rank:along+across*3};
    }).filter(a=>a.along>16).sort((a,b)=>a.rank-b.rank);
    const next=projected[0]?.button;
    if(next){if(st.chosen!==+next.dataset.slot)resetChoices();next.focus();st.chosen=+next.dataset.slot;show();}
  }
  host.addEventListener('click',handle);host.addEventListener('keydown',keys);
  gather();draw();
  const resize=new ResizeObserver(()=>{
    const narrow=host.clientWidth<800;
    if(narrow!==compact){
      const slot=st.page*limit()+st.chosen;
      compact=narrow;st.size=limit();st.page=Math.floor(slot/limit());st.chosen=slot%limit();draw();
    }else queueLayout();
  });
  resize.observe(field);
  doc.fonts?.ready.then(()=>{if(!stop)queueLayout();});
  return ()=>{stop=true;cancelAnimationFrame(frame);resize.disconnect();host.removeEventListener('click',handle);host.removeEventListener('keydown',keys);};
}
