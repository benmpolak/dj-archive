/* Library refresh, 28 Nov 2026 (black only). Loaded last, after every other script.
   Adds, never removes: the data room (artist / record / label / credit / year pages with
   a real back-and-forward trail and #room= deep links), linked names in the list, a
   numbered list with play and + on hover, keyboard selection, active-filter chips, a slim
   player bar on the existing player, a docked set panel.
   Reads data already on the page or in local JSON files; no network APIs.
   Remove this file and refresh.css to undo. */
(function () {
  'use strict';
  if (typeof DATA === 'undefined') return;
  var doc = document, body = doc.body, root = doc.documentElement;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || doc).querySelectorAll(s)); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, ''); }
  /* artists split on ";" and, where both halves are artists in their own right elsewhere in the archive, on "/"
     ("Jerome Sydenham/Kerri Chandler" splits; duo names such as "Bremer/McCoy" stay whole) */
  var SOLO = null;
  function soloSet() {
    if (SOLO) return SOLO; SOLO = {};
    DATA.forEach(function (t) { String(t.a || '').split(';').forEach(function (x) { x = x.trim(); if (x && x.indexOf('/') < 0) SOLO[norm(x)] = 1; }); });
    return SOLO;
  }
  function names(a) {
    var out = [];
    String(a || '').split(';').forEach(function (x) {
      x = cleanName(x.trim()); if (!x) return;
      var parts = x.indexOf('/') > 0 ? x.split(/\s*\/\s*/) : [x];
      if (parts.length > 1 && parts.every(function (p) { return p.trim() && soloSet()[norm(p)]; })) parts.forEach(function (p) { out.push(p.trim()); }); else out.push(x);
    });
    return out;
  }
  function cleanName(x) { x = String(x || '').replace(/\s*\(\d+\)/g, ''); var m = /^([^,&]+), The\b(.*)$/.exec(x); return m ? 'The ' + m[1].trim() + m[2] : x; }
  function yr(t) { var y = +(t && t.r); return y > 1900 ? y : 0; }
  function primary(t) { return names(t.a)[0] || ''; }
  function isSp(t) { return !!(t && t.sid && t.sid.length === 22); }
  function fmt(n) { return (n || 0).toLocaleString('en-GB'); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = 'January February March April May June July August September October November December'.split(' ');
  function ym(v) { if (!v) return ''; v = +v; return MON[(v % 100) - 1] + ' ' + Math.floor(v / 100); }
  function plural(n, w, ws) { return fmt(n) + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function toast(m) { if (typeof showToast === 'function') showToast(m); }
  function wide() { return innerWidth >= 1280; }
  function phone() { return innerWidth <= 900; }
  var SVG = {
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h1.6v10H3zM14 3v10L5.5 8z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11.4 3H13v10h-1.6zM2 3v10l8.5-5z" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
    set: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h7" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>',
    mix: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 1.8 3.5 9H8l-1 5.2L12.5 7H8z" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    dig: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.2" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="m10.2 10.2 3.3 3.3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    dice: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="5.6" cy="5.6" r="1" fill="currentColor"/><circle cx="10.4" cy="10.4" r="1" fill="currentColor"/><circle cx="8" cy="8" r="1" fill="currentColor"/></svg>',
    home: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linejoin="round"/></svg>',
    contract: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 2.5 9.5 6.5M9.5 3v3.5H13M2.5 13.5l4-4M6.5 13V9.5H3" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    expand: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    link: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4 9.4 6.6M7.2 4.6l1-1a2.6 2.6 0 0 1 3.7 3.7l-1 1M8.8 11.4l-1 1a2.6 2.6 0 0 1-3.7-3.7l1-1" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>'
  };

  /* body.rf only on the full archive (Discover keeps its own look) */
  function syncScope() { body.classList.toggle('rf', !body.classList.contains('guest-focus')); }
  syncScope();
  new MutationObserver(syncScope).observe(body, { attributes: true, attributeFilter: ['class'] });
  try { history.scrollRestoration = 'manual'; } catch (e) {}

  /* ---------- indexes over DATA ---------- */
  var byArtist = null, artistName = {}, bySid = null;
  function artistIndex() {
    if (byArtist) return byArtist;
    byArtist = {}; var counts = {};
    DATA.forEach(function (t, i) {
      names(t.a).forEach(function (n) {
        var k = norm(n); if (!k) return;
        (byArtist[k] = byArtist[k] || []).push(i);
        counts[k] = counts[k] || {}; counts[k][n] = (counts[k][n] || 0) + 1;
      });
    });
    Object.keys(counts).forEach(function (k) { var c = counts[k]; artistName[k] = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]; });
    return byArtist;
  }
  function sidIndex() { if (!bySid) { bySid = {}; DATA.forEach(function (t, i) { if (isSp(t) && bySid[t.sid] == null) bySid[t.sid] = i; }); } return bySid; }
  function trackBySid(sid) { var i = sidIndex()[sid]; return i == null ? null : DATA[i]; }
  function savedMap() {
    var m = {};
    try { var s = JSON.parse(localStorage.getItem('dj_music_home_v1') || 'null'); (s && s.selections || []).forEach(function (sel) { (sel.tracks || []).forEach(function (id) { (m[id] = m[id] || []).push(sel.name); }); }); } catch (e) {}
    return m;
  }
  function trackKey(t) { return isSp(t) ? 'sp:' + t.sid : 'local:' + JSON.stringify([t.a || '', t.t || '', t.al || '']); }
  function normTitle(s) { return String(s || '').toLowerCase().replace(/\s*[\(\[].*?[\)\]]/g, '').replace(/\s+-\s+.*$/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }

  /* ---------- sleeves: only art the page already has (guest-art.json, its local cache, the oEmbed cache) ---------- */
  var ART = null, artP = null, artLocal = {};
  try { artLocal = JSON.parse(localStorage.getItem('gh_art_cache') || '{}') || {}; } catch (e) {}
  var SLV = {};
  function loadArt() { return artP || (artP = Promise.all([fetch('guest-art.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }), fetch('sleeves.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }), fetch('discogs-covers.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })]).then(function (d) { ART = d[0] || {}; SLV = (d[1] && d[1].alb) || {}; DCOV = (d[2] && d[2].covers) || {}; DTH = {}; Object.keys(DCOV).forEach(function (k) { DTH[DCOV[k][0]] = DCOV[k][1]; }); return ART; })); }
  /* Discogs covers for records Ben owns: only where Spotify has no sleeve */
  var DCOV = null, DTH = null;
  function slvKey(t) { return (String(t.a || '').split(';')[0].trim() + '|' + String(t.al || '').trim()).toLowerCase(); }
  function artFor(tracks, did) {
    var keys = [];
    if (did) keys.push('discogs:' + did);
    tracks.forEach(function (t) { if (isSp(t)) keys.push(t.sid); });
    tracks.forEach(function (t) { keys.push('alb:' + primary(t).toLowerCase() + '|' + String(t.al || '').toLowerCase()); });
    for (var j = 0; j < tracks.length; j++) { var sk = slvKey(tracks[j]); if (SLV[sk]) return SLV[sk]; }
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (ART && ART[k]) return ART[k];
      if (artLocal[k]) return artLocal[k];
      if (typeof _sleeveCache !== 'undefined' && _sleeveCache[k]) return _sleeveCache[k];
    }
    var dk = did || (tracks.filter(function (t) { return t && t.did; })[0] || {}).did;
    if (dk && DCOV && DCOV[dk]) return DCOV[dk][0];
    return '';
  }
  function crateColor(t) { var c = (t && t.c || [])[0]; return famC(famOf(c) || FOLDER_FAM[String(c || '').trim().toLowerCase()]) || '#666'; }
  function sleeve(tracks, did, size, extra, rec) {
    var url = artFor(tracks, did), t = tracks[0] || {};
    if (url) return '<span class="rf-sl' + (extra ? ' ' + extra : '') + '" style="width:' + size + 'px;height:' + size + 'px;background-image:url(&quot;' + E(url) + '&quot;)"></span>';
    /* no art: a typographic spine (label, catalogue number, year in mono, crate dot) */
    var labs = rec && rec.labels && rec.labels.length ? rec.labels : null;
    var top = labs ? labs[0].name : (rec ? rec.album : t.al) || '';
    var cat = labs ? cleanCat(labs[0].cat) : '';
    var y = rec ? rec.year : yr(t);
    return '<span class="rf-sl is-spine' + (size >= 80 ? ' is-big' : '') + (extra ? ' ' + extra : '') + '" style="width:' + size + 'px;height:' + size + 'px" title="' + E((rec ? rec.album : t.al) || '') + '"><i style="background:' + E(crateColor(t)) + '"></i><em>' + E(top) + '</em>' + (cat ? '<span>' + E(cat) + '</span>' : '') + (y ? '<b>' + y + '</b>' : '') + '</span>';
  }
  function cleanCat(c) { c = String(c || '').trim(); return /^\d{10,}$/.test(c.replace(/[\s-]/g, '')) ? '' : c; }

  /* ---------- sleeve notes, labels, credits (local JSON, loaded on first use) ---------- */
  var NOTES = null, notesP = null, CONN = null;
  function loadJSON(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  var NOT_LABEL = /(\s(studios?|mastering|distribution|pressing|plating|cutting|lacquers?|manufacturing)$)|(,\s*[A-Z][\w'’.-]+(\s[A-Z][\w'’.-]+)?$)/i;
  function knownLabels() {
    var s = [];
    if (CONN) { (CONN.top_labels || []).forEach(function (l) { s.push(l.label); }); (CONN.labels_shared_by_3plus_artists || []).forEach(function (l) { s.push(l.label); }); }
    return s.filter(Boolean).sort(function (a, b) { return b.length - a.length; });
  }
  function splitLabel(part, known) {
    part = part.trim(); if (!part) return null;
    for (var i = 0; i < known.length; i++) { var k = known[i]; if (part === k || part.indexOf(k + ' ') === 0) return { name: cleanLabel(k), cat: part.slice(k.length).trim() }; }
    var tok = part.split(/\s+/), j = tok.length;
    while (j > 1 && (/\d/.test(tok[j - 1]) || /^[A-Z0-9\-\.]{2,}$/.test(tok[j - 1]))) j--;
    return { name: cleanLabel(tok.slice(0, j).join(' ')), cat: tok.slice(j).join(' ') };
  }
  function cleanLabel(n) { return String(n || '').replace(/\s*\((\d+|UK|US|USA|Japan|Germany|France|Italy|Netherlands|Europe|Canada|Australia)\)$/i, '').replace(/,?\s+(Recording Co\.?\s*)?(Ltd\.?|Limited|Ltda\.?|Inc\.?|Co\.|Corp\.?|Corporation|GmbH|S\.A\.|S\.p\.A\.|B\.V\.)$/i, '').trim(); }
  var NOT_LABEL2 = /^(MPO|Optimal Media.*|GZ Media.*|Pallas.*|Record Industry|Sony Music Entertainment.*|Sony Music|Universal Music( Group)?.*|Warner Music.*|Warner-Pioneer)$/i;
  function loadNotes() {
    if (notesP) return notesP;
    notesP = Promise.all([loadJSON('sleeve-notes.json'), loadJSON('enrichment/discogs-connections.json'), loadJSON('enrichment/discogs-artists.json'), loadArt()]).then(function (r) {
      var d = r[0]; CONN = r[1];
      var arts = r[2] && r[2].artists ? r[2].artists : null;
      NOTES = { raw: d, byTrack: {}, tracksOf: {}, labels: {}, people: {}, labelOf: {}, artistsByName: {} };
      if (!d) return NOTES;
      var known = knownLabels();
      DATA.forEach(function (t, i) {
        var key = (t.did && d.did[t.did]) || (t.sid && d.sid[t.sid]);
        if (!key || !d.notes[key]) return;
        NOTES.byTrack[i] = key; (NOTES.tracksOf[key] = NOTES.tracksOf[key] || []).push(i);
      });
      Object.keys(NOTES.tracksOf).forEach(function (key) {
        var n = d.notes[key];
        var labs = String(n.l || '').split(' / ').map(function (p) { return splitLabel(p, known); }).filter(function (x) { return x && x.name && !/^not on label/i.test(x.name) && !NOT_LABEL.test(x.name) && !NOT_LABEL2.test(x.name); });
        NOTES.labelOf[key] = labs;
        labs.forEach(function (l) { var k = norm(l.name); var e = NOTES.labels[k] = NOTES.labels[k] || { name: l.name, keys: {} }; e.keys[key] = l.cat; });
        function credit(role, who, track) {
          who.forEach(function (p) {
            var k = norm(p); if (!k) return;
            var e = NOTES.people[k] = NOTES.people[k] || { name: p, on: {} };
            var o = e.on[key] = e.on[key] || { roles: {}, tracks: {} };
            o.roles[role] = 1; if (track) o.tracks[track] = 1; else o.rel = 1;
          });
        }
        (n.cr || []).forEach(function (c) { credit(c[0], c[1]); });
        var tc = n.tc || {};
        NOTES.tracksOf[key].forEach(function (i) { var t = DATA[i], c = tc[normTitle(t.t)]; if (c && c.cr) c.cr.forEach(function (x) { credit(x[0], x[1], t.t); }); });
      });
      if (arts) Object.keys(arts).forEach(function (id) { var a = arts[id]; if (a && a.name) NOTES.artistsByName[norm(a.name.replace(/\s*\(\d+\)$/, ''))] = a; });
      return NOTES;
    });
    return notesP;
  }
  function labelRecs(lk) { var e = NOTES && NOTES.labels[lk]; return e ? Object.keys(e.keys).length : 0; }
  function personRecs(pk) { var e = NOTES && NOTES.people[pk]; return e ? Object.keys(e.on).length : 0; }

  /* ---------- records and lines: every count comes from what is displayed ---------- */
  function groupRecords(idxs) {
    /* a record is a sleeve-note release when we have one; tracks without a note join the release with
       the same album name and artist; releases that are editions of the same album (same name, same
       artist) merge; the rest group by album name, split by artist unless it is a compilation */
    var groups = {}, order = [], gAl = {};
    function add(k, i) { if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(i); }
    var loose = [];
    idxs.forEach(function (i) { var nk = NOTES && NOTES.byTrack[i]; if (nk) add('n:' + nk, i); else loose.push(i); });
    function sig(g) { var al = {}, ar = {}; g.forEach(function (i) { var t = DATA[i]; var a = normTitle(t.al) || norm(t.al); al[a] = (al[a] || 0) + 1; ar[norm(primary(t))] = 1; }); var top = Object.keys(al).sort(function (a, b) { return al[b] - al[a]; })[0]; var arts = Object.keys(ar); return { al: top, arts: arts, comp: arts.length >= 3 }; }
    /* merge editions */
    var bySig = {};
    order.slice().forEach(function (k) {
      var s = sig(groups[k]), key = s.al + '|' + (s.comp ? '*' : s.arts.sort().join(','));
      if (bySig[key] && bySig[key] !== k) { groups[bySig[key]] = groups[bySig[key]].concat(groups[k]); delete groups[k]; order.splice(order.indexOf(k), 1); }
      else bySig[key] = k;
    });
    order.forEach(function (k) { var s = sig(groups[k]); gAl[k] = s; });
    loose.forEach(function (i) {
      var t = DATA[i], al = normTitle(t.al) || norm(t.al), a = norm(primary(t));
      var hit = order.filter(function (k) { var s = gAl[k]; return s && s.al === al && (s.comp || s.arts.indexOf(a) >= 0); })[0];
      if (hit) groups[hit].push(i);
      else { var k = 'a:' + al + '|' + a; add(k, i); }
    });
    /* loose groups that are really one compilation (same album name, 3+ artists) */
    var albums = {};
    order.forEach(function (k) { if (k.indexOf('a:') !== 0) return; var al = k.slice(2).split('|')[0]; (albums[al] = albums[al] || []).push(k); });
    Object.keys(albums).forEach(function (al) {
      var ks = albums[al]; if (ks.length < 3) return;
      var first = ks[0]; ks.slice(1).forEach(function (k) { groups[first] = groups[first].concat(groups[k]); delete groups[k]; order.splice(order.indexOf(k), 1); });
    });
    var recs = order.map(function (k) { return groups[k]; });
    return recs.map(function (idx) {
      var r = { idx: idx }, al = {}, minY = Infinity, vy = 0, did = '', keyCount = {};
      idx.forEach(function (i) { var t = DATA[i]; al[t.al] = (al[t.al] || 0) + 1; var ty = yr(t); if (ty && ty < minY) minY = ty; if (t.vy) { vy++; did = did || t.did; } var nk = NOTES && NOTES.byTrack[i]; if (nk) keyCount[nk] = (keyCount[nk] || 0) + 1; });
      r.key = Object.keys(keyCount).sort(function (a, b) { var oa = NOTES.raw.notes[a] && NOTES.raw.notes[a].k === 'owned', ob = NOTES.raw.notes[b] && NOTES.raw.notes[b].k === 'owned'; return (ob - oa) || (keyCount[b] - keyCount[a]); })[0] || '';
      r.note = r.key && NOTES.raw ? NOTES.raw.notes[r.key] : null;
      r.album = Object.keys(al).sort(function (a, b) { return al[b] - al[a]; })[0] || 'Untitled';
      r.year = (r.note && r.note.o && r.note.o.y > 1900 && r.note.o.y) || (minY < Infinity ? minY : (r.note && r.note.y > 1900 && r.note.y) || '');
      r.vinyl = vy; r.did = did || (r.note && r.note.k === 'owned' ? r.note.u : '');
      r.labels = (r.key && NOTES.labelOf[r.key]) || [];
      var pa = {}; idx.forEach(function (i) { var a = primary(DATA[i]); pa[a] = (pa[a] || 0) + 1; });
      var artists = Object.keys(pa);
      r.various = artists.length >= 3;
      r.artist = r.various ? 'Various Artists' : (artistName[norm(artists[0])] || artists[0]);
      r.lines = foldLines(idx);
      r.plays = r.lines.reduce(function (s, l) { return s + l.pc; }, 0);
      return r;
    });
  }
  function foldLines(idx) {
    var by = {}, order = [];
    idx.forEach(function (i) { var t = DATA[i], k = norm(primary(t)) + '|' + normTitle(t.t); if (!by[k]) { by[k] = []; order.push(k); } by[k].push(i); });
    return order.map(function (k) {
      var g = by[k].slice().sort(function (a, b) { return (isSp(DATA[b]) - isSp(DATA[a])) || ((DATA[b].pc || 0) - (DATA[a].pc || 0)); });
      var t = DATA[g[0]], pc = 0, vy = 0;
      g.forEach(function (i) { pc += DATA[i].pc || 0; if (DATA[i].vy) vy = 1; });
      return { i: g[0], t: t, idx: g, versions: g.length, pc: pc, vy: vy, sp: isSp(t) };
    });
  }
  function allLines(recs) { var out = []; recs.forEach(function (r) { r.lines.forEach(function (l) { l.rec = r; out.push(l); }); }); return out; }

  /* ---------- play queue: the list, a page, or the set ---------- */
  var Q = { mode: null, list: [], pos: -1, flow: false }, internal = false;
  var origPlay = window.playPreview, origSkip = window.skipTrack, origRadio = window._radioNext, origClose = window.closeMiniPlayer;
  var coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  function rowBtn(i) { return $('#tbody tr[data-i="' + i + '"] .play-btn'); }
  if (origPlay) window.playPreview = function (sid, btn) {
    if (!internal) {
      var tr = btn && btn.closest && btn.closest('#tbody tr');
      if (tr) { Q = { mode: 'list', list: [], pos: +tr.dataset.i, flow: false }; }
      else if (btn) { Q = { mode: null, list: [], pos: -1, flow: false }; }
    }
    var r;
    if (coarse && body.classList.contains('rf')) {
      var mm = window.matchMedia;
      window.matchMedia = function (q) { return /pointer:\s*coarse/.test(q) ? { matches: false, addListener: function () {}, removeListener: function () {} } : mm.call(window, q); };
      try { r = origPlay.apply(this, arguments); } finally { window.matchMedia = mm; }
    } else r = origPlay.apply(this, arguments);
    paintBar(); markPlaying();
    return r;
  };
  function step(dir) {
    if (Q.mode === 'list') {
      var i = Q.pos + dir;
      while (i >= 0 && i < filtered.length && !isSp(filtered[i])) i += dir;
      if (i < 0 || i >= filtered.length) { toast(dir > 0 ? 'End of the list' : 'Top of the list'); return true; }
      Q.pos = i; internal = true; _nowPlayingSid = null;
      try { window.playPreview(filtered[i].sid, rowBtn(i)); } finally { internal = false; }
      var row = $('#tbody tr[data-i="' + i + '"]'); if (row) row.scrollIntoView({ block: 'nearest' });
      return true;
    }
    if (Q.mode === 'queue') {
      var j = Q.pos + dir;
      if (j < 0 || j >= Q.list.length) { toast(dir > 0 ? 'End of this page' : 'First track'); return true; }
      Q.pos = j; internal = true; _nowPlayingSid = null;
      try { window.playPreview(Q.list[j], null); } finally { internal = false; }
      return true;
    }
    return false;
  }
  if (origSkip) window.skipTrack = function (dir) { if (!_setPlaying && !Q.flow && step(dir)) return; return origSkip.apply(this, arguments); };
  if (origRadio) window._radioNext = function () { if (!_setPlaying && !Q.flow && Q.mode && step(1)) return; return origRadio.apply(this, arguments); };
  if (origClose) window.closeMiniPlayer = function () { Q = { mode: null, list: [], pos: -1, flow: false }; var r = origClose.apply(this, arguments); paintBar(); markPlaying(); return r; };
  function playQueue(sids, at) {
    sids = sids.filter(Boolean); if (!sids.length) { toast('Nothing here plays on Spotify'); return; }
    Q = { mode: 'queue', list: sids, pos: at || 0, flow: false };
    internal = true; _nowPlayingSid = null;
    try { window.playPreview(sids[at || 0], null); } finally { internal = false; }
  }

  /* ---------- player bar: the existing mini player, made slim ---------- */
  var mp = $('#mini-player'), ctr = mp && $('.mp-controls', mp), np, pp, nextMode, prog, addBtn;
  if (mp && ctr) {
    nextMode = doc.createElement('button'); nextMode.type = 'button'; nextMode.className = 'rf-next-mode'; np = nextMode;
    nextMode.onclick = function () { if (Q.mode && !_setPlaying) { Q.flow = !Q.flow; paintBar(); } };
    prog = doc.createElement('div'); prog.className = 'rf-prog'; prog.innerHTML = '<i></i>'; prog.title = 'Seek';
    prog.onclick = function (e) { if (!_spController || !dur) return; var r = prog.getBoundingClientRect(); try { _spController.seek(Math.max(0, (e.clientX - r.left) / r.width * dur / 1000)); } catch (er) {} };
    mp.appendChild(prog);
    var skips = $$('.mp-skip', ctr);
    function byCall(re) { return skips.filter(function (s) { return re.test(s.getAttribute('onclick') || ''); })[0]; }
    var prev = byCall(/skipTrack\(-1\)/), nxt = byCall(/skipTrack\(1\)/), setT = byCall(/toggleSetFromPlayer/), mix = byCall(/_instantMixFromNow/);
    if (prev) prev.innerHTML = SVG.prev; if (nxt) nxt.innerHTML = SVG.next; if (setT) { setT.innerHTML = SVG.set; setT.style.opacity = ''; } if (mix) mix.innerHTML = SVG.mix;
    var cls = $('.mini-player-close', ctr); if (cls) cls.innerHTML = SVG.x;
    pp = doc.createElement('span'); pp.className = 'mp-skip rf-pp'; pp.title = 'Play / pause'; pp.setAttribute('role', 'button'); pp.innerHTML = SVG.play;
    pp.onclick = function () { if (_spController) { try { _spController.togglePlay(); } catch (e) {} } };
    if (prev && prev.nextSibling) ctr.insertBefore(pp, prev.nextSibling); else ctr.appendChild(pp);
    addBtn = doc.createElement('span'); addBtn.className = 'mp-skip rf-addnow'; addBtn.title = 'Add this track to your set'; addBtn.setAttribute('role', 'button'); addBtn.innerHTML = SVG.plus;
    addBtn.onclick = function () { var t = _nowPlayingSid && trackBySid(_nowPlayingSid); if (t) addToSet(t); };
    if (nxt && nxt.nextSibling) ctr.insertBefore(addBtn, nxt.nextSibling); else ctr.appendChild(addBtn);
    ctr.insertBefore(nextMode, ctr.firstChild);
    new MutationObserver(function () { paintBar(); syncDock(); }).observe(mp, { attributes: true, attributeFilter: ['class'] });
  }
  var watched = null, dur = 0;
  function watchCtrl() {
    if (typeof _spController === 'undefined' || !_spController || watched === _spController) return;
    watched = _spController; dur = 0;
    try {
      watched.addListener('playback_update', function (e) {
        if (!e || !e.data) return;
        if (e.data.duration) dur = e.data.duration;
        if (pp) pp.innerHTML = e.data.isPaused ? SVG.play : SVG.pause;
        if (prog && dur) prog.firstChild.style.width = Math.min(100, e.data.position / dur * 100) + '%';
      });
    } catch (e) {}
  }
  setInterval(watchCtrl, 700);
  function paintBar() {
    if (!np) return;
    var label = _setPlaying ? 'Plays next: your set' : (Q.mode && !Q.flow) ? (Q.mode === 'list' ? 'Plays next: this list' : 'Plays next: this page') : 'Plays next: Flow';
    nextMode.textContent = phone() ? label.replace('Plays next: ', '').replace('this ', '').replace('your ', '').replace(/^./, function (c) { return c.toUpperCase(); }) : label;
    nextMode.disabled = !Q.mode || _setPlaying;
    nextMode.title = Q.mode ? 'Switch between this list and Flow (a matched next track)' : 'Flow picks a matched next track';
    if (prog && !_nowPlayingSid) prog.firstChild.style.width = '0';
    var h = mp && mp.classList.contains('visible') ? mp.offsetHeight : 0;
    root.style.setProperty('--rf-player-h', h + 'px');
  }
  function markPlaying() {
    $$('.rf-room [data-sid].is-playing').forEach(function (el) { el.classList.remove('is-playing'); });
    if (_nowPlayingSid) $$('.rf-room [data-sid="' + _nowPlayingSid + '"]').forEach(function (el) { el.classList.add('is-playing'); });
  }
  paintBar();

  /* ---------- set panel: docked column, LP marks, suggestion pool ---------- */
  var sb = $('#set-builder'), pool = 'list';
  try { pool = localStorage.getItem('rf_pool') || 'list'; } catch (e) {}
  function syncDock() {
    var open = sb && sb.classList.contains('visible');
    body.classList.toggle('rf-set-open', !!open);
    paintBar();
  }
  if (sb) new MutationObserver(syncDock).observe(sb, { attributes: true, attributeFilter: ['class'] });
  function filtersOn() { return activeFilters().length > 0; }
  function poolUsable() { return filtersOn() && filtered.length >= 5; }
  function poolArr() { return pool === 'list' && poolUsable() ? filtered : null; }
  function withPool(fn, self, args) {
    var p = poolArr(); if (!p) return fn.apply(self, args);
    var had = Object.prototype.hasOwnProperty.call(DATA, 'map');
    DATA.map = function (f, th) { return Array.prototype.map.call(p, f, th); };
    try { return fn.apply(self, args); } finally { if (!had) delete DATA.map; }
  }
  if (window.findSimilarTracks) { var oFST = window.findSimilarTracks; window.findSimilarTracks = function (seed, count) { var r = withPool(oFST, this, arguments); if (r.length < count) { var seen = {}; r.forEach(function (t) { seen[t.a + '|' + t.t] = 1; }); oFST(seed, count * 2).forEach(function (t) { if (r.length < count && !seen[t.a + '|' + t.t]) r.push(t); }); } return r; }; }
  if (window._renderTransitions) { var oRT = window._renderTransitions; window._renderTransitions = function () { var r = withPool(oRT, this, arguments); decorateSet(); return r; }; }
  if (window.renderSet) { var oRS = window.renderSet; window.renderSet = function () { var r = oRS.apply(this, arguments); decorateSet(); return r; }; }
  function decorateSet() {
    $$('#set-tracks .set-track').forEach(function (el) { var t = djSet[+el.dataset.si]; if (t && t.vy && !$('.rf-mk', el)) { var x = $('.st-info', el); if (x) x.insertAdjacentHTML('afterend', '<span class="rf-mk rf-vy" title="On vinyl">LP</span>'); } });
    $$('#transition-helper .th-track').forEach(function (el) { var t = el._track; if (t && t.vy && !$('.rf-mk', el)) { var x = $('.th-info', el); if (x) x.insertAdjacentHTML('afterend', '<span class="rf-mk rf-vy" title="On vinyl">LP</span>'); } });
    $$('#set-tracks .st-artist, #transition-helper .th-artist').forEach(function (el) { if (el.textContent.indexOf(';') >= 0) el.textContent = names(el.textContent).join(', '); });
    var head = $('#set-body'); if (!head) return;
    var sw = $('.rf-pool', head);
    if (!sw) { sw = doc.createElement('div'); sw.className = 'rf-pool'; head.insertBefore(sw, $('#set-tracks', head)); sw.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; pool = b.dataset.p; try { localStorage.setItem('rf_pool', pool); } catch (er) {} if (window._renderTransitions) _renderTransitions(); paintPool(); }); }
    paintPool();
    function paintPool() {
      var ok = poolUsable(), eff = pool === 'list' && ok ? 'list' : 'all';
      var why = pool === 'list' && !ok ? '<small>' + (filtersOn() ? 'this list has only ' + filtered.length : 'no filter is on') + ', so the whole archive</small>' : '';
      sw.innerHTML = '<span>Suggest from</span><button type="button" data-p="list" aria-pressed="' + (eff === 'list') + '">this list' + (ok ? ' · ' + fmt(filtered.length) : '') + '</button><button type="button" data-p="all" aria-pressed="' + (eff === 'all') + '">whole archive</button>' + why;
    }
  }
  if (sb) { var dragBar = $('#set-drag-bar', sb); if (dragBar) dragBar.addEventListener('click', function (e) { if (body.classList.contains('rf-room-open') && !e.target.closest('.set-minimise,.close-btn')) shut(true); }); }

  /* ---------- track list: numbers, play and + on hover, linked cells, selection ---------- */
  var chipFor = {
    crate: function (v) { return $('.crate-chip[data-c="' + CSS.escape(v) + '"]'); },
    vibe: function (v) { return $('.vibe-chip[data-v="' + CSS.escape(v) + '"]'); },
    decade: function (v) { return $('.decade-chip[data-d="' + CSS.escape(v) + '"]'); },
    sg: function (v) { return $('.sg-chip[data-sg="' + CSS.escape(v) + '"]') || $('.genre-chip[data-g="' + CSS.escape(v) + '"]'); },
    mood: function (v) { return $('.mood-chip[data-mood="' + CSS.escape(v) + '"]'); },
    tag: function (v) { return $('.tag-chip[data-tag="' + CSS.escape(v) + '"]'); },
    quick: function (v) { return $('[data-q="' + CSS.escape(v) + '"]'); },
    era: function (v) { return $('.era-chip[data-era="' + CSS.escape(v) + '"]'); },
    days: function (v) { return $('.time-chip[data-days="' + CSS.escape(v) + '"]'); }
  };
  function applyChip(kind, v, toggle) {
    var c = chipFor[kind] && chipFor[kind](v); if (!c) { toast('No filter for ' + v); return false; }
    var on = /\bactive/.test(c.className);
    if (!on) c.click(); else if (toggle) c.click();
    return true;
  }
  /* ---------- open a record in place: details, full tracklist for your vinyl ---------- */
  var pageRecs = [], CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function hasMore(rec) { var n = rec.note; return !!(n && (n.f || n.co || (n.o && n.o.y) || (n.st && n.st.length) || (n.at && n.at.length) || n.n || (n.tl && n.tl.length))); }
  function openLabel(rec) { return (rec.note && rec.note.tl && rec.note.tl.length ? 'Full tracklist and details' : 'More on this record') + CHEV; }
  function recMore(en) {
    var rec = en.rec, n = rec.note || {}, here = en.opt && en.opt.here, tracks = rec.idx.map(function (i) { return DATA[i]; }), html = '';
    if (en.single) {
      html += '<div class="rf-rec-h">' + sleeve(tracks, rec.did, 52, '', rec) + '<div class="rf-rec-t"><h4>' + link('record', rec.album + '|' + (tracks[0].r || ''), rec.album) + (rec.vinyl ? ' <span class="rf-mk rf-vy">LP</span>' : '') + '</h4>' + catLine(rec, here) + '</div>' +
        '<div class="rf-rec-r">' + (rec.did ? '<a class="rf-ext" href="https://www.discogs.com/release/' + E(rec.did) + '" target="_blank" rel="noopener">Discogs ↗</a>' : '') + '</div></div>' + creditsGrid(rec, here);
    }
    var facts = [];
    if (n.f) facts.push(['Format', E(n.f)]);
    if (n.co) facts.push(['Country', E(n.co)]);
    if (n.o && n.o.y) facts.push(['First released', E([n.o.y, n.o.l, n.o.co].filter(Boolean).join(' · '))]);
    if (n.y && n.o && n.o.y && +n.y !== +n.o.y) facts.push(['This pressing', E(n.y)]);
    if (n.st && n.st.length) facts.push(['Style', E(n.st.join(', '))]);
    (n.at || []).forEach(function (c) { facts.push([E(c[0]), E(c[1])]); });
    if (n.n && !(n.tl && n.tl.length)) facts.push(['On the release', n.n + ' tracks']);
    if (facts.length) html += '<div class="rf-credits rf-recfacts">' + facts.map(function (f) { return '<div class="rf-cr"><span>' + f[0] + '</span><span>' + f[1] + '</span></div>'; }).join('') + '</div>';
    if (n.tl && n.tl.length) {
      var mine = {}, q = queueOf(rec.lines), have = 0;
      rec.lines.forEach(function (l) { mine[normTitle(l.t.t)] = l; });
      var rows = n.tl.map(function (x) {
        var key = normTitle(x[1]), l = mine[key], tcx = n.tc && n.tc[key], qi = l && l.sp ? q.indexOf(l.t.sid) : -1;
        if (l) have++;
        var cr = tcx && tcx.cr && tcx.cr.length ? '<span class="rf-tlcr">' + tcx.cr.slice(0, 3).map(function (c) { return E(c[0]) + ' ' + c[1].map(E).join(', '); }).join(' · ') + '</span>' : '';
        return '<li class="' + (l ? 'is-mine' : 'is-not') + '"' + (l && l.sp ? ' data-sid="' + l.t.sid + '"' : '') + '>' +
          (l && l.sp ? '<button type="button" class="rf-tplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(x[1]) + '"></button>' : '<span class="rf-tplay is-off" title="' + (l ? 'Not on Spotify' : 'Not in the archive') + '"></span>') +
          '<span class="rf-pos">' + E(x[0]) + '</span><span class="rf-tt">' + (l ? '<a href="#" class="rf-jump" data-go="jump" data-v="' + l.i + '" title="Show in the list">' + E(x[1]) + '</a>' : '<span>' + E(x[1]) + '</span>') + cr + '</span>' +
          (l ? '<span class="rf-mk rf-in" title="In the archive">In</span>' : '') + '<span class="rf-dur">' + E(x[2] || '') + '</span></li>';
      }).join('');
      html += '<h5 class="rf-subh">Full tracklist <small>' + n.tl.length + ' on your copy · ' + have + ' in the archive</small></h5><ol class="rf-tracks rf-tl">' + rows + '</ol>';
    }
    if (!html) html = '<p class="rf-none">Nothing more on file for this record yet.</p>';
    if (!here || here.t !== 'record') html += '<p class="rf-rec-links">' + link('record', rec.album + '|' + (tracks[0].r || ''), 'Open the record page →') + ' <a href="#" class="rf-l" data-go="sleeve" data-v="' + E(rec.album + '|' + (tracks[0].r || '')) + '">Sleeve notes, full screen</a></p>';
    return html;
  }
  function openRec(g) {
    var en = pageRecs[+g.dataset.r]; if (!en) return;
    var mini = g.classList.contains('is-mini'), box = mini ? g.closest('li').nextElementSibling : g.nextElementSibling;
    if (!box) return;
    if (!box.dataset.built) { box.innerHTML = recMore(en); box.dataset.built = '1'; markPlaying(); }
    box.hidden = !box.hidden;
    g.setAttribute('aria-expanded', String(!box.hidden));
    if (mini) g.classList.toggle('is-on', !box.hidden); else g.innerHTML = box.hidden ? openLabel(en.rec) : 'Less' + CHEV;
  }

  /* ---------- covers instead of row numbers in the list ---------- */
  var thumbsAsked = false;
  function thumbUrl(u) { if (DTH && DTH[u]) return DTH[u]; return String(u || '').replace(/ab67616d0000(?:1e02|b273)/, 'ab67616d00004851'); }
  function thumbRow(tr) {
    var cp = $('.col-play', tr); if (!cp || $('.rf-th', cp)) return;
    var t = filtered[+tr.dataset.i]; if (!t) return;
    var u = artFor([t], t.did), sp = doc.createElement('span');
    sp.className = 'rf-th' + (u ? '' : ' is-none'); sp.setAttribute('aria-hidden', 'true');
    if (u) sp.style.backgroundImage = 'url("' + thumbUrl(u) + '")'; else sp.style.setProperty('--cc', crateColor(t));
    cp.insertBefore(sp, cp.firstChild);
    if (!ART && !thumbsAsked) { thumbsAsked = true; loadArt().then(paintThumbs); }
  }
  function paintThumbs() {
    $$('#tbody .rf-th.is-none').forEach(function (sp) { var tr = sp.closest('tr'), t = tr && filtered[+tr.dataset.i], u = t && artFor([t], t.did); if (u) { sp.classList.remove('is-none'); sp.style.backgroundImage = 'url("' + thumbUrl(u) + '")'; } });
  }

  /* ---------- colour: genre families and BPM zones, the same in the sidebar and the list ---------- */
  var FAM = [
    ['brazil', /mpb|bossa|samba|brazil|tropic[aá]lia|baile|forr[oó]|choro/],
    ['hiphop', /hip ?hop|\brap\b|boom bap|\btrap\b|grime|drill/],
    ['jazz', /jazz|\bbop\b|hard bop|bebop|swing|big band/],
    ['world', /afro|latin|reggae|\bdub\b|cumbia|world|highlife|calypso|salsa|dancehall|ethio|african|cuban|lovers rock|zouk|kwaito|amapiano/],
    ['dance', /house|techno|garage|\belectro\b|edm|trance|breakbeat|drum and bass|jungle|\bidm\b|dance|acid|club|bass|dubstep|footwork|italo|balearic/],
    ['soul', /soul|r&b|rnb|funk|disco|boogie|motown|gospel|quiet storm/],
    ['electronic', /electronic|downtempo|ambient|trip hop|chill|lo-?fi|synth|experimental|new age|minimal/],
    ['indie', /indie|rock|pop|folk|britpop|punk|wave|shoegaze|psych|singer-songwriter|country|blues/]
  ];
  var FOLDER_FAM = { dance: 'dance', soul: 'soul', jazz: 'jazz', 'hip hop': 'hiphop', brazil: 'brazil', world: 'world', electronic: 'electronic', indie: 'indie', party: 'party' };
  function famOf(g) { g = String(g || '').toLowerCase(); for (var i = 0; i < FAM.length; i++) if (FAM[i][1].test(g)) return FAM[i][0]; return ''; }
  var ZONES = [[95, 'down'], [110, 'hiphop'], [120, 'warm'], [125, 'house'], [132, 'peak'], [145, 'techno'], [1e9, 'dnb']];
  function zoneOf(bpm) { bpm = +bpm; if (!bpm) return ''; for (var i = 0; i < ZONES.length; i++) if (bpm < ZONES[i][0]) return ZONES[i][1]; return ''; }
  function colourRow(tr) {
    thumbRow(tr);
    $$('.crate-tag', tr).forEach(function (c) { if (c.dataset.rfc) return; c.dataset.rfc = '1'; var f = famOf(c.textContent) || FOLDER_FAM[String(c.textContent).trim().toLowerCase()]; c.style.color = famC(f) || 'var(--rf-mute)'; });
    ['.col-bpm', '.col-vb', '.col-gr'].forEach(function (s) { var c = $(s, tr); if (c && !c.children.length && /^\s*[–—-]\s*$/.test(c.textContent)) c.textContent = ''; });
    var pcc = $('.col-pc', tr); if (pcc) { pcc.classList.add('rf-pcl'); pcc.title = 'Open this track: your plays and where it sits'; }
    $$('.genre-tag', tr).forEach(function (g) { var f = famOf(g.textContent); if (f) g.dataset.fam = f; });
    var bp = $('.col-bpm', tr), z = bp && zoneOf(bp.textContent); if (z) bp.dataset.zone = z;
    $$('.rf-f', tr).forEach(function (f) { if (!f.title) f.title = 'Show only ' + f.dataset.v + ' in the list'; });
  }
  function colourSidebar() {
    $$('.sidebar .folder-group').forEach(function (g) { var nm = $('.folder-label span[style]', g), f = nm && FOLDER_FAM[norm(nm.textContent)]; if (f) g.dataset.fam = f; });
    var zs = $$('.sidebar .bpm-zone'), mx = 0, cts = zs.map(function (z) { var c = +((($('.ct', z) || {}).textContent) || '').replace(/[^\d]/g, ''); mx = Math.max(mx, c); return c; });
    zs.forEach(function (z, i) { z.dataset.zone = zoneOf(+z.dataset.bmin + 1); z.style.setProperty('--zw', mx ? (cts[i] / mx).toFixed(3) : '0'); });
    $$('#tag-chips .chip').forEach(function (c) { var f = famOf(c.textContent); if (f) c.dataset.fam = f; });
  }
  /* genre chips looked up once per genre word, not once per row (a whole-page search per row slowed long lists) */
  var SGSEEN = {};
  function hasSg(v) { if (!(v in SGSEEN)) SGSEEN[v] = !!chipFor.sg(v); return SGSEEN[v]; }
  var VIBES = {};
  function enhanceRows(scope) {
    $$('tr:not([data-rf])', scope).forEach(function (tr) {
      tr.setAttribute('data-rf', '1');
      var t = filtered[+tr.dataset.i];
      var a = $('.artist-link', tr);
      if (a && !a.dataset.rfSplit) {
        a.dataset.rfSplit = '1';
        var ns = names(a.dataset.artist || a.textContent);
        a.innerHTML = ns.map(function (n) { return '<span class="rf-name" data-name="' + E(n) + '">' + E(n) + '</span>'; }).join('<span class="rf-sep">, </span>');
      }
      var cp = $('.col-play', tr); if (cp && !$('.rf-add', cp)) cp.insertAdjacentHTML('beforeend', '<span class="rf-add" role="button" title="Add to set">' + SVG.plus + '</span>');
      var al = $('.col-al', tr); if (al && al.textContent && !al.firstElementChild) al.innerHTML = '<span class="rf-alb">' + al.innerHTML + '</span>';
      var yc = $('.col-yr', tr); if (yc && /^\d{4}$/.test(yc.textContent) && +yc.textContent > 1900) yc.innerHTML = '<span class="rf-yr">' + yc.textContent + '</span>';
      var crates = $$('.crate-tag', tr);
      crates.forEach(function (c, k) { c.classList.add('rf-f'); c.dataset.k = 'crate'; c.dataset.v = c.textContent; if (/^uncategori[sz]ed$/i.test(c.textContent)) c.classList.add('rf-uncat'); if (k > 0) c.classList.add('rf-xtra'); });
      if (crates.length > 1) crates[0].insertAdjacentHTML('afterend', '<span class="rf-plus" title="Also in ' + E(crates.slice(1).map(function (c) { return c.textContent; }).join(', ')) + '">+' + (crates.length - 1) + '</span>');
      var vb = $('.vibe-tag', tr); if (vb && vb.textContent) { vb.classList.add('rf-f'); vb.dataset.k = 'vibe'; vb.dataset.v = vb.textContent; vb.dataset.vibe = norm(vb.textContent).replace(/ /g, '-'); }
      $$('.genre-tag', tr).forEach(function (g) { if (hasSg(g.textContent)) { g.classList.add('rf-f'); g.dataset.k = 'sg'; g.dataset.v = g.textContent; } });
      colourRow(tr);
      ['col-al', 'col-yr', 'col-da', 'col-bpm', 'col-pc', 'col-vb', 'col-cr', 'col-gr'].forEach(function (c) { var td = $('.' + c, tr); if (td && !td.textContent.trim()) td.classList.add('rf-empty'); });
      var tp = $('.play-btn', tr); if (tp) tr.classList.add(tp.classList.contains('yt') ? 'rf-src-yt' : tp.classList.contains('sp-search') ? 'rf-src-search' : 'rf-src-sp');
      if (sel != null && +tr.dataset.i === sel) tr.classList.add('rf-sel');
    });
  }
  var tbody = $('#tbody'), sel = null;
  if (tbody) { enhanceRows(tbody); new MutationObserver(function () { enhanceRows(tbody); }).observe(tbody, { childList: true }); }
  function select(i, scroll) {
    $$('#tbody tr.rf-sel').forEach(function (x) { x.classList.remove('rf-sel'); });
    sel = i; if (i == null) return;
    var tr = $('#tbody tr[data-i="' + i + '"]');
    if (!tr) { jumpToIndex(i, true); tr = $('#tbody tr[data-i="' + i + '"]'); }
    if (tr) { tr.classList.add('rf-sel'); if (scroll) tr.scrollIntoView({ block: scroll === 'center' ? 'center' : 'nearest' }); }
  }
  doc.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    var inList = t.closest('#tbody');
    if (inList) {
      var name = t.closest('.rf-name'), link = t.closest('.artist-link'), alb = t.closest('.rf-alb'), yr = t.closest('.rf-yr'), f = t.closest('.rf-f'), add = t.closest('.rf-add');
      var tr = t.closest('tr'), d = tr && filtered[+tr.dataset.i];
      if (add && d) { e.preventDefault(); e.stopPropagation(); addToSet(d); return; }
      if (name || link) {
        /* one click: the old handler still filters the list to this artist; the page opens too. Alt-click filters only.
           Closing the page puts the list back as it was, unless "Filter list to this artist" (or another list action) was used. */
        if (!e.altKey) { if (!snap) snapList(); var nm = name ? name.dataset.name : names(link.dataset.artist)[0]; setTimeout(function () { go('artist', nm); }, 0); }
        if (link) caseOf[String(link.dataset.artist || '').toLowerCase()] = link.dataset.artist;
        return;
      }
      if (alb && d) { e.preventDefault(); e.stopPropagation(); go('record', recordId(d)); return; }
      var pcl = t.closest('td.col-pc'); if (pcl && d) { e.preventDefault(); e.stopPropagation(); go('track', trackRef(d, DATA.indexOf(d))); return; }
      if (yr) { e.preventDefault(); e.stopPropagation(); go('year', yr.textContent); return; }
      if (f) { e.preventDefault(); e.stopPropagation(); applyChip(f.dataset.k, f.dataset.v, true); return; }
      if (tr && !t.closest('a,.play-btn,.qt-edit,.track-sample')) select(+tr.dataset.i);
    }
    var ga = t.closest('.gh-detail-artist');
    if (ga && ga.textContent) { var nmv = names(ga.textContent)[0]; var cl = $('.gh-detail.open .gh-detail-close'); if (cl) cl.click(); go('artist', nmv); }
  }, true);
  var snap = null, keepList = false, caseOf = {};
  function snapList() {
    var tw2 = $('#table-wrap'), ms2 = $('#mobile-search');
    snap = { search: $('#search').value, fs: F.search, ms: ms2 ? ms2.value : '', pages: typeof page !== 'undefined' ? page : 0, top: tw2 ? tw2.scrollTop : 0, y: scrollY, sel: sel };
    keepList = false;
  }
  function restoreList() {
    var s0 = snap; snap = null; if (!s0 || keepList) { keepList = false; return; }
    if (F.search === s0.fs) return;
    $('#search').value = s0.search; var ms2 = $('#mobile-search'); if (ms2) ms2.value = s0.ms;
    F.search = s0.fs; applyFilters();
    for (var k = 0; k < s0.pages; k++) loadMore();
    var tw2 = $('#table-wrap');
    requestAnimationFrame(function () { if (tw2) tw2.scrollTop = s0.top; scrollTo(0, s0.y); if (s0.sel != null) select(s0.sel); });
  }
  function recordId(t) { return (t.al || '') + '|' + (yr(t) || ''); }

  /* keyboard: / and Cmd/Ctrl-K search, arrows select, Enter plays, A adds */
  function searchInput() { return phone() ? ($('#mobile-search') || $('#search')) : $('#search'); }
  window.addEventListener('keydown', function (e) {
    if (snEl && snEl.classList.contains('on')) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeSleeve(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); stepSleeve(e.key === 'ArrowRight' ? 1 : -1); }
      return;
    }
    if (keysEl && keysEl.classList.contains('on') && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); keysEl.classList.remove('on'); return; }
    if (e.key === 'Escape' && room.classList.contains('open')) { e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); shut(); return; }
    var tag = (e.target.tagName || ''), typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { var s = searchInput(); if (s) { e.preventDefault(); s.focus(); s.select(); } return; }
    if (typing) {
      if (e.key === 'Escape' && (e.target.id === 'search' || e.target.id === 'mobile-search') && e.target.value) { e.preventDefault(); e.stopImmediatePropagation(); e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    if (!body.classList.contains('rf') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('button,a,[role=button],summary,dialog,.dlr-overlay,.stats-dash-overlay')) return;
    if (e.key === '/') { var s2 = searchInput(); if (s2) { e.preventDefault(); s2.focus(); s2.select(); } return; }
    if ((e.key === 'f' || e.key === 'F') && room.classList.contains('open') && !phone()) { e.preventDefault(); toggleFull(); return; }
    if (room.classList.contains('open') && !wide()) return;
    if (e.key === '?') { e.preventDefault(); e.stopImmediatePropagation(); keysCard(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k') {
      e.preventDefault(); e.stopImmediatePropagation();
      var n = sel == null ? 0 : Math.max(0, Math.min(filtered.length - 1, sel + (e.key === 'ArrowDown' || e.key === 'j' ? 1 : -1)));
      select(n, true); return;
    }
    if (sel != null && filtered[sel]) {
      if (e.key === 'Enter') { e.preventDefault(); var b = rowBtn(sel); if (b) b.click(); return; }
      if (e.key === 'a' || e.key === 'A') { e.preventDefault(); e.stopImmediatePropagation(); addToSet(filtered[sel]); return; }
      if (e.key === 'o' || e.key === 'O') { e.preventDefault(); e.stopImmediatePropagation(); var ot = filtered[sel]; go('track', trackRef(ot, DATA.indexOf(ot))); return; }
    }
  }, true);

  /* ---------- active filters: removable chips, Clear all, welcome only when it is true ---------- */
  function activeFilters() {
    var out = [];
    if (typeof F === 'undefined') return out;
    if (F.search) { var raw = $('#search').value, orig = caseOf[F.search] || (raw.toLowerCase() === F.search && raw !== F.search ? raw : '') || artistName[norm(F.search)] || raw || F.search; if (orig !== raw && orig.toLowerCase() === F.search) $('#search').value = orig; out.push({ k: 'search', l: '“' + orig + '”' }); }
    if (F.mood) out.push({ k: 'mood', v: F.mood, l: F.mood });
    if (F.quick) { var qc = chipFor.quick(F.quick); out.push({ k: 'quick', v: F.quick, l: qc ? qc.textContent.trim() : F.quick }); }
    if (F.timeDays) out.push({ k: 'days', v: String(F.timeDays), l: F.timeDays === 365 ? 'This year' : 'Last ' + F.timeDays + ' days' });
    [['crates', 'crate'], ['vibes', 'vibe'], ['decades', 'decade'], ['genres', 'sg'], ['tags', 'tag'], ['eras', 'era'], ['subgenres', 'sg']].forEach(function (p) { (F[p[0]] ? [].concat(Array.from(F[p[0]])) : []).forEach(function (v) { out.push({ k: p[1], v: v, l: v, set: p[0] }); }); });
    if (typeof _vinylOnly !== 'undefined' && _vinylOnly) out.push({ k: 'vinyl', l: 'Vinyl only' });
    var bz = $('.bpm-zone.active'); if (bz) out.push({ k: 'bpm', l: bz.childNodes[0].textContent.trim() + ' ' + bz.dataset.bmin + '–' + (bz.dataset.bmax === '999' ? '' : bz.dataset.bmax) + ' BPM' });
    return out;
  }
  function removeFilter(f) {
    if (f.k === 'search') { var s = $('#search'); s.value = ''; var ms = $('#mobile-search'); if (ms) ms.value = ''; F.search = ''; applyFilters(); return; }
    if (f.k === 'vinyl') { toggleVinylOnly(); return; }
    if (f.k === 'bpm') { var bz = $('.bpm-zone.active'); if (bz) toggleBpmZone(bz); return; }
    if (f.k === 'mood') { var m = $('.mood-chip.active-mood[data-mood="' + CSS.escape(f.v) + '"]') || chipFor.mood(f.v); if (m) m.click(); return; }
    if (f.k === 'days') { var d = $('.time-chip.active[data-days="' + CSS.escape(f.v) + '"]') || chipFor.days(f.v); if (d) d.click(); return; }
    var c = null;
    if (f.set === 'genres') c = $('.genre-chip[data-g="' + CSS.escape(f.v) + '"]');
    else if (f.set === 'subgenres') c = $('.sg-chip[data-sg="' + CSS.escape(f.v) + '"]');
    else c = chipFor[f.k] && chipFor[f.k](f.v);
    if (c) c.click(); else if (F[f.set]) { F[f.set].delete(f.v); applyFilters(); }
  }
  var chipRow = doc.createElement('div'); chipRow.className = 'rf-active'; chipRow.setAttribute('aria-label', 'Active filters');
  var tw = $('#table-wrap'); if (tw) tw.parentNode.insertBefore(chipRow, tw);
  chipRow.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var list = activeFilters();
    if (b.dataset.all) { list.slice().reverse().forEach(removeFilter); return; }
    var f = list[+b.dataset.n]; if (f) removeFilter(f);
  });
  function paintFilters() {
    var list = activeFilters();
    body.classList.toggle('rf-filtered', list.length > 0);
    chipRow.innerHTML = list.length ? list.map(function (f, n) { return '<button type="button" data-n="' + n + '" title="Remove">' + E(f.l) + '<i>' + SVG.x + '</i></button>'; }).join('') + '<button type="button" class="rf-clear" data-all="1">Clear all</button>' : '';
  }
  if (window.showSimilar) { var oSS = window.showSimilar; window.showSimilar = function (n) { caseOf[String(n || '').toLowerCase()] = n; return oSS.apply(this, arguments); }; }
  var srch0 = $('#search'); if (srch0) srch0.addEventListener('input', function () { if (srch0.value) caseOf[srch0.value.toLowerCase()] = srch0.value; });
  if (window.applyFilters) { var oAF = window.applyFilters; window.applyFilters = function () { var r = oAF.apply(this, arguments); paintFilters(); return r; }; }
  /* the BPM zone joins the URL state, like mood and vinyl */
  if (window.pushState) {
    var oPS = window.pushState;
    window.pushState = function () {
      var st = history.state, r = oPS.apply(this, arguments);
      fixUrl(st && st.rf ? st : history.state);
      return r;
    };
  }
  function fixUrl(state) {
    var h = (location.hash || '').replace(/^#/, '').split('&').filter(function (p) { return p && !/^(bz|room)=/.test(p); });
    var bz = $('.bpm-zone.active'); if (bz) h.push('bz=' + bz.dataset.bmin + '-' + bz.dataset.bmax);
    if (current) h.push('room=' + encodeURIComponent(current.t) + ':' + encodeURIComponent(current.v));
    var url = location.pathname + location.search + (h.length ? '#' + h.join('&') : '');
    try { history.replaceState(state === undefined ? history.state : state, '', url); } catch (e) {}
  }

  /* ---------- page furniture: search in the nav, one tool row, tidy sidebar, plain glyphs ---------- */
  var nav = null;
  function furniture() {
  nav = $('.music-nav');
  var search = $('#search');
  if (nav && search && !$('.rf-navsearch')) {
    var sw = doc.createElement('div'); sw.className = 'rf-navsearch';
    var brand = $('.music-brand', nav);
    if (brand && brand.nextSibling) nav.insertBefore(sw, brand.nextSibling); else nav.insertBefore(sw, nav.firstChild);
    sw.appendChild(search);
    search.setAttribute('placeholder', 'Search artist, track or album');
    sw.insertAdjacentHTML('beforeend', '<kbd>/</kbd>');
    var about = $('.about-link'); if (about) { about.classList.add('rf-about'); about.textContent = 'About'; nav.appendChild(about); }
  }
  var ms = $('#mobile-search');
  if (ms && nav && !$('.rf-msearch')) { var msw = doc.createElement('div'); msw.className = 'rf-msearch'; nav.parentNode.insertBefore(msw, nav.nextSibling); msw.appendChild(ms); }
  var ctx = $('#s-sort-ctx'); if (ctx) { var t0 = function () { ctx.title = ctx.textContent; }; t0(); new MutationObserver(t0).observe(ctx, { childList: true, characterData: true, subtree: true }); }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { furniture(); paintBar(); }); else furniture();
  setTimeout(furniture, 1500);
  /* one tool row in the context panel */
  var inner = $('.collection-context .cc-inner');
  if (inner) {
    var row = doc.createElement('div'); row.className = 'rf-ccrow';
    $$(':scope > *', inner).forEach(function (el) { if (!el.classList.contains('cc-welcome')) row.appendChild(el); });
    inner.appendChild(row);
  }
  var statsBar = $('.stats-bar'), tryEl = null;
  $$('.main-area > div').forEach(function (d) { if (/^Try today:/.test(d.textContent)) tryEl = d; });
  if (tryEl && statsBar) { tryEl.classList.add('rf-try'); statsBar.appendChild(tryEl); }
  function fitStats() { if (!statsBar) return; statsBar.classList.remove('rf-wrap'); if (statsBar.scrollWidth > statsBar.clientWidth + 2) statsBar.classList.add('rf-wrap'); }
  if (statsBar) { new ResizeObserver(fitStats).observe(statsBar); new MutationObserver(fitStats).observe(statsBar, { childList: true, subtree: true, characterData: true }); }
  /* sidebar order: BPM zones and Vinyl only directly under Browse */
  var side = $('.sidebar');
  if (side) {
    var secs = $$(':scope > div', side), browse = null, bpm = null;
    secs.forEach(function (s) { var l = s.firstElementChild; if (!l || !l.classList.contains('filter-label')) return; var tx = l.textContent; if (/Browse/.test(tx)) browse = s; if (/BPM/.test(tx)) bpm = s; });
    var vt = $('#vinyl-toggle');
    if (browse && bpm) { browse.parentNode.insertBefore(bpm, browse.nextSibling); if (vt) bpm.appendChild(vt); }
    $$(':scope > div', side).forEach(function (sec) {
      var lab = sec.firstElementChild;
      if (!lab || !lab.classList.contains('filter-label')) return;
      sec.classList.add('rf-sec');
      if (/Sub-Genre/i.test(lab.textContent)) { sec.classList.add('rf-sg'); var sgf = $('#subgenre-folders'); var syncSg = function () { sec.classList.toggle('rf-none', !sgf || !sgf.children.length); }; syncSg(); if (sgf) new MutationObserver(syncSg).observe(sgf, { childList: true }); }
      var key = 'rf_sec_' + norm(lab.textContent);
      lab.setAttribute('role', 'button'); lab.tabIndex = 0;
      try { if (localStorage.getItem(key) === '0') sec.classList.add('rf-shut'); } catch (e) {}
      function flip() { var s = sec.classList.toggle('rf-shut'); try { localStorage.setItem(key, s ? '0' : '1'); } catch (e) {} }
      lab.addEventListener('click', flip);
      lab.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    });
  }
  var digGo = $('.dig-inline-go'); if (digGo) { digGo.innerHTML = SVG.dig; digGo.setAttribute('aria-label', 'Dig deeper'); }
  /* plain glyphs: drop decorative emoji from labels (text only; every control and its action stays) */
  var EMO = /(?:[\u{1F000}-\u{1FAFF}]|[☀-⛿]|✨|⭐|⏰|⌚)(?:️|‍(?:[\u{1F000}-\u{1FAFF}]|[☀-⛿]))*\s?/gu;
  function strip(scope) {
    if (!scope) return;
    var w = doc.createTreeWalker(scope, NodeFilter.SHOW_TEXT), n, hit = [];
    while ((n = w.nextNode())) { if (EMO.test(n.nodeValue)) hit.push(n); EMO.lastIndex = 0; }
    hit.forEach(function (t) {
      var host = t.parentElement; if (!host || host.closest('.mp-controls,.qt-edit,svg')) return;
      var next = t.nodeValue.replace(EMO, '');
      if (!next.trim() && !(host.textContent.replace(t.nodeValue, '').trim())) return;
      t.nodeValue = next.replace(/^\s+/, function (s) { return t.previousSibling ? s : ''; });
    });
  }
  ['.sidebar', '.mobile-bar', '.collection-context', '.stats-bar', '#set-builder', '#dig-panel', '#rd-panel'].forEach(function (s) { strip($(s)); });
  if (sb) new MutationObserver(function () { strip(sb); }).observe($('#set-tracks') || sb, { childList: true });
  var cxs = $('.collection-context'); if (cxs) new MutationObserver(function () { strip(cxs); }).observe(cxs, { childList: true, subtree: true, characterData: false });
  /* phone loads at the top */
  if (phone() && !/room=/.test(String(window._musicFindHash || ''))) { scrollTo(0, 0); setTimeout(function () { if (scrollY && !doc.activeElement.matches('input')) scrollTo(0, 0); }, 600); }

  /* ---------- the data room ---------- */
  var room = doc.createElement('aside');
  room.className = 'rf-room'; room.setAttribute('aria-hidden', 'true'); room.setAttribute('aria-label', 'Collection page');
  room.innerHTML = '<div class="rf-room-bar"><button type="button" class="rf-nav rf-home" data-nav="home" aria-label="Back to the list" title="Back to the list (Esc)">' + SVG.home + '<span>Back to the list</span></button><button type="button" class="rf-nav" data-nav="back" aria-label="Back" title="Back">‹</button><button type="button" class="rf-nav" data-nav="fwd" aria-label="Forward" title="Forward">›</button><nav class="rf-crumbs" aria-label="Trail"></nav><button type="button" class="rf-nav rf-fullbtn" data-nav="full" aria-label="Full screen" title="Full screen (f)"></button><button type="button" class="rf-nav rf-linkbtn" data-nav="link" aria-label="Copy a link to this page" title="Copy a link to this page">' + SVG.link + '</button><button type="button" class="rf-x" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div><div class="rf-room-body" tabindex="-1"></div>';
  body.appendChild(room);
  var roomBody = $('.rf-room-body', room), crumbs = $('.rf-crumbs', room);
  var stack = [], pos = -1, current = null, pushed = 0, closing = false, view = 'records', sortBy = '', showAll = false;
  function open() { room.classList.add('open'); room.setAttribute('aria-hidden', 'false'); body.classList.add('rf-room-open'); body.classList.toggle('rf-split', wide()); paintFull(); paintBar(); }
  window.addEventListener('resize', function () { body.classList.toggle('rf-split', wide()); paintBar(); });
  var setFromRoom = false;
  var BASE_TITLE = document.title;
  function afterClose() {
    document.title = BASE_TITLE;
    restoreList();
    if (phone() && setFromRoom && sb && sb.classList.contains('visible') && !sb.classList.contains('minimised') && typeof toggleSetMinimise === 'function') toggleSetMinimise();
    setFromRoom = false;
  }
  var pendingClose = false;
  function shut(keepUrl) {
    if (!room.classList.contains('open')) return;
    room.classList.remove('open'); room.setAttribute('aria-hidden', 'true'); body.classList.remove('rf-room-open');
    current = null;
    if (pushed > 0) { closing = true; pendingClose = true; var n = pushed; pushed = 0; history.go(-n); setTimeout(function () { if (pendingClose) { pendingClose = false; afterClose(); } }, 400); }
    else { fixUrl({ rf: null }); afterClose(); }
  }
  /* runs after the archive's own hashchange handler has re-read the URL */
  window.addEventListener('hashchange', function () { if (pendingClose) { pendingClose = false; setTimeout(afterClose, 0); } });
  function entry(t, v, o) { return { t: t, v: String(v), o: o || null }; }
  function same(a, b) { return a && b && a.t === b.t && norm(a.v) === norm(b.v); }
  function go(type, v, opt) {
    if (!v) return;
    if (type === 'person' && artistIndex()[norm(v)]) type = 'artist';
    if (type === 'year' && !(+v > 1900)) return;
    var e = entry(type, v, opt);
    if (!current || !same(current, e)) { view = 'records'; sortBy = ''; showAll = false; }
    if (room.classList.contains('open') && same(stack[pos], e)) { current = e; render(e); return; }
    if (!room.classList.contains('open')) { stack = []; pos = -1; pushed = 0; }
    stack = stack.slice(0, pos + 1); stack.push(e); pos = stack.length - 1; current = e;
    try { history.pushState({ rf: { pos: pos, e: e } }, ''); pushed++; } catch (er) {}
    fixUrl();
    openAndRender(e);
  }
  window.addEventListener('popstate', function (ev) {
    var s = ev.state && ev.state.rf;
    if (!s && !closing) { var dm = String(location.hash || '').match(/[#&]room=([a-z]+):([^&]+)/); if (dm) s = { pos: 0, e: entry(dm[1], decodeURIComponent(dm[2])) }; }
    if (closing) { closing = false; fixUrl(null); return; }
    if (s && s.e) {
      if (!stack[s.pos] || !same(stack[s.pos], s.e)) { stack = stack.slice(0, s.pos); stack[s.pos] = s.e; }
      pushed = Math.max(0, pushed + (s.pos - pos)); pos = s.pos; current = stack[pos];
      open(); render(current); fixUrl();
    } else if (room.classList.contains('open')) { room.classList.remove('open'); room.setAttribute('aria-hidden', 'true'); body.classList.remove('rf-room-open'); current = null; pushed = 0; fixUrl(); afterClose(); }
  });
  room.addEventListener('click', function (e) {
    var t = e.target;
    var nav = t.closest('.rf-nav');
    if (nav) {
      var k = nav.dataset.nav;
      if (k === 'link') { shareLink(); return; }
      if (k === 'full') { toggleFull(); return; }
      if (k === 'home') shut(); else if (k === 'back' && pos > 0) history.back(); else if (k === 'fwd' && pos < stack.length - 1) history.forward();
      return;
    }
    if (t.closest('.rf-x')) { shut(); return; }
    var crumb = t.closest('.rf-c[data-pos]'); if (crumb) { e.preventDefault(); history.go(+crumb.dataset.pos - pos); return; }
    var g = t.closest('[data-go]');
    if (g) {
      e.preventDefault();
      var k2 = g.dataset.go, v = g.dataset.v;
      if (k2 === 'artist' || k2 === 'label' || k2 === 'person' || k2 === 'year' || k2 === 'record' || k2 === 'track' || k2 === 'day' || k2 === 'week' || k2 === 'month' || k2 === 'season' || k2 === 'lyear' || k2 === 'remember' || k2 === 'drift' || k2 === 'playlist' || k2 === 'issues' || k2 === 'night' || k2 === 'start' || k2 === 'contents' || k2 === 'index' || k2 === 'flip') go(k2, v);
      else if (k2 === 'cratepage') go('crate', v);
      else if (k2 === 'walk') { loadNotes().then(function () { openWalk(v); }); }
      else if (k2 === 'sleeve') { openSleeve(v); }
      else if (k2 === 'yearjump') { keepList = true; snap = null; yearJump(+v); }
      else if (k2 === 'addtrack') { var tA = DATA[+v]; if (tA) { if (!(sb && sb.classList.contains('visible'))) setFromRoom = true; addToSet(tA); } }
      else if (k2 === 'filter-artist') { keepList = true; snap = null; showSimilar(v); if (!wide()) shut(); }
      else if (k2 === 'dig') { keepList = true; digDeeper(v); if (!wide()) shut(); }
      else if (k2 === 'map') { openArtistMap(v); }
      else if (k2 === 'jump') { keepList = true; if (wallOn) setWall(false); jumpTo(+v); }
      else if (k2 === 'view') { view = v; render(current); }
      else if (k2 === 'sort') { sortBy = v; render(current); }
      else if (k2 === 'more') { showAll = true; render(current); }
      else if (k2 === 'credits') { var x = g.parentNode.querySelector('.rf-cr-more'); if (x) { x.hidden = !x.hidden; g.textContent = x.hidden ? g.dataset.l : 'Fewer'; } }
      else if (k2 === 'band') { room.classList.toggle('rf-band-open'); }
      else if (k2 === 'recopen') { openRec(g); }
      else if (chipFor[k2]) { keepList = true; applyChip(k2, v); if (!wide()) shut(); }
      return;
    }
    var p = t.closest('.rf-play'); if (p) { e.preventDefault(); if (p.dataset.q) playQueue(JSON.parse(p.dataset.q), +(p.dataset.qi || 0)); return; }
    var ad = t.closest('.rf-tadd'); if (ad) { e.preventDefault(); var tr = DATA[+ad.dataset.i]; if (tr) { if (!(sb && sb.classList.contains('visible'))) setFromRoom = true; addToSet(tr); } return; }
  });
  function jumpTo(i) {
    var t = DATA[i]; if (!t) return;
    var k = filtered.indexOf(t);
    if (k < 0) { var s = $('#search'); s.value = t.t; s.dispatchEvent(new Event('input', { bubbles: true })); if (F.search !== t.t.toLowerCase()) { F.search = t.t.toLowerCase(); applyFilters(); } k = filtered.indexOf(t); }
    if (!wide()) shut();
    setTimeout(function () { if (k >= 0) select(k, 'center'); }, 30);
  }

  var CNT = {}, YEARS = null;
  function recCount(kind, name) {
    var k = kind + ':' + norm(name); if (CNT[k] != null) return CNT[k];
    var idxs = [];
    if (kind === 'label') { var e = NOTES.labels[norm(name)]; if (e) Object.keys(e.keys).forEach(function (rk) { idxs = idxs.concat(NOTES.tracksOf[rk] || []); }); }
    else if (kind === 'person') { if (artistIndex()[norm(name)]) return (CNT[k] = recCount('artist', name)); idxs = personIdxs(NOTES.people[norm(name)]); }
    else if (kind === 'artist') idxs = artistIndex()[norm(name)] || [];
    return (CNT[k] = idxs.length ? groupRecords(idxs).length : 0);
  }
  function personIdxs(p) {
    var idxs = []; if (!p) return idxs;
    Object.keys(p.on).forEach(function (rk) { var o = p.on[rk], tr = Object.keys(o.tracks); (NOTES.tracksOf[rk] || []).forEach(function (i) { if (o.rel || tr.indexOf(DATA[i].t) >= 0) idxs.push(i); }); });
    return idxs;
  }
  function link(kind, v, text, cls, count) { return '<a href="#" class="rf-l' + (cls ? ' ' + cls : '') + '" data-go="' + kind + '" data-v="' + E(v) + '">' + E(text == null ? v : text) + (count ? '<small>' + count + '</small>' : '') + '</a>'; }
  function head(kind, title, facts, actions, art, extra) {
    return '<header class="rf-h">' + (art || '') + '<div class="rf-h-t"><div class="rf-eyebrow">' + E(kind) + '</div><h2>' + E(title) + '</h2>' + (facts ? '<p class="rf-facts">' + facts + '</p>' : '') + (extra || '') + '</div>' + (actions ? '<div class="rf-actions">' + actions + '</div>' : '') + '</header>';
  }
  function sec(title, html, note, cls) { return html ? '<section class="rf-s' + (cls ? ' ' + cls : '') + '"><h3><span class="rf-s-t">' + E(title) + '</span>' + (note ? '<small>' + note + '</small>' : '') + '</h3>' + html + '</section>' : ''; }
  function dot() { return '<span class="rf-dot"> · </span>'; }
  function bpmTxt(t) { return (t.tq ? '~' : '') + Math.round(t.tp); }
  function playAllBtn(lines) {
    var sids = lines.filter(function (l) { return l.sp; }).map(function (l) { return l.t.sid; });
    var n = lines.length, p = sids.length;
    if (!p) return '<span class="rf-btn is-off">None of these ' + n + ' play on Spotify</span>';
    return '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify(sids)) + '" data-qi="0">' + SVG.play + 'Play all<small>' + (p === n ? p : p + ' of ' + n) + '</small></button>';
  }
  function queueOf(lines) { return lines.filter(function (l) { return l.sp; }).map(function (l) { return l.t.sid; }); }
  function lineRow(l, q, saved, opt) {
    var t = l.t, sv = saved[trackKey(t)], qi = l.sp ? q.indexOf(t.sid) : -1;
    return '<li' + (l.sp ? ' data-sid="' + t.sid + '"' : '') + '>' +
      (l.sp ? '<button type="button" class="rf-tplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(t.t) + '"></button>' : '<span class="rf-tplay is-off" title="Not on Spotify"></span>') +
      '<span class="rf-tt"><a href="#" class="rf-jump" data-go="jump" data-v="' + l.i + '" title="Show in the list">' + E(t.t) + '</a>' + (l.versions > 1 ? '<span class="rf-ver" title="' + l.versions + ' versions in the archive">' + l.versions + ' versions</span>' : '') + (opt && opt.showArtist ? ' <span class="rf-by">' + names(t.a).map(function (n) { return link('artist', n); }).join(', ') + '</span>' : '') + '</span>' +
      '<span class="rf-marks">' + (l.vy ? '<span class="rf-mk rf-vy" title="On vinyl">LP</span>' : '') + (sv ? '<span class="rf-mk rf-sv" title="Saved in ' + E(sv.join(', ')) + '">Saved</span>' : '') + '</span>' +
      '<span class="rf-bpm">' + (t.tp > 0 ? bpmTxt(t) : '') + '</span>' +
      '<a href="#" class="rf-pc rf-pcl" data-go="track" data-v="' + E(trackRef(t, l.i)) + '" title="Open this track: your plays and where it sits">' + (l.pc ? fmt(l.pc) : '') + '</a>' +
      '<button type="button" class="rf-tadd" data-i="' + l.i + '" title="Add to set" aria-label="Add ' + E(t.t) + ' to set">' + SVG.plus + '</button></li>';
  }
  function catLine(rec, here) {
    var bits = [], labs = rec.labels.map(function (l) { return { name: l.name, cat: cleanCat(l.cat) }; });
    if (labs.length) {
      var cats = labs.map(function (l) { return l.cat; }).filter(Boolean), oneCat = cats.length && cats.every(function (c) { return c === cats[0]; });
      bits.push(labs.map(function (l) {
        var lk = norm(l.name), n = recCount('label', l.name), isHere = here && here.t === 'label' && norm(here.v) === lk;
        var nm = n > 1 && !isHere ? '<a href="#" class="rf-l" data-go="label" data-v="' + E(l.name) + '" title="' + n + ' records on ' + E(l.name) + ' in the archive">' + E(l.name) + '</a>' : '<span>' + E(l.name) + '</span>';
        return nm + (!oneCat && l.cat ? ' <span class="rf-cat">' + E(l.cat) + '</span>' : '');
      }).join(' / '));
      if (oneCat) bits.push('<span class="rf-cat">' + E(cats[0]) + '</span>');
    } else bits.push('<span class="rf-none">no label data yet</span>');
    if (rec.year) bits.push(here && here.t === 'year' && +here.v === +rec.year ? '<span>' + rec.year + '</span>' : link('year', rec.year));
    var fc = [rec.note && rec.note.f ? rec.note.f.split(',')[0].trim() : '', rec.note && rec.note.co || ''].filter(Boolean).join(', ');
    if (fc) bits.push('<span>' + E(fc) + '</span>');
    if (rec.note) bits.push('<span class="rf-prov" title="' + (rec.note.k === 'owned' ? 'Label and credits from the copy on the shelf' : 'Label and credits from the earliest matching Discogs pressing') + '">' + (rec.note.k === 'owned' ? 'your copy' + boughtText(rec.did || rec.note.u) : 'Discogs match, not your copy') + '</span>');
    return '<p class="rf-catline">' + bits.join(dot()) + '</p>';
  }
  function creditsGrid(rec, here) {
    if (!rec.note || !rec.note.cr || !rec.note.cr.length) return '<p class="rf-none rf-cr-none">No credits on file yet.</p>';
    function row(c) {
      return '<div class="rf-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (n) {
        var k = norm(n), isHere = here && (here.t === 'person' || here.t === 'artist') && norm(here.v) === k;
        if (isHere) return '<span class="rf-plain is-here">' + E(n) + '</span>';
        var cnt = recCount('person', n);
        return cnt > 1 ? link(artistIndex()[k] ? 'artist' : 'person', n, null, '', cnt) : '<span class="rf-plain">' + E(n) + '</span>';
      }).join(', ') + '</span></div>';
    }
    var cr = rec.note.cr, first = cr.slice(0, 5).map(row).join(''), rest = cr.slice(5).map(row).join('');
    return '<div class="rf-credits">' + first + (rest ? '<div class="rf-cr-more" hidden>' + rest + '</div><button type="button" class="rf-morebtn" data-go="credits" data-l="All ' + cr.length + ' credits">All ' + cr.length + ' credits</button>' : '') + '</div>';
  }
  function recordBlock(rec, q, saved, opt) {
    var src = rec.did ? '<a class="rf-ext" href="https://www.discogs.com/release/' + E(rec.did) + '" target="_blank" rel="noopener">Discogs ↗</a>' : '';
    var tracks = rec.idx.map(function (i) { return DATA[i]; });
    var ri = pageRecs.push({ rec: rec, q: q, saved: saved, opt: opt }) - 1, rq = queueOf(rec.lines);
    var title = opt && opt.here && opt.here.t === 'record' ? '<span>' + E(rec.album) + '</span>' : link('record', rec.album + '|' + (tracks[0].r || ''), rec.album);
    return '<article class="rf-rec' + (opt && opt.focus ? ' is-focus' : '') + '">' +
      '<div class="rf-rec-h">' + sleeve(tracks, rec.did, 52, '', rec) + '<div class="rf-rec-t"><h4>' + title + (rec.vinyl ? ' <span class="rf-mk rf-vy">LP</span>' : '') + '</h4>' +
      (opt && opt.showArtist ? '<p class="rf-recby">' + (rec.various ? 'Various Artists' : link('artist', rec.artist)) + '</p>' : '') + catLine(rec, opt && opt.here) + '</div>' +
      '<div class="rf-rec-r">' + (rq.length ? '<button type="button" class="rf-recplay rf-play" data-q="' + E(JSON.stringify(rq)) + '" data-qi="0" title="Play this record" aria-label="Play ' + E(rec.album) + '">' + SVG.play + '</button>' : '') + (rec.plays ? '<span class="rf-pcs">' + fmt(rec.plays) + '<small>' + (rec.plays === 1 ? 'play' : 'plays') + '</small></span>' : '') + src + '</div></div>' +
      creditsGrid(rec, opt && opt.here) +
      '<ol class="rf-tracks">' + TRHEAD + rec.lines.map(function (l) { return lineRow(l, q, saved, opt); }).join('') + '</ol>' +
      (hasMore(rec) ? '<button type="button" class="rf-open" data-go="recopen" data-r="' + ri + '" aria-expanded="false">' + openLabel(rec) + '</button><div class="rf-rec-more" hidden></div>' : '') + '</article>';
  }
  function singlesBlock(recs, q, saved, opt) {
    if (!recs.length) return '';
    return '<div class="rf-singles"><ol class="rf-tracks rf-slist">' + recs.map(function (r) {
      var l = r.lines[0], t = l.t, ri = pageRecs.push({ rec: r, q: q, saved: saved, opt: opt, single: true }) - 1;
      return lineRow(l, q, saved, opt).replace(/<\/li>$/, '<button type="button" class="rf-open is-mini" data-go="recopen" data-r="' + ri + '" aria-expanded="false" title="Open this record here" aria-label="Open ' + E(r.album) + ' here">' + CHEV + '</button></li><li class="rf-single-more" hidden></li>').replace('<span class="rf-marks">', '<span class="rf-from">' + link('record', r.album + '|' + (t.r || ''), r.album) + (r.year ? ' · ' + (opt && opt.here && opt.here.t === 'year' ? r.year : link('year', r.year)) : '') + '</span><span class="rf-marks">');
    }).join('') + '</ol></div>';
  }
  function mosaic(recs) {
    var withArt = recs.filter(function (r) { return artFor(r.idx.map(function (i) { return DATA[i]; }), r.did); }).slice(0, 4);
    if (withArt.length >= 4) return '<div class="rf-mosaic">' + withArt.map(function (r) { return sleeve(r.idx.map(function (i) { return DATA[i]; }), r.did, 48, '', r); }).join('') + '</div>';
    var r0 = withArt[0] || recs.slice().sort(function (a, b) { return (b.labels.length - a.labels.length) || (b.plays - a.plays); })[0]; if (!r0) return '';
    return '<div class="rf-mosaic is-one">' + sleeve(r0.idx.map(function (i) { return DATA[i]; }), r0.did, 96, '', r0) + '</div>';
  }
  function windows(idxs) {
    var w = { p1: 0, p2: 0, p3: 0, p5: 0, p7: 0, p10: 0, pc: 0 };
    idxs.forEach(function (i) { var t = DATA[i]; Object.keys(w).forEach(function (k) { w[k] += t[k] || 0; }); });
    return { total: w.pc, v: [w.pc - w.p10, w.p10 - w.p7, w.p7 - w.p5, w.p5 - w.p3, w.p3 - w.p2, w.p2 - w.p1, w.p1], l: ['to 2016', '2016–19', '2019–21', '2021–23', '2023–24', '2024–25', 'past year'] };
  }
  function spark(vals, labels, unit) {
    var max = Math.max.apply(null, vals.concat([1]));
    return '<div class="rf-bars">' + vals.map(function (v, i) { return '<div class="rf-bar" title="' + E(labels[i] + ': ' + fmt(v) + ' ' + unit) + '"><b>' + (v ? fmt(v) : '') + '</b><i style="height:' + (v ? Math.max(3, Math.round(v / max * 40)) : 1) + 'px"></i><span>' + E(labels[i]) + '</span></div>'; }).join('') + '</div>';
  }
  function mini(vals) {
    var max = Math.max.apply(null, vals.concat([1]));
    return '<span class="rf-minibars" aria-hidden="true">' + vals.map(function (v) { return '<i style="height:' + (v ? Math.max(2, Math.round(v / max * 18)) : 1) + 'px"></i>'; }).join('') + '</span>';
  }
  function addedByYear(idxs) {
    var by = {}; idxs.forEach(function (i) { var d = DATA[i].da; if (d) { var y = Math.floor(d / 100); by[y] = (by[y] || 0) + 1; } });
    var ys = Object.keys(by).map(Number).sort(); if (!ys.length) return null;
    var all = []; for (var y = ys[0]; y <= ys[ys.length - 1]; y++) all.push(y);
    return { v: all.map(function (y) { return by[y] || 0; }), l: all.map(function (y) { return "’" + String(y).slice(2); }) };
  }
  function arcSvg(o) {
    var max = Math.max.apply(null, o.c.concat([1])), w = 160, h = 22, n = o.c.length;
    var pts = o.c.map(function (v, i) { return (n > 1 ? i / (n - 1) * w : 0).toFixed(1) + ',' + (h - v / max * (h - 2) - 1).toFixed(1); }).join(' ');
    return '<svg class="rf-arc" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '"/></svg>';
  }
  function moments(nameKeys) {
    var out = [];
    function mine(a) { return names(a).some(function (n) { return nameKeys.indexOf(norm(n)) >= 0; }); }
    (window.BINGES || []).filter(function (b) { return mine(b.a); }).forEach(function (b) { out.push('<li><span class="rf-k">Binge</span>' + E(b.al) + ' <span class="rf-mute">· ' + plural(b.n, 'play') + ' on ' + E(b.dl) + '</span></li>'); });
    (window.OBSESS || []).filter(function (o) { return mine(String(o.l).split(' — ')[0]); }).slice(0, 4).forEach(function (o) {
      var peak = o.c.indexOf(Math.max.apply(null, o.c)), sy = +o.start.slice(0, 4), sm = +o.start.slice(5, 7) - 1 + peak;
      out.push('<li><span class="rf-k">Obsession</span>' + E(String(o.l).split(' — ').slice(1).join(' — ')) + ' ' + arcSvg(o) + ' <span class="rf-mute">· ' + plural(o.pc, 'play') + ', peaked ' + MON[sm % 12] + ' ' + (sy + Math.floor(sm / 12)) + '</span></li>');
    });
    (window.TRIPS && TRIPS.items || []).filter(function (tr) { return (tr.arts || []).some(function (a) { return nameKeys.indexOf(norm(a)) >= 0; }); }).slice(0, 4).forEach(function (tr) {
      var others = tr.arts.filter(function (a) { return nameKeys.indexOf(norm(a)) < 0; });
      out.push('<li><span class="rf-k">Rabbit hole</span>' + E(tr.s) + ' → ' + E(tr.e) + ' <span class="rf-mute">· ' + plural(tr.n, 'play') + (others.length ? ', with ' : '') + '</span>' + others.map(function (a) { return artistIndex()[norm(a)] ? link('artist', a) : E(a); }).join(', ') + '</li>');
    });
    (window.PLAYLISTED && PLAYLISTED.items || []).filter(function (p) { return mine(p.a); }).forEach(function (p) { out.push('<li><span class="rf-k">Banker</span>' + E(p.t) + ' <span class="rf-mute">· in ' + p.n + ' of ' + PLAYLISTED.total + ' playlists</span></li>'); });
    (window.HUNT && HUNT.items || []).filter(function (h) { return mine(h.a); }).forEach(function (h) { out.push('<li><span class="rf-k">Hunted</span>' + E(h.t) + ' <span class="rf-mute">· searched ' + E(h.d) + ', ' + plural(h.n, 'play') + ' since</span></li>'); });
    return out;
  }
  function band(idxs, nameKeys) {
    /* one quiet line, details on click */
    var w = windows(idxs), add = addedByYear(idxs), mo = nameKeys ? moments(nameKeys) : [];
    var first = Infinity, last = 0; idxs.forEach(function (i) { var t = DATA[i]; if (t.fp && t.fp < first) first = t.fp; if (t.lp && t.lp > last) last = t.lp; });
    var r1 = [], r2 = [];
    if (w.total) r1.push('<b>' + fmt(w.total) + '</b> ' + (w.total === 1 ? 'play' : 'plays') + ' ' + mini(w.v));
    if (first < Infinity) r1.push('first ' + ym(first) + (last ? ', last ' + ym(last) : ''));
    if (add) r2.push('added ' + mini(add.v) + ' ' + (add.l.length > 1 && add.l[0] !== add.l[add.l.length - 1] ? add.l[0] + '–' + add.l[add.l.length - 1] : add.l[0]));
    if (mo.length) r2.push(mo.length + ' listening moment' + (mo.length > 1 ? 's' : ''));
    if (!r1.length && !r2.length) return '';
    var bandRow = function (a) { return a.length ? '<span class="rf-band-r">' + a.map(function (b, i) { return '<span class="rf-band-i">' + (i ? '<span class="rf-dot"> · </span>' : '') + b + '</span>'; }).join('') + '</span>' : ''; };
    var details = '<div class="rf-band-d"><div class="rf-two">' + (w.total ? '<div><h5>Plays, by how long ago</h5>' + spark(w.v, w.l, 'plays') + '</div>' : '') + (add ? '<div><h5>Added to the archive</h5>' + spark(add.v, add.l, 'added') + '</div>' : '') + '</div>' + (mo.length ? '<ul class="rf-moments">' + mo.join('') + '</ul>' : '') + '</div>';
    return '<button type="button" class="rf-band" data-go="band" title="Show the listening details">' + '<span class="rf-band-rows">' + bandRow(r1) + bandRow(r2) + '</span><i class="rf-band-c">Details</i></button>' + details;
  }
  function counts(lines, f) { var c = {}; lines.forEach(function (l) { [].concat(f(l.t, l) || []).forEach(function (v) { if (v) c[v] = (c[v] || 0) + 1; }); }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return [k, c[k]]; }); }
  function chipList(kind, arr, max, here) { return arr.slice(0, max || 12).filter(function (x) { return !(here && here.t === kind && norm(here.v) === norm(x[0])); }).map(function (x) { return '<a href="#" class="rf-chip" data-go="' + kind + '" data-v="' + E(x[0]) + '">' + E(x[0]) + '<small>' + fmt(x[1]) + '</small></a>'; }).join(''); }
  function tracksTable(lines, saved) {
    var key = sortBy || 'plays', dir = key === 'title' || key === 'record' || key === 'crate' ? 1 : -1;
    var get = { title: function (l) { return l.t.t.toLowerCase(); }, record: function (l) { return (l.rec && l.rec.album || '').toLowerCase(); }, year: function (l) { return yr(l.t); }, bpm: function (l) { return l.t.tp || 0; }, plays: function (l) { return l.pc; }, crate: function (l) { return (l.t.c || [])[0] || ''; }, lp: function (l) { return l.vy; } }[key];
    var arr = lines.slice().sort(function (a, b) { var x = get(a), y = get(b); return x < y ? -dir : x > y ? dir : 0; });
    var q = queueOf(arr);
    function th(k, l) { return '<button type="button" data-go="sort" data-v="' + k + '"' + (k === key ? ' class="is-on"' : '') + '>' + l + '</button>'; }
    return '<div class="rf-flat"><div class="rf-flat-h"><span></span>' + th('title', 'Title') + th('record', 'Record') + th('year', 'Year') + th('bpm', 'BPM') + th('plays', 'Plays') + th('crate', 'Crate') + th('lp', 'LP') + '<span></span></div>' +
      '<ol class="rf-tracks rf-flat-b">' + arr.map(function (l) {
        var t = l.t, qi = l.sp ? q.indexOf(t.sid) : -1;
        return '<li' + (l.sp ? ' data-sid="' + t.sid + '"' : '') + '>' + (l.sp ? '<button type="button" class="rf-tplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '"></button>' : '<span class="rf-tplay is-off"></span>') +
          '<span class="rf-tt"><a href="#" class="rf-jump" data-go="jump" data-v="' + l.i + '">' + E(t.t) + '</a></span><span class="rf-c2">' + (l.rec ? link('record', l.rec.album + '|' + (t.r || ''), l.rec.album) : '') + '</span><span class="rf-n">' + (yr(t) || '–') + '</span><span class="rf-n">' + (t.tp > 0 ? bpmTxt(t) : '') + '</span><span class="rf-n">' + (l.pc ? fmt(l.pc) : '') + '</span><span class="rf-c3"><i style="background:' + E(crateColor(t)) + '"></i>' + E((t.c || [])[0] || '') + '</span><span>' + (l.vy ? '<span class="rf-mk rf-vy">LP</span>' : '') + '</span>' +
          '<button type="button" class="rf-tadd" data-i="' + l.i + '" title="Add to set">' + SVG.plus + '</button></li>';
      }).join('') + '</ol></div>';
  }
  function ndPick(cands) {
    var seen = {}, out = [];
    cands.forEach(function (c) { if (!c || out.length >= 3) return; if (c[0] === 'person' && artistIndex()[norm(c[1])]) c = ['artist', c[1], c[2], c[3]]; var k = c[0] + ':' + norm(c[1]); if (seen[k] || (current && current.t === c[0] && norm(current.v) === norm(c[1]))) return; seen[k] = 1; out.push(c); });
    return out;
  }
  function ndLine(out) { return out.length ? '<p class="rf-ndline"><span>Keep digging</span>' + out.map(function (c) { return '<a href="#" data-go="' + c[0] + '" data-v="' + E(c[1]) + '" title="' + E(c[2]) + '">' + E(c[3] || c[1]) + '</a>'; }).join('<span class="rf-dot"> · </span>') + '</p>' : ''; }
  function nextDoor(out) {
    return sec('Keep digging', '<div class="rf-next">' + (out || []).map(function (c) { var u = doorArt(c); return '<a href="#" class="rf-nd has-art" data-go="' + c[0] + '" data-v="' + E(c[1]) + '"><span class="rf-nd-art' + (u ? '' : ' is-none') + '"' + (u ? ' style="background-image:url(&quot;' + E(u) + '&quot;)"' : '') + '></span><b>' + E(c[3] || c[1]) + '</b><span>' + E(c[2]) + '</span></a>'; }).join('') +
      '</div>');
  }
  function splitRecs(recs) { var full = recs.filter(function (r) { return r.lines.length > 1 || (r.note && r.note.cr && r.note.cr.length); }); return { full: full, singles: recs.filter(function (r) { return full.indexOf(r) < 0; }) }; }
  function recFacts(recs) { var sp = splitRecs(recs), out = []; if (sp.full.length) out.push(plural(sp.full.length, 'record')); if (sp.singles.length) out.push(plural(sp.singles.length, 'single')); return out.join(' + '); }
  function topPerson(recs, excludeKey) {
    var best = null;
    var keys = {}; recs.forEach(function (r) { if (r.key) keys[r.key] = 1; });
    Object.keys(NOTES.people).forEach(function (pk) {
      if (pk === excludeKey) return;
      var p = NOTES.people[pk], here = 0, total = Object.keys(p.on).length;
      Object.keys(p.on).forEach(function (rk) { if (keys[rk]) here++; });
      if (!here || total < 2) return;
      var rl = []; Object.keys(p.on).forEach(function (rk) { if (keys[rk]) Object.keys(p.on[rk].roles).forEach(function (x) { if (rl.indexOf(x) < 0) rl.push(x); }); });
      var mus = rl.filter(function (x) { return !NONMUSIC.test(x); }), score = (mus.length ? 1e6 : 0) + total * 10 + here;
      if (!best || score > best.score) best = { name: p.name, here: here, total: total, score: score, roles: mus.length ? mus : rl };
    });
    if (best) { best.total = recCount('person', best.name); }
    return best;
  }
  function topLabel(recs, excludeKey) {
    var c = {}; recs.forEach(function (r) { r.labels.forEach(function (l) { var k = norm(l.name); if (k !== excludeKey) c[k] = (c[k] || 0) + 1; }); });
    var k = Object.keys(c).sort(function (a, b) { return labelRecs(b) - labelRecs(a); })[0];
    return k ? { name: NOTES.labels[k].name, total: recCount('label', NOTES.labels[k].name) } : null;
  }
  function topYear(recs, exclude) {
    var c = {}; recs.forEach(function (r) { if (r.year > 1900 && +r.year !== +exclude) c[r.year] = (c[r.year] || 0) + 1; });
    var y = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]; if (!y) return null;
    var n = 0; DATA.forEach(function (t) { if (yr(t) === +y) n++; });
    return { y: y, n: n };
  }

  /* ---------- the page takes its colour from the sleeve (Spotify desktop, 2015) ---------- */
  var TINT = {};
  try { TINT = JSON.parse(sessionStorage.getItem('rf_tint') || '{}') || {}; } catch (e) {}
  function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, s, l]; }
  function settle(q) { var s = q[1] < 0.12 ? q[1] * 0.6 : Math.min(0.62, Math.max(0.38, q[1])), l = Math.min(0.4, Math.max(0.28, q[2])); return 'hsl(' + Math.round(q[0]) + ' ' + Math.round(s * 100) + '% ' + Math.round(l * 100) + '%)'; }
  function sleeveColour(url) {
    if (TINT[url]) return Promise.resolve(TINT[url]);
    return new Promise(function (res) {
      var img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = function () {
        var out = null;
        try {
          var n = 24, cv = doc.createElement('canvas'); cv.width = cv.height = n;
          var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, n, n);
          var d = cx.getImageData(0, 0, n, n).data, bins = [], all = [0, 0, 0], cw = 0, px = d.length / 4, best = null;
          for (var i = 0; i < d.length; i += 4) {
            var p = hsl(d[i], d[i + 1], d[i + 2]); all[0] += d[i]; all[1] += d[i + 1]; all[2] += d[i + 2];
            if (p[1] < 0.18 || p[2] < 0.1 || p[2] > 0.9) continue;
            var k = Math.floor(p[0] / 30) % 12, w = p[1] * (1 - Math.abs(p[2] - 0.5)), b = bins[k] || (bins[k] = [0, 0, 0, 0]);
            b[0] += d[i] * w; b[1] += d[i + 1] * w; b[2] += d[i + 2] * w; b[3] += w; cw += w;
          }
          bins.forEach(function (b) { if (b && (!best || b[3] > best[3])) best = b; });
          out = settle(best && cw > px * 0.04 ? hsl(best[0] / best[3], best[1] / best[3], best[2] / best[3]) : hsl(all[0] / px, all[1] / px, all[2] / px));
          TINT[url] = out; try { sessionStorage.setItem('rf_tint', JSON.stringify(TINT)); } catch (e) {}
        } catch (e) {}
        res(out);
      };
      img.onerror = function () { res(null); };
      img.src = url;
    });
  }
  function paintTint(s) {
    var el = $('.rf-h .rf-sl', roomBody), m = el && /url\(["']?([^"')]+)/.exec(el.style.backgroundImage || '');
    function setT(col) { if (current !== s) return; if (col) { room.style.setProperty('--rf-tint', col); room.classList.add('rf-tinted'); } else room.classList.remove('rf-tinted'); }
    if (m) { sleeveColour(m[1]).then(setT); return; }
    var dt = el && $('i', el), cc = dt && getComputedStyle(dt).backgroundColor, mm = cc && /(\d+),\s*(\d+),\s*(\d+)/.exec(cc);
    setT(mm ? settle(hsl(+mm[1], +mm[2], +mm[3])) : null);
  }

  function render(s) {
    roomBody.innerHTML = '<p class="rf-loading">Pulling the sleeve…</p>';
    paintCrumbs();
    return Promise.all([loadNotes(), (s.t === 'day' || s.t === 'week') ? loadOtd() : null, s.t === 'artist' ? loadGigs() : null, loadBought(), /^(track|artist|record|playlist|drift|lyear|index)$/.test(s.t) ? loadLedger() : null]).then(function () {
      if (current !== s) return;
      pageRecs = [];
      var html = '';
      try { html = s.t === 'artist' ? artistPage(s.v, s.o) : s.t === 'record' ? recordPage(s.v) : s.t === 'label' ? labelPage(s.v) : s.t === 'person' ? personPage(s.v) : s.t === 'year' ? yearPage(s.v) : s.t === 'track' ? trackPage(s.v) : s.t === 'day' ? dayPage(s.v) : s.t === 'crate' ? cratePage(s.v) : s.t === 'week' ? weekPage(s.v) : s.t === 'month' ? monthPage(s.v) : s.t === 'season' ? seasonPage(s.v) : s.t === 'lyear' ? lyearPage(s.v) : s.t === 'remember' ? rememberPage() : s.t === 'drift' ? driftPage(s.v) : s.t === 'playlist' ? playlistPage(s.v) : s.t === 'issues' ? issuesPage() : s.t === 'night' ? nightPage(s.v) : s.t === 'start' ? startPage() : s.t === 'contents' ? contentsPage() : s.t === 'index' ? indexPage(s.v) : s.t === 'flip' ? flipPage() : ''; } catch (err) { html = '<p class="rf-loading">Could not build this page: ' + E(err.message) + '</p>'; }
      if (html && /^(track|crate|playlist|lyear|issues|drift|day|week|month|season|remember|index|night|start|contents)$/.test(s.t) && html.indexOf('class="rf-next"') < 0) html += nextDoor(doorsFor(s));
      roomBody.innerHTML = html || '<p class="rf-loading">Nothing in the archive for ' + E(s.v) + '.</p>';
      if (s.t === 'flip') mountBin();
      roomBody.scrollTop = 0;
      var f = $('.rf-rec.is-focus', roomBody); if (f) f.scrollIntoView({ block: 'start' });
      markPlaying(); paintCrumbs(); paintTint(s); dropHint(); fitHead(); upLead(); try { document.title = label(s) + ' · DJ Archive'; } catch (er) {}
    });
  }
  function label(e) { if (e.t === 'day') return dayLabel(e.v); if (e.t === 'week') return 'Week of ' + dayLabel(e.v); if (e.t === 'month') return 'Your ' + MONL[+e.v - 1] + 's'; if (e.t === 'season') return 'Your ' + e.v + 's'; if (e.t === 'lyear') return 'Your ' + e.v; if (e.t === 'remember') return 'Remember these?'; if (e.t === 'drift') return 'Taste drift'; if (e.t === 'issues') return 'All issues'; if (e.t === 'start') return 'Start here'; if (e.t === 'contents') return 'Contents'; if (e.t === 'flip') return 'Flip the crate'; if (e.t === 'index') return ((IDX || {})[e.v] || ['Browse'])[0]; if (e.t === 'night') return (NIGHT && NIGHT.built && NIGHT.built.name) || 'Build a night'; if (e.t === 'track') { var tk = DATA[trackIdx(e.v)]; return tk ? tk.t : 'Track'; } return e.t === 'record' ? e.v.split('|')[0] : e.v; }
  function paintCrumbs() {
    var path = stack.slice(0, pos + 1);
    crumbs.innerHTML = path.map(function (c, i) { return (i ? '<span class="rf-cs">/</span>' : '') + (i === pos ? '<span class="rf-c is-on">' + E(label(c)) + '</span>' : '<a href="#" class="rf-c" data-pos="' + i + '">' + E(label(c)) + '</a>'); }).join('');
    var b = $('[data-nav="back"]', room), f = $('[data-nav="fwd"]', room);
    if (b) b.disabled = pos <= 0; if (f) f.disabled = pos >= stack.length - 1;
    requestAnimationFrame(function () { var lc = crumbs.lastElementChild, many = crumbs.querySelectorAll('.rf-c').length > 1; crumbs.scrollLeft = many && lc && crumbs.scrollWidth > crumbs.clientWidth + 1 ? Math.max(0, lc.offsetLeft - 28) : 0; crumbs.classList.toggle('is-over', crumbs.scrollLeft > 0); });
  }
  function shelfChips(lines, here) {
    return '<div class="rf-chips">' + chipList('crate', counts(lines, function (t) { return t.c; }), 8, here) + chipList('vibe', counts(lines, function (t) { return t.vb; }), 6, here) + chipList('decade', counts(lines, function (t) { return yr(t) ? Math.floor(yr(t) / 10) * 10 + 's' : ''; }), 6, here) + '</div>';
  }
  function viewSwitch() { return '<div class="rf-switch"><button type="button" data-go="view" data-v="records"' + (view === 'records' ? ' class="is-on"' : '') + '>Records</button><button type="button" data-go="view" data-v="tracks"' + (view === 'tracks' ? ' class="is-on"' : '') + '>All tracks</button></div>'; }
  function recordsAndSingles(recs, q, saved, opt) {
    var sp = splitRecs(recs), full = sp.full, singles = sp.singles;
    return full.map(function (r) { return recordBlock(r, q, saved, opt); }).join('') + (singles.length ? '<h4 class="rf-subh">Singles and one-track records <small>' + singles.length + '</small></h4>' + singlesBlock(singles, q, saved, opt) : '');
  }

  function artistPage(name, opt) {
    var key = norm(name), idxs = artistIndex()[key];
    if (!idxs) return '';
    var shown = artistName[key] || name, saved = savedMap(), here = { t: 'artist', v: shown };
    var recs = groupRecords(idxs).sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); });
    var lines = allLines(recs), q = queueOf(lines);
    var vy = lines.filter(function (l) { return l.vy; }).length;
    var added = Infinity; idxs.forEach(function (i) { if (DATA[i].da && DATA[i].da < added) added = DATA[i].da; });
    var facts = [plural(lines.length, 'track'), recFacts(recs)];
    if (vy) facts.push(plural(vy, 'track') + ' on vinyl');
    if (added < Infinity) facts.push('in the archive since ' + ym(added));
    /* when the main list (which matches the name anywhere) holds more than this page, say why */
    var nl = shown.toLowerCase(), mineIdx = {}; idxs.forEach(function (i) { mineIdx[i] = 1; });
    var inList = 0, xt = 0, xal = 0, xar = 0;
    DATA.forEach(function (t, i) { var a2 = t.a.toLowerCase(), t2 = t.t.toLowerCase(), al2 = (t.al || '').toLowerCase(); if (a2.indexOf(nl) < 0 && t2.indexOf(nl) < 0 && al2.indexOf(nl) < 0) return; inList++; if (mineIdx[i]) return; if (a2.indexOf(nl) >= 0) xar++; else if (t2.indexOf(nl) >= 0) xt++; else xal++; });
    var folded = idxs.length - lines.length, why = [];
    if (xt) why.push(plural(xt, 'remix or feature', 'remixes or features') + ' credited to others');
    if (xar) why.push(plural(xar, 'track') + ' by artists with “' + shown + '” in their name');
    if (xal) why.push(plural(xal, 'track') + ' on records named for them');
    if (folded > 0) why.push(plural(folded, 'extra version') + ' folded into one line here');
    var listNote = inList > lines.length && why.length ? '<p class="rf-listnote"><span title="' + E(fmt(inList) + ' in the list: ' + why.join(', ') + '.') + '">' + fmt(inList) + ' in the list ⓘ</span></p>' : '';
    var actions = playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="walk" data-v="' + E(shown) + '">Walk the map</button><button type="button" class="rf-btn rf-guest-hide" data-go="filter-artist" data-v="' + E(shown) + '">Filter list to this artist</button><button type="button" class="rf-btn rf-guest-hide" data-go="dig" data-v="' + E(shown) + '">Dig deeper</button><button type="button" class="rf-btn rf-guest-hide" data-go="map" data-v="' + E(shown) + '">Artist map</button>';
    var focus = opt && opt.record ? norm(opt.record) : '';
    var body1 = view === 'tracks' ? tracksTable(lines, saved) : recordsAndSingles(recs, q, saved, { focus: false, here: here });
    var conn = [];
    var a = NOTES.artistsByName[key];
    if (a) {
      var rel = [];
      ['members', 'groups', 'aliases'].forEach(function (k) { (a[k] || []).forEach(function (m) { var nm = String(m.name).replace(/\s*\(\d+\)$/, ''); if (artistIndex()[norm(nm)] && norm(nm) !== key) rel.push(link('artist', nm) + ' <span class="rf-mute">' + (k === 'members' ? 'member' : k === 'groups' ? 'group' : 'alias') + '</span>'); }); });
      if (rel.length) conn.push('<div class="rf-row"><span class="rf-k">Same people</span><span>' + rel.join(dot()) + '</span></div>');
    }
    var mine = {}; recs.forEach(function (r) { if (r.key) mine[r.key] = 1; });
    var ppl = [];
    Object.keys(NOTES.people).forEach(function (pk) {
      if (pk === key) return;
      var p = NOTES.people[pk], here2 = 0, elsewhere = 0, roles = {};
      Object.keys(p.on).forEach(function (rk) { if (mine[rk]) { here2++; Object.keys(p.on[rk].roles).forEach(function (r) { roles[r] = 1; }); } else elsewhere++; });
      if (here2 && elsewhere) ppl.push({ n: p.name, elsewhere: elsewhere, total: recCount('person', p.name), roles: Object.keys(roles) });
    });
    ppl.sort(function (x, y) { return y.elsewhere - x.elsewhere; });
    if (ppl.length) conn.push('<div class="rf-row"><span class="rf-k">Players who turn up elsewhere</span><span>' + ppl.slice(0, 14).map(function (p) { return link('person', p.n, null, '', p.total) + ' <span class="rf-mute">' + E(p.roles.slice(0, 2).join(', ')) + '</span>'; }).join(dot()) + '</span></div>');
    var labs = {}; recs.forEach(function (r) { r.labels.forEach(function (l) { labs[norm(l.name)] = l.name; }); });
    var labList = Object.keys(labs).map(function (lk) {
      var e = NOTES.labels[lk], others = {}, otherRecs = 0;
      Object.keys(e.keys).forEach(function (rk) { if (mine[rk]) return; otherRecs++; (NOTES.tracksOf[rk] || []).forEach(function (i) { var n = norm(primary(DATA[i])); if (n !== key) others[n] = 1; }); });
      return { name: e.name, total: recCount('label', e.name), otherRecs: otherRecs, others: Object.keys(others).length };
    }).filter(function (l) { return l.others && l.otherRecs; }).sort(function (x, y) { return y.otherRecs - x.otherRecs; });
    if (labList.length) conn.push('<div class="rf-row"><span class="rf-k">Labels shared with others</span><span>' + labList.slice(0, 8).map(function (l) { return link('label', l.name, null, '', l.total) + ' <span class="rf-mute">' + plural(l.others, 'other artist') + '</span>'; }).join(dot()) + '</span></div>');
    var tp = topPerson(recs, key), tl = topLabel(recs), ty = topYear(recs);
    var ndl = ndPick([
      tp && ['person', tp.name, (tp.roles[0] || 'Credited') + ' here; ' + plural(tp.total, 'record') + ' in the archive'],
      tl && ['label', tl.name, plural(tl.total, 'record') + ' on the label in the archive'],
      plDoor(idxs, 'of their tracks'),
      ppl[0] && ['person', ppl[0].n, 'On ' + plural(ppl[0].elsewhere, 'other record')],
      ty && ['year', ty.y, 'Also from ' + ty.y + ': ' + plural(ty.n, 'track')]
    ]);
    /* the same name credited on other people's records: one page, not two */
    var also = '', pp2 = NOTES.people[key];
    if (pp2) {
      var aIdx = personIdxs(pp2).filter(function (i) { return !mineIdx[i]; });
      var aRecs = aIdx.length ? groupRecords(aIdx).filter(function (r) { return !(r.key && mine[r.key]); }) : [];
      if (aRecs.length) {
        var aq = queueOf(allLines(aRecs));
        also = sec('Also credited on', aRecs.map(function (r) { var o = pp2.on[r.key], rl = o ? Object.keys(o.roles) : []; return recordBlock(r, aq, saved, { showArtist: true, here: here }).replace('<p class="rf-catline">', '<p class="rf-catline"><span class="rf-role">' + E(rl.join(', ')) + '</span>' + dot()); }).join(''), plural(aRecs.length, 'record') + ' by others, from the sleeve notes');
      }
    }
    return head('Artist', shown, standHtml(artistStand(idxs), true) + facts.join(dot()), actions, mosaic(recs), ndLine(ndl) + listNote + fitArtist(key) + artistBio(key) + artistGigs(shown)) + artistStory(key, idxs, shown) + artistLabels(idxs) + groupPlaylists(idxs) +
      band(idxs, [key]) +
      sec(view === 'tracks' ? 'All tracks' : 'Records', viewSwitch() + body1, view === 'tracks' ? 'click a heading to sort' : 'oldest first', 'rf-records') + also +
      sec('Connected', conn.join(''), conn.length ? 'from the sleeve notes' : '') +
      sec('Where it sits', shelfChips(lines, here), 'tap to filter the list') + nextDoor(ndl);
  }
  function recordPage(v) {
    var parts = String(v).split('|'), al = norm(parts[0]), ry = +parts[1] > 1900 ? +parts[1] : 0;
    var alk = normTitle(parts[0]) || al; var idxs = []; DATA.forEach(function (t, i) { if ((normTitle(t.al) || norm(t.al)) === alk && (!ry || !yr(t) || Math.abs(yr(t) - ry) <= 1)) idxs.push(i); });
    if (idxs.length) { var a0 = {}, inI = {}; idxs.forEach(function (i) { a0[norm(primary(DATA[i]))] = 1; inI[i] = 1; }); DATA.forEach(function (t, i) { if (!inI[i] && (normTitle(t.al) || norm(t.al)) === alk && a0[norm(primary(t))]) idxs.push(i); }); }
    if (!idxs.length) return '';
    var recs = groupRecords(idxs), saved = savedMap(), here = { t: 'record', v: v };
    var lines = allLines(recs), q = queueOf(lines);
    var r0 = recs[0];
    var arts = counts(lines, function (t) { return names(t.a); });
    var facts = [plural(lines.length, 'track'), plural(arts.length, 'artist')];
    if (r0.year) facts.push(r0.year);
    var pc = lines.reduce(function (s, l) { return s + l.pc; }, 0); if (pc) facts.push(plural(pc, 'play'));
    var by = recs.length === 1 && !r0.various ? link('artist', r0.artist) : 'Various Artists';
    var body1 = recs.map(function (r) { return recordBlock(r, q, saved, { showArtist: recs.length > 1 || r.various, here: here }); }).join('');
    var tp = topPerson(recs), tl = topLabel(recs), ty = topYear(recs);
    var ndl = ndPick([
      !r0.various && ['artist', r0.artist, 'Everything by ' + r0.artist + ' in the archive'],
      tl && ['label', tl.name, plural(tl.total, 'record') + ' on ' + tl.name],
      tp && ['person', tp.name, (tp.roles[0] || 'Credited') + ' on ' + plural(tp.total, 'record') + ' here'],
      sameMonth(recs),
      ty && ['year', ty.y, 'Also from ' + ty.y + ': ' + plural(ty.n, 'track')]
    ]);
    var tracks = idxs.map(function (i) { return DATA[i]; });
    return head('Record', parts[0], standHtml(recordStand(recs, lines), true) + 'by ' + by + dot() + facts.join(dot()), playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="sleeve" data-v="' + E(v) + '">' + SVG.expand + 'Sleeve notes</button>', '<div class="rf-mosaic is-one" data-go="sleeve" data-v="' + E(v) + '" title="Sleeve notes, full screen">' + (function () { var rc = ownedRec(recs); return rc ? sleeve(rc.idx.map(function (i) { return DATA[i]; }), rc.did, 96, '', rc) : sleeve(tracks, r0.did, 96, '', r0); })() + '</div>', ndLine(ndl) + fitRecord(idxs)) +
      band(idxs, null) + sec('Tracks', body1) + groupPlaylists(idxs) +
      sec('Artists on it', arts.length > 1 ? '<div class="rf-chips">' + chipList('artist', arts, 40) + '</div>' : '') +
      sec('Where it sits', shelfChips(lines, here), 'tap to filter the list') + nextDoor(ndl);
  }
  function labelPage(name) {
    var lk = norm(name), e = NOTES.labels[lk]; if (!e) return '';
    var here = { t: 'label', v: e.name };
    var idxs = []; Object.keys(e.keys).forEach(function (rk) { idxs = idxs.concat(NOTES.tracksOf[rk] || []); });
    var recs = groupRecords(idxs), lines = allLines(recs), saved = savedMap();
    recs.sort(function (a, b) { return a.artist.localeCompare(b.artist) || (a.year || 0) - (b.year || 0); });
    var q = queueOf(allLines(recs));
    var ys = recs.map(function (r) { return +r.year; }).filter(function (y) { return y >= 1920; }), arts = counts(lines, function (t) { return primary(t); });
    var vy = lines.filter(function (l) { return l.vy; }).length, pc = lines.reduce(function (s, l) { return s + l.pc; }, 0);
    var facts = [plural(recs.length, 'record'), plural(lines.length, 'track'), plural(arts.length, 'artist')];
    if (ys.length) facts.push(Math.min.apply(null, ys) === Math.max.apply(null, ys) ? String(ys[0]) : Math.min.apply(null, ys) + '–' + Math.max.apply(null, ys));
    if (vy) facts.push(plural(vy, 'track') + ' on vinyl'); if (pc) facts.push(plural(pc, 'play'));
    var jump = '';
    if (recs.length > 20) {
      var letters = {}; recs.forEach(function (r, i) { var c = (r.artist[0] || '#').toUpperCase(); if (!/[A-Z]/.test(c)) c = '#'; if (letters[c] == null) letters[c] = i; });
      jump = '<nav class="rf-az">' + Object.keys(letters).sort().map(function (c) { return '<a href="#rf-az-' + letters[c] + '" onclick="event.preventDefault();var t=document.getElementById(\'rf-az-' + letters[c] + '\');if(t)t.scrollIntoView({block:\'start\'})">' + c + '</a>'; }).join('') + '</nav>';
    }
    var body1 = recs.map(function (r, i) { return '<div id="rf-az-' + i + '"></div>' + recordBlock(r, q, saved, { showArtist: true, here: here }); }).join('');
    var tp = topPerson(recs), ty = topYear(recs), ta = arts[0];
    var ndl = ndPick([
      tp && ['person', tp.name, tp.name + ' is credited on ' + plural(tp.total, 'record') + ' in the archive'],
      ta && ['artist', ta[0], plural(ta[1], 'track') + ' by ' + ta[0] + ' on this label'],
      ty && ['year', ty.y, 'The label’s busiest year here: ' + ty.y]
    ]);
    return head('Label', e.name, standHtml(labelStand(recs), true) + facts.join(dot()), playAllBtn(lines), mosaic(recs), ndLine(ndl)) + labelBuying(e) +
      band(idxs, null) +
      sec('Records', jump + body1, 'by artist') +
      sec('Artists on the label', '<div class="rf-chips">' + chipList('artist', arts, showAll ? 9999 : 40) + '</div>' + (arts.length > 40 && !showAll ? '<button type="button" class="rf-btn rf-showall" data-go="more">Show all ' + arts.length + ' artists</button>' : ''), arts.length > 40 && !showAll ? 'top 40 of ' + arts.length + ', by tracks' : 'by tracks') +
      sec('Where it sits', shelfChips(lines, here), 'tap to filter the list') + nextDoor(ndl);
  }
  function personPage(name) {
    var pk = norm(name), p = NOTES.people[pk]; if (!p) return '';
    var here = { t: 'person', v: p.name };
    var idxs = personIdxs(p), roles = {};
    Object.keys(p.on).forEach(function (rk) { Object.keys(p.on[rk].roles).forEach(function (r) { roles[r] = (roles[r] || 0) + 1; }); });
    var recs = groupRecords(idxs).sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); }), lines = allLines(recs), saved = savedMap(), q = queueOf(lines);
    var arts = counts(lines, function (t) { return primary(t); }), ys = recs.map(function (r) { return +r.year; }).filter(Boolean);
    var facts = ['on ' + plural(recs.length, 'record'), 'with ' + plural(arts.length, 'artist')];
    if (ys.length) facts.push(Math.min.apply(null, ys) === Math.max.apply(null, ys) ? String(ys[0]) : Math.min.apply(null, ys) + '–' + Math.max.apply(null, ys));
    var own = artistIndex()[pk];
    var roleLine = Object.keys(roles).sort(function (a, b) { return roles[b] - roles[a]; }).map(function (r) { return E(r) + (roles[r] > 1 ? ' <span class="rf-mute">×' + roles[r] + '</span>' : ''); }).join(dot());
    var body1 = recs.map(function (r) {
      var o = p.on[r.key], rl = o ? Object.keys(o.roles) : [];
      return recordBlock(r, q, saved, { showArtist: true, here: here }).replace('<p class="rf-catline">', '<p class="rf-catline"><span class="rf-role">' + E(rl.join(', ')) + '</span>' + dot());
    }).join('');
    var tl = topLabel(recs), ta = arts[0], ty = topYear(recs);
    var ndl = ndPick([
      tl && ['label', tl.name, p.name + ' worked on ' + plural(recs.filter(function (r) { return r.labels.some(function (l) { return norm(l.name) === norm(tl.name); }); }).length, 'record') + ' on ' + tl.name],
      ta && ['artist', ta[0], 'Most often with ' + ta[0]],
      alongside(p),
      ty && ['year', ty.y, 'Also from ' + ty.y + ': ' + plural(ty.n, 'track')]
    ]);
    return head('Credited', p.name, facts.join(dot()), playAllBtn(lines), mosaic(recs), ndLine(ndl)) +
      sec('Roles', '<p class="rf-roles">' + roleLine + '</p>') +
      sec('On these records', body1, 'from the sleeve notes') +
      sec('Played with', '<div class="rf-chips">' + chipList('artist', arts, 30) + '</div>') + nextDoor(ndl);
  }
  function yearPage(y) {
    y = +y; if (!(y > 1900)) return '';
    var here = { t: 'year', v: String(y) };
    var idxs = []; DATA.forEach(function (t, i) { if (yr(t) === y) idxs.push(i); });
    if (!YEARS) { var ys0 = {}; DATA.forEach(function (t) { var v0 = yr(t); if (v0) ys0[v0] = 1; }); YEARS = Object.keys(ys0).map(Number).sort(function (a, b) { return a - b; }); }
    var prevY = YEARS.filter(function (v0) { return v0 < y; }).pop(), nextY = YEARS.filter(function (v0) { return v0 > y; })[0];
    if (!idxs.length) return '';
    var recs = groupRecords(idxs), saved = savedMap();
    var s = sortBy === 'added' ? 'added' : sortBy === 'az' ? 'az' : 'plays';
    recs.sort(s === 'plays' ? function (a, b) { return b.plays - a.plays; } : s === 'az' ? function (a, b) { return a.artist.localeCompare(b.artist); } : function (a, b) { return (Math.min.apply(null, a.idx.map(function (i) { return DATA[i].da || 999999; }))) - (Math.min.apply(null, b.idx.map(function (i) { return DATA[i].da || 999999; }))); });
    var lines = allLines(recs), q = queueOf(lines);
    var vy = lines.filter(function (l) { return l.vy; }).length, pc = lines.reduce(function (s2, l) { return s2 + l.pc; }, 0);
    var dec = Math.floor(y / 10) * 10 + 's';
    var facts = [plural(lines.length, 'track'), plural(recs.length, 'record')]; if (vy) facts.push(plural(vy, 'track') + ' on vinyl'); if (pc) facts.push(plural(pc, 'play'));
    var shown = showAll ? recs : recs.slice(0, 24);
    var sorts = '<div class="rf-switch"><button type="button" data-go="sort" data-v="plays"' + (s === 'plays' ? ' class="is-on"' : '') + '>Most played</button><button type="button" data-go="sort" data-v="added"' + (s === 'added' ? ' class="is-on"' : '') + '>First added</button><button type="button" data-go="sort" data-v="az"' + (s === 'az' ? ' class="is-on"' : '') + '>A–Z</button></div>';
    var more = recs.length > shown.length ? '<button type="button" class="rf-btn rf-showall" data-go="more">Show all ' + recs.length + ' records</button>' : '';
    var tl = topLabel(recs), ta = counts(lines, function (t) { return primary(t); })[0];
    var ndl = ndPick([
      ta && ['artist', ta[0], plural(ta[1], 'track') + ' from ' + y],
      tl && ['label', tl.name, 'The label with most ' + y + ' records here'],
      nextY && ['year', String(nextY), 'The next year with tracks']
    ]);
    return head('Released in', String(y), facts.join(dot()), playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="yearjump" data-v="' + y + '">Find ' + y + ' in the list</button><button type="button" class="rf-btn rf-guest-hide" data-go="decade" data-v="' + dec + '">Filter the list to the ' + dec + '</button>' + (+y >= 2012 && +y <= new Date().getFullYear() ? '<button type="button" class="rf-btn" data-go="lyear" data-v="' + y + '">Your listening in ' + y + '</button>' : '') + (prevY ? link('year', prevY, '← ' + prevY, 'rf-btn') : '') + (nextY ? link('year', nextY, nextY + ' →', 'rf-btn') : ''), mosaic(recs), ndLine(ndl)) +
      sec('Records', sorts + recordsAndSingles(shown, q, saved, { showArtist: true, here: here }) + more, recs.length > shown.length ? shown.length + ' of ' + recs.length : '') +
      sec('Where it sits', shelfChips(lines, here), 'tap to filter the list') + nextDoor(ndl);
  }

  /* deep link: #room=type:value opens on load */
  (function () {
    var h = String(window._musicFindHash || location.hash || ''), m = h.match(/[#&]room=([a-z]+):([^&]+)/);
    var bz = h.match(/[#&]bz=(\d+)-(\d+)/);
    if (bz) { var z = $('.bpm-zone[data-bmin="' + bz[1] + '"][data-bmax="' + bz[2] + '"]'); if (z && !z.classList.contains('active')) toggleBpmZone(z); }
    if (m) {
      var e = entry(m[1], decodeURIComponent(m[2]));
      stack = [e]; pos = 0; current = e; pushed = 0;
      try { history.replaceState({ rf: { pos: 0, e: e } }, ''); } catch (er) {}
      open(); render(e); fixUrl();
    }
    paintFilters();
  })();
  /* ---------- hover previews: what a name opens, before you click it ---------- */
  var fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var peek = doc.createElement('div'); peek.className = 'rf-peek'; peek.setAttribute('aria-hidden', 'true'); body.appendChild(peek);
  var peekT = null, peekFor = null, YSTAT = null, ALBUMS = null;
  function nfmt(n) { return Number(n).toLocaleString('en-GB'); }
  function albumKey(t) { return norm(primary(t)) + '|' + norm(t.al); }
  function albumIndex() { if (!ALBUMS) { ALBUMS = {}; DATA.forEach(function (t, i) { if (t.al) (ALBUMS[albumKey(t)] = ALBUMS[albumKey(t)] || []).push(i); }); } return ALBUMS; }
  function yearStats() {
    if (!YSTAT) { YSTAT = {}; DATA.forEach(function (t) { var y = yr(t); if (!y) return; var o = YSTAT[y] || (YSTAT[y] = { n: 0, v: 0, r: {} }); o.n++; if (t.vy) o.v++; if (t.al) o.r[albumKey(t)] = 1; }); }
    return YSTAT;
  }
  function sumPlays(ts) { return ts.reduce(function (s, x) { return s + (+x.n || 0); }, 0); }
  function peekHtml(el, t) {
    var kind, title, sub = '', facts = [], art = '', cta, ts;
    if (el.classList.contains('rf-name')) {
      var key = norm(el.dataset.name); ts = (artistIndex()[key] || []).map(function (i) { return DATA[i]; });
      if (!ts.length) return '';
      kind = 'Artist'; title = artistName[key] || el.dataset.name;
      facts.push(plural(ts.length, 'track', 'tracks'));
      var v = ts.filter(function (x) { return x.vy; }).length; if (v) facts.push(v + ' on vinyl');
      var pl = sumPlays(ts); if (pl) facts.push(plural(pl, 'play', 'plays'));
      art = sleeve(ts.slice().sort(function (a, b) { return (b.vy || 0) - (a.vy || 0) || (b.n || 0) - (a.n || 0); }).slice(0, 20), null, 44);
      cta = 'Click for their page: records, credits, who they played with';
    } else if (el.classList.contains('rf-alb') && t) {
      ts = (albumIndex()[albumKey(t)] || [DATA.indexOf(t)]).map(function (i) { return DATA[i]; }).filter(Boolean);
      kind = 'Record'; title = t.al; sub = 'by ' + primary(t) + (yr(t) ? ' · ' + yr(t) : '');
      facts.push(plural(ts.length, 'track', 'tracks') + ' in the archive');
      if (ts.some(function (x) { return x.vy; })) facts.push('on vinyl');
      var pa = sumPlays(ts); if (pa) facts.push(plural(pa, 'play', 'plays'));
      art = sleeve(ts, t.did, 44);
      cta = 'Click for the record: sleeve, credits, label';
    } else if (el.classList.contains('rf-yr')) {
      var y = +el.textContent, o = yearStats()[y]; if (!o) return '';
      kind = 'Released in'; title = String(y);
      facts.push(plural(o.n, 'track', 'tracks')); facts.push(plural(Object.keys(o.r).length, 'record', 'records')); if (o.v) facts.push(o.v + ' on vinyl');
      cta = 'Click for everything from ' + y;
    } else return '';
    return (art || '') + '<div class="rf-peek-t"><div class="rf-peek-k">' + E(kind) + '</div><b>' + E(title) + '</b>' + (sub ? '<div class="rf-peek-f">' + E(sub) + '</div>' : '') +
      '<div class="rf-peek-f">' + facts.map(E).join(' · ') + '</div></div><div class="rf-peek-go">' + E(cta) + '</div>';
  }
  function showPeek(el) {
    var tr = el.closest('tr'), t = tr && filtered[+tr.dataset.i], html = peekHtml(el, t);
    if (!html) return;
    peek.innerHTML = html; peek.classList.toggle('no-art', !$('.rf-sl', peek)); peek.classList.add('on');
    var r = el.getBoundingClientRect(), ph = peek.offsetHeight, pw = peek.offsetWidth;
    var floor = innerHeight - (parseInt(getComputedStyle(root).getPropertyValue('--rf-player-h'), 10) || 0) - 8;
    var top = r.bottom + 8; if (top + ph > floor) top = Math.max(8, r.top - ph - 8);
    peek.style.top = top + 'px'; peek.style.left = Math.min(Math.max(8, r.left - 6), innerWidth - pw - 8) + 'px';
  }
  function hidePeek() { clearTimeout(peekT); peekT = null; peekFor = null; peek.classList.remove('on'); }
  if (fine && tbody) {
    tbody.addEventListener('mouseover', function (e) {
      var el = e.target.closest && e.target.closest('.rf-name,.rf-alb,.rf-yr');
      if (el === peekFor) return;
      hidePeek(); if (!el || !body.classList.contains('rf')) return;
      peekFor = el;
      peekT = setTimeout(function () { loadArt().then(function () { if (peekFor === el && el.isConnected) showPeek(el); }); }, 380);
    });
    tbody.addEventListener('mouseleave', hidePeek);
    addEventListener('scroll', hidePeek, true); doc.addEventListener('mousedown', hidePeek, true); doc.addEventListener('keydown', hidePeek, true);
  }

  /* ---------- a one-line hint until the first page is opened ---------- */
  function dropHint() { try { localStorage.setItem('rf_hint_seen', '1'); } catch (e) {} var h = $('.rf-hint'); if (h) h.remove(); }
  (function () {
    var seen = true; try { seen = localStorage.getItem('rf_hint_seen') === '1'; } catch (e) {}
    var tw = $('#table-wrap'); if (seen || !tw) return;
    var h = doc.createElement('div'); h.className = 'rf-hint';
    h.innerHTML = '<span>' + (fine ? 'Click any <u>artist</u>, <u>record</u> or <u>year</u> to open its page, then keep following the links.' : 'Tap any <u>artist</u>, <u>record</u> or <u>year</u> to dig in.') + '</span><button type="button">Got it</button>';
    tw.parentNode.insertBefore(h, tw); $('button', h).addEventListener('click', dropHint);
  })();

  /* sidebar colours follow the sidebar as it re-renders */
  colourSidebar();
  var sideEl = $('.sidebar'), sideQ = 0;
  if (sideEl) new MutationObserver(function () { SGSEEN = {}; if (!sideQ) sideQ = requestAnimationFrame(function () { sideQ = 0; colourSidebar(); }); }).observe(sideEl, { childList: true, subtree: true });

  /* ---------- wall of covers: the current list as sleeves, one per record (old iTunes album view) ---------- */
  var wallLastY = null, wallMode = '', wallYears = [], wallCount = {}, wallSeen = {};
  function timeMode() { var k = typeof sorted_key !== 'undefined' ? sorted_key : ''; return k === 'recent' ? 'recent' : k === 'year' ? 'year' : ''; }
  function timeKey(g) {
    if (wallMode === 'recent') { var d = g.tracks[0].da; return d ? String(Math.floor(d / 100)) : null; }
    var y = +yr(g.tracks[0]); return y >= 1920 ? Math.floor(y / 10) * 10 + 's' : null;
  }
  function timeLabel(k, short) { return wallMode === 'recent' && short ? '’' + String(k).slice(2) : String(k); }
  function markYear() {
    if (!wallEl || !wallOn) return; var yb = $('.rf-wall-yb', wallEl); if (!yb) return;
    var lim = yb.getBoundingClientRect().bottom + 40, cur = null;
    $$('.rf-wall-y', wallEl).forEach(function (d) { if (d.getBoundingClientRect().top <= lim) cur = d.dataset.y; });
    if (!cur && wallYears.length) cur = wallYears[0];
    $$('button', yb).forEach(function (b) { var on = b.dataset.y === cur; if (on !== b.classList.contains('on')) { b.classList.toggle('on', on); if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
  }
  function jumpYear(k) {
    var guard = 0, sel = '.rf-wall-y[data-y="' + k + '"]';
    while (!$(sel, wallEl) && wallShown < wallRecs.length && guard++ < 400) moreWall();
    var d = $(sel, wallEl); if (d) d.scrollIntoView({ block: 'start' });
    setTimeout(markYear, 60);
  }
  var wallOn = false, wallEl = null, wallRecs = [], wallShown = 0, wallSig = '', wallQ = 0, viewSw = null;
  try { wallOn = localStorage.getItem('rf_view') === 'wall'; } catch (e) {}
  function wallGroups() {
    var by = {}, out = [];
    filtered.forEach(function (t) {
      if (!t) return;
      var k = t.al ? albumKey(t) : 'x:' + trackKey(t), g = by[k];
      if (!g) { g = by[k] = { tracks: [], al: t.al ? norm(t.al) : '' }; out.push(g); }
      g.tracks.push(t);
    });
    /* one tile per compilation: the same album name across 3 or more artists (the rule the record pages use) */
    var byAl = {};
    out.forEach(function (g) { if (g.al) (byAl[g.al] = byAl[g.al] || []).push(g); });
    Object.keys(byAl).forEach(function (al) {
      var gs = byAl[al]; if (gs.length < 3) return;
      var first = gs[0]; first.various = true;
      gs.slice(1).forEach(function (g) { first.tracks = first.tracks.concat(g.tracks); g.dead = true; });
    });
    return out.filter(function (g) { return !g.dead; });
  }
  function tileHtml(g, n) {
    var t = g.tracks[0], did = (g.tracks.filter(function (x) { return x.did; })[0] || {}).did, u = artFor(g.tracks, did);
    var sp = g.tracks.some(isSp), vy = g.tracks.some(function (x) { return x.vy; }), title = t.al || t.t;
    return '<div class="rf-tile" data-n="' + n + '" title="' + E(title + ' · ' + primary(t)) + '">' +
      '<div class="rf-tile-c' + (u ? '' : ' is-none') + '" style="' + (u ? 'background-image:url(&quot;' + E(u) + '&quot;)' : '--cc:' + E(crateColor(t))) + '">' + (u ? '' : '<em>' + E(title) + '</em>') +
      (vy ? '<span class="rf-mk rf-vy">LP</span>' : '') +
      (sp ? '<button type="button" class="rf-tile-play" data-n="' + n + '" aria-label="Play ' + E(title) + '">' + SVG.play + '</button>' : '') + '</div>' +
      '<b>' + E(title) + '</b><span>' + (g.various ? 'Various Artists' : '<a href="#" class="rf-tile-a" data-n="' + n + '">' + E(primary(t)) + '</a>') + (yr(t) ? ' · ' + yr(t) : '') + (g.tracks.length > 1 ? ' · ' + g.tracks.length + ' tracks' : '') + '</span></div>';
  }
  function wallSigNow() { return filtered.length + '|' + filtered.slice(0, 3).concat(filtered.slice(-1)).map(trackKey).join('|'); }
  function buildWall(force) {
    if (!wallEl || !wallOn) return;
    var s = wallSigNow(); if (!force && s === wallSig) return; wallSig = s;
    wallRecs = wallGroups(); wallShown = 0; wallLastY = null; wallSeen = {}; wallMode = timeMode(); wallYears = [];
    if (wallMode) { var cnt = {}; wallRecs.forEach(function (g) { var k = timeKey(g); if (k == null) return; if (!(k in cnt)) { cnt[k] = 0; wallYears.push(k); } cnt[k]++; }); wallCount = cnt; }
    wallEl.innerHTML = wallRecs.length ? (wallYears.length > 1 ? '<nav class="rf-wall-yb" aria-label="Jump to a year">' + wallYears.map(function (k) { return '<button type="button" data-y="' + E(k) + '">' + E(timeLabel(k, true)) + '</button>'; }).join('') + '</nav>' : '') + '<div class="rf-wall-grid"></div><div class="rf-wall-more"></div>' : '<p class="rf-wall-empty">Nothing in this list.</p>';
    wallEl.scrollTop = 0; moreWall(); markYear();
  }
  function moreWall() {
    var grid = $('.rf-wall-grid', wallEl); if (!grid) return;
    var next = wallRecs.slice(wallShown, wallShown + 120);
    grid.insertAdjacentHTML('beforeend', next.map(function (g, i) {
      var k = wallMode ? timeKey(g) : null, div = '';
      if (k != null && k !== wallLastY && !wallSeen[k] && wallYears.length > 1) { wallSeen[k] = 1; div = '<div class="rf-wall-y" data-y="' + E(k) + '"><b>' + E(timeLabel(k)) + '</b><span>' + plural(wallCount[k], 'record') + (wallMode === 'recent' ? ' came in' : '') + '</span></div>'; wallLastY = k; }
      return div + tileHtml(g, wallShown + i);
    }).join(''));
    wallShown += next.length;
    var more = $('.rf-wall-more', wallEl); if (more) { more.textContent = wallShown < wallRecs.length ? 'Loading more records…' : wallRecs.length + ' records'; if (wallIO) { wallIO.disconnect(); if (wallShown < wallRecs.length) wallIO.observe(more); } }
  }
  var wallIO = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) moreWall(); }); }, { rootMargin: '800px 0px' }) : null;
  function setWall(on) {
    wallOn = !!on; try { localStorage.setItem('rf_view', wallOn ? 'wall' : 'list'); } catch (e) {}
    body.classList.toggle('rf-wall-on', wallOn);
    if (viewSw) $$('button', viewSw).forEach(function (b) { b.setAttribute('aria-pressed', String((b.dataset.v === 'wall') === wallOn)); });
    if (wallOn) { if (!ART) loadArt().then(function () { buildWall(true); }); buildWall(true); }
  }
  (function () {
    var tw = $('#table-wrap'), sc = $('.stats-bar .sort-controls'); if (!tw || !sc) return;
    wallEl = doc.createElement('div'); wallEl.className = 'rf-wall'; wallEl.setAttribute('aria-label', 'Records in this list');
    tw.parentNode.insertBefore(wallEl, tw.nextSibling);
    viewSw = doc.createElement('div'); viewSw.className = 'rf-viewsw'; viewSw.setAttribute('role', 'group'); viewSw.setAttribute('aria-label', 'Show as');
    viewSw.innerHTML = '<button type="button" data-v="list" aria-pressed="true">List</button><button type="button" data-v="wall" aria-pressed="false">Covers</button>';
    sc.parentNode.insertBefore(viewSw, sc);
    viewSw.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setWall(b.dataset.v === 'wall'); });
    wallEl.addEventListener('click', function (e) {
      var yb = e.target.closest('.rf-wall-yb button'); if (yb) { e.preventDefault(); jumpYear(yb.dataset.y); return; }
      var tile = e.target.closest('.rf-tile'); if (!tile) return; e.preventDefault();
      var g = wallRecs[+tile.dataset.n]; if (!g) return; var t = g.tracks[0];
      if (e.target.closest('.rf-tile-play')) { playQueue(g.tracks.filter(isSp).map(function (x) { return x.sid; }), 0); return; }
      if (e.target.closest('.rf-tile-a')) { go('artist', primary(t)); return; }
      if (t.al) go('record', recordId(t)); else go('artist', primary(t));
    });
    if (tbody) new MutationObserver(function () { if (wallOn && !wallQ) wallQ = setTimeout(function () { wallQ = 0; buildWall(); }, 30); }).observe(tbody, { childList: true });
    function nearEnd() { if (!wallOn || wallShown >= wallRecs.length) return; var m = $('.rf-wall-more', wallEl); if (m && m.getBoundingClientRect().top < innerHeight + 800) moreWall(); }
    wallEl.addEventListener('scroll', nearEnd, { passive: true }); addEventListener('scroll', nearEnd, { passive: true });
    var myT = 0, onScrollY = function () { if (!myT) myT = setTimeout(function () { myT = 0; markYear(); }, 80); };
    wallEl.addEventListener('scroll', onScrollY, { passive: true }); addEventListener('scroll', onScrollY, { passive: true });
    if (wallOn) setWall(true);
  })();

  /* ---------- the player bar opens what's playing ---------- */
  var digEl = null, digSid = '';
  if (mp && ctr) {
    digEl = doc.createElement('div'); digEl.className = 'rf-npdig'; digEl.hidden = true;
    mp.insertBefore(digEl, ctr);
    digEl.addEventListener('click', function (e) { var a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); go(a.dataset.go, a.dataset.v); });
  }
  function paintDig() {
    if (!digEl) return;
    var sid = (typeof _nowPlayingSid !== 'undefined' && _nowPlayingSid) || '';
    if (sid === digSid) return; digSid = sid;
    var t = sid && trackBySid(sid);
    digEl.innerHTML = t ? '<span class="rf-npdig-k">Dig in</span>' + link('track', trackRef(t, sidIndex()[sid]), t.t) + dot() + link('artist', primary(t)) + dot() + '<a href="#" class="rf-l" data-go="walk" data-v="' + E(primary(t)) + '">walk the map</a>' + (t.al ? dot() + link('record', recordId(t), t.al) : '') + (yr(t) ? dot() + link('year', yr(t)) : '') : '';
    digEl.hidden = !t;
  }
  setInterval(paintDig, 700);

  /* ---------- Mac: Connect to Spotify and the vinyl links share the title line instead of a row of their own ---------- */
  var ccConn = $('.rf-ccrow > .cc-spotify-connect'), ccFoot = $('.rf-ccrow > .cc-footer'), ccWel = $('.collection-context .cc-welcome'), ccRowEl = $('.rf-ccrow');
  function placeConnect() {
    if (!ccConn || !ccWel || !ccRowEl) return;
    var up = innerWidth > 900 && !body.classList.contains('rf-filtered'), parent = up ? ccWel : ccRowEl;
    if (ccConn.parentNode !== parent) { parent.appendChild(ccConn); if (ccFoot) parent.appendChild(ccFoot); }
    ccWel.classList.toggle('rf-has-connect', up);
  }
  placeConnect();
  addEventListener('resize', placeConnect);
  new MutationObserver(placeConnect).observe(body, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Stats you can drill into: names, crates, moods, genres, decades and tracks open their page or filter ---------- */
  function drillOf(el) {
    var txt = el.textContent.replace(/\s+/g, ' ').trim(); if (!txt || txt.length > 90) return null;
    if (txt.indexOf(' — ') > 0) {
      var p = txt.split(' — '), a = p[0].trim(), ti = p.slice(1).join(' — ').trim(), ak = norm(names(a)[0] || a), tk = normTitle(ti);
      var hit = (artistIndex()[ak] || []).map(function (i) { return DATA[i]; }).filter(function (t) { return normTitle(t.t) === tk; })[0];
      if (hit) return ['track', trackRef(hit, DATA.indexOf(hit)), 'Open ' + hit.t];
      return artistIndex()[ak] ? ['artist', artistName[ak] || a, 'Open ' + a] : null;
    }
    txt = txt.replace(/\s*\(\d[\d,]*\)$/, '');
    if (/^(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/i.test(txt) || /^(spring|summer|autumn|winter)\b/i.test(txt)) return null;
    for (var hx = el; hx && !hx.classList.contains('stats-dash'); hx = hx.parentElement) { var h3 = hx.querySelector && hx.querySelector('h3'); if (h3) { if (/abroad|clock|season|when you dig/i.test(h3.textContent)) return null; break; } }
    if (/^(?:19|20)\d0s$/.test(txt) && chipFor.decade(txt)) return ['decade', txt, 'Show the ' + txt];
    if (chipFor.crate(txt)) return ['crate', txt, 'Show the ' + txt + ' crate'];
    if (chipFor.vibe(txt)) return ['vibe', txt, 'Show ' + txt];
    if (chipFor.sg(txt)) return ['sg', txt, 'Show ' + txt];
    if (artistIndex()[norm(txt)]) return ['artist', artistName[norm(txt)] || txt, 'Open ' + txt];
    return null;
  }
  function markDrills() {
    var dash = $('.stats-dash'); if (!dash) return;
    driftCta(dash); statsCols(dash); sentence(dash); plainStory(dash);
    $$('*', dash).forEach(function (el) {
      if (el.children.length || el.dataset.rfd || el.matches('h1,h2,h3,h4,.sd-tab,.sd-num,.sd-label,.sd-bar-count,button,a,input,svg *') || (function () { var oc = el.closest('a,button,[onclick]'); return oc && dash.contains(oc); })()) return;
      el.dataset.rfd = '1';
      var d = drillOf(el); if (!d) return;
      el.classList.add('rf-drill'); el.dataset.dk = d[0]; el.dataset.dv = d[1]; el.title = d[2]; el.setAttribute('role', 'link'); el.tabIndex = 0;
    });
  }
  (function () {
    var ov = $('#stats-dash-overlay'); if (!ov) return;
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; if (ov.classList.contains('visible')) markDrills(); }, 60); }).observe(ov, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    function drill(el) {
      var k = el.dataset.dk, v = el.dataset.dv;
      if (typeof closeStatsDash === 'function') closeStatsDash();
      if (k === 'artist' || k === 'record' || k === 'label' || k === 'year' || k === 'track' || k === 'crate') go(k, v); else { if (wallOn) buildWall(true); applyChip(k, v); }
    }
    ov.addEventListener('click', function (e) { var el = e.target.closest('.rf-drill'); if (!el) return; e.preventDefault(); e.stopPropagation(); drill(el); }, true);
    ov.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var el = e.target.closest && e.target.closest('.rf-drill'); if (el) { e.preventDefault(); drill(el); } });
  })();

  /* ---------- fast scrubber: drag down the long list, see where you are, land anywhere ---------- */
  var winStart = 0, scrubEl = null, scrubThumb = null, scrubBub = null, scrubDrag = false, scrubIdx = 0, scrubIO = null, scrubIdle = 0;
  function scrubLabel(t) {
    if (!t) return '';
    var k = typeof sorted_key !== 'undefined' ? sorted_key : 'recent';
    if (k === 'recent') return t.da && typeof daFmt === 'function' ? daFmt(t.da) : 'Undated';
    if (k === 'tempo') return t.tp > 0 ? Math.round(t.tp) + ' BPM' : 'No BPM';
    if (k === 'year') return yr(t) ? String(yr(t)) : 'No year';
    if (k === 'album') return (String(t.al || '#').trim().charAt(0) || '#').toUpperCase();
    if (k === 'plays') return plural(t.pc || 0, 'play');
    if (k === 'playsY') return plural(t.py || 0, 'play') + ', past year';
    if (k === 'playsM') return plural(t.pm || 0, 'play') + ', 30 days';
    if (k === 'playsW') return plural(t.pw || 0, 'play') + ', 7 days';
    return (String(primary(t) || '#').trim().charAt(0) || '#').toUpperCase();
  }
  function listScroller() { var tw = $('#table-wrap'); return tw && getComputedStyle(tw).overflowY !== 'visible' && tw.scrollHeight > tw.clientHeight + 2 ? tw : (doc.scrollingElement || doc.documentElement); }
  function headH() { var th = $('#table-wrap thead'); return th ? th.offsetHeight : 0; }
  function scrollRowTop(tr) {
    var sc = listScroller(), tw = $('#table-wrap');
    if (sc === tw) sc.scrollTop = tr.offsetTop - headH();
    else { var ms = $('.rf-msearch'), off = (ms ? ms.offsetHeight : 0) + headH(); window.scrollTo(0, tr.getBoundingClientRect().top + window.scrollY - off); }
  }
  function earlierRow() { return '<tr class="rf-earlier" data-rf="1"><td colspan="11"><button type="button">↑ ' + fmt(winStart) + ' earlier tracks · load the ' + Math.min(PAGE_SZ, winStart) + ' before these</button></td></tr>'; }
  function jumpToIndex(i, noScroll) {
    if (!tbody || typeof rows !== 'function' || !filtered.length) return;
    i = Math.max(0, Math.min(filtered.length - 1, +i));
    if (!(i >= 0)) return;
    var tr = $('#tbody tr[data-i="' + i + '"]');
    if (!tr) {
      var p = Math.floor(i / PAGE_SZ), s = p * PAGE_SZ;
      if (winStart === 0 && p <= page + 2) { while (page < p && (page + 1) * PAGE_SZ < filtered.length) loadMore(); }
      else { winStart = s; page = p; tbody.innerHTML = (s > 0 ? earlierRow() : '') + rows(filtered.slice(s, s + PAGE_SZ), s); }
      tr = $('#tbody tr[data-i="' + i + '"]');
    }
    if (tr && !noScroll) scrollRowTop(tr);
  }
  function prependEarlier() {
    if (winStart <= 0) return;
    var sc = listScroller(), before = sc.scrollHeight, top0 = sc.scrollTop, s = Math.max(0, winStart - PAGE_SZ), er = $('#tbody tr.rf-earlier');
    if (er) er.remove();
    tbody.insertAdjacentHTML('afterbegin', rows(filtered.slice(s, winStart), s));
    winStart = s;
    if (s > 0) tbody.insertAdjacentHTML('afterbegin', earlierRow());
    sc.scrollTop = top0 + (sc.scrollHeight - before);
  }
  function firstVisibleIndex() {
    var tw = $('#table-wrap'); if (!tw) return 0;
    var r = tw.getBoundingClientRect(), ms = $('.rf-msearch'), y = Math.max(r.top + headH() + 4, (ms && ms.getBoundingClientRect().bottom || 0) + headH() + 4);
    var el = doc.elementFromPoint(Math.min(r.left + 80, innerWidth - 40), Math.min(y, innerHeight - 10)), tr = el && el.closest && el.closest('#tbody tr[data-i]');
    return tr ? +tr.dataset.i : (winStart || 0);
  }
  function placeScrub() {
    if (!scrubEl) return;
    var tw = $('#table-wrap'), phoneNow = innerWidth <= 900, show = !!tw && body.classList.contains('rf') && !body.classList.contains('rf-wall-on') && filtered.length > PAGE_SZ;
    if (show && !phoneNow) {
      var r = tw.getBoundingClientRect(), sb = tw.offsetWidth - tw.clientWidth, h = headH();
      scrubEl.style.top = (r.top + h + 4) + 'px'; scrubEl.style.height = Math.max(60, r.height - h - 12) + 'px'; scrubEl.style.left = (r.right - sb - 26) + 'px'; scrubEl.style.right = 'auto'; scrubEl.style.bottom = 'auto';
      show = r.height > 120;
    } else if (show) {
      var r2 = tw.getBoundingClientRect(), ms = $('.rf-msearch'), top = (ms ? ms.getBoundingClientRect().bottom : 0) + 12;
      scrubEl.style.top = top + 'px'; scrubEl.style.left = 'auto'; scrubEl.style.right = '2px'; scrubEl.style.height = 'auto';
      scrubEl.style.bottom = 'calc(var(--rf-player-h, 0px) + 16px)';
      show = r2.top < innerHeight * 0.55;
    }
    scrubEl.classList.toggle('is-on', show);
    if (show && !scrubDrag) { var n = Math.max(1, filtered.length - 1), f = Math.min(1, firstVisibleIndex() / n); scrubThumb.style.top = (f * 100) + '%'; }
    if (phoneNow && show && !scrubDrag) { scrubEl.classList.add('is-awake'); clearTimeout(scrubIdle); scrubIdle = setTimeout(function () { if (!scrubDrag) scrubEl.classList.remove('is-awake'); }, 1800); }
  }
  function moveScrub(e) {
    var r = scrubEl.getBoundingClientRect(); if (!(r.height > 0)) return;
    var f = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    scrubIdx = Math.round(f * (filtered.length - 1));
    var t = filtered[scrubIdx];
    scrubThumb.style.top = (f * 100) + '%'; scrubBub.style.top = (f * 100) + '%';
    scrubBub.innerHTML = '<b>' + E(scrubLabel(t)) + '</b><span>' + E(t ? primary(t) + ' · ' + t.t : '') + '</span><small>' + fmt(scrubIdx + 1) + ' of ' + fmt(filtered.length) + '</small>';
    var tr = $('#tbody tr[data-i="' + scrubIdx + '"]'); if (tr) scrollRowTop(tr);
  }
  (function () {
    if (!tbody) return;
    scrubEl = doc.createElement('div'); scrubEl.className = 'rf-scrub'; scrubEl.setAttribute('aria-hidden', 'true'); scrubEl.title = 'Drag to move fast through the list';
    scrubEl.innerHTML = '<div class="rf-scrub-thumb"></div><div class="rf-scrub-bub"></div>';
    body.appendChild(scrubEl); scrubThumb = scrubEl.firstChild; scrubBub = scrubEl.lastChild;
    scrubEl.addEventListener('pointerdown', function (e) { e.preventDefault(); scrubDrag = true; try { scrubEl.setPointerCapture(e.pointerId); } catch (er) {} scrubEl.classList.add('is-drag', 'is-awake'); moveScrub(e); });
    scrubEl.addEventListener('pointermove', function (e) { if (scrubDrag) moveScrub(e); });
    function endScrub() { if (!scrubDrag) return; scrubDrag = false; scrubEl.classList.remove('is-drag'); jumpToIndex(scrubIdx); setTimeout(placeScrub, 60); }
    scrubEl.addEventListener('pointerup', endScrub); scrubEl.addEventListener('pointercancel', endScrub); scrubEl.addEventListener('lostpointercapture', endScrub);
    var q = 0; function soon() { if (!q) q = setTimeout(function () { q = 0; placeScrub(); }, 50); }
    var tw = $('#table-wrap'); if (tw) tw.addEventListener('scroll', soon, { passive: true });
    addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon);
    if (window.ResizeObserver && tw) new ResizeObserver(soon).observe(tw);
    new MutationObserver(soon).observe(body, { attributes: true, attributeFilter: ['class'] });
    scrubIO = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) prependEarlier(); }); }, { rootMargin: '300px 0px' }) : null;
    new MutationObserver(function () {
      var f = $('#tbody tr[data-i]'); winStart = f ? +f.dataset.i : 0;
      var er = $('#tbody tr.rf-earlier'); if (er && scrubIO && !er.dataset.obs) { er.dataset.obs = '1'; scrubIO.observe(er); }
      soon();
    }).observe(tbody, { childList: true });
    tbody.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.rf-earlier')) { e.preventDefault(); e.stopPropagation(); prependEarlier(); } });
    setTimeout(placeScrub, 400);
  })();

  /* ---------- one click back to the start: the Full archive tab, when you're already on it ---------- */
  /* listens at the page level: the top bar is built after this script runs */
  doc.addEventListener('click', function (e) {
    var tab = e.target.closest && e.target.closest('.music-nav a[href="?view=records"]'); if (!tab) return;
    if (!body.classList.contains('rf') || body.classList.contains('guest-focus')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    backToStart();
  }, true);
  setTimeout(function () { var tab = $('.music-nav a[href="?view=records"]'); if (tab) tab.title = 'Full archive. Click again to go back to the start'; }, 1200);

  /* ---------- player bar, tidied: Spotify's panel left, transport and progress centre, the rest right ---------- */
  (function () {
    if (!mp || !ctr) return;
    var kids = [].slice.call(ctr.children);
    function by(re) { return kids.filter(function (s) { return re.test(s.getAttribute('onclick') || ''); })[0]; }
    var prevB = by(/skipTrack\(-1\)/), nextB = by(/skipTrack\(1\)/);
    var mid = doc.createElement('div'); mid.className = 'rf-mp-mid';
    var trn = doc.createElement('div'); trn.className = 'rf-mp-tr';
    var right = doc.createElement('div'); right.className = 'rf-mp-right';
    [prevB, pp, nextB].forEach(function (el) { if (el) trn.appendChild(el); });
    mid.appendChild(trn); if (prog) mid.appendChild(prog); if (digEl) mid.appendChild(digEl);
    var upn = $('#mp-up-next', mp); if (upn) right.appendChild(upn);
    kids.forEach(function (el) { if (el !== prevB && el !== nextB && el !== pp && el.parentNode === ctr) right.appendChild(el); });
    mp.insertBefore(mid, ctr); mp.insertBefore(right, ctr);
    ctr.classList.add('rf-mp-emptied'); mp.classList.add('rf-mp');
    paintBar();
  })();

  /* ---------- track pages, and where things sit in your listening ---------- */
  var RANKS = null;
  function ranks() {
    if (RANKS) return RANKS;
    var tr = [], art = {}, rec = {};
    DATA.forEach(function (t, i) {
      var pc = +t.pc || 0; if (pc) tr.push(i);
      if (t.al) { var k = albumKey(t); rec[k] = (rec[k] || 0) + pc; }
    });
    var aix = artistIndex(); Object.keys(aix).forEach(function (k) { var sum = 0; aix[k].forEach(function (i) { sum += +DATA[i].pc || 0; }); art[k] = sum; });
    tr.sort(function (a, b) { return (DATA[b].pc || 0) - (DATA[a].pc || 0); });
    var trRank = {}; tr.forEach(function (i, n) { trRank[i] = n + 1; });
    function rankOf(o) { var ks = Object.keys(o).filter(function (k) { return o[k] > 0; }).sort(function (a, b) { return o[b] - o[a]; }), m = {}; ks.forEach(function (k, n) { m[k] = n + 1; }); return { r: m, n: ks.length }; }
    var ar = rankOf(art), rr = rankOf(rec);
    RANKS = { trRank: trRank, trN: tr.length, artRank: ar.r, artN: ar.n, recRank: rr.r, recN: rr.n, crate: {} };
    return RANKS;
  }
  function crateOrder(c) {
    var r = ranks(); if (r.crate[c]) return r.crate[c];
    var ids = []; DATA.forEach(function (t, i) { if ((t.c || []).indexOf(c) >= 0) ids.push(i); });
    var played = ids.filter(function (i) { return DATA[i].pc; }).sort(function (a, b) { return DATA[b].pc - DATA[a].pc; });
    var s = { e: 0, d: 0, v: 0, tp: 0, n: 0 }; ids.forEach(function (i) { var t = DATA[i]; if (t.tp > 0 && t.e > 0) { s.e += t.e; s.d += t.d || 0; s.v += t.v || 0; s.tp += t.tp; s.n++; } });
    r.crate[c] = { played: played, all: ids.length, avg: s.n ? { e: s.e / s.n, d: s.d / s.n, v: s.v / s.n, tp: s.tp / s.n } : null };
    return r.crate[c];
  }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return fmt(n) + (s[(v - 20) % 10] || s[v] || s[0]); }
  function topPct(rank, n) { return ''; }
  function peakOf(w) {
    var lens = [4, 3, 2, 2, 1, 1, 1], best = 0, bi = -1;
    w.v.forEach(function (v, i) { var r = v / lens[i]; if (v && r > best) { best = r; bi = i; } });
    if (bi < 0) return '';
    var end = 2026, sp = [[2012, end - 10], [end - 10, end - 7], [end - 7, end - 5], [end - 5, end - 3], [end - 3, end - 2], [end - 2, end - 1], [end - 1, end]][bi];
    return sp[1] - sp[0] === 1 ? 'in the past year'.replace('in the past year', bi === 6 ? 'in the past year' : String(sp[1])) : sp[0] + '–' + String(sp[1]).slice(2);
  }
  function fitArtist(key) {
    var r = ranks(), rk = r.artRank[key]; if (!rk) return '';
    var pk = peakOf(windows(artistIndex()[key] || [])), tp = topPct(rk, r.artN);
    return '<p class="rf-fit"><span>Your listening</span>' + ordinal(rk) + ' most-played artist, of ' + fmt(r.artN) + (tp ? dot() + tp : '') + (pk ? dot() + 'most played ' + pk : '') + '</p>';
  }
  function fitRecord(idxs) {
    var r = ranks(), t0 = DATA[idxs[0]]; if (!t0 || !t0.al) return '';
    var rk = r.recRank[albumKey(t0)]; if (!rk) return '';
    var pk = peakOf(windows(idxs)), tp = topPct(rk, r.recN);
    return '<p class="rf-fit"><span>Your listening</span>' + ordinal(rk) + ' most-played record, of ' + fmt(r.recN) + (tp ? dot() + tp : '') + (pk ? dot() + 'most played ' + pk : '') + '</p>';
  }
  function trackIdx(v) { v = String(v); if (/^i\d+$/.test(v)) return +v.slice(1); var i = sidIndex()[v]; return i == null ? -1 : i; }
  function trackRef(t, i) { return isSp(t) ? t.sid : 'i' + i; }
  function mixesInto(i) {
    var t = DATA[i]; if (!(t.tp > 0) || !(t.e > 0)) return [];
    var crs = t.c || [], out = [], self = norm(primary(t)) + '|' + normTitle(t.t), fam = famOf(t.g);
    DATA.forEach(function (x, j) {
      if (j === i || !(x.tp > 0) || !(x.e > 0) || !isSp(x)) return;
      var db = Math.abs(x.tp - t.tp), de = Math.abs(x.e - t.e);
      if (db > 3 || de > 0.15) return;
      if (!((x.c || []).some(function (c) { return crs.indexOf(c) >= 0; }) || (t.vb && x.vb === t.vb))) return;
      var fx = famOf(x.g); if (fam ? fx !== fam : (x.c || [])[0] !== crs[0]) return;
      if (norm(primary(x)) + '|' + normTitle(x.t) === self) return;
      out.push([db / 3 + de / 0.15 + Math.abs((x.v || 0) - (t.v || 0)) / 0.3 + Math.abs((x.d || 0) - (t.d || 0)) / 0.3 - Math.min(1, (x.pc || 0) / 20) * 0.6, j]);
    });
    out.sort(function (a, b) { return a[0] - b[0]; });
    var seen = {}, res = [];
    out.forEach(function (o) { var x = DATA[o[1]], k = norm(primary(x)); if (res.length < 8 && !seen[k]) { seen[k] = 1; res.push(o[1]); } });
    return res;
  }
  function trackPage(v) {
    var i = trackIdx(v), t = DATA[i]; if (!t) return '';
    var r = ranks(), saved = savedMap(), here = { t: 'track', v: v }, rec = groupRecords([i])[0], w = windows([i]), cr = (t.c || [])[0];
    var sub = 'by ' + names(t.a).map(function (n) { return link('artist', n); }).join(', ') + (t.al ? dot() + link('record', recordId(t), t.al) : '') + (yr(t) ? dot() + link('year', yr(t)) : '');
    var facts = [t.pc ? plural(t.pc, 'play') : 'no Spotify plays yet'];
    if (t.fp) facts.push('first ' + ym(t.fp) + (t.lp && t.lp !== t.fp ? ', last ' + ym(t.lp) : ''));
    if (t.da) facts.push('added ' + ym(t.da));
    if (t.vy) facts.push('on vinyl');
    var actions = (isSp(t) ? '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify([t.sid])) + '" data-qi="0">' + SVG.play + 'Play</button>' : '') +
      '<button type="button" class="rf-btn" data-go="addtrack" data-v="' + i + '">' + SVG.plus + 'Add to set</button><button type="button" class="rf-btn" data-go="jump" data-v="' + i + '">Show in the list</button>';
    /* where it sits */
    var fit = [];
    if (t.pc) {
      var rk = r.trRank[i], tp = topPct(rk, r.trN);
      fit.push(['All tracks', ordinal(rk) + ' most played of the ' + fmt(r.trN) + ' tracks you have played' + (tp ? dot() + tp : '')]);
      var ai = (artistIndex()[norm(primary(t))] || []).slice().sort(function (a, b) { return (DATA[b].pc || 0) - (DATA[a].pc || 0); });
      if (ai.length > 1) fit.push(['By artist', ordinal(ai.indexOf(i) + 1) + ' of your ' + fmt(ai.length) + ' ' + link('artist', primary(t)) + ' tracks']);
      if (rec && rec.idx.length > 1) { var ri = rec.idx.slice().sort(function (a, b) { return (DATA[b].pc || 0) - (DATA[a].pc || 0); }); fit.push(['On the record', ordinal(ri.indexOf(i) + 1) + ' of ' + fmt(rec.idx.length) + ' on ' + link('record', recordId(t), rec.album)]); }
      if (cr) { var co = crateOrder(cr), cp = co.played.indexOf(i); if (cp >= 0) fit.push(['In its crate', ordinal(cp + 1) + ' of ' + fmt(co.all) + ' in <a href="#" class="rf-l" data-go="cratepage" data-v="' + E(cr) + '">' + E(cr) + '</a>' + (topPct(cp + 1, co.played.length) ? dot() + topPct(cp + 1, co.played.length) : '')]); }
      var fy = t.fp ? Math.floor(t.fp / 100) : 0, ly = t.lp ? Math.floor(t.lp / 100) : 0;
      var pk = fy && fy === ly ? 'in <a href="#" class="rf-l" data-go="lyear" data-v="' + fy + '">' + fy + '</a>' : peakOf(w); if (pk) fit.push(['Most played', pk]);
      if (t.py) fit.push(['Past year', plural(t.py, 'play')]);
    } else fit.push(['Your listening', 'Not played on Spotify yet' + (t.vy ? ', but it is on your shelf' : '')]);
    var fitHtml = '<div class="rf-credits rf-recfacts">' + fit.map(function (f) { return '<div class="rf-cr"><span>' + f[0] + '</span><span>' + f[1] + '</span></div>'; }).join('') + '</div>';
    /* your copy on vinyl */
    var vinyl = '';
    if (t.vy) {
      var dl = rec && rec.did ? ' <a class="rf-ext" href="https://www.discogs.com/release/' + E(rec.did) + '" target="_blank" rel="noopener">Discogs ↗</a>' : (t.did ? ' <a class="rf-ext" href="https://www.discogs.com/release/' + E(t.did) + '" target="_blank" rel="noopener">Discogs ↗</a>' : '');
      vinyl = sec('On your shelf', '<div class="rf-vinylbox"><span class="rf-mk rf-vy">LP</span><div>' + (rec && rec.note ? catLine(rec, here) : '<p class="rf-catline">In your vinyl collection</p>') + dl + '</div></div>');
    }
    /* credits for this track, then the record's */
    var credits = '';
    if (rec && rec.note) {
      var tc = rec.note.tc && rec.note.tc[normTitle(t.t)];
      var rows = tc && tc.cr && tc.cr.length ? '<div class="rf-credits">' + tc.cr.map(function (c) { return '<div class="rf-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (n) { var cnt = recCount('person', n); return cnt > 1 ? link(artistIndex()[norm(n)] ? 'artist' : 'person', n, null, '', cnt) : '<span class="rf-plain">' + E(n) + '</span>'; }).join(', ') + '</span></div>'; }).join('') + '</div>' : '';
      credits = sec('Credits', (rows ? '<h5 class="rf-subh rf-subh0">On this track</h5>' + rows + '<h5 class="rf-subh">On the record</h5>' : '') + creditsGrid(rec, here));
    }
    /* its sound */
    var sound = '';
    if (t.tp > 0 || t.e > 0) {
      var avg = cr ? crateOrder(cr).avg : null;
      var meter = function (lbl, val, av) { return '<div class="rf-meter"><span>' + lbl + '</span><i><b style="width:' + Math.round((val || 0) * 100) + '%"></b>' + (av != null ? '<u style="left:' + Math.round(av * 100) + '%" title="' + E(cr) + ' average"></u>' : '') + '</i></div>'; };
      sound = sec('Its sound', (t.tp > 0 ? '<p class="rf-bpmline"><b data-zone="' + zoneOf(t.tp) + '">' + bpmTxt(t) + '</b> BPM' + (t.tq ? '<span>estimated, not Spotify\'s own figure</span>' : '') + (avg && avg.tp ? '<span>' + E(cr) + ' averages ' + Math.round(avg.tp) + '</span>' : '') + '</p>' : '') +
        (t.e > 0 ? meter('Energy', t.e, avg && avg.e) + meter('Danceability', t.d, avg && avg.d) + meter('Mood, dark to bright', t.v, avg && avg.v) : ''), avg ? 'the marks show the ' + E(cr) + ' average' : '');
    }
    /* mixes into */
    var mix = '', mi = mixesInto(i);
    if (mi.length) { var ml = foldLines(mi), mq = queueOf(ml); mix = sec('Mixes into', '<ol class="rf-tracks rf-mixlist">' + ml.map(function (l) { return lineRow(l, mq, saved, { showArtist: true }); }).join('') + '</ol>', 'within 3 BPM, similar energy, same genre family. From Spotify\'s tempo data, so trust your ears'); }
    else if (!(t.tp > 0)) mix = '';
    /* where it's filed */
    var chips = (t.c || []).map(function (c) { return '<a href="#" class="rf-chip" data-go="cratepage" data-v="' + E(c) + '">' + E(c) + '</a>'; }).concat(t.vb ? ['<a href="#" class="rf-chip" data-go="vibe" data-v="' + E(t.vb) + '">' + E(t.vb) + '</a>'] : []).concat((t.tags || []).map(function (g) { return '<a href="#" class="rf-chip" data-go="tag" data-v="' + E(g) + '">' + E(g) + '</a>'; }));
    var filed = chips.length ? sec('Where it is filed', '<div class="rf-chips">' + chips.join('') + '</div>', 'crates open their page; vibes and tags filter the list') : '';
    return head('Track', t.t, standHtml(trackStand(t, i), true) + sub + '<br>' + facts.join(dot()), actions, '<div class="rf-mosaic is-one">' + sleeve(rec ? rec.idx.map(function (k) { return DATA[k]; }) : [t], (rec && rec.did) || t.did, 96, '', rec) + '</div>', '') +
      sec('Where it sits', fitHtml) + mix + trackPlaylists(t) + (t.pc ? sec('When you played it', w.v.filter(function (v) { return v; }).length > 1 ? spark(w.v, w.l, 'plays') : '<p class="rf-story-top">' + plural(t.pc, 'play') + (t.fp ? ', ' + (Math.floor(t.fp / 100) === Math.floor((t.lp || t.fp) / 100) ? 'all in ' + Math.floor(t.fp / 100) : ym(t.fp) + ' to ' + ym(t.lp)) : '') + '</p>') : '') + vinyl + credits + sound + filed;
  }

  /* ---------- On this day: your most-played archive track on this date in each past year ---------- */
  var OTD = null, otdP = null; /* MONL moved to the top: day links that open on load need it before this line runs */
  function loadOtd() { return otdP || (otdP = fetch('on-this-day.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { OTD = d; return d; })); }
  function dayLabel(md) { md = String(md); return (+md.slice(3)) + ' ' + MONL[+md.slice(0, 2) - 1]; }
  function mdOf(d) { return String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function shiftDay(md, by) { return mdOf(new Date(2024, +String(md).slice(0, 2) - 1, +String(md).slice(3) + by)); }
  function todayMd() { return mdOf(new Date()); }
  function dayPage(md) {
    md = String(md);
    var nav = '<div class="rf-daynav"><button type="button" class="rf-btn" data-go="day" data-v="' + shiftDay(md, -1) + '">← ' + E(dayLabel(shiftDay(md, -1))) + '</button>' + (md !== todayMd() ? '<button type="button" class="rf-btn" data-go="day" data-v="' + todayMd() + '">Today</button>' : '') + '<button type="button" class="rf-btn" data-go="day" data-v="' + shiftDay(md, 1) + '">' + E(dayLabel(shiftDay(md, 1))) + ' →</button></div>';
    if (!OTD) return head('On this day', dayLabel(md), 'Your listening history did not load. Try again in a moment.', '', '', '') + nav;
    var rows = ((OTD.days || {})[md] || []).map(function (x) { var i = sidIndex()[x[1]]; return i == null ? null : { y: x[0], i: i, n: x[2], k: x[3] }; }).filter(Boolean);
    if (!rows.length) return head('On this day', dayLabel(md), 'Nothing from the archive played on this date in past years.', '', '', '') + nav;
    var idxs = rows.map(function (r) { return r.i; }), q = idxs.filter(function (i) { return isSp(DATA[i]); }).map(function (i) { return DATA[i].sid; });
    var items = rows.map(function (r) {
      var t = DATA[r.i], qi = q.indexOf(t.sid);
      return '<li class="rf-dayrow"' + (isSp(t) ? ' data-sid="' + t.sid + '"' : '') + '><a href="#" class="rf-dayy" data-go="lyear" data-v="' + r.y + '" title="Your listening in ' + r.y + '">' + r.y + '</a>' + sleeve([t], t.did, 44) +
        '<span class="rf-dayt"><a href="#" class="rf-l" data-go="track" data-v="' + E(trackRef(t, r.i)) + '">' + E(t.t) + '</a><span>' + names(t.a).slice(0, 2).map(function (n) { return link('artist', n); }).join(', ') + '</span><small>' + plural(r.n, 'play') + ' that day' + (r.k > 1 ? dot() + plural(r.k, 'archive track') + ' in all' : '') + '</small></span>' +
        (isSp(t) ? '<button type="button" class="rf-recplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(t.t) + '">' + SVG.play + '</button>' : '') + '</li>';
    }).join('');
    var to = String(OTD.to || ''), toL = to ? (+to.slice(8)) + ' ' + MONL[+to.slice(5, 7) - 1] + ' ' + to.slice(0, 4) : '';
    return head('On this day', dayLabel(md), 'What you played most on ' + E(dayLabel(md)) + ', ' + plural(rows.length, 'year') + dot() + 'Spotify history to ' + E(toL), playTopBtn(foldLines(idxs)), '', '') + timeSwitch('day', md) + nav + '<ol class="rf-daylist">' + items + '</ol>';
  }
  (function () {
    var tryEl = $('.stats-bar .rf-try'); if (!tryEl) return;
    var a = doc.createElement('a'); a.href = '#'; a.className = 'rf-otd'; a.textContent = 'On this day'; a.title = 'What you played on this date in past years';
    tryEl.parentNode.insertBefore(a, tryEl.nextSibling);
    a.addEventListener('click', function (e) { e.preventDefault(); go('day', todayMd()); });
    loadOtd().then(function (d) {
      var rows = d && d.days && d.days[todayMd()] || [], pick = rows.filter(function (x) { return x[2] >= 2 && sidIndex()[x[1]] != null; })[0] || rows.filter(function (x) { return sidIndex()[x[1]] != null; })[0];
      if (!pick) return; var t = DATA[sidIndex()[pick[1]]];
      a.innerHTML = '<span>On this day, ' + pick[0] + ':</span> <b>' + E(t.t) + '</b> · ' + E(primary(t));
    });
  })();

  /* ---------- crate pages ---------- */
  function cratePage(c) {
    var idxs = []; DATA.forEach(function (t, i) { if ((t.c || []).indexOf(c) >= 0) idxs.push(i); });
    if (!idxs.length) return '';
    var saved = savedMap(), here = { t: 'crate', v: c }, pseudo = idxs.map(function (i) { return { t: DATA[i] }; });
    var arts = counts(pseudo, function (t) { return names(t.a); });
    var vy = idxs.filter(function (i) { return DATA[i].vy; }).length, pc = idxs.reduce(function (s, i) { return s + (DATA[i].pc || 0); }, 0);
    var das = idxs.map(function (i) { return DATA[i].da; }).filter(Boolean).sort();
    var facts = [plural(idxs.length, 'track'), plural(arts.length, 'artist')]; if (vy) facts.push(plural(vy, 'track') + ' on vinyl'); if (pc) facts.push(plural(pc, 'play'));
    if (das.length) facts.push('added ' + Math.floor(das[0] / 100) + '–' + String(Math.floor(das[das.length - 1] / 100)).slice(2));
    /* records by plays, for the covers */
    var recs = {}, order = [];
    idxs.forEach(function (i) { var t = DATA[i]; if (!t.al) return; var k = albumKey(t); if (!recs[k]) { recs[k] = { idx: [], pc: 0 }; order.push(k); } recs[k].idx.push(i); recs[k].pc += t.pc || 0; });
    order.sort(function (a, b) { return recs[b].pc - recs[a].pc; });
    var withArt = order.filter(function (k) { return artFor(recs[k].idx.map(function (i) { return DATA[i]; })); });
    var mos = withArt.length >= 4 ? '<div class="rf-mosaic">' + withArt.slice(0, 4).map(function (k) { return sleeve(recs[k].idx.map(function (i) { return DATA[i]; }), null, 48); }).join('') + '</div>' : '';
    var wall = withArt.slice(0, 18).map(function (k) { var t = DATA[recs[k].idx[0]], ts = recs[k].idx.map(function (i) { return DATA[i]; }); return '<a href="#" class="rf-cw" data-go="record" data-v="' + E(recordId(t)) + '" title="' + E(t.al + ' · ' + primary(t)) + '">' + sleeve(ts, null, 120) + '<b>' + E(t.al) + '</b><span>' + E(primary(t)) + '</span></a>'; }).join('');
    var played = idxs.filter(function (i) { return DATA[i].pc; }).sort(function (a, b) { return DATA[b].pc - DATA[a].pc; });
    var top = foldLines(played.slice(0, 40)).slice(0, 15), tq = queueOf(top);
    var newest = idxs.filter(function (i) { return DATA[i].da; }).sort(function (a, b) { return DATA[b].da - DATA[a].da; });
    var nl = foldLines(newest.slice(0, 30)).slice(0, 10), nq = queueOf(nl);
    var labs = {};
    if (NOTES && NOTES.byTrack) idxs.forEach(function (i) { var nk = NOTES.byTrack[i]; ((nk && NOTES.labelOf[nk]) || []).forEach(function (l) { labs[l.name] = (labs[l.name] || 0) + 1; }); });
    var labArr = Object.keys(labs).sort(function (a, b) { return labs[b] - labs[a]; }).slice(0, 14).map(function (k) { return [k, labs[k]]; });
    var nextd = {}; idxs.forEach(function (i) { (DATA[i].c || []).forEach(function (o) { if (o !== c) nextd[o] = (nextd[o] || 0) + 1; }); });
    var nd = Object.keys(nextd).sort(function (a, b) { return nextd[b] - nextd[a]; }).slice(0, 6);
    /* where it sits */
    var cp = {}; DATA.forEach(function (t) { (t.c || []).forEach(function (o) { cp[o] = (cp[o] || 0) + (t.pc || 0); }); });
    var crs = Object.keys(cp).filter(function (k) { return cp[k] > 0; }).sort(function (a, b) { return cp[b] - cp[a]; }), rk = crs.indexOf(c) + 1;
    var fit = rk ? '<p class="rf-fit"><span>Your listening</span>' + ordinal(rk) + ' most-played crate, of ' + crs.length + (peakOf(windows(idxs)) ? dot() + 'most played ' + peakOf(windows(idxs)) : '') + '</p>' : '';
    var actions = playTopBtn(top) + '<button type="button" class="rf-btn" data-go="crate" data-v="' + E(c) + '">Filter the list to ' + E(c) + '</button>';
    return head('Crate', c, standHtml(crateStand(played, newest), true) + facts.join(dot()), actions, mos, fit) + band(idxs, null) +
      (wall ? sec('Records you play most', '<div class="rf-cwall">' + wall + '</div>') : '') +
      (top.length ? sec('Most played', '<ol class="rf-tracks">' + top.map(function (l) { return lineRow(l, tq, saved, { showArtist: true }); }).join('') + '</ol>') : '') +
      (nl.length ? sec('Newest in', '<ol class="rf-tracks">' + nl.map(function (l) { return lineRow(l, nq, saved, { showArtist: true }); }).join('') + '</ol>') : '') +
      sec('Artists', '<div class="rf-chips">' + chipList('artist', arts, 30) + '</div>') +
      (labArr.length ? sec('Labels', '<div class="rf-chips">' + chipList('label', labArr, 14) + '</div>', 'from the sleeve notes') : '') +
      sec('Decades', '<div class="rf-chips">' + chipList('decade', counts(pseudo, function (t) { return yr(t) ? Math.floor(yr(t) / 10) * 10 + 's' : ''; }), 10) + '</div>', 'tap to filter the list') +
      (nd.length ? sec('Filed alongside', '<div class="rf-chips">' + nd.map(function (o) { return '<a href="#" class="rf-chip" data-go="cratepage" data-v="' + E(o) + '">' + E(o) + '<small>' + fmt(nextd[o]) + ' shared</small></a>'; }).join('') + '</div>') : '');
  }

  /* ---------- Back then: listening years, Remember these?, this time of year ---------- */
  var SEASONS = { winter: [12, 1, 2], spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11] }, SEASON_ORDER = ['winter', 'spring', 'summer', 'autumn'];
  function seasonOf(m) { m = +m; return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; }
  function timeSwitch(cur, md) {
    md = md || todayMd(); var m = +md.slice(0, 2);
    function b(k, v, l) { return '<button type="button" data-go="' + k + '" data-v="' + v + '"' + (k === cur ? ' class="is-on"' : '') + '>' + l + '</button>'; }
    return '<div class="rf-switch rf-tswitch">' + b('day', md, 'Day') + b('week', md, 'Week') + b('month', m, 'Month') + b('season', seasonOf(m), 'Season') + '</div>';
  }
  function backNav(extra) { return '<div class="rf-daynav">' + (extra || '') + '<button class="rf-btn" type="button" data-go="lyear" data-v="' + new Date().getFullYear() + '">Your listening years</button><button class="rf-btn" type="button" data-go="remember" data-v="1">Remember these?</button><button class="rf-btn" type="button" data-go="drift" data-v="all">Taste drift</button><button class="rf-btn" type="button" data-go="issues" data-v="all">All issues</button></div>'; }
  function playRows(list) {
    var q = list.map(function (x) { return DATA[x.i]; }).filter(isSp).map(function (t) { return t.sid; });
    return '<ol class="rf-daylist">' + list.map(function (x) {
      var t = DATA[x.i], qi = q.indexOf(t.sid);
      return '<li class="rf-dayrow rf-dayrow2"' + (isSp(t) ? ' data-sid="' + t.sid + '"' : '') + '>' + sleeve([t], t.did, 44) + '<span class="rf-dayt"><a href="#" class="rf-l" data-go="track" data-v="' + E(trackRef(t, x.i)) + '">' + E(t.t) + '</a><span>' + names(t.a).slice(0, 2).map(function (n) { return link('artist', n); }).join(', ') + '</span>' + (x.note ? '<small>' + x.note + '</small>' : '') + '</span>' +
        (isSp(t) ? '<button type="button" class="rf-recplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(t.t) + '">' + SVG.play + '</button>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function fromMonthly(months) {
    var tot = {};
    months.forEach(function (m) { ((window.MONTHLY || {})[String(m)] || []).forEach(function (x) { if (x[2] && sidIndex()[x[2]] != null) tot[x[2]] = (tot[x[2]] || 0) + (+x[1] || 0); }); });
    return Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; }).slice(0, 15).map(function (s) { return { i: sidIndex()[s], n: tot[s] }; });
  }
  function art4(list) { var w = list.filter(function (x) { return artFor([DATA[x.i]]); }).slice(0, 4); return w.length === 4 ? '<div class="rf-mosaic">' + w.map(function (x) { return sleeve([DATA[x.i]], DATA[x.i].did, 48); }).join('') + '</div>' : ''; }
  function monthPage(m) {
    m = +m; var list = fromMonthly([m]).map(function (x) { return { i: x.i, note: plural(x.n, 'play') + ' in your ' + MONL[m - 1] + 's' }; });
    var prev = m === 1 ? 12 : m - 1, next = m === 12 ? 1 : m + 1;
    var nav = backNav('<button class="rf-btn" type="button" data-go="month" data-v="' + prev + '">← ' + MONL[prev - 1] + '</button><button class="rf-btn" type="button" data-go="month" data-v="' + next + '">' + MONL[next - 1] + ' →</button>');
    return head('This time of year', 'Your ' + MONL[m - 1] + 's', 'What you play most in ' + MONL[m - 1] + ', across every year since 2012', list.length ? playTopBtn(foldLines(list.map(function (x) { return x.i; }))) : '', art4(list), '') + timeSwitch('month', String(m).padStart(2, '0') + '-15') + nav + (list.length ? playRows(list) : '<p class="rf-none">Nothing on file for this month.</p>');
  }
  function seasonPage(s) {
    s = String(s || '').toLowerCase(); s = SEASONS[s] ? s : 'summer'; var k = SEASON_ORDER.indexOf(s), prev = SEASON_ORDER[(k + 3) % 4], next = SEASON_ORDER[(k + 1) % 4];
    var list = fromMonthly(SEASONS[s]).map(function (x) { return { i: x.i, note: plural(x.n, 'play') + ' in your ' + s + 's' }; });
    var nav = backNav('<button class="rf-btn" type="button" data-go="season" data-v="' + prev + '">← ' + prev + '</button><button class="rf-btn" type="button" data-go="season" data-v="' + next + '">' + next + ' →</button>');
    return head('This time of year', 'Your ' + s + 's', 'Your ' + s + ' anthems, across every year since 2012', list.length ? playTopBtn(foldLines(list.map(function (x) { return x.i; }))) : '', art4(list), '') + timeSwitch('season', String(SEASONS[s][1]).padStart(2, '0') + '-15') + nav + playRows(list);
  }
  function weekPage(md) {
    md = String(md);
    if (!OTD) return head('This time of year', 'This week', 'Your listening history did not load. Try again in a moment.', '', '', '');
    var per = {};
    for (var d = -3; d <= 3; d++) ((OTD.days || {})[shiftDay(md, d)] || []).forEach(function (x) { var c = per[x[0]] = per[x[0]] || {}; c[x[1]] = (c[x[1]] || 0) + x[2]; });
    var list = Object.keys(per).sort(function (a, b) { return b - a; }).map(function (y) { var c = per[y], s = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0], i = sidIndex()[s]; return i == null ? null : { i: i, y: y, note: '<a href="#" class="rf-l" data-go="lyear" data-v="' + y + '">' + y + '</a>' + dot() + plural(c[s], 'play') + ' that week' }; }).filter(Boolean);
    var span = dayLabel(shiftDay(md, -3)) + ' – ' + dayLabel(shiftDay(md, 3));
    var nav = backNav('<button class="rf-btn" type="button" data-go="week" data-v="' + shiftDay(md, -7) + '">← week before</button><button class="rf-btn" type="button" data-go="week" data-v="' + shiftDay(md, 7) + '">week after →</button>');
    return head('This time of year', 'This week', 'Your top track for ' + E(span) + ' in each past year', list.length ? playTopBtn(foldLines(list.map(function (x) { return x.i; }))) : '', art4(list), '') + timeSwitch('week', md) + nav + playRows(list);
  }
  function rememberPage() {
    var now = new Date(), cut = (now.getFullYear() - 2) * 100 + now.getMonth() + 1, pool = [];
    DATA.forEach(function (t, i) { if ((t.pc || 0) >= 8 && t.lp && t.lp <= cut && isSp(t)) pool.push(i); });
    pool.sort(function (a, b) { return DATA[b].pc - DATA[a].pc; }); pool = pool.slice(0, 240);
    var seed = now.getFullYear() * 400 + now.getMonth() * 32 + now.getDate(), rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var pick = pool.slice(); for (var k = pick.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)), tmp = pick[k]; pick[k] = pick[j]; pick[j] = tmp; }
    var per = {}, chosen = [];
    pick.forEach(function (i) { var a = norm(primary(DATA[i])); if (chosen.length < 20 && (per[a] || 0) < 2) { per[a] = (per[a] || 0) + 1; chosen.push(i); } });
    chosen.sort(function (a, b) { return DATA[b].pc - DATA[a].pc; });
    var list = chosen.map(function (i) { var t = DATA[i], fy = Math.floor(t.fp / 100), ly = Math.floor(t.lp / 100); return { i: i, note: plural(t.pc, 'play') + dot() + 'loved ' + '<a href="#" class="rf-l" data-go="lyear" data-v="' + fy + '">' + fy + '</a>' + (ly !== fy ? '–' + String(ly).slice(2) : '') + dot() + 'last played ' + ym(t.lp) }; });
    return head('Back then', 'Remember these?', 'Tracks you played a lot and haven\'t touched in two years or more. A different handful each day, from ' + fmt(pool.length) + '.', playTopBtn(foldLines(chosen)), art4(list), '') + backNav('<button class="rf-btn" type="button" data-go="day" data-v="' + todayMd() + '">On this day</button>') + playRows(list);
  }
  function lyearPage(y) {
    y = +y; var Y = String(y), thisY = new Date().getFullYear();
    var era = (window.ERASD || {})[Y] || {};
    var tops = (era.tracks || []).map(function (x) { var i = sidIndex()[x.sid]; return i == null ? null : { i: i, note: plural(x.n, 'play') + ' in ' + y }; }).filter(Boolean).slice(0, 15);
    var first = []; DATA.forEach(function (t, i) { if (t.fp && Math.floor(t.fp / 100) === y) first.push(i); });
    first.sort(function (a, b) { return (DATA[b].pc || 0) - (DATA[a].pc || 0); });
    var finds = first.slice(0, 10).map(function (i) { return { i: i, note: 'first played ' + ym(DATA[i].fp) + dot() + plural(DATA[i].pc || 0, 'play') + ' since' }; });
    var obs = (window.OBSESS || []).filter(function (o) { return String(o.start || '').slice(0, 4) === Y; });
    var trips = ((window.TRIPS || {}).items || []).filter(function (t) { return String(t.s || '').slice(0, 4) === Y; });
    var binges = (window.BINGES || []).filter(function (b) { return String(b.dl || '').slice(-4) === Y; });
    var dig = ((window.DIGGING || {}).months || []).filter(function (m) { return String(m.m || '').slice(0, 4) === Y; }).sort(function (a, b) { return a.m < b.m ? -1 : 1; });
    var ep = ((window.ERAS || {}).plays || []).filter(function (a) { return +a.y === y; })[0], ea = ((window.ERAS || {}).adds || []).filter(function (a) { return +a.y === y; })[0];
    var facts = []; if (ep && ep.n) facts.push(plural(ep.n, 'play')); if (ea && ea.n) facts.push(fmt(ea.n) + ' added'); if (first.length) facts.push(fmt(first.length) + ' first played');
    var mostly = ep && ep.top && ep.top.length ? '<p class="rf-fit"><span>Played most</span>' + ep.top.slice(0, 4).map(function (c) { return '<a href="#" class="rf-l" data-go="cratepage" data-v="' + E(c[0]) + '">' + E(c[0]) + '</a>'; }).join(', ') + '</p>' : '';
    var nav = '<div class="rf-daynav">' + (y > 2012 ? '<button class="rf-btn" type="button" data-go="lyear" data-v="' + (y - 1) + '">← ' + (y - 1) + '</button>' : '') + (y < thisY ? '<button class="rf-btn" type="button" data-go="lyear" data-v="' + (y + 1) + '">' + (y + 1) + ' →</button>' : '') + '<button class="rf-btn" type="button" data-go="year" data-v="' + y + '">Released in ' + y + '</button><button class="rf-btn" type="button" data-go="remember" data-v="1">Remember these?</button><button class="rf-btn" type="button" data-go="drift" data-v="' + y + '">Taste drift</button><button class="rf-btn" type="button" data-go="issues" data-v="all">All issues</button></div>';
    function moments(arr, f) { return '<ul class="rf-moments">' + arr.map(f).map(function (h) { return h.replace(/^(<li><span class="rf-k">[\s\S]*?<\/span>)([\s\S]*)<\/li>$/, '$1<span class="rf-mv">$2</span></li>'); }).join('') + '</ul>'; }
    var iss = issueBits(y, era, ea);
    var out = '<span class="rf-issue-mark" hidden></span>' + head('Issue ' + (y - 2011) + ' · Your year in music', Y, (iss.stand ? '<span class="rf-issue-stand">' + (iss.standHtml || E(iss.stand)) + '</span><br>' : '') + (facts.join(dot()) || 'Your year in music'), tops.length ? playTopBtn(foldLines(tops.map(function (x) { return x.i; }))) : '', issueCover(y, iss, tops), mostly) + nav;
    if (tops.length) out += sec('Your top tracks', playRows(tops));
    out += iss.genres + iss.playlists + iss.bought;
    if (obs.length) out += sec('Obsessions that started', moments(obs.slice(0, 8), function (o) { return '<li><span class="rf-k">Obsession</span>' + E(o.l) + ' <span class="rf-mute">· ' + plural(o.pc, 'play') + ', from ' + ym(+String(o.start).replace('-', '')) + '</span></li>'; }));
    if (trips.length) out += sec('Rabbit holes', moments(trips, function (t) { return '<li><span class="rf-k">Rabbit hole</span>' + E(dRange(t.s, t.e)) + ' <span class="rf-mute">· ' + plural(t.n, 'play') + ((t.arts || []).length ? ', with ' + E(t.arts.join(', ')) : '') + '</span></li>'; }));
    if (binges.length) out += sec('Binges', moments(binges, function (b) { return '<li><span class="rf-k">Binge</span>' + E(b.a + ' — ' + b.al) + ' <span class="rf-mute">· ' + plural(b.n, 'play') + ' on ' + E(b.dl) + '</span></li>'; }));
    if (finds.length) out += sec('Found this year', playRows(finds), 'first played in ' + y + ', most played since');
    if (dig.length) out += sec('What you added', moments(dig, function (m) { return '<li><span class="rf-k">' + E(MONL[+m.m.slice(5) - 1].slice(0, 3)) + '</span>' + plural(m.n, 'track') + ' <span class="rf-mute">· ' + (m.top || []).slice(0, 3).map(function (x) { return E(x[0]); }).join(', ') + '</span></li>'; }));
    return out;
  }

  /* ---------- artist pages, deeper: bio, gigs, your story with them, their labels ---------- */
  var GIGS = null, gigsP = null;
  function loadGigs() { return gigsP || (gigsP = fetch('gigs-data.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { GIGS = d; return d; })); }
  function cleanProfile(p) { return String(p || '').replace(/\[(?:a|l|m|r)=([^\]]+)\]/gi, '$1').replace(/\[(?:a|l|m|r)\d+\]/gi, '').replace(/\[url=[^\]]*\]([^\[]*)\[\/url\]/gi, '$1').replace(/\[\/?[a-z]+\]/gi, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim(); }
  function artistBio(key) {
    var a = NOTES && NOTES.artistsByName && NOTES.artistsByName[key], p = a ? cleanProfile(a.profile) : '';
    if (!p) return '';
    if (p.length <= 200) return '<p class="rf-bio">' + E(p) + ' <span class="rf-mute">· Discogs</span></p>';
    var cut = p.slice(0, 200).replace(/\s+\S*$/, '');
    return '<details class="rf-bio"><summary>' + E(cut) + '… <span class="rf-more">more</span></summary><p>' + E(p) + ' <span class="rf-mute">· Discogs</span></p></details>';
  }
  function artistGigs(name) {
    if (!GIGS || !GIGS.matches) return '';
    var k = norm(name), low = String(name).toLowerCase(), today = new Date().toISOString().slice(0, 10), seen = {};
    var g = GIGS.matches.filter(function (m) { return m.date >= today && (norm(m.artist || '') === k || String(m.performers || '').toLowerCase().indexOf(low) >= 0); })
      .filter(function (m) { var s = m.date + '|' + m.venue; if (seen[s]) return false; seen[s] = 1; return true; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!g.length) return '';
    var when = function (d) { var x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
    return '<div class="rf-gigs"><span class="rf-gigs-k">Playing London</span>' + g.slice(0, 3).map(function (m) { return '<a href="' + E(m.url || 'gigs.html') + '" target="_blank" rel="noopener"><b>' + E(when(m.date)) + '</b> ' + E(m.venue || '') + ' ↗</a>'; }).join('') + '<a class="rf-gigs-all" href="gigs.html">Gig Radar →</a></div>';
  }
  function artistStory(key, idxs, name) {
    var ts = (idxs || []).map(function (i) { return DATA[i]; }), items = [];
    var fp = ts.filter(function (t) { return t.fp; }).sort(function (a, b) { return a.fp - b.fp; })[0];
    if (fp) items.push([+fp.fp, 'First played', link('track', trackRef(fp, DATA.indexOf(fp)), fp.t)]);
    (window.OBSESS || []).filter(function (o) { return norm(String(o.l || '').split(' — ')[0]) === key; }).slice(0, 3).forEach(function (o) { items.push([+String(o.start || '').replace('-', ''), 'Obsessed', E(String(o.l).split(' — ').slice(1).join(' — ')) + dot() + plural(o.pc, 'play')]); });
    (window.BINGES || []).filter(function (b) { return norm(names(b.a)[0] || b.a || '') === key; }).slice(0, 3).forEach(function (b) { var d = new Date(b.dl); var bt = ts.filter(function (t) { return normTitle(t.al) === normTitle(b.al); })[0]; items.push([isNaN(d) ? 0 : d.getFullYear() * 100 + d.getMonth() + 1, 'Binged', (bt ? link('record', recordId(bt), b.al) : E(b.al)) + dot() + plural(b.n, 'play') + ' on ' + E(b.dl)]); });
    (function () { var tl = ((window.TRIPS || {}).items || []).filter(function (tr) { return (tr.arts || []).some(function (a) { return norm(a) === key; }); }).slice().sort(function (a, b) { return a.s < b.s ? -1 : 1; }), runs = [];
      tl.forEach(function (tr) { var p = runs[runs.length - 1]; if (p && (new Date(tr.s + 'T12:00:00') - new Date(p.e + 'T12:00:00')) <= 2 * 864e5) { if (tr.e > p.e) p.e = tr.e; } else runs.push({ s: tr.s, e: tr.e }); });
      runs.slice(0, 3).forEach(function (r) { items.push([+String(r.s).slice(0, 7).replace('-', ''), 'Rabbit hole', link('lyear', String(r.s).slice(0, 4), dRange(r.s, r.e))]); }); })();
    ((window.HUNT || {}).items || []).filter(function (h) { return norm(names(h.a)[0] || h.a || '') === key; }).slice(0, 2).forEach(function (h) { items.push([+String(h.d).slice(0, 7).replace('-', ''), 'Went looking for', E(h.t)]); });
    var seenD = {}; ts.forEach(function (t) { var d = t.vy && t.did && BOUGHT && BOUGHT[t.did]; if (d && !seenD[t.did]) { seenD[t.did] = 1; items.push([+d.slice(0, 7).replace('-', ''), 'Bought on vinyl', t.al ? link('record', recordId(t), t.al) : E(t.t)]); } });
    var lp = ts.filter(function (t) { return t.lp; }).sort(function (a, b) { return b.lp - a.lp; })[0];
    if (lp && !(fp && lp.lp === fp.fp && lp === fp)) items.push([+lp.lp, 'Last played', link('track', trackRef(lp, DATA.indexOf(lp)), lp.t)]);
    if (items.length < 2) return '';
    items.sort(function (a, b) { return (a[0] || 0) - (b[0] || 0); });
    if (items.length > 8) items = [items[0]].concat(items.slice(1, -1).slice(-6), [items[items.length - 1]]);
    var top = ts.filter(function (t) { return t.pc; }).sort(function (a, b) { return b.pc - a.pc; })[0];
    return sec('Your story with ' + name, '<ol class="rf-story">' + items.map(function (x) { return '<li><span class="rf-story-d">' + (x[0] > 190000 ? ymLink(x[0]) : '') + '</span><span class="rf-story-k">' + x[1] + '</span><span class="rf-story-t">' + x[2] + '</span></li>'; }).join('') + '</ol>' +
      (top ? '<p class="rf-story-top"><span>Your most played</span><a href="#" class="rf-l" data-go="track" data-v="' + E(trackRef(top, DATA.indexOf(top))) + '">' + E(top.t) + '</a>' + dot() + plural(top.pc, 'play') + '</p>' : ''));
  }
  function artistLabels(idxs) {
    if (!NOTES || !NOTES.byTrack) return '';
    var labs = {}; (idxs || []).forEach(function (i) { var nk = NOTES.byTrack[i]; ((nk && NOTES.labelOf[nk]) || []).forEach(function (l) { (labs[l.name] = labs[l.name] || {})[nk] = 1; }); });
    var arr = Object.keys(labs).map(function (k) { return [k, Object.keys(labs[k]).length]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10);
    return arr.length ? sec('Their labels', '<div class="rf-chips">' + chipList('label', arr, 10) + '</div>', 'records of theirs on each, from the sleeve notes') : '';
  }

  var BOUGHT = null, boughtP = null;
  function loadBought() { return boughtP || (boughtP = fetch('vinyl-bought.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { BOUGHT = d && d.bought || {}; return BOUGHT; })); }
  function boughtText(did) { var d = did && BOUGHT && BOUGHT[String(did)]; return d ? (catalogued(d) ? ', on your shelf by ' : ', bought ') + ym(+d.slice(0, 7).replace('-', '')) : ''; }

  function labelBuying(e) {
    if (!BOUGHT) return '';
    var dates = Object.keys(e.keys).filter(function (k) { return k.charAt(0) === 'd' && BOUGHT[k.slice(1)]; }).map(function (k) { return BOUGHT[k.slice(1)]; }).sort();
    if (dates.length < 2) return '';
    var byY = {}, byM = {}; dates.forEach(function (d) { byY[d.slice(0, 4)] = (byY[d.slice(0, 4)] || 0) + 1; byM[d.slice(0, 7)] = (byM[d.slice(0, 7)] || 0) + 1; });
    var y0 = +dates[0].slice(0, 4), y1 = +dates[dates.length - 1].slice(0, 4), ys = [], vs = [];
    for (var y = y0; y <= y1; y++) { ys.push(String(y)); vs.push(byY[y] || 0); }
    var pm = Object.keys(byM).sort(function (a, b) { return byM[b] - byM[a]; })[0], py = Object.keys(byY).sort(function (a, b) { return byY[b] - byY[a]; })[0];
    return sec('When you bought them', spark(vs, ys, 'records bought') + '<p class="rf-story-top"><span>Peak</span>' + py + dot() + plural(byY[py], 'record') + (byM[pm] > 1 ? dot() + 'busiest month ' + ym(+pm.replace('-', '')) + ', ' + plural(byM[pm], 'record') : '') + dot() + plural(dates.length, 'record') + ' bought since ' + ym(+dates[0].slice(0, 7).replace('-', '')) + '</p>', 'your copies, from Discogs');
  }

  function playTopBtn(lines) { return playAllBtn(lines).replace('Play all<small>', 'Play top<small>'); }
  function dRange(s, e) { var a = new Date(s + 'T12:00:00'), b = new Date(e + 'T12:00:00'); if (isNaN(a) || isNaN(b)) return s + ' to ' + e; var o = { day: 'numeric', month: 'short' }; return (a.getMonth() === b.getMonth() ? a.getDate() : a.toLocaleDateString('en-GB', o)) + '–' + b.toLocaleDateString('en-GB', o) + ' ' + b.getFullYear(); }

  var TRHEAD = '<li class="rf-thead" aria-hidden="true"><span class="rf-tplay rf-thpad"></span><span class="rf-tt"></span><span class="rf-marks"></span><span class="rf-bpm">BPM</span><span class="rf-pc">Plays</span><span class="rf-tadd rf-thpad"></span></li>';

  /* ---------- walkable map: who connects to whom, through your sleeve notes ---------- */
  var RECPEOPLE = null, walkEl = null, walkTrail = [];
  function recPeople() {
    if (RECPEOPLE) return RECPEOPLE; RECPEOPLE = {};
    if (!NOTES) return RECPEOPLE;
    Object.keys(NOTES.people || {}).forEach(function (pk) { var p = NOTES.people[pk]; Object.keys(p.on || {}).forEach(function (rk) { (RECPEOPLE[rk] = RECPEOPLE[rk] || []).push(pk); }); });
    return RECPEOPLE;
  }
  function walkNeighbours(key) {
    var out = {}, idxs = artistIndex()[key] || [];
    function add(k, name, w, why, kind) { if (!k || k === key || !artistIndex()[k]) return; var o = out[k] = out[k] || { k: k, name: artistName[k] || name, s: 0, why: [], kind: kind }; o.s += w; if (why && o.why.indexOf(why) < 0) o.why.push(why); if (w >= 3 || (o.kind === 'label' && kind !== 'label')) o.kind = kind; }
    idxs.forEach(function (i) { names(DATA[i].a).forEach(function (n) { add(norm(n), n, 3, 'on a track together', 'track'); }); });
    if (NOTES && NOTES.byTrack) {
      var rks = {}; idxs.forEach(function (i) { var rk = NOTES.byTrack[i]; if (rk) rks[rk] = 1; });
      var rp = recPeople();
      Object.keys(rks).forEach(function (rk) {
        (rp[rk] || []).forEach(function (pk) {
          var p = NOTES.people[pk]; if (!p || pk === key) return;
          var role = Object.keys((p.on[rk] || {}).roles || {})[0] || 'credited';
          if (artistIndex()[pk]) add(pk, p.name, 3, role + ' on your ' + (artistName[key] || '') + ' records', 'person');
          Object.keys(p.on).slice(0, 40).forEach(function (rk2) { if (rk2 === rk) return; (NOTES.tracksOf[rk2] || []).slice(0, 6).forEach(function (i2) { names(DATA[i2].a).slice(0, 2).forEach(function (n) { add(norm(n), n, 2, p.name + ' (' + role.toLowerCase() + ')', 'person'); }); }); });
        });
        (NOTES.labelOf[rk] || []).forEach(function (l) {
          var e = NOTES.labels[norm(l.name)]; if (!e) return;
          var ks = Object.keys(e.keys), w = ks.length <= 40 ? 1 : 0.4;
          ks.slice(0, 60).forEach(function (rk2) { if (rk2 === rk) return; (NOTES.tracksOf[rk2] || []).slice(0, 1).forEach(function (i2) { var n = primary(DATA[i2]); add(norm(n), n, w, e.name, 'label'); }); });
        });
      });
    }
    return Object.keys(out).map(function (k) { return out[k]; }).sort(function (a, b) { return b.s - a.s; });
  }
  function walkArt(key) { var ts = (artistIndex()[key] || []).map(function (i) { return DATA[i]; }).sort(function (a, b) { return (b.vy || 0) - (a.vy || 0) || (b.pc || 0) - (a.pc || 0); }).slice(0, 25); return thumbUrl(artFor(ts)); }
  function openWalk(name) {
    var key = norm(name); if (!artistIndex()[key]) { toast('No map for ' + name); return; }
    if (!walkEl) {
      walkEl = doc.createElement('div'); walkEl.className = 'rf-walk'; walkEl.setAttribute('role', 'dialog'); walkEl.setAttribute('aria-label', 'Walk the map');
      body.appendChild(walkEl);
      walkEl.addEventListener('click', function (e) {
        var n = e.target.closest('[data-walk]'); if (n) { e.preventDefault(); openWalk(n.dataset.walk); return; }
        var o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); closeWalk(); go('artist', o.dataset.open); return; }
        if (e.target.closest('.rf-walk-x')) { closeWalk(); return; }
        var p = e.target.closest('.rf-play'); if (p && p.dataset.q) { e.preventDefault(); playQueue(JSON.parse(p.dataset.q), 0); }
      });
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && walkEl.classList.contains('open')) { e.stopPropagation(); closeWalk(); } }, true);
      addEventListener('resize', function () { if (walkEl.classList.contains('open') && walkTrail.length) drawWalk(walkTrail[walkTrail.length - 1]); });
    }
    var at = walkTrail.map(norm).indexOf(key);
    if (at >= 0) walkTrail = walkTrail.slice(0, at + 1); else walkTrail.push(artistName[key] || name);
    if (walkTrail.length > 12) walkTrail = walkTrail.slice(-12);
    walkEl.classList.add('open'); body.classList.add('rf-walk-open');
    drawWalk(walkTrail[walkTrail.length - 1]);
  }
  function closeWalk() { if (walkEl) walkEl.classList.remove('open'); body.classList.remove('rf-walk-open'); walkTrail = []; }
  function drawWalk(name) {
    var key = norm(name), nb = walkNeighbours(key), phoneNow = innerWidth <= 900, max = phoneNow ? 10 : 16, ring = nb.slice(0, max);
    var w = innerWidth, h = innerHeight - (parseInt(getComputedStyle(root).getPropertyValue('--rf-player-h'), 10) || 0);
    var cx = w / 2, cy = h / 2 + (phoneNow ? 30 : 20), R = Math.min(w, h) * (phoneNow ? 0.36 : 0.34);
    var pos = ring.map(function (o, i) { var a = i / ring.length * Math.PI * 2 - Math.PI / 2; return { x: cx + Math.cos(a) * R * (phoneNow ? 0.95 : 1.15), y: cy + Math.sin(a) * R }; });
    var lines = ring.map(function (o, i) { return '<line x1="' + cx + '" y1="' + cy + '" x2="' + pos[i].x + '" y2="' + pos[i].y + '" class="rf-wl rf-wl-' + o.kind + '"/>'; }).join('');
    var idxs = artistIndex()[key] || [], q = idxs.map(function (i) { return DATA[i]; }).filter(isSp).sort(function (a, b) { return (b.pc || 0) - (a.pc || 0); }).slice(0, 30).map(function (t) { return t.sid; });
    var trail = walkTrail.map(function (n, i) { return i === walkTrail.length - 1 ? '<b>' + E(n) + '</b>' : '<a href="#" data-walk="' + E(n) + '">' + E(n) + '</a>'; }).join('<span>→</span>');
    var wbtns = '<div class="rf-wbtns">' + (q.length ? '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify(q)) + '">' + SVG.play + 'Play</button>' : '') + '<button type="button" class="rf-btn" data-open="' + E(artistName[key] || name) + '">Open page</button></div>';
    var centre = '<div class="rf-wnode is-centre" style="left:' + cx + 'px;top:' + cy + 'px"><i style="background-image:url(&quot;' + E(walkArt(key)) + '&quot;)"></i><b>' + E(artistName[key] || name) + '</b><span>' + plural(idxs.length ? allLines(groupRecords(idxs)).length : 0, 'track') + '</span>' +
      (phoneNow ? '' : wbtns) + '</div>' + (phoneNow ? wbtns.replace('class="rf-wbtns"', 'class="rf-wbtns rf-wbar"') : '');
    var nodes = ring.map(function (o, i) { return '<button type="button" class="rf-wnode rf-wn-' + o.kind + '" data-walk="' + E(o.name) + '" style="left:' + pos[i].x + 'px;top:' + pos[i].y + 'px" title="Walk to ' + E(o.name) + '"><i style="background-image:url(&quot;' + E(walkArt(o.k)) + '&quot;)"></i><b>' + E(o.name) + '</b><span>' + E(o.why.slice(0, 2).join(' · ')) + '</span></button>'; }).join('');
    var empty = ring.length ? '' : '<p class="rf-walk-empty">No connections on file for ' + E(name) + ' yet. Links come from sleeve notes, which cover your vinyl and the records matched on Discogs.</p>';
    walkEl.innerHTML = '<div class="rf-walk-top"><div class="rf-walk-trail">' + trail + '</div><div class="rf-walk-key"><span class="k-person">players &amp; producers</span><span class="k-track">on a track together</span><span class="k-label">same label</span></div><button type="button" class="rf-walk-x" aria-label="Close the map">' + SVG.x + '</button></div>' +
      '<svg class="rf-walk-lines" width="' + w + '" height="' + h + '">' + lines + '</svg>' + centre + nodes + empty;
  }

  /* ---------- a link for every page ---------- */
  function pageUrl(e) { return location.origin + location.pathname + '?view=records#room=' + encodeURIComponent(e.t) + ':' + encodeURIComponent(e.v); }
  function shareLink() {
    if (!current) return;
    var url = pageUrl(current), title = String(label(current)) + ' · DJ Archive';
    if (navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    var done = function () { flash('Link copied'); }, manual = function () { window.prompt('Copy this link', url); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, manual); else manual();
  }
  var flashEl = null, flashT = null;
  function flash(m) {
    if (!flashEl) { flashEl = doc.createElement('div'); flashEl.className = 'rf-flash'; flashEl.setAttribute('role', 'status'); body.appendChild(flashEl); }
    flashEl.textContent = m; flashEl.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(function () { flashEl.classList.remove('on'); }, 1600);
  }

  /* ---------- every shortcut on one card (?) ---------- */
  var keysEl = null;
  function keysCard() {
    if (!keysEl) {
      keysEl = doc.createElement('div'); keysEl.className = 'rf-keys'; keysEl.setAttribute('role', 'dialog'); keysEl.setAttribute('aria-label', 'Keyboard shortcuts');
      var K = [['/ or ⌘K', 'Search'], ['↑ ↓ or j k', 'Move through the list'], ['Enter', 'Play the selected track'], ['o', 'Open the selected track’s page'], ['a', 'Add the selected track to your set'],
        ['Space', 'Play or pause'], ['← →', 'Previous or next track'], ['s', 'Show your set'], ['Esc', 'Close a page, clear the search'], ['⌘[ ⌘]', 'Back and forward through pages'], ['f', 'Full screen or side panel for pages'], ['?', 'This card']];
      keysEl.innerHTML = '<div class="rf-keys-in"><h3>Keyboard</h3><dl>' + K.map(function (k) { return '<dt>' + k[0].split(' ').map(function (x) { return x === 'or' ? '<i>or</i>' : '<kbd>' + E(x) + '</kbd>'; }).join(' ') + '</dt><dd>' + E(k[1]) + '</dd>'; }).join('') + '</dl><button type="button" class="rf-btn">Close</button></div>';
      keysEl.addEventListener('click', function (e) { if (e.target === keysEl || e.target.closest('button')) keysEl.classList.remove('on'); });
      doc.addEventListener('keydown', function (e) { if (keysEl.classList.contains('on') && (e.key === 'Escape' || e.key === '?')) { e.preventDefault(); e.stopImmediatePropagation(); keysEl.classList.remove('on'); } }, true);
      body.appendChild(keysEl);
    }
    keysEl.classList.toggle('on');
  }

  /* ---------- search that offers pages as you type ---------- */
  var SGIDX = null, sgNotesDone = false, sgLedgerDone = false;
  function sgIndex() {
    var out = [];
    var ai = artistIndex(); Object.keys(ai).forEach(function (k) { out.push({ t: 'artist', v: artistName[k] || k, n: artistName[k] || k, c: ai[k].length, u: 'track' }); });
    var al = albumIndex(); Object.keys(al).forEach(function (k) { var t = DATA[al[k][0]]; if (!t.al) return; out.push({ t: 'record', v: recordId(t), n: t.al, by: primary(t), c: al[k].length, u: 'track' }); });
    var cr = {}; DATA.forEach(function (t) { (t.c || []).forEach(function (c) { cr[c] = (cr[c] || 0) + 1; }); }); Object.keys(cr).forEach(function (c) { out.push({ t: 'crate', v: c, n: c, c: cr[c], u: 'track' }); });
    if (NOTES) {
      Object.keys(NOTES.labels).forEach(function (k) { var e = NOTES.labels[k]; out.push({ t: 'label', v: e.name, n: e.name, c: Object.keys(e.keys).length, u: 'record' }); });
      Object.keys(NOTES.people).forEach(function (k) { if (ai[k]) return; var e = NOTES.people[k]; out.push({ t: 'person', v: e.name, n: e.name, c: Object.keys(e.on).length, u: 'record' }); });
      sgNotesDone = true;
    }
    if (LEDGER) { LEDGER.names.forEach(function (nm) { out.push({ t: 'playlist', v: nm, n: nm, c: Object.keys(LEDGER.byName[nm]).length, u: 'track' }); }); sgLedgerDone = true; }
    out.forEach(function (o) { o.k = norm(o.n); });
    return out;
  }
  var SGKIND = { flip: 'Your shelf', index: 'Browse', contents: 'Guide', start: 'Guide', night: 'Plan', issues: 'Your years', drift: 'Chart', playlist: 'Playlist', artist: 'Artist', record: 'Record', label: 'Label', person: 'Credits', crate: 'Crate', year: 'Released', lyear: 'Your year' };
  var SGPRI = { artist: 0, playlist: 1, label: 1, record: 2, crate: 3, person: 4 };
  function sgFind(q) {
    var k = norm(q); if (k.length < 2) return [];
    if (!SGIDX || (!sgNotesDone && NOTES) || (!sgLedgerDone && LEDGER)) SGIDX = sgIndex();
    var hits = [];
    SGIDX.forEach(function (o) {
      var r = o.k === k ? 0 : o.k.indexOf(k) === 0 ? 1 : o.k.indexOf(' ' + k) >= 0 ? 2 : -1;
      if (r >= 0) hits.push([r, SGPRI[o.t], -o.c, o]);
    });
    hits.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    var res = hits.slice(0, 6).map(function (h) { return h[3]; });
    if (/^(19|20)\d\d$/.test(q.trim())) { var y = +q.trim(); if (y >= 2012 && y <= new Date().getFullYear()) res.unshift({ t: 'lyear', v: String(y), n: 'Your ' + y, c: 0 }); res.unshift({ t: 'year', v: String(y), n: String(y), c: 0 }); }
    [['walk', /^(walk|the map|map)/], ['records', /^(sleeve|sleeve notes|my records|on the shelf|shelf|vinyl)/], ['labels', /^(labels?$|all labels)/], ['crates', /^(crates?$|all crates)/], ['playlists', /^(playlists?$|all playlists)/]].forEach(function (x) { if (k.length >= 3 && x[1].test(k)) res.unshift({ t: 'index', v: x[0], n: IDX[x[0]][0] + ': browse and search', c: 0 }); });
    if (k.length >= 3 && /^(flip|the crate|crate dig|dig the|record bin|shelf|vinyl|my records)/.test(k)) res.unshift({ t: 'flip', v: 'all', n: 'Flip the crate', c: 0 });
    if (k.length >= 3 && /^(contents|everything|features|all features|what can)/.test(k)) res.unshift({ t: 'contents', v: 'all', n: 'Contents: everything in the archive', c: 0 });
    if (k.length >= 3 && /^(start|help|how |how to|tour|new here|where do i)/.test(k)) res.unshift({ t: 'start', v: 'here', n: 'Start here: five ways in', c: 0 });
    if (k.length >= 3 && /^(build|night|party|dinner|wedding|birthday|bbq|barbecue|lunch|playlist for|set for|plan)/.test(k)) res.unshift({ t: 'night', v: 'mine', n: 'Build a night', c: 0 });
    if (k.length >= 3 && ('issues'.indexOf(k) === 0 || 'all issues'.indexOf(k) === 0 || 'year in music'.indexOf(k) === 0)) res.unshift({ t: 'issues', v: 'all', n: 'All issues', c: 0 });
    if (k.length >= 3 && ('taste drift'.indexOf(k) === 0 || 'drift'.indexOf(k) === 0 || 'genres by year'.indexOf(k) === 0)) res.unshift({ t: 'drift', v: 'all', n: 'Taste drift', c: 0 });
    return res.slice(0, 7);
  }
  function sgMount(input, host) {
    if (!input || !host || input.dataset.rfSg) return;
    input.dataset.rfSg = '1';
    var box = doc.createElement('div'); box.className = 'rf-suggest'; box.setAttribute('role', 'listbox'); box.hidden = true; host.appendChild(box);
    var hi = -1, items = [], tmr = null;
    function paint() {
      box.querySelectorAll('.rf-sg-i').forEach(function (a, i) { a.classList.toggle('is-hi', i === hi); a.setAttribute('aria-selected', String(i === hi)); });
    }
    function hide() { box.hidden = true; hi = -1; }
    function update() {
      var q = input.value || '';
      if (!NOTES) loadNotes().then(function () { if (input.value) update(); });
      if (!LEDGER) loadLedger().then(function () { if (input.value) update(); });
      items = sgFind(q);
      if (!items.length) { hide(); return; }
      box.innerHTML = '<div class="rf-sg-h">Pages</div>' + items.map(function (o, i) {
        var sub = o.t === 'record' && o.by ? o.by : '', cnt = o.c ? fmt(o.c) + ' ' + (o.u === 'record' ? (o.c === 1 ? 'record' : 'records') : (o.c === 1 ? 'track' : 'tracks')) : '';
        return '<a href="#" class="rf-sg-i" role="option" data-i="' + i + '"><span class="rf-sg-k">' + SGKIND[o.t] + '</span><span class="rf-sg-n">' + E(o.n) + (sub ? ' <em>' + E(sub) + '</em>' : '') + '</span><small>' + cnt + '</small></a>';
      }).join('');
      hi = -1; box.hidden = false;
    }
    function pick(i) {
      var o = items[i]; if (!o) return;
      hide(); input.blur();
      go(o.t, o.v);
    }
    input.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(update, 90); });
    input.addEventListener('focus', function () { loadNotes().then(function () { if (doc.activeElement === input && input.value) update(); }); if (input.value) update(); });
    input.addEventListener('blur', function () { setTimeout(hide, 160); });
    input.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + items.length + 1) % (items.length + 1); if (hi === items.length) hi = -1; paint(); }
      else if (e.key === 'Enter') { if (hi >= 0) { e.preventDefault(); e.stopImmediatePropagation(); pick(hi); } else hide(); }
      else if (e.key === 'Escape') hide();
    });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) { var a = e.target.closest('.rf-sg-i'); if (!a) return; e.preventDefault(); pick(+a.dataset.i); });
  }
  function sgInit() { sgMount($('#search'), $('.rf-navsearch')); sgMount($('#mobile-search'), $('.rf-msearch')); }
  sgInit(); setTimeout(sgInit, 1600);

  /* ---------- Taste drift: what you added each year, by genre family ---------- */
  var DRIFT_FAM = [['jazz', 'Jazz', '#2d62af'], ['soul', 'Soul, funk & disco', '#9d5800'], ['dance', 'House & dance', '#8765be'], ['world', 'Afro, Latin & world', '#c26b4c'],
    ['electronic', 'Electronic & downtempo', '#00a0bb'], ['indie', 'Indie, rock & pop', '#a64450'], ['brazil', 'Brazilian', '#a88f29'], ['hiphop', 'Hip hop', '#bd72a5'], ['other', 'No genre yet', '#4a4a4a']];
  /* a function declaration, so it works from the first rows drawn at page start */
  function famC(f) { return f ? { jazz: '#2d62af', soul: '#9d5800', dance: '#8765be', world: '#c26b4c', electronic: '#00a0bb', indie: '#a64450', brazil: '#a88f29', hiphop: '#bd72a5', party: '#c0566f' }[f] || '' : ''; }
  var DRIFT = null;
  function trackFam(t) { return famOf(t.g) || famOf((t.c || []).join(' ')) || 'other'; }
  function driftData() {
    if (DRIFT) return DRIFT;
    var by = {}, thisY = new Date().getFullYear(), total = 0;
    DATA.forEach(function (t) { if (!t.da) return; var y = Math.floor(t.da / 100); if (y < 2012 || y > thisY) return; var o = by[y] = by[y] || { n: 0 }, f = trackFam(t); o[f] = (o[f] || 0) + 1; o.n++; total++; });
    DRIFT = { years: Object.keys(by).map(Number).sort(function (a, b) { return a - b; }), by: by, total: total };
    return DRIFT;
  }
  function pct(n) { return Math.round(n * 100) + '%'; }
  function driftPage(v) {
    var d = driftData(), ys = d.years, by = d.by, pick = +v || 0, thisY = new Date().getFullYear();
    if (!ys.length) return '';
    var W = 460, H = 220, L = 32, Rm = 4, T = 6, B = 22, pw = W - L - Rm, ph = H - T - B, slot = pw / ys.length, cw = Math.max(8, slot * 0.72);
    var grid = [0, 0.5, 1].map(function (g) { var y = T + ph - g * ph; return '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y + '" y2="' + y + '" class="rf-dg"/><text x="' + (L - 6) + '" y="' + (y + 3.5) + '" class="rf-dy">' + pct(g) + '</text>'; }).join('');
    var defs = '', cols = ys.map(function (y, i) {
      var o = by[y], x = L + i * slot + (slot - cw) / 2, acc = 0, segs = '';
      DRIFT_FAM.forEach(function (f) {
        var n = o[f[0]] || 0; if (!n) return;
        var h = n / o.n * ph, top = T + ph - acc - h; acc += h;
        if (h < 0.6) return;
        segs += '<rect class="rf-ds f-' + f[0] + '" x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + cw.toFixed(1) + '" height="' + Math.max(0.6, h - (h > 3 ? 2 : 0)).toFixed(1) + '" fill="' + f[2] + '"/>';
      });
      defs += '<clipPath id="rf-dcp' + i + '"><rect x="' + x.toFixed(1) + '" y="' + T + '" width="' + cw.toFixed(1) + '" height="' + ph + '" rx="3"/></clipPath>';
      var open = y >= 2012 && y <= thisY;
      return '<g class="rf-dc' + (y === pick ? ' is-pick' : '') + '" data-y="' + y + '"' + (open ? ' data-go="lyear" data-v="' + y + '"' : '') + '><g clip-path="url(#rf-dcp' + i + ')">' + segs + '</g>' +
        '<rect class="rf-dhit" x="' + (L + i * slot).toFixed(1) + '" y="' + T + '" width="' + slot.toFixed(1) + '" height="' + (ph + B) + '"/>' +
        '<text class="rf-dx" x="' + (x + cw / 2).toFixed(1) + '" y="' + (H - 6) + '">’' + String(y).slice(2) + '</text></g>';
    }).join('');
    var svg = '<svg class="rf-dsvg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Share of tracks added each year by genre family, ' + ys[0] + ' to ' + ys[ys.length - 1] + '"><defs>' + defs + '</defs>' + grid + cols + '</svg>';
    var legend = '<div class="rf-dleg">' + DRIFT_FAM.map(function (f) { return '<button type="button" data-drift-f="' + f[0] + '"><i style="background:' + f[2] + '"></i>' + E(f[1]) + '</button>'; }).join('') + '</div>';
    /* biggest moves: first three years against the last three */
    function avg(f, list) { var s = 0, n = 0; list.forEach(function (y) { if (by[y]) { s += (by[y][f] || 0) / by[y].n; n++; } }); return n ? s / n : 0; }
    var early = ys.slice(0, 3), late = ys.slice(-3);
    var moves = DRIFT_FAM.filter(function (f) { return f[0] !== 'other'; }).map(function (f) {
      var a = avg(f[0], early), b = avg(f[0], late), peak = ys.reduce(function (m, y) { var s = (by[y][f[0]] || 0) / by[y].n; return s > m[1] ? [y, s] : m; }, [0, 0]);
      return { f: f, a: a, b: b, d: b - a, peak: peak };
    }).sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); }).slice(0, 5);
    var movesHtml = '<ul class="rf-dmoves">' + moves.map(function (m) {
      return '<li><i style="background:' + m.f[2] + '"></i><span class="rf-dm-n">' + E(m.f[1]) + '</span><span class="rf-dm-v">' + pct(m.a) + ' → ' + pct(m.b) + '</span><span class="rf-dm-p">' + (m.d >= 0 ? 'up' : 'down') + ', peaked in <a href="#" class="rf-l" data-go="lyear" data-v="' + m.peak[0] + '">' + m.peak[0] + '</a> at ' + pct(m.peak[1]) + '</span></li>';
    }).join('') + '</ul>';
    var lastY = ys[ys.length - 1], otherNow = (by[lastY].other || 0) / by[lastY].n;
    var note = otherNow > 0.1 ? '<p class="rf-dnote">' + pct(otherNow) + ' of ' + lastY + '’s additions have no genre yet, so ' + lastY + ' will shift as they are filed.</p>' : '';
    var table = '<details class="rf-dtbl"><summary>Show the numbers</summary><div class="rf-dtbl-w"><table><thead><tr><th>Year</th><th>Added</th>' + DRIFT_FAM.map(function (f) { return '<th>' + E(f[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      ys.map(function (y) { var o = by[y]; return '<tr><td>' + y + '</td><td>' + fmt(o.n) + '</td>' + DRIFT_FAM.map(function (f) { return '<td>' + pct((o[f[0]] || 0) / o.n) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
    var facts = fmt(d.total) + ' tracks added' + dot() + ys[0] + '–' + lastY + dot() + 'each column is one year, split by genre family';
    var lead = moves[0], hl = 'How your taste moved', stand = '';
    if (lead && lead.d > 0.12) { hl = lead.f[1].split(/[,&]/)[0].trim() + ' took over'; stand = pct(lead.a) + ' of what you added in ' + early[0] + '–' + String(early[early.length - 1]).slice(2) + ', ' + pct(lead.b) + ' now.'; var fall = moves.filter(function (m) { return m.d < -0.08; })[0]; if (fall) stand += ' ' + fall.f[1].split(/[,&]/)[0].trim() + ' went the other way: ' + pct(fall.a) + ' to ' + pct(fall.b) + '.'; }
    return head('Taste drift', hl, (stand ? '<span class="rf-stand">' + E(stand) + '</span><br>' : '') + facts, '') +
      sec('What you added, year by year', '<div class="rf-drift">' + legend + '<div class="rf-dchart">' + svg + '<div class="rf-dtip" hidden></div></div>' + (pick ? '<p class="rf-dnote">' + pick + ' is outlined. ' + (fine ? 'Click' : 'Tap') + ' any year to open it.</p>' : '<p class="rf-dnote">' + (fine ? 'Hover a year for the detail, click it to open that year.' : 'Tap a year for the detail, tap again to open it.') + '</p>') + note + '</div>', '') +
      sec('Biggest moves', movesHtml, 'first three years against the last three') + table + driftPlaylists() +
      '<p class="rf-issues-link"><a href="#" class="rf-l" data-go="issues" data-v="all">Every year as an issue →</a></p>';
  }
  function driftTip(g) {
    var tip = $('.rf-dtip', roomBody), y = +g.dataset.y, o = driftData().by[y]; if (!tip || !o) return;
    var ep = ((window.ERAS || {}).plays || []).filter(function (a) { return +a.y === y; })[0];
    var rows = DRIFT_FAM.filter(function (f) { return o[f[0]]; }).sort(function (a, b) { return (o[b[0]] || 0) - (o[a[0]] || 0); });
    tip.innerHTML = '<b>' + y + '</b><span class="rf-mute"> · ' + fmt(o.n) + ' added</span>' + rows.map(function (f) { return '<div><i style="background:' + f[2] + '"></i>' + E(f[1]) + '<span>' + pct(o[f[0]] / o.n) + '</span></div>'; }).join('') +
      (ep && ep.top && ep.top.length ? '<p>Most-played crates: ' + ep.top.slice(0, 3).map(function (c) { return E(c[0]) + ' ' + c[1] + '%'; }).join(', ') + '</p>' : '') + (g.dataset.go ? '<p class="rf-mute">' + (fine ? 'Click' : 'Tap again') + ' to open your ' + y + '</p>' : '');
    var chart = $('.rf-dchart', roomBody), cr = chart.getBoundingClientRect(), gr = g.getBoundingClientRect();
    tip.hidden = false;
    var mid = gr.left - cr.left + gr.width / 2, left = mid > cr.width / 2 ? gr.left - cr.left - tip.offsetWidth - 8 : gr.right - cr.left + 8;
    tip.style.left = Math.max(0, Math.min(cr.width - tip.offsetWidth, left)) + 'px';
    $$('.rf-dc.on', roomBody).forEach(function (x) { x.classList.remove('on'); }); g.classList.add('on');
    chart.classList.add('is-hov');
  }
  function driftOff() { var chart = $('.rf-dchart', roomBody); if (!chart) return; chart.classList.remove('is-hov'); $$('.rf-dc.on', roomBody).forEach(function (x) { x.classList.remove('on'); }); var tip = $('.rf-dtip', roomBody); if (tip) tip.hidden = true; }
  roomBody.addEventListener('mouseover', function (e) { var g = e.target.closest && e.target.closest('.rf-dc'); if (g && fine) driftTip(g); });
  roomBody.addEventListener('mouseleave', function () { if (fine) driftOff(); });
  roomBody.addEventListener('mouseout', function (e) { if (fine && e.target.closest && e.target.closest('.rf-dchart') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.rf-dchart'))) driftOff(); });
  roomBody.addEventListener('click', function (e) {
    var f = e.target.closest && e.target.closest('[data-drift-f]');
    if (f) { var dr = $('.rf-drift', roomBody), k = f.dataset.driftF, on = dr.dataset.emph === k; if (on) delete dr.dataset.emph; else dr.dataset.emph = k; $$('[data-drift-f]', dr).forEach(function (b) { b.classList.toggle('is-on', !on && b === f); }); return; }
    var g = e.target.closest && e.target.closest('.rf-dc');
    if (g && !fine && !g.classList.contains('on')) { e.preventDefault(); e.stopPropagation(); driftTip(g); }
  });
  function driftCta(dash) {
    var first = $('.sd-section[data-tab="taste"]', dash); if (!first || $('.rf-drift-cta', dash)) return;
    var c = doc.createElement('div'); c.className = 'sd-section rf-drift-cta'; c.dataset.tab = 'taste'; c.style.display = first.style.display;
    c.innerHTML = '<button type="button"><b>Taste drift</b><span>How your taste moved, ' + driftData().years[0] + '–' + new Date().getFullYear() + ', year by year</span><em>Open →</em></button>';
    $('button', c).addEventListener('click', function () { if (typeof closeStatsDash === 'function') closeStatsDash(); go('drift', 'all'); });
    first.parentNode.insertBefore(c, first);
  }

  /* ---------- your playlists: add-ledger.json (playlist -> track -> month you added it) ---------- */
  var LEDGER = null, ledgerP = null;
  function loadLedger() {
    return ledgerP || (ledgerP = fetch('add-ledger.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      var L = { names: [], byName: {}, bySid: {}, key: {} };
      if (d) Object.keys(d).forEach(function (name) {
        var m = d[name]; if (!m || typeof m !== 'object') return;
        L.names.push(name); L.byName[name] = m; L.key[norm(name)] = name;
        Object.keys(m).forEach(function (sid) { (L.bySid[sid] = L.bySid[sid] || []).push([name, String(m[sid] || '')]); });
      });
      LEDGER = L; return L;
    }));
  }
  function plSize(name) { return LEDGER && LEDGER.byName[name] ? Object.keys(LEDGER.byName[name]).length : 0; }
  function plOf(t) { return t && LEDGER && isSp(t) ? (LEDGER.bySid[t.sid] || []).slice().sort(function (a, b) { return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0; }) : []; }
  function ymS(m) { var n = +String(m || '').slice(0, 7).replace('-', ''); return n > 190000 ? ym(n) : ''; }
  function plChip(name, extra) { return '<a href="#" class="rf-chip" data-go="playlist" data-v="' + E(name) + '">' + E(name) + (extra ? '<small>' + extra + '</small>' : '') + '</a>'; }
  function trackPlaylists(t) {
    var p = plOf(t); if (!p.length) return '';
    return sec('In your playlists', '<ul class="rf-pls">' + p.map(function (x) { return '<li><span class="rf-pls-d">' + E(ymS(x[1])) + '</span><a href="#" class="rf-l" data-go="playlist" data-v="' + E(x[0]) + '">' + E(x[0]) + '</a><small>' + plural(plSize(x[0]), 'track') + '</small></li>'; }).join('') + '</ul>', plural(p.length, 'playlist') + ', in the order you added it');
  }
  function groupPlaylists(idxs) {
    if (!LEDGER) return '';
    var c = {}; (idxs || []).forEach(function (i) { plOf(DATA[i]).forEach(function (x) { c[x[0]] = (c[x[0]] || 0) + 1; }); });
    var arr = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); });
    if (!arr.length) return '';
    return sec('In your playlists', '<div class="rf-chips">' + arr.slice(0, 24).map(function (k) { return plChip(k, fmt(c[k])); }).join('') + '</div>', plural(arr.length, 'playlist') + ', by how many of these tracks are in each');
  }
  function playlistPage(name) {
    if (!LEDGER) return '';
    var real = LEDGER.byName[name] ? name : LEDGER.key[norm(name)]; if (!real) return '';
    var m = LEDGER.byName[real], sids = Object.keys(m), si = sidIndex(), saved = savedMap();
    var idxs = sids.map(function (s) { return si[s]; }).filter(function (i) { return i != null; });
    var months = sids.map(function (s) { return String(m[s] || ''); }).filter(Boolean).sort();
    var arts = counts(idxs.map(function (i) { return { t: DATA[i] }; }), function (t) { return names(t.a); });
    var pc = idxs.reduce(function (s, i) { return s + (DATA[i].pc || 0); }, 0);
    var facts = [plural(sids.length, 'track')]; if (idxs.length < sids.length) facts.push(fmt(idxs.length) + ' in the archive'); facts.push(plural(arts.length, 'artist')); if (pc) facts.push(plural(pc, 'play'));
    if (months.length) facts.push(months[0].slice(0, 7) === months[months.length - 1].slice(0, 7) ? 'filled in ' + ymS(months[0]) : 'filled ' + ymS(months[0]) + ' to ' + ymS(months[months.length - 1]));
    /* when you filled it */
    var byY = {}; months.forEach(function (mm) { var y = +mm.slice(0, 4); if (y) byY[y] = (byY[y] || 0) + 1; });
    var yk = Object.keys(byY).map(Number).sort(function (a, b) { return a - b; }), fillYs = [];
    for (var y = yk[0]; yk.length && y <= yk[yk.length - 1]; y++) fillYs.push(y);
    var fill = fillYs.length > 1 ? sec('When you filled it', spark(fillYs.map(function (y) { return byY[y] || 0; }), fillYs.map(function (y) { return '’' + String(y).slice(2); }), 'added'), 'tracks added each year') : '';
    /* what it is made of */
    var fam = {}; idxs.forEach(function (i) { var f = trackFam(DATA[i]); fam[f] = (fam[f] || 0) + 1; });
    var famArr = DRIFT_FAM.filter(function (f) { return fam[f[0]]; }).sort(function (a, b) { return fam[b[0]] - fam[a[0]]; });
    var made = idxs.length ? '<p class="rf-plmade">' + famArr.slice(0, 5).map(function (f) { return '<span><i style="background:' + f[2] + '"></i>' + E(f[1]) + ' <b>' + pct(fam[f[0]] / idxs.length) + '</b></span>'; }).join('') + '</p>' : '';
    /* most played, newest */
    var played = idxs.filter(function (i) { return DATA[i].pc; }).sort(function (a, b) { return DATA[b].pc - DATA[a].pc; });
    var top = foldLines(played.slice(0, 40)).slice(0, 15), tq = queueOf(top);
    var newest = idxs.slice().sort(function (a, b) { var x = String(m[DATA[a].sid] || ''), z = String(m[DATA[b].sid] || ''); return x < z ? 1 : x > z ? -1 : 0; });
    var nl = foldLines(newest.slice(0, 20)).slice(0, 10), nq = queueOf(nl);
    /* playlists it shares most with */
    var ov = {}; sids.forEach(function (s) { (LEDGER.bySid[s] || []).forEach(function (x) { if (x[0] !== real) ov[x[0]] = (ov[x[0]] || 0) + 1; }); });
    var ovArr = Object.keys(ov).sort(function (a, b) { return ov[b] - ov[a]; }).slice(0, 10);
    var tagHit = DATA.some(function (t) { return (t.tags || []).indexOf(real) >= 0; });
    var actions = (top.length ? playTopBtn(top) : '') + (tagHit ? '<button type="button" class="rf-btn" data-go="tag" data-v="' + E(real) + '">Filter the list to ' + E(real) + '</button>' : '');
    var arted = (played.length ? played : idxs).slice(0, 12).map(function (i) { return { i: i }; });
    return head('Playlist', real, facts.join(dot()), actions, art4(arted), made) + fill +
      (top.length ? sec('Most played', '<ol class="rf-tracks">' + top.map(function (l) { return lineRow(l, tq, saved, { showArtist: true }); }).join('') + '</ol>') : '') +
      (nl.length ? sec('Last added', '<ol class="rf-tracks">' + nl.map(function (l) { return lineRow(l, nq, saved, { showArtist: true }); }).join('') + '</ol>', 'newest first') : '') +
      (arts.length ? sec('Artists', '<div class="rf-chips">' + chipList('artist', arts, 30) + '</div>') : '') +
      (ovArr.length ? sec('Shares most with', '<div class="rf-chips">' + ovArr.map(function (k) { return plChip(k, fmt(ov[k]) + ' shared'); }).join('') + '</div>', 'your other playlists with the most of the same tracks') : '');
  }
  /* Taste drift: which playlists you were filling, year by year (dated playlists like "October 2019" left out) */
  function driftPlaylists() {
    if (!LEDGER) return '';
    var dated = /\b(19|20)\d\d\b|^\d{1,2}\/\d{1,2}\/\d{2,4}$|^\d+$/, thisY = new Date().getFullYear(), ys = [];
    for (var y = 2012; y <= thisY; y++) ys.push(y);
    var rows = LEDGER.names.filter(function (n) { return !dated.test(n); }).map(function (n) {
      var by = {}, m = LEDGER.byName[n], tot = 0; Object.keys(m).forEach(function (s) { var yy = +String(m[s] || '').slice(0, 4); if (yy >= 2012 && yy <= thisY) { by[yy] = (by[yy] || 0) + 1; tot++; } });
      return { n: n, by: by, tot: tot };
    }).filter(function (r) { return r.tot >= 20; }).sort(function (a, b) { return b.tot - a.tot; }).slice(0, 18);
    if (!rows.length) return '';
    var headRow = '<div class="rf-plg-r rf-plg-h"><span></span>' + ys.map(function (y) { return '<span>’' + String(y).slice(2) + '</span>'; }).join('') + '</div>';
    var body = rows.map(function (r) {
      var mx = 0; ys.forEach(function (y) { mx = Math.max(mx, r.by[y] || 0); });
      return '<div class="rf-plg-r"><a href="#" class="rf-l" data-go="playlist" data-v="' + E(r.n) + '" title="' + E(r.n) + '">' + E(r.n) + '</a>' + ys.map(function (y) {
        var n = r.by[y] || 0, a = n ? (0.14 + 0.86 * Math.sqrt(n / mx)).toFixed(2) : 0;
        return n ? '<a href="#" class="rf-plg-c" data-go="playlist" data-v="' + E(r.n) + '" title="' + E(r.n) + ': ' + plural(n, 'track') + ' added in ' + y + '" style="--a:' + a + '"></a>' : '<span class="rf-plg-c is-0"></span>';
      }).join('') + '</div>';
    }).join('');
    return sec('The playlists you were filling', '<div class="rf-plg">' + headRow + body + '</div><p class="rf-dnote">Brighter means more tracks added to that playlist that year, against its own busiest year. Monthly and yearly playlists are left out.</p>', 'your ' + rows.length + ' biggest running playlists');
  }

  /* ---------- sleeve notes, full screen ---------- */
  var snEl = null, snList = [], snPos = 0, snX = null;
  function recsForId(v) {
    var parts = String(v).split('|'), ry = +parts[1] > 1900 ? +parts[1] : 0, alk = normTitle(parts[0]) || norm(parts[0]), idxs = [];
    DATA.forEach(function (t, i) { if ((normTitle(t.al) || norm(t.al)) === alk && (!ry || !yr(t) || Math.abs(yr(t) - ry) <= 1)) idxs.push(i); });
    if (idxs.length) { var a0 = {}, inI = {}; idxs.forEach(function (i) { a0[norm(primary(DATA[i]))] = 1; inI[i] = 1; }); DATA.forEach(function (t, i) { if (!inI[i] && (normTitle(t.al) || norm(t.al)) === alk && a0[norm(primary(t))]) idxs.push(i); }); }
    return idxs.length ? groupRecords(idxs) : [];
  }
  function bigArt(r) { var u = artFor(r.idx.map(function (i) { return DATA[i]; }), r.did); return u ? String(u).replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273') : ''; }
  function openSleeve(v) {
    Promise.all([loadNotes(), loadBought(), loadLedger()]).then(function () {
      var recs = recsForId(v); if (!recs.length) return;
      var r0 = ownedRec(recs) || splitRecs(recs).full[0] || recs[0], sib = [];
      if (!r0.various && r0.artist) { var ai = artistIndex()[norm(r0.artist)]; if (ai) sib = splitRecs(groupRecords(ai)).full.sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); }); }
      var at = -1; if (r0.did) sib.forEach(function (r, k) { if (at < 0 && String(r.did) === String(r0.did)) at = k; });
      sib.forEach(function (r, k) { if (at < 0 && normTitle(r.album) === normTitle(r0.album)) at = k; });
      if (at >= 0 && ownedRec([r0])) sib[at] = r0;
      if (at < 0) { sib = [r0]; at = 0; }
      snList = sib; snPos = at; paintSleeve();
    });
  }
  function stepSleeve(d) { if (snList.length < 2) return; snPos = (snPos + d + snList.length) % snList.length; paintSleeve(); }
  function closeSleeve() { if (!snEl) return; snEl.classList.remove('on'); body.classList.remove('rf-sn-open'); }
  function paintSleeve() {
    var r = snList[snPos]; if (!r) return;
    if (!snEl) {
      snEl = doc.createElement('div'); snEl.className = 'rf-sn'; snEl.setAttribute('role', 'dialog'); snEl.setAttribute('aria-label', 'Sleeve notes'); body.appendChild(snEl);
      snEl.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('.rf-sn-x')) { closeSleeve(); return; }
        if (t.closest('.rf-turn-btn') || t.closest('.rf-sn-turn')) { var tc = $('.rf-sn-turn', snEl); if (tc) { tc.classList.toggle('on'); var tb = $('.rf-turn-btn', snEl); if (tb) tb.textContent = tc.classList.contains('on') ? 'Turn it back' : 'Turn it over'; } return; }
        var nv = t.closest('[data-sn]'); if (nv) { stepSleeve(+nv.dataset.sn); return; }
        var p = t.closest('.rf-play'); if (p && p.dataset.q) { e.preventDefault(); playQueue(JSON.parse(p.dataset.q), +(p.dataset.qi || 0)); return; }
        var g = t.closest('[data-go]'); if (g) { e.preventDefault(); closeSleeve(); go(g.dataset.go, g.dataset.v); return; }
      });
      snEl.addEventListener('touchstart', function (e) { snX = e.touches[0].clientX; }, { passive: true });
      snEl.addEventListener('touchend', function (e) { if (snX == null) return; var dx = e.changedTouches[0].clientX - snX; snX = null; if (Math.abs(dx) > 70) stepSleeve(dx < 0 ? 1 : -1); });
    }
    var n = r.note || {}, tracks = r.idx.map(function (i) { return DATA[i]; }), u = bigArt(r);
    var art = u ? '<img src="' + E(u) + '" alt="' + E(r.album) + ' cover">' : sleeve(tracks, r.did, 480, 'rf-sn-spine', r);
    var labs = (r.labels || []).map(function (l) { var c = cleanCat(l.cat); return '<a href="#" class="rf-l" data-go="label" data-v="' + E(l.name) + '">' + E(l.name) + '</a>' + (c ? ' <span class="rf-sn-cat">' + E(c) + '</span>' : ''); }).join(' / ');
    var top = [labs, r.year ? String(r.year) : '', n.f ? E(n.f) : ''].filter(Boolean).join('<span class="rf-dot"> · </span>');
    /* the tracklist, by side when the positions say so */
    var q = queueOf(r.lines), mine = {}; r.lines.forEach(function (l) { mine[normTitle(l.t.t)] = l; });
    var tl = n.tl && n.tl.length ? n.tl : r.lines.map(function (l, k) { return [String(k + 1), l.t.t, '']; });
    var sides = [], cur = null;
    tl.forEach(function (x) { var s = /^([A-Z])\d*/.exec(String(x[0] || '')), key = s ? s[1] : ''; if (!cur || cur.k !== key) { cur = { k: key, rows: [] }; sides.push(cur); } cur.rows.push(x); });
    var tlHtml = sides.map(function (sd) {
      return (sd.k && sides.length > 1 ? '<h4>Side ' + sd.k + '</h4>' : '') + '<ol>' + sd.rows.map(function (x) {
        var l = mine[normTitle(x[1])], qi = l && l.sp ? q.indexOf(l.t.sid) : -1;
        return '<li class="' + (l ? 'is-mine' : 'is-not') + '"><span class="rf-sn-pos">' + E(x[0]) + '</span>' +
          (l && l.sp ? '<button type="button" class="rf-sn-play rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(x[1]) + '">' + SVG.play + '</button>' : '<span class="rf-sn-play is-off"></span>') +
          '<span class="rf-sn-tt">' + (l ? '<a href="#" class="rf-l" data-go="track" data-v="' + E(trackRef(l.t, l.i)) + '">' + E(x[1]) + '</a>' : E(x[1])) + '</span>' +
          '<span class="rf-sn-pc">' + (l && l.pc ? plural(l.pc, 'play') : '') + '</span><span class="rf-sn-dur">' + E(x[2] || '') + '</span></li>';
      }).join('') + '</ol>';
    }).join('');
    /* every credit a door */
    var crs = (n.cr || []).map(function (c) { return '<div class="rf-sn-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (nm) { return '<a href="#" class="rf-l" data-go="' + (artistIndex()[norm(nm)] ? 'artist' : 'person') + '" data-v="' + E(nm) + '">' + E(nm) + '</a>'; }).join(', ') + '</span></div>'; }).join('');
    /* the pressing, your copy, your listening */
    var facts = [];
    if (n.co) facts.push(['Country', E(n.co)]);
    if (n.o && n.o.y) facts.push(['First released', E([n.o.y, n.o.l, n.o.co].filter(Boolean).join(' · '))]);
    if (n.y && n.o && n.o.y && +n.y !== +n.o.y) facts.push(['This pressing', E(n.y)]);
    if (n.st && n.st.length) facts.push(['Style', E(n.st.join(', '))]);
    (n.at || []).forEach(function (c) { facts.push([E(c[0]), E(c[1])]); });
    if (n.k === 'owned') facts.push(['Your copy', (function () { var bt = boughtText(r.did || n.u); return E(bt.indexOf('on your shelf') >= 0 ? bt.replace(/^, /, '') : 'on your shelf' + bt); })()]);
    var pc = r.lines.reduce(function (s, l) { return s + (l.pc || 0); }, 0); if (pc) facts.push(['Your plays', plural(pc, 'play') + ' across ' + plural(r.lines.length, 'track')]);
    var da = Infinity; r.idx.forEach(function (i) { if (DATA[i].da && DATA[i].da < da) da = DATA[i].da; }); if (da < Infinity) facts.push(['In the archive', 'since ' + ym(da)]);
    var pls = {}; r.idx.forEach(function (i) { plOf(DATA[i]).forEach(function (x) { pls[x[0]] = 1; }); });
    var plHtml = Object.keys(pls).length ? '<div class="rf-sn-pls"><span>In your playlists</span>' + Object.keys(pls).slice(0, 12).map(function (k) { return '<a href="#" class="rf-l" data-go="playlist" data-v="' + E(k) + '">' + E(k) + '</a>'; }).join(', ') + '</div>' : '';
    var prev = snList.length > 1 ? snList[(snPos - 1 + snList.length) % snList.length] : null, next = snList.length > 1 ? snList[(snPos + 1) % snList.length] : null;
    var by = r.various ? 'Various Artists' : '<a href="#" class="rf-l" data-go="artist" data-v="' + E(r.artist) + '">' + E(r.artist) + '</a>';
    snEl.innerHTML = '<div class="rf-sn-bar">' + (prev ? '<button type="button" class="rf-sn-nav" data-sn="-1" title="' + E(prev.album) + '">‹ <span>' + E(prev.album) + '</span></button>' : '<span></span>') +
      '<span class="rf-sn-count">' + (snList.length > 1 ? (snPos + 1) + ' of ' + snList.length + ' records by ' + E(r.artist) : 'Sleeve notes') + '</span>' +
      (next ? '<button type="button" class="rf-sn-nav" data-sn="1" title="' + E(next.album) + '"><span>' + E(next.album) + '</span> ›</button>' : '<span></span>') +
      '<button type="button" class="rf-sn-x" aria-label="Close" title="Close (Esc)">' + SVG.x + '</button></div>' +
      '<div class="rf-sn-in"><div class="rf-sn-art"><div class="rf-sn-turnbox"><div class="rf-turn rf-sn-turn" title="Turn it over"><div class="rf-turn-f">' + art + '</div><div class="rf-turn-b">' + backSleeve({ a: r.various ? 'Various Artists' : r.artist, al: r.album, art: u, n: n }) + '</div></div></div><button type="button" class="rf-btn rf-turn-btn">Turn it over</button></div><div class="rf-sn-back">' +
      (top ? '<div class="rf-sn-top">' + top + '</div>' : '') + '<h1>' + E(r.album) + '</h1><p class="rf-sn-by">' + by + '</p>' +
      '<div class="rf-sn-cols"><section class="rf-sn-tl"><h3>Tracks</h3>' + tlHtml + '</section>' + (crs ? '<section class="rf-sn-crs"><h3>Credits</h3>' + crs + '</section>' : '') + '</div>' +
      (facts.length ? '<dl class="rf-sn-facts">' + facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl>' : '') + plHtml +
      (r.did ? '<p class="rf-sn-src"><a href="https://www.discogs.com/release/' + E(r.did) + '" target="_blank" rel="noopener">Discogs ↗</a></p>' : '') +
      '</div></div>';
    snEl.classList.add('on'); body.classList.add('rf-sn-open'); snEl.scrollTop = 0;
    var im = $('.rf-sn-art img', snEl);
    if (u) sleeveColour(u.replace('ab67616d0000b273', 'ab67616d00004851')).then(function (col) { if (col && snList[snPos] === r) snEl.style.setProperty('--sn-tint', col); }); else snEl.style.removeProperty('--sn-tint');
    if (im) im.addEventListener('error', function () { im.replaceWith(doc.createRange().createContextualFragment(sleeve(tracks, r.did, 480, 'rf-sn-spine', r))); });
  }

  /* ---------- the back of a sleeve, set like an LP back: sides, times, players, label (28 Nov 2026) ---------- */
  function backSleeve(o) {
    var n = o.n || {}, tl = n.tl || [], g = {}, order = [];
    tl.forEach(function (x) { var m = /^([A-Z])/.exec(String(x[0] || '')), k = m ? m[1] : ''; if (!g[k]) { g[k] = []; order.push(k); } g[k].push(x); });
    var cls = tl.length > 14 ? ' is-small' : tl.length <= 10 ? ' is-big' : '';
    var cols = order.map(function (k) {
      return '<div class="rf-bk-side"><h4>' + (k ? 'Side ' + E(k) : 'Tracks') + '</h4><ol>' + g[k].map(function (x) { return '<li><i>' + E(/^[A-Z]?\d/.test(String(x[0] || '')) ? x[0] : '') + '</i><span>' + E(x[1]) + '</span><em>' + E(x[2] || '') + '</em></li>'; }).join('') + '</ol></div>';
    }).join('');
    var cr = (n.cr || []).filter(function (c) { return !NONMUSIC.test(c[0]); }).map(function (c) { var nm = (c[1] || []).filter(function (x) { return !/ (&|and) /i.test(x); }).slice(0, 2); return nm.length ? '<b>' + E(c[0]) + '</b> ' + E(nm.join(', ')) : ''; }).filter(Boolean).slice(0, 6);
    var at = (n.at || []).slice(0, 3).map(function (a) { return E(a[0] + ' at ' + a[1]); });
    return '<div class="rf-bk' + cls + '">' + (o.art ? '<div class="rf-bk-blur" style="background-image:url(&quot;' + E(o.art) + '&quot;)"></div><div class="rf-bk-thumb" style="background-image:url(&quot;' + E(o.art) + '&quot;)"></div>' : '') +
      '<div class="rf-bk-head"><div class="rf-bk-a">' + E(o.a) + '</div><div class="rf-bk-al">' + E(o.al) + '</div></div>' +
      '<div class="rf-bk-sides">' + (cols || '<p class="rf-bk-none">No tracklist on file yet.</p>') + '</div>' +
      (cr.length || at.length ? '<div class="rf-bk-cr">' + cr.concat(at).join(' · ') + '</div>' : '') +
      '<div class="rf-bk-foot"><span>' + E(String(n.l || '').split(' / ')[0]) + '</span><span>' + E([n.co, n.y].filter(Boolean).join(' · ')) + '</span></div></div>';
  }

  /* ---------- Flip the crate: the shelf as a record-shop bin, newest buy first (28 Nov 2026) ---------- */
  var BIN = null, binApi = null;
  function binItems() {
    var notes = (NOTES && NOTES.raw && NOTES.raw.notes) || {}, di = didIndex(), recs = [];
    Object.keys(notes).forEach(function (key) {
      var n = notes[key] || {}; if (n.k !== 'owned') return;
      var did = key.replace(/^d/, ''), ids = di[did]; if (!ids || !ids.length) return;
      var ts = ids.map(function (i) { return DATA[i]; }), t = ts[0], u = artFor(ts, did), b = BOUGHT && BOUGHT[did] ? String(BOUGHT[did]) : '', da = 0;
      if (!b) { ts.forEach(function (x) { if (x.da && (!da || x.da < da)) da = x.da; }); if (da) b = String(da).slice(0, 4) + '-' + String(da).slice(4, 6) + '-00'; }
      recs.push({ did: did, a: primary(t), al: t.al || t.t, rid: recordId(t), art: u ? String(u).replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273') : '', n: n, b: b, da: da });
    });
    recs.sort(function (a, b) { return a.b < b.b ? 1 : a.b > b.b ? -1 : 0; });
    var items = [], at = {}, by = {}, last = null;
    recs.forEach(function (r) { var y = r.b.slice(0, 4) || 'none'; by[y] = by[y] || { n: 0, c: 0 }; by[y].n++; if (r.b && catalogued(r.b)) by[y].c++; });
    recs.forEach(function (r) { var y = r.b.slice(0, 4) || 'none'; if (y !== last) { at[y] = items.length; items.push({ div: y, n: by[y].n, c: by[y].c }); last = y; } items.push(r); });
    return { items: items, at: at, total: recs.length };
  }
  function flipPage() {
    BIN = binItems();
    return head('Your shelf', 'Flip the crate', E(fmt(BIN.total) + ' records, newest buy first') + '<span class="rf-bin-how">' + dot() + 'scroll, swipe or use the arrow keys to flip; tap the front sleeve to turn it over</span>', '', '', '') +
      '<div class="rf-bin-years">' + Object.keys(BIN.at).map(function (y) { return '<button type="button" data-bin-y="' + E(y) + '">' + (y === 'none' ? 'Undated' : E(y)) + '</button>'; }).join('') + '</div>' +
      '<div class="rf-bin" tabindex="0" aria-label="Your records in a crate. Arrow keys flip, Enter turns the front sleeve over."><div class="rf-bin-lip"></div></div><div class="rf-bin-info" aria-live="polite"></div>';
  }
  function mountBin() {
    var bin = $('.rf-bin', roomBody), info = $('.rf-bin-info', roomBody), yb = $('.rf-bin-years', roomBody); if (!bin || !BIN) return;
    var items = BIN.items, els = [], pos = 0, target = 0, raf = 0, turned = -1, acc = 0, drag = null;
    var GY = 8, GZ = 40, ROT = 80, AHEAD = 14, BEHIND = 5, tabs = ['8%', '38%', '68%'], years = Object.keys(BIN.at);
    function size() { var S = Math.max(170, Math.min(400, bin.clientWidth * 0.72, bin.clientHeight - (bin.clientWidth > 700 ? 190 : 150))); bin.style.setProperty('--S', Math.round(S) + 'px'); }
    items.forEach(function (it, i) {
      var el = doc.createElement('div'); el.className = 'rf-bin-rec' + (it.div ? ' is-div' : ''); el.dataset.i = i; el.style.display = 'none';
      if (it.div) {
        var yl = it.div === 'none' ? 'Undated' : it.div, sub = it.c ? (it.n - it.c ? plural(it.n - it.c, 'record') + ' bought, ' : '') + fmt(it.c) + ' already on the shelf' : plural(it.n, 'record') + ' bought';
        el.innerHTML = '<div class="rf-bin-dv"><span class="rf-bin-tab" style="left:' + tabs[years.indexOf(it.div) % 3] + '">' + E(yl) + '</span><b>' + E(yl) + '</b><small>' + E(sub) + '</small><i class="rf-bin-shade"></i></div>';
      } else el.innerHTML = '<div class="rf-turn"><div class="rf-turn-f">' + (it.art ? '' : '<span class="rf-bin-noart"><b>' + E(it.a) + '</b>' + E(it.al) + '</span>') + '<i class="rf-bin-shade"></i></div><div class="rf-turn-b"></div></div>';
      bin.appendChild(el); els.push(el);
    });
    function place(el, d) {
      var t, o = 1, sh = 0, z;
      if (d >= 0) { t = 'translate3d(0,' + (-d * GY) + 'px,' + (-d * GZ) + 'px)'; if (d > AHEAD - 4) o = Math.max(0, (AHEAD - d) / 4); sh = Math.min(0.55, d * 0.05); z = 1000 - Math.round(d * 10); }
      else if (d > -1) { t = 'rotateX(' + (d * ROT) + 'deg)'; sh = -d * 0.35; z = 2000 + Math.round(d * 10); }
      else { var k = -d - 1; t = 'translate3d(0,0,' + (k * 9) + 'px) rotateX(' + (-ROT - k * 1.5) + 'deg)'; sh = 0.35 + k * 0.1; o = Math.max(0, 1 - k / BEHIND); z = 2000 + Math.round(d * 10); }
      el.style.transform = t; el.style.opacity = o; el.style.zIndex = z;
      var s = el.querySelector('.rf-bin-shade'); if (s) s.style.opacity = sh;
    }
    function paint() {
      for (var i = 0; i < els.length; i++) {
        var d = i - pos, el = els[i];
        if (d < -BEHIND - 1 || d > AHEAD) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
        if (el.style.display === 'none') { el.style.display = ''; var it = items[i], f = !it.div && it.art && !el.dataset.art ? el.querySelector('.rf-turn-f') : null; if (f) { f.style.backgroundImage = 'url("' + it.art.replace(/"/g, '%22') + '")'; el.dataset.art = '1'; } }
        place(el, d);
      }
    }
    function settle() {
      var c = Math.round(pos), it = items[c];
      if (turned >= 0 && turned !== c) { var tq = els[turned].querySelector('.rf-turn'); if (tq) tq.classList.remove('on'); turned = -1; }
      if (it.div) info.innerHTML = '<div class="rf-bin-a">' + (it.div === 'none' ? 'No date on file' : 'Bought in ' + E(it.div)) + '</div><div class="rf-bin-meta">' + E(plural(it.n, 'record')) + '</div>';
      else {
        var n = 0; for (var j = 0; j <= c; j++) if (!items[j].div) n++;
        var bt = it.da ? 'added ' + ym(it.da) : boughtText(it.did).replace(/^, /, '');
        info.innerHTML = '<div class="rf-bin-a"><a href="#" class="rf-l" data-go="artist" data-v="' + E(it.a) + '">' + E(it.a) + '</a></div><div class="rf-bin-al">' + E(it.al) + '</div>' +
          '<div class="rf-bin-meta">' + E([String(it.n.l || '').split(' / ')[0], it.n.y, bt].filter(Boolean).join(' · ')) + '<span class="rf-bin-n">' + n + ' / ' + BIN.total + '</span></div>' +
          '<div class="rf-bin-act"><button type="button" class="rf-btn" data-bin-turn="1">' + (turned === c ? 'Turn it back' : 'Turn it over') + '</button><button type="button" class="rf-btn" data-go="sleeve" data-v="' + E(it.rid) + '">Sleeve notes</button></div>';
      }
      var y = it.div || it.b.slice(0, 4) || 'none';
      [].forEach.call(yb.children, function (b) { b.classList.toggle('on', b.dataset.binY === y); });
    }
    function tick() {
      var dl = target - pos;
      if (Math.abs(dl) < 0.002) { pos = target; paint(); settle(); raf = 0; return; }
      pos += dl * (Math.abs(dl) > 6 ? 0.12 : 0.2); paint(); raf = requestAnimationFrame(tick);
    }
    function goTo(i) { target = Math.max(0, Math.min(items.length - 1, Math.round(i))); if (!raf) raf = requestAnimationFrame(tick); }
    function turn() {
      var c = Math.round(pos), it = items[c]; if (!it || it.div) return;
      var el = els[c], b = el.querySelector('.rf-turn-b'), tn = el.querySelector('.rf-turn');
      if (!b.innerHTML) b.innerHTML = backSleeve({ a: it.a, al: it.al, art: it.art, n: it.n });
      tn.classList.toggle('on'); turned = tn.classList.contains('on') ? c : -1;
      var bb = $('[data-bin-turn]', info); if (bb) bb.textContent = turned === c ? 'Turn it back' : 'Turn it over';
    }
    bin.addEventListener('wheel', function (e) { e.preventDefault(); acc += Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(acc) > 40) { goTo(target + (acc > 0 ? 1 : -1)); acc = 0; } }, { passive: false });
    bin.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { y: e.clientY, p: pos, moved: false, el: e.target.closest('.rf-bin-rec') }; try { bin.setPointerCapture(e.pointerId); } catch (er) {} });
    bin.addEventListener('pointermove', function (e) {
      if (!drag) return; var dy = drag.y - e.clientY; if (Math.abs(dy) > 6) { drag.moved = true; bin.classList.add('is-drag'); }
      if (drag.moved) { if (raf) { cancelAnimationFrame(raf); raf = 0; } pos = target = Math.max(0, Math.min(items.length - 1, drag.p + dy / 70)); paint(); }
    });
    function up() {
      if (!drag) return; bin.classList.remove('is-drag');
      if (drag.moved) goTo(pos); else if (drag.el) { var i = +drag.el.dataset.i; if (i === Math.round(pos)) turn(); else goTo(i); }
      drag = null;
    }
    bin.addEventListener('pointerup', up); bin.addEventListener('pointercancel', function () { if (drag && drag.moved) goTo(pos); drag = null; bin.classList.remove('is-drag'); });
    yb.addEventListener('click', function (e) { var b = e.target.closest('[data-bin-y]'); if (b) goTo(BIN.at[b.dataset.binY]); });
    info.addEventListener('click', function (e) { if (e.target.closest('[data-bin-turn]')) turn(); });
    binApi = { bin: bin, step: function (d) { goTo(target + d); }, turn: turn, size: size, at: function (p) { pos = target = p; paint(); settle(); }, turnAt: function (a) { var c = Math.round(pos), el = els[c], b = el && el.querySelector('.rf-turn-b'); if (!b) return; if (!b.innerHTML) b.innerHTML = backSleeve({ a: items[c].a, al: items[c].al, art: items[c].art, n: items[c].n }); var tn = el.querySelector('.rf-turn'); tn.style.transition = 'none'; tn.style.transform = 'rotateY(' + a + 'deg)'; }, index: function (did) { for (var i = 0; i < items.length; i++) if (items[i].did === did) return i; return -1; } };
    window._rfBin = binApi;
    size(); paint(); settle();
  }
  window.addEventListener('keydown', function (e) {
    if (!binApi || !binApi.bin.isConnected || !room.classList.contains('open') || (snEl && snEl.classList.contains('on'))) return;
    var tg = e.target.tagName || ''; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key, d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); e.stopImmediatePropagation(); binApi.step(d); }
    else if (k === 'Enter' && e.target === binApi.bin) { e.preventDefault(); binApi.turn(); }
  }, true);
  window.addEventListener('resize', function () { if (binApi && binApi.bin.isConnected) binApi.size(); });

  /* ---------- a year's place in the list: sort by year and jump there ---------- */
  function yearJump(y) {
    var b = $('.sort-btn[data-s="year"]');
    if (b && !b.classList.contains('active')) b.click();
    setTimeout(function () {
      var k = -1; for (var j = 0; j < filtered.length; j++) { if (+yr(filtered[j]) === y) { k = j; break; } }
      if (k < 0) { flash('No ' + y + ' tracks in the list as it is filtered'); return; }
      if (!wide()) shut();
      jumpToIndex(k); setTimeout(function () { select(k, 'center'); }, 80);
    }, 80);
  }

  /* ---------- sentence case, one voice ---------- */
  var SENT = { 'Your Collection': 'Your collection', 'Recently Added to the Archive': 'Recently added to the archive', 'Full Archive A–Z': 'Full archive A–Z', 'This Year': 'This year', 'Dig Deeper': 'Dig deeper', 'Random Mix': 'Random mix', '💚 Save to Spotify': 'Save to Spotify', 'How Your Taste Drifted': 'Tempo and mood, year by year' };
  function sentence(root) {
    if (!body.classList.contains('rf') && root === body) return;
    var w = doc.createTreeWalker(root || body, NodeFilter.SHOW_TEXT), n, hit = [];
    while ((n = w.nextNode())) { var t = n.nodeValue.trim(); if (t && SENT[t] && !(n.parentElement && n.parentElement.closest('.rf-room,.rf-sn,script,style'))) hit.push(n); }
    hit.forEach(function (x) { x.nodeValue = x.nodeValue.replace(x.nodeValue.trim(), SENT[x.nodeValue.trim()]); });
  }
  sentence(body); setTimeout(function () { sentence(body); }, 1600);
  new MutationObserver(function () { if (body.classList.contains('rf')) sentence(body); }).observe(body, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Stats: the year-by-year card as small columns, three side by side ---------- */
  function statsCols(dash) {
    var h3 = $$('.sd-section[data-tab="taste"] h3', dash).filter(function (h) { return /taste drifted|tempo and mood/i.test(h.textContent); })[0];
    if (!h3 || h3.dataset.rfCols) return;
    h3.dataset.rfCols = '1'; h3.textContent = 'Tempo and mood, year by year';
    var secEl = h3.parentNode, groups = [], cur = null;
    [].slice.call(secEl.children).forEach(function (el) {
      if (el.tagName === 'H4') { cur = { h: el, rows: [] }; groups.push(cur); }
      else if (cur && el.classList.contains('sd-bar-row')) cur.rows.push(el);
    });
    if (!groups.length) return;
    var wrap = doc.createElement('div'); wrap.className = 'rf-sdcols';
    groups.forEach(function (g) {
      var vals = g.rows.map(function (r) { var c = $('.sd-bar-count', r); return { y: ($('.sd-bar-label', r) || {}).textContent || '', t: c ? c.textContent : '', v: parseFloat(c ? c.textContent : '0') || 0 }; });
      var mn = Math.min.apply(null, vals.map(function (x) { return x.v; })), mx = Math.max.apply(null, vals.map(function (x) { return x.v; }));
      var box = doc.createElement('div'); box.className = 'rf-sdc';
      box.innerHTML = '<h4>' + E(g.h.textContent) + '</h4><div class="rf-sdc-bars">' + vals.map(function (x) { var hgt = mx > mn ? 14 + 86 * (x.v - mn) / (mx - mn) : 60; return '<span title="' + E(x.y + ': ' + x.t) + '"><i style="height:' + hgt.toFixed(0) + '%"></i></span>'; }).join('') + '</div>' +
        '<div class="rf-sdc-ends"><span>' + E(vals[0].y) + ' <b>' + E(vals[0].t) + '</b></span><span>' + E(vals[vals.length - 1].y) + ' <b>' + E(vals[vals.length - 1].t) + '</b></span></div>';
      wrap.appendChild(box);
      g.h.remove(); g.rows.forEach(function (r) { r.remove(); });
    });
    secEl.appendChild(wrap);
  }

  /* ---------- Discover: the hand-off reads as a link onward, and the page ends on the archive's line ---------- */
  function discoverEnd() {
    var x = $('.gh-explore'); if (!x || x.dataset.rf) return;
    x.dataset.rf = '1'; x.textContent = 'Open the full archive →';
    var p = doc.createElement('p'); p.className = 'rf-disc-end'; p.textContent = '17,000+ tracks · 14 years · chosen by ear';
    x.parentNode.insertBefore(p, x.nextSibling);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { setTimeout(discoverEnd, 0); }); else discoverEnd();
  setTimeout(discoverEnd, 1500);

  /* ---------- the Full archive tab, again: back to the start in place, no reload ---------- */
  function backToStart() {
    if (snEl && snEl.classList.contains('on')) closeSleeve();
    if (room.classList.contains('open')) shut();
    if (wallOn) setWall(false);
    if (typeof resetToAZ === 'function') resetToAZ();
    if (typeof _vinylOnly !== 'undefined' && _vinylOnly && typeof toggleVinylOnly === 'function') toggleVinylOnly();
    var rb = $('.sort-btn[data-s="recent"]'); if (rb && !rb.classList.contains('active')) rb.click();
    var tw = $('#table-wrap'); if (tw) tw.scrollTop = 0;
    scrollTo(0, 0);
    setTimeout(function () { var tw2 = $('#table-wrap'); if (tw2) tw2.scrollTop = 0; scrollTo(0, 0); }, 60);
  }

  /* ---------- Saved sits in the top bar only once something is saved ---------- */
  function savedCount() { try { var s = JSON.parse(localStorage.getItem('dj_music_home_v1') || 'null'); return s && Array.isArray(s.selections) ? s.selections.length : 0; } catch (e) { return 0; } }
  function paintSaved() {
    var a = $('.music-nav a[href="?view=saved"]'); if (!a) return;
    var n = savedCount(), want = n ? 'Saved ' + n : 'Saved';
    a.hidden = !n && !/[?&]view=saved/.test(String(window._musicIncoming || ''));
    if (a.textContent !== want) a.textContent = want;
  }
  paintSaved(); setTimeout(paintSaved, 1200); setInterval(paintSaved, 2500);
  addEventListener('storage', paintSaved);

  /* ---------- moving between the archive and Gig Radar: prerender on hover ---------- */
  (function () {
    try {
      if (!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules'))) return;
      var sr = doc.createElement('script'); sr.type = 'speculationrules';
      sr.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: ['gigs.html'], eagerness: 'moderate' }] });
      doc.head.appendChild(sr);
    } catch (e) {}
  })();

  /* ---------- Discover: never lead a shelf with a blank sleeve; open on one record ---------- */
  function sleevesLast() {
    $$('.gh-bin').forEach(function (bin) {
      var blank = [].slice.call(bin.children).filter(function (c) { var a = $('.gh-card-art', c); return a && !a.classList.contains('has-art'); });
      blank.forEach(function (c) { bin.appendChild(c); });
    });
  }
  function leadRecord() {
    var hero = $('#guest-hero'), first = hero && $('.gh-shelf-first', hero);
    if (!hero || !first || $('.rf-lead', hero)) return;
    Promise.all([loadArt(), loadOtd(), loadNotes()]).then(function () {
      if ($('.rf-lead', hero)) return;
      var md = todayMd(), rows = (OTD && OTD.days && OTD.days[md]) || [], si = sidIndex(), pick = null, kick = '', line = '';
      rows.filter(function (r) { return +r[0] < new Date().getFullYear(); }).sort(function (a, b) { return b[0] - a[0]; }).some(function (r) {
        var i = si[r[1]], t = i != null && DATA[i]; if (!t || !artFor([t], t.did)) return false;
        pick = t; kick = 'On this day · ' + r[0]; line = 'On ' + dayLabel(md) + ' ' + r[0] + ' you played it ' + (r[2] === 1 ? 'once' : r[2] + ' times') + '.'; return true;
      });
      if (!pick) {
        var newest = DATA.filter(function (t) { return t.da && artFor([t], t.did); }).sort(function (a, b) { return b.da - a.da; })[0];
        if (!newest) return; pick = newest; kick = 'New in'; line = 'In the archive since ' + ym(newest.da) + '.';
      }
      var t = pick, i = DATA.indexOf(t), u = bigArt({ idx: [i], did: t.did }) || artFor([t], t.did);
      if (t.pc) line += ' ' + plural(t.pc, 'play') + ' in all.';
      if (t.vy) line += ' On your shelf on vinyl.';
      var rid = recordId(t), el = doc.createElement('section'); el.className = 'rf-lead';
      el.innerHTML = '<div class="rf-lead-art" style="background-image:url(&quot;' + E(u) + '&quot;)"></div><div class="rf-lead-t"><div class="rf-lead-k">' + E(kick) + '</div>' +
        '<h2>' + E(t.al || t.t) + '</h2><p class="rf-lead-by">' + E(primary(t)) + (yr(t) ? ' · ' + yr(t) : '') + '</p>' + (t.al ? '<p class="rf-lead-tr">' + E(t.t) + '</p>' : '') + '<p class="rf-lead-line">' + E(line) + '</p>' +
        '<div class="rf-lead-act">' + (isSp(t) ? '<button type="button" class="rf-btn rf-primary" data-lead="play">' + SVG.play + 'Play</button>' : '') + (t.al ? '<button type="button" class="rf-btn" data-lead="sleeve">' + SVG.expand + 'Sleeve notes</button>' : '') + '<button type="button" class="rf-btn" data-lead="artist">' + E(primary(t)) + ' →</button></div></div>';
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-lead]'); if (!b) return; e.preventDefault();
        if (b.dataset.lead === 'play') playQueue([t.sid], 0); else if (b.dataset.lead === 'sleeve') openSleeve(rid); else go('artist', primary(t));
      });
      first.parentNode.insertBefore(el, first);
    });
  }
  function discoverPass() { if (!body.classList.contains('guest-focus')) return; fillCards(); sleevesLast(); var ld = $('#guest-hero .rf-lead'); if (ld) ld.remove(); discoverMap(); } /* 28 Nov 2026, Ben: no On this day on the home page; leadRecord() kept but no longer called */
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { setTimeout(discoverPass, 0); }); else discoverPass();
  setTimeout(discoverPass, 1800); setTimeout(sleevesLast, 4500);

  /* ---------- the Full archive header in two rows; every control kept ---------- */
  function compactHeader() {
    if (innerWidth <= 900) { phoneHeader(); return; }
    var sb = $('.stats-bar'), row = $('.rf-ccrow'), strip = $('.gh-back-strip');
    if (strip && sb) { var b = $('button', strip); if (b && b.parentNode !== sb) { b.classList.add('rf-backdisc'); b.textContent = '← Discover'; b.title = 'Back to Discover'; sb.insertBefore(b, sb.firstChild); } }
    var tr = $('.rf-try'); if (tr && row && tr.parentNode !== row) { tr.classList.add('rf-try-inrow'); row.appendChild(tr); }
    var ab = $('.music-nav .rf-about'); if (ab && row && ab.parentNode !== row) { ab.classList.add('rf-about-inrow'); row.appendChild(ab); }
  }
  compactHeader(); setTimeout(compactHeader, 900); setTimeout(compactHeader, 2200);

  /* ---------- Stats: the story in plain words ---------- */
  function plainStory(dash) {
    $$('.sd-section p', dash).forEach(function (p) {
      if (p.dataset.rfp) return; p.dataset.rfp = '1'; var h = p.innerHTML, o = h;
      h = h.replace(/ — ([\d,]+ tracks) you can hold in your hands\./, ': $1.')
        .replace(/Your heaviest decade is the (.+?) with (.+?) tracks — (.+?) of the collection\./, 'The heaviest decade is the $1: $2 tracks, $3 of the collection.')
        .replace(/Your DNA is /, 'Mostly ')
        .replace(/In (\d{4}) so far, you(?:'|’|&#39;)ve added (.+?) tracks\. Most of it: /, '$2 added in $1 so far, mostly ')
        .replace(/Your recent digging leans /, 'Lately the digging leans ')
        .replace(/Your biggest year was (.+?) — (.+?) tracks added\./, 'The biggest year was $1: $2 tracks added.')
        .replace(/appear only once\. (.+?) one-track wonders — that(?:'|’|&#39;)s a lot of digging\./, 'appear only once: $1 of them.');
      if (h !== o) p.innerHTML = h;
    });
  }

  /* ---------- the address follows Discover and Full archive, so a refresh or a copied link lands in the same place ---------- */
  function syncView() {
    try {
      var inArch = body.classList.contains('guest-archive-open'), inDisc = body.classList.contains('guest-focus'), q = new URLSearchParams(location.search);
      var tidy = function (x) { return x.replace(/(^|&)discover=(?=&|$)/, '$1discover'); }, was = tidy(q.toString());
      if (inArch) { if (!q.get('view')) q.set('view', 'records'); q.delete('discover'); }
      else if (inDisc) { if (q.get('view') === 'records') q.delete('view'); if (body.classList.contains('owner')) q.set('discover', ''); }
      var s2 = tidy(q.toString());
      if (s2 !== was) history.replaceState(history.state, '', location.pathname + (s2 ? '?' + s2 : '') + location.hash);
    } catch (e) {}
  }
  new MutationObserver(function () { setTimeout(syncView, 0); }).observe(body, { attributes: true, attributeFilter: ['class'] });

  /* Discover cards the shelf loader found no sleeve for: use the archive's own cover lookup (28 Nov 2026) */
  function fillCards() {
    $$('#guest-hero .gh-card-art:not(.has-art)').forEach(function (a) {
      var c = a.closest('.gh-card'), i = c && sidIndex()[c.dataset.sid], t = i != null ? DATA[i] : null, u = t && artFor([t], t.did || c.dataset.did);
      if (!u) return;
      a.style.backgroundImage = 'url("' + String(u).replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273') + '")';
      a.style.backgroundSize = 'cover'; a.style.backgroundPosition = 'center'; a.classList.add('has-art'); a.dataset.artDone = '1';
    });
  }
  setTimeout(function () { fillCards(); sleevesLast(); }, 2500);
  setTimeout(function () { fillCards(); sleevesLast(); }, 6000);
  /* ---------- Discover shelves: once sleeves have loaded, the ones without art go to the end ---------- */
  (function () {
    var t0 = Date.now(), q = 0;
    new MutationObserver(function () { if (Date.now() - t0 > 20000) return; clearTimeout(q); q = setTimeout(function () { fillCards(); sleevesLast(); }, 450); }).observe(body, { attributes: true, attributeFilter: ['class'], subtree: true });
  })();

  /* ---------- full-screen rooms ---------- */
  var fullRoom = true;
  try { var fv = localStorage.getItem('rf_full'); if (fv != null) fullRoom = fv === '1'; } catch (e) {}
  function paintFull() {
    body.classList.toggle('rf-room-full', fullRoom && !phone());
    var b = $('.rf-fullbtn', room);
    if (b) { b.innerHTML = fullRoom ? SVG.contract : SVG.expand; b.title = fullRoom ? 'Side panel (f)' : 'Full screen (f)'; b.setAttribute('aria-label', fullRoom ? 'Show as a side panel' : 'Show full screen'); b.hidden = phone(); }
  }
  /* a cover column taller than the screen scrolls until its last line shows, then holds */
  function fitHead() {
    var h = $('.rf-room-body>.rf-h', room); if (!h) return;
    if (!body.classList.contains('rf-room-full')) { h.style.top = ''; return; }
    var cs = getComputedStyle(roomBody), avail = roomBody.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 60, hh = h.getBoundingClientRect().height;
    h.style.top = (hh + 40 > avail ? Math.round(avail - hh - 20) : 20) + 'px';
  }
  addEventListener('resize', function () { setTimeout(fitHead, 50); });
  function toggleFull() { fullRoom = !fullRoom; try { localStorage.setItem('rf_full', fullRoom ? '1' : '0'); } catch (e) {} paintFull(); setTimeout(fitHead, 30); }
  paintFull(); addEventListener('resize', paintFull);

  /* ---------- the listening year as an issue: standfirst, genre mix, playlists being filled, records bought ---------- */
  var DIDX = null;
  function didIndex() { if (!DIDX) { DIDX = {}; DATA.forEach(function (t, i) { if (t.did) (DIDX[String(t.did)] = DIDX[String(t.did)] || []).push(i); }); } return DIDX; }
  function issueBits(y, era, ea) {
    var d = driftData(), o = d.by[y], out = { stand: '', genres: '', playlists: '', bought: '' };
    /* the year's genre mix */
    var top = null;
    if (o && o.n) {
      var fams = DRIFT_FAM.filter(function (f) { return o[f[0]]; }).sort(function (a, b) { return (o[b[0]] || 0) - (o[a[0]] || 0); });
      top = fams[0]; var prev = d.by[y - 1];
      var bar = '<div class="rf-ybar">' + DRIFT_FAM.filter(function (f) { return o[f[0]]; }).map(function (f) { return '<i style="flex:' + o[f[0]] + ';background:' + f[2] + '" title="' + E(f[1] + ' ' + pct(o[f[0]] / o.n)) + '"></i>'; }).join('') + '</div>';
      var leg = '<ul class="rf-yleg">' + fams.slice(0, 5).map(function (f) { var now = o[f[0]] / o.n, was = prev && prev.n ? (prev[f[0]] || 0) / prev.n : null, ch = was == null ? '' : Math.round((now - was) * 100); return '<li><i style="background:' + f[2] + '"></i>' + E(f[1]) + ' <b>' + pct(now) + '</b>' + (ch ? '<small>' + (ch > 0 ? '+' : '−') + Math.abs(ch) + ' on ' + (y - 1) + '</small>' : '') + '</li>'; }).join('') + '</ul>';
      out.genres = sec('The year in genres', bar + leg, 'what you added, by genre family') ;
    }
    /* playlists you were filling */
    if (LEDGER) {
      var c = {}; LEDGER.names.forEach(function (n) { var m = LEDGER.byName[n]; Object.keys(m).forEach(function (s) { if (String(m[s] || '').slice(0, 4) === String(y)) c[n] = (c[n] || 0) + 1; }); });
      var pl = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 12);
      if (pl.length) out.playlists = sec('The playlists you were filling', '<div class="rf-chips">' + pl.map(function (n) { return plChip(n, fmt(c[n])); }).join('') + '</div>', 'tracks added to each in ' + y);
    }
    /* records bought that year */
    var bought = [];
    if (BOUGHT) { var di = didIndex(); Object.keys(BOUGHT).forEach(function (did) { if (String(BOUGHT[did] || '').slice(0, 4) === String(y) && di[did]) bought.push([did, String(BOUGHT[did])]); }); }
    bought.sort(function (a, b) { return a[1] < b[1] ? -1 : 1; });
    var shelf = bought.filter(function (x) { return catalogued(x[1]); }); bought = bought.filter(function (x) { return !catalogued(x[1]); });
    function wallOf(list, verb) { return '<div class="rf-cwall">' + list.slice(0, 36).map(function (b) { var ts = didIndex()[b[0]].map(function (i) { return DATA[i]; }), t = ts[0]; return '<a href="#" class="rf-cw" data-go="record" data-v="' + E(recordId(t)) + '" title="' + E((t.al || t.t) + ' · ' + primary(t) + ' · ' + verb + ' ' + ym(+b[1].slice(0, 7).replace('-', ''))) + '">' + sleeve(ts, b[0], 120) + '<b>' + E(t.al || t.t) + '</b><span>' + E(primary(t)) + '</span></a>'; }).join('') + '</div>'; }
    if (bought.length) out.bought = '<div id="rf-sec-bought">' + sec('Records you bought', wallOf(bought, 'bought'), plural(bought.length, 'record') + ' into your collection in ' + y) + '</div>';
    if (shelf.length) out.bought += sec('Already on your shelf', wallOf(shelf, 'catalogued'), plural(shelf.length, 'record') + ' you catalogued on Discogs on ' + new Date(shelf[0][1].slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', bought before then');
    /* the standfirst: a claim, the track, one number, the cover */
    var cl = yearClaim(y), tt = (era.tracks || [])[0], yc = yearCover(y), bits = [];
    if (cl) bits.push(cl.long + '.');
    if (tt) bits.push(tidyT(tt.t) + ' was the track, ' + plural(tt.n, 'play') + '.');
    if (ea && ea.n) bits.push(fmt(ea.n) + ' added' + (bought.length ? ', ' + plural(bought.length, 'record') + ' bought' : '') + '.');
    if (yc) bits.push('Cover: ' + primary(DATA[yc.idx[0]]) + '’s ' + yc.al + '.');
    out.stand = bits.join(' ');
    var hb = [];
    if (cl) hb.push(link('drift', y, cl.long) + '.');
    if (tt) hb.push((tt.sid ? link('track', tt.sid, tidyT(tt.t)) : E(tidyT(tt.t))) + ' was the track, ' + E(plural(tt.n, 'play')) + '.');
    if (ea && ea.n) hb.push(E(fmt(ea.n)) + ' added' + (bought.length ? ', <a href="#" class="rf-l" data-jump="rf-sec-bought">' + E(plural(bought.length, 'record')) + ' bought</a>' : '') + '.');
    if (yc) { var c0 = DATA[yc.idx[0]]; hb.push('Cover: ' + link('artist', primary(c0)) + '’s ' + link('record', recordId(c0), yc.al) + '.'); }
    out.standHtml = hb.join(' ');
    var lines = [];
    if (cl) lines.push(cl.short);
    if (tt) lines.push('Track of the year: ' + tidyT(tt.t));
    if (bought.length) lines.push(plural(bought.length, 'record') + ' bought');
    else if (ea && ea.n) lines.push(fmt(ea.n) + ' tracks added');
    out.lines = lines; out.claim = cl;
    return out;
  }

  /* ---------- all issues: every listening year as a cover ---------- */
  function issuesPage() {
    var thisY = new Date().getFullYear(), ys = [];
    for (var y = thisY; y >= 2012; y--) ys.push(y);
    var usedArt = {};
    var tiles = ys.map(function (y) {
      var era = (window.ERASD || {})[String(y)] || {}, t0 = (era.tracks || []).map(function (x) { var i = sidIndex()[x.sid]; return i == null ? null : DATA[i]; }).filter(function (t) { return t && artFor([t], t.did); });
      var fresh = t0.filter(function (t) { return !usedArt[artFor([t], t.did)]; }); if (fresh.length) t0 = fresh.concat(t0.filter(function (t) { return fresh.indexOf(t) < 0; })); if (t0[0]) usedArt[artFor([t0[0]], t0[0].did)] = 1;
      var o = driftData().by[y], top = null;
      if (o && o.n) top = DRIFT_FAM.filter(function (f) { return o[f[0]]; }).sort(function (a, b) { return (o[b[0]] || 0) - (o[a[0]] || 0); })[0];
      var yc = yearCover(y), cover = yc ? '<span class="rf-iss-art" style="background-image:url(&quot;' + E(bigArt(yc) || artFor(yc.idx.map(function (i) { return DATA[i]; }), yc.did)) + '&quot;)"></span>' : t0.length ? '<span class="rf-iss-art" style="background-image:url(&quot;' + E(bigArt({ idx: [DATA.indexOf(t0[0])], did: t0[0].did }) || artFor([t0[0]], t0[0].did)) + '&quot;)"></span>' : '<span class="rf-iss-art is-none"></span>';
      var cl = yearClaim(y);
      return '<a href="#" class="rf-iss" data-go="lyear" data-v="' + y + '">' + cover + '<span class="rf-iss-meta"><span class="rf-iss-y">' + y + '</span><span class="rf-iss-k">Issue ' + (y - 2011) + '</span></span>' +
        (function () { var tt = (era.tracks || [])[0], ln = cl && cl.kind !== 'again' ? cl.short : tt ? tidyT(tt.t).replace(/\s*[\(\[](feat|ft|with)\.?\s[^\)\]]*[\)\]]/ig, '') + ', ' + plural(tt.n, 'play') : cl ? cl.short : ''; return ln ? '<span class="rf-iss-line">' + (top ? '<i style="background:' + top[2] + '"></i>' : '') + E(ln) + '</span>' : ''; })() +
        '<span class="rf-iss-t">' + (yc ? E(yc.al) + ' · ' + E(primary(DATA[yc.idx[0]])) : t0[0] ? E(t0[0].t) + ' · ' + E(primary(t0[0])) : '&nbsp;') + '</span></a>';
    }).join('');
    return '<span class="rf-issue-mark" hidden></span>' + head('Your years in music', 'All issues', plural(ys.length, 'issue') + dot() + ys[ys.length - 1] + '–' + ys[0] + dot() + 'each cover is a record from that year, the ones you bought on vinyl first', '') + '<div class="rf-issgrid">' + tiles + '</div>';
  }

  /* ---------- opening lines, written from the data ---------- */
  function standHtml(s, raw) { return s ? '<span class="rf-stand">' + (raw ? s : E(s)) + '</span><br>' : ''; }
  function ymLink(n) { n = +n; return n > 190000 ? link('lyear', Math.floor(n / 100), ym(n)) : ''; }
  function boughtOf(dids) { var out = []; if (!BOUGHT) return out; var seen = {}; dids.forEach(function (d) { d = String(d || ''); if (d && !seen[d] && BOUGHT[d]) { seen[d] = 1; out.push(String(BOUGHT[d])); } }); return out.sort(); }
  function artistStand(idxs) {
    var fp = Infinity, pc = 0, dids = []; (idxs || []).forEach(function (i) { var t = DATA[i]; if (t.fp && t.fp < fp) fp = t.fp; pc += t.pc || 0; if (t.did && t.vy) dids.push(t.did); });
    var b = boughtOf(dids), pk = peakOf(windows(idxs || [])), bits = [];
    if (fp < Infinity) bits.push('First played ' + ymLink(fp) + '.');
    var pkY = /^(\d{4})/.exec(String(pk || ''));
    if (pc) bits.push(E(plural(pc, 'play')) + (fp < Infinity ? ' since' : '') + (pk && pc > 5 ? ', loudest ' + (pkY ? link('lyear', pkY[1], pk) : E(pk)) : '') + '.');
    if (b.length) {
      var last = b[b.length - 1], lt = null; (idxs || []).forEach(function (i) { var t = DATA[i]; if (!lt && t.did && BOUGHT && String(BOUGHT[t.did]) === last) lt = t; });
      var when = ym(+last.slice(0, 7).replace('-', ''));
      bits.push((catalogued(last) ? 'On your shelf by ' + E(when) : (b.length === 1 ? 'Bought on vinyl' : 'Last record bought') + (lt && lt.al ? ': ' + link('record', recordId(lt), lt.al) + ', ' + E(when) : ' ' + E(when))) + '.');
    }
    return bits.join(' ');
  }
  function recordStand(recs, lines) {
    var dids = []; (recs || []).forEach(function (r) { if (r.did) dids.push(r.did); (r.idx || []).forEach(function (i) { if (DATA[i].did && DATA[i].vy) dids.push(DATA[i].did); }); });
    var b = boughtOf(dids), pc = (lines || []).reduce(function (s, l) { return s + (l.pc || 0); }, 0), bits = [];
    if (b.length) bits.push((catalogued(b[0]) ? 'On your shelf by ' : 'Bought ') + ymLink(+b[0].slice(0, 7).replace('-', '')) + '.');
    if (pc) {
      var top = (lines || []).slice().sort(function (a, b2) { return (b2.pc || 0) - (a.pc || 0); })[0];
      if (top && top.pc && lines.length > 1) {
        var tl = link('track', trackRef(top.t, top.i != null ? top.i : DATA.indexOf(top.t)), tidyT(top.t.t));
        bits.push(top.pc === pc ? 'Every play has been ' + tl + '.' : 'Most played: ' + tl + ', ' + top.pc + ' of ' + pc + '.');
      }
    }
    return bits.join(' ');
  }
  function trackStand(t, i) {
    var bits = [], p = plOf(t);
    function pl(x) { return link('playlist', x[0], x[0]) + ' (' + E(ymS(x[1])) + ')'; }
    if (p.length > 1) bits.push('On ' + E(plural(p.length, 'playlist')) + ', from ' + pl(p[0]) + ' to ' + pl(p[p.length - 1]) + '.');
    else if (p.length === 1) bits.push('On one playlist: ' + link('playlist', p[0][0], p[0][0]) + ', since ' + E(ymS(p[0][1])) + '.');
    var cr = (t.c || [])[0];
    if (cr && t.pc) { var rk = crateOrder(cr).played.indexOf(i) + 1; if (rk && rk <= 10) bits.push((rk === 1 ? 'Your most-played' : 'Your ' + ordinal(rk) + ' most-played') + ' in ' + link('cratepage', cr, cr) + '.'); }
    return bits.join(' ');
  }
  function labelStand(recs) {
    var dids = []; (recs || []).forEach(function (r) { if (r.did) dids.push(r.did); });
    var b = boughtOf(dids), bits = [];
    if (b.length) { var by = {}; b.filter(function (d) { return !catalogued(d); }).forEach(function (d) { var y = d.slice(0, 4); by[y] = (by[y] || 0) + 1; }); var top = Object.keys(by).sort(function (a, c) { return by[c] - by[a]; })[0]; bits.push(E(b.length + ' of these ' + plural((recs || []).length, 'record')) + (b.length === 1 ? ' is' : ' are') + ' on your shelf' + (top && by[top] > 2 ? ', most of them bought in ' + link('lyear', top, top) : '') + '.'); }
    return bits.join(' ');
  }

  /* ---------- the year's cover record: released that year, vinyl buys first ---------- */
  var YCOV = null, DIDAL = null;
  var COMPRE = /anthology|best of|greatest|compil|collection|presents|essential|selected|\b(19|20)\d\d\s*[-–]\s*(19|20)?\d\d\b|remaster|deluxe edition|reissue|anniversary/i;
  function didFits(did, al) {
    if (!DIDAL) { DIDAL = {}; DATA.forEach(function (t) { if (!t.did) return; var m = DIDAL[t.did] = DIDAL[t.did] || {}, k = normTitle(t.al); m[k] = (m[k] || 0) + 1; }); }
    var m = DIDAL[did]; if (!m) return false;
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; })[0] === normTitle(al);
  }
  function yearCover(y) {
    y = +y;
    if (!YCOV) {
      if (!NOTES || !BOUGHT) return null;
      var notes = (NOTES.raw && NOTES.raw.notes) || {}, recs = {};
      DATA.forEach(function (t, i) {
        var ry = yr(t), k = normTitle(t.al); if (ry < 2012 || !k) return;
        var key = ry + '|' + k, r = recs[key] = recs[key] || { y: ry, al: t.al, idx: [], pc: 0, did: null, b: null, orig: 0 };
        r.idx.push(i); r.pc += t.pc || 0;
        if (t.did && didFits(t.did, t.al)) {
          r.did = t.did; if (BOUGHT[t.did]) r.b = String(BOUGHT[t.did]);
          var n = notes['d' + t.did]; if (n) { var ys = [n.y, n.o && n.o.y].filter(Boolean); if (ys.length) r.orig = Math.min.apply(null, ys); }
        }
      });
      YCOV = {}; var best = {};
      Object.keys(recs).forEach(function (key) {
        var r = recs[key]; if (r.orig && r.orig < r.y - 1) return;
        if (!artFor(r.idx.map(function (i) { return DATA[i]; }), r.did)) return;
        var s = r.pc + (r.idx.length >= 3 ? 10 : 0);
        if (r.b && +r.b.slice(0, 4) >= r.y) s = s * 2 + 40;
        if (COMPRE.test(r.al)) s *= 0.3;
        if (r.idx.length < 2) s *= 0.5;
        if (!best[r.y] || s > best[r.y]) { best[r.y] = s; YCOV[r.y] = r; }
      });
    }
    return YCOV[y] || null;
  }
  function coverMosaic(yc, tops) {
    if (!yc) return art4(tops);
    var lead = sleeve(yc.idx.map(function (i) { return DATA[i]; }), yc.did, 48), al = normTitle(yc.al);
    var seenA = {}; seenA[al] = 1;
    var rest = tops.filter(function (x) { var k = normTitle(DATA[x.i].al) || ('t' + x.i); if (seenA[k] || !artFor([DATA[x.i]])) return false; seenA[k] = 1; return true; }).slice(0, 3);
    return rest.length === 3 ? '<div class="rf-mosaic">' + lead + rest.map(function (x) { return sleeve([DATA[x.i]], DATA[x.i].did, 48); }).join('') + '</div>' : '<div class="rf-mosaic is-one">' + lead + '</div>';
  }
  function tidyT(s) { s = String(s || '').replace(/\s+-\s+.*$/, ''); return s.replace(/\s*\(([^)]{18,})\)/g, '').trim() || String(s); }
  function crateStand(played, newest) {
    var bits = [], ti = played[0], ni = newest[0], t = ti != null ? DATA[ti] : null, n = ni != null ? DATA[ni] : null;
    if (t) bits.push('Most played: ' + link('track', trackRef(t, ti), tidyT(t.t)) + ' by ' + link('artist', primary(t)) + ', ' + E(plural(t.pc, 'play')) + '.');
    if (n && n.da) bits.push('Latest in: ' + link('track', trackRef(n, ni), tidyT(n.t)) + ' by ' + link('artist', primary(n)) + ', ' + ymLink(n.da) + '.');
    return bits.join(' ');
  }

  /* ---------- motion: the sleeve you click grows into the page ---------- */
  var lastTap = null, lastTapAt = 0;
  function findArt(t) {
    if (!t || !t.closest) return null;
    var SEL = 'img, .rf-sl, .rf-th, .rf-iss-art, [style*="background-image"]';
    var scopes = [t.closest('[data-go], a, button'), t.closest('tr, li, .rf-rec, .rf-cw, .rf-iss')];
    for (var k = 0; k < scopes.length; k++) {
      var sc = scopes[k]; if (!sc) continue;
      var a = sc.matches(SEL) ? sc : sc.querySelector(SEL);
      if (a) { var r = a.getBoundingClientRect(); if (r.width >= 24 && r.height >= 24 && r.bottom > 0 && r.top < innerHeight) return { el: a, r: r, bg: a.tagName === 'IMG' ? 'url("' + a.currentSrc + '")' : getComputedStyle(a).backgroundImage }; }
    }
    return null;
  }
  document.addEventListener('click', function (ev) { lastTap = findArt(ev.target); lastTapAt = Date.now(); }, true);
  function tapArt() {
    if (!lastTap || Date.now() - lastTapAt > 600) return null;
    if (lastTap.el.isConnected && lastTap.el.getBoundingClientRect().width >= 24) return lastTap.el;
    /* the list re-drew under the click (artist names filter it): stand a copy of the sleeve where it was */
    if (!lastTap.bg || lastTap.bg === 'none') return null;
    var g = document.createElement('div'), r = lastTap.r;
    g.className = 'rf-vt-ghost';
    g.style.cssText = 'position:fixed;z-index:1400;pointer-events:none;border-radius:3px;background:' + lastTap.bg + ' center/cover no-repeat;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    document.body.appendChild(g);
    return g;
  }
  function openAndRender(e) {
    var src = tapArt(), calm = false;
    try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (er) {}
    var ghost = src && src.classList.contains('rf-vt-ghost');
    if (!src || !NOTES || !BOUGHT || calm || !document.startViewTransition) { if (ghost) src.remove(); open(); render(e); return; }
    var de = document.documentElement, lead = null;
    src.style.viewTransitionName = 'rf-lead'; de.classList.add('rf-vt');
    var vt;
    try {
      vt = document.startViewTransition(function () {
        src.style.viewTransitionName = ''; if (ghost) src.remove();
        open();
        return Promise.race([render(e), new Promise(function (r) { setTimeout(r, 700); })]).then(function () {
          lead = $('.rf-h .rf-isc-img', roomBody) || $('.rf-h .rf-mosaic > :first-child', roomBody);
          if (lead) lead.style.viewTransitionName = 'rf-lead';
        });
      });
    } catch (er) { src.style.viewTransitionName = ''; if (ghost) src.remove(); de.classList.remove('rf-vt'); open(); render(e); return; }
    vt.finished.catch(function () {}).then(function () { de.classList.remove('rf-vt'); src.style.viewTransitionName = ''; if (lead) lead.style.viewTransitionName = ''; });
  }
  /* on wide screens, fetch the sleeve notes once things are idle, so the first click can move too */
  if (!phone()) setTimeout(function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(function () { loadNotes(); loadBought(); }); }, 2500);

  /* ---------- build a night: a set for an event, in timed parts ---------- */
  /* part: [title, share of the night, vibes, [bpm lo, hi], crates, direction] */
  var NIGHT_EV = {
    birthday: { n: 'Birthday', start: 19, hours: 4, parts: [
      ['Arrivals', .25, ['Deep & Mellow', 'Soulful', 'Instrumental Journey', 'Sunshine'], [80, 110], ['Jazz', 'Brazilian', 'Soul & R&B'], 'up'],
      ['Warming up', .25, ['Sunshine', 'Feel Good', 'Groover', 'Soulful'], [98, 116], ['Funk', 'Brazilian', 'Soul & R&B', 'Disco & Boogie', 'Jazz'], 'up'],
      ['Dancing', .35, ['Groover', 'Peak Time', 'Feel Good'], [112, 126], ['Disco & Boogie', 'House', 'Funk', 'Afro & World'], 'up'],
      ['Last orders', .15, ['Feel Good', 'Sunshine', 'Soulful'], [100, 120], ['Disco & Boogie', 'Soul & R&B', 'House', 'Electronic'], 'down']] },
    dinner: { n: 'Dinner party', start: 19, hours: 4, parts: [
      ['Arrivals', .25, ['Sunshine', 'Soulful', 'Chill', 'Feel Good'], [85, 110], ['Jazz', 'Soul & R&B', 'Brazilian', 'Funk'], 'up'],
      ['Dinner', .4, ['Deep & Mellow', 'Soulful', 'Instrumental Journey', 'Chill'], [70, 105], ['Jazz', 'Soul & R&B', 'Brazilian', 'Afro & World'], 'flat'],
      ['After dinner', .35, ['Feel Good', 'Groover', 'Soulful', 'Sunshine'], [100, 122], ['Disco & Boogie', 'Funk', 'Soul & R&B', 'Brazilian', 'House'], 'up']] },
    party: { n: 'House party', start: 20, hours: 5, parts: [
      ['Arrivals', .2, ['Feel Good', 'Sunshine', 'Soulful', 'Groover'], [92, 112], ['Soul & R&B', 'Funk', 'Disco & Boogie', 'Hip Hop', 'Brazilian'], 'up'],
      ['Warming up', .25, ['Groover', 'Feel Good', 'Sunshine'], [106, 120], ['Disco & Boogie', 'Funk', 'Soul & R&B', 'House', 'Afro & World'], 'up'],
      ['Dancing', .4, ['Peak Time', 'Groover', 'Feel Good'], [116, 128], ['Disco & Boogie', 'House', 'Electronic', 'Funk', 'Afro & World'], 'up'],
      ['Last orders', .15, ['Feel Good', 'Soulful', 'Sunshine'], [98, 118], ['Soul & R&B', 'Disco & Boogie', 'Funk', 'Indie & Rock'], 'down']] },
    wedding: { n: 'Wedding', start: 15, hours: 6, parts: [
      ['Drinks', .2, ['Sunshine', 'Soulful', 'Feel Good', 'Chill'], [88, 112], ['Soul & R&B', 'Jazz', 'Brazilian', 'Funk'], 'up'],
      ['Dinner', .25, ['Deep & Mellow', 'Soulful', 'Instrumental Journey'], [72, 105], ['Jazz', 'Soul & R&B', 'Brazilian'], 'flat'],
      ['Dancefloor', .45, ['Feel Good', 'Peak Time', 'Groover'], [110, 128], ['Disco & Boogie', 'Soul & R&B', 'Funk', 'House', 'Indie & Rock', 'Hip Hop'], 'up'],
      ['Carriages', .1, ['Soulful', 'Feel Good', 'Sunshine'], [92, 116], ['Soul & R&B', 'Disco & Boogie', 'Indie & Rock'], 'down']] },
    bbq: { n: 'Garden or BBQ', start: 14, hours: 5, parts: [
      ['Afternoon', .4, ['Sunshine', 'Feel Good', 'Chill'], [88, 112], ['Brazilian', 'Soul & R&B', 'Reggae & Dub', 'Funk', 'Afro & World'], 'up'],
      ['Golden hour', .35, ['Sunshine', 'Groover', 'Soulful'], [98, 118], ['Disco & Boogie', 'Brazilian', 'Funk', 'Afro & World', 'Soul & R&B'], 'up'],
      ['Evening', .25, ['Groover', 'Feel Good', 'Peak Time'], [108, 124], ['Disco & Boogie', 'House', 'Funk', 'Afro & World'], 'up']] },
    lunch: { n: 'Long lunch', start: 12, hours: 3, parts: [
      ['Coming in', .3, ['Chill', 'Deep & Mellow', 'Sunshine'], [70, 100], ['Jazz', 'Brazilian', 'Soul & R&B', 'Downtempo'], 'up'],
      ['At the table', .4, ['Soulful', 'Deep & Mellow', 'Instrumental Journey'], [72, 105], ['Jazz', 'Soul & R&B', 'Brazilian', 'Afro & World'], 'flat'],
      ['Afternoon', .3, ['Sunshine', 'Feel Good', 'Soulful'], [88, 112], ['Soul & R&B', 'Funk', 'Brazilian', 'Disco & Boogie'], 'up']] },
    late: { n: 'After midnight', start: 23, hours: 3, parts: [
      ['Late', .3, ['Groover', 'Deep & Mellow', 'Dark & Moody'], [110, 122], ['House', 'Electronic', 'Disco & Boogie'], 'up'],
      ['Deep', .45, ['Dark & Moody', 'Peak Time', 'Groover'], [118, 128], ['House', 'Electronic', 'Disco & Boogie', 'Afro & World'], 'up'],
      ['Comedown', .25, ['Ambient', 'Deep & Mellow', 'Chill'], [80, 112], ['Downtempo', 'Electronic', 'Jazz'], 'down']] }
  };
  var NIGHT_ORDER = ['birthday', 'dinner', 'party', 'wedding', 'bbq', 'lunch', 'late'];
  var NIGHT_STYLES = ['Jazz', 'Soul & R&B', 'Funk', 'Disco & Boogie', 'House', 'Brazilian', 'Afro & World', 'Hip Hop', 'Indie & Rock', 'Electronic', 'Downtempo', 'Reggae & Dub'];
  var NIGHT = null;
  try { NIGHT = JSON.parse(localStorage.getItem('rf_night') || 'null'); } catch (e) {}
  function nightSave() { try { localStorage.setItem('rf_night', JSON.stringify(NIGHT)); } catch (e) {} }
  function nightBrief() { if (!NIGHT || !NIGHT.b) NIGHT = { b: { name: '', ev: 'birthday', start: 19, hours: 4, energy: 'balanced', styles: [], vinyl: false }, parts: null, built: null }; return NIGHT.b; }
  function clock(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? 'am' : 'pm', h12 = h % 12 || 12; return h12 + (mm ? ':' + String(mm).padStart(2, '0') : '') + ap; }
  function tMin(t) { return t && t.duration ? t.duration / 60000 : 5.2; }
  function partMeta(p, b) {
    var sh = b.energy === 'mellow' ? -6 : b.energy === 'lively' ? 5 : 0, vibes = p[2].slice();
    if (b.energy === 'mellow') vibes = vibes.concat(['Deep & Mellow', 'Chill']);
    if (b.energy === 'lively') vibes = vibes.concat(['Groover', 'Peak Time']);
    var cr = p[4]; if (b.styles && b.styles.length) { var both = cr.filter(function (c) { return b.styles.indexOf(c) >= 0; }); cr = both.length ? both : b.styles.slice(); }
    return { title: p[0], share: p[1], vibes: vibes, bpm: [p[3][0] + sh, p[3][1] + sh], crates: cr, dir: p[5], sids: [] };
  }
  function nightPool(m, b, usedA, usedS, w) {
    var lo = m.bpm[0] - w * 8, hi = m.bpm[1] + w * 8;
    return DATA.filter(function (t) {
      if (!isSp(t) || usedS[t.sid] || usedA[primary(t).toLowerCase()]) return false;
      if (b.vinyl && !t.vy) return false;
      if (!(t.c || []).some(function (c) { return m.crates.indexOf(c) >= 0; })) return false;
      if (w < 2 && m.vibes.indexOf(t.vb) < 0) return false;
      if (t.tp > 0) { if (t.tp < lo || t.tp > hi) return false; } else if (w < 1) return false;
      return true;
    });
  }
  function nightWeight(t) { var s = (t.n || 0) * 3 + Math.sqrt(t.pc || 0) * 2 + 0.5; return Math.pow(s, 1.5); }
  function pickFrom(m, b, usedA, usedS, n) {
    var pool = [];
    for (var w = 0; w < 4; w++) { pool = nightPool(m, b, usedA, usedS, w); if (pool.length >= n * 3) break; }
    var out = [], seen = {};
    while (out.length < n && pool.length) {
      var tot = 0, ws = pool.map(function (t) { var x = nightWeight(t); tot += x; return x; }), r = Math.random() * tot, k = pool.length - 1;
      for (var i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) { k = i; break; } }
      var t = pool.splice(k, 1)[0], a = primary(t).toLowerCase(); if (seen[a]) continue; seen[a] = 1; out.push(t);
    }
    return out;
  }
  function orderPart(ts, dir) {
    var known = ts.filter(function (t) { return t.tp > 0; }), avg = known.length ? known.reduce(function (s, t) { return s + t.tp; }, 0) / known.length : 110;
    function B(t) { return t.tp > 0 ? t.tp : avg; }
    ts.sort(function (a, b) { return B(a) - B(b); }); if (dir === 'down') ts.reverse();
    if (dir === 'flat' && ts.length > 4) { var lo = ts.filter(function (t, i) { return i % 2 === 0; }), hi = ts.filter(function (t, i) { return i % 2 === 1; }).reverse(); ts = lo.concat(hi); }
    return ts;
  }
  function usedExcept(pk, sk) {
    var A = {}, S = {};
    (NIGHT.parts || []).forEach(function (p, i) { p.sids.forEach(function (s, j) { if (i === pk && (sk == null || j === sk)) return; var x = sidIndex()[s]; if (x == null) return; S[s] = 1; A[primary(DATA[x]).toLowerCase()] = 1; }); });
    return { A: A, S: S };
  }
  function buildNight() {
    var b = nightBrief(), ev = NIGHT_EV[b.ev] || NIGHT_EV.birthday, A = {}, S = {};
    NIGHT.parts = ev.parts.map(function (p) {
      var m = partMeta(p, b), n = Math.max(3, Math.round(b.hours * 60 * p[1] / 5.2));
      var ts = orderPart(pickFrom(m, b, A, S, n), m.dir);
      ts.forEach(function (t) { A[primary(t).toLowerCase()] = 1; S[t.sid] = 1; });
      m.sids = ts.map(function (t) { return t.sid; }); return m;
    });
    NIGHT.built = JSON.parse(JSON.stringify(b)); NIGHT.at = Date.now(); nightSave();
  }
  function redoPart(k) {
    var p = NIGHT.parts[k], u = usedExcept(k), n = Math.max(3, p.sids.length);
    p.sids = orderPart(pickFrom(p, NIGHT.built, u.A, u.S, n), p.dir).map(function (t) { return t.sid; }); nightSave();
  }
  function swapTrack(k, j) {
    var p = NIGHT.parts[k], u = usedExcept(k, j); p.sids.forEach(function (s) { u.S[s] = 1; });
    var t = pickFrom(p, NIGHT.built, u.A, u.S, 1)[0]; if (!t) { toast('Nothing else fits this part'); return; }
    p.sids[j] = t.sid; nightSave();
  }
  function nightTracks() { var out = []; (NIGHT && NIGHT.parts || []).forEach(function (p) { p.sids.forEach(function (s) { var i = sidIndex()[s]; if (i != null) out.push(DATA[i]); }); }); return out; }
  function nightTimes() {
    var b = NIGHT.built, at = b.start * 60, out = [];
    NIGHT.parts.forEach(function (p) { out.push(at); p.sids.forEach(function (s) { var i = sidIndex()[s]; at += tMin(i == null ? null : DATA[i]); }); });
    out.push(at); return out;
  }
  function nightEncode() {
    var o = { b: NIGHT.built, p: NIGHT.parts.map(function (p) { return [p.title, p.sids.join(',')]; }) };
    return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function nightDecode(s) {
    try {
      var o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))), b = o.b, ev = NIGHT_EV[b.ev] || NIGHT_EV.birthday;
      var parts = o.p.map(function (x) { var tp = ev.parts.filter(function (p) { return p[0] === x[0]; })[0], m = tp ? partMeta(tp, b) : { title: x[0], vibes: [], bpm: [90, 122], crates: NIGHT_STYLES.slice(), dir: 'up' }; m.sids = String(x[1] || '').split(',').filter(Boolean); return m; });
      return { b: JSON.parse(JSON.stringify(b)), built: b, parts: parts, at: Date.now() };
    } catch (e) { return null; }
  }
  function nightText() {
    var b = NIGHT.built, tm = nightTimes(), lines = [(b.name || NIGHT_EV[b.ev].n) + ' · ' + clock(tm[0]) + '–' + clock(tm[tm.length - 1])];
    NIGHT.parts.forEach(function (p, k) {
      lines.push('', clock(tm[k]) + ' ' + p.title);
      p.sids.forEach(function (s, j) { var i = sidIndex()[s]; if (i == null) return; var t = DATA[i]; lines.push(String(j + 1).padStart(2, '0') + '. ' + primary(t) + ' – ' + t.t + '\n    https://open.spotify.com/track/' + t.sid); });
    });
    return lines.join('\n');
  }
  function copyText(txt, msg) {
    var done = function () { toast(msg); };
    var legacy = function () { var ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;top:-999px;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy blocked'); } ta.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
  }
  function nightChip(kind, val, text, on) { return '<button type="button" class="rf-chip rf-nchip' + (on ? ' is-on' : '') + '" data-nt="' + kind + '" data-v="' + E(String(val)) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + text + '</button>'; }
  function nightShape(b) {
    var ev = NIGHT_EV[b.ev] || NIGHT_EV.birthday, at = b.start * 60;
    return ev.parts.map(function (p) { var s = clock(at) + ' ' + p[0].toLowerCase(); at += b.hours * 60 * p[1]; return s; }).join(' · ') + ' · ends ' + clock(b.start * 60 + b.hours * 60);
  }
  function nightPage(v) {
    if (v && v.indexOf('s.') === 0) { var got = nightDecode(v.slice(2)); if (got) { NIGHT = got; nightSave(); } if (current && current.t === 'night') { current.v = 'mine'; setTimeout(function () { fixUrl(); paintCrumbs(); }, 0); } }
    var b = nightBrief(), built = !!(NIGHT.parts && NIGHT.built), ev = NIGHT_EV[b.ev] || NIGHT_EV.birthday;
    var form = '<div class="rf-nb">' +
      '<label class="rf-nb-row"><span>Name it</span><input type="text" class="rf-nb-name" maxlength="60" value="' + E(b.name || '') + '" placeholder="Charlie’s 40th"></label>' +
      '<div class="rf-nb-row"><span>The night</span><div class="rf-chips">' + NIGHT_ORDER.map(function (k) { return nightChip('ev', k, E(NIGHT_EV[k].n), b.ev === k); }).join('') + '</div></div>' +
      '<div class="rf-nb-row"><span>Starts</span><div class="rf-chips">' + [12, 14, 16, 18, 19, 20, 21, 22, 23].map(function (h) { return nightChip('start', h, clock(h * 60), b.start === h); }).join('') + '</div></div>' +
      '<div class="rf-nb-row"><span>How long</span><div class="rf-chips">' + [1, 2, 3, 4, 5, 6].map(function (h) { return nightChip('hours', h, h + (h === 1 ? ' hour' : ' hours'), b.hours === h); }).join('') + '</div></div>' +
      '<div class="rf-nb-row"><span>Mood</span><div class="rf-chips">' + [['mellow', 'Mellower'], ['balanced', 'As it comes'], ['lively', 'Livelier']].map(function (m) { return nightChip('energy', m[0], m[1], b.energy === m[0]); }).join('') + '</div></div>' +
      '<div class="rf-nb-row"><span>Styles</span><div class="rf-chips">' + NIGHT_STYLES.map(function (c) { return nightChip('style', c, '<i style="background:' + E(crateColor({ c: [c] })) + '"></i>' + E(c), b.styles.indexOf(c) >= 0); }).join('') + nightChip('vinyl', 1, 'From my vinyl', !!b.vinyl) + '</div></div>' +
      '<div class="rf-nb-go"><button type="button" class="rf-btn rf-nb-build" data-nt="build">' + (built ? 'Build it again' : 'Build the night') + '</button><small>' + E(nightShape(b)) + (b.styles.length ? '' : ' · styles follow the night unless you pick some') + '</small></div>' +
      '</div>';
    if (!built) {
      return head('A set for an event', b.name || 'Build a night', 'Say what the night is, when it starts and how long it runs. It builds the set in parts from your own playlists, one track per artist, and you can swap, cut, redo, keep, save or share any of it.', '', '', '') + sec('The brief', form);
    }
    var B = NIGHT.built, tm = nightTimes(), all = nightTracks(), q = all.map(function (t) { return t.sid; });
    var bpms = all.filter(function (t) { return t.tp > 0; }).map(function (t) { return Math.round(t.tp); });
    var mins = tm[tm.length - 1] - tm[0], hh = Math.floor(mins / 60), mm = Math.round(mins % 60);
    var facts = [clock(tm[0]) + '–' + clock(tm[tm.length - 1]), hh + 'h ' + String(mm).padStart(2, '0') + 'm', plural(all.length, 'track')];
    if (bpms.length) facts.push(Math.min.apply(null, bpms) + '–' + Math.max.apply(null, bpms) + ' BPM');
    facts.push('one track per artist');
    var canSave = (typeof spToken !== 'undefined' && !!spToken) || body.classList.contains('owner');
    var actions = (q.length ? '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="0">' + SVG.play + 'Play the night<small>' + q.length + '</small></button>' : '') +
      (canSave ? '<button type="button" class="rf-btn" data-nt="spotify">Save to Spotify</button>' : '') +
      '<button type="button" class="rf-btn" data-nt="keep">Keep</button><button type="button" class="rf-btn" data-nt="share">Share link</button><button type="button" class="rf-btn" data-nt="copy">Copy tracklist</button>';
    var leads = NIGHT.parts.map(function (p) { var i = sidIndex()[p.sids[0]]; return i == null ? null : DATA[i]; }).filter(Boolean);
    while (leads.length < 4 && all.length > leads.length) { var nx = all.filter(function (t) { return leads.indexOf(t) < 0; })[0]; if (!nx) break; leads.push(nx); }
    var art = leads.length >= 4 ? '<div class="rf-mosaic">' + leads.slice(0, 4).map(function (t) { return sleeve([t], t.did, 48); }).join('') + '</div>' : '';
    var out = head('Build a night · ' + (NIGHT_EV[B.ev] || NIGHT_EV.birthday).n, B.name || ((NIGHT_EV[B.ev] || NIGHT_EV.birthday).n + ', ' + clock(tm[0]) + ' to ' + clock(Math.round(tm[tm.length - 1] / 15) * 15)), facts.join(dot()), actions, art, '');
    var n0 = 0;
    NIGHT.parts.forEach(function (p, k) {
      var rows = p.sids.map(function (s, j) {
        var i = sidIndex()[s]; if (i == null) return '';
        var t = DATA[i], qi = q.indexOf(s), meta = [t.tp > 0 ? bpmTxt(t) + ' BPM' : '', yr(t) || '', t.vb || ''].filter(Boolean).join(' · ');
        return '<li class="rf-dayrow rf-dayrow2 rf-nrow" data-sid="' + s + '"><span class="rf-nnum">' + String(n0 + j + 1).padStart(2, '0') + '</span>' + sleeve([t], t.did, 44) +
          '<span class="rf-dayt"><a href="#" class="rf-l" data-go="track" data-v="' + E(trackRef(t, i)) + '">' + E(t.t) + '</a><span>' + names(t.a).slice(0, 2).map(function (n) { return link('artist', n); }).join(', ') + '</span><small>' + E(meta) + '</small></span>' +
          '<span class="rf-nctl"><button type="button" class="rf-nbtn" data-nt="swap" data-p="' + k + '" data-j="' + j + '" title="Swap for another" aria-label="Swap ' + E(t.t) + '">↻</button><button type="button" class="rf-nbtn" data-nt="cut" data-p="' + k + '" data-j="' + j + '" title="Take it out" aria-label="Remove ' + E(t.t) + '">✕</button></span>' +
          '<button type="button" class="rf-recplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(t.t) + '">' + SVG.play + '</button></li>';
      }).join('');
      n0 += p.sids.length;
      var pm = Math.round(tm[k + 1] - tm[k]);
      var bar = '<div class="rf-npbar"><span>' + E(p.vibes.slice(0, 3).join(', ').toLowerCase()) + ' · ' + p.bpm[0] + '–' + p.bpm[1] + ' BPM · ' + E(p.crates.slice(0, 4).join(', ')) + '</span><button type="button" class="rf-btn" data-nt="redo" data-p="' + k + '">Redo this part</button></div>';
      out += sec(clock(Math.round(tm[k] / 5) * 5) + ' · ' + p.title, bar + '<ol class="rf-daylist rf-nlist">' + rows + '</ol>', plural(p.sids.length, 'track') + ', about ' + (pm >= 60 ? Math.floor(pm / 60) + 'h ' + String(pm % 60).padStart(2, '0') + 'm' : pm + ' min'), 'rf-npart');
    });
    out += sec('The brief', form, 'change anything, then build it again');
    return out;
  }
  function nightRepaint() {
    if (!current || current.t !== 'night') return;
    var st = roomBody.scrollTop; roomBody.innerHTML = nightPage('mine'); roomBody.scrollTop = st;
    markPlaying(); paintCrumbs(); fitHead();
  }
  room.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-nt]'); if (!el || !current || current.t !== 'night') return;
    e.preventDefault(); e.stopPropagation();
    var k = el.dataset.nt, v = el.dataset.v, b = nightBrief();
    if (k === 'ev') { b.ev = v; b.start = NIGHT_EV[v].start; b.hours = NIGHT_EV[v].hours; }
    else if (k === 'start') b.start = +v;
    else if (k === 'hours') b.hours = +v;
    else if (k === 'energy') b.energy = v;
    else if (k === 'style') { var at = b.styles.indexOf(v); if (at >= 0) b.styles.splice(at, 1); else b.styles.push(v); }
    else if (k === 'vinyl') b.vinyl = !b.vinyl;
    else if (k === 'build') { var nm = $('.rf-nb-name', roomBody); if (nm) b.name = nm.value.trim(); buildNight(); nightRepaint(); roomBody.scrollTop = 0; toast('Built: ' + plural(nightTracks().length, 'track')); return; }
    else if (k === 'redo') { redoPart(+el.dataset.p); }
    else if (k === 'swap') { swapTrack(+el.dataset.p, +el.dataset.j); }
    else if (k === 'cut') { NIGHT.parts[+el.dataset.p].sids.splice(+el.dataset.j, 1); nightSave(); }
    else if (k === 'copy') { copyText(nightText(), 'Tracklist and Spotify links copied'); return; }
    else if (k === 'share') { copyText(location.origin + location.pathname + '?view=records#room=night:' + encodeURIComponent('s.' + nightEncode()), 'Link copied: it opens this night for anyone'); return; }
    else if (k === 'keep') { if (window.MusicHome && MusicHome.keep) MusicHome.keep(NIGHT.built.name || NIGHT_EV[NIGHT.built.ev].n, nightTracks(), 'night:' + (NIGHT.built.name || NIGHT.built.ev)); return; }
    else if (k === 'spotify') { if (typeof _doSpotifySave === 'function') _doSpotifySave(nightTracks(), (NIGHT.built.name || NIGHT_EV[NIGHT.built.ev].n) + ' — built in the archive', el); return; }
    nightSave(); nightRepaint();
  });
  room.addEventListener('input', function (e) { if (e.target.classList && e.target.classList.contains('rf-nb-name')) { nightBrief().name = e.target.value.slice(0, 60); nightSave(); } });
  room.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('rf-nb-name')) { e.preventDefault(); var bb = $('[data-nt="build"]', roomBody); if (bb) bb.click(); } });
  function mountNight() {
    var d = document.getElementById('btn-dealer');
    if (d && !document.getElementById('btn-night')) { var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'cc-quick-btn'; bt.id = 'btn-night'; bt.textContent = 'Build a night'; bt.addEventListener('click', function () { go('night', 'mine'); }); d.parentNode.insertBefore(bt, d.nextSibling); }
    var bn = document.getElementById('btn-night');
    if (bn && !document.getElementById('btn-years')) {
      var by = document.createElement('button'); by.type = 'button'; by.className = 'cc-quick-btn'; by.id = 'btn-years'; by.textContent = 'Your years'; by.addEventListener('click', function () { go('issues', 'all'); });
      var bc = document.createElement('button'); bc.type = 'button'; bc.className = 'cc-quick-btn'; bc.id = 'btn-contents'; bc.textContent = 'Contents'; bc.addEventListener('click', function () { go('contents', 'all'); });
      var bf = document.createElement('button'); bf.type = 'button'; bf.className = 'cc-quick-btn'; bf.id = 'btn-flip'; bf.textContent = 'Flip the crate'; bf.addEventListener('click', function () { go('flip', 'all'); });
      bn.parentNode.insertBefore(by, bn.nextSibling); by.parentNode.insertBefore(bc, by.nextSibling); bc.parentNode.insertBefore(bf, bc.nextSibling);
    }
  }
  mountNight(); setTimeout(mountNight, 1200);

  /* ---------- on his own devices, Discover talks to him ---------- */
  function ownerVoice() {
    if (!body.classList.contains('owner')) return;
    $$('.gh-shelf-note').forEach(function (n) {
      if (n.dataset.rfv) return; n.dataset.rfv = '1';
      n.innerHTML = n.innerHTML.replace(/straight into Ben(’|&rsquo;|')s crates/, 'straight into your crates').replace(/\bBen has\b/g, 'you’ve').replace(/\bBen played\b/g, 'you played').replace(/\bBen(’|&rsquo;|')s\b/g, 'your');
    });
  }
  ownerVoice(); setTimeout(ownerVoice, 1500); setTimeout(ownerVoice, 4000);
  function ownedRec(recs) {
    for (var i = 0; i < (recs || []).length; i++) {
      var r = recs[i], d = r && r.did && String(r.did);
      if (d && ((BOUGHT && BOUGHT[d]) || (NOTES && NOTES.raw && NOTES.raw.notes && (NOTES.raw.notes['d' + d] || {}).k === 'owned'))) return r;
    }
    return null;
  }

  /* ---------- issues as covers ---------- */
  var CATDAY = null;
  function catalogued(d) {
    if (!CATDAY) { if (!BOUGHT) return false; CATDAY = {}; var c = {}; Object.keys(BOUGHT).forEach(function (k) { var x = String(BOUGHT[k]).slice(0, 10); c[x] = (c[x] || 0) + 1; }); Object.keys(c).forEach(function (x) { if (c[x] >= 15) CATDAY[x] = 1; }); }
    return !!CATDAY[String(d || '').slice(0, 10)];
  }
  var FAMS = { jazz: 'jazz', soul: 'soul', dance: 'house', world: 'world', electronic: 'electronic', indie: 'indie', brazil: 'Brazil', hiphop: 'hip hop' };
  function capF(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function yearClaim(y) {
    var d = driftData(), o = d.by[y], p = d.by[y - 1]; if (!o || !o.n) return null;
    function sh(x, f) { return x && x.n ? (x[f] || 0) / x.n : 0; }
    var fams = DRIFT_FAM.filter(function (f) { return FAMS[f[0]]; }), nm = function (f) { return FAMS[f[0]]; };
    function topOf(x) { return fams.slice().sort(function (a, b) { return sh(x, b[0]) - sh(x, a[0]); })[0]; }
    var top = topOf(o);
    if (!p || !p.n) return { long: 'Where it starts: mostly ' + nm(top) + ', ' + pct(sh(o, top[0])) + ' of what you added', short: 'Where it starts: ' + nm(top), kind: 'start' };
    var ptop = topOf(p);
    if (ptop[0] !== top[0]) return { long: 'The year ' + nm(top) + ' overtook ' + nm(ptop), short: capF(nm(top)) + ' overtakes ' + nm(ptop), kind: 'over' };
    var later = d.years.filter(function (z) { return z > y && z <= new Date().getFullYear(); });
    for (var i = 0; i < fams.length; i++) {
      var f = fams[i];
      if (sh(o, f[0]) >= 0.15 && later.length >= 2 && later.every(function (z) { return sh(d.by[z], f[0]) < 0.15; }) && sh(p, f[0]) >= 0.15)
        return { long: capF(nm(f)) + '’s last big year: ' + pct(sh(o, f[0])) + ' of what you added', short: capF(nm(f)) + '’s last big year', kind: 'last' };
    }
    var rise = fams.map(function (f) { return [f, sh(o, f[0]) - sh(p, f[0])]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
    if (rise && rise[1] >= 0.06) {
      var rf = rise[0], pts = Math.round(rise[1] * 100);
      if (sh(p, rf[0]) < 0.05) return { long: 'The year ' + nm(rf) + ' arrived: ' + pct(sh(o, rf[0])) + ' of what you added', short: capF(nm(rf)) + ' arrives', kind: 'arrive' };
      return { long: capF(nm(rf)) + ' up ' + pts + ' points, to ' + pct(sh(o, rf[0])) + ' of what you added', short: capF(nm(rf)) + ' up ' + pts + ' points', kind: 'rise' };
    }
    var best = d.years.filter(function (z) { return z <= new Date().getFullYear(); }).every(function (z) { return z === y || sh(d.by[z], top[0]) <= sh(o, top[0]); });
    if (best) return { long: capF(nm(top)) + ' at its peak: ' + pct(sh(o, top[0])) + ' of what you added', short: capF(nm(top)) + ' at its peak, ' + pct(sh(o, top[0])), kind: 'peak' };
    return { long: capF(nm(top)) + ' again: ' + pct(sh(o, top[0])) + ' of what you added', short: capF(nm(top)) + ' again, ' + pct(sh(o, top[0])), kind: 'again' };
  }
  function issueCover(y, iss, tops) {
    var yc = yearCover(y); if (!yc) return coverMosaic(null, tops);
    var t0 = DATA[yc.idx[0]], img = bigArt(yc) || artFor(yc.idx.map(function (i) { return DATA[i]; }), yc.did);
    return '<div class="rf-mosaic is-one rf-isscover" data-go="sleeve" data-v="' + E(recordId(t0)) + '" title="' + E('Sleeve notes: ' + yc.al) + '"><div class="rf-isc"><div class="rf-isc-head"><span class="rf-isc-y" aria-hidden="true">' + y + '</span><span class="rf-isc-strap">Issue ' + (y - 2011) + '<br>Your year in music</span></div>' +
      '<div class="rf-isc-img" style="background-image:url(&quot;' + E(img) + '&quot;)"></div>' +
      '<ul class="rf-isc-lines">' + (iss.lines || []).map(function (l) { return '<li>' + E(l) + '</li>'; }).join('') + '</ul></div></div>';
  }

  /* ---------- phone: the list starts higher, nothing removed ---------- */
  function phoneHeader() {
    var sb = $('.stats-bar'); if (!sb) return;
    var line = $('.rf-phline', sb);
    if (!line) { line = doc.createElement('div'); line.className = 'rf-phline'; sb.appendChild(line); }
    var strip = $('.gh-back-strip'), b = strip && $('button', strip);
    if (b && b.parentNode !== line) { b.classList.add('rf-backdisc'); b.textContent = '← Discover'; b.title = 'Back to Discover'; line.insertBefore(b, line.firstChild); }
    [$('.rf-try'), $('.rf-otd')].forEach(function (el) { if (el && el.parentNode !== line) line.appendChild(el); });
  }
  /* the lead sleeve at 640px */
  function upLead() {
    var ls = $('.rf-h .rf-mosaic > .rf-sl:first-child', roomBody);
    if (ls && /ab67616d0000(1e02|4851)/.test(ls.style.backgroundImage)) ls.style.backgroundImage = ls.style.backgroundImage.replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273');
  }

  /* ---------- seamless switching: Discover and Full archive in place, cross-faded; owners can reach Discover ---------- */
  function vtSwap(fn) {
    var calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (doc.startViewTransition && !calm) { try { doc.startViewTransition(fn); return; } catch (e) {} }
    fn();
  }
  ['_ghExplore', '_ghBackHome'].forEach(function (k) {
    var f = window[k]; if (typeof f !== 'function' || f._rf) return;
    var g = function () { var a = arguments, me = this; vtSwap(function () { f.apply(me, a); }); }; g._rf = 1; window[k] = g;
  });
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.music-nav a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if ((a.getAttribute('href') || '') !== 'index.html') return; /* the brand and Discover */
    e.preventDefault(); e.stopPropagation();
    if (room.classList.contains('open')) shut();
    if (typeof window._ghBackHome === 'function') { if (body.classList.contains('guest-focus')) window.scrollTo(0, 0); else window._ghBackHome(); return; }
    location.href = 'index.html?discover';
  }, true);

  /* ---------- start here: five ways in ---------- */
  function topIn(crate) {
    var best = null; DATA.forEach(function (t) { if ((t.c || []).indexOf(crate) >= 0 && !COMPRE.test(t.al || '') && (t.pc || 0) > ((best && best.pc) || 0) && artFor([t], t.did)) best = t; });
    return best;
  }
  function startPage() {
    var mv = artistIndex()[norm('Marcos Valle')], mvT = mv && mv.length ? mv.map(function (i) { return DATA[i]; }).filter(function (t) { return norm(primary(t)) === norm('Marcos Valle') && artFor([t], t.did); }).sort(function (a, b) { return (b.pc || 0) - (a.pc || 0); })[0] : null;
    var yc = yearCover(2019), br = topIn('Brazilian'), ds = topIn('Disco & Boogie'), hs = topIn('House');
    function art(t) { return t ? sleeve([t], t.did, 120) : '<span class="rf-sl"></span>'; }
    function yArt() { return yc ? sleeve(yc.idx.map(function (i) { return DATA[i]; }), yc.did, 120, '', yc) : art(topIn('Jazz')); }
    var doors = [
      ['Ask for a mix', 'Type a mood, a place or an artist, like “Brazilian sunshine” or “like Marcos Valle”. You get 25 tracks in order, to play here or save to Spotify.', '<button type="button" class="rf-btn rf-primary" data-st="mix">Ask for a mix</button>', art(br)],
      ['Read a year', 'Every year since 2012 as a magazine issue: the record on the cover, the track of the year, what changed and what was bought.', '<button type="button" class="rf-btn" data-go="issues" data-v="all">All the years</button><button type="button" class="rf-btn" data-go="lyear" data-v="2019">Start with 2019</button>', yArt()],
      ['Follow an artist', 'Open any name and keep going: their records, the labels, who played on what, and who sits next door. Search works from anywhere.', '<button type="button" class="rf-btn" data-go="artist" data-v="Marcos Valle">Try Marcos Valle</button>', art(mvT)],
      ['Build a night', 'Say what the night is, when it starts and how long it runs. It builds a set in parts you can swap, save and share.', '<button type="button" class="rf-btn" data-go="night" data-v="mine">Build a night</button>', art(ds)],
      ['See who’s playing', 'London gigs from the artists in here, matched to what gets played most.', '<a class="rf-btn" href="gigs.html">Gig Radar</a>', art(hs)]
    ];
    var html = '<ol class="rf-start">' + doors.map(function (d, k) {
      return '<li class="rf-door"><span class="rf-door-n">' + (k + 1) + '</span><span class="rf-door-art">' + d[3] + '</span><div class="rf-door-t"><h3>' + E(d[0]) + '</h3><p>' + E(d[1]) + '</p><div class="rf-door-act">' + d[2] + '</div></div></li>';
    }).join('') + '</ol>';
    return head('Start here', 'Five ways in', fmt(DATA.length) + ' tracks' + dot() + '14 years of listening and buying records' + dot() + 'chosen by ear, no algorithm', '', '', '') + html +
      '<p class="rf-start-foot">Anywhere you see a name, a record, a label or a year, it opens. The arrows at the top go back and forward; the link button copies where you are.</p>' +
      sec('Everything in here', mapGroups('rf-map'), 'every part of the archive, one tap each');
  }
  room.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-st="mix"]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (typeof window.openDealer === 'function') window.openDealer();
  });

  /* ---------- drag the shelves sideways with the mouse ---------- */
  (function () {
    var bin = null, x0 = 0, s0 = 0, moved = 0, lastX = 0, lastT = 0, v = 0, raf = 0, snap = '';
    doc.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var b = e.target.closest && e.target.closest('.gh-bin'); if (!b || b.scrollWidth <= b.clientWidth + 4) return;
      if (e.target.closest('input,textarea,select')) return;
      cancelAnimationFrame(raf); bin = b; x0 = lastX = e.clientX; lastT = performance.now(); s0 = b.scrollLeft; moved = 0; v = 0;
      snap = b.style.scrollSnapType; b.style.scrollSnapType = 'none'; b.style.scrollBehavior = 'auto';
    });
    doc.addEventListener('pointermove', function (e) {
      if (!bin) return;
      var dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx));
      if (moved > 4) { bin.classList.add('rf-dragging'); bin.scrollLeft = s0 - dx; e.preventDefault(); }
      var now = performance.now(), dt = now - lastT; if (dt > 0) { v = Math.max(-2.5, Math.min(2.5, (e.clientX - lastX) / Math.max(dt, 8))); lastX = e.clientX; lastT = now; }
    });
    function end() {
      if (!bin) return; var b = bin; bin = null;
      var vel = performance.now() - lastT < 80 ? v * 16 : 0;
      function glide() { if (Math.abs(vel) < 0.5) { b.style.scrollSnapType = snap; b.style.scrollBehavior = ''; return; } b.scrollLeft -= vel; vel *= 0.92; raf = requestAnimationFrame(glide); }
      if (moved > 4) glide(); else { b.style.scrollSnapType = snap; b.style.scrollBehavior = ''; }
      setTimeout(function () { b.classList.remove('rf-dragging'); }, 0);
    }
    doc.addEventListener('pointerup', end); doc.addEventListener('pointercancel', end);
    /* a drag is not a click on the card under it */
    doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.gh-bin'); if (b && moved > 4) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
    doc.addEventListener('dragstart', function (e) { if (e.target.closest && e.target.closest('.gh-bin')) e.preventDefault(); });
  })();

  /* ---------- every feature, and how it opens ---------- */
  var FEATURES = [
    ['Listen', 'Find me a mix', 'Type a mood, a place or an artist. 25 tracks, in order.', 'mix'],
    ['Listen', 'Build a night', 'A set for a party or a dinner, in timed parts you can swap and share.', 'go:night:mine'],
    ['Listen', 'Gig Radar', 'London gigs from the artists in here.', 'href:gigs.html'],
    ['Listen', 'The Dial', 'Live radio, favourite shows and Wax On FM.', 'href:https://the-dial-listen.benmpolak.workers.dev/'],
    ['Read', 'Your years', 'Every year since 2012 as a magazine issue.', 'go:issues:all'],
    ['Read', 'Taste drift', 'How the collection moved, genre by genre, year by year.', 'go:drift:all'],
    ['Read', 'Stats', 'Decades, tempo, mood and the deep cuts.', 'stats'],
    ['Read', 'On this day', 'What was playing on this date in other years.', 'today'],
    ['Read', 'Remember these?', 'Records played to bits once, then forgotten.', 'go:remember:1'],
    ['Dig', 'The full archive', 'All ' + fmt(DATA.length) + ' tracks: sort, filter, a wall of covers.', 'records'],
    ['Dig', 'Walk the map', 'Artists joined by shared players, producers and labels.', 'go:index:walk'],
    ['Dig', 'Flip the crate', 'The records on the shelf in a crate you flick through, newest buy first. Turn any sleeve over.', 'go:flip:all'],
    ['Dig', 'Sleeve notes', 'Credits, sides and pressings for the records on the shelf.', 'go:index:records'],
    ['Dig', 'Playlists', 'Every playlist, when it was filled and what is on it.', 'go:index:playlists'],
    ['Dig', 'Labels', 'From Blue Note to the small ones, with what was bought when.', 'go:index:labels'],
    ['Dig', 'Crates', 'Jazz, disco, house, Brazilian and the rest, each with its own page.', 'go:index:crates'],
    ['Start', 'Start here', 'Five ways in, for anyone new.', 'go:start:here']
  ];
  function openFeature(a) {
    if (a === 'mix') { if (typeof window.openDealer === 'function') window.openDealer(); return; }
    if (a === 'stats') { if (typeof window.openStatsDash === 'function') window.openStatsDash(); return; }
    if (a === 'today') { go('day', todayMd()); return; }
    if (a === 'records') { var fa = $('.music-nav a[href="?view=records"]'); if (fa) fa.click(); return; }
    if (a.indexOf('href:') === 0) { location.href = a.slice(5); return; }
    var p = a.split(':'), v = p.slice(2).join(':');
    if (p[1] === 'walk') { loadNotes().then(function () { openWalk(v); }); return; }
    if (p[1] === 'sleeve') { openSleeve(v); return; }
    go(p[1], v);
  }
  doc.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest('[data-feat]'); if (!el) return; e.preventDefault(); e.stopPropagation(); openFeature(el.dataset.feat); }, true);
  function mapGroups(cls) {
    var gs = ['Listen', 'Read', 'Dig'];
    return '<div class="' + cls + '">' + gs.map(function (g) {
      return '<section><h4>' + g + '</h4><ul>' + FEATURES.filter(function (f) { return f[0] === g; }).map(function (f) { return '<li><a href="#" data-feat="' + E(f[3]) + '"><b>' + E(f[1]) + '</b><span>' + E(f[2]) + '</span></a></li>'; }).join('') + '</ul></section>';
    }).join('') + '</div>';
  }
  function discoverMap() {
    var hero = $('#guest-hero'); if (!hero || $('.rf-dmap-c', hero)) return;
    var c = doc.createElement('section'); c.className = 'rf-dmap rf-dmap-c'; c.id = 'rf-contents';
    c.innerHTML = '<div class="gh-shelf-title">Contents<span class="gh-shelf-note">everything in the archive</span></div>' + mapGroups('rf-map rf-map-c');
    var end = $('.gh-explore', hero);
    if (end) end.parentNode.insertBefore(c, end); else hero.appendChild(c);
    var proof = $('.gh-proofline', hero);
    if (proof && !$('.rf-contents-link', proof)) {
      var j = doc.createElement('a'); j.href = '#rf-contents'; j.className = 'rf-contents-link'; j.textContent = 'Contents ↓';
      j.addEventListener('click', function (e) { e.preventDefault(); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      proof.appendChild(doc.createTextNode(' · ')); proof.appendChild(j);
    }
  }
  setTimeout(discoverMap, 1500); setTimeout(discoverMap, 4000);

  function contentsPage() {
    return head('Everything in the archive', 'Contents', FEATURES.length - 1 + ' ways in' + dot() + 'one tap each', '', '', '') + mapGroups('rf-map') +
      '<p class="rf-start-foot">New here? <a href="#" class="rf-l" data-go="start" data-v="here">Start with five ways in</a>.</p>';
  }

  /* Next door for the pages that had none: each door with its reason */
  function doorsFor(s) {
    var t = s.t, v = s.v, c = [], thisY = new Date().getFullYear();
    try {
      if (t === 'track') {
        var i = trackIdx(v), tr = DATA[i];
        if (tr) {
          var a = primary(tr), ai = artistIndex()[norm(a)] || [];
          c.push(['artist', a, plural(ai.length, 'track') + ' by them in the archive']);
          if (tr.al) c.push(['record', recordId(tr), 'The record it is on' + (yr(tr) ? ', ' + yr(tr) : ''), tr.al]);
          var cr = (tr.c || [])[0];
          if (cr && cr.indexOf('Uncategor') < 0) { var co = crateOrder(cr).played, rk = co.indexOf(i) + 1; c.push(['cratepage', cr, rk === 1 ? 'Your most played in the crate' : rk ? 'Your ' + ordinal(rk) + ' most played in the crate' : 'The crate it is filed in']); }
          var p = plOf(tr); if (p.length) c.push(['playlist', p[0][0], 'The first playlist it went on, ' + ymS(p[0][1])]);
        }
      } else if (t === 'crate') {
        var ids = []; DATA.forEach(function (x, k) { if ((x.c || []).indexOf(v) >= 0) ids.push(k); });
        var pa = {}; ids.forEach(function (k) { var an = primary(DATA[k]); pa[an] = (pa[an] || 0) + (DATA[k].pc || 0); });
        var ta = Object.keys(pa).sort(function (x, y) { return pa[y] - pa[x]; })[0]; if (ta && pa[ta]) c.push(['artist', ta, 'Most played in ' + v + ': ' + plural(pa[ta], 'play')]);
        var cc = {}; ids.forEach(function (k) { (DATA[k].c || []).forEach(function (o) { if (o !== v && o.indexOf('Uncategor') < 0) cc[o] = (cc[o] || 0) + 1; }); });
        var tc = Object.keys(cc).sort(function (x, y) { return cc[y] - cc[x]; })[0]; if (tc) c.push(['cratepage', tc, plural(cc[tc], 'track') + ' filed in both']);
        var by = {}; ids.forEach(function (k) { var y = DATA[k].da ? Math.floor(DATA[k].da / 100) : 0; if (y >= 2012) by[y] = (by[y] || 0) + 1; });
        var py = Object.keys(by).sort(function (x, y) { return by[y] - by[x]; })[0]; if (py) c.push(['lyear', py, 'The year you added most ' + v + ': ' + fmt(by[py])]);
      } else if (t === 'playlist' && LEDGER && LEDGER.byName[v]) {
        var m = LEDGER.byName[v], sids = Object.keys(m), si = sidIndex(), pa2 = {}, set = {};
        sids.forEach(function (sd) { set[sd] = 1; var k = si[sd]; if (k != null) { var an = primary(DATA[k]); pa2[an] = (pa2[an] || 0) + 1; } });
        var ta2 = Object.keys(pa2).sort(function (x, y) { return pa2[y] - pa2[x]; })[0]; if (ta2) c.push(['artist', ta2, plural(pa2[ta2], 'track') + ' on ' + v]);
        var best = null, bn = 0;
        LEDGER.names.forEach(function (n) { if (n === v) return; var o = LEDGER.byName[n], k = 0; for (var sd in o) if (set[sd]) k++; if (k > bn) { bn = k; best = n; } });
        if (best) c.push(['playlist', best, plural(bn, 'track') + ' in common']);
        var yy = {}; sids.forEach(function (sd) { var y = String(m[sd] || '').slice(0, 4); if (/^\d{4}$/.test(y)) yy[y] = (yy[y] || 0) + 1; });
        var fy = Object.keys(yy).sort(function (x, y) { return yy[y] - yy[x]; })[0]; if (fy) c.push(['lyear', fy, 'Filled most in ' + fy + ': ' + plural(yy[fy], 'track')]);
      } else if (t === 'lyear') {
        var yv = +v;
        if (yv > 2012) c.push(['lyear', String(yv - 1), 'Issue ' + (yv - 2012) + ', the year before']);
        if (yv < thisY) c.push(['lyear', String(yv + 1), 'Issue ' + (yv - 2010) + ', the year after']);
        c.push(['drift', String(yv), 'Where ' + yv + ' sits in the drift of your taste', 'Taste drift']);
      } else if (t === 'issues') {
        c.push(['drift', 'all', 'How the collection moved, year by year', 'Taste drift']);
        c.push(['lyear', String(thisY - 1), 'The last full year', String(thisY - 1)]);
      } else if (t === 'drift') {
        c.push(['issues', 'all', 'Every year as a magazine issue', 'All issues']);
        if (/^\d{4}$/.test(String(v))) c.push(['lyear', String(v), 'The ' + v + ' issue']);
      } else if (t === 'day' || t === 'week') {
        var mm = +String(v).slice(0, 2);
        if (mm >= 1 && mm <= 12) c.push(['month', String(mm), 'What you play every ' + MONL[mm - 1], 'Your ' + MONL[mm - 1] + 's']);
        c.push(['lyear', String(thisY), 'This year so far', String(thisY)]);
      } else if (t === 'month') {
        var mo = +v, sk = Object.keys(SEASONS).filter(function (k) { return (SEASONS[k] || []).indexOf(mo) >= 0; })[0];
        if (sk) c.push(['season', sk, 'Your ' + sk + ' records, every year', 'Your ' + sk + 's']);
        c.push(['lyear', String(thisY), 'This year so far', String(thisY)]);
      } else if (t === 'season') {
        var ms = SEASONS[String(v).toLowerCase()] || [];
        if (ms[0]) c.push(['month', String(ms[0]), 'Just ' + MONL[ms[0] - 1], 'Your ' + MONL[ms[0] - 1] + 's']);
        c.push(['issues', 'all', 'Every year as a magazine issue', 'All issues']);
      } else if (t === 'remember') {
        c.push(['issues', 'all', 'Every year as a magazine issue', 'All issues']);
        c.push(['drift', 'all', 'How your taste moved', 'Taste drift']);
      }
    } catch (e) {}
    return ndPick(c);
  }
  room.addEventListener('click', function (e) {
    var j = e.target.closest && e.target.closest('[data-jump]');
    if (j) { e.preventDefault(); e.stopPropagation(); var el = document.getElementById(j.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  /* ---------- browse and search: every artist to walk from, every record, label, crate and playlist ---------- */
  var IDX = {
    walk: ['Walk the map', 'Start from any artist and walk to the players, producers and labels they share with others. Most played first.', 'Search an artist'],
    records: ['Sleeve notes', 'Every record on your shelf, newest buy first. Open one for its credits, sides and pressing.', 'Search a record, artist, label, catalogue number or player'],
    labels: ['Labels', 'Every label on your records, most records first.', 'Search a label'],
    crates: ['Crates', 'Every crate, biggest first.', 'Search a crate'],
    playlists: ['Playlists', 'Every playlist, most recently filled first.', 'Search a playlist']
  };
  function indexItems(v) {
    var out = [];
    if (v === 'labels' && NOTES) {
      Object.keys(NOTES.labels).forEach(function (k) { var n = recCount('label', NOTES.labels[k].name); if (n >= 1) out.push({ go: 'label', v: NOTES.labels[k].name, t: NOTES.labels[k].name, n: n, s: plural(n, 'record') }); });
      out.sort(function (a, b) { return b.n - a.n || (a.t < b.t ? -1 : 1); });
    } else if (v === 'crates') {
      var cc = {}; DATA.forEach(function (t) { (t.c || []).forEach(function (c) { cc[c] = (cc[c] || 0) + 1; }); });
      Object.keys(cc).forEach(function (c) { out.push({ go: 'cratepage', v: c, t: c, n: cc[c], s: plural(cc[c], 'track') }); });
      out.sort(function (a, b) { return b.n - a.n; });
    } else if (v === 'playlists' && LEDGER) {
      LEDGER.names.forEach(function (nm) { var m = LEDGER.byName[nm] || {}, ks = Object.keys(m), last = ''; ks.forEach(function (s) { var d = String(m[s] || ''); if (d > last) last = d; }); out.push({ go: 'playlist', v: nm, t: nm, n: ks.length, last: last, s: plural(ks.length, 'track') + (last ? ' · ' + ymS(last) : '') }); });
      out.sort(function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n; });
    } else if (v === 'walk') {
      var ai = artistIndex();
      Object.keys(ai).forEach(function (k) { var ids = ai[k]; if (ids.length < 3) return; var pc = 0; ids.forEach(function (i) { pc += DATA[i].pc || 0; }); out.push({ go: 'walk', v: artistName[k] || k, t: artistName[k] || k, n: pc, s: plural(pc, 'play') + ' · ' + plural(ids.length, 'track') }); });
      out.sort(function (a, b) { return b.n - a.n; });
    } else if (v === 'records' && NOTES && NOTES.raw) {
      var notes = NOTES.raw.notes || {}, di = didIndex();
      Object.keys(notes).forEach(function (key) {
        if ((notes[key] || {}).k !== 'owned') return; var did = key.replace(/^d/, ''), ids = di[did]; if (!ids || !ids.length) return;
        var t = DATA[ids[0]], d = BOUGHT && BOUGHT[did] ? String(BOUGHT[did]) : '';
        var nn = notes[key] || {}, extra = [nn.l || ''].concat((nn.cr || []).map(function (c) { return (c[1] || []).join(' '); })).join(' ');
        out.push({ go: 'sleeve', v: recordId(t), t: t.al || t.t, a: primary(t), x: extra, d: d, s: d ? (catalogued(d) ? 'on the shelf by ' : 'bought ') + ym(+d.slice(0, 7).replace('-', '')) : 'on the shelf', art: sleeve(ids.map(function (i) { return DATA[i]; }), did, 56) });
      });
      out.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    }
    return out;
  }
  function indexPage(v) {
    var meta = IDX[v]; if (!meta) return '';
    var items = indexItems(v);
    var rows = items.map(function (it) {
      var key = norm(it.t + ' ' + (it.a || '') + ' ' + (it.x || ''));
      return '<a href="#" class="rf-ix" data-go="' + it.go + '" data-v="' + E(it.v) + '" data-k="' + E(key) + '">' + (it.art || '') + '<b>' + E(it.t) + '</b>' + (it.a ? '<span>' + E(it.a) + '</span>' : '') + '<small>' + E(it.s) + '</small></a>';
    }).join('');
    return head('Browse and search', meta[0], E(meta[1]), '', '', '') +
      '<div class="rf-ix-bar"><input type="search" class="rf-ix-q" placeholder="' + E(meta[2]) + '" aria-label="' + E(meta[2]) + '" autocomplete="off"><span class="rf-ix-n">' + fmt(items.length) + '</span></div>' +
      '<div class="rf-ix-list' + (v === 'records' ? ' is-art' : '') + '">' + (rows || '<p class="rf-none">Nothing here yet.</p>') + '</div>';
  }
  room.addEventListener('input', function (e) {
    if (!e.target.classList || !e.target.classList.contains('rf-ix-q')) return;
    var q = norm(e.target.value), n = 0;
    $$('.rf-ix', roomBody).forEach(function (a) { var ok = !q || a.dataset.k.indexOf(q) >= 0; a.hidden = !ok; if (ok) n++; });
    var c = $('.rf-ix-n', roomBody); if (c) c.textContent = fmt(n);
  });

  /* ---------- doors: what counts as music, personal reasons, a sleeve for each ---------- */
  var NONMUSIC = /(master|lacquer|cut by|cutting|artwork|art direction|design|photo|layout|liner|sleeve|illustrat|engineer|mixed|mix by|remaster|distribut|printed|pressed|manufactur|copyright|phonographic|licens|management|a&r|coordinat|executive|typograph|transfer|edited by)/i;
  function plDoor(idxs, what) {
    if (!LEDGER || !idxs || !idxs.length) return null;
    var c = {}, sids = idxs.map(function (i) { return DATA[i].sid; });
    LEDGER.names.forEach(function (nm) { var m = LEDGER.byName[nm] || {}, k = 0; sids.forEach(function (s) { if (m[s]) k++; }); if (k) c[nm] = k; });
    var best = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0];
    return best && c[best] > 1 ? ['playlist', best, c[best] + ' ' + what + ' on it'] : null;
  }
  function sameMonth(recs) {
    if (!BOUGHT) return null;
    var mine = {}, when = ''; (recs || []).forEach(function (r) { if (r.did && BOUGHT[r.did]) { mine[r.did] = 1; if (!catalogued(BOUGHT[r.did])) when = String(BOUGHT[r.did]).slice(0, 7); } });
    if (!when) return null;
    var di = didIndex(), pick = null;
    Object.keys(BOUGHT).some(function (d) { if (mine[d] || String(BOUGHT[d]).slice(0, 7) !== when || !di[d]) return false; pick = DATA[di[d][0]]; return true; });
    return pick ? ['record', recordId(pick), 'Bought the same month, ' + ym(+when.replace('-', '')), pick.al || pick.t] : null;
  }
  function alongside(p) {
    if (!p || !NOTES) return null;
    var keys = Object.keys(p.on || {}), mine = norm(p.name), best = null, bn = 0;
    Object.keys(NOTES.people).forEach(function (k) {
      var pn = NOTES.people[k].name; if (k === mine || norm(pn).indexOf(mine) >= 0 || / & | and /i.test(pn)) return; var o = NOTES.people[k].on, n = 0, mus = false;
      keys.forEach(function (rk) { if (o[rk]) { n++; if (Object.keys(o[rk].roles).some(function (x) { return !NONMUSIC.test(x); })) mus = true; } });
      if (mus && n > bn) { bn = n; best = NOTES.people[k].name; }
    });
    return best && bn > 1 ? ['person', best, 'On ' + bn + ' of the same records'] : null;
  }
  function doorArt(c) {
    try {
      var t = c[0], v = c[1], ts = [];
      if (t === 'artist') ts = (artistIndex()[norm(v)] || []).map(function (i) { return DATA[i]; });
      else if (t === 'record') ts = DATA.filter(function (x) { return recordId(x) === v; });
      else if (t === 'label' || t === 'person') { var e = t === 'label' ? NOTES.labels[norm(v)] : NOTES.people[norm(v)]; if (e) Object.keys(t === 'label' ? e.keys : e.on).slice(0, 12).forEach(function (k) { (NOTES.tracksOf[k] || []).forEach(function (i) { ts.push(DATA[i]); }); }); }
      else if (t === 'playlist' && LEDGER && LEDGER.byName[v]) { var si = sidIndex(); Object.keys(LEDGER.byName[v]).forEach(function (s) { var i = si[s]; if (i != null) ts.push(DATA[i]); }); }
      else if (t === 'cratepage' || t === 'crate') { var tt = topIn(v); if (tt) ts = [tt]; }
      else if (t === 'lyear') { var yc = yearCover(+v); if (yc) ts = yc.idx.map(function (i) { return DATA[i]; }); }
      else if (t === 'year') ts = DATA.filter(function (x) { return yr(x) === +v; });
      ts = ts.filter(function (x) { return x && artFor([x], x.did); }).sort(function (a, b) { return (b.pc || 0) - (a.pc || 0); });
      return ts.length ? artFor([ts[0]], ts[0].did) : '';
    } catch (er) { return ''; }
  }
  /* Discover and Full archive switches are steps Back can undo */
  var viewPop = false;
  ['_ghExplore', '_ghBackHome'].forEach(function (k) {
    var f = window[k]; if (typeof f !== 'function' || f._rfh) return;
    var g = function () {
      var r = f.apply(this, arguments);
      if (!viewPop && document.readyState === 'complete' && Date.now() - lastTapAt < 1500) {
        var arch = k === '_ghExplore';
        try { history.pushState({ rfView: arch ? 'records' : 'discover' }, '', location.pathname + (arch ? '?view=records' : (body.classList.contains('owner') ? '?discover' : ''))); } catch (er) {}
      }
      return r;
    };
    g._rfh = 1; g._rf = f._rf; window[k] = g;
  });
  window.addEventListener('popstate', function (ev) {
    var st = ev.state || {}; if (st.rf || typeof window._ghBackHome !== 'function') return;
    var wantArch = st.rfView ? st.rfView === 'records' : /[?&]view=records/.test(location.search), inArch = body.classList.contains('guest-archive-open');
    viewPop = true;
    try { if (wantArch && !inArch) window._ghExplore(); else if (!wantArch && inArch && !room.classList.contains('open')) window._ghBackHome(); } finally { viewPop = false; }
  });
  /* the first page opened by a link keeps its place in history once the page has finished starting up */
  doc.addEventListener('DOMContentLoaded', function () { setTimeout(function () { if (current && room.classList.contains('open') && !(history.state && history.state.rf)) { try { history.replaceState({ rf: { pos: pos, e: current } }, '', location.href); } catch (er) {} } }, 50); });

  window.RF = { go: function () { return go.apply(null, arguments); }, queue: function () { return Q; }, select: select, shut: shut };
})();
