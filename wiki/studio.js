// Keep the opener and all pins. Compare complete runs, including the
// actual transition into each pin. A bounded search keeps this interactive.
function wikiSequence(tracks,locked,score) {
  const n=tracks.length;
  if(n<3||n>32||tracks.some(i=>i==null)||new Set(tracks).size!==n)return null;
  const free=tracks.filter((_,j)=>j&&!locked(j));
  const width=n>20?40:96;
  let frontier=[{path:[tracks[0]],left:free,value:0}];
  const total=tracks.slice(1).reduce((v,i,k)=>v+score(tracks[k],i,k+1),0);
  for(let j=1;j<n;j++){
    const fixed=locked(j);
    const next=[];
    for(const p of frontier){
      for(const i of fixed?[tracks[j]]:p.left){
        let value=p.value+score(p.path[j-1],i,j);
        if(!Number.isFinite(value))continue;
        // Look ahead through the fixed part before narrowing the field.
        let ahead=value,last=i;
        for(let h=j+1;h<n&&locked(h);h++){
          ahead+=score(last,tracks[h],h);
          last=tracks[h];
        }
        if(Number.isFinite(ahead))next.push({p,i,value,ahead});
      }
    }
    next.sort((a,b)=>b.ahead-a.ahead);
    const seen=new Set();
    frontier=[];
    for(const {p,i,value} of next){
      const left=fixed?p.left:p.left.filter(k=>k!==i);
      const key=i+'|'+left.join(',');
      if(seen.has(key))continue;
      seen.add(key);
      frontier.push({path:p.path.concat(i),left,value});
      if(frontier.length>=width)break;
    }
    if(!frontier.length)break;
  }
  const best=frontier[0];
  if(Number.isFinite(total)&&(!best||total>=best.value-.001))return tracks;
  return best?.path||null;
}

