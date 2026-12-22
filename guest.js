/* Guest layer — focused landing with The Selector as hero, plus owner mode.
   Source of truth: guest.js, injected by patch-guest.py as <script id="guest-js">.
   Owner mode: visit ?owner once (persists in localStorage); ?guest to switch back.
   Guests land on a decluttered view (body.guest-focus): Selector hero, two quiet
   secondary routes, NEW IN + ON REPEAT shelves, and an "Explore the full archive"
   reveal. Owners see the normal site. Styling lives in design-pass.css.
   NB: query params not hashes — the router strips unknown hashes before bottom
   scripts parse (same lesson as gigs find-route). */
(function(){
  function isOwner(){try{return localStorage.getItem('dj_owner')==='1'}catch(e){return true}}
  function setOwner(on){try{on?localStorage.setItem('dj_owner','1'):localStorage.removeItem('dj_owner')}catch(e){}}

  /* ?owner / ?guest switches */
  var params=new URLSearchParams(location.search);
  if(params.has('owner')){setOwner(true);history.replaceState(null,'',location.pathname+location.hash)}
  else if(params.has('guest')){setOwner(false);history.replaceState(null,'',location.pathname+location.hash)}
  if(isOwner())document.body.classList.add('owner');

  /* Retire the old #intro tour modal for guests and first visits alike */
  try{localStorage.setItem('dj-archive-seen','1')}catch(e){}
  var oi=document.getElementById('intro');if(oi)oi.style.display='none';

  /* Gate the quick-tag editor (pencil + right-click) behind owner mode */
  var _oqt=window.openQuickTag;
  if(_oqt)window.openQuickTag=function(){if(isOwner())return _oqt.apply(this,arguments)};

  if(isOwner()&&!/[?&]discover(?:[=&]|$)/.test(location.search))return;   /* owners get the normal site — everything below is guest-only, unless they ask for Discover */

  /* ---------- helpers ---------- */
  function E(s){return (typeof esc==='function')?esc(s):String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function primary(a){return (a||'').split(';')[0].trim()}
  function fmtDa(da){if(!da)return'';var mn=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return mn[(da%100)-1]+' ’'+String(Math.floor(da/100)).slice(2)}
  function crateColor(t){var c=(t.c||[])[0];return (window.CC&&CC[c])||'#e8a040'}

  /* ---------- shelf data: group records (artist+album) from baked fields ---------- */
  var _vinylRecords=/*__VINYL_RECORDS__*/[];
  function ownedRecordGroups(){
    var bySid={},byName={};
    DATA.forEach(function(t,i){
      if(!bySid[t.sid])bySid[t.sid]={t:t,i:i};
      byName[t.a+'|'+t.t]={t:t,i:i};
    });
    return _vinylRecords.map(function(record){
      var g={tracks:[],da:record.da,added:record.added,idx:0,p1:0,pc:0,vy:1,ids:{},uc:0,record:record,va:record.a==='Various Artists'};
      record.tracks.forEach(function(ref){
        var row=bySid[ref.sid]||byName[ref.a+'|'+ref.t];
        if(!row||g.ids[row.t.sid])return;
        g.ids[row.t.sid]=1;g.tracks.push(row.t);g.uc++;
        g.idx=Math.max(g.idx,row.i);g.p1+=row.t.p1||0;g.pc+=row.t.pc||0;
      });
      return g;
    }).filter(function(g){return g.tracks.length===g.record.tracks.length});
  }
  function groupRecords(){
    var groups={};
    DATA.forEach(function(t,i){
      var k=(primary(t.a)+'|'+(t.al||'').trim()).toLowerCase();
      var g=groups[k]||(groups[k]={tracks:[],da:0,idx:0,p1:0,pc:0,vy:0,ids:{},uc:0});
      g.tracks.push(t);
      if((t.da||0)>g.da)g.da=t.da;
      if(i>g.idx)g.idx=i;
      var sid=t.sid||('row:'+i);
      if(!g.ids[sid]){g.ids[sid]=1;g.uc++;g.p1+=(t.p1||0);g.pc+=(t.pc||0)}
      if(t.vy)g.vy=1;
    });
    return Object.keys(groups).map(function(k){return groups[k]});
  }
  function rep(g,scoreFn){
    var best=null,bs=-1;
    g.tracks.forEach(function(t){
      var s=(scoreFn?scoreFn(t):0)+((t.sid||'').length===22?1000:0);
      if(s>bs){bs=s;best=t}
    });
    return best;
  }
  function playAttr(t){
    if((t.sid||'').length===22)return 'onclick="playPreview(\''+t.sid+'\',this)"';
    /* not on Spotify (matcher-confirmed) — YouTube search, same as the table's red buttons */
    var q=encodeURIComponent(primary(t.a)+' '+t.t).replace(/'/g,'%27');
    return 'onclick="window.open(\'https://www.youtube.com/results?search_query='+q+'\',\'_blank\')"';
  }
  /* hand-tuned crops for covers whose subject drowns at card size (framed photos,
     minimal art) — zoom + position into the interesting region. Key: artist|album. */
  var ART_TWEAKS={
    'kendrick lamar|gnx':{s:'175%',p:'12% 96%'},              /* car + Kendrick, bottom-left */
    'lynda dawn|at first light':{s:'152%',p:'50% 42%'},       /* crop off the white frame */
    'lynda dawn|fonk street':{s:'152%',p:'50% 42%'}           /* same framed artwork */
  };
  function card(g,meta){
    var t=rep(g,function(t){return t.p1||0});
    var sid=(t.sid||'').length===22?t.sid:'';
    var cc=crateColor(t);
    var albumName=(g.record?g.record.al:(t.al||'')).trim();
    /* Three or more archived tracks means Ben is treating this as an album, so
       prefer its album sleeve over whichever launch single supplied the track id. */
    var useAlbumArt=!!albumName&&g.uc>=3;
    var artKey=useAlbumArt?'alb:'+primary(t.a).toLowerCase()+'|'+albumName.toLowerCase():(sid||primary(t.a)+' '+(t.al||t.t));
    var artQuery=primary(t.a)+' '+(useAlbumArt?albumName:(t.al||t.t));
    var tw=ART_TWEAKS[(primary(t.a).split(',')[0].trim()+'|'+(t.al||'').trim()).toLowerCase()];
    var twCss=tw?';background-size:'+tw.s+';background-position:'+tw.p:'';
    var artist=primary(g.record?g.record.a:t.a),title=g.record?g.record.al:(t.al||t.t),metaText=meta(g,t);
    /* a V/A comp reads like the record, not like whichever track got played
       most — the sleeve line says Various Artists, the album title leads */
    if(g.va){artist='Various Artists';artQuery=albumName;artKey='alb:va|'+albumName.toLowerCase()}
    if(g.record)artKey='discogs:'+g.record.did;
    /* Listening evidence belongs in the opened record view, not under every
       sleeve. Keep the rack visual and fast to scan. */
    var rackMeta=metaText.replace(/\s*·\s*\d+\s+plays?\s*$/i,'');
    return '<div class="gh-card" role="button" tabindex="0" aria-label="View '+E(artist)+' — '+E(title)+'"'
      +' data-sid="'+E(sid)+'" data-did="'+E(g.record?g.record.did:(t.did||''))+'"'
      +' data-artist="'+E(artist)+'" data-album="'+E(title)+'"'
      +' data-crate="'+E((t.c||[])[0]||'')+'" data-crates="'+E((t.c||[]).join('|'))+'" data-vibe="'+E(t.vb||'')+'"'
      +' data-meta="'+E(metaText)+'"'+(g.rotation?' data-rank="'+g.rotation.rank+'"':'')+'>'
      +'<div class="gh-card-art"'+(sid?' data-art-sid="'+sid+'"':'')+(useAlbumArt?' data-art-album="1"':'')
      +(g.record?' data-art-did="'+E(g.record.did)+'"':'')
      +' data-art-key="'+E(artKey)+'"'
      /* a ranked record must not drop out because a sleeve lookup failed */
      +(g.rotation&&g.record?' data-art-alt="'+E('alb:'+artist.toLowerCase()+'|'+title.toLowerCase())+'"':'')
      +' data-art-q="'+E(artQuery)+'" style="background-image:linear-gradient(150deg,'+cc+'55,'+cc+'14 75%)'+twCss+'">'
      +'<span class="gh-card-albtxt">'+E(title)+'</span>'
      +'<span class="gh-card-play" '+playAttr(t)+' title="Play">▶︎</span>'
      +(g.vy?'<span class="gh-card-vinyl">VINYL</span>':'')
      +'</div>'
      +'<div class="gh-card-a">'+E(artist)+'</div>'
      +'<div class="gh-card-al">'+E(title)+'</div>'
      +'<div class="gh-card-meta">'+rackMeta+'</div>'
      +'</div>';
  }
  /* real sleeves: Spotify oEmbed first (CORS-open, no auth), iTunes Search as the
     fallback for records not on Spotify (JSONP — iTunes sends no CORS headers).
     The text-led card underneath stays when both miss. Discogs is a dead end:
     anonymous API responses carry no images. */
  var _bakedArt=/*__GUEST_ART__*/{};
  var _artCache={};try{_artCache=JSON.parse(localStorage.getItem('gh_art_cache')||'{}')}catch(e){}
  if(!_artCache||typeof _artCache!=='object'||Array.isArray(_artCache))_artCache={};
  var _artCacheT=null;
  function cacheArt(key,url){
    _artCache[key]=url;
    clearTimeout(_artCacheT);
    _artCacheT=setTimeout(function(){try{
      var keys=Object.keys(_artCache);
      if(keys.length>600)keys.slice(0,keys.length-600).forEach(function(k){delete _artCache[k]});
      localStorage.setItem('gh_art_cache',JSON.stringify(_artCache));
    }catch(e){}},400);
  }
  function setArt(el,url){
    el.style.backgroundImage='url("'+url+'")';
    // The inline gradient shorthand resets background sizing: fit the sleeve.
    if(!el.style.backgroundSize||el.style.backgroundSize==='auto')el.style.backgroundSize='cover';
    if(!el.style.backgroundPosition||el.style.backgroundPosition==='0% 0%')el.style.backgroundPosition='center';
    el.classList.add('has-art');
  }
  var _artRequest=0;
  function itunesArt(el){
    var q=el.dataset.artQ;if(!q)return Promise.resolve(false);
    return new Promise(function(res){
      var cb='_itArt'+(++_artRequest),s=document.createElement('script'),done=false;
      function finish(found){
        if(done)return;
        done=true;clearTimeout(timer);s.onerror=null;s.remove();delete window[cb];res(found);
      }
      // A stalled lookup must not permanently occupy one of the eight workers.
      var timer=setTimeout(function(){finish(false)},7000);
      window[cb]=function(d){
        var found=false;
        try{var r=d&&d.results&&d.results[0];
          if(r&&r.artworkUrl100){var u=r.artworkUrl100.replace('100x100bb','400x400bb');setArt(el,u);cacheArt(el.dataset.artKey||q,u);found=true}
        }finally{finish(found)}
      };
      s.src='https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&entity=album&limit=1&callback='+cb;
      s.onerror=function(){finish(false)};
      document.head.appendChild(s);
    });
  }
  function spotifyArt(el){
    if(!el.dataset.artSid)return Promise.resolve(false);
    return fetch('https://open.spotify.com/oembed?url=https://open.spotify.com/track/'+el.dataset.artSid,{signal:AbortSignal.timeout(7000)})
      .then(function(r){return r.ok?r.json():null})
      .then(function(j){if(j&&j.thumbnail_url){setArt(el,j.thumbnail_url);cacheArt(el.dataset.artKey,j.thumbnail_url);return true}return false})
      .catch(function(){return false});
  }
  function dropArtlessVinyl(el){
    /* Ben's rule: a vinyl record earns a rack slot only with its real sleeve —
       a text-led placeholder next to actual artwork cheapens the shelf. Ditch
       the card when both art sources miss. */
    if(el.classList.contains('has-art'))return;
    var card=el.closest('.gh-card');
    if(card&&card.querySelector('.gh-card-vinyl'))card.remove();
  }
  function fetchArt(el){
    if(el.dataset.artDone)return Promise.resolve();el.dataset.artDone='1';
    if(el.dataset.artDid){
      var owned=_vinylRecords.find(function(r){return r.did===el.dataset.artDid});
      if(owned&&owned.art){setArt(el,owned.art);return Promise.resolve()}
    }
    var key=el.dataset.artKey;
    if(key&&_bakedArt[key]){setArt(el,_bakedArt[key]);return Promise.resolve()}
    if(key&&_artCache[key]){setArt(el,_artCache[key]);return Promise.resolve()}
    var alt=el.dataset.artAlt;
    if(alt&&_bakedArt[alt]){setArt(el,_bakedArt[alt]);return Promise.resolve()}
    /* albums: look the ALBUM up by name first — the most-played track's Spotify id
       often points at a pre-album SINGLE release wearing the wrong sleeve */
    if(el.dataset.artAlbum)return itunesArt(el).then(function(f){if(!f)return spotifyArt(el)}).then(function(){dropArtlessVinyl(el)});
    return spotifyArt(el).then(function(f){if(!f)return itunesArt(el)}).then(function(){dropArtlessVinyl(el)});
  }
  /* One controlled queue: a burst of concurrent iTunes JSONP calls gets throttled
     and leaves blank sleeves. Eight workers are quick without flooding it. Shelves
     approaching the viewport move their first ten covers to the head of the queue. */
  var _artQueue=[],_artActive=0,ART_WORKERS=8;
  function pumpArt(){
    while(_artActive<ART_WORKERS&&_artQueue.length){
      var el=_artQueue.shift();
      delete el.dataset.artQueued;
      _artActive++;
      fetchArt(el).then(artDone,artDone);
    }
    function artDone(){_artActive--;pumpArt()}
  }
  function queueArt(el,urgent){
    if(el.dataset.artDone)return;
    if(el.dataset.artQueued){
      if(urgent){
        var i=_artQueue.indexOf(el);
        if(i>0){_artQueue.splice(i,1);_artQueue.unshift(el)}
      }
      return;
    }
    el.dataset.artQueued='1';
    if(urgent)_artQueue.unshift(el);else _artQueue.push(el);
  }
  function loadSleeves(root){
    var priority=[],rest=[],fronts=[];
    var shelves=[].slice.call(root.querySelectorAll('.gh-shelf'));
    if(shelves.length){
      shelves.forEach(function(shelf){
        var els=[].slice.call(shelf.querySelectorAll('.gh-card-art'));
        fronts.push(els.slice(0,10));
        rest=rest.concat(els.slice(10));
      });
      /* Round-robin the front cards so no lower shelf sits at the back of the queue. */
      for(var i=0;i<10;i++)fronts.forEach(function(run){if(run[i])priority.push(run[i])});
      if('IntersectionObserver'in window){
        var io=new IntersectionObserver(function(entries){
          entries.forEach(function(entry){
            if(!entry.isIntersecting)return;
            var run=[].slice.call(entry.target.querySelectorAll('.gh-card-art'),0,10);
            /* Reverse because urgent items are unshifted: card one stays first. */
            run.reverse().forEach(function(el){queueArt(el,true)});
            pumpArt();
            io.unobserve(entry.target);
          });
        },{root:document.querySelector('.main-area'),rootMargin:'650px 0px'});
        shelves.forEach(function(shelf){io.observe(shelf)});
      }
    }else{
      priority=[].slice.call(root.querySelectorAll('.gh-card-art'));
    }
    priority.concat(rest).forEach(function(el){queueArt(el,false)});
    pumpArt();
  }
  /* shelves only show records with a real Spotify link — unmatched comps and
     white labels get corrupt links and wrong fallback art, so they stay off */
  function hasSpotify(g){return (rep(g,function(t){return t.p1||0}).sid||'').length===22}
  /* one card per artist per shelf — an artist's run of singles shouldn't take
     multiple slots (the Okonski rule); list must already be sorted best-first.
     Key on the first artist before ';' AND ',' — playlist imports join
     collaborators with commas ("Okonski, Cochemea" vs "Okonski, Rachel Kitchlew"). */
  function artistKey(g){
    if(g.record)return g.va?'va:'+g.record.did:primary(g.record.a).split(',')[0].trim().toLowerCase();
    return primary(rep(g,function(t){return t.p1||0}).a).split(',')[0].trim().toLowerCase();
  }
  /* A record can live in several factual shelves, but most of the guest homepage
     should only show it once. Shelves claim records in display order while retaining
     the full depth of choice inside each rack. The two Heavy rotation racks pass
     keepClaimed: buying a record must not take it out of the ranking (Ben, 21 Dec 2026). */
  var _shelfSeen={};
  function recordKey(g){
    if(g.record)return primary(g.record.a).toLowerCase()+'|'+g.record.al.trim().toLowerCase();
    var t=rep(g,function(t){return t.p1||0});
    return primary(t.a).toLowerCase()+'|'+String(t.al||t.t).trim().toLowerCase();
  }
  function takeUnseen(gs,limit,keepClaimed){
    var out=[];
    for(var i=0;i<gs.length&&out.length<limit;i++){
      var k=recordKey(gs[i]);
      var album=(rep(gs[i]).al||'').trim().toLowerCase();
      if(SHELF_RECORD_EXCLUDE[k]||SHELF_ALBUM_EXCLUDE[album]||(_shelfSeen[k]&&!keepClaimed))continue;
      _shelfSeen[k]=1;out.push(gs[i]);
    }
    return out;
  }
  /* never on the racks, whatever the play counts say */
  var SHELF_EXCLUDE={'everton f.c.':1,'everton':1};
  /* hand-pinned RECORDS — first within their archive month in New in, in this
     order, whatever the play counts, release year or date window say; stay put until unpinned.
     Key = first artist|album, lowercase (same shape as SHELF_RECORD_EXCLUDE). */
  var SHELF_PIN=[
    'orchestra mambo international|¡apúntalo!',
    'hnny|fyra',
    'john roseboro|va va voom',
    'liana flores|and so it goes...',
    'erykah badu|before the world blows',
    'patchwork inc.|more patchwork'
  ];
  function pinKey(g){
    var t=rep(g,function(t){return t.p1||0});
    return artistKey(g)+'|'+String(t.al||t.t).trim().toLowerCase();
  }
  var SHELF_RECORD_EXCLUDE={'gary barlow|paddington bear (from “the adventures of paddington”)':1};
  /* The Cuban boxset is already represented by the DJ Koco override card. */
  var SHELF_ALBUM_EXCLUDE={'cuban 45s (dj mix)':1};
  function onePerArtist(gs){
    var seen={};
    return gs.filter(function(g){
      var a=artistKey(g);
      if(SHELF_EXCLUDE[a]||seen[a])return false;seen[a]=1;return true;
    });
  }
  /* rank by the ARTIST's pooled plays across everything of theirs in the rack —
     an artist whose plays are spread over several singles (Curió Curió) shouldn't
     sink below one-record artists. Their single card is still their best record. */
  function sortByArtistPlays(gs,playsOf){
    var totals={};
    gs.forEach(function(g){var k=artistKey(g);totals[k]=(totals[k]||0)+playsOf(g)});
    gs.sort(function(a,b){
      return (totals[artistKey(b)]-totals[artistKey(a)])||(playsOf(b)-playsOf(a))||(b.idx-a.idx);
    });
    return gs;
  }
  function newReleasesShelf(groups=groupRecords()){
    /* brand-new MUSIC: this year's releases added in the archive's last three months,
       newest archive month first, then pinned records and listening rank.
       (Archive stores release year only, so "past 90 days" = this year's releases.) */
    var yr=new Date().getFullYear();
    var maxDa=0;DATA.forEach(function(t){if((t.da||0)>maxDa)maxDa=t.da});
    /* rack window: this month + two before (~90 days) */
    var m=Math.floor(maxDa/100)*12+(maxDa%100)-1-2;
    var prevDa=Math.floor(m/12)*100+(m%12)+1;
    /* rank on the artist's plays across ALL their releases this year, not just the
       rack window — Curió Curió's played April singles should lift their July ones */
    var yearGs=groups.filter(function(g){
      return !g.vy&&hasSpotify(g)&&g.tracks.some(function(t){return (parseInt(t.r)||0)>=yr});
    });
    var yearTotals={};
    yearGs.forEach(function(g){var k=artistKey(g);yearTotals[k]=(yearTotals[k]||0)+g.pc});
    var gs=yearGs.filter(function(g){return g.da>=prevDa});
    gs.sort(function(a,b){
      return (yearTotals[artistKey(b)]-yearTotals[artistKey(a)])||(b.pc-a.pc)||(b.idx-a.idx);
    });
    gs=onePerArtist(gs);
    /* pinned records go to the front, in list order, from the whole archive —
       and are exempt from the one-per-artist rule the rest of the rack obeys */
    if(SHELF_PIN.length){
      var byKey={};groups.forEach(function(g){byKey[pinKey(g)]=g});
      var pinned=SHELF_PIN.map(function(k){return byKey[k]})
        .filter(function(g){return g&&hasSpotify(g)});
      var pinnedArtists={};pinned.forEach(function(g){pinnedArtists[artistKey(g)]=1});
      gs=pinned.concat(gs.filter(function(g){return !pinnedArtists[artistKey(g)]}));
    }
    /* Keep the selected records fixed; sort only their display order by month.
       Stable sorting retains pins and listening rank within each month. */
    return takeUnseen(gs,50).sort(function(a,b){return b.da-a.da}).map(function(g){
      return card(g,function(g,t){return (t.r?t.r+' · ':'')+'archived '+fmtDa(g.da)});
    }).join('');
  }
  function unearthedShelf(groups=groupRecords()){
    /* The second-hand bin: older records dug up in the current archive month and
       two before it. Broad enough to keep 50 choices without pretending they are
       all from this week. */
    var yr=new Date().getFullYear();
    var maxDa=0;DATA.forEach(function(t){if((t.da||0)>maxDa)maxDa=t.da});
    var m=Math.floor(maxDa/100)*12+(maxDa%100)-1-2;
    var cutoffDa=Math.floor(m/12)*100+(m%12)+1;
    var gs=groups.filter(function(g){
      return g.da>=cutoffDa&&!g.vy&&hasSpotify(g)&&g.tracks.every(function(t){return (parseInt(t.r)||0)<yr});
    });
    /* New imports have no listening history yet; put fresh discoveries first. */
    gs.sort(function(a,b){return (b.da-a.da)||(b.idx-a.idx)||(b.p1-a.p1)||(b.pc-a.pc)});
    gs=onePerArtist(gs);
    return takeUnseen(gs,50).map(function(g){
      return card(g,function(g,t){return (t.r?t.r+' · ':'')+'dug up '+fmtDa(g.da)+(g.p1?' · '+g.p1+(g.p1===1?' play':' plays'):'')});
    }).join('');
  }
  /* hand-curated shelf entries for records that live off-Spotify (Bandcamp etc.)
     — art + link maintained by hand, Ben's call per record */
  var VINYL_OVERRIDES=[
    {a:'The Illusions & Nathan Haines',al:'Find Your Way',r:2026,da:202607,
     art:'https://f4.bcbits.com/img/a3484678180_5.jpg',
     url:'https://theillusionsband.bandcamp.com/album/find-your-way',tag:'BANDCAMP'},
    /* the 45s box is on the shelf as DJ Koco's continuous mix of it — Ben's
       call: the mix is the record's face, not one loose track */
    {a:'Mr Bongo x DJ Koco',al:'Cuban Boxset · Cuban 45s Mix',r:2026,da:202604,
     art:'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e026d21a59a1cf727fc41814ee0',
     url:'https://open.spotify.com/album/1jMAt3KSjlvIgkvWovGGAC',tag:'VINYL'}
  ];
  function overrideCard(o){
    return '<div class="gh-card" role="button" tabindex="0" aria-label="View '+E(o.a)+' — '+E(o.al)+'"'
      +' data-artist="'+E(o.a)+'" data-album="'+E(o.al)+'" data-meta="'+o.r+' · added '+fmtDa(o.da)+'"'
      +' data-url="'+E(o.url)+'" data-service="'+E(o.tag||'Bandcamp')+'" data-crate="Vinyl" data-crates="Vinyl">'
      +'<div class="gh-card-art has-art" style="background-image:url(\''+o.art+'\')">'
      +'<span class="gh-card-play" onclick="window.open(\''+o.url+'\',\'_blank\')" title="Open on '+(o.tag||'Bandcamp')+'">▶︎</span>'
      +'<span class="gh-card-vinyl">'+(o.tag||'VINYL')+'</span>'
      +'</div>'
      +'<div class="gh-card-a">'+E(o.a)+'</div>'
      +'<div class="gh-card-al">'+E(o.al)+'</div>'
      +'<div class="gh-card-meta">'+o.r+' · added '+fmtDa(o.da)+'</div>'
      +'</div>';
  }
  /* 2-track 12"s allowed onto the vinyl shelf despite the albums-only rule —
     keyed by Discogs release id. Ben asks by name; add ids here. */
  var VINYL_PIN={'37291038':1}; // Ron Trent — Electric Jungle
  function vinylShelfGroups(groups=groupRecords()){
    /* artist|album grouping shatters a various-artists comp (Ariwa Sounds)
       into one-track fragments that can never clear the 4-track bar — so on
       top of the normal groups, synthesize ONE group per Discogs release for
       true V/A comps. Guards: majority-album only (comp cuts merge onto rows
       that keep their own album name — the Johnny Clarke case), and skip when
       any single artist holds 4+ of the tracks (the artist-group already
       carries that record; avoids double cards). */
    /* taste vetoes — Ben's calls, by Discogs release id. Squidgy rule of thumb:
       a new release with real artwork earns a slot (Electric Jungle); reissue
       singles and scrappy-looking comps don't. */
    var SHELF_COMP_EXCLUDE={
      '13927173':1,  // Fonda Rae / Classic Tracks white-label comp — "looks crap"
      '33024036':1,  // Fania Latin Sound of NY 45 — single reissue
      '37068723':1}; // Cuban Boxset — represented by the VINYL_OVERRIDES mix card instead
    var managed={};_vinylRecords.forEach(function(r){managed[r.did]=1});
    /* A compilation purchase owns its tracks, not each track's original album.
       Keep legacy groups only when they also have independent vinyl ownership. */
    var gs=groups.filter(function(g){
      return !g.tracks.some(function(t){return t.vy&&managed[t.did]})||
        g.tracks.some(function(t){return t.vy&&!managed[t.did]});
    });
    var byDid={};
    DATA.forEach(function(t,i){
      if(!t.vy||!t.did||SHELF_COMP_EXCLUDE[t.did]||managed[t.did])return;
      (byDid[t.did]=byDid[t.did]||[]).push({t:t,i:i});
    });
    Object.keys(byDid).forEach(function(did){
      var rows=byDid[did],counts={};
      rows.forEach(function(r){var a=(r.t.al||'').trim().toLowerCase();counts[a]=(counts[a]||0)+1});
      var modal=Object.keys(counts).sort(function(a,b){return counts[b]-counts[a]})[0];
      var core=rows.filter(function(r){return (r.t.al||'').trim().toLowerCase()===modal});
      var perArtist={},maxPer=0;
      core.forEach(function(r){var a=primary(r.t.a).toLowerCase();
        perArtist[a]=(perArtist[a]||0)+1;if(perArtist[a]>maxPer)maxPer=perArtist[a]});
      if(core.length<4||Object.keys(perArtist).length<3||maxPer>=4)return;
      var g={tracks:[],da:0,idx:0,p1:0,pc:0,vy:1,ids:{},uc:0,va:1};
      core.forEach(function(r){var t=r.t;g.tracks.push(t);
        if((t.da||0)>g.da)g.da=t.da;
        if(r.i>g.idx)g.idx=r.i;
        var sid=t.sid||('row:'+r.i);
        if(!g.ids[sid]){g.ids[sid]=1;g.uc++;g.p1+=(t.p1||0);g.pc+=(t.pc||0)}});
      gs.push(g);
    });
    return gs.concat(ownedRecordGroups().filter(function(g){return !SHELF_COMP_EXCLUDE[g.record.did]}));
  }
  function freshVinylShelf(groups=groupRecords()){
    /* albums and EPs only (4+ tracks, or VINYL_PIN), bought THIS year — 45s make loose, one-song cards */
    var thisYr=new Date().getFullYear()*100+1;
    var gs=vinylShelfGroups(groups).filter(function(g){
      return g.da>=thisYr&&g.vy&&hasSpotify(g)&&(!g.record||g.record.art)&&
        (g.tracks.length>=4||g.tracks.some(function(t){return VINYL_PIN[t.did]}));
    });
    gs.sort(function(a,b){return (b.da-a.da)||String(b.added||'').localeCompare(String(a.added||''))||(b.idx-a.idx)});
    gs=onePerArtist(gs);
    /* overrides slot into the date order like any other record — latest
       additions first across the whole rack, not pinned to the front */
    var items=takeUnseen(gs,25-VINYL_OVERRIDES.length).map(function(g){
      return {da:g.da||0,html:card(g,function(g,t){var r=g.record?g.record.r:t.r;return (r?r+' · ':'')+'added '+fmtDa(g.da)})};
    });
    VINYL_OVERRIDES.forEach(function(o){items.push({da:o.da||0,html:overrideCard(o)})});
    items.sort(function(a,b){return b.da-a.da});
    return items.map(function(x){return x.html}).join('');
  }
  /* Listening and shelving have different jobs. Build the charts once per
     catalogue, before any shelf reserves artwork. No plays come from ownership. */
  var _rotationEvidence=/*__ROTATION_EVIDENCE__*/{};
  function rotationName(v){
    return String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[’‘]/g,"'").toLowerCase();
  }
  function rotationAllowed(t){
    var a=rotationName(primary(t.a)),s=rotationName(t.t);
    return !SHELF_EXCLUDE[a]&&!/^everton f\.c\./.test(a)&&!s.includes('paddington bear')&&
      !(a==='daft punk'&&(s==='one more time'||s==='around the world'))&&
      !(a==='bill withers'&&s==='lovely day - studio rio version'&&+t.lp>=202301);
  }
  function rotationCatalogue(data,evidence){
    var seen=new Map(), albums=new Map(), ignore=new Set();
    function key(t){return rotationName(primary(t.a))+'|'+rotationName(t.al||t.t)}
    data.forEach(function(t,i){
      var id=t.sid||('row:'+i);
      if(!rotationAllowed(t)){ignore.add(id);return}
      if(!(+t.p1||+t.p2||+t.pc))return;
      var k=key(t), items=albums.get(k);
      if(!items)albums.set(k,items=new Set());
      items.add(id);
      var r=seen.get(id);
      if(!r){r={id:id,i:i,t:t,p1:0,p2:0,pc:0,credits:t,variants:[]};seen.set(id,r)}
      r.variants.push(i);
      ['p1','p2','pc'].forEach(function(w){r[w]=Math.max(r[w],+t[w]||0)});
      if(t.a.split(';').length>r.credits.a.split(';').length)r.credits=t;
    });
    var rows=[];
    seen.forEach(function(r,id){
      if(ignore.has(id))return;
      var match=evidence[id], size=-1;
      r.variants.forEach(function(i){
        var x=data[i], score=albums.get(key(x)).size;
        if(match&&rotationName(x.al)===rotationName(match[1]))score+=100000;
        if(score>size){size=score;r.i=i;r.t=x}
      });
      var t=r.t;
      r.artist=(match?match[0]:primary(t.a)).replace(/\s+\(\d+\)$/,'');
      r.album=(match?match[1]:t.al||t.t).trim();
      r.year=+(match&&match[2])||+t.r||0;
      r.did=match?String(match[3]):'';
      r.key=rotationName(r.artist)+'|'+rotationName(r.album);
      r.people=new Map();
      String(r.credits.a).split(';').forEach(function(n){
        n=n.trim();if(n&&rotationName(n)!=='various artists')r.people.set(rotationName(n),n);
      });
      if(SHELF_RECORD_EXCLUDE[r.key]||SHELF_ALBUM_EXCLUDE[rotationName(r.album)])return;
      r.membership=!!match && rotationName(t.al)!==rotationName(r.album);
      rows.push(r);
    });
    return rows;
  }
  function rotationTable(rows,period){
    var records=new Map(), artists=new Map(), tracks=[],year=new Date().getFullYear(),decade=Math.floor(year/10)*10;
    function add(map,k,name,by,item){
      var g=map.get(k);
      if(!g){g={key:k,name:name,by:by,total:0,items:[]};map.set(k,g)}
      g.total+=item.plays;g.items.push(item);
    }
    rows.forEach(function(r){
      if(period==='decade'&&!(r.year>=decade&&r.year<=year))return;
      var plays=period==='recent'?r.p1:period==='previous'?Math.max(0,r.p2-r.p1):r.pc;
      if(!plays)return;
      var item={r:r,plays:plays};
      add(records,r.key,r.album,r.artist,item);
      r.people.forEach(function(n,k){add(artists,k,n,'',item)});
      tracks.push({key:r.id,name:r.t.t,by:Array.from(r.people.values()).join(', '),total:plays,items:[item]});
    });
    function ranked(arr){
      arr.sort(function(a,b){return b.total-a.total||a.name.localeCompare(b.name,'en')||a.by.localeCompare(b.by,'en')});
      arr.forEach(function(g,i){
        g.items.sort(function(a,b){return b.plays-a.plays});
        g.rank=i&&arr[i-1].total===g.total?arr[i-1].rank:i+1;
      });
      return arr;
    }
    return {records:ranked(Array.from(records.values())),artists:ranked(Array.from(artists.values())),tracks:ranked(tracks)};
  }
  /* Only the sleeve strip applies the one-artist limit. The two yearly racks show
     the real order, whatever New in and Just bought already hold; the shuffled long
     view (This decade, Ever) still gives way to the racks above it.
     A verified release may contain Spotify tracks filed under their singles. */
  function rotationShelf(table,shuffle){
    var gs=[];
    table.records.forEach(function(row){
      if(row.total<3)return;
      var tracks=row.items.map(function(item){return item.r.t});
      var lead=row.items[0].r;
      var release=row.items.find(function(item){return item.r.did});
      var g={tracks:tracks,p1:row.total,pc:row.total,uc:tracks.length,vy:tracks.some(function(t){return t.vy}),rotation:row,year:lead.year};
      if(release)g.record={a:row.by,al:row.name,r:lead.year,did:release.r.did};
      if(hasSpotify(g)&&!SHELF_RECORD_EXCLUDE[row.key]&&!SHELF_ALBUM_EXCLUDE[rotationName(row.name)])gs.push(g);
    });
    var choices=takeUnseen(onePerArtist(gs),50,!shuffle);
    if(shuffle)shuffleShelf(choices);
    return choices.map(function(g){
      return card(g,function(g){return (g.year>1900?g.year+' · ':'')+g.rotation.total+' plays'});
    }).join('');
  }
  function mountRotation(root,tables){
    root.querySelectorAll('.gh-rotation').forEach(function(box){
      var table=tables[box.dataset.period],mode='records',expanded=false,index=-1,limit=24;
      var modes={records:'Albums & singles',artists:'Artists',tracks:'Tracks'};
      var listId='gr-'+box.dataset.period;
      var fmt=function(n){return Number(n).toLocaleString('en-GB')};
      var count=function(n,name){return fmt(n)+' '+name+(n===1?'':'s')};
      var queryKey=function(q){return rotationName(q).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')};
      if(!table.records.length){box.hidden=true;return}
      var bin=box.closest('.gh-shelf').querySelector('.gh-bin');
      bin.before(box);
      box.innerHTML='<div class="gr-bar">'+Object.keys(modes).map(function(m){return '<button type="button" data-gr-mode="'+m+'">'+modes[m]+'</button>'}).join('')+
        '<button type="button" data-gr-all aria-controls="'+listId+'">Full ranking</button></div>'+
        '<div class="gr-more" hidden><input type="search" autocomplete="off" aria-label="Search the ranking" placeholder="Find a name or title">'+
        '<p>Spotify plays in the archive, across all release years. Each track ID counts once per record and once for each credited artist. Verified tracklists bring singles back to their albums. Vinyl ownership adds no plays.</p></div>'+
        '<div class="gr-list" id="'+listId+'"></div><div class="gr-songs" hidden></div>';
      var list=box.querySelector('.gr-list'),all=box.querySelector('[data-gr-all]'),info=box.querySelector('.gr-more'),input=box.querySelector('input'),songs=box.querySelector('.gr-songs');
      var shown=[];
      function draw(){
        var q=expanded?queryKey(input.value):'',items=table[mode];
        shown=q?items.filter(function(row){return queryKey(row.name+' '+row.by).includes(q)}):items;
        box.querySelectorAll('[data-gr-mode]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.grMode===mode))});
        all.setAttribute('aria-expanded',String(expanded));all.textContent=expanded?'Top three':'Full ranking';
        info.hidden=!expanded;
        box.classList.toggle('gr-open',expanded);
        if(list.contains(songs))box.appendChild(songs);
        list.innerHTML=shown.slice(0,expanded?limit:3).map(function(row,j){
          var sub=mode==='artists'?count(row.items.length,'track'):row.by;
          return '<button type="button" class="gr-row" data-gr-row="'+j+'" aria-expanded="false">'+
            '<span class="gr-rank">'+fmt(row.rank)+'</span><span class="gr-name">'+E(row.name)+'<small>'+E(sub)+'</small></span>'+
            '<span class="gr-count">'+count(row.total,'play')+'</span></button>';
        }).join('')||'<p>No matches in this period.</p>';
        if(expanded&&shown.length>limit)list.insertAdjacentHTML('beforeend','<button type="button" class="gr-next" data-gr-more>Show more · '+fmt(shown.length-limit)+' left</button>');
        detail(-1);
      }
      function detail(j){
        index=j; songs.hidden=j<0;
        list.querySelectorAll('[data-gr-row]').forEach(function(el){el.setAttribute('aria-expanded',String(+el.dataset.grRow===j))});
        if(j<0){songs.innerHTML='';return}
        var row=shown[j];
        songs.innerHTML='<div class="gr-lead"><span>'+E(row.name)+' · '+count(row.total,'play')+'</span><button type="button" data-gr-close>Close ×</button></div>'+
          row.items.map(function(item){
            var r=item.r,t=r.t,id=String(t.sid||'').length===22?t.sid:'i'+r.i;
            var from=r.membership?'Filed under '+t.al+' · '+r.album:r.album;
            return '<div class="gr-song"><a href="?view=records#room=wiki:'+encodeURIComponent(id)+'" data-wk-open="wiki" data-idx="'+r.i+'">'+E(t.t)+'<small>'+E(primary(t.a))+' · '+E(from)+'</small></a>'+
              '<span>'+count(item.plays,'play')+'</span><button type="button" class="wk-pick wk-icon" title="Add to picks" aria-label="Add to picks · '+E(t.t)+'" data-wk-pick="'+r.i+'">+</button></div>';
          }).join('');
        var el=list.querySelector('[data-gr-row="'+j+'"]');
        el.after(songs);
        if(expanded)el.scrollIntoView({block:'nearest'});
        document.dispatchEvent(new CustomEvent('wiki-picks-refresh'));
      }
      input.oninput=function(){limit=24;draw()};
      box.addEventListener('click',function(e){
        var b=e.target.closest('button');if(!b)return;
        var d=b.dataset;
        if(d.grMode){mode=d.grMode;limit=24;draw()}
        else if('grAll' in d){expanded=!expanded;limit=24;input.value='';draw()}
        else if('grRow' in d){detail(+d.grRow===index?-1:+d.grRow)}
        else if('grMore' in d){
          var next=limit;limit+=24;draw();
          var row=list.querySelector('[data-gr-row="'+next+'"]');
          if(row&&e.detail===0)row.focus();
        }
        else if('grClose' in d){var toggle=list.querySelector('[data-gr-row="'+index+'"]');detail(-1);if(toggle)toggle.focus()}
      });
      draw();
    });
  }
  function onRepeatShelf(table){
    return rotationShelf(table||rotationTable(rotationCatalogue(DATA,_rotationEvidence),'recent'),false);
  }

  function shuffleShelf(records){
    for(var i=records.length-1;i>0;i--){
      var j=Math.floor(Math.random()*(i+1)),tmp=records[i];
      records[i]=records[j];records[j]=tmp;
    }
    return records;
  }
  function playCutoff(){
    var mx=0;DATA.forEach(function(t){if((t.lp||0)>mx)mx=t.lp});
    if(!mx)return'';
    var mn=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return mn[(mx%100)-1]+' '+Math.floor(mx/100);
  }

  /* ---------- hero actions ---------- */
  window._ghMix=runSelector;
  function runSelector(text){
    if(!text.trim()){document.getElementById('gh-input').focus();return}
    if(!window.openDealer)return;
    openDealer();
    var inp=document.getElementById('dlr-input');
    /* dealer's internals are IIFE-scoped — drive it through its own Enter handler */
    if(inp){inp.value=text;inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}
  }
  window._ghExplore=function(){
    /* return the dig + rediscover panels to their normal spot before the table */
    var main=document.querySelector('.main-area'),tw=document.getElementById('table-wrap');
    if(main&&tw)['dig-panel','rd-panel'].forEach(function(id){var p=document.getElementById(id);if(p)main.insertBefore(p,tw)});
    document.body.classList.remove('guest-focus');
    document.body.classList.add('guest-archive-open');
    var h=document.getElementById('guest-hero');if(h)h.style.display='none';
    if(main)main.scrollTop=0;
    window.scrollTo(0,0);
  };
  window._ghBackHome=function(){
    var main=document.querySelector('.main-area'),h=document.getElementById('guest-hero'),panels=document.getElementById('gh-panels');
    if(panels)['dig-panel','rd-panel'].forEach(function(id){var p=document.getElementById(id);if(p)panels.appendChild(p)});
    var sidebar=document.querySelector('.sidebar');if(sidebar)sidebar.classList.remove('open');
    document.body.classList.remove('guest-archive-open');
    document.body.classList.add('guest-focus');
    if(h)h.style.display='';
    if(main)main.scrollTop=0;
    window.scrollTo(0,0);
  };

  function installShelfControls(root){
    root.querySelectorAll('.gh-shelf').forEach(function(shelf,i){
      var bin=shelf.querySelector('.gh-bin');if(!bin)return;
      var head=document.createElement('div'),tools=document.createElement('div');
      head.className='gh-shelf-head';tools.className='gh-shelf-tools';
      var title=shelf.querySelector('.gh-shelf-title');
      head.appendChild(shelf.querySelector('.gh-rifle-result-head')||title);
      head.appendChild(tools);shelf.insertBefore(head,bin);
      bin.id='gh-bin-'+i;
      title.id='gh-shelf-title-'+i;
      shelf.setAttribute('role','group');shelf.setAttribute('aria-labelledby',title.id);
      tools.innerHTML='<span class="gh-range"></span><button type="button" class="gh-expand" aria-expanded="false">Show all</button>'
        +'<button type="button" class="gh-shelf-arrow prev" aria-label="Previous records">‹</button>'
        +'<button type="button" class="gh-shelf-arrow next" aria-label="More records">›</button>';
      var range=tools.firstChild,toggle=tools.querySelector('.gh-expand');
      var prev=tools.querySelector('.prev'),next=tools.querySelector('.next');
      tools.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-controls',bin.id)});
      var expanded=false,position=0;
      function update(){
        if(!bin.clientWidth)return;
        var total=bin.childElementCount,scrollable=total>1&&bin.scrollWidth>bin.clientWidth+4;
        if(tools.hidden!==(!expanded&&!scrollable))tools.hidden=!expanded&&!scrollable;
        if(expanded||!scrollable)return;
        var step=bin.children[1].offsetLeft-bin.firstElementChild.offsetLeft;
        if(step<=0)return;
        var left=Math.max(0,Math.min(bin.scrollLeft,bin.scrollWidth-bin.clientWidth));
        var first=Math.round(left/step)+1;
        var last=Math.min(total,Math.round((left+bin.clientWidth)/step));
        var label=first+(last>first?'–'+last:'')+' of '+total;
        if(range.textContent!==label)range.textContent=label;
        prev.disabled=bin.scrollLeft<=4;
        next.disabled=bin.scrollLeft+bin.clientWidth>=bin.scrollWidth-4;
      }
      function move(dir){
        var step=bin.children[1].offsetLeft-bin.firstElementChild.offsetLeft;
        var count=Math.max(1,Math.floor((bin.clientWidth+step-bin.firstElementChild.offsetWidth)/step));
        bin.scrollTo({left:(Math.round(bin.scrollLeft/step)+dir*count)*step,
          behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }
      function expand(on){
        if(on)position=bin.scrollLeft;
        expanded=on;
        shelf.classList.toggle('gh-expanded',on);
        toggle.setAttribute('aria-expanded',String(on));
        toggle.textContent=on?'One row':'Show all';
        if(!on)bin.scrollTo({left:position,behavior:'instant'});
        update();
      }
      toggle.onclick=function(){
        var returnToHead=expanded&&shelf.getBoundingClientRect().top<0;
        expand(!expanded);
        if(returnToHead)shelf.scrollIntoView({block:'start',behavior:'instant'});
      };
      prev.onclick=function(){move(-1)};next.onclick=function(){move(1)};
      bin.addEventListener('scroll',update,{passive:true});
      /* One tab stop per shelf. Arrow keys move among its records. */
      function tabStop(current){
        bin.querySelectorAll('.gh-card[tabindex="0"]').forEach(function(c){if(c!==current)c.tabIndex=-1});
        if(current)current.tabIndex=0;
      }
      tabStop(bin.firstElementChild);
      bin.addEventListener('focusin',function(e){if(e.target.matches('.gh-card'))tabStop(e.target)});
      bin.addEventListener('keydown',function(e){
        if(e.altKey||e.metaKey||e.ctrlKey||!e.target.matches('.gh-card'))return;
        var card=e.target,other;
        if(e.key==='ArrowLeft')other=card.previousElementSibling;
        else if(e.key==='ArrowRight')other=card.nextElementSibling;
        else if(expanded&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
          var cols=getComputedStyle(bin).gridTemplateColumns.split(' ').length;
          var index=Array.prototype.indexOf.call(bin.children,card);
          other=bin.children[index+(e.key==='ArrowUp'?-cols:cols)];
        }
        else if(e.key==='Home')other=bin.firstElementChild;
        else if(e.key==='End')other=bin.lastElementChild;
        else return;
        e.preventDefault();
        if(other)other.focus();
      });
      bin.addEventListener('gh-filter',function(){tabStop(bin.firstElementChild);position=0;expand(false)});
      if(window.ResizeObserver)new ResizeObserver(update).observe(bin);
      else window.addEventListener('resize',update);
      requestAnimationFrame(update);
    });
  }

  function installLongView(root){
    var box=root.querySelector('.gh-longview');if(!box)return;
    var tabs=[].slice.call(box.querySelectorAll('.gh-long-tab'));
    var shelves=[].slice.call(box.querySelectorAll('.gh-long-shelf'));
    tabs.forEach(function(tab){
      tab.onclick=function(){
        tabs.forEach(function(t){t.classList.toggle('active',t===tab)});
        shelves.forEach(function(s){s.hidden=s.dataset.long!==tab.dataset.long});
        requestAnimationFrame(function(){window.dispatchEvent(new Event('resize'))});
      };
    });
    box.addEventListener('toggle',function(){
      if(box.open)requestAnimationFrame(function(){window.dispatchEvent(new Event('resize'))});
    });
  }

  /* A small, explicit filter over the four new/recent-release racks — never a
     disguised query of the full archive. Unearthed and the long view remain the
     editorial context that shows the taste behind those recommendations. */
  function installRifle(root){
    var rifle=root.querySelector('.gh-rifle'),results=root.querySelector('#gh-rifle-results');
    if(!rifle||!results)return;
    var sourceShelves=[].slice.call(root.querySelectorAll('.gh-new-source'));
    var sourceCards=[],inRifle={};
    sourceShelves.forEach(function(shelf){
      shelf.querySelectorAll('.gh-card').forEach(function(card){
        /* a record on two racks is still one result here */
        var k=(card.dataset.artist+'|'+card.dataset.album).trim().toLowerCase();
        if(inRifle[k])return;
        inRifle[k]=1;sourceCards.push(card);
      });
    });
    var state={genre:'',vibe:''};
    function counts(attr,split){
      var out={};
      sourceCards.forEach(function(card){
        var vals=split?(card.dataset[attr]||'').split('|'):[card.dataset[attr]||''];
        vals.forEach(function(v){if(v&&v!=='Uncategorized'&&v!=='Vinyl')out[v]=(out[v]||0)+1});
      });
      return Object.keys(out).sort(function(a,b){return out[b]-out[a]||a.localeCompare(b)}).map(function(k){return[k,out[k]]});
    }
    function buildChips(id,kind,items){
      var wrap=root.querySelector(id);
      items.forEach(function(item){
        var b=document.createElement('button');
        b.type='button';b.className='gh-rifle-chip '+(kind==='genre'?'gh-rifle-genre':'gh-rifle-vibe');b.dataset.value=item[0];
        b.textContent=item[0];b.title=item[1]+' matching records';
        if(kind==='genre')b.style.setProperty('--divider',(window.CC&&CC[item[0]])||'#e8a040');
        b.onclick=function(){
          state[kind]=state[kind]===b.dataset.value?'':b.dataset.value;
          wrap.querySelectorAll('.gh-rifle-chip').forEach(function(x){x.classList.toggle('active',x.dataset.value===state[kind])});
          render();
        };
        wrap.appendChild(b);
      });
    }
    buildChips('#gh-rifle-genres','genre',counts('crates',true));
    buildChips('#gh-rifle-vibes','vibe',counts('vibe',false));
    var bin=results.querySelector('.gh-bin'),title=results.querySelector('.gh-rifle-result-title');
    var note=results.querySelector('.gh-rifle-result-note'),matches=[];
    function render(){
      bin.innerHTML='';
      matches=sourceCards.filter(function(card){
        var crates=(card.dataset.crates||'').split('|');
        return (!state.genre||crates.indexOf(state.genre)>=0)&&(!state.vibe||card.dataset.vibe===state.vibe);
      });
      var active=state.genre||state.vibe;
      results.hidden=!active;
      if(!active){
        rifle.querySelector('.gh-rifle-summary-note').textContent='';
        return;
      }
      title.textContent=[state.genre,state.vibe].filter(Boolean).join(' · ');
      note.textContent=matches.length+' recent release'+(matches.length===1?'':'s')+' from Ben’s current racks';
      matches.forEach(function(card){bin.appendChild(card.cloneNode(true))});
      results.querySelector('.gh-rifle-pick').disabled=!matches.length;
      rifle.querySelector('.gh-rifle-summary-note').textContent=[state.genre||'Any genre',state.vibe||'Any mood'].join(' · ');
      bin.dispatchEvent(new Event('gh-filter'));
    }
    results.querySelector('.gh-rifle-clear').onclick=function(){
      state.genre=state.vibe='';
      rifle.querySelectorAll('.gh-rifle-chip').forEach(function(x){x.classList.remove('active')});
      rifle.querySelector('.gh-rifle-summary-note').textContent='';
      results.hidden=true;bin.innerHTML='';
    };
    results.querySelector('.gh-rifle-pick').onclick=function(){
      if(!matches.length)return;
      var target=matches[Math.floor(Math.random()*matches.length)];
      var clone=[].slice.call(bin.querySelectorAll('.gh-card')).find(function(card){
        return card.dataset.artist===target.dataset.artist&&card.dataset.album===target.dataset.album;
      });
      if(clone)clone.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    };
  }

  /* Sleeve notes: label, pressing, first pressing and credits from Discogs
     (enrichment/build_sleeve_notes.py writes sleeve-notes.json). Loaded only
     when a record is opened. Owned vinyl uses Ben's exact pressing; anything
     else is the earliest matching pressing and says so. */
  var SleeveNotes=window.SleeveNotes=(function(){
    var data=null,loading=null,seq=0;
    function load(){return loading||(loading=fetch('sleeve-notes.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(d){data=d;return d}))}
    function norm(s){return String(s||'').toLowerCase().replace(/\s*[\(\[].*?[\)\]]/g,'').replace(/\s+-\s+.*$/,'').replace(/[^a-z0-9]+/g,' ').trim()}
    function find(did,sid){
      if(!data)return null;
      var key=(did&&data.did[did])||(sid&&data.sid[sid]);
      var note=key&&data.notes[key];if(!note)return null;
      var track=null;
      if(sid&&note.tc&&typeof DATA!=='undefined'){for(var i=0;i<DATA.length;i++){if(DATA[i].sid===sid){track=DATA[i];break}}}
      var tc=track&&note.tc[norm(track.t)];
      return {note:note,track:track,tc:tc};
    }
    function line(role,names){return '<div class="sn-row"><span class="sn-role">'+E(role)+'</span><span class="sn-names">'+names.map(E).join(', ')+'</span></div>'}
    function html(f){
      var n=f.note,out=[],facts=[n.l,n.y,n.co].filter(Boolean).map(E).join(' · ');
      out.push('<div class="sn-head">Sleeve notes</div>');
      if(facts)out.push('<div class="sn-facts">'+facts+'</div>');
      if(n.f)out.push('<div class="sn-sub">'+E(n.f)+'</div>');
      if(n.o)out.push('<div class="sn-sub">First pressed '+E(n.o.y)+(n.o.l?' on '+E(n.o.l):'')+(n.o.co?' ('+E(n.o.co)+')':'')+'</div>');
      if(n.st&&n.st.length)out.push('<div class="sn-sub">'+n.st.map(E).join(' · ')+'</div>');
      var rows=[];
      if(f.tc&&f.tc.cr)f.tc.cr.forEach(function(c){rows.push(line(c[0],c[1]))});
      var trackRows=rows.length;
      (n.cr||[]).forEach(function(c){rows.push(line(c[0],c[1]))});
      (n.at||[]).forEach(function(c){rows.push(line(c[0]+' at',[c[1]]))});
      if(rows.length){
        if(trackRows)out.push('<div class="sn-label">'+E(f.track.t)+(f.tc.p?' · '+E(f.tc.p):'')+'</div>');
        var shown=rows.slice(0,5),rest=rows.slice(5);
        if(trackRows&&trackRows<rows.length&&trackRows<5)shown.splice(trackRows,0,'<div class="sn-label">On the record</div>');
        out.push('<div class="sn-credits">'+shown.join('')+'</div>');
        if(rest.length){
          if(trackRows>=5)rest.unshift('<div class="sn-label">On the record</div>');
          out.push('<button type="button" class="sn-more">All credits ('+(rows.length)+')</button><div class="sn-credits" hidden>'+rest.join('')+'</div>');
        }
      }
      out.push('<div class="sn-src">'+(n.k==='owned'?'Ben’s pressing':'Earliest matching pressing')+' · <a href="https://www.discogs.com/release/'+E(n.u)+'" target="_blank" rel="noopener">Discogs ↗</a></div>');
      return out.join('');
    }
    function render(el,did,sid){
      if(!el)return;var mine=++seq;el.hidden=true;el.innerHTML='';
      load().then(function(){
        if(mine!==seq)return;
        var f=find(did,sid);if(!f)return;
        el.innerHTML=html(f);el.hidden=false;
        var more=el.querySelector('.sn-more');
        if(more)more.onclick=function(){var x=more.nextElementSibling;x.hidden=!x.hidden;more.textContent=x.hidden?more.textContent.replace('Fewer','All'):more.textContent.replace('All','Fewer')};
      });
    }
    return {load:load,find:find,html:html,render:render};
  })();

  /* Sleeves stay fast to scan; the facts arrive only when a record is chosen.
     This is a lightbox, not a product page: one large sleeve, archive evidence,
     then the useful listening / digging exits. */
  function installRecordViewer(root){
    var viewer=document.createElement('div');
    viewer.className='gh-detail';
    viewer.setAttribute('aria-hidden','true');
    viewer.innerHTML=
      '<div class="gh-detail-backdrop"></div>'
      +'<div class="gh-detail-panel" role="dialog" aria-modal="true" aria-labelledby="gh-detail-album">'
      +'<div class="gh-detail-tools"><div class="gh-detail-kicker" aria-live="polite"></div>'
      +'<button class="gh-detail-nav prev" type="button" aria-label="Previous record">‹</button>'
      +'<button class="gh-detail-nav next" type="button" aria-label="Next record">›</button>'
      +'<button class="gh-detail-close" type="button" aria-label="Close">×</button></div>'
      +'<div class="gh-detail-art"></div>'
      +'<div class="gh-detail-copy">'
      +(window.RF?'<button type="button" class="gh-detail-artist" title="Open artist page"></button>':'<div class="gh-detail-artist"></div>')
      +'<div class="gh-detail-album" id="gh-detail-album"></div>'
      +'<div class="gh-detail-meta"></div>'
      +'<div class="gh-detail-tags"></div>'
      +'<div class="gh-detail-actions"></div><div class="gh-detail-notes" hidden></div><div class="mh-artist-gigs" hidden></div>'
      +'</div></div>';
    document.body.appendChild(viewer);
    var currentCards=[],currentIndex=0,touchX=0,touchY=0;
    function close(){
      viewer.classList.remove('open');
      viewer.setAttribute('aria-hidden','true');
      document.body.classList.remove('gh-detail-open');
      var card=currentCards[currentIndex];
      if(card&&card.isConnected)card.focus();
    }
    function action(label,cls,fn,href){
      var el=document.createElement(href?'a':'button');
      el.className='gh-detail-action '+(cls||'');
      el.textContent=label;
      if(href){el.href=href;el.target='_blank';el.rel='noopener'}
      else{el.type='button';el.onclick=fn}
      return el;
    }
    function show(card){
      viewer.querySelector('.gh-detail-panel').scrollTop=0;
      var art=card.querySelector('.gh-card-art');
      viewer.querySelector('.gh-detail-art').style.backgroundImage=art.style.backgroundImage;
      viewer.querySelector('.gh-detail-artist').textContent=card.dataset.artist||'';
      viewer.querySelector('.gh-detail-album').textContent=card.dataset.album||'';
      viewer.querySelector('.gh-detail-meta').textContent=card.dataset.meta||'';
      var tags=viewer.querySelector('.gh-detail-tags');tags.innerHTML='';
      [['CRATE',card.dataset.crate],['VIBE',card.dataset.vibe]].forEach(function(x){
        if(!x[1])return;
        var tag=document.createElement('span');
        tag.innerHTML='<small>'+x[0]+'</small>'+E(x[1]);
        tags.appendChild(tag);
      });
      var actions=viewer.querySelector('.gh-detail-actions');actions.innerHTML='';
      var sid=card.dataset.sid,did=card.dataset.did,url=card.dataset.url;
      if(sid){
        actions.appendChild(action('Play','primary',function(){playPreview(sid,this)}));
        var wiki=action('Explore in Wiki','',close);
        wiki.dataset.wkOpen='wiki';wiki.dataset.idx=DATA.findIndex(function(t){return t.sid===sid});
        if(wiki.dataset.idx!=='-1')actions.appendChild(wiki);
        actions.appendChild(action('Spotify ↗','',null,'https://open.spotify.com/track/'+sid));
      }
      if(did)actions.appendChild(action('Discogs ↗','',null,'https://www.discogs.com/release/'+did));
      if(url)actions.appendChild(action((card.dataset.service||'Listen')+' ↗','primary',null,url));
      SleeveNotes.render(viewer.querySelector('.gh-detail-notes'),did,sid);
      if(window.MusicHome)MusicHome.artistGigs(card.dataset.artist,viewer.querySelector('.mh-artist-gigs'));
      var shelf=card.closest('.gh-shelf'),title=shelf&&shelf.querySelector('.gh-shelf-title');
      var shelfName=title&&title.childNodes[0]?title.childNodes[0].textContent.trim():'From Ben’s shelves';
      viewer.querySelector('.gh-detail-kicker').textContent=shelfName+' · '+(currentIndex+1)+' of '+currentCards.length;
      viewer.querySelector('.gh-detail-nav.prev').disabled=currentIndex===0;
      viewer.querySelector('.gh-detail-nav.next').disabled=currentIndex===currentCards.length-1;
    }
    function open(card){
      /* The record's own page, when the archive has it. This pop-up is for the few it doesn't. */
      if(window.RF&&RF.card&&RF.card(card))return;
      currentCards=[].slice.call(card.closest('.gh-bin').querySelectorAll('.gh-card'));
      currentIndex=currentCards.indexOf(card);
      show(card);
      viewer.classList.add('open');
      viewer.setAttribute('aria-hidden','false');
      document.body.classList.add('gh-detail-open');
      requestAnimationFrame(function(){viewer.querySelector('.gh-detail-close').focus()});
    }
    function step(dir){
      var next=currentIndex+dir;
      if(next<0||next>=currentCards.length)return;
      currentIndex=next;show(currentCards[currentIndex]);
    }
    root.addEventListener('click',function(e){
      var card=e.target.closest('.gh-card');
      if(!card||e.target.closest('.gh-card-play'))return;
      open(card);
    });
    root.addEventListener('keydown',function(e){
      var card=e.target.closest('.gh-card');
      if(!card||e.target!==card||(e.key!=='Enter'&&e.key!==' '))return;
      e.preventDefault();open(card);
    });
    viewer.querySelector('.gh-detail-close').onclick=close;
    viewer.querySelector('.gh-detail-nav.prev').onclick=function(){step(-1)};
    viewer.querySelector('.gh-detail-nav.next').onclick=function(){step(1)};
    viewer.querySelector('.gh-detail-backdrop').onclick=close;
    viewer.querySelector('.gh-detail-panel').addEventListener('touchstart',function(e){touchX=e.changedTouches[0].clientX;touchY=e.changedTouches[0].clientY},{passive:true});
    viewer.querySelector('.gh-detail-panel').addEventListener('touchend',function(e){
      var dx=e.changedTouches[0].clientX-touchX;
      if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-touchY))step(dx<0?1:-1);
    },{passive:true});
    document.addEventListener('keydown',function(e){
      if(!viewer.classList.contains('open'))return;
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==='Escape')close();
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
      else if(e.key==='Tab'){
        var actions=viewer.querySelectorAll('button:not(:disabled),a[href]');
        var first=actions[0],last=actions[actions.length-1];
        if(!viewer.contains(document.activeElement)){e.preventDefault();first.focus()}
        else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
    });
  }

  /* ---------- build ---------- */
  var CHIPS=['Brazilian sunshine','Late-night jazz','90s deep house','70s funk','Dub session','Like Marcos Valle','Jazz on vinyl'];
  function buildHero(){
    var main=document.querySelector('.main-area');if(!main)return;
    var cutoff=playCutoff();
    var yr=new Date().getFullYear();
    var el=document.createElement('div');
    el.id='guest-hero';
    // Each shelf filters into its own array before sorting. Group the catalogue once per render.
    var groups=groupRecords();
    var allRows=rotationCatalogue(DATA,_rotationEvidence),tables={};
    ['recent','previous','decade','ever'].forEach(function(k){tables[k]=rotationTable(allRows,k)});
    el.innerHTML=
      '<div class="gh-brand">The DJ Archive</div>'
      +'<div class="gh-proofline">17,000+ tracks &middot; 14 years &middot; chosen by ear</div>'
      +'<div class="gh-prop">Tell Ben’s shelves what you fancy.</div>'
      +'<div class="gh-inputrow"><input id="gh-input" aria-label="Describe the music you fancy" placeholder="Brazilian sunshine, late-night jazz, like Marcos Valle…" autocomplete="off"><button id="gh-select">Find me a mix</button></div>'
      +'<div class="gh-chips">'+CHIPS.map(function(c){return '<button type="button" class="gh-chip" data-q="'+E(c)+'">'+E(c)+'</button>'}).join('')+'</div>'
      +'<div class="gh-sub">25 records from Ben’s shelves. Favourites, forgotten loves and a few surprises.</div>'
      +'<div class="gh-secondary">'
      +'<button class="gh-2nd" id="gh-artist-btn">Start with an artist</button>'
      +'<button class="gh-2nd" id="gh-surprise-btn">Surprise me</button>'
      +'</div>'
      +'<div class="gh-artistrow" id="gh-artist-row" style="display:none"><input id="gh-artist-input" placeholder="Type an artist — Marcos Valle, Roy Ayers, Theo Parrish…" autocomplete="off"><button id="gh-artist-go">Go</button></div>'
      +'<div id="gh-panels"></div>'
      +'<div class="gh-route-divider"><span>Or browse</span></div>'
      +'<details class="gh-rifle"><summary><span class="gh-rifle-summary-title">Flick through the new arrivals</span><span class="gh-rifle-summary-note">choose a section &middot; add a feel if you fancy</span><span class="gh-fold-mark">+</span></summary>'
      +'<div class="gh-rifle-body"><div class="gh-rifle-row"><span>Section</span><div class="gh-rifle-chips" id="gh-rifle-genres"></div></div>'
      +'<div class="gh-rifle-row"><span>Feel</span><div class="gh-rifle-chips" id="gh-rifle-vibes"></div></div></div></details>'
      +'<div class="gh-recommend-intro"><div class="gh-shelf-title">Recommended from Ben&rsquo;s shelves<span class="gh-shelf-note">records Ben is buying, playing and returning to &middot; tap any cover to listen</span></div></div>'
      +'<div class="gh-shelf" id="gh-rifle-results" hidden><div class="gh-rifle-result-head"><div><div class="gh-shelf-title gh-rifle-result-title"></div><div class="gh-rifle-result-note"></div></div>'
      +'<div class="gh-rifle-result-actions"><button class="gh-rifle-pick" type="button">Pull one for me</button><button class="gh-rifle-clear" type="button">Clear</button></div></div><div class="gh-bin"></div></div>'
      +'<div class="gh-shelf gh-new-source gh-shelf-first"><div class="gh-shelf-title">New in<span class="gh-shelf-note">brand-new music &mdash; released this year, straight into the archive</span></div><div class="gh-bin">'+newReleasesShelf(groups)+'</div></div>'
      +'<div class="gh-shelf gh-new-source"><div class="gh-shelf-title">Just bought on vinyl<span class="gh-shelf-note">actual physical records, straight into Ben&rsquo;s crates</span></div><div class="gh-bin">'+freshVinylShelf(groups)+'</div></div>'
      +'<div class="gh-shelf gh-new-source"><div class="gh-shelf-title">Heavy rotation &mdash; last 12 months<span class="gh-shelf-note">All release years · to '+E(cutoff)+'</span></div><div class="gh-bin">'+onRepeatShelf(tables.recent)+'</div><div class="gh-rotation" data-period="recent"></div></div>'
      +'<div class="gh-shelf gh-new-source"><div class="gh-shelf-title">Heavy rotation &mdash; previous 12 months<span class="gh-shelf-note">All release years · the year before</span></div><div class="gh-bin">'+rotationShelf(tables.previous,false)+'</div><div class="gh-rotation" data-period="previous"></div></div>'
      +'<div class="gh-shelf"><div class="gh-shelf-title">Unearthed recently<span class="gh-shelf-note">older records Ben dug up in the last three months</span></div><div class="gh-bin">'+unearthedShelf(groups)+'</div></div>'
      +'<details class="gh-longview"><summary><span><b>Heavy rotation &mdash; the long view</b><small>This decade and ever &middot; shuffled each visit</small></span><span class="gh-fold-mark">+</span></summary>'
      +'<div class="gh-longview-body"><div class="gh-long-tabs"><button class="gh-long-tab active" data-long="decade" type="button">This decade</button><button class="gh-long-tab" data-long="ever" type="button">Ever</button></div>'
      +'<div class="gh-shelf gh-long-shelf" data-long="decade"><div class="gh-shelf-title">This decade<span class="gh-shelf-note">'+(Math.floor(yr/10)*10)+'–'+yr+' releases Ben has returned to most</span></div><div class="gh-bin">'+rotationShelf(tables.decade,true)+'</div><div class="gh-rotation" data-period="decade"></div></div>'
      +'<div class="gh-shelf gh-long-shelf" data-long="ever" hidden><div class="gh-shelf-title">Ever<span class="gh-shelf-note">the records Ben has returned to most across the full listening history</span></div><div class="gh-bin">'+rotationShelf(tables.ever,true)+'</div><div class="gh-rotation" data-period="ever"></div></div>'
      +'</div></details>'
      +'<button class="gh-explore" onclick="_ghExplore()">Explore the full archive ↓</button>';
    // Keep the introduction focused; artwork belongs on the record shelves.
    var intro=document.createElement('div');intro.className='gh-intro-copy';
    ['.gh-proofline','.gh-prop','.gh-inputrow','.gh-chips','.gh-sub','.gh-secondary','.gh-artistrow'].forEach(function(sel){var n=el.querySelector(sel);if(n)intro.appendChild(n)});
    var mast=document.createElement('section');mast.className='gh-masthead';
    var wordmark=document.createElement('div');wordmark.className='gh-wordmark';wordmark.textContent='The DJ Archive';
    intro.insertBefore(wordmark,intro.firstChild);
    var prop=intro.querySelector('.gh-prop');prop.textContent='What do you fancy?';
    mast.appendChild(intro);el.prepend(mast);
    // Lead with sleeves; keep extra ways to browse just below the first rack.
    ['.gh-recommend-intro','.gh-sub','.gh-prop'].forEach(function(sel){var n=el.querySelector(sel);if(n)n.remove()});
    var tools=document.createElement('div');tools.className='gh-browse-tools';
    ['.gh-rifle','.gh-secondary','.gh-artistrow'].forEach(function(sel){var n=el.querySelector(sel);if(n)tools.appendChild(n)});
    el.querySelector('.gh-shelf-first').after(tools);
    tools.after(el.querySelector('#gh-rifle-results'));
    el.querySelector('.gh-rifle-summary-title').textContent='Browse by genre or mood';
    el.querySelector('.gh-rifle-summary-note').textContent='';
    el.querySelector('.gh-shelf-first .gh-shelf-note').textContent='Recent releases from the shelves';
    main.insertBefore(el,main.firstChild);
    var back=document.createElement('div');
    back.className='gh-back-strip';
    back.innerHTML='<button type="button" onclick="_ghBackHome()">&larr; Back to recommendations</button><span>Full archive &middot; 17,000+ tracks</span>';
    main.insertBefore(back,el.nextSibling);
    document.body.classList.add('guest-focus');
    /* pull the dig + rediscover panels up into the hero so they open in view;
       _ghExplore puts them back in front of the table */
    var ghp=document.getElementById('gh-panels');
    ['dig-panel','rd-panel'].forEach(function(id){var p=document.getElementById(id);if(p)ghp.appendChild(p)});
    loadSleeves(el);
    installShelfControls(el);
    mountRotation(el,tables);
    installRecordViewer(el);
    installRifle(el);
    installLongView(el);

    var inp=document.getElementById('gh-input');
    document.getElementById('gh-select').onclick=function(){runSelector(inp.value)};
    inp.addEventListener('keydown',function(e){if(e.key==='Enter')runSelector(inp.value)});
    el.querySelector('.gh-chips').insertAdjacentHTML('beforebegin','<nav class="gh-wiki-nav" aria-label="Explore the archive"><a class="gh-wiki-door gh-web" data-wk-open="web" data-idx="-1" href="?view=records#room=web:all">The network</a><a class="gh-globe" href="?view=records#room=globe:all" data-wk-open="globe" data-idx="-1"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="10" cy="10" r="8.4"/><ellipse cx="10" cy="10" rx="4" ry="8.4"/><path d="M2 10h16M4 5q6 3 12 0M4 15q6-3 12 0"/></svg>Spin the globe</a><a class="gh-wiki-door" data-wk-open="parallel" data-idx="-1" href="?view=records#room=parallel:all">Parallel Universes</a><a class="gh-wiki-door" data-wk-open="dig" data-idx="-1" href="?view=records#room=dig:all">Record Archaeology</a><a class="gh-wiki-door gh-surf" data-wk-open="surf" data-idx="-1" href="?view=records#room=surf:all">Follow the music ↗</a><a class="gh-wiki-door gh-guide" data-wk-open="guide" data-idx="-1" href="?view=records#room=guide:all">Quick guide</a></nav>');
    el.querySelectorAll('.gh-chip').forEach(function(ch){
      ch.onclick=function(){inp.value=ch.dataset.q;runSelector(ch.dataset.q)};
    });
    document.getElementById('gh-surprise-btn').onclick=function(){if(window.showRediscover)showRediscover()};
    var arow=document.getElementById('gh-artist-row'),ainp=document.getElementById('gh-artist-input');
    document.getElementById('gh-artist-btn').onclick=function(){
      arow.style.display=arow.style.display==='none'?'flex':'none';
      if(arow.style.display==='flex')ainp.focus();
    };
    function dig(){var v=ainp.value.trim();if(v&&window.digDeeper)digDeeper(v)}
    document.getElementById('gh-artist-go').onclick=dig;
    ainp.addEventListener('keydown',function(e){if(e.key==='Enter')dig()});
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildHero);
  else buildHero();
})();
