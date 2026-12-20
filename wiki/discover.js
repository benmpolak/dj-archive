/* The listening room. Each suggestion carries an actual link to the starting
   recording, or a stated reason for a detour. DATA is never sorted or changed. */
labViews.wiki = function (host, seed, s, X) {
  const first = DATA[seed], model=wikiSelector(), linked=model.links(seed);
  const labels = i => {
    const key = NOTES && NOTES.byTrack[i];
    return key ? (NOTES.labelOf[key] || []).map(l => l.name).filter(Boolean) : [];
  };
  const genres = t => String(t.g || '').split(',').map(g => g.trim().toLowerCase()).filter(Boolean);
  const crates = t => (t.c || []).filter(c => c && !/^uncategori[sz]ed$/i.test(c));
  const artist = i => primary(DATA[i]);
  const yearMonth = d => d && +d % 100 >= 1 && +d % 100 <= 12 ? ym(d) : '';
  const tempo = t => Math.round(+t.tp * 10) / 10;
  const byTempo = t => tempo(t) ? (t.tq ? '~' : '') + tempo(t) + ' BPM' : '';
  const sourceGenres = genres(first), sourceCrates = crates(first), sourceLabels = labels(seed);
  const sourceLists = plOf(first).map(p => p[0]);
  const playlistSize = new Map(sourceLists.map(n => [n, plSize(n)]));
  sourceLists.sort((a, b) => playlistSize.get(a) - playlistSize.get(b));
  const sourceKey = norm(artist(seed));
  const sourceAlbum = slvKey(first);
  const latest = DATA.reduce((v, t) => Math.max(v, +t.lp || 0), 0);
  const route = (name, caption) => ({name, caption, rows: []});
  const routes = {
    ear: route('By feel', isSp(first) ? 'Play a pair to try these ideas, drawn from your tags, tempo and audio features.' : 'Try these records next. The starting track has no Spotify match in the archive.'),
    place: route('Places', 'A shared artist origin or album recording location. Follow each source or explore that place on the globe.'),
    history: route('Together', 'Records you put together, added together or first played in the same month.'),
    sound: route('Similar', 'A shared genre or crate, with the closest matches in mood and tempo first.'),
    label: route('Labels', 'Other records with the same label in the sleeve notes.'),
    tempo: route('Mix next', 'Within 3 BPM of the starting track. Listen for the transition.'),
    vinyl: route('On vinyl', 'Other records on your shelf with a shared sound, label or crate.'),
    replay: route('Rewind', 'At least three Spotify plays, then a gap of four years or more in your history.'),
    detour: route('Detours', 'A different crate, a new mood or a jump across the decades.')
  };
  const beginnings = [], companion = [];
  const month = first.da || first.fp;
  const byMonth = first.da ? 'da' : 'fp';
  const overlap = (a, b) => a.find(x => b.includes(x));
  const noteMap = () => new Map(X.notes(seed).filter(n => DATA[n.to] && n.to !== seed).map(n => [n.to, n.note]));
  const button = (action, label, primary = false) => '<button type="button" class="wk-button' + (primary ? ' primary' : '') + '" data-lr="' + action + '">' + label + '</button>';
  const link = (type, value, text) => '<a class="wk-link" href="' + E(pageUrl({t:type, v:value})) + '" data-go="' + type + '" data-v="' + E(value) + '">' + E(text) + '</a>';
  const yearLink = t => yr(t) ? link('year', yr(t), String(yr(t))) : '';
  const dateLink = v => +v >= 201201 && +v <= latest ? link('lyear', Math.floor(v / 100), yearMonth(v)) : E(yearMonth(v));
  const sep = '<span class="lr-sep" aria-hidden="true"> · </span>';
  const join = bits => bits.filter(Boolean).join(sep);
  const catalogue = i => join([DATA[i].al && X.record(i), yearLink(DATA[i])]);
  const pace = t => {
    const diff = Math.round((tempo(t) - tempo(first)) * 10) / 10;
    return byTempo(t) + (t.tq || first.tq ? '' : diff ? ' (' + (diff > 0 ? '+' : '−') + Math.abs(diff) + ')' : ' (same tempo)');
  };
  // A suggestion to audition, not an assertion about samples, harmony, personnel
  // or a particular arrangement. Only propose a bridge when both tags exist.
  const traditions = [
    ['disco|philly soul|northern soul', 'boogie|post-disco|electro', 'Keep the bass in focus. I’d try the handover where the melody leaves the bass a little room.'],
    ['disco|nu disco|boogie', 'french house|disco house|funky house', 'Listen for a short guitar or keyboard figure that could carry on as a loop. Change the drums underneath it.'],
    ['disco|italo disco|post-disco', 'synth pop|electropop|indie dance|city pop', 'Try the chorus as the join. A bright synth hook can answer a sung refrain without doubling the voice.'],
    ['disco house|deep house|chicago house|house', 'jazz house|jazz funk|acid jazz', 'I’d hold the four-count steady and listen for chords that pull against it. Give the second harmony a clean entrance.'],
    ['deep house|house|lo-fi house', 'uk garage|broken beat|uk funky', 'Count the backbeat through both. A change in the swing between those accents can move the floor without a big tempo jump.'],
    ['acid house|techno|chicago house', 'electro|breakbeat|uk garage', 'Try trading the straight kick for a broken pattern. Keep a high percussion line in earshot while the low end changes.'],
    ['house|jazz house|afro house|latin house', 'afrobeat|highlife|afro-cuban jazz|latin jazz', 'Follow the interlocking percussion across the bar line. I’d change on the return of a repeated figure.'],
    ['afrobeat|highlife|afropop', 'funk|jazz funk|boogie', 'Listen to the spaces between guitar and bass. I’d use a repeated riff to switch bands without losing the pocket.'],
    ['samba|mpb|new mpb|brazilian', 'bossa nova|brazilian jazz|latin jazz', 'Listen for the offbeats in the accompaniment. Try keeping that lift while the lead instrument or singer changes.'],
    ['salsa|son cubano|mambo|cha cha cha', 'latin jazz|afro-cuban jazz|latin house', 'Trace the clave before bringing the next record in. If the accents fight, let the first phrase resolve in full.'],
    ['soul jazz|hard bop|bebop|cool jazz', 'jazz funk|jazz fusion|acid jazz|funk', 'I’d follow the drummer out of the solo section. See how a swinging phrase sits against the straighter groove.'],
    ['jazz|nu jazz|jazz funk|hard bop|soul jazz', 'jazz rap|boom bap|jazz beats|lo-fi beats', 'Try hearing a bar of the jazz cut as a loop. Does the snare on the other side land where you expected it?'],
    ['jazz house|broken beat|nu jazz', 'jazz fusion|acid jazz|indie jazz', 'Listen to how the keys land either side of the beat. I’d try matching those accents before the kick drums.'],
    ['ambient jazz|ambient|experimental jazz|free jazz', 'downtempo|electronica|idm|trip hop', 'Let a sustained note hang over the next entrance. I’d favour a long decay and a sparse opening over a drum blend.'],
    ['neo soul|r&b|alternative r&b|quiet storm', 'hip hop|jazz rap|east coast hip hop|boom bap', 'Find the space after the last vocal line. Try letting the next rhythm answer it before the new voice arrives.'],
    ['soul|classic soul|motown|gospel|southern soul', 'neo soul|indie soul|retro soul|uk soul', 'Follow the phrasing of the singer. A held note on one side and a late vocal entrance on the other could make the turn.'],
    ['reggae|rocksteady|lovers rock', 'dub|dub techno|trip hop', 'Keep an ear on the offbeat. Let a chord ring out, then give the incoming bass line a bar to itself.'],
    ['jungle|drum and bass|liquid funk', 'breakbeat|uk garage|dub|reggae', 'Tap a slow pulse under the faster percussion. I’d change where the bass resolves and let the hats redraw the pace.'],
    ['indie rock|post-punk|britpop|jangle pop', 'indie dance|madchester|alternative dance|new wave', 'Listen for the guitar acting like percussion. Try passing its short, repeated figures over to the drums.'],
    ['indie folk|folk|singer-songwriter|folk rock', 'indie pop|baroque pop|chamber pop|art pop', 'Let the song lead. I’d follow the contour of the vocal melody, leaving a breath before the new arrangement enters.'],
    ['dream pop|shoegaze|psychedelic rock|neo-psychedelic', 'ambient|chillwave|downtempo|electronica', 'Listen for a wash of sustained sound. Try bringing in the next texture just as the first one starts to fray.'],
    ['soft rock|yacht rock|aor|classic rock', 'balearic|city pop|blue-eyed soul|brazilian', 'I’d look for the moment a chord change softens the groove. Let that set the temperature for the next song.']
  ];
  const bridges = new Map();
  traditions.forEach(([a,b,idea], id) => {
    for (const [one,two] of [[a,b],[b,a]]) {
      const from = one.split('|').find(g => sourceGenres.includes(g));
      if (!from) continue;
      for (const to of two.split('|')) if (!bridges.has(to)) bridges.set(to,{from,to,idea,id});
    }
  });
  function musicalCall(i, tags, genre, crate, mood, delta, familiarity) {
    const t = DATA[i], e = first.e && t.e ? t.e - first.e : null;
    const feel = e !== null && Math.abs(e) <= .12;
    const close = delta <= 4;
    const slow = Math.min(tempo(first), tempo(t)), fast = Math.max(tempo(first), tempo(t));
    const double = slow > 0 && Math.abs(fast - 2 * slow) <= 3;
    const common = genre || crate || (mood && first.vb);
    const text = tags.find(g => bridges.has(g));
    const score = (feel ? 2 : 0) + (mood ? 2 : 0) + familiarity / 3 + (close ? 5 - delta : double ? 3 : 0);
    function propose(id, weight, detail, reason) {
      routes.ear.rows.push({i, group:id, score:weight + score, detail, reason});
    }
    if (text) {
      const b = bridges.get(text);
      propose('bridge' + b.id, 12, b.from + ' → ' + b.to, b.idea);
    } else if (double && (common || feel)) {
      propose('double', 10, byTempo(first) + ' → ' + byTempo(t), 'Count two of the faster beats against one of the slower ones. I’d try the change on the first beat of a fresh phrase.');
    } else if (common && t.ins >= .75 && first.ins < .25 && first.e && first.d) {
      propose('space', 9, common + ' · strongly instrumental', 'I’d try this as a breather between songs. Listen for where the lead line could take over after the last vocal.');
    } else if (common && close && e !== null && e >= .15) {
      propose('lift', 9, common + ' · higher energy', 'A lift without a big change in speed. I’d bring it in at the end of the chorus, before the first track builds again.');
    } else if (common && close && e !== null && e <= -.15) {
      propose('ease', 9, common + ' · lower energy', 'Ease off while the pulse is still there. Try a longer handover and listen for the point where the drums start to feel lighter.');
    } else if (common && close) {
      propose('pocket', 8, common + ' · ' + byTempo(t), 'Stay in the pocket. I’d line up eight bars and listen for drift before committing to a long blend.');
    } else if (common && yr(first) && yr(t) && Math.abs(yr(first) - yr(t)) >= 15) {
      propose('years', 7, common + ' · ' + yr(first) + ' → ' + yr(t), 'Try the same feel from a different era. Let the last chord die away so the change in recording texture is part of the cut.');
    } else if (mood) {
      propose('mood', 6, 'Both marked ' + first.vb, 'I’d keep the mood and reset the pulse. Let the first record finish, then start the second on its own terms.');
    } else if (genre || crate) {
      propose('familiar', 5, 'Both filed under ' + common, 'See what survives a change of pace. I’d try a clean cut from the last line of one phrase to the start of another.');
    } else if (close && feel) {
      propose('change', 5, 'Similar energy · ' + byTempo(t), 'Switch style while the tempo and energy stay close. I’d compare the placement of the snare before mixing.');
    } else if (t.pc >= 5 && t.vb) {
      propose('contrast-' + t.vb, 0, 'Try ' + t.vb, 'A wildcard from your listening history. I’d leave a beat of silence and judge the contrast by the opening bars.');
    }
  }
  function stagger(rows) {
    const seen = new Map();
    rows.forEach(r => {
      r.round = seen.get(r.group) || 0;
      seen.set(r.group, r.round + 1);
    });
    return rows.sort((a,b) => a.round - b.round || b.score - a.score);
  }

  function build() {
    const seen = new Set([first.sid]), byEar=new Map(X.ear(seed).map(p=>[p.to,p]));
    const geography=wikiLocationIndex(), home=geography.get(seed)||[];
    DATA.forEach((t, i) => {
      if (!t.t || !isSp(t) || seen.has(t.sid) || !wikiPanelTrack(t)) return;
      seen.add(t.sid);
      if (norm(artist(i)) === sourceKey || (first.did && t.did === first.did) || slvKey(t) === sourceAlbum ||
          (first.al && first.al === t.al && yr(t) === yr(first))) return;
      if (t.pc >= 4 && t.vy && t.tp && t.lp && LEDGER?.bySid?.[t.sid]?.length) beginnings.push(i);
      const tags = genres(t), genre = overlap(sourceGenres, tags);
      const crate = overlap(sourceCrates, crates(t));
      const mood = t.vb && t.vb === first.vb;
      const label = sourceLabels.length && overlap(sourceLabels, labels(i));
      const delta = +t.tp > 0 && +first.tp > 0 ? Math.abs(tempo(first) - tempo(t)) : Infinity;
      const nearby = delta <= 3.001;
      const lists = LEDGER && LEDGER.bySid[t.sid];
      const playlist = lists && sourceLists.find(n => lists.some(p => p[0] === n));
      const added = first.da && +t.da === +first.da;
      const heard = first.fp && +t.fp === +first.fp;
      const vintage = yr(t) && yr(first) && Math.abs(yr(t) - yr(first)) >= 20;
      const relation=linked.get(i);
      const boost=(relation?.weight||0)*.75+model.sound(seed,i)*2+(model.shared(seed,i)?.weight||0);
      const explanation=relation?' · '+relation.label+' · '+relation.note:'';
      const relevance = boost+(genre ? 8 : 0) + (crate ? 4 : 0) + (mood ? 3 : 0) + Math.max(0, 3 - delta / 3) + (label ? 4 : 0);
      const familiarity = Math.log2(1 + (+t.pc || 0));
      const picked=byEar.get(i);
      if (picked) routes.ear.rows.push({i,score:1000,detail:'By ear · hand-picked',reason:picked.note,group:'curated'});
      else musicalCall(i, tags, genre, crate, mood, delta, familiarity);
      const add = (key, score, reason, kind = '', value = '') => routes[key].rows.push({i, score, reason, kind, value, group:value || reason});
      const there=geography.get(i);
      if(there&&home.length){
        const away=there.find(b=>!b.group.broad&&home.some(a=>!a.group.broad&&a.p.key===b.p.key));
        if(away){
          const here=home.find(a=>!a.group.broad&&a.p.key===away.p.key);
          routes.place.rows.push({i,score:relevance+familiarity,detail:away.p.name,group:away.p.key,place:away.p,
            sources:[here.group,away.group]});
        }
      }
      if (playlist || added || heard) {
        const score = (playlist ? 9 + 150 / (playlistSize.get(playlist) + 16) : 0) + (added ? 5 : 0) + (heard ? 5 : 0) + relevance / 3 + familiarity / 2;
        if (playlist) add('history', score, 'Both on ', 'playlist', playlist);
        else add('history', score, (added ? 'Both added ' : 'First played in the same month, ') + yearMonth(added ? first.da : first.fp));
      }
      if (month && +t[byMonth] === +month) companion.push({i, score: familiarity + (crate ? 0 : 1)});
      if (genre || crate) add('sound', relevance + familiarity / 4, genre ? 'Both filed as ' + genre : 'Both in ', genre ? '' : 'crate', genre ? '' : crate);
      if (label) add('label', relevance + familiarity / 3, 'Also on ', 'label', label);
      if (nearby) add('tempo', relevance - delta * 2, pace(t) + (t.vb ? ' · ' + t.vb : '') + explanation);
      if (t.vy && (genre || label || crate)) {
        if (label) add('vinyl', relevance + familiarity / 3, 'On vinyl · ', 'label', label);
        else if (genre) add('vinyl', relevance + familiarity / 3, 'On vinyl · ' + genre);
        else add('vinyl', relevance + familiarity / 3, 'On vinyl · ', 'crate', crate);
      }
      if (t.lp && t.lp <= latest - 400 && t.pc >= 3 && (genre || crate || mood || playlist || label)) {
        add('replay', relevance / 3 + familiarity + (playlist ? 2 : 0), plural(t.pc, 'play') + ' · last ' + yearMonth(t.lp));
      }
      if (!crate && crates(t).length && sourceCrates.length) {
        const reason = nearby ? byTempo(t) + ' in ' : mood ? t.vb + ' in ' : vintage ? yr(t) + ' · ' : 'Try ';
        add('detour', (nearby ? 6 - delta : 0) + (mood ? 3 : 0) + (vintage ? 4 : 0) + familiarity, reason, 'crate', crates(t)[0]);
      } else if (vintage || (nearby && t.vb && first.vb && !mood)) {
        add('detour', (vintage ? 2 : 0) + (nearby ? 3 : 0) + familiarity, vintage ? 'From ' + yr(first) + ' to ' + yr(t) : byTempo(t) + ' · ' + t.vb);
      }
    });
    Object.keys(routes).forEach(k => {
      const r = routes[k];
      if (!r.rows.length) { delete routes[k]; return; }
      r.rows.sort((a,b) => b.score - a.score || a.i - b.i);
      if (k === 'history' || k === 'ear') stagger(r.rows);
    });
    companion.sort((a,b) => b.score - a.score);
  }
  build();

  // Keep one record and artist per group. Show another batch without replacing
  // hand-written links or losing the listener's place in the trail.
  function unique(rows, limit, excluded = []) {
    const used = new Set(), out = [];
    function keys(i) {
      const t = DATA[i];
      return [norm(artist(i)) + '/artist', t.al && norm(t.al) + '/' + yr(t), t.did && t.did + '/vinyl', X.art(i)].filter(Boolean);
    }
    excluded.forEach(i => keys(i).forEach(k => used.add(k)));
    for (const r of rows) {
      const tags = keys(r.i);
      if (tags.some(k => used.has(k))) continue;
      tags.forEach(k => used.add(k)); out.push(r);
      if (out.length === limit) break;
    }
    return out;
  }
  let active = s.lrDirection || Object.keys(routes)[0], selected = [], library = [];
  const heroActions = join([byTempo(first), E(first.vb), first.vy ? 'On vinyl' : '']);
  const stats = [
    [yearMonth(first.da) && dateLink(first.da), 'Added'],
    [yearMonth(first.fp) && dateLink(first.fp), 'First played'],
    [yearMonth(first.lp) && dateLink(first.lp), 'Last played'],
    [first.pc && fmt(first.pc), 'Spotify plays']
  ].filter(f => f[0]);
  const photo = (i, size) => {
    const t = DATA[i], kind = t.al ? 'record' : 'track', value = t.al ? recordId(t) : trackRef(t, i);
    return '<a class="lr-sleeve" href="' + E(pageUrl({ t:kind, v:value })) + '" data-go="' + kind + '" data-v="' + E(value) +
      '" aria-label="Open ' + E(t.al || t.t) + '">' + X.cover(i, size) + '</a>';
  };
  const firstLabel = sourceLabels[0];
  host.innerHTML = '<div class="lr">' +
    '<section class="lr-lead" aria-label="Starting track">' + photo(seed, 350) +
      '<div class="lr-intro"><div class="wk-kicker">Track ideas</div>' +
        '<h2' + (first.t.length > 40 ? ' class="lr-long"' : '') + '>' + X.track(seed) + '</h2>' +
        '<p class="lr-by">' + names(first.a).map(n => link('artist', n, n)).join(', ') + '</p>' +
        '<p class="lr-meta">' + join([catalogue(seed),firstLabel && link('label', firstLabel, firstLabel)]) + '</p>' +
        (heroActions ? '<p class="lr-meta">' + heroActions + '</p>' : '') +
        '<div class="lr-actions">' + X.play(seed) + X.pick(seed) + button('surprise', 'Surprise me') + X.link('mine', seed, 'My history ↗') + X.link('dig',seed,'Follow the credits ↗')+wikiTrailLink(seed,X) + (wikiLocationIndex().has(seed)?X.link('globe',seed,'On the globe ↗'):'') + '</div>' +
      '</div>' + (stats.length ? '<dl class="lr-stats">' + stats.map(([value,key]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>' : '') +
    '</section><div class="lr-directions"></div><div class="lr-choices" aria-live="polite"></div>' +
    '<div class="lr-below"></div></div>';
  function draw() {
    const notes = noteMap();
    const menu = notes.size ? { saved:{ name:'Your links', caption:'Connections you made with this track.', rows:Array.from(notes, ([i, note]) => ({i, reason:note || 'Linked by you'})) }, ...routes } : routes;
    if (!menu[active]) active = Object.keys(menu)[0];
    if (!active) { $('.lr-choices', host).innerHTML = '<p>There are no related tracks in this copy of the archive.</p>'; return; }
    const r = menu[active];
    const offset = s.lrOffsets && s.lrOffsets[active] || 0;
    library = active === 'saved' ? r.rows : unique(r.rows, 50, [seed]);
    selected = library.slice(offset, offset + 5);
    if (!selected.length) selected = library.slice(0, 5);
    const ears = active === 'ear';
    const playable = selected.filter(r => isSp(DATA[r.i]));
    $('.lr-directions',host).innerHTML = '<div class="lr-tabs" role="group" aria-label="Choose a direction">' +
      Object.entries(menu).map(([k, d]) => '<button type="button" data-lr="direction" data-lr-key="' + k + '" aria-pressed="' + (k === active) + '">' + E(d.name) + '</button>').join('') + '</div>';
    $('.lr-choices',host).innerHTML =
      '<div class="lr-route"><p>' + E(r.caption) + '</p><div class="lr-actions">' +
        (playable.length ? button('play', SVG.play + 'Play ' + playable.length, true) : '') +
        button('collect', 'Pick ' + selected.length) +
        (library.length > 5 ? button('next', 'Another ' + Math.min(5, library.length - offset - 5 > 0 ? library.length - offset - 5 : library.length)) : '') +
      '</div></div><div class="lr-shelf">' + selected.map(r => {
        const tempoHint = r.detail && tempo(first) && tempo(DATA[r.i]) && !r.detail.includes('BPM') ? byTempo(DATA[r.i]) : '';
        const info = r.place ? '<button type="button" class="lr-place" data-lr="globe" data-place="'+E(r.place.key)+'">'+E(r.place.name)+' ↗</button>'+
          r.sources.map(g=>'<a class="lr-proof" href="'+E(g.url)+'" target="_blank" rel="noopener noreferrer">'+E(g.name)+' · '+E(g.label)+' ↗</a>').join('') : (r.detail ? '<span class="lr-tag">' + join([E(r.detail), tempoHint]) + '</span>' : '') + E(r.reason) + (r.kind ? link(r.kind, r.value, r.value) : '');
        const reason=active==='saved'?'You connected these tracks':r.place?'Shared place · '+r.place.name:
          [r.detail,(r.reason||'')+(r.value||'')].filter(Boolean).join(' · ');
        return '<article class="lr-card" data-lr-track="' + r.i + '" data-route-kind="'+E(menu[active].name)+'" data-route-why="'+E(reason)+'">' + photo(r.i, 245) +
          '<div class="lr-summary"><h3>' + X.track(r.i) + '</h3><div class="lr-artist">' + X.artist(r.i) + '</div>' +
          '<p class="lr-reason">' + info + '</p></div>' +
          (ears && isSp(first) ? '<button type="button" class="lr-pair" data-lr="pair" data-lr-to="' + r.i + '" title="Play ' + E(first.t) + ' then ' + E(DATA[r.i].t) + '">' + SVG.play + 'Play pair</button>' : '') +
          '<div class="lr-controls">' + X.play(r.i) + X.pick(r.i) + X.link('wiki', r.i, 'Dig here ↗') + '</div>' +
          '<button type="button" class="lr-connect" data-lr="connect" data-lr-to="' + r.i + '" aria-label="' + (notes.has(r.i) ? 'Edit' : 'Add') + ' your link to ' + E(DATA[r.i].t) + '" title="' + (notes.has(r.i) ? 'Edit your link' : 'Add your own connection') + '">' + SVG.link + '</button></article>';
      }).join('') + '</div>';
    // Go sideways through a genuine month of listening, or open the original
    // playlists. The chronology belongs to the archive, not the release year.
    const nearby = unique(companion, 4, [seed, ...selected.map(r => r.i)]);
    const side = nearby.length ? '<section><div class="wk-kicker">' + (byMonth === 'da' ? 'Also added' : 'Also first played') + '</div>' +
      '<h3>' + dateLink(month) + '</h3>' + nearby.map(({i}) =>
        '<div class="lr-row">' + photo(i, 50) + '<div><strong>' + X.track(i) + '</strong><small>' + X.artist(i) + '</small></div>' +
          X.play(i) + X.pick(i) + X.link('wiki', i, 'Dig ↗') + '</div>').join('') + '</section>' : '';
    const special = sourceLists.length ? '<section><div class="wk-kicker">Filed together</div><h3>' + plural(sourceLists.length, 'playlist') + '</h3>' +
      '<div class="lr-lists">' + sourceLists.map(p => '<div>' + link('playlist', p, p) + '<small>' + plural(playlistSize.get(p), 'track') + '</small></div>').join('') + '</div></section>' : '';
    $('.lr-below',host).innerHTML = side + special;
  }
  function onClick(e) {
    const target = e.target.closest('[data-lr]');
    if (!target) return;
    const action = target.dataset.lr;
    if (action === 'direction' || action === 'next') {
      if (action === 'direction') active = target.dataset.lrKey;
      else {
        const offsets = s.lrOffsets || (s.lrOffsets = {});
        const next = (offsets[active] || 0) + 5;
        offsets[active] = next >= library.length ? 0 : next;
      }
      s.lrDirection = active;
      draw();
      const focus = $(action === 'direction' ? '[data-lr-key="' + active + '"]' : '[data-lr="next"]', host);
      if (focus) focus.focus({preventScroll:true});
    } else if (action === 'collect') {
      const n = X.collect(selected.map(r => r.i));
      toast(n ? plural(n, 'track') + ' added to Picks' : 'Already in Picks');
    }
    else if (action === 'play') playQueue(selected.filter(r => isSp(DATA[r.i])).map(r => DATA[r.i].sid), 0);
    else if (action === 'pair') playQueue([first.sid, DATA[+target.dataset.lrTo].sid], 0);
    else if (action === 'globe') X.open('globe',seed,{key:target.dataset.place});
    else if (action === 'connect') X.connect(seed, +target.dataset.lrTo);
    else if (action === 'surprise') {
      const choices = beginnings.length ? beginnings : Object.values(routes).flatMap(r => r.rows.map(row => row.i));
      if (choices.length) X.open('wiki', choices[Math.floor(Math.random() * choices.length)]);
    }
  }
  draw();
  host.addEventListener('click', onClick);
  const unsubscribe = X.onLinks(draw);
  return () => { host.removeEventListener('click', onClick); unsubscribe(); };
};