/* Set studio. Keep the working order, pins and versions separate from the live player draft. */
labViews.studio = function (host, seed, s, X) {
  const KEY = 'dj_archive_studio_v1', MAX = 250;
  const directions = { rise: 'Build up', level: 'Hold steady', arch: 'Peak and ease', fall: 'Wind down' };
  const empty = () => ({ name: '', ids: [], pins: [], count: 10, direction: 'rise' });
  const index = new Map(), keys = DATA.map((t,i) => wikiStudioKey(i)), playKeys = DATA.map(trackKey);
  keys.forEach((k, i) => { if (!index.has(k)) index.set(k, i); });
  const idOf = i => keys[i], resolve = k => index.get(k);
  const playable = i => isSp(DATA[i]);
  const bpm = i => DATA[i]?.tp > 0 ? DATA[i].tp : null;
  // The archive stores 0 across all audio fields when readings are unavailable.
  const energy = i => DATA[i]?.e > 0 && DATA[i].e <= 1 ? DATA[i].e : null;
  const pace = i => bpm(i) ? bpmTxt(DATA[i]) : '–';
  const watts = i => energy(i) == null ? '–' : String(Math.round(100 * energy(i)));
  const time = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const gap = (a, b) => bpm(a) && bpm(b) ? bpm(b) - bpm(a) : null;
  function changeText(a, b) {
    const n = gap(a, b);
    if (n == null) return 'BPM unknown';
    const value = Math.round(n * 10) / 10;
    return (DATA[a].tq || DATA[b].tq ? '~' : '') + (value > 0 ? '+' : '') + value + ' BPM';
  }
  const copy = x => JSON.parse(JSON.stringify(x));
  function valid(w) {
    return w && typeof w.name === 'string' && Array.isArray(w.ids) && Array.isArray(w.pins)
      && w.ids.length <= MAX && w.ids.every(k => typeof k === 'string')
      && Number.isInteger(w.count) && w.count >= 2 && w.count <= 32
      && Object.hasOwn(directions, w.direction);
  }
  let work = empty(), versions = [], disk, warning = '', undo = [], redo = [];
  try {
    disk = localStorage.getItem(KEY);
    if (disk != null) {
      const data = JSON.parse(disk);
      if (!valid(data.work) || !Array.isArray(data.versions) || !data.versions.every(v => valid(v.work))) throw Error();
      work = data.work;
      versions = data.versions;
    }
  } catch (_) { warning = 'Storage unavailable. This session is unsaved. Export a tracklist before leaving.'; }

  let selected = Math.max(0, work.ids.indexOf(idOf(seed))), mode = 'after', query = '', pool = 'all';
  const playlistNames=[...(LEDGER?.names||[])].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const initial=playlistNames.indexOf(s.o?.playlist);
  pool=s.studioPool||(initial<0?'all':'pl'+initial);
  const activePlaylist=()=>pool.startsWith('pl')?playlistNames[Number(pool.slice(2))]:null;
  let drag = -1, message = '', planMessage = '', timer, destination = 'end';
  const list = () => work.ids.map(resolve);
  const has = i => work.ids.some(k=>k===idOf(i)||playKeys[resolve(k)]===playKeys[i]);
  const title = () => work.name.trim() || 'Untitled set';
  const pinned = n => work.pins.includes(work.ids[n]);
  const rowOf=new Map(DATA.map((t,i)=>[t,i]));
  const archiveList = () => typeof filtered === 'undefined' ? [] : filtered;
  const draft = () => typeof djSet === 'undefined' ? [] : djSet.map(t => DATA.includes(t)?DATA.indexOf(t):resolve(trackKey(t))).filter(Number.isInteger);
  const picks = () => X.picks().filter(i => DATA[i]);
  function status() {
    const el = $('.ws-status', host);
    const tip = $('.ws-plan-note', host);
    if (tip) {
      const feedback = warning || planMessage;
      tip.textContent = feedback || tip.dataset.default;
      tip.classList.toggle('ws-jump', !!feedback);
    }
    if (el) { el.textContent = warning || message || (disk ? 'Saved on this device' : 'Saves on this device'); el.classList.toggle('ws-warn', !!warning); }
  }
  function save() {
    if (!warning) {
      try {
        if (localStorage.getItem(KEY) !== disk) warning = 'Changed in another window. Export these edits before reloading.';
        else {
          const next = JSON.stringify({ work, versions });
          localStorage.setItem(KEY, next);
          disk = next;
        }
      } catch (_) { warning = 'Could not save. Export a tracklist before leaving.'; }
    }
    status();
    return !warning;
  }
  function say(text, showPlan = true) {
    message = text; planMessage = showPlan ? text : ''; status();
    clearTimeout(timer);
    timer = setTimeout(() => { message = planMessage = ''; status(); }, 4500);
  }
  function mutate(fn, note, showPlan = true) {
    undo.push({ work: copy(work), selected });
    if (undo.length > 50) undo.shift();
    redo = [];
    fn();
    selected = Math.max(0, Math.min(selected, work.ids.length - 1));
    work.pins = work.pins.filter(k => work.ids.includes(k));
    mode = 'after'; query = '';
    save(); draw(); say(note, showPlan);
  }
  function historyStep(from, to, note) {
    const entry = from.pop();
    if (!entry) return;
    to.push({ work, selected });
    work = entry.work; selected = entry.selected; query = ''; mode = 'after';
    save(); draw(); say(note);
  }
  function addMany(arr, initial = false) {
    const taken=new Set(list().map(i=>playKeys[i])),incoming=[];
    for (const i of arr) if (DATA[i]&&!taken.has(playKeys[i])) {
      taken.add(playKeys[i]);incoming.push(idOf(i));
    }
    if (!incoming.length) { if (!initial) say('No new tracks to add.'); return; }
    if (incoming.length + work.ids.length > MAX) { say('This would exceed 250 tracks. Choose fewer tracks.'); return; }
    mutate(() => {
      selected = work.ids.length;
      work.ids.push(...incoming);
    }, plural(incoming.length, 'track') + ' added');
  }

  // Rank against the adjoining tracks and the chosen contour. Missing readings never count as matches.
  const model = wikiSelector();
  const blends = {balanced:'Balanced',tight:'Tight mix',credits:'Follow credits'};
  let blend = s.blend || 'balanced';
  const features = new Map();
  function facts(i) {
    if (!features.has(i)) {
      const t = DATA[i];
      features.set(i, { artist: primary(t).toLowerCase(), crates: (t.c || []).filter(c=>!/^uncategori[sz]ed$/i.test(c)), tags: t.tags || [], genre:model.records[i].features.filter(k=>k.startsWith('genre|')), mood: t.vb });
    }
    return features.get(i);
  }
  function overlap(a, b) { return a.some(x => b.includes(x)); }
  function affinity(a, b) {
    if (a == null || b == null) return 0;
    const x = facts(a), y = facts(b);
    const history=model.shared(a,b,activePlaylist());
    return (overlap(x.genre,y.genre)?3:0)+model.sound(a,b)*2.4+(history?.weight||0)+
      (overlap(x.crates, y.crates) ? 3 : 0) + (overlap(x.tags, y.tags) ? 2 : 0) +
      (x.mood && x.mood === y.mood ? 1.5 : 0) - (x.artist === y.artist ? 7 : 0);
  }
  const curve = p => ({ level: 0, rise: p, arch: Math.sin(Math.PI * p), fall: -p })[work.direction];
  function poolIndices() {
    const name=activePlaylist();
    if(name){
      const si=sidIndex();
      return Object.keys(LEDGER.byName[name]).map(k=>si[k]).filter(i=>model.records[i]?.eligible);
    }
    if (pool === 'vinyl') return DATA.flatMap((t,i)=>t.vy?[i]:[]);
    if (pool === 'picks') return picks();
    if (pool === 'list') return archiveList().map(t => rowOf.get(t)??resolve(trackKey(t))).filter(Number.isInteger);
    return DATA.map((_, i) => i);
  }
  function pairReason(a,b){
    if(!DATA[a]||!DATA[b])return null;
    const e=model.links(a).get(b),history=model.shared(a,b,activePlaylist());
    if(e)return {...e,note:e.note+(history?' · '+history.note:'')};
    if(history)return history;
    const x=facts(a),y=facts(b);
    const hit=x.genre.find(g=>y.genre.includes(g))?.slice(6)||x.tags.find(k=>y.tags.includes(k))||x.crates.find(k=>y.crates.includes(k));
    if(hit)return {label:'Filed together',note:hit};
    if(x.mood&&x.mood===y.mood)return {label:'Same mood',note:x.mood};
    return null;
  }
  function pairings(...ends) {
    const cues = new Map();
    for (const i of ends) {
      if (!DATA[i]) continue;
      for(const {p,group} of wikiLocationIndex().get(i)||[]){
        for(const neighbour of p.groups){
          if(neighbour===group||group.broad||neighbour.broad)continue;
          for(const to of neighbour.ids) if(!cues.has(to)) cues.set(to,{note:group.name+' · '+group.label+' / '+neighbour.name+' · '+neighbour.label,label:p.name, weight:2});
        }
      }
      for(const [to,cue] of model.links(i)){
        if(!cues.has(to)||cues.get(to).weight<cue.weight)cues.set(to,cue);
      }
      for (const {to, note} of X.ear(i)) if (DATA[to]) cues.set(to, {note, label:'By ear', weight:10});
      for (const {to, note} of X.notes(i)) if (DATA[to]) cues.set(to, {note, label:'Your connection', weight:14});
    }
    return cues;
  }
  function ranked(left, right, excluded, used, targetBpm, targetEnergy, options, limit, bridge = false, allowArtist = false) {
    const results = [], seen = new Set(), cues = pairings(left,right);
    const already = new Set([...excluded].map(k=>playKeys[resolve(k)]));
    const titles = new Set([...excluded].map(resolve).filter(Number.isInteger).map(i=>model.records[i].song));
    for (const i of options) {
      if (i == null || !model.records[i]?.eligible || titles.has(model.records[i].song) || already.has(playKeys[i]) || seen.has(playKeys[i])) continue;
      seen.add(playKeys[i]);
      const before = gap(left, i), after = gap(i, right);
      if (bridge && (before == null || after == null ||
        Math.max(Math.abs(before), Math.abs(after)) >= Math.abs(gap(left, right)))) continue;
      const tempo = bpm(i), power = energy(i);
      // Bridge mode must improve BOTH jumps. A tight mix also requires
      // a known tempo within three BPM of each known neighbour.
      const biggest=Math.max(Math.abs(before||0),Math.abs(after||0));
      if (blend==='tight' && (!tempo || biggest>3.001 || [left,right].some(j=>j!=null&&!bpm(j)))) continue;
      let score = affinity(left, i) + affinity(right, i) - (used.has(facts(i).artist) ? 3 : 0);
      if (targetBpm != null) score -= tempo ? Math.abs(tempo - targetBpm) * (blend==='credits'? .85:1.45) : blend==='credits'?9:14;
      if (targetEnergy != null) score -= power ? Math.abs(power - targetEnergy) * 12 : 3;
      if (before != null) score -= Math.abs(before) * .55;
      if (after != null) score -= Math.abs(after) * .55;
      if (bridge) score -= Math.max(Math.abs(before), Math.abs(after));
      if (DATA[i].tq) score -= .4;
      if (cues.has(i)) {
        const cue=cues.get(i);
        const credit=cue.kind==='person'||cue.kind==='group'||cue.kind==='song';
        const weight=credit&&blend==='credits'?1.85:blend==='tight'?.6:1;
        score+=cue.weight*weight*(biggest>8?.35:1);
        if(credit&&left!=null&&right!=null&&model.links(left).has(i)&&model.links(right).has(i))score+=2.5;
      }
      results.push({ i, score });
    }
    results.sort((a, b) => b.score - a.score);
    const artists = new Set(), best = [];
    for (const r of results) {
      const name = facts(r.i).artist;
      if (!allowArtist && artists.has(name)) continue;
      best.push(r.i); artists.add(name);
      if (best.length >= limit) break;
    }
    return best;
  }
  function build() {
    const tracks = list(), n = work.count;
    if (!tracks.length || tracks.some(i => i == null)) return say('Choose a starting track first.');
    if (tracks.some((i, j) => j >= n && pinned(j))) return say('Increase the count to include every pin.');
    const plan = Array.from({length:n}, (_, j) => j === 0 || pinned(j) ? tracks[j] : null);
    if(blend==='tight'){
      let last=-1;
      for(let j=0;j<n;j++)if(plan[j]!=null){
        if(!bpm(plan[j]))return say('Track '+(j+1)+' has no tempo. Try Balanced or change the fixed track.');
        if(last>=0&&Math.abs(gap(plan[last],plan[j]))>3.001*(j-last))return say('Tracks '+(last+1)+' and '+(j+1)+' are too far apart to stay within 3 BPM. Move a pin or try Balanced.');
        last=j;
      }
    }
    const options = poolIndices(), anchor = tracks[0], previous = new Set(work.ids);
    let budget=blend==='tight'?n+64:n;
    function fill(j,start) {
      while(j<n&&plan[j]!=null){start=j;j++;}
      if(j===n)return true;
      if(--budget<0)return false;
      const end=plan.findIndex((i,k)=>k>j&&i!=null);
      function target(get, range) {
        const a = get(plan[start]) ?? get(plan[j-1]) ?? get(anchor);
        const b = end < 0 ? null : get(plan[end]);
        if (a == null) return b;
        if (b != null) return a + (b - a) * (j - start) / (end - start);
        return a + range * (curve(j / (n-1)) - curve(start / (n-1)));
      }
      const taken=plan.filter(i=>i!=null),used=new Set(taken.map(i=>facts(i).artist));
      const excluded=new Set(taken.map(idOf));
      const tight=blend==='tight';
      // Filter before ranking: the only reachable record could be a
      // second tune by the same artist, or outside the old top 90.
      const pool=tight?options.filter(i=>bpm(i)&&Math.abs(gap(plan[j-1],i))<=3.001&&
        (end<0||Math.abs(gap(i,plan[end]))<=3.001*(end-j))):options;
      const candidates=ranked(plan[j-1],plan[j+1],excluded,used,target(bpm,10),target(energy,.25),pool,
        tight?Math.max(12,Math.min(100,pool.length)):6,false,tight);
      candidates.sort((a,b)=>Number(previous.has(idOf(a)))-Number(previous.has(idOf(b))));
      for(const i of candidates){
        plan[j]=i;
        if(fill(j+1,start))return true;
        plan[j]=null;
        if(!tight||budget<=0)break;
      }
      return false;
    }
    if(!fill(1,0))return say(blend==='tight'?'No route found within 3 BPM. Try Balanced or choose closer pins.':'Too few different tracks. Try the whole archive or a shorter set.');
    mutate(() => { work.ids = plan.map(idOf); selected = 0; }, 'Opening track and pins kept. Undo to go back.');
  }

  function sequence(){
    const tracks=list(),n=tracks.length,memo=new Map(),current=tracks[selected];
    if(n>32||n<3||tracks.includes(undefined))return;
    if(blend==='tight'&&tracks.some(i=>!bpm(i)))return say('Tight mix needs a tempo for every track. Try Balanced.');
    function cost(a,b,j){
      const k=a+'|'+b;
      if(!memo.has(k)){
        const link=model.links(a).get(b);
        const distance=gap(a,b),d=Math.abs(distance);
        if(blend==='tight'&&(distance==null||d>3.001))return -Infinity;
        // No measured transition gets no accuracy bonus. An explicit
        // personal connection can outweigh a small difference in tempo.
        const jump=distance==null?7:Math.min(d,15)*.8+Math.sqrt(Math.max(0,d-4))*2;
        const strength=link?.weight||0;
        const colour=affinity(a,b)*.58+strength*(blend==='credits'?2.85:blend==='tight'?.6:1.65);
        memo.set(k,colour-jump*(blend==='credits'?.6:1));
      }
      const progress=curve(j/(n-1));
      const target=bpm(tracks[0])&&bpm(b)?Math.abs(bpm(b)-bpm(tracks[0])-10*progress):0;
      const power=energy(tracks[0])&&energy(b)?Math.abs(energy(b)-energy(tracks[0])-.25*progress):0;
      return memo.get(k)-Math.min(20,target)*.24-power*7;
    }
    const order=wikiSequence(tracks,pinned,cost);
    if(!order)return say('No order found with these pins and tempos. Try Balanced or release a pin.');
    if(order===tracks)return say('No stronger order found. Your set is unchanged.');
    mutate(()=>{work.ids=order.map(idOf);selected=order.indexOf(current);},
      'Resequenced the same tracks. Opener and pins kept. Undo to compare.');
  }

  function overview(tracks){
    if(tracks.length<2)return '';
    let close=0,measured=0,credits=0,together=0,personal=0;
    for(let j=1;j<tracks.length;j++){
      const a=tracks[j-1],b=tracks[j];
      if(!DATA[a]||!DATA[b])continue;
      const step=gap(a,b);
      if(step!=null){measured++;if(Math.abs(step)<=3.001)close++;}
      const link=model.links(a).get(b);
      if(link){
        if(link.kind==='mine'||link.kind==='ear')personal++;
        else credits++;
      }
      if(model.shared(a,b,activePlaylist()))together++;
    }
    const detail=[measured?close+' of '+measured+' tempo changes within 3 BPM':'',
      credits?plural(credits,'musical link'):'',personal?plural(personal,'personal link'):'',
      together?plural(together,'pair')+' on '+(activePlaylist()?'other ':'')+'playlists':''].filter(Boolean);
    return detail.length?'<p class="ws-hint ws-overview">'+E(detail.join(' · '))+'</p>':'';
  }

  const btn = (cmd, text, extra = '', hint = '') => '<button type="button" class="ws-btn" data-ws="' + cmd + '" ' + extra +
    (hint ? ' title="' + E(hint) + '" aria-label="' + E(hint) + '"' : '') + '>' + text + '</button>';
  const ix = i => 'data-idx="' + i + '"';
  function info(i) {
    const t = DATA[i];
    const bits = [bpm(i) ? pace(i) + ' BPM' : 'BPM unknown',
      energy(i) == null ? '' : 'Energy ' + watts(i) + '/100', t.duration > 0 ? time(t.duration) : ''];
    return bits.filter(Boolean).join(' · ');
  }
  function plot(tracks) {
    if (tracks.length === 1 && DATA[tracks[0]]) {
      const i = tracks[0];
      return '<div class="ws-anchor">' + X.cover(i,76) + '<div class="ws-name"><div class="wk-kicker">Opening track</div>' +
        X.track(i) + '<span>' + X.artist(i) + '</span><small>' + info(i) + '</small></div></div>';
    }
    const values = tracks.map(bpm).filter(Boolean);
    const low = Math.min(...values), high = Math.max(...values);
    const floor = Math.max(0, low - 3), span = Math.max(6, high + 3 - floor);
    const n = tracks.length, step = 42;
    const y = i => 8 + 68 * (1 - (bpm(i) - floor) / span);
    let lines = '', points = '', columns = '';
    tracks.forEach((i, j) => {
      const x = step * (j + .5), prev = tracks[j - 1];
      if (energy(i) != null) {
        const h = 68 * energy(i);
        lines += '<rect x="' + (x-11) + '" y="' + (80-h) + '" width="22" height="' + h + '" rx="3" fill="#555451"/>';
      }
      if (bpm(i)) {
        if (bpm(prev)) points += '<line x1="' + (x-step) + '" y1="' + y(prev) + '" x2="' + x + '" y2="' + y(i) + '" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke"/>';

      }
      const label = DATA[i] ? (j+1) + '. ' + primary(DATA[i]) + ' - ' + DATA[i].t + ' · ' + info(i) : 'Track unavailable';
      columns += btn('select', '<b>' + pace(i) + '</b>' + (bpm(i) ? '<i class="' + (DATA[i].tq ? 'ws-est' : '') + '" style="top:' + (20+y(i)) + 'px"></i>' : '') + '<span>' + (j+1) + (pinned(j) ? ' ◆' : '') + '</span>',
        ix(j) + ' aria-pressed="' + (j===selected) + '"', label);
    });
    return '<div class="ws-legend"><span><i></i> BPM</span><span><i></i> Energy</span><small>~ Estimated · – Unknown</small></div>' +
      '<div class="ws-scroll"><div class="ws-graph" style="min-width:' + (n * step) + 'px">' +
      '<svg viewBox="0 0 ' + (n * step) + ' 88" preserveAspectRatio="none" aria-hidden="true">' + lines + points + '</svg>' +
      columns + '</div></div>';
  }
  function row(i, j, tracks) {
    const t = DATA[i], tag = ix(j), lock = pinned(j), active = j === selected;
    if (!t) return '<li class="ws-track"><span>Track unavailable in this archive</span>' + btn('remove', 'Remove', tag) + '</li>';
    const prev = tracks[j-1], delta = gap(prev, i);
    const diff = j === 0 ? 'Opener' : delta == null ? '–' : changeText(prev, i).replace(' BPM','');
    return '<li class="ws-track' + (active ? ' ws-current' : '') + '" data-row="' + j + '" draggable="true">' +
      btn('select', String(j+1).padStart(2,'0'), tag + ' aria-pressed="' + active + '"', 'Inspect track ' + (j+1)) +
      X.cover(i, 38) +
      '<div class="ws-name">' + X.track(i) + '<span>' + X.artist(i) + '</span></div>' +
      '<div class="ws-metric"><b>' + pace(i) + '</b><small class="' + (Math.abs(delta)>6 ? 'ws-jump' : '') + '">' + diff + '</small></div>' +
      '<div class="ws-row-tools">' + X.play(i) +
      btn('pin', lock ? '◆' : '◇', tag + ' aria-pressed="' + lock + '"', (lock ? 'Unpin' : 'Pin') + ' track ' + (j+1)) +
      btn('up', '↑', tag + (!j ? ' disabled' : ''), 'Move track ' + (j+1) + ' up') +
      btn('down', '↓', tag + (j===tracks.length-1 ? ' disabled' : ''), 'Move track ' + (j+1) + ' down') +
      btn('remove', '×', tag + (lock ? ' disabled' : ''), 'Remove track ' + (j+1)) +
      '</div></li>';
  }
  const placement = () => mode === 'search' ? destination : mode;
  function neighbours() {
    const tracks = list(), j = selected;
    const place = placement();
    if (place === 'end') return [tracks.at(-1), undefined];
    if (place === 'after') return [tracks[j], tracks[j+1]];
    return [tracks[j-1], tracks[place === 'swap' ? j+1 : j]];
  }
  function proposals() {
    const [left, right] = neighbours(), tracks = list();
    if (mode === 'search') return X.find(query.trim(), 20).filter(i => !has(i)).slice(0, 9);
    if (tracks.length === 0) {
      const options = pool === 'all' ? archiveList().map(t => rowOf.get(t)??resolve(trackKey(t))) : poolIndices();
      if(activePlaylist()){
        // Offer an opener that leaves room for the chosen curve.
        const opener=i=>{
          const value=energy(i);
          const aim={rise:.4,level:.55,arch:.4,fall:.75}[work.direction];
          return Math.log2(1+(DATA[i].pc||0))*.35-(value?Math.abs(value-aim)*4:1.2);
        };
        options.sort((a,b)=>opener(b)-opener(a));
      }
      const artists = new Set(), starters = [];
      for (const i of options) {
        if (!model.records[i]?.eligible || !bpm(i) || artists.has(primary(DATA[i]))) continue;
        artists.add(primary(DATA[i])); starters.push(i);
        if (starters.length === 5) break;
      }
      return starters;
    }
    const target = (get, step) => {
      const a = get(left), b = get(right);
      if (a != null && b != null) return (a+b) / 2;
      if (a == null) return b ?? get(tracks[selected]);
      const p = Math.min(1, (selected+1) / Math.max(1, work.count-1));
      return a + step * (curve(p) - curve(Math.max(0,p-.15)));
    };
    const options = poolIndices();
    const matches = ranked(left, right, new Set(work.ids), new Set(tracks.filter(i => DATA[i]).map(i => facts(i).artist)),
      target(bpm,10), target(energy,.25), options, 5, mode === 'bridge');
    return matches;
  }
  function candidates() {
    const box = $('.ws-candidates', host);
    if (!box) return;
    const [left, right] = neighbours();
    const suggestions = proposals(), cues = mode === 'search' ? new Map() : pairings(left,right);
    box.innerHTML = suggestions.map(i => {
      const deltas = [];
      if (left != null) deltas.push('In ' + changeText(left, i));
      if (right != null) deltas.push('Out ' + changeText(i, right));
      const act = {swap:'Swap',bridge:'Bridge',before:'Insert',after:right == null ? 'Add' : 'Insert',end:'Add'}[placement()];
      const neighbour = DATA[left] || DATA[right], sameCrate = neighbour && DATA[i].c.find(c => neighbour.c.includes(c));
      const shared = sameCrate && mode !== 'search' ? ' · ' + E(sameCrate) : '';
      const queue = [left, i, right].filter(k => k != null);
      const cue = mode==='search'?null:cues.get(i)||pairReason(left,i)||pairReason(right,i);
      const reason = cue ? '<p class="ws-reason"><b>' + (cue.key?wikiToWeb(i,cue.key,cue.label):E(cue.label)) + '</b> ' +
        (cue.i!=null?'With '+E(DATA[cue.i].t)+' · ':'') + E(cue.note) + '</p>' : '';
      return '<article class="ws-choice">' + X.cover(i,42) + '<div class="ws-name">' + X.track(i) + '<span>' + X.artist(i) + '</span>' +
        '<small>' + info(i) + shared + '</small>' + (deltas.length ? '<small class="ws-jump">' + deltas.join(' · ') + '</small>' : '') +
        '</div><div class="ws-offer">' + X.play(i) + btn('accept', work.ids.length ? act : 'Start', ix(i), (work.ids.length ? act : 'Start with') + ' ' + DATA[i].t) + '</div>' + reason +
        (queue.length > 1 && queue.every(playable) ? btn('audition', 'Play in sequence', ix(i)) : '') + '</article>';
    }).join('') || '<p class="ws-hint">' + (mode === 'search' ? 'No other matches. Try an artist, track or album.' :
      blend==='tight'?'No fit within 3 BPM of each neighbour. Try Balanced or change the pool.':mode === 'bridge' ? 'No track in this pool reduces both tempo steps. Try a wider pool.' : 'No more suggestions here. Try another pool or search the archive.') + '</p>';
  }

  function destinations(n) {
    const options = [['end','Add at the end']];
    if (n < work.ids.length) options.push(['after','Insert after track ' + n]);
    options.push(['before','Insert before track ' + n]);
    if (!pinned(n - 1)) options.push(['swap','Replace track ' + n]);
    return '<label class="ws-destination"' + (mode === 'search' ? '' : ' hidden') + '>Put the result here<select data-field="destination">' +
      options.map(([k,label]) => '<option value="' + k + '"' + (destination === k ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>';
  }
  function positionBar(n) {
    const count = work.ids.length;
    if (count < 2) return '';
    const options = work.ids.map((_,j) => '<option' + (n === j+1 ? ' selected' : '') + '>' + (j+1) + '</option>');
    return '<div class="ws-position">' + btn('previous','←<span> Prev</span>',n === 1 ? 'disabled' : '', 'Previous track') +
      btn('next','<span>Next </span>→', n === count ? 'disabled' : '', 'Next track') +
      '<label>Move to<select aria-label="Move track ' + n + ' to position" data-field="position">' + options.join('') + '</select></label>' +
      btn('locate','In list','', 'Show track ' + n + ' in running order') + '</div>';
  }
  function inspector() {
    const current = list()[selected], t = DATA[current], n = selected + 1;
    const prev = list()[selected-1], d = gap(prev, current), canBridge = d != null && Math.abs(d) > .1;
    if ((mode === 'bridge' && !canBridge) || (mode === 'swap' && pinned(selected))) mode = 'after';
    const connection=pairReason(prev,current);
    const tabs = [['after',n < work.ids.length ? 'Insert after' : 'Add next'], ['swap','Swap'], ['bridge','Bridge gap']];
    const summary = mode === 'swap' ? 'Alternatives for track ' + n + ', scored against its neighbours.' :
      mode === 'bridge' ? 'Each suggestion makes both tempo steps smaller than the original ' + changeText(prev,current) + ' jump.' :
      n < work.ids.length ? 'Audition a track between ' + n + ' and ' + (n+1) + '.' : 'Choose what follows track ' + n + ' or search for a specific record.';
    return '<div class="ws-inside">' + positionBar(n) +
      (t ? '<div class="ws-featured">' + X.cover(current,68) + '<div class="ws-name"><div class="wk-kicker">Track ' + n +
        ' · ' + btn('lock', pinned(selected) ? '◆ Unpin' : '◇ Pin', ix(selected) + ' aria-pressed="' + pinned(selected) + '"',
          (pinned(selected) ? 'Unpin track ' : 'Keep this track in position ') + n + ' on rebuild') + '</div>' + X.track(current) + '<span>' + X.artist(current) + '</span>' +
        '<small>' + info(current) + '</small></div>' + X.play(current) + '</div>' +
        '<div class="ws-meta">' + X.link('wiki', current, 'Track guide') + X.record(current) + X.pick(current) + '</div>' +
        (selected && DATA[prev] ? '<div class="ws-delta">From ' + E(primary(DATA[prev])) + ' · ' + changeText(prev,current) +
          (d == null ? ' · Check by ear' : Math.abs(d)>6 ? ' · Check the change' : '') + '</div>' : '') +
        (selected&&DATA[prev]&&playable(prev)&&playable(current)?btn('pair','Play this pair'):'')+
        (connection?'<p class="ws-why">'+(connection.key?wikiToWeb(current,connection.key,connection.label):E(connection.label))+' · '+E(connection.note)+'</p>':'')+
        '<div class="ws-tabs" role="group" aria-label="Try a change">' + tabs.map(([k, label]) =>
          btn('mode', label, 'data-mode="' + k + '" aria-pressed="' + (mode === k) + '"' +
            (k === 'swap' && pinned(selected) || k === 'bridge' && !canBridge ? ' disabled' : ''),
          k === 'bridge' ? 'Bridge the tempo change into this track' : k === 'swap' && pinned(selected) ? 'Unpin before swapping' : label)).join('') + '</div>' +
        '<p class="ws-hint ws-try">' + (mode === 'search' ? 'Choose where the result goes, or use a button above for suggestions.' : summary) + '</p>' :
        '<h3>Choose an opener</h3><p class="ws-hint">Search the collection, bring in your picks or start with a suggestion.</p>') +
      '<label class="ws-search"><span>Search the archive</span><input type="search" autocomplete="off" data-field="query" placeholder="Artist, track or album" value="' + E(query) + '"></label>' +
      (work.ids.length ? destinations(n) : '') + '<div class="ws-candidates"></div></div>';
  }
  function versionsPanel() {
    return versions.length ? '<details class="ws-history"><summary>' + plural(versions.length,'saved version') + '</summary>' +
      versions.map((v,i) => '<div><span>' + E(v.work.name || 'Untitled set') + '<small>' +
        E(new Date(v.when).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})) +
        ' · ' + plural(v.work.ids.length, 'track') + '</small></span>' + btn('restore','Restore',ix(i)) + '</div>').join('') + '</details>' : '';
  }
  function draw() {
    const tracks = list(), missing = tracks.some(i => i == null), n = tracks.length;
    const times = tracks.map(i => DATA[i]?.duration).filter(ms => ms > 0);
    const jumps = tracks.map((i, j) => [j, gap(tracks[j-1], i)]).filter(pair => pair[1] != null && Math.abs(pair[1])>6);
    jumps.sort((a,b) => Math.abs(b[1])-Math.abs(a[1]));
    const unknown = tracks.filter(i => !bpm(i)).length, available = tracks.filter(playable).length;
    const poolNames = {all:'Whole archive',vinyl:'On vinyl',list:'Current list · ' + fmt(archiveList().length),picks:'Picks · ' + fmt(picks().length)};
    const opts = (obj,val) => Object.entries(obj).map(([k,label]) => '<option value="' + k + '"' + (k===val ? ' selected' : '') + '>' + E(label) + '</option>').join('');
    const playlists=playlistNames.length?'<optgroup label="Your playlists">'+playlistNames.map((name,k)=>
      '<option value="pl'+k+'"'+(pool==='pl'+k?' selected':'')+'>'+E(name)+'</option>').join('')+'</optgroup>':'';
    const timer = times.length ? time(times.reduce((sum,x)=>sum+x,0)) + (times.length===n ? ' total' : ' across ' + times.length + ' of ' + n + ' timed tracks') : '';
    const sleeves = !n ? archiveList().slice(0,100).map(t=>resolve(trackKey(t))).filter(i=>DATA[i] && X.art(i)).slice(0,4) : [];
    const useSeed = DATA[seed] && !has(seed);
    const useRoute = routeIds.filter(i=>!has(i));
    const useDraft = draft().some(i => !has(i));
    const usePicks = picks().some(i => !has(i));
    const guide = !n ? 'Choose an opener to start building.' : n === 1 ? 'Build fills the rest of your set. Undo to try a different direction.' :
      'Rebuild keeps the opener and pins. It can replace every other track.';
    host.innerHTML = '<section class="ws-shell">' +
      '<div class="ws-head"><div class="ws-title"><h2>Set studio</h2><span class="ws-status" role="status"></span></div>' +
      '<div class="ws-buttons">' + btn('undo','↶ Undo',undo.length ? '' : 'disabled') + btn('redo','↷ Redo',redo.length ? '' : 'disabled') +
      (n ? btn('new','New set') : '') + '</div></div>' +
      '<div class="ws-namebar"><input aria-label="Set name" data-field="name" type="text" maxlength="100" value="' + E(work.name) + '" placeholder="Name this set">' +
      (n ? '<div class="ws-buttons">' + btn('snapshot','Keep version') + btn('export','Export .txt') +
        btn('transfer','Copy to set builder',missing ? 'disabled' : '') +
        (djSet.length && window.MusicHome?.revealBuilder ? btn('reveal','Open set builder') : '') + '</div>' : '') + '</div>' + versionsPanel() +
      (useRoute.length || useSeed || usePicks || useDraft ? '<div class="ws-source">' +
        (useRoute.length ? btn('route','+ Add selection ('+useRoute.length+')') : '') +
        (useSeed ? btn('seed','+ ' + E(DATA[seed].t) + ' · ' + E(primary(DATA[seed]))) : '') +
        (usePicks ? btn('picks','+ Add picks (' + picks().filter(i => !has(i)).length + ')') : '') +
        (useDraft ? btn('draft','+ Add current draft (' + draft().filter(i => !has(i)).length + ')') : '') + '</div>' : '') +
      (missing ? '<p class="ws-warn">Some tracks are unavailable in this archive. Their places are kept.</p>' : '') +
      (activePlaylist()?'<p class="ws-hint ws-pool">Choosing from '+X.jump('playlist',activePlaylist(),activePlaylist())+
        '. '+(n?'Build uses this playlist around your opener and pins.':'Pick an opener, then build the set from this playlist.')+' Search still covers the whole archive.</p>':'')+
      '<div class="ws-grid' + (n ? '' : ' ws-start') + '"><div class="ws-main">' +
      (n ? '<div class="ws-summary"><strong>' + plural(n,'track') + '</strong>' +
        (timer ? '<span>' + timer + '</span>' : '') +
        (unknown ? '<span>' + unknown + ' without BPM</span>' : '') +
        btn('order','Running order') + (available ? btn('listen', '▶ Play ' + available + (available === n ? '' : ' available')) : '') + '</div>' +
        plot(tracks) + overview(tracks) : '<div class="ws-intro">' +
        (sleeves.length ? '<div class="ws-sleeves" aria-hidden="true">' + sleeves.map(i=>X.cover(i,76)).join('') + '</div>' : '') +
        '<div class="wk-kicker">From your collection</div><h3>Start with one track</h3>' +
        '<p>Choose an opener, then build a whole set around it or add the next tune by hand.</p>' +
        btn('find','Find an opener →') + '<p>Your set builder draft stays separate until you send this set there.</p></div>') +
      '<div class="ws-plan-head"><h3>' + (n > 1 ? 'Shape the set' : 'Build around your opener') + '</h3>' +
        (n ? btn('find','+ Add a track') : '') + '</div>' +
      '<div class="ws-plan"><label>Shape<select data-field="direction">' + opts(directions,work.direction) + '</select></label>' +
      '<label>Tracks<input data-field="count" type="number" min="2" max="32" value="' + work.count + '"></label>' +
      '<label>Draw from<select data-field="pool">' + opts(poolNames,pool) + playlists + '</select></label>' +
      btn('build', n > 1 ? 'Rebuild' : 'Build set', !n || missing ? 'disabled' : '') + '</div>' +
      '<div class="ws-blends" role="group" aria-label="How to select tracks">'+Object.entries(blends).map(([k,v])=>
        btn('blend',v,'data-blend="'+k+'" aria-pressed="'+(k===blend)+'"')).join('')+'</div>'+
      '<p class="ws-hint">'+(blend==='tight'?'Up to 3 BPM either side. Check estimated tempos by ear.':blend==='credits'?
        'Give more weight to shared players, writers, bands and versions.':'Balance tempo, energy and feel with your playlists and the credits.')+'</p>'+
      '<p class="ws-hint ws-plan-note" data-default="' + E(guide) + '"></p>' +
      (n>=3&&n<=32&&!missing?'<div class="ws-buttons">'+btn('sequence','Reorder only')+
        '<span class="ws-hint">Same tracks, new order. Opener and pins stay put.</span></div>':'')+
      (n ? '<div class="ws-orderhead"><h3>Running order</h3>' + (jumps.length ?
        btn('jump','Check biggest jump · ' + changeText(tracks[jumps[0][0]-1],tracks[jumps[0][0]]), ix(jumps[0][0])) : '<small>Drag or use ↑ ↓ to reorder</small>') +
        '</div><p class="ws-hint">Select a number to edit that track. Use ◇ to keep it in place when rebuilding.</p><ol class="ws-list">' + tracks.map((i,j) => row(i,j,tracks)).join('') + '</ol>' : '') +
      '</div><aside class="ws-aside" aria-label="Suggestions and search">' + inspector() + '</aside></div></section>';
    status(); candidates(); markPlaying();
    const graph = $('.ws-scroll', host), active = $('.ws-graph button[aria-pressed="true"]', host);
    if (graph && active) graph.scrollLeft = active.offsetLeft - (graph.clientWidth - active.offsetWidth)/2;
  }
  function select(n, action) {
    selected = n; mode = action; query = '';
    draw();
    const el = $('.ws-aside', host);
    if (el && (getComputedStyle(el).position !== 'sticky' || el.getBoundingClientRect().bottom < 180)) el.scrollIntoView({block:'start'});
  }
  function move(from, to) {
    if (from===to || from<0 || to<0 || from>=work.ids.length || to>=work.ids.length) return;
    mutate(() => { work.ids.splice(to,0,work.ids.splice(from,1)[0]); selected = to; }, 'Moved to position ' + (to+1));
  }
  function download() {
    const rows = list().map((i,j) => {
      const t = DATA[i];
      return (j+1) + '. ' + (t ? t.a + ' - ' + t.t + (t.al ? ' (' + t.al + ')' : '') + ' | ' + info(i) : 'Unavailable · ' + work.ids[j]);
    });
    const url = URL.createObjectURL(new Blob([[title(), '', ...rows, ''].join('\n')], {type:'text/plain;charset=utf-8'}));
    const a = doc.createElement('a');
    a.href = url; a.download = title().replace(/[\\/:*?"<>|]/g,'-') + '.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function transfer() {
    const tracks = list().map(i => DATA[i]);
    if (!tracks.length || tracks.some(t => !t)) return;
    if (djSet.length) {
      if (!window.confirm('Replace the current ' + plural(djSet.length,'track') + ' in Set builder with “' + title() + '”? A copy of the current draft will be kept in Set studio.')) return;
      const old = draft();
      if (old.length !== djSet.length || old.length > MAX) return say('Save the current draft separately first. Nothing was replaced.');
      versions.unshift({ when: Date.now(), work: { ...empty(), name: setDesc || 'Previous draft', ids: old.map(idOf) } });
      if (!save()) { versions.shift(); return; }
    }
    _setPlaying = false; _setIndex = -1; _mixSeed = tracks[0];
    djSet = tracks; setDesc = title(); renderSet();
    draw();
    say('Copied ' + plural(tracks.length, 'track') + ' to set builder.');
  }
  function handle(e) {
    const b = e.target.closest('[data-ws]'), row = e.target.closest('[data-row]');
    if (!b) {
      if (row && !e.target.closest('a,button,input,select,[role=button]')) select(+row.dataset.row, 'after');
      return;
    }
    const act = b.dataset.ws, i = +b.dataset.idx;
    if (act === 'find') {
      if (work.ids.length) select(work.ids.length - 1, 'after');
      const field = $('[data-field=query]',host);
      field.focus({preventScroll:true}); field.select();
      field.scrollIntoView({block:'center'});
      return;
    }
    if (act === 'locate') {
      const field = $('.ws-current [data-ws=select]',host);
      field?.focus({preventScroll:true}); field?.scrollIntoView({block:'center'});
      return;
    }
    if (act === 'previous' || act === 'next') {
      select(selected + (act === 'next' ? 1 : -1), 'after');
      ($('[data-ws="' + act + '"]:enabled',host) || $('[data-field=position]',host))?.focus({preventScroll:true});
      return;
    }
    if (act === 'select' || act === 'jump') {
      select(i, act === 'jump' ? 'bridge' : 'after');
      if (!e.detail) $('.ws-tabs [aria-pressed=true]',host)?.focus({preventScroll:true});
      return;
    }
    if (act === 'blend') {
      s.blend=blend=b.dataset.blend;draw();$('[data-blend="'+blend+'"]',host)?.focus({preventScroll:true});return;
    }
    if (act === 'mode') select(selected, b.dataset.mode);
    if (act === 'order') $('.ws-orderhead',host)?.scrollIntoView({block:'start'});
    if (act === 'undo') historyStep(undo,redo,'Change undone');
    if (act === 'redo') historyStep(redo,undo,'Change restored');
    if (act === 'up') move(i,i-1);
    if (act === 'down') move(i,i+1);
    if (act === 'picks') addMany(picks());
    if (act === 'route') addMany(routeIds);
    if (act === 'draft') addMany(draft());
    if (act === 'seed') addMany([seed]);
    if (act === 'sequence') sequence();
    if (act === 'build') build();
    if (act === 'pair') {
      const pair=list().slice(selected-1,selected+1);
      if(pair.length===2&&pair.every(playable))playQueue(pair.map(k=>DATA[k].sid),0);
    }
    if (act === 'listen') playQueue(list().filter(playable).map(k => DATA[k].sid),0);
    if (act === 'audition') {
      const [a,z] = neighbours();
      playQueue([a,i,z].filter(playable).map(k => DATA[k].sid),0);
    }
    if (act === 'pin' || act === 'lock') mutate(() => {
      const k = work.ids[i];
      work.pins = pinned(i) ? work.pins.filter(x => x !== k) : [...work.pins, k];
      selected = i;
    }, pinned(i) ? 'Unpinned' : 'Pinned for the next build');
    if (act === 'remove' && !pinned(i)) mutate(() => { work.ids.splice(i,1); selected = i; }, 'Track removed');
    if (act === 'accept') {
      if (has(i)) return say('Already in the set.');
      const place = placement();
      if (place !== 'swap' && work.ids.length >= MAX) return say('The studio holds up to 250 tracks.');
      if (place === 'swap' && pinned(selected)) return say('Unpin before swapping.');
      const pos = place === 'end' ? work.ids.length : place === 'after' && work.ids.length ? selected+1 : selected;
      mutate(() => { work.ids.splice(pos,place === 'swap' ? 1 : 0,idOf(i)); selected = pos; },
        (place === 'swap' ? 'Replaced track ' : 'Added track ') + (pos+1) + ' · ' + DATA[i].t, false);
      const target = work.ids.length === 1 ? $('.ws-anchor',host) : $('.ws-aside',host);
      if (target && (target.getBoundingClientRect().top < 0 || getComputedStyle(target).position !== 'sticky')) target.scrollIntoView({block:'start'});
    }
    if (act === 'new') {
      if (!versions.some(v => JSON.stringify(v.work) === JSON.stringify(work))) {
        versions.unshift({work:copy(work), when:Date.now()});
        if (!save()) { versions.shift(); return; }
      }
      mutate(() => { work = empty(); }, 'Previous set saved in versions.');
    }
    if (act === 'snapshot') {
      versions.unshift({ work: copy(work), when: Date.now() });
      if (!save()) versions.shift();
      draw(); say('Version kept on this device');
    }
    if (act === 'restore' && versions[i]) mutate(() => { work = copy(versions[i].work); selected = 0; }, 'Version restored');
    if (act === 'export') download();
    if (act === 'reveal') return window.MusicHome.revealBuilder();
    if (act === 'transfer') transfer();
    if (!e.detail && !b.isConnected) {
      const target = act === 'mode' ? '[data-mode="' + mode + '"]' :
        ['up','down','pin','select'].includes(act) ? '.ws-track [data-ws="select"][data-idx="' + selected + '"]' :
        act === 'accept' ? '[data-field="query"]' : '[data-ws="' + act + '"]:not(:disabled)';
      $(target,host)?.focus({preventScroll:true});
    }
  }
  function input(e) {
    const field = e.target.dataset.field;
    if (field === 'name') { work.name = e.target.value; save(); }
    if (field === 'query') {
      query = e.target.value;
      if (mode !== 'search') destination = mode === 'swap' ? 'swap' : mode === 'bridge' ? 'before' : 'end';
      mode = query.trim() ? 'search' : 'after';
      if (!query.trim()) {
        $('.ws-aside', host).innerHTML = inspector();
        $('.ws-aside input', host).focus();
      } else {
        $$('.ws-tabs button',host).forEach(tab => tab.setAttribute('aria-pressed','false'));
        const hint = $('.ws-try',host);
        if (hint) hint.textContent = 'Choose where the result goes, or use a button above for suggestions.';
        const choice = $('[data-field=destination]',host);
        if (choice) { choice.parentElement.hidden = false; choice.value = destination; }
      }
      candidates();
    }
  }
  function change(e) {
    const field = e.target.dataset.field;
    if (field === 'destination') { destination = e.target.value; candidates(); return; }
    if (field === 'position') {
      move(selected, Number(e.target.value)-1);
      $('[data-field=position]',host)?.focus({preventScroll:true});
      return;
    }
    if (!['count','direction','pool'].includes(field)) return;
    if (field === 'count') {
      work.count = Math.max(2, Math.min(32, Math.round(+e.target.value || 10)));
      e.target.value = work.count;
    }
    if (field === 'direction') work.direction = e.target.value;
    if (field === 'pool'){
      s.studioPool=pool=e.target.value;
      query='';mode='after';draw();$('[data-field=pool]',host)?.focus({preventScroll:true});return;
    }
    save(); candidates();
  }
  function startDrag(e) {
    const row = e.target.closest('[data-row]');
    if (!row || e.target.closest('a,button,img')) return;
    drag = +row.dataset.row;
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain',String(drag+1));
  }
  function over(e) {
    if (drag < 0) return;
    e.preventDefault();
    const row = e.target.closest('[data-row]');
    $$('.ws-drop',host).forEach(el => el.classList.remove('ws-drop'));
    if (row) row.classList.add('ws-drop');
  }
  function clear() { drag = -1; $$('.ws-drop',host).forEach(el => el.classList.remove('ws-drop')); }
  function drop(e) {
    if (drag < 0) return;
    e.preventDefault();
    const row = e.target.closest('[data-row]');
    if (row) move(drag,+row.dataset.row);
    clear();
  }
  function keydown(e) {
    if (e.target.dataset.field !== 'query' || e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.target.value = '';
      input(e);
    }
    if (e.key === 'Enter' && e.target.value.trim()) {
      e.preventDefault();
      $('.ws-choice [data-ws="accept"]',host)?.click();
    }
  }
  const handlers = { click:handle, input, change, keydown, dragstart:startDrag, dragover:over, dragend:clear, drop };
  for (const k in handlers) host.addEventListener(k, handlers[k]);
  const routeIds=Array.isArray(s.o?.route)?s.o.route.map(resolve).filter(i=>DATA[i]):[];
  const source = s.o?.source, start = source==='route'?routeIds:source === 'picks' ? picks() : source === 'draft' ? draft() : DATA[seed] ? [seed] : [];
  const incoming=!s.studioVisited&&start.length&&start.length<=MAX;
  s.studioVisited=true;
  if (!work.ids.length && incoming) addMany(start,true);
  else draw();
  doc.addEventListener('wiki-picks',draw);
  return () => { doc.removeEventListener('wiki-picks',draw); clearTimeout(timer); for (const k in handlers) host.removeEventListener(k, handlers[k]); };
};
