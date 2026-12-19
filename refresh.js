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
  /* data slips mended on load: a composer filed as the artist, Spotify's placeholder year */
  (function () {
    var yr1900 = false;
    DATA.forEach(function (t) {
      if (t.al === 'Blue Note Sessions' && /^Duke Pearson;Nigel Kennedy;/.test(t.a)) t.a = t.a.replace(/^Duke Pearson;/, '');
      if (+t.r === 1900) { t.r = ''; yr1900 = true; }
    });
    if (yr1900) [].forEach.call(doc.querySelectorAll('#tbody td.col-yr'), function (td) { if (td.textContent.trim() === '1900') td.textContent = ''; });
  })();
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
    if (did && DCOV && DCOV[did] && DCOV[did][0] && ((rec && (rec.various || /^various/i.test(String(rec.artist || rec.a || '')))) || new Set(tracks.map(function (x) { return norm(primary(x)); })).size > 1)) url = DCOV[did][0];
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
        (n.ocr || []).forEach(function (c) { credit(c[0], c[1]); });
        var otc = n.otc || {};
        NOTES.tracksOf[key].forEach(function (i) { var t = DATA[i], c = otc[snKey(t.t)]; if (c) c.forEach(function (x) { credit(x[0], x[1], t.t); }); });
      });
      if (arts) Object.keys(arts).forEach(function (id) { var a = arts[id]; if (a && a.name) NOTES.artistsByName[norm(a.name.replace(/\s*\(\d+\)$/, ''))] = a; });
      try { mergeInitials(); } catch (er) {}
      return NOTES;
    });
    return notesP;
  }
  /* "L. Mizell" is Larry Mizell when he is the only Mizell starting with L and they share an artist. */
  function mergeInitials() {
    var P = NOTES.people, bySur = {};
    Object.keys(P).forEach(function (k) { var w = k.split(' '); if (w.length >= 2 && w[0].length > 1) { var s = w.slice(1).join(' '); (bySur[s] = bySur[s] || []).push(k); } });
    function arts(p) { var a = {}; Object.keys(p.on).forEach(function (rk) { (NOTES.tracksOf[rk] || []).forEach(function (i) { a[norm(primary(DATA[i]))] = 1; }); }); return a; }
    function into(k, to) { var ini = P[k], full = P[to]; Object.keys(ini.on).forEach(function (rk) { var o = ini.on[rk], f = full.on[rk] = full.on[rk] || { roles: {}, tracks: {} }; Object.keys(o.roles).forEach(function (r) { f.roles[r] = 1; }); Object.keys(o.tracks).forEach(function (t) { f.tracks[t] = 1; }); if (o.rel) f.rel = 1; }); CREDIT_ALIAS[k] = to; }
    /* Laurence and Larry Mizell: the same surname, a known short form, an artist in common */
    Object.keys(bySur).forEach(function (s) {
      var ks = bySur[s].filter(function (k) { return k.indexOf(' and ') < 0 && !CREDIT_ALIAS[k]; }).sort(function (a, b) { return Object.keys(P[b].on).length - Object.keys(P[a].on).length; });
      for (var i = 0; i < ks.length; i++) for (var j = i + 1; j < ks.length; j++) {
        if (CREDIT_ALIAS[ks[j]] || CREDIT_ALIAS[ks[i]]) continue;
        var fi = ks[i].split(' ')[0], fj = ks[j].split(' ')[0];
        if (fi === fj || (NICK[fi] || fi) !== (NICK[fj] || fj)) continue;
        var ai = arts(P[ks[i]]); if (Object.keys(arts(P[ks[j]])).some(function (a) { return ai[a]; })) into(ks[j], ks[i]);
      }
    });
    Object.keys(P).forEach(function (k) {
      var m = /^([a-z]) (.+)$/.exec(k); if (!m || CREDIT_ALIAS[k]) return;
      var c = (bySur[m[2]] || []).filter(function (f) { return f[0] === m[1] && f.indexOf(' and ') < 0 && !CREDIT_ALIAS[f]; }); if (c.length !== 1) return;
      var fa = arts(P[c[0]]);
      if (Object.keys(arts(P[k])).some(function (a) { return fa[a]; })) into(k, c[0]);
    });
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
    if (typeof sleeveWallCache !== 'undefined' && sleeveWallCache && sleeveWallCache.engine && sleeveWallCache.engine.setPlaying) { var nowT = _nowPlayingSid && trackBySid(_nowPlayingSid); sleeveWallCache.engine.setPlaying(nowT && nowT.did ? String(nowT.did) : ''); }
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
    var listedPlaces = new Set();
    (n.at || []).forEach(function (c) { var place = JSON.stringify(c); if (!listedPlaces.has(place)) { listedPlaces.add(place); facts.push([E(c[0]), E(c[1])]); } });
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
      var tp = $('.play-btn', tr); if (tp) { tr.classList.add(tp.classList.contains('yt') ? 'rf-src-yt' : tp.classList.contains('sp-search') ? 'rf-src-search' : 'rf-src-sp'); var cpl = $('.col-play', tr); if (cpl && !cpl.title && !tr.classList.contains('rf-src-sp')) cpl.title = tp.classList.contains('yt') ? 'Not on Spotify: play searches YouTube' : 'Not matched on Spotify: play searches Spotify'; }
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
      $$('#tbody tr.rf-came').forEach(function (r) { r.classList.remove('rf-came'); }); if (tr && d && (name || link || alb || yr || t.closest('td.col-pc'))) {
        cameFromRow = { track: d, y: tr.getBoundingClientRect().top, x: $('#table-wrap').scrollLeft };
      }
      if (add && d) { e.preventDefault(); e.stopPropagation(); addToSet(d); return; }
      if (name || link) {
        /* one click opens the artist's page and leaves the list and the search box alone; Alt-click filters the list only. */
        if (!e.altKey) { e.preventDefault(); e.stopPropagation(); var nm = name ? name.dataset.name : names(link.dataset.artist)[0]; go('artist', nm); }
        else { e.preventDefault(); e.stopPropagation(); var nm2 = name ? name.dataset.name : names(link.dataset.artist)[0]; if (typeof showSimilar === 'function') showSimilar(nm2); }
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
  var keepList = false, caseOf = {};
  // A hash change rebuilds the first page. Return to the actual track, even
  // after jumping thousands of rows with the scrubber, without loading them all.
  function restoreList() {
    var origin = cameFromRow, keep = keepList;
    keepList = false;
    if (!origin || keep) { cameFromRow = null; return; }
    requestAnimationFrame(function () {
      if (cameFromRow !== origin || current) return;
      cameFromRow = null;
      if (!body.classList.contains('rf')) return;
      var i = filtered.indexOf(origin.track);
      if (i < 0) return;
      jumpToIndex(i, true);
      var tr = $('#tbody tr[data-i="' + i + '"]');
      if (!tr) return;
      tr.classList.add('rf-came');
      var sc = listScroller(), tw = $('#table-wrap');
      if (tw) tw.scrollLeft = origin.x;
      var minY = sc === tw ? tw.getBoundingClientRect().top + headH() : ($('.rf-msearch') || {}).offsetHeight || 0;
      var y = Math.max(minY, Math.min(origin.y, innerHeight - tr.offsetHeight));
      sc.scrollTop += tr.getBoundingClientRect().top - y;
    });
  }
  function recordId(t) { return (t.al || '') + '|' + (yr(t) || ''); }

  /* keyboard: / and Cmd/Ctrl-K search, arrows select, Enter plays, A adds */
  function searchInput() {
    if (body.classList.contains('guest-focus') && !room.classList.contains('open')) {
      var tab = $('.music-nav a[href="?view=records"]');
      if (tab) tab.click();
      syncScope(); // Make the field focusable within the same tap on iOS.
    }
    if (phone() && room.classList.contains('open')) {
      setTrail(false); barFind(true); return $('.rf-barfind-i', room);
    }
    return phone() ? ($('#mobile-search') || $('#search')) : $('#search');
  }
  window.addEventListener('keydown', function (e) {
    if (e.isComposing || (e.target.closest && e.target.closest('dialog[open]'))) return;
    if (e.key === 'Escape') {
      var dlr = $('#dlr-overlay.open'); if (dlr && typeof closeDealer === 'function') { e.preventDefault(); e.stopImmediatePropagation(); closeDealer(); return; }
      var sdo = $('#stats-dash-overlay.visible'); if (sdo && typeof closeStatsDash === 'function') { e.preventDefault(); e.stopImmediatePropagation(); closeStatsDash(); return; }
    }
    if (current && current.t === 'take') {
      if(e.key==='Escape'){e.preventDefault(); e.stopImmediatePropagation(); if(longTakeView && longTakeView.escape())return; if(pos>0) history.back(); else shut();}
      return;
    }
    if (current && current.t === 'deck') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leaveDeck(); }
      return;
    }
    if (snEl && snEl.classList.contains('on')) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeSleeve(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); stepSleeve(e.key === 'ArrowRight' ? 1 : -1); }
      return;
    }
    if (e.key === 'Escape' && current && current.t === 'wall' && sleeveWallCache && sleeveWallCache.shell.classList.contains('is-immersive')) {
      e.preventDefault(); e.stopImmediatePropagation(); $('[data-sw-full]',sleeveWallCache.shell).click(); return;
    }
    if (e.key === 'Escape' && current && current.t === 'wall' && sleeveWallCache && sleeveWallCache.win) {
      e.preventDefault(); e.stopImmediatePropagation(); wallWindowClose(sleeveWallCache); return;
    }
    if (e.key === 'Escape' && current && current.t === 'wall' && sleeveWallCache && sleeveWallCache.player) {
      e.preventDefault(); e.stopImmediatePropagation(); $('[data-player-exit]',sleeveWallCache.shell).click(); return;
    }
    if (keysEl && keysEl.classList.contains('on') && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); keysEl.classList.remove('on'); return; }
    if (e.key === 'Escape' && e.target.dataset && e.target.dataset.rfSg && e.target.getAttribute('aria-expanded') === 'true') return;
    if (e.key === 'Escape' && room.classList.contains('open') && (room.classList.contains('rf-finding') || room.classList.contains('rf-trail-open'))) {
      e.preventDefault(); e.stopImmediatePropagation();
      var button = room.classList.contains('rf-finding') ? '.rf-findbtn' : '.rf-trailbtn';
      barFind(false); setTrail(false); $(button, room).focus(); return;
    }
    if (e.key === 'Escape' && room.classList.contains('open')) { e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); if (namedBin(current)) shopReturn(); else shut(); return; }
    if (current && current.t === 'wall' && e.target.closest && e.target.closest('.rf-sleeve-wall')) return;
    if (namedBin(current) && /^Arrow/.test(e.key)) return;
    var tag = (e.target.tagName || ''), typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { var s = searchInput(); if (s) { e.preventDefault(); s.focus(); s.select(); } return; }
    if (typing) {
      if (e.key === 'Escape' && (e.target.id === 'search' || e.target.id === 'mobile-search') && e.target.value) { e.preventDefault(); e.stopImmediatePropagation(); e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/' && !$('.gh-detail.open,.dlr-overlay.open,.stats-dash-overlay.visible,dialog[open]')) {
      var s2 = searchInput(); if (s2) { e.preventDefault(); s2.focus(); s2.select(); } return;
    }
    if (!body.classList.contains('rf')) return;
    if (e.target.closest && e.target.closest('button,a,[role=button],summary,dialog,.dlr-overlay,.stats-dash-overlay,th.sortable')) return;
    if ((e.key === 'f' || e.key === 'F') && room.classList.contains('open') && !phone()) { e.preventDefault(); toggleFull(); return; }
    if (e.key === '?') { e.preventDefault(); e.stopImmediatePropagation(); keysCard(); return; }
    if (room.classList.contains('open') && (!wide() || fullRoom)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!filtered.length) return;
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
    if (F.search) { var raw = $('#search').value, orig = caseOf[F.search] || (raw.toLowerCase() === F.search && raw !== F.search ? raw : '') || artistName[norm(F.search)] || raw || F.search; if (orig !== raw && orig.toLowerCase() === F.search) $('#search').value = orig; out.push({ k: 'search', l: '“' + orig + '”' }); if (CRED && CRED.ppl) { var who = CRED.ppl.length === 1 ? CRED.ppl[0].name + '’s credits' : 'Credits for ' + CRED.ppl.map(function (p) { return p.name; }).join(', '); out.push(CRED.off ? { k: 'credon', add: true, l: '+ ' + who + ' · ' + plural(CRED.recs, 'record') } : { k: 'cred', l: who + ' · ' + plural(CRED.recs, 'record') }); } }
    if (F.mood) out.push({ k: 'mood', v: F.mood, l: F.mood });
    if (F.quick) { var qc = chipFor.quick(F.quick); out.push({ k: 'quick', v: F.quick, l: qc ? qc.textContent.replace(/\s*[\d,]+$/, '').trim() : F.quick }); }
    if (F.timeDays) out.push({ k: 'days', v: String(F.timeDays), l: F.timeDays === 365 ? 'This year' : 'Last ' + F.timeDays + ' days' });
    [['crates', 'crate'], ['vibes', 'vibe'], ['decades', 'decade'], ['genres', 'sg'], ['tags', 'tag'], ['eras', 'era'], ['subgenres', 'sg']].forEach(function (p) { (F[p[0]] ? [].concat(Array.from(F[p[0]])) : []).forEach(function (v) { out.push({ k: p[1], v: v, l: v, set: p[0] }); }); });
    if (typeof _vinylOnly !== 'undefined' && _vinylOnly) out.push({ k: 'vinyl', l: 'Vinyl only' });
    var bz = $('.bpm-zone.active'); if (bz) out.push({ k: 'bpm', l: bz.childNodes[0].textContent.trim() + ' ' + bz.dataset.bmin + '–' + (bz.dataset.bmax === '999' ? '' : bz.dataset.bmax) + ' BPM' });
    return out;
  }
  function removeFilter(f) {
    if (f.k === 'cred') { credOff[CRED ? CRED.k : norm(F.search)] = 1; applyFilters(); return; }
    if (f.k === 'credon') { delete credOff[norm(F.search)]; applyFilters(); return; }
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
    if (b.dataset.all) { list.slice().reverse().filter(function (f) { return !f.add && f.k !== 'cred'; }).forEach(removeFilter); return; }
    var f = list[+b.dataset.n]; if (f) removeFilter(f);
  });
  function paintFilters() {
    var list = activeFilters();
    body.classList.toggle('rf-filtered', list.length > 0);
    chipRow.innerHTML = list.length ? list.map(function (f, n) { return '<button type="button" data-n="' + n + '"' + (f.add ? ' class="is-add" title="Add their credited tracks back"' : f.k === 'cred' ? ' class="is-cred" title="Take out the tracks they are credited on"' : ' title="Remove"') + '>' + E(f.l) + (f.add ? '' : '<i>' + SVG.x + '</i>') + '</button>'; }).join('') + '<button type="button" class="rf-clear" data-all="1">Clear all</button>' : '';
  }
  if (window.showSimilar) { var oSS = window.showSimilar; window.showSimilar = function (n) { caseOf[String(n || '').toLowerCase()] = n; return oSS.apply(this, arguments); }; }
  var srch0 = $('#search'); if (srch0) srch0.addEventListener('input', function () { if (srch0.value) caseOf[srch0.value.toLowerCase()] = srch0.value; });
  if (window.applyFilters) { var oAF = window.applyFilters; window.applyFilters = function () { var sig0 = filtSig(), r = oAF.apply(this, arguments); paintFilters(); if (filtSig() !== sig0 || lastSig !== sig0) { var twT = $('#table-wrap'); if (twT) twT.scrollTop = 0; } lastSig = filtSig(); return r; }; }
  var lastSig = '';
  function filtSig() { try { return JSON.stringify([F.search, F.mood, F.quick, F.timeDays, [].concat(Array.from(F.crates), Array.from(F.vibes), Array.from(F.decades), Array.from(F.genres), Array.from(F.tags), Array.from(F.eras), Array.from(F.subgenres)), typeof sorted_key !== 'undefined' ? sorted_key + sdir : '', ($('.bpm-zone.active') || {}).textContent || '']); } catch (e) { return ''; } }
  /* Credits in the list: a search for someone credited on records brings those records' tracks in too. */
  var CRED = null, credOff = {};
  function credPeople(s) {
    if (!NOTES || !NOTES.people) return [];
    var k = norm(s || ''); if (k.length < 4) return [];
    var P = NOTES.people, out = [];
    if (P[k]) out.push(P[CREDIT_ALIAS[k] && P[CREDIT_ALIAS[k]] ? CREDIT_ALIAS[k] : k]);
    else if (k.indexOf(' ') < 0 && k.length >= 5) {
      Object.keys(P).forEach(function (pk) { if (CREDIT_ALIAS[pk] || pk.indexOf(' and ') >= 0) return; var w = pk.split(' '); if (w.length > 1 && w[w.length - 1] === k) out.push(P[pk]); });
      if (out.length > 4) return [];
    }
    return out.filter(function (p) { return Object.keys(p.on).length; });
  }
  function roleOn(p, rk, title) {
    var n = (NOTES.raw && NOTES.raw.notes[rk]) || {}, k = norm(p.name), out = [];
    function hit(x) { var nx = norm(x); return nx === k || CREDIT_ALIAS[nx] === k; }
    function scan(list) { (list || []).forEach(function (c) { if (c && c[1] && c[1].some(hit) && out.indexOf(c[0]) < 0) out.push(c[0]); }); }
    scan(n.cr); var tc = n.tc && n.tc[normTitle(title)]; if (tc) scan(tc.cr); scan(n.ocr);
    var otc = n.otc && n.otc[snKey(title)]; if (otc) scan(otc);
    return out;
  }
  function credSet(s) {
    var ppl = credPeople(s); if (!ppl.length) return null;
    var k = norm(s); if (credOff[k]) return { off: true, k: k, ppl: ppl, recs: ppl.reduce(function (a, p) { return a + Object.keys(p.on).length; }, 0) };
    var map = new Map(), recs = {};
    ppl.forEach(function (p) {
      Object.keys(p.on).forEach(function (rk) {
        var o = p.on[rk];
        (NOTES.tracksOf[rk] || []).forEach(function (i) {
          var t = DATA[i]; if (!(o.rel || o.tracks[t.t]) || map.has(t)) return;
          var all = roleOn(p, rk, t.t), rl = all.filter(function (r) { return !NONMUSIC.test(r); }); if (!rl.length) rl = all;
          map.set(t, (ppl.length > 1 ? p.name + ': ' : '') + (rl.length ? rl.slice(0, 2).join(', ') : 'credited'));
          recs[rk] = 1;
        });
      });
    });
    return map.size ? { k: k, ppl: ppl, map: map, recs: Object.keys(recs).length } : null;
  }
  if (window.applyFilters) {
    var oAF2 = window.applyFilters;
    // A bookmarked search has already run by the time this script loads.
    // Revisit only the latest query once the sleeve notes arrive.
    var waitingForCredits = false;
    function includeCreditsWhenReady() {
      if (waitingForCredits || NOTES || typeof F === 'undefined' || !F.search) return;
      waitingForCredits = true;
      loadNotes().then(function () {
        waitingForCredits = false;
        if (!CRED && F.search && credPeople(F.search).length) applyFilters();
      });
    }
    window.applyFilters = function () {
      var s = typeof F !== 'undefined' ? F.search : '';
      includeCreditsWhenReady();
      CRED = s && NOTES ? credSet(s) : null;
      // Include credits before sorting and painting. Do not temporarily clear
      // the search, draw a page of unrelated tracks or rewrite the URL twice.
      return oAF2.call(this, CRED && CRED.map);
    };
    includeCreditsWhenReady();
  }
  function tagCredRows() {
    if (!CRED || CRED.off || !CRED.map) return;
    var s = F.search;
    $$('#tbody tr[data-i]').forEach(function (tr) {
      if (tr.dataset.cr) return; tr.dataset.cr = '1';
      var t = filtered[+tr.dataset.i], r = t && CRED.map.get(t); if (!r || searchText(t.a).includes(searchText(s))) return;
      var al = $('.col-al', tr); if (al) al.insertAdjacentHTML('afterbegin', '<span class="rf-crole" title="Their credit on this record, from the sleeve notes">' + E(r) + '</span>');
      tr.classList.add('rf-credrow');
    });
  }
  function phoneLines() {
    $$('#tbody tr[data-i]').forEach(function (tr) {
      if (tr.dataset.ml) return; tr.dataset.ml = '1';
      var t = filtered[+tr.dataset.i], ct = t && $('.col-t', tr); if (!ct) return;
      var bits = [t.al ? E(t.al) : '', yr(t) ? String(yr(t)) : '', t.tp > 0 ? Math.round(t.tp) + ' BPM' : ''].filter(Boolean);
      if (bits.length) ct.insertAdjacentHTML('beforeend', '<span class="rf-mline">' + bits.join(' · ') + '</span>');
    });
  }
  (function () { var tb = $('#tbody'); if (tb) { new MutationObserver(function () { tagCredRows(); phoneLines(); }).observe(tb, { childList: true }); phoneLines(); } })();
  (function () {
    var tw = $('#table-wrap'), last = 0;
    function onScroll(y) {
      // Hash restoration briefly scrolls the list to zero. Folding the toolbar
      // during that transient scroll moves the target by a row and a half.
      if (!phone() || body.classList.contains('rf-room-open') || cameFromRow) return;
      if (y < 30) body.classList.remove('rf-compact');
      else if (y > last + 12) body.classList.add('rf-compact');
      else if (y < last - 24) body.classList.remove('rf-compact');
      last = y;
    }
    if (tw) tw.addEventListener('scroll', function () { onScroll(tw.scrollTop); }, { passive: true });
    window.addEventListener('scroll', function () { if (!tw || tw.scrollHeight <= tw.clientHeight + 4) onScroll(scrollY); }, { passive: true });
  })();
  /* Filters on the phone: one button at the bottom shows the result and closes them */
  (function () {
    var sbar = $('.sidebar'); if (!sbar || $('.rf-showbtn', sbar)) return;
    var btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'rf-showbtn'; sbar.appendChild(btn);
    btn.addEventListener('click', function () { sbar.classList.remove('open'); var tw2 = $('#table-wrap'); if (tw2) tw2.scrollTop = 0; scrollTo(0, 0); });
    function paint() { btn.textContent = 'Show ' + fmt(filtered.length) + (filtered.length === 1 ? ' track' : ' tracks'); }
    paint(); if (window.applyFilters) { var oAF3 = window.applyFilters; window.applyFilters = function () { var r = oAF3.apply(this, arguments); paint(); return r; }; }
  })();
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
    var launch = doc.createElement('button');
    launch.className = 'rf-launch-search'; launch.type = 'button';
    launch.title = 'Search the full archive (/)'; launch.setAttribute('aria-label', 'Search the full archive');
    launch.innerHTML = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><path d="m12 12 5.5 5.5"/></svg><span>Search the archive</span><kbd>/</kbd>';
    launch.onclick = function () { var field = searchInput(); if (field) { field.focus(); field.select(); } };
    nav.insertBefore(launch, sw);
    var sidePanel = $('.sidebar'), mobileToggle = $('#mobile-toggle');
    if (sidePanel && mobileToggle) {
      sidePanel.id = sidePanel.id || 'archive-sidebar';
      var filters = doc.createElement('button');
      filters.type = 'button'; filters.className = 'rf-side-toggle';
      filters.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="1" y="2" width="14" height="12" rx="2"/><path d="M6 2v12"/></svg>Filters';
      nav.insertBefore(filters, sw);
      [filters, mobileToggle].forEach(function (el) { el.setAttribute('aria-controls', sidePanel.id); });
      function markFilters() {
        var shown = !body.classList.contains('rf-side-hidden');
        filters.setAttribute('aria-expanded', String(shown));
        filters.title = shown ? 'Hide filters to give the list more room' : 'Show filters';
        mobileToggle.setAttribute('aria-expanded', String(sidePanel.classList.contains('open')));
      }
      filters.onclick = function () { body.classList.toggle('rf-side-hidden'); markFilters(); };
      new MutationObserver(markFilters).observe(sidePanel, { attributes:true, attributeFilter:['class'] });
      markFilters();
      mobileToggle.setAttribute('role','button');
      [mobileToggle].concat($$('#table-wrap th.sortable')).forEach(function (el) {
        el.tabIndex = 0;
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); el.click(); }
        });
      });
    }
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
  /* The tools row folds away and comes back: the × leaves a "Show the tools" button in its place. */
  (function () {
    var ccx = $('.collection-context'), ccd = ccx && $('.cc-dismiss', ccx); if (!ccx || !ccd) return;
    ccd.removeAttribute('onclick'); ccd.setAttribute('role','button'); ccd.tabIndex = 0; ccd.setAttribute('aria-label','Hide the tools'); ccd.title = 'Hide the tools';
    var reopen = doc.createElement('button'); reopen.type = 'button'; reopen.className = 'rf-cc-reopen'; reopen.textContent = 'Show the tools'; reopen.hidden = true;
    ccx.parentNode.insertBefore(reopen, ccx);
    function setShut(on, quiet) { ccx.classList.toggle('rf-cc-shut', on); reopen.hidden = !on; if (!quiet) { try { localStorage.setItem('rf_cc_shut', on ? '1' : '0'); } catch (e) {} } }
    ccd.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); setShut(true); reopen.focus(); });
    ccd.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShut(true); reopen.focus(); } });
    reopen.addEventListener('click', function () { setShut(false); var first = $('button, a', ccx); if (first) first.focus(); });
    try { if (localStorage.getItem('rf_cc_shut') === '1') setShut(true, true); } catch (e) {}
  })();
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
  if (statsBar) {
    // Wrapping changes the bar's own height. Measure after the resize pass and
    // ignore height-only notifications to avoid repeatedly shifting the list.
    var statsFrame = 0, statsWidth = -1;
    function scheduleStats() {
      if (!statsFrame) statsFrame = requestAnimationFrame(function () { statsFrame = 0; fitStats(); });
    }
    new ResizeObserver(function (entries) {
      var width = entries[0].contentRect.width;
      if (width !== statsWidth) { statsWidth = width; scheduleStats(); }
    }).observe(statsBar);
    new MutationObserver(scheduleStats).observe(statsBar, { childList: true, subtree: true, characterData: true });
  }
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
  room.innerHTML = '<div class="rf-room-bar"><button type="button" class="rf-nav rf-home" data-nav="home" aria-label="Back to the list" title="Back to the list (Esc)">' + SVG.home + '<span>Back to the list</span></button><button type="button" class="rf-nav" data-nav="back" aria-label="Back" title="Back">‹</button><button type="button" class="rf-nav" data-nav="fwd" aria-label="Forward" title="Forward">›</button><button type="button" class="rf-nav rf-trailbtn" data-nav="trail" aria-label="Where you have been" title="Where you have been"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M5 6h14M5 12h10M5 18h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg><b></b></button><nav class="rf-crumbs" aria-label="Trail"></nav><button type="button" class="rf-nav rf-findbtn" data-nav="find" aria-label="Search" title="Search"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><div class="rf-barfind" hidden><input type="search" class="rf-barfind-i" placeholder="Artist, track, record or credit" aria-label="Search" autocomplete="off"></div><button type="button" class="rf-nav rf-fullbtn" data-nav="full" aria-label="Full screen" title="Full screen (f)"></button><button type="button" class="rf-nav rf-linkbtn" data-nav="link" aria-label="Copy a link to this page" title="Copy a link to this page">' + SVG.link + '</button><button type="button" class="rf-x" aria-label="Back to the list" title="Back to the list (Esc)">' + SVG.x + '</button></div><div class="rf-room-body" tabindex="-1"></div>';
  body.appendChild(room);
  var roomBody = $('.rf-room-body', room), crumbs = $('.rf-crumbs', room);
  function setTrail(on) {
    room.classList.toggle('rf-trail-open', on);
    $('.rf-trailbtn', room).setAttribute('aria-expanded', String(on));
    if (on) { var active = $('.rf-c.is-on', crumbs); if (active) active.scrollIntoView({ block: 'nearest' }); }
  }
  function barFind(on) {
    var bf = $('.rf-barfind', room), i = bf && $('input', bf); if (!bf) return;
    bf.hidden = !on; room.classList.toggle('rf-finding', !!on);
    $('.rf-findbtn', room).setAttribute('aria-expanded', String(!!on));
    if (on) { i.value = ''; i.focus(); }
  }
  var stack = [], pos = -1, current = null, pushed = 0, closing = false, view = 'records', sortBy = '', showAll = false;
  function open() { room.classList.add('open'); room.setAttribute('aria-hidden', 'false'); body.classList.add('rf-room-open'); paintFull(); paintBar(); }
  window.addEventListener('resize', paintBar);
  var setFromRoom = false;
  var BASE_TITLE = document.title;
  var cameFromRow = null, afterListReturn = null;
  function afterClose() {
    document.title = BASE_TITLE;
    restoreList();
    if (afterListReturn) {
      var fn = afterListReturn; afterListReturn = null;
      requestAnimationFrame(function () { if (!current) fn(); });
    }
    if (phone() && setFromRoom && sb && sb.classList.contains('visible') && !sb.classList.contains('minimised') && typeof toggleSetMinimise === 'function') toggleSetMinimise();
    setFromRoom = false;
  }
  var pendingClose = false;
  function shut(keepUrl) {
    if(longTakeView) longTakeView.stop();
    if (!room.classList.contains('open')) return;
    room.classList.remove('open'); room.setAttribute('aria-hidden', 'true'); body.classList.remove('rf-room-open', 'rf-split');
    current = null; barFind(false);
    if (snEl && snEl.classList.contains('on')) closeSleeve(true);
    if (pushed > 0) { closing = true; pendingClose = true; var n = pushed; pushed = 0; history.go(-n); setTimeout(function () { if (pendingClose) { pendingClose = false; afterClose(); } }, 400); }
    else { fixUrl({ rf: null }); afterClose(); }
  }
  /* runs after the archive's own hashchange handler has re-read the URL */
  window.addEventListener('hashchange', function () { if (pendingClose) { pendingClose = false; setTimeout(afterClose, 0); } });
  var viaNext = null;
  function entry(t, v, o) { return { t: t, v: String(v), o: o || null }; }
  function same(a, b) { return a && b && a.t === b.t && norm(a.v) === norm(b.v); }
  function go(type, v, opt) {
    rememberBin();
    if (!v) return;
    if (type === 'person' && NOTES && CREDIT_ALIAS[norm(v)] && NOTES.people[CREDIT_ALIAS[norm(v)]]) v = NOTES.people[CREDIT_ALIAS[norm(v)]].name;
    if (type === 'person' && artistIndex()[norm(v)]) type = 'artist';
    if (type === 'year' && !(+v > 1900)) return;
    var e = entry(type, v, opt);
    if (viaNext && viaNext.n === norm(v) && viaNext.rec) e.via = viaNext; viaNext = null;
    if (!current || !same(current, e)) { view = 'records'; sortBy = ''; showAll = false; }
    if (room.classList.contains('open') && same(stack[pos], e)) { current = e; render(e); return; }
    if (!room.classList.contains('open')) { stack = []; pos = -1; pushed = 0; }
    /* A page already behind you in the trail: step back to it rather than add it again. */
    if (!opt && pos > 0) { for (var back = pos - 1; back >= 0; back--) { if (same(stack[back], e)) { history.go(back - pos); return; } } }
    stack = stack.slice(0, pos + 1); stack.push(e); pos = stack.length - 1; current = e;
    try { history.pushState({ rf: { pos: pos, e: e } }, ''); pushed++; } catch (er) {}
    fixUrl();
    openAndRender(e);
  }
  window.addEventListener('popstate', function (ev) {
    rememberBin();
    var s = ev.state && ev.state.rf;
    if (!s && !closing) {
      var dm = String(location.hash || '').match(/[#&]room=([a-z]+):([^&]+)/);
      if (dm) { try { s = { pos: 0, e: entry(dm[1], decodeURIComponent(dm[2])) }; } catch (err) {} }
    }
    if (closing) {
      closing = false;
      // A filter, search or jump chosen on the page must survive history.go.
      if (keepList && typeof window.pushState === 'function') window.pushState();
      fixUrl(null); return;
    }
    if (s && s.e) {
      if (!stack[s.pos] || !same(stack[s.pos], s.e)) { stack = stack.slice(0, s.pos); stack[s.pos] = s.e; }
      pushed = Math.max(0, pushed + (s.pos - pos)); pos = s.pos; current = stack[pos];
      open(); render(current); fixUrl();
    } else if (room.classList.contains('open')) {
      if (typeof digDeckOpen === 'function' && digDeckOpen()) closeDigDeck(false);
      closeSleeve(true); displayedFloor = null;
      room.classList.remove('open'); room.setAttribute('aria-hidden', 'true'); body.classList.remove('rf-room-open', 'rf-split'); current = null; pushed = 0; fixUrl(); afterClose(); }
  });
  room.addEventListener('click', function (e) {
    var t = e.target;
    var nav = t.closest('.rf-nav');
    if (nav) {
      var k = nav.dataset.nav;
      if (k === 'link') { shareLink(); return; }
      if (k === 'find') { setTrail(false); barFind($('.rf-barfind', room).hidden); return; }
      if (k === 'trail') { barFind(false); setTrail(!room.classList.contains('rf-trail-open')); return; }
      if (snEl && snEl.classList.contains('on') && (k === 'back' || k === 'home') && !(current && current.t === 'jacket')) { closeSleeve(true); if (k === 'back') return; }
      if (k === 'full') { toggleFull(); return; }
      if (k === 'home') shut(); else if (k === 'back' && pos > 0) history.back(); else if (k === 'fwd' && pos < stack.length - 1) history.forward();
      return;
    }
    if (t.closest('.rf-x')) { shut(); return; }
    if (t.closest('.rf-c-list')) { e.preventDefault(); shut(); return; }
    var crumb = t.closest('.rf-c[data-pos]'); if (crumb) { e.preventDefault(); if (snEl && snEl.classList.contains('on') && +crumb.dataset.pos === pos) { closeSleeve(true); return; } history.go(+crumb.dataset.pos - pos); return; }
    var thread = t.closest('[data-follow-bin]');
    if (thread) { go('flip',thread.dataset.followBin,{ did:thread.dataset.followDid }); return; }
    if (namedBin(current) && t.closest('.rf-dig-exit')) { e.preventDefault(); shopReturn(); return; }
    var g = t.closest('[data-go]');
    if (g) {
      e.preventDefault();
      viaNext = null;
      var crRow = g.closest('.rf-cr'), recA = g.closest('.rf-rec');
      if (crRow && (g.dataset.go === 'person' || g.dataset.go === 'artist')) {
        var rl0 = $('span', crRow), rh = recA && $('.rf-rec-t h4', recA), rlk = recA && $('.rf-rec-t h4 [data-go="record"]', recA);
        viaNext = { n: norm(g.dataset.v), role: rl0 ? rl0.textContent : '', rec: rh ? rh.textContent.replace(/\s*LP\s*$/, '').trim() : (current && current.t === 'record' ? String(current.v).split('|')[0] : ''), rv: rlk ? rlk.dataset.v : (current && current.t === 'record' ? current.v : '') };
      }
      var k2 = g.dataset.go, v = g.dataset.v;
      if (k2 === 'artist' || k2 === 'label' || k2 === 'person' || k2 === 'year' || k2 === 'record' || k2 === 'track' || k2 === 'day' || k2 === 'week' || k2 === 'month' || k2 === 'season' || k2 === 'lyear' || k2 === 'remember' || k2 === 'drift' || k2 === 'playlist' || k2 === 'issues' || k2 === 'night' || k2 === 'start' || k2 === 'contents' || k2 === 'index' || k2 === 'flip' || k2 === 'shop' || k2 === 'wall') go(k2, v);
      else if (k2 === 'cratepage') go('crate', v);
      else if (k2 === 'walk') { loadNotes().then(function () { openWalk(v); }); }
      else if (k2 === 'sleeve') { if (floorEntry(current)) shopNotes(v); else openSleeve(v); }
      else if (k2 === 'yearjump') { keepList = true; yearJump(+v); }
      else if (k2 === 'addtrack') { var tA = DATA[+v]; if (tA) { if (!(sb && sb.classList.contains('visible'))) setFromRoom = true; addToSet(tA); } }
      else if (k2 === 'filter-artist') { keepList = true; showSimilar(v); if (!wide() || fullRoom) shut(); }
      else if (k2 === 'dig') { keepList = true; digDeeper(v); if (!wide() || fullRoom) shut(); }
      else if (k2 === 'map') { openArtistMap(v); }
      else if (k2 === 'jump') { keepList = true; if (wallOn) setWall(false); jumpTo(+v); }
      else if (k2 === 'view') { view = v; render(current); }
      else if (k2 === 'sort') { sortBy = v; render(current); }
      else if (k2 === 'more') { showAll = true; render(current); }
      else if (k2 === 'rediscover') { if (typeof showRediscover === 'function') { shut(); setTimeout(showRediscover, 60); } }
      else if (k2 === 'scrollto') { var stt = $(v, roomBody); if (stt) stt.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (k2 === 'credlist') { keepList = true; delete credOff[norm(v)]; caseOf[String(v).toLowerCase()] = v; var sI = $('#search'); sI.value = v; var mI = $('#mobile-search'); if (mI) mI.value = v; F.search = String(v).toLowerCase(); applyFilters(); if (!wide() || fullRoom) shut(); }
      else if (k2 === 'credits') { var x = g.parentNode.querySelector('.rf-cr-more'); if (x) { x.hidden = !x.hidden; g.textContent = x.hidden ? g.dataset.l : 'Fewer'; } }
      else if (k2 === 'band') { room.classList.toggle('rf-band-open'); }
      else if (k2 === 'recopen') { openRec(g); }
      else if (chipFor[k2] && applyChip(k2, v)) { keepList = true; if (!wide() || fullRoom) shut(); }
      return;
    }
    var p = t.closest('.rf-play'); if (p) { e.preventDefault(); if (p.dataset.q) playQueue(JSON.parse(p.dataset.q), +(p.dataset.qi || 0)); return; }
    var ad = t.closest('.rf-tadd'); if (ad) { e.preventDefault(); var tr = DATA[+ad.dataset.i]; if (tr) { if (!(sb && sb.classList.contains('visible'))) setFromRoom = true; addToSet(tr); } return; }
  });
  function jumpTo(i) {
    var t = DATA[i]; if (!t) return;
    if (filtered.indexOf(t) < 0) {
      var s = $('#search'); s.value = t.t;
      s.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function reveal() {
      var target = filtered.indexOf(t);
      if (target >= 0) select(target, 'center');
      else flash('Clear the other filters to see this track');
    }
    if (!wide() || fullRoom) { afterListReturn = reveal; shut(); }
    else reveal();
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
    return '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify(sids)) + '" data-qi="0"' + (p === n ? '' : ' title="' + (n - p) + ' of these are not on Spotify"') + '>' + SVG.play + (p === n ? 'Play all<small>' + p + '</small>' : 'Play ' + p + '<small>of ' + n + ' on Spotify</small>') + '</button>';
  }
  function queueOf(lines) { return lines.filter(function (l) { return l.sp; }).map(function (l) { return l.t.sid; }); }
  function lineRow(l, q, saved, opt) {
    var t = l.t, sv = saved[trackKey(t)], qi = l.sp ? q.indexOf(t.sid) : -1;
    return '<li' + (l.sp ? ' data-sid="' + t.sid + '"' : '') + '>' +
      (l.sp ? '<button type="button" class="rf-tplay rf-play" data-q="' + E(JSON.stringify(q)) + '" data-qi="' + qi + '" aria-label="Play ' + E(t.t) + '"></button>' : '<span class="rf-tplay is-off" title="Not on Spotify"></span>') +
      '<span class="rf-tt">' + (l.pos ? '<span class="rf-pos">' + E(l.pos) + '</span>' : '') + '<a href="#" class="rf-jump" data-go="jump" data-v="' + l.i + '" title="Show in the list">' + E(t.t) + '</a>' + (opt && opt.tcr ? tcrLine(opt.tcr, t.t) : '') + (l.versions > 1 ? '<span class="rf-ver" title="' + l.versions + ' versions in the archive">' + l.versions + ' versions</span>' : '') + (opt && opt.showArtist ? ' <span class="rf-by">' + names(t.a).map(function (n) { return link('artist', n); }).join(', ') + '</span>' : '') + '</span>' +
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
    if (rec.note && rec.note.k === 'owned') bits.push('<span class="rf-prov" title="Label and credits from the copy on the shelf">your copy' + boughtText(rec.did || rec.note.u) + '</span>');
    return '<p class="rf-catline">' + bits.join(dot()) + '</p>';
  }
  var CR_ORD = [/produc/i, /arrang|conduct/i, /writ|compos|lyric|music by|words by/i, /bass|drum|percussion|conga|bongo|guitar|piano|keyboard|organ|synth|rhodes|clavinet|vibra|marimba|timbal|tambourine|moog/i, /sax|trumpet|trombone|flute|horn|flugel|clarinet|tuba|brass|reed/i, /vocal|voice|choir|chorus|backing|rap/i, /string|violin|viola|cello|harp/i];
  function crOrd(r) { r = String(r).split(',')[0]; for (var i = 0; i < CR_ORD.length; i++) if (CR_ORD[i].test(r)) return i; return CR_ORD.length + Math.min(roleTier(r), 4); }
  function creditsGrid(rec, here, fold) {
    if (!rec.note || !rec.note.cr || !rec.note.cr.length) return '';
    var keyed = false;
    function row(c) {
      return '<div class="rf-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (n) {
        var k = norm(n), isHere = here && (here.t === 'person' || here.t === 'artist') && norm(here.v) === k;
        if (isHere) return '<span class="rf-plain is-here">' + E(n) + '</span>';
        var ak = (typeof CREDIT_ALIAS !== 'undefined' && CREDIT_ALIAS[k]) || k, pp0 = NOTES.people[k], pa = ak !== k ? NOTES.people[ak] : null, cc = pp0 ? groupRecords(personIdxs(pp0)).length : 0, ca = pa ? groupRecords(personIdxs(pa)).length : 0, cnt = Math.max(recCount('person', n), cc), target = n; if (ca > cnt) { cnt = ca; target = pa.name || snAkaName(ak); }
        if (cnt > 1) keyed = true;
        return (cnt > 1 ? link(target === n && artistIndex()[k] && recCount('artist', n) >= cc ? 'artist' : 'person', target, snAkaFix(n), '', cnt).replace('<a ', '<a title="' + E(snAkaFix(n)) + ' is on ' + cnt + ' records in the archive" ') : '<span class="rf-plain">' + E(snAkaFix(n)) + '</span>') + snAka(n);
      }).join(', ') + '</span></div>';
    }
    var cr = [];
    rec.note.cr.forEach(function (c) {
      var same = cr.find(function (d) { var a = String(d[0]).toLowerCase(), b = String(c[0]).toLowerCase(); return d[1].join('|') === c[1].join('|') && (a.slice(-(b.length + 1)) === ' ' + b || b.slice(-(a.length + 1)) === ' ' + a); });
      if (same) { if (String(c[0]).length < String(same[0]).length) same[0] = c[0]; }
      else if ((same = cr.find(function (d) { return d[1].join('|') === c[1].join('|'); }))) same[0] = same[0] + ', ' + String(c[0]).toLowerCase();
      else cr.push([c[0], c[1].slice()]);
    });
    cr = cr.map(function (c, i) { return [c, i]; }).sort(function (a, b) { return crOrd(a[0][0]) - crOrd(b[0][0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    var techRole = function (c) { return /master|lacquer|cut by|engineer|recorded|mix|design|art direction|artwork|photo|cover|illustrat|layout|liner|notes|a&r|coordinat|management|assist|consult|stylist|executive|legal|copyright|other|compil|reissue|supervis|research|restor/i.test(String(c[0])); };
    var musical = cr.filter(function (c) { return !techRole(c); }), techs = cr.filter(techRole);
    var first = fold ? '' : musical.slice(0, 5).map(row).join(''), rest = (fold ? musical : musical.slice(5)).concat(techs).map(row).join('');
    var keyLine = keyed && !fold ? '<p class="rf-cr-key">The small number after a name is how many records in the archive they are on.</p>' : '';
    return '<div class="rf-credits' + (fold ? ' is-folded' : '') + '">' + first + keyLine + (rest ? '<div class="rf-cr-more" hidden>' + rest + '</div><button type="button" class="rf-morebtn" data-go="credits" data-l="' + (cr.length === 1 ? 'Show the credit' : 'All ' + cr.length + ' credits') + '">' + (cr.length === 1 ? 'Show the credit' : 'All ' + cr.length + ' credits') + '</button>' : '') + '</div>';
  }
  /* a record page lists its tracks in running order, with side and position from the sleeve notes */
  function ordLines(rec, opt) {
    var tl = opt && opt.here && opt.here.t === 'record' && rec.note && rec.note.tl;
    if (!tl || !tl.length) return rec.lines;
    var at = {}; tl.forEach(function (x, n) { var k = normTitle(x[1]); if (at[k] == null) at[k] = [n, x[0]]; });
    return rec.lines.map(function (l) { var a = at[normTitle(l.t.t)]; return Object.assign({}, l, { pos: a ? a[1] : '', ord: a ? a[0] : 999 }); }).sort(function (a, b) { return a.ord - b.ord; });
  }
  function tcrLine(tc, title) {
    var c = tc && tc[normTitle(title)]; if (!c || !c.cr || !c.cr.length) return '';
    var mus = c.cr.filter(function (x) { return !NONMUSIC.test(x[0]); }); if (!mus.length) return '';
    return '<span class="rf-tlcr rf-tlcr-row">' + mus.slice(0, 4).map(function (x) { return E(x[0]) + ' ' + x[1].map(function (n) { return recCount('person', n) > 1 ? link(artistIndex()[norm(n)] ? 'artist' : 'person', n) : E(n); }).join(', '); }).join(' · ') + '</span>';
  }
  function recordBlock(rec, q, saved, opt) {
    var src = rec.did ? '<a class="rf-ext" href="https://www.discogs.com/release/' + E(rec.did) + '" target="_blank" rel="noopener">Discogs ↗</a>' : '';
    var tracks = rec.idx.map(function (i) { return DATA[i]; });
    var ri = pageRecs.push({ rec: rec, q: q, saved: saved, opt: opt }) - 1, rq = queueOf(rec.lines);
    var title = opt && opt.here && opt.here.t === 'record' ? '<span>' + E(rec.album) + '</span>' : link('record', rec.album + '|' + (tracks[0].r || ''), rec.album);
    return '<article class="rf-rec' + (opt && opt.focus ? ' is-focus' : '') + '">' +
      '<div class="rf-rec-h' + (opt && opt.solo ? ' is-solo' : '') + '">' + (opt && opt.solo ? '' : sleeve(tracks, rec.did, 52, '', rec)) + '<div class="rf-rec-t">' + (opt && opt.solo ? '' : '<h4>' + title + (rec.vinyl ? ' <span class="rf-mk rf-vy">LP</span>' : '') + '</h4>') +
      (opt && opt.showArtist ? '<p class="rf-recby">' + (rec.various ? 'Various Artists' : link('artist', rec.artist)) + '</p>' : '') + catLine(rec, opt && opt.here) + '</div>' +
      '<div class="rf-rec-r">' + (rq.length ? '<button type="button" class="rf-recplay rf-play" data-q="' + E(JSON.stringify(rq)) + '" data-qi="0" title="Play this record" aria-label="Play ' + E(rec.album) + '">' + SVG.play + '</button>' : '') + (rec.plays ? '<span class="rf-pcs">' + fmt(rec.plays) + '<small>' + (rec.plays === 1 ? 'play' : 'plays') + '</small></span>' : '') + src + '</div></div>' +
      creditsGrid(rec, opt && opt.here, opt && opt.credFold) +
      '<ol class="rf-tracks">' + TRHEAD + ordLines(rec, opt).map(function (l) { return lineRow(l, q, saved, opt && opt.here && opt.here.t === 'record' && rec.note && rec.note.tc ? Object.assign({}, opt, { tcr: rec.note.tc }) : opt); }).join('') + '</ol>' +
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
      out.push('<li><span class="rf-k">Rabbit hole</span>' + E(dRange(tr.s, tr.e)) + ' <span class="rf-mute">· ' + plural(tr.n, 'play') + (others.length ? ', alongside ' : '') + '</span>' + others.map(function (a) { return artistIndex()[norm(a)] ? link('artist', a) : E(a); }).join(', ') + '</li>');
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
    if (w.total) r1.push('<b>' + fmt(w.total) + '</b> ' + (w.total === 1 ? 'play' : 'plays'));
    if (first < Infinity) r1.push('first ' + ym(first) + (last ? ', last ' + ym(last) : ''));
    if (add) r2.push('added ' + (add.l.length > 1 && add.l[0] !== add.l[add.l.length - 1] ? add.l[0] + '–' + add.l[add.l.length - 1] : add.l[0]));
    if (mo.length) r2.push(mo.length + ' listening moment' + (mo.length > 1 ? 's' : ''));
    if (!r1.length && !r2.length) return '';
    var bandRow = function (a) { return a.length ? '<span class="rf-band-r">' + a.map(function (b, i) { return '<span class="rf-band-i">' + (i ? '<span class="rf-dot"> · </span>' : '') + b + '</span>'; }).join('') + '</span>' : ''; };
    var details = '<div class="rf-band-d"><div class="rf-two">' + (w.total ? '<div><h5>Plays, by how long ago</h5>' + spark(w.v, w.l, 'plays') + '</div>' : '') + (add ? '<div><h5>Added to the archive</h5>' + spark(add.v, add.l, 'added') + '</div>' : '') + '</div>' + (mo.length ? '<ul class="rf-moments">' + mo.join('') + '</ul>' : '') + '</div>';
    return '<button type="button" class="rf-band" data-go="band" title="Show the listening details">' + '<span class="rf-band-rows">' + bandRow(r1.concat(r2)) + '</span><i class="rf-band-c">Details</i></button>' + details;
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
  function ndLine(out) { return out.length ? '<p class="rf-ndline"><span>Where next</span>' + out.map(function (c) { return '<a href="#" data-go="' + c[0] + '" data-v="' + E(c[1]) + '" title="' + E(c[2]) + '">' + E(c[3] || c[1]) + '</a>'; }).join('<span class="rf-dot"> · </span>') + '</p>' : ''; }
  function nextDoor(out) {
    if (!out || !out.length) return '';
    return sec('Where next', '<div class="rf-next">' + (out || []).map(function (c) { var u = doorArt(c); return '<a href="#" class="rf-nd has-art" data-go="' + c[0] + '" data-v="' + E(c[1]) + '"><span class="rf-nd-art' + (u ? '' : ' is-none') + '"' + (u ? ' style="background-image:url(&quot;' + E(u) + '&quot;)"' : '') + '></span><b>' + E(c[3] || c[1]) + '</b><span>' + E(c[2]) + '</span></a>'; }).join('') +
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
      if (!here || total < 2 || (!/\s/.test(p.name) && p.name.length <= 3)) return;
      var rl = []; Object.keys(p.on).forEach(function (rk) { if (keys[rk]) Object.keys(p.on[rk].roles).forEach(function (x) { if (rl.indexOf(x) < 0) rl.push(x); }); });
      var mus = rl.filter(function (x) { return !NONMUSIC.test(x); }), score = (mus.length ? 1e6 : 0) + total * 10 + here;
      if (!best || score > best.score) best = { name: p.name, here: here, total: total, score: score, roles: mus.length ? mus : rl };
    });
    if (best) { var pp = NOTES.people[norm(best.name)], credited = pp ? groupRecords(personIdxs(pp)).length : 0; best.total = credited || recCount('person', best.name); }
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

  var bandFor = null;
  function render(s) {
    if (s !== bandFor) { room.classList.remove('rf-band-open'); bandFor = s; }
    setTrail(false);
    barFind(false);
    if (s.t === "take") return renderLongTake(s);
    if (longTakeView) longTakeView.stop();
    if (wallDestination(s)) return renderSleeveWall(s);
    if (floorEntry(s) || s.t === 'jacket' || s.t === 'deck') return renderFloor(s);
    if (typeof digDeckOpen === 'function' && digDeckOpen()) closeDigDeck(false);
    if (snEl && snEl.classList.contains('on')) closeSleeve(true);
    displayedFloor = null;
    roomBody.innerHTML = '<p class="rf-loading">Pulling the sleeve…</p>';
    paintCrumbs();
    return Promise.all([loadNotes(), /^(shop|flip)$/.test(s.t) ? loadShelfCredits() : null, (s.t === 'day' || s.t === 'week') ? loadOtd() : null, s.t === 'artist' ? loadGigs() : null, loadBought(), /^(track|artist|record|playlist|drift|lyear|index)$/.test(s.t) ? loadLedger() : null]).then(function () {
      if (current !== s) return;
      pageRecs = [];
      var html = '';
      try { html = s.t === 'artist' ? artistPage(s.v, s.o) : s.t === 'record' ? recordPage(s.v) : s.t === 'label' ? labelPage(s.v) : s.t === 'person' ? personPage(s.v) : s.t === 'year' ? yearPage(s.v) : s.t === 'track' ? trackPage(s.v) : s.t === 'day' ? dayPage(s.v) : s.t === 'crate' ? cratePage(s.v) : s.t === 'week' ? weekPage(s.v) : s.t === 'month' ? monthPage(s.v) : s.t === 'season' ? seasonPage(s.v) : s.t === 'lyear' ? lyearPage(s.v) : s.t === 'remember' ? rememberPage() : s.t === 'drift' ? driftPage(s.v) : s.t === 'playlist' ? playlistPage(s.v) : s.t === 'issues' ? issuesPage() : s.t === 'night' ? nightPage(s.v) : s.t === 'start' ? startPage() : s.t === 'contents' ? contentsPage() : s.t === 'index' ? indexPage(s.v) : s.t === 'flip' ? flipPage(s.v) : s.t === 'shop' ? shopPage() : ''; } catch (err) { html = '<p class="rf-loading">Could not build this page: ' + E(err.message) + '</p>'; }
      if (html && /^(track|crate|playlist|lyear|issues|drift|day|week|month|season|remember|index|night|start|contents)$/.test(s.t) && html.indexOf('class="rf-next"') < 0) html += nextDoor(doorsFor(s));
      if (html && s.via && (s.t === 'person' || s.t === 'artist')) html = html.replace('</h2>', '</h2><p class="rf-via">From ' + (s.via.rv ? '<a href="#" class="rf-l" data-go="record" data-v="' + E(s.via.rv) + '">' + E(s.via.rec) + '</a>' : E(s.via.rec)) + ', where the credit reads “' + E(s.via.role) + '”</p>');
      roomBody.innerHTML = html || '<p class="rf-loading">Nothing in the archive for ' + E(s.v) + '.</p>';
      $$('.rf-cr-key', roomBody).forEach(function (x, i) { if (i) x.remove(); });
      if (s.t === 'flip') mountBin();
      if (s.t === 'shop') mountShop();
      roomBody.scrollTop = s.scroll || 0;
      var f = !s.scroll && $('.rf-rec.is-focus', roomBody); if (f) f.scrollIntoView({ block: 'start' });
      $$('.rf-chip, .rf-l', roomBody).forEach(function (c) { if (chipFor[c.dataset.go] && !c.title) { c.title = 'Filter the list to ' + (c.dataset.v || ''); c.classList.add('rf-filterchip'); } });
      markPlaying(); paintCrumbs(); paintTint(s); dropHint(); fitHead(); upLead(); try { document.title = label(s) + ' · DJ Archive'; } catch (er) {}
    });
  }
  function label(e) { if(e.t === "take") return "The long take"; if (e.t === 'wall') { var featured = sleeveWallCache && sleeveWallCache.byId.get(String(e.v)); if (featured && String(featured.al).length < 4) return featured.a + ' · ' + featured.al; return featured ? featured.al : 'The sleeve wall'; } if (e.t === 'deck') return 'On the deck'; if (e.t === 'jacket') return 'Sleeve notes'; if (e.t === 'shop' && e.v !== 'all' && floorWalls && floorWalls[e.v]) return floorWalls[e.v]; if (e.t === 'day') return dayLabel(e.v); if (e.t === 'week') return 'Week of ' + dayLabel(e.v); if (e.t === 'month') return 'Your ' + MONL[+e.v - 1] + 's'; if (e.t === 'season') return 'Your ' + e.v + 's'; if (e.t === 'lyear') return 'Your ' + e.v; if (e.t === 'remember') return 'Remember these?'; if (e.t === 'drift') return 'Taste drift'; if (e.t === 'issues') return 'Your years'; if (e.t === 'start') return 'Start here'; if (e.t === 'contents') return 'Contents'; if (e.t === 'flip') return e.v && e.v !== 'all' ? e.v + ' bin' : 'Flip the crate'; if (e.t === 'shop') return 'The shop floor'; if (e.t === 'index') return ((IDX || {})[e.v] || ['Browse'])[0]; if (e.t === 'night') return (NIGHT && NIGHT.built && NIGHT.built.name) || 'Build a night'; if (e.t === 'track') { var tk = DATA[trackIdx(e.v)]; return tk ? tk.t : 'Track'; } return e.t === 'record' ? e.v.split('|')[0] : e.v; }
  function paintCrumbs() {
    var path = stack;
    var KIND = { artist: 'Artist', record: 'Record', person: 'Credits', label: 'Label', year: 'Released', track: 'Track', playlist: 'Playlist', crate: 'Crate', lyear: 'Your year', day: 'Day', week: 'Week', month: 'Month', season: 'Season', drift: 'Chart', issues: 'Your years', index: 'Browse', remember: 'Remember', night: 'Plan', wall: 'Wall', flip: 'Shelf', shop: 'Shelf' };
    crumbs.innerHTML = '<a href="#" class="rf-c rf-c-list" title="Back to the list">List</a>' + path.map(function (c, i) {
      var k = KIND[c.t] ? '<i class="rf-ck">' + KIND[c.t] + '</i>' : '';
      return '<span class="rf-cs' + (i > pos ? ' is-ahead' : '') + '">/</span>' + (i === pos ? '<span class="rf-c is-on" aria-current="page">' + k + E(label(c)) + '</span>' : '<a href="#" class="rf-c' + (i > pos ? ' is-ahead' : '') + '" data-pos="' + i + '" title="' + (i > pos ? 'Forward to ' : 'Back to ') + E(label(c)) + '">' + k + E(label(c)) + '</a>');
    }).join('');
    var tb = $('.rf-trailbtn b', room); if (tb) tb.textContent = stack.length > 1 ? String(stack.length) : '';
    var b = $('[data-nav="back"]', room), f = $('[data-nav="fwd"]', room);
    if (b) { b.disabled = pos <= 0; b.dataset.to = pos > 0 ? label(stack[pos - 1]) : ''; b.title = pos > 0 ? 'Back to ' + label(stack[pos - 1]) : 'Back'; b.setAttribute('aria-label', b.title); }
    if (f) { f.disabled = pos >= stack.length - 1; f.title = pos < stack.length - 1 ? 'Forward to ' + label(stack[pos + 1]) : 'Forward'; f.setAttribute('aria-label', f.title); }
    requestAnimationFrame(function () { var lc = $('.rf-c.is-on', crumbs) || crumbs.lastElementChild, many = crumbs.querySelectorAll('.rf-c').length > 1; crumbs.scrollLeft = many && lc && crumbs.scrollWidth > crumbs.clientWidth + 1 ? Math.max(0, lc.offsetLeft - 28) : 0; crumbs.classList.toggle('is-over', crumbs.scrollLeft > 0); });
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
    if (sortBy === 'rplays') recs.sort(function (a, b) { return b.plays - a.plays; }); else if (sortBy === 'raz') recs.sort(function (a, b) { return String(a.album).localeCompare(String(b.album)); });
    var isOwn = function (r) { return !r.various && norm(r.artist) === key; }, ownR = recs.filter(isOwn), othR = recs.filter(function (r) { return !isOwn(r); });
    var hero = ownR.slice().sort(function (a, b) { return b.plays - a.plays; }).concat(othR);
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
    var actions = playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="walk" data-v="' + E(shown) + '" title="Walk from ' + E(shown) + ' to the artists they share players, producers and labels with">Walk shared players</button><button type="button" class="rf-btn rf-guest-hide" data-go="filter-artist" data-v="' + E(shown) + '" title="Show only their tracks in the list, with the records they are credited on">Filter the list</button><button type="button" class="rf-btn rf-guest-hide" data-go="dig" data-v="' + E(shown) + '" title="Artists in the archive with the same genres, crates and tags">Similar artists</button><button type="button" class="rf-btn rf-guest-hide" data-go="map" data-v="' + E(shown) + '" title="The same similar artists, drawn as a map">Similar-artists map</button>';
    var focus = opt && opt.record ? norm(opt.record) : '';
    var body1 = view === 'tracks' ? tracksTable(lines, saved) : (ownR.length && othR.length ? recordsAndSingles(ownR, q, saved, { focus: false, here: here }) + '<h4 class="rf-subh rf-subh-oth">With others and on compilations <small>' + othR.length + '</small></h4>' + recordsAndSingles(othR, q, saved, { focus: false, here: here }) : recordsAndSingles(recs, q, saved, { focus: false, here: here }));
    var fullAll = ownR.length && othR.length ? splitRecs(ownR).full.concat(splitRecs(othR).full) : splitRecs(recs).full;
    var jumpRec = view !== 'tracks' && fullAll.length >= 6 ? '<nav class="rf-jumprec" aria-label="Jump to a record">' + fullAll.map(function (r, n) { var t0 = String(r.album); return '<a href="#" data-go="scrollto" data-v=".rf-records > article.rf-rec:nth-of-type(' + (n + 1) + ')" title="' + E(t0) + '">' + E(t0.length > 30 ? t0.slice(0, 28) + '…' : t0) + (r.year ? '<small>' + r.year + '</small>' : '') + '</a>'; }).join('') + '</nav>' : '';
    var rsort = view !== 'tracks' && recs.length > 2 ? '<div class="rf-switch rf-rsort">' + [['', 'Oldest first'], ['rplays', 'Most played'], ['raz', 'A–Z']].map(function (o) { return '<button type="button" data-go="sort" data-v="' + o[0] + '"' + ((sortBy || '') === o[0] ? ' class="is-on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>' : '';
    var asNames = []; if (key.length >= 6) Object.keys(artistIndex()).forEach(function (k) { if (asNames.length < 6 && k !== key && k.length >= 6 && (k.indexOf(key + ' ') === 0 || key.indexOf(k + ' ') === 0)) { var dn = DATA[artistIndex()[k][0]], nm0 = names(dn.a).filter(function (x) { return norm(x) === k; })[0] || artistName[k] || k; if (norm(nm0) !== key && !/,|&| and | feat| with /i.test(nm0)) asNames.push(nm0); } });
    var asLine = asNames.length ? '<p class="rf-sideman">Also in the archive as ' + asNames.map(function (n) { return link('artist', n); }).join(', ') + '</p>' : '';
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
    var also = '', side = '', aRecs = null, pp2 = NOTES.people[key];
    if (pp2) {
      var aIdx = personIdxs(pp2).filter(function (i) { return !mineIdx[i]; });
      var aRecs = aIdx.length ? groupRecords(aIdx).filter(function (r) { return !(r.key && mine[r.key]); }) : [];
      if (aRecs.length) {
        var aq = queueOf(allLines(aRecs));
        var rc = {}, ldr = {}; aRecs.forEach(function (r) { var o = pp2.on[r.key]; if (o) { var seenW = {}; Object.keys(o.roles).forEach(function (x) { if (NONMUSIC.test(x)) return; var w0 = /produc/i.test(x) ? 'produced' : /arrang/i.test(x) ? 'arranged' : /conduct/i.test(x) ? 'conducted' : /writ|compos|lyric|music by|words by/i.test(x) ? 'wrote' : x.toLowerCase().replace(/\s*\[.*$/, ''); if (!seenW[w0]) { seenW[w0] = 1; rc[w0] = (rc[w0] || 0) + 1; } }); } if (!r.various) ldr[r.artist] = (ldr[r.artist] || 0) + 1; });
        var rtop = Object.keys(rc).sort(function (a, b) { return rc[b] - rc[a]; }).slice(0, 3), ltop = Object.keys(ldr).sort(function (a, b) { return ldr[b] - ldr[a]; }).slice(0, 3);
        side = '<p class="rf-sideman">Also on <a href="#" class="rf-l" data-go="scrollto" data-v=".rf-also">' + plural(aRecs.length, 'record') + ' by others</a>' + (rtop.length ? ': ' + rtop.map(function (x) { return /^(produced|arranged|conducted|wrote)$/.test(x) ? x + (rc[x] > 1 ? ' ' + rc[x] : '') : E(x) + (rc[x] > 1 ? ' on ' + rc[x] : ''); }).join(', ') : '') + (ltop.length ? dot() + 'with ' + ltop.map(function (a2) { return artistIndex()[norm(a2)] ? link('artist', a2) : E(a2); }).join(', ') : '') + '</p>';
        also = sec('Also credited on', aRecs.map(function (r) { var o = pp2.on[r.key], rl = o ? Object.keys(o.roles) : []; return recordBlock(r, aq, saved, { showArtist: true, here: here, credFold: true }).replace('<p class="rf-catline">', '<p class="rf-catline"><span class="rf-role">' + E(rl.join(', ')) + '</span>' + dot()); }).join(''), plural(aRecs.length, 'record') + ' by others, from the sleeve notes', 'rf-also');
      }
    }
    return head('Artist', shown, standHtml(artistStand(idxs), true) + facts.join(dot()), actions, mosaic(ownR.length || !(aRecs && aRecs.length) ? hero : aRecs.slice().sort(function (a, b) { return b.plays - a.plays; })), side + asLine + ndLine(ndl) + listNote + fitArtist(key) + artistBio(key) + artistGigs(shown)) +
      band(idxs, [key]) +
      sec(view === 'tracks' ? 'All tracks' : 'Records', '<div class="rf-rtools">' + viewSwitch() + rsort + '</div>' + jumpRec + body1, view === 'tracks' ? 'click a heading to sort' : (ownR.length && othR.length ? 'their own first' : ''), 'rf-records') + also +
      artistStory(key, idxs, shown) + artistLabels(idxs) + groupPlaylists(idxs) +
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
    var tlN = recs.length === 1 && r0.note && r0.note.tl ? r0.note.tl.length : 0;
    var facts = [tlN > lines.length ? lines.length + ' of ' + tlN + ' tracks in the archive' : plural(lines.length, 'track')];
    if (arts.length > 1) facts.push(plural(arts.length, 'artist'));
    var oy = r0.note && r0.note.o && +r0.note.o.y;
    if (r0.year) facts.push(oy && oy < +r0.year ? 'first out ' + oy + ', this edition ' + r0.year : r0.year);
    var pc = lines.reduce(function (s, l) { return s + l.pc; }, 0); if (pc) facts.push(plural(pc, 'play'));
    var by = recs.length === 1 && !r0.various ? link('artist', r0.artist) : 'Various Artists';
    var body1 = recs.map(function (r) { return recordBlock(r, q, saved, { showArtist: recs.length > 1 || r.various, here: here, solo: recs.length === 1 }); }).join('');
    var tp = topPerson(recs), tl = topLabel(recs), ty = topYear(recs);
    var ndl = ndPick([
      !r0.various && ['artist', r0.artist, 'Everything by ' + r0.artist + ' in the archive'],
      tl && ['label', tl.name, plural(tl.total, 'record') + ' on ' + tl.name],
      tp && ['person', tp.name, (tp.roles[0] || 'Credited') + ' on ' + plural(tp.total, 'record') + ' in the archive'],
      sameMonth(recs),
      ty && ['year', ty.y, 'Also from ' + ty.y + ': ' + plural(ty.n, 'track')]
    ]);
    var tracks = idxs.map(function (i) { return DATA[i]; });
    return head('Record', parts[0], standHtml(recordStand(recs, lines), true) + 'by ' + by + dot() + facts.join(dot()), playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="sleeve" data-v="' + E(v) + '">' + SVG.expand + 'Sleeve notes</button>' + (function () { try { var rc = ownedRec(recs); return rc && rc.did && (!pressingAtlas.ids.length || pressingAtlas.ids.indexOf(String(rc.did)) >= 0) ? '<button type="button" class="rf-btn" data-go="wall" data-v="' + E(rc.did) + '">See it on the wall</button>' : ''; } catch (err) { return ''; } })(), '<div class="rf-mosaic is-one" data-go="sleeve" data-v="' + E(v) + '" title="Sleeve notes, full screen">' + (function () { var rc = ownedRec(recs); return rc ? sleeve(rc.idx.map(function (i) { return DATA[i]; }), rc.did, 96, '', rc) : sleeve(tracks, r0.did, 96, '', r0); })() + '</div>', ndLine(ndl) + fitRecord(idxs)) +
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
    var pk = norm(name); if (CREDIT_ALIAS[pk] && NOTES.people[CREDIT_ALIAS[pk]]) pk = CREDIT_ALIAS[pk];
    var p = NOTES.people[pk]; if (!p) return '';
    var here = { t: 'person', v: p.name };
    var idxs = personIdxs(p), roles = {};
    Object.keys(p.on).forEach(function (rk) { Object.keys(p.on[rk].roles).forEach(function (r) { roles[r] = (roles[r] || 0) + 1; }); });
    var recs = groupRecords(idxs).sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); }), lines = allLines(recs), saved = savedMap(), q = queueOf(lines);
    var arts = counts(lines, function (t) { return primary(t); }), ys = recs.map(function (r) { return +r.year; }).filter(Boolean);
    var did0 = Object.keys(roles).filter(function (r) { return !NONMUSIC.test(r); }); if (!did0.length) did0 = Object.keys(roles);
    var verb = {}, vo = {};
    did0.forEach(function (r) { var x = String(r), v = /produc/i.test(x) ? 'Produced' : /arrang/i.test(x) ? 'Arranged' : /conduct/i.test(x) ? 'Conducted' : /writ|compos|lyric|music by|words by/i.test(x) ? 'Wrote' : x.replace(/\s*\[.*$/, ''); var on = {}; Object.keys(p.on).forEach(function (rk) { if (p.on[rk].roles[r]) on[rk] = 1; }); verb[v] = Object.assign(verb[v] || {}, on); vo[v] = Math.min(vo[v] == null ? 99 : vo[v], crOrd(r)); });
    var did = Object.keys(verb).sort(function (a, b) { return Object.keys(verb[b]).length - Object.keys(verb[a]).length || vo[a] - vo[b]; });
    var facts = did.slice(0, 2).map(function (v, i) { var n = Object.keys(verb[v]).length, isV = /^(Produced|Arranged|Conducted|Wrote)$/.test(v); return isV ? (i ? v.toLowerCase() : v) + ' ' + (v === 'Wrote' ? 'on ' : '') + plural(n, 'record') : (i ? E(v.toLowerCase()) : E(v)) + ' on ' + plural(n, 'record'); });
    facts.push('with ' + plural(arts.length, 'artist'));
    if (ys.length) facts.push(Math.min.apply(null, ys) === Math.max.apply(null, ys) ? String(ys[0]) : Math.min.apply(null, ys) + '–' + Math.max.apply(null, ys));
    var own = artistIndex()[pk];
    var keys0 = Object.keys(p.on), withP = [];
    Object.keys(NOTES.people).forEach(function (k) {
      if (k === pk || CREDIT_ALIAS[k] === pk) return; var q0 = NOTES.people[k]; if (/ & | and /i.test(q0.name) || norm(q0.name).indexOf(pk) >= 0) return;
      var n0 = 0; keys0.forEach(function (rk) { var o = q0.on[rk]; if (o && Object.keys(o.roles).some(function (x) { return !NONMUSIC.test(x); })) n0++; });
      if (n0 > 1) withP.push([q0.name, n0]);
    });
    withP.sort(function (a, b) { return b[1] - a[1]; });
    var withLine = withP.length ? '<p class="rf-sideman">Most often alongside ' + withP.slice(0, 4).map(function (w) { return link(artistIndex()[norm(w[0])] ? 'artist' : 'person', w[0]) + ' <span class="rf-mute">' + w[1] + '</span>'; }).join(dot()) + '</p>' : '';
    var roleLine = Object.keys(roles).sort(function (a, b) { return roles[b] - roles[a]; }).map(function (r) { return E(r) + (roles[r] > 1 ? ' <span class="rf-mute">×' + roles[r] + '</span>' : ''); }).join(dot());
    var body1 = recs.map(function (r) {
      var o = p.on[r.key], rl = o ? Object.keys(o.roles) : [];
      return recordBlock(r, q, saved, { showArtist: true, here: here, credFold: true }).replace('<p class="rf-catline">', '<p class="rf-catline"><span class="rf-role">' + E(rl.join(', ')) + '</span>' + dot());
    }).join('');
    var tl = topLabel(recs), ta = arts[0], ty = topYear(recs);
    var ndl = ndPick([
      tl && ['label', tl.name, p.name + ' worked on ' + plural(recs.filter(function (r) { return r.labels.some(function (l) { return norm(l.name) === norm(tl.name); }); }).length, 'record') + ' on ' + tl.name],
      ta && ['artist', ta[0], 'Most often with ' + ta[0]],
      alongside(p),
      ty && ['year', ty.y, 'Also from ' + ty.y + ': ' + plural(ty.n, 'track')]
    ]);
    return head('Credited', p.name, facts.join(dot()), playAllBtn(lines) + '<button type="button" class="rf-btn" data-go="credlist" data-v="' + E(p.name) + '" title="Filter the list to the tracks on these records">Show these in the list</button>', mosaic(recs), withLine + ndLine(ndl)) +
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
      var value; try { value = decodeURIComponent(m[2]); } catch (err) { paintFilters(); return; }
      var e = entry(m[1], value);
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
    var seen = true;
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
      (vy ? '<span class="rf-mk rf-vy">LP</span>' : '') + (typeof sorted_key !== 'undefined' && sorted_key === 'tempo' && t.tp > 0 ? '<span class="rf-tile-bpm" title="BPM">' + bpmTxt(t) + '</span>' : '') +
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
      if (k != null && k !== wallLastY && !wallSeen[k] && wallYears.length > 1) { wallSeen[k] = 1; div = '<div class="rf-wall-y" data-y="' + E(k) + '"><b>' + (wallMode === 'recent' ? 'Added in ' : 'Released in the ') + E(timeLabel(k)) + '</b><span>' + plural(wallCount[k], 'record') + '</span></div>'; wallLastY = k; }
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
      scrubEl.style.top = (r.top + h + 23) + 'px'; scrubEl.style.height = Math.max(60, r.height - h - 50) + 'px'; scrubEl.style.left = (r.right - sb - 26) + 'px'; scrubEl.style.right = 'auto'; scrubEl.style.bottom = 'auto';
      show = r.height > 120;
    } else if (show) {
      var r2 = tw.getBoundingClientRect(), ms = $('.rf-msearch');
      var top = Math.max(ms ? ms.getBoundingClientRect().bottom : 0, r2.top + headH()) + 28;
      scrubEl.style.top = top + 'px'; scrubEl.style.left = 'auto'; scrubEl.style.right = '2px'; scrubEl.style.height = 'auto';
      scrubEl.style.bottom = 'calc(var(--rf-player-h, 0px) + 16px)';
      show = r2.top < innerHeight * 0.55 && top < innerHeight - 100 && (scrubDrag || scrollY > 0 || winStart > 0);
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
    var fb = rk <= 250 ? [ordinal(rk) + ' most-played artist, of ' + fmt(r.artN) + (tp ? dot() + tp : '')] : []; if (pk) fb.push((fb.length ? 'most played ' : 'Most played ') + pk);
    return fb.length ? '<p class="rf-fit"><span>Your listening</span>' + fb.join(dot()) + '</p>' : '';
  }
  function fitRecord(idxs) {
    var r = ranks(), t0 = DATA[idxs[0]]; if (!t0 || !t0.al) return '';
    var rk = r.recRank[albumKey(t0)]; if (!rk) return '';
    var pk = peakOf(windows(idxs)), tp = topPct(rk, r.recN);
    var fb = rk <= 250 ? [ordinal(rk) + ' most-played record, of ' + fmt(r.recN) + (tp ? dot() + tp : '')] : []; if (pk) fb.push((fb.length ? 'most played ' : 'Most played ') + pk);
    return fb.length ? '<p class="rf-fit"><span>Your listening</span>' + fb.join(dot()) + '</p>' : '';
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
    var facts = (t.tp > 0 ? ['<b>' + bpmTxt(t) + '</b> BPM'] : []).concat([t.pc ? plural(t.pc, 'play') : 'no Spotify plays yet']);
    if (t.fp) facts.push('first ' + ym(t.fp) + (t.lp && t.lp !== t.fp ? ', last ' + ym(t.lp) : ''));
    if (t.da) facts.push('added ' + ym(t.da));
    if (t.vy) facts.push('on vinyl');
    var actions = (isSp(t) ? '<button type="button" class="rf-btn rf-primary rf-play" data-q="' + E(JSON.stringify([t.sid])) + '" data-qi="0">' + SVG.play + 'Play</button>' : '') +
      '<button type="button" class="rf-btn" data-go="addtrack" data-v="' + i + '">' + SVG.plus + 'Add to set</button><button type="button" class="rf-btn" data-go="jump" data-v="' + i + '">Show in the list</button>';
    /* where it sits */
    var fit = [];
    if (t.pc) {
      var rk = r.trRank[i], tp = topPct(rk, r.trN);
      if (rk <= 250) fit.push(['All tracks', ordinal(rk) + ' most played of the ' + fmt(r.trN) + ' tracks you have played' + (tp ? dot() + tp : '')]);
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
      mix + (t.pc ? sec('When you played it', w.v.filter(function (v) { return v; }).length > 1 ? spark(w.v, w.l, 'plays') : '<p class="rf-story-top">' + plural(t.pc, 'play') + (t.fp ? ', ' + (Math.floor(t.fp / 100) === Math.floor((t.lp || t.fp) / 100) ? 'all in ' + Math.floor(t.fp / 100) : ym(t.fp) + ' to ' + ym(t.lp)) : '') + '</p>') : '') + sec('Where it sits', fitHtml) + trackPlaylists(t) + vinyl + credits + sound + filed;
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
    return head('Back then', 'Remember these?', 'Tracks you played a lot and haven\'t touched in two years or more. A different handful each day, from ' + fmt(pool.length) + '.', playTopBtn(foldLines(chosen)) + '<button type="button" class="rf-btn" data-go="rediscover" title="Tracks added three or more years ago, picked at random">Or a random handful from years ago</button>', art4(list), '') + backNav('<button class="rf-btn" type="button" data-go="day" data-v="' + todayMd() + '">On this day</button>') + playRows(list);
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
  var GIGS = null;
  function loadGigs() {
    var source = window.MusicHome && MusicHome.gigs ? MusicHome.gigs() : loadJSON('gigs-data.json');
    return source.catch(function () { return null; }).then(function (d) { GIGS = d; return d; });
  }
  function cleanProfile(p) { return String(p || '').replace(/\[(?:a|l|m|r)=([^\]]+)\]/gi, '$1').replace(/\[(?:a|l|m|r)\d+\]/gi, '').replace(/\[url=[^\]]*\]([^\[]*)\[\/url\]/gi, '$1').replace(/\[\/?[a-z]+\]/gi, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim(); }
  function artistBio(key) {
    var a = NOTES && NOTES.artistsByName && NOTES.artistsByName[key], p = a ? cleanProfile(a.profile) : '';
    if (!p) return '';
    if (p.length <= 200) return '<p class="rf-bio">' + E(p) + ' <span class="rf-mute">· Discogs</span></p>';
    var cut = p.slice(0, 200).replace(/\s+\S*$/, '');
    return '<details class="rf-bio"><summary>' + E(cut) + '… <span class="rf-more">more</span></summary><p>' + E(p) + ' <span class="rf-mute">· Discogs</span></p></details>';
  }
  function artistGigs(name) {
    if (!GIGS || !window.MusicCore || !MusicCore.artistDates) return '';
    var g = MusicCore.artistDates(GIGS, name);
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
    var al = albumIndex(); Object.keys(al).forEach(function (k) { var t = DATA[al[k][0]]; if (!t.al) return; out.push({ t: 'record', v: recordId(t), n: t.al, by: primary(t), c: al[k].length, u: 'track', one: normTitle(t.al) === normTitle(t.t) }); });
    var seenTracks = new Set();
    DATA.forEach(function (t, i) {
      var id = trackRef(t, i);
      if (!t.t || seenTracks.has(id)) return;
      seenTracks.add(id);
      out.push({ t: 'track', v: id, n: t.t, by: primary(t), c: 0, year: yr(t) });
    });
    var cr = {}; DATA.forEach(function (t) { (t.c || []).forEach(function (c) { cr[c] = (cr[c] || 0) + 1; }); }); Object.keys(cr).forEach(function (c) { out.push({ t: 'crate', v: c, n: c, c: cr[c], u: 'track' }); });
    if (NOTES) {
      Object.keys(NOTES.labels).forEach(function (k) { var e = NOTES.labels[k]; out.push({ t: 'label', v: e.name, n: e.name, c: Object.keys(e.keys).length, u: 'record' }); });
      Object.keys(NOTES.people).forEach(function (k) { if (ai[k]) return; var e = NOTES.people[k]; out.push({ t: 'person', v: e.name, n: e.name, c: Object.keys(e.on).length, u: 'record' }); });
      sgNotesDone = true;
    }
    if (LEDGER) { LEDGER.names.forEach(function (nm) { out.push({ t: 'playlist', v: nm, n: nm, c: Object.keys(LEDGER.byName[nm]).length, u: 'track' }); }); sgLedgerDone = true; }
    out.forEach(function (o) { o.k = norm(o.n); if (o.by) o.artistKey = norm(o.by); });
    return out;
  }
  var SGKIND = { track: 'Track', wall: 'Your shelf', take: 'Film', shop: 'Your shelf', flip: 'Your shelf', index: 'Browse', contents: 'Guide', start: 'Guide', night: 'Plan', issues: 'Your years', drift: 'Chart', playlist: 'Playlist', artist: 'Artist', record: 'Record', label: 'Label', person: 'Credits', crate: 'Crate', year: 'Released', lyear: 'Your year' };
  var SGPRI = { artist: 0, playlist: 1, label: 1, track: 2, record: 3, crate: 4, person: 5 };
  function sgFind(q) {
    var k = norm(q); if (k.length < 2) return [];
    if (!SGIDX || (!sgNotesDone && NOTES) || (!sgLedgerDone && LEDGER)) SGIDX = sgIndex();
    var hits = [], words = k.split(' ');
    SGIDX.forEach(function (o) {
      var r = o.k === k ? 0 : o.k.indexOf(k) === 0 ? 1 : o.k.indexOf(' ' + k) >= 0 ? 2 : -1;
      // Allow artist and title fragments in either order without burying exact matches.
      if (r < 0 && words.length > 1 && o.artistKey) {
        var title = false, artist = false;
        for (var j = 0; j < words.length; j++) {
          var inTitle = o.k.indexOf(words[j]) >= 0, inArtist = o.artistKey.indexOf(words[j]) >= 0;
          if (!inTitle && !inArtist) return;
          title = title || inTitle;
          artist = artist || inArtist;
        }
        if (title && artist) r = 3;
      }
      if (r >= 0) hits.push([r, SGPRI[o.t], -o.c, o]);
    });
    hits.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    var res = hits.slice(0, 6).map(function (h) { return h[3]; });
    if (/^(19|20)\d\d$/.test(q.trim())) { var y = +q.trim(); if (y >= 2012 && y <= new Date().getFullYear()) res.unshift({ t: 'lyear', v: String(y), n: 'Your ' + y, c: 0 }); res.unshift({ t: 'year', v: String(y), n: String(y), c: 0 }); }
    [['walk', /^(walk|the map|map)/], ['records', /^(sleeve|sleeve notes|my records|on the shelf|shelf|vinyl)/], ['labels', /^(labels?$|all labels)/], ['crates', /^(crates?$|all crates)/], ['playlists', /^(playlists?$|all playlists)/]].forEach(function (x) { if (k.length >= 3 && x[1].test(k)) res.unshift({ t: 'index', v: x[0], n: IDX[x[0]][0] + ': browse and search', c: 0 }); });
    if (k.length >= 3 && /^(flip|the crate|crate dig|dig the|record bin|shelf|vinyl|my records)/.test(k)) res.unshift({ t: 'flip', v: 'all', n: 'Flip the crate', c: 0 });

    if (k.length >= 3 && /^(wall|sleeve wall|mosaic|sleeves within|portrait|cover wall|covers)/.test(k)) res.unshift({ t: 'wall', v: 'all', n: 'The sleeve wall', c: 0 });
    if (k.length >= 3 && /^(contents|everything|features|all features|what can)/.test(k)) res.unshift({ t: 'contents', v: 'all', n: 'Contents: everything in the archive', c: 0 });
    if (k.length >= 3 && /^(start|help|how |how to|tour|new here|where do i)/.test(k)) res.unshift({ t: 'start', v: 'here', n: 'Start here: five ways in', c: 0 });
    if (k.length >= 3 && /^(build|night|party|dinner|wedding|birthday|bbq|barbecue|lunch|playlist for|set for|plan)/.test(k)) res.unshift({ t: 'night', v: 'mine', n: 'Build a night', c: 0 });
    if (k.length >= 3 && ('issues'.indexOf(k) === 0 || 'all issues'.indexOf(k) === 0 || 'year in music'.indexOf(k) === 0)) res.unshift({ t: 'issues', v: 'all', n: 'Your years', c: 0 });
    if (k.length >= 3 && ('taste drift'.indexOf(k) === 0 || 'drift'.indexOf(k) === 0 || 'genres by year'.indexOf(k) === 0)) res.unshift({ t: 'drift', v: 'all', n: 'Taste drift', c: 0 });
    return res.slice(0, 7);
  }
  function sgMount(input, host) {
    if (!input || !host || input.dataset.rfSg) return;
    input.dataset.rfSg = '1';
    var box = doc.createElement('div'), id = 'rf-suggestions-' + (input.id || 'page');
    box.id = id; box.className = 'rf-suggest'; box.setAttribute('role', 'listbox'); box.hidden = true; host.appendChild(box);
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-label', 'Search artists, tracks, records and credits');
    input.setAttribute('aria-controls', id); input.setAttribute('aria-expanded', 'false');
    input.setAttribute('autocomplete', 'off'); input.setAttribute('enterkeyhint', 'search');
    var hi = -1, items = [], tmr = 0, before = '', pending = 0;
    function paint() {
      input.removeAttribute('aria-activedescendant');
      box.querySelectorAll('[role="option"]').forEach(function (a, i) {
        a.classList.toggle('is-hi', i === hi); a.setAttribute('aria-selected', String(i === hi));
        if (i === hi) {
          input.setAttribute('aria-activedescendant', a.id);
          a.scrollIntoView({block: 'nearest', inline: 'nearest'});
        }
      });
    }
    function hide() {
      clearTimeout(tmr); pending++; box.hidden = true; hi = -1;
      input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
    }
    function update() {
      var q = input.value || '', serial = ++pending;
      if (doc.activeElement !== input || q.trim().length < 2) { hide(); return; }
      if (!NOTES || !LEDGER) Promise.all([loadNotes(), loadLedger()]).then(function () {
        if (pending === serial && hi === -1 && input.value === q) update();
      });
      items = sgFind(q);
      var list = input.classList.contains('rf-barfind-i') ? 'Search the list' : 'Show ' + plural(filtered.length, 'track');
      box.innerHTML = items.map(function (o, i) {
        var cnt = o.t === 'track' ? o.year || '' : o.c ? plural(o.c, o.u === 'record' ? 'record' : 'track') : '';
        return '<div id="' + id + '-' + i + '" class="rf-sg-i" role="option" data-i="' + i + '"><span class="rf-sg-k">' + (o.t === 'record' && o.c === 1 && o.one ? 'Single' : SGKIND[o.t]) + '</span><span class="rf-sg-n">' + E(o.n) + (o.by ? ' <em>' + E(o.by) + '</em>' : '') + '</span><small>' + cnt + '</small></div>';
      }).join('') + '<div id="' + id + '-list" class="rf-sg-f" role="option" data-i="' + items.length + '">' + list + ' for “' + E(q.trim()) + '”' + (credPeople(q).length ? ', including credits' : '') + '<span class="rf-sg-enter">Enter</span></div>';
      hi = -1; box.hidden = false; box.scrollTop = 0; input.setAttribute('aria-expanded', 'true'); paint();
    }
    function commit() {
      var v = input.value.trim();
      hide(); input.blur();
      if (input.classList.contains('rf-barfind-i')) {
        var target = $('#search'); target.value = v;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (room.classList.contains('open')) { keepList = true; shut(); }
      if (phone()) window.scrollTo(0, 0);
    }
    function pick(i) {
      var o = items[i];
      if (!o) { commit(); return; }
      hide(); input.blur();
      if (input.value !== before) { input.value = before; input.dispatchEvent(new Event('input', { bubbles: true })); }
      go(o.t, o.v);
    }
    input.addEventListener('input', function () { hide(); tmr = setTimeout(update, 90); });
    input.addEventListener('focus', function () { before = input.value; if (input.value) update(); });
    input.addEventListener('blur', hide);
    input.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (!box.hidden && hi >= 0) pick(hi); else commit();
      } else if (!box.hidden && e.key === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation(); hide();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (box.hidden) { clearTimeout(tmr); update(); }
        if (box.hidden) return;
        e.preventDefault();
        var size = items.length + 1;
        hi = (hi < 0 && e.key === 'ArrowUp') ? size - 1 : (hi + (e.key === 'ArrowDown' ? 1 : -1) + size) % size;
        paint();
      }
    });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) { var a = e.target.closest('[role="option"]'); if (!a) return; e.preventDefault(); pick(+a.dataset.i); });
  }
  function sgInit() {
    sgMount($('#search'), $('.rf-navsearch')); sgMount($('#mobile-search'), $('.rf-msearch'));
    sgMount($('.rf-barfind-i', room), $('.rf-barfind', room));
  }
  sgInit(); setTimeout(sgInit, 1600);
  var TIPS = { 'Full archive A–Z': 'Every track, A to Z by artist, with the filters cleared', 'Last 30 days': 'Tracks added in the last 30 days', 'Last 60 days': 'Tracks added in the last 60 days', 'Last 90 days': 'Tracks added in the last 90 days', 'This year': 'Tracks added this year',
    'The Selector': 'Find me a mix: type a mood, a place or an artist, get 25 tracks in order', 'Build a night': 'Plan the music for a night, hour by hour', 'Your years': 'Every year since 2012 as a magazine issue', 'Contents': 'Everything the archive can do, on one page',
    'The sleeve wall': 'The covers of your records as one wall', 'Flip the crate': 'Flip through the records on your shelf', 'Random mix': 'A random set from the list as it is filtered now', 'Shuffle': 'Shuffle the list as it is filtered now', 'Stats': 'Charts of the whole archive and your listening',
    'Remember these?': 'Tracks you played a lot and have not touched in two years', 'Connect to Spotify': 'Sign in to Spotify to play whole tracks and save playlists' };
  function toolsTidy() {
    var rd = $('#rediscover-btn'); if (rd && !rd.dataset.rf) { rd.dataset.rf = '1'; rd.textContent = 'Remember these?'; rd.onclick = function (e) { e.preventDefault(); go('remember', '1'); }; }
    $$('.cc-inner a[href="gigs.html"]').forEach(function (a) { if (!/↗/.test(a.textContent)) a.textContent = a.textContent.replace(/\s+$/, '') + ' ↗'; a.title = 'Opens the Gig Radar page: upcoming gigs by artists in the archive'; });
    $$('.cc-inner button, .cc-inner .time-chip').forEach(function (b) { var k = b.textContent.replace(/[\d,]+$/, '').replace(/^[^A-Za-z]+/, '').trim(); if (TIPS[k] && !b.title) b.title = TIPS[k]; });
    var di = $('#dig-inline-input'); if (di) di.placeholder = 'Similar artists: type an artist…';
    $$('#mobile-bar *').forEach(function (el) { if (el.children.length === 0 && /^Dig deeper$/i.test(el.textContent.trim())) el.textContent = 'Similar artists'; });
    $$('.sort-btn').forEach(function (s) { var t = s.textContent.trim(); if (t === 'Recent') { s.textContent = 'Added'; s.title = 'Newest additions first'; } else if (t === 'A–Z') { s.textContent = 'Artist'; s.title = 'A to Z by artist'; } });
    $$('thead th').forEach(function (th) {
      var w = th.firstChild; if (w && w.nodeType === 3 && /Archived/.test(w.nodeValue)) w.nodeValue = w.nodeValue.replace('Archived', 'Added');
      var t = th.textContent.trim().toLowerCase();
      var tip = /^artist/.test(t) ? 'Click a name to open their page. Alt-click filters the list to them.' : /^track/.test(t) ? 'Click a title to play it' : /^album/.test(t) ? 'Click an album to open the record' : /^year/.test(t) ? 'Click a year to open it' : /^added/.test(t) ? 'When it went into the archive' : /^plays/.test(t) ? 'Your Spotify plays. Click a number to open the track' : '';
      if (tip && !th.title) th.title = tip;
    });
  }
  toolsTidy(); setTimeout(toolsTidy, 1500); setTimeout(toolsTidy, 4000);
  function dnaTips() { $$('.tag-chip').forEach(function (c) { if (!c.title) c.title = 'Tracks in your playlist “' + (c.dataset.tag || c.textContent.replace(/[\d,]+$/, '').trim()) + '”'; }); }
  dnaTips(); setTimeout(dnaTips, 1500); setTimeout(dnaTips, 4000);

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
    var pressing = /^pressing:(\d+)$/.exec(String(v));
    if (pressing) {
      var id = pressing[1], ids = didIndex()[id], note = NOTES && NOTES.raw && NOTES.raw.notes['d' + id];
      if (!ids || !note || note.k !== 'owned') return [];
      var record = groupRecords(ids)[0], identity = shelfCredit(id, DATA[ids[0]]);
      record.album = identity.album;
      record.artist = identity.artist;
      record.various = identity.artist === 'Various Artists';
      record.pressing = true;
      return [record];
    }
    var parts = String(v).split('|'), ry = +parts[1] > 1900 ? +parts[1] : 0, alk = normTitle(parts[0]) || norm(parts[0]), idxs = [];
    DATA.forEach(function (t, i) { if ((normTitle(t.al) || norm(t.al)) === alk && (!ry || !yr(t) || Math.abs(yr(t) - ry) <= 1)) idxs.push(i); });
    if (idxs.length) { var a0 = {}, inI = {}; idxs.forEach(function (i) { a0[norm(primary(DATA[i]))] = 1; inI[i] = 1; }); DATA.forEach(function (t, i) { if (!inI[i] && (normTitle(t.al) || norm(t.al)) === alk && a0[norm(primary(t))]) idxs.push(i); }); }
    return idxs.length ? groupRecords(idxs) : [];
  }
  function bigArt(r) { var tracks = r.idx.map(function (i) { return DATA[i]; }), u = r.pressing ? pressingArt(r.did, tracks, r.note) : artFor(tracks, r.did); return u ? String(u).replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273') : ''; }
  var snAkaSeen = {};
  function snAkaName(a) { return a.replace(/(^|\s|-)([a-z])/g, function (m, s, c) { return s + c.toUpperCase(); }); }
  function snAkaFix(nm) {
    var k = String(nm || '').replace(/\s*\(\d+\)\s*$/, '').trim().toLowerCase(), a = typeof CREDIT_ALIAS !== 'undefined' && CREDIT_ALIAS[k];
    return a && a !== k && sameNameVariant(k, a) ? snAkaName(a) : nm;
  }
  function snAka(nm) {
    var k = String(nm || '').replace(/\s*\(\d+\)\s*$/, '').trim().toLowerCase(), a = typeof CREDIT_ALIAS !== 'undefined' && CREDIT_ALIAS[k];
    if (!a || a === k || sameNameVariant(k, a) || snAkaSeen[k]) return '';
    snAkaSeen[k] = 1;
    return ' <span class="rf-sn-aka">(' + E(snAkaName(a)) + ')</span>';
  }
  function snTrackCredits(n, title) {
    var key = snKey(title), own = (n.tc && n.tc[key] && n.tc[key].cr) || [], first = (n.otc && n.otc[key]) || [];
    /* Credits from the first release join the line unless the same person is already there for the same thing. */
    var merged = own.map(function (c) { return [c[0], c[1].slice()]; });
    first.forEach(function (c) {
      var role = String(c[0]).toLowerCase(), have = merged.find(function (m) { return String(m[0]).toLowerCase() === role; });
      var known = function (nm) { return merged.some(function (m) { return m[1].some(function (x) { var a = canonName(x), b = canonName(nm); return a === b || sameNameVariant(a, b); }) && (String(m[0]).toLowerCase() === role || roleWord(m[0]) === roleWord(c[0])); }); };
      var add = c[1].filter(function (nm) { return !known(nm); });
      if (!add.length) return;
      if (have) have[1] = have[1].concat(add); else merged.push([c[0], add]);
    });
    own = merged; first = [];
    function line(list) { return list.map(function (c) { return '<i>' + E(String(c[0]).toLowerCase()) + '</i> ' + c[1].map(function (nm) { return '<a href="#" class="rf-l" data-go="' + (artistIndex()[norm(nm)] ? 'artist' : 'person') + '" data-v="' + E(nm) + '">' + E(snAkaFix(nm)) + '</a>' + snAka(nm); }).join(', '); }).join(' · '); }
    if (!own.length && !first.length) return '';
    return '<span class="rf-sn-tcr">' + line(own) + (first.length ? (own.length ? ' · ' : '') + '<i>first release:</i> ' + line(first) : '') + '</span>';
  }
  function openSleeve(v) {
    var requested = current;
    Promise.all([loadNotes(), loadBought(), loadLedger(), /^pressing:/.test(v) ? loadShelfCredits() : null]).then(function () {
      if (requested && requested.t === 'jacket' && current !== requested) return;
      var recs = recsForId(v); if (!recs.length) return;
      var r0 = ownedRec(recs) || splitRecs(recs).full[0] || recs[0], sib = [];
      if (!r0.various && r0.artist) { var ai = artistIndex()[norm(r0.artist)]; if (ai) sib = splitRecs(groupRecords(ai)).full.sort(function (a, b) { return (a.year || 9999) - (b.year || 9999); }); }
      var at = -1; if (r0.did) sib.forEach(function (r, k) { if (at < 0 && String(r.did) === String(r0.did)) at = k; });
      sib.forEach(function (r, k) { if (at < 0 && normTitle(r.album) === normTitle(r0.album)) at = k; });
      if (at >= 0 && ownedRec([r0])) sib[at] = r0;
      if (at < 0) { sib = [r0]; at = 0; }
      snList = sib; snPos = at; paintSleeve();
      if (requested && requested.t === 'jacket') { room.inert = true; snEl.setAttribute('aria-modal','true');
        if (!(requested.o && requested.o.wallCue && focusWallCue(r0))) $('.rf-sn-x',snEl).focus({preventScroll:true}); }
    });
  }
  function stepSleeve(d) { if (snList.length < 2) return; snPos = (snPos + d + snList.length) % snList.length; paintSleeve(); }
  function closeSleeve(quiet) {
    if (!quiet && current && current.t === 'jacket') { if (pos > 0) history.back(); else go('shop','all'); return; }
    room.inert = false;
    if (!snEl) return;
    snEl.removeAttribute('aria-modal'); snEl.classList.remove('on'); body.classList.remove('rf-sn-open'); }
  function paintSleeve() { snAkaSeen = {};
    var r = snList[snPos]; if (!r) return;
    if (!snEl) {
      snEl = doc.createElement('div'); snEl.className = 'rf-sn'; snEl.setAttribute('role', 'dialog'); snEl.setAttribute('aria-label', 'Sleeve notes'); body.appendChild(snEl);
      snEl.addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('.rf-sn-x')) { closeSleeve(); return; }
        if (t.closest('[data-sleeve-deck]') && current && current.t === 'jacket') {
          var pressing = snList[snPos], book = $('.rf-sn-art .rf-turn-f',snEl);
          if (pressing && pressing.did) {
            discTakeoff = book && book.getBoundingClientRect();
            go('deck',String(pressing.did),{under:displayedFloor,fromJacket:true});
          }
          return;
        }
        if (t.closest('.rf-turn-btn') || t.closest('.rf-sn-turn')) { var tc = $('.rf-sn-turn', snEl); if (tc) { tc.classList.toggle('on'); var tb = $('.rf-turn-btn', snEl); if (tb) tb.textContent = tc.classList.contains('on') ? 'Turn it back' : 'Turn it over'; } return; }
        var nv = t.closest('[data-sn]'); if (nv) { stepSleeve(+nv.dataset.sn); return; }
        var p = t.closest('.rf-play'); if (p && p.dataset.q) { e.preventDefault(); playQueue(JSON.parse(p.dataset.q), +(p.dataset.qi || 0)); return; }
        var g = t.closest('[data-go]'); if (g) { e.preventDefault(); closeSleeve(true); go(g.dataset.go, g.dataset.v); return; }
      });
      snEl.addEventListener('touchstart', function (e) { snX = e.touches[0].clientX; }, { passive: true });
      snEl.addEventListener('touchend', function (e) { if (snX == null) return; var dx = e.changedTouches[0].clientX - snX; snX = null; if (Math.abs(dx) > 70) stepSleeve(dx < 0 ? 1 : -1); });
    }
    var n = r.note || {}, tracks = r.idx.map(function (i) { return DATA[i]; }), u = bigArt(r);
    var fallback = r.pressing ? '<span class="rf-sl is-spine is-big rf-sn-spine"><em>' + E(r.artist) + '</em><span>' + E(r.album) + '</span><b>' + E(n.l || '') + '</b></span>' : sleeve(tracks, r.did, 480, 'rf-sn-spine', r);
    var art = u ? '<img src="' + E(u) + '" alt="' + E(r.album) + ' cover">' : fallback;
    var labs = (r.labels || []).map(function (l) { var c = cleanCat(l.cat); return '<a href="#" class="rf-l" data-go="label" data-v="' + E(l.name) + '">' + E(l.name) + '</a>' + (c ? ' <span class="rf-sn-cat">' + E(c) + '</span>' : ''); }).join(' / ');
    var sleeveYear = r.pressing && n.y || r.year;
    var top = [labs, sleeveYear ? String(sleeveYear) : '', n.f ? E(n.f) : ''].filter(Boolean).join('<span class="rf-dot"> · </span>');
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
          '<span class="rf-sn-pc">' + (l && l.pc ? plural(l.pc, 'play') : '') + '</span><span class="rf-sn-dur">' + E(x[2] || '') + '</span>' + snTrackCredits(n, x[1]) + '</li>';
      }).join('') + '</ol>';
    }).join('');
    /* every credit a door */
    var crs = (n.cr || []).map(function (c) { return '<div class="rf-sn-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (nm) { return '<a href="#" class="rf-l" data-go="' + (artistIndex()[norm(nm)] ? 'artist' : 'person') + '" data-v="' + E(nm) + '">' + E(snAkaFix(nm)) + '</a>' + snAka(nm); }).join(', ') + '</span></div>'; }).join('');
    /* the pressing, your copy, your listening */
    var facts = [];
    if (n.co) facts.push(['Country', E(n.co)]);
    if (n.o && n.o.y) facts.push(['First released', E([n.o.y, n.o.l, n.o.co].filter(Boolean).join(' · '))]);
    if (n.y && n.o && n.o.y && +n.y !== +n.o.y) facts.push(['This pressing', E(n.y)]);
    if (n.st && n.st.length) facts.push(['Style', E(n.st.join(', '))]);
    var listedPlaces = new Set();
    (n.at || []).forEach(function (c) { var place = JSON.stringify(c); if (!listedPlaces.has(place)) { listedPlaces.add(place); facts.push([E(c[0]), E(c[1])]); } });
    if (n.k === 'owned') facts.push(['Your copy', (function () { var bt = boughtText(r.did || n.u); return E(bt.indexOf('on your shelf') >= 0 ? bt.replace(/^, /, '') : 'on your shelf' + bt); })()]);
    var pc = r.lines.reduce(function (s, l) { return s + (l.pc || 0); }, 0); if (pc) facts.push(['Your plays', plural(pc, 'play') + ' across ' + plural(r.lines.length, 'track')]);
    var da = Infinity; r.idx.forEach(function (i) { if (DATA[i].da && DATA[i].da < da) da = DATA[i].da; }); if (da < Infinity) facts.push(['In the archive', 'since ' + ym(da)]);
    var pls = {}; r.idx.forEach(function (i) { plOf(DATA[i]).forEach(function (x) { pls[x[0]] = 1; }); });
    var plHtml = Object.keys(pls).length ? '<div class="rf-sn-pls"><span>In your playlists</span>' + Object.keys(pls).slice(0, 12).map(function (k) { return '<a href="#" class="rf-l" data-go="playlist" data-v="' + E(k) + '">' + E(k) + '</a>'; }).join(', ') + '</div>' : '';
    var prev = snList.length > 1 ? snList[(snPos - 1 + snList.length) % snList.length] : null, next = snList.length > 1 ? snList[(snPos + 1) % snList.length] : null;
    var by = r.various ? 'Various Artists' : r.pressing && !artistIndex()[norm(r.artist)] ? E(r.artist) : '<a href="#" class="rf-l" data-go="artist" data-v="' + E(r.artist) + '">' + E(r.artist) + '</a>';
    snEl.innerHTML = '<div class="rf-sn-bar">' + (prev ? '<button type="button" class="rf-sn-nav" data-sn="-1" title="Previous record: ' + E(prev.album) + '">‹ <em>Previous record</em><span>' + E(prev.album) + '</span></button>' : '<span></span>') +
      '<span class="rf-sn-count">' + (snList.length > 1 ? (snPos + 1) + ' of ' + snList.length + ' records by ' + E(r.artist) : 'Sleeve notes') + '</span>' +
      (next ? '<button type="button" class="rf-sn-nav" data-sn="1" title="Next record: ' + E(next.album) + '"><em>Next record</em><span>' + E(next.album) + '</span> ›</button>' : '<span></span>') +
      '<button type="button" class="rf-sn-x" aria-label="Close the sleeve notes" title="Close the sleeve notes (Esc)">' + SVG.x + '</button></div>' +
      '<div class="rf-sn-in"><div class="rf-sn-art"><div class="rf-sn-turnbox"><div class="rf-turn rf-sn-turn" title="Turn it over"><div class="rf-turn-f">' + art + '</div><div class="rf-turn-b">' + backSleeve({ a: r.various ? 'Various Artists' : r.artist, al: r.album, art: u, n: n }) + '</div></div></div><button type="button" class="rf-btn rf-turn-btn">Turn it over</button>' + (current && current.t === 'jacket' && !(current.o && current.o.under && current.o.under.t === 'wall') && r.did && SHOP && SHOP.recs.some(function (item) { return item.did === String(r.did); }) ? '<button type="button" class="rf-btn rf-sn-deck-btn" data-sleeve-deck>Put it on the deck</button>' : '') + (r.did && typeof pressingAtlas !== 'undefined' && pressingAtlas.ids.indexOf(String(r.did)) >= 0 && !(current && current.t === 'jacket' && current.o && current.o.under && current.o.under.t === 'wall') ? '<button type="button" class="rf-btn rf-sn-wall" data-go="wall" data-v="' + E(r.did) + '">See it on the wall</button>' : '') + '</div><div class="rf-sn-back">' +
      (top ? '<div class="rf-sn-top">' + top + '</div>' : '') + '<h1>' + E(r.album) + '</h1><p class="rf-sn-by">' + by + '</p>' +
      '<div class="rf-sn-cols"><section class="rf-sn-tl"><h3>Tracks</h3>' + tlHtml + '</section>' + (crs || n.ocr ? '<section class="rf-sn-crs">' + (crs ? '<h3>Credits</h3>' + crs : '') + (n.ocr ? '<h3 class="rf-sn-orig">On the original release' + (n.o && n.o.y ? ' (' + E(n.o.y) + ')' : '') + '</h3>' + n.ocr.map(function (c) { return '<div class="rf-sn-cr"><span>' + E(c[0]) + '</span><span>' + c[1].map(function (nm) { return '<a href="#" class="rf-l" data-go="' + (artistIndex()[norm(nm)] ? 'artist' : 'person') + '" data-v="' + E(nm) + '">' + E(snAkaFix(nm)) + '</a>' + snAka(nm); }).join(', ') + '</span></div>'; }).join('') : '') + '</section>' : '') + '</div>' +
      (facts.length ? '<dl class="rf-sn-facts">' + facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('') + '</dl>' : '') + plHtml +
      (r.did ? '<p class="rf-sn-src"><a href="https://www.discogs.com/release/' + E(r.did) + '" target="_blank" rel="noopener">Discogs ↗</a></p>' : '') +
      '</div></div>';
    snEl.classList.add('on'); body.classList.add('rf-sn-open'); snEl.scrollTop = 0;
    if (room.classList.contains('open') && !(current && current.t === 'jacket')) { var rbar = $('.rf-room-bar', room).getBoundingClientRect(); snEl.style.top = Math.max(0, Math.round(rbar.bottom)) + 'px'; snEl.classList.add('rf-sn-under'); } else { snEl.style.top = ''; snEl.classList.remove('rf-sn-under'); }
    fitBack($('.rf-sn-turn .rf-turn-b', snEl));
    var im = $('.rf-sn-art img', snEl);
    if (u) sleeveColour(u.replace('ab67616d0000b273', 'ab67616d00004851')).then(function (col) { if (col && snList[snPos] === r) snEl.style.setProperty('--sn-tint', col); }); else snEl.style.removeProperty('--sn-tint');
    if (im) im.addEventListener('error', function () { im.replaceWith(doc.createRange().createContextualFragment(fallback)); });
  }

  /* ---------- the back of a sleeve, set like an LP back: sides, times, players, label (28 Nov 2026) ---------- */
  function fitBack(root) {
    var s = root && $('.rf-bk', root), sd = s && $('.rf-bk-sides', s); if (!sd) return;
    function over() { return sd.scrollHeight > sd.clientHeight + 2; }
    if (over() && s.classList.contains('is-big')) { s.classList.remove('is-big'); }
    if (over()) s.classList.add('is-small');
    if (over()) s.classList.add('is-tight');
  }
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

  /* The listening deck reads the pressing's running order. The cue and the audio transport are independent. */
  var digDeck = null;
  function digDeckOpen() { return !!digDeck; }
  function deckSides(record) {
    var tracks = (didIndex()[record.did] || []).map(function (i) { return DATA[i]; }), groups = [], bySide = {};
    function trackName(s) { return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
    function sideOf(p) {
      if (/^\d+[A-Z]+$/.test(p)) return p;
      if (/^(This|That) Side$/i.test(p)) return p;
      var m = /^([A-Z]+)\d*$/.exec(p);
      return m ? m[1] : '';
    }
    var list = record.n && record.n.tl || [];
    if (!list.length) list = tracks.map(function (t) { return ['', t.t, '']; });
    list.forEach(function (row) {
      var pos = String(row[0] || '').trim(), title = String(row[1] || '').trim();
      if (/^(CD|DVD|MP3)\s*\d/i.test(pos) || !title) return;
      var name = sideOf(pos), side = bySide[name];
      if (!side) { side = { name: name, cuts: [] }; bySide[name] = side; groups.push(side); }
      var timing = /^(\d+):([0-5]\d)$/.exec(String(row[2] || '').trim());
      var matches = tracks.filter(function (t) { return isSp(t) && trackName(t.t) === trackName(title); });
      var sids = Array.from(new Set(matches.map(function (t) { return t.sid; })));
      side.cuts.push({ pos: pos, title: title, duration: timing ? timing[0] : '', seconds: timing ? 60 * (+timing[1]) + (+timing[2]) : 0, sid: sids.length === 1 ? sids[0] : '' });
    });
    groups.forEach(function (side) {
      side.timed = side.cuts.every(function (cut) { return cut.seconds > 0; });
      var total = side.timed ? side.cuts.reduce(function (n, cut) { return n + cut.seconds; }, 0) : side.cuts.length;
      var at = 0;
      side.cuts.forEach(function (cut) { cut.start = at; at += (side.timed ? cut.seconds : 1) / total; cut.end = at; });
    });
    return groups;
  }
  function closeDigDeck(restoreFocus) {
    if (!digDeck) return;
    var state = digDeck; digDeck = null;
    if (state.frame) cancelAnimationFrame(state.frame);
    if (state.closeAudio) state.closeAudio();
    if (state.el.open && state.el.close) state.el.close();
    state.el.remove(); body.classList.remove('rf-deck-open');
    if (restoreFocus !== false && state.trigger && state.trigger.isConnected) state.trigger.focus({ preventScroll: true });
  }
  function openDigDeck(record) {
    if (!record) return false;
    if (digDeck && digDeck.record.did === record.did) return true;
    var trigger = doc.activeElement;
    closeDigDeck(false);
    var sides = deckSides(record); if (!sides.length) return false;
    var el = doc.createElement('dialog'); el.className = 'rf-deck'; el.setAttribute('aria-labelledby', 'rf-deck-title');
    var state = digDeck = { record: record, el: el, sides: sides, side: 0, cut: 0, trigger: trigger, frame: 0 };
    var note = record.n || {}, stamp = String(note.l || '').split(' / ')[0], split = splitLabel(stamp, knownLabels()) || {}, imprint = split.name || stamp;
    var speed = /\b(33(?:\s*[⅓⅔]|\s*1\/3)?|45|78)\s*RPM\b/i.exec(note.f || '');
    var sideLabel = function (s) { return !s.name ? 'Tracks' : / Side$/i.test(s.name) ? s.name : 'Side ' + s.name; };
    el.innerHTML = '<div class="rf-deck-shell"><header class="rf-deck-head"><span class="rf-deck-eyebrow">Listening deck</span><button type="button" data-deck-close>‹ Back to the crate</button></header>' +
      '<div class="rf-deck-content"><div class="rf-deck-island"><div class="rf-deck-machine">' +
      '<i class="rf-deck-fastener first"></i><i class="rf-deck-fastener second"></i><div class="rf-deck-platter"></div>' +
      '<div class="rf-deck-vinyl" aria-hidden="true"><div class="rf-deck-bands"></div><div class="rf-deck-paper"><span class="rf-deck-label-name">' + E(imprint || record.a) + '</span><span class="rf-deck-label-top">' + E(record.a) + '</span><small class="rf-deck-label-side"></small><i></i><span class="rf-deck-label-title">' + E(record.al) + '</span><span class="rf-deck-label-id">' + E(split.cat || '') + '</span></div></div>' +
      '<div class="rf-deck-touch" role="slider" tabindex="0" aria-label="Cue a groove" aria-valuemin="1"></div>' +
      '<div class="rf-deck-arm"><i class="rf-deck-weight"></i><i class="rf-deck-tube"></i><i class="rf-deck-elbow"></i><i class="rf-deck-cart"></i></div><i class="rf-deck-bearing"></i>' +
      '<div class="rf-deck-pitch" aria-hidden="true"><i></i></div><span class="rf-deck-brand" aria-hidden="true">DJ Archive</span><span class="rf-deck-machineplate" aria-hidden="true">' + E(speed ? speed[1] + ' RPM' : (note.co || '')) + '</span></div></div>' +
      '<section class="rf-deck-notes"><p class="rf-deck-credit">' + E(record.a) + '</p><h2 id="rf-deck-title">' + E(record.al) + '</h2><p class="rf-deck-pressing">' + E([stamp, note.y].filter(Boolean).join(' · ')) + '</p>' +
      '<div class="rf-deck-sides" aria-label="Record sides"></div><div class="rf-deck-running"><ol class="rf-deck-tracks" aria-label="Tracks on this side"></ol></div>' +
      '<div class="rf-deck-cue"><div><small>Stylus cue</small><span aria-live="polite"></span></div><button type="button" data-deck-play>Play track</button></div><button type="button" class="rf-deck-next-match" data-deck-match hidden></button><p class="rf-deck-instruction"></p></section></div></div>';
    body.appendChild(el); body.classList.add('rf-deck-open');
    if (el.showModal) el.showModal(); else el.setAttribute('open', '');
    if (record.art) {
      var jacket = doc.createElement('img');
      jacket.className = 'rf-deck-jacket'; jacket.alt = ''; jacket.src = record.art;
      jacket.addEventListener('error',function () { this.remove(); });
      var detail = $('.rf-deck-notes', el); detail.insertBefore(jacket,detail.firstChild);
    }
    var machine = $('.rf-deck-machine', el), touch = $('.rf-deck-touch', el), play = $('[data-deck-play]', el), cueText = $('.rf-deck-cue span', el);
    var list = $('.rf-deck-tracks', el), bands = $('.rf-deck-bands', el), sideBox = $('.rf-deck-sides', el), arm = $('.rf-deck-arm', el);
    var diameter = /\b(7|10|12)\s*["″]/.exec(note.f || ''), scale = diameter ? +diameter[1] / 12 : 1;
    var discRadius = 265 * scale, inner = scale < .7 ? 85 : scale < 1 ? 100 : 112, outer = discRadius - 14 * scale;
    machine.style.setProperty('--disc-size', (53 * scale) + '%');
    machine.style.setProperty('--label-size', (scale < .7 ? 49 : scale < 1 ? 43 : 37.2) + '%');
    machine.classList.toggle('is-single', scale < .7);
    var armLength = 433, dx = 408 - 827, dy = 338 - 114, pivotDistance = Math.hypot(dx, dy);
    function currentSide() { return sides[state.side]; }
    function setCue(index, moveList) {
      var s = currentSide(); state.cut = Math.max(0, Math.min(s.cuts.length - 1, index));
      var cut = s.cuts[state.cut], radius = outer - (outer - inner) * (cut.start + cut.end) / 2;
      var angle = Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, (pivotDistance * pivotDistance + armLength * armLength - radius * radius) / (2 * pivotDistance * armLength))));
      arm.style.setProperty('--cue-angle', (angle * 180 / Math.PI).toFixed(3) + 'deg');
      bands.querySelectorAll('i').forEach(function (band, i) { band.classList.toggle('is-cued', i === state.cut); });
      list.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-pressed', i === state.cut ? 'true' : 'false'); });
      cueText.textContent = (cut.pos ? cut.pos + ' · ' : '') + cut.title;
      touch.setAttribute('aria-valuenow', state.cut + 1); touch.setAttribute('aria-valuetext', cueText.textContent);
      play.disabled = !cut.sid; play.textContent = cut.sid ? 'Play track' : 'No audio match';
      play.setAttribute('aria-label', (cut.sid ? 'Play ' : 'No matched audio for ') + cut.title);
      var suggestion = $('[data-deck-match]', el);
      suggestion.hidden = true;
      if (!cut.sid) {
        var next = null;
        for (var offset = 0; offset < sides.length && !next; offset++) {
          var sIndex = (state.side + offset) % sides.length, source = sides[sIndex];
          var candidate = source.cuts.findIndex(function (item) { return !!item.sid; });
          if (candidate >= 0) next = { side: sIndex, cut: candidate, title: source.cuts[candidate].title };
        }
        if (next) {
          var destination = sides[next.side];
          suggestion.dataset.targetSide = next.side; suggestion.dataset.targetCut = next.cut;
          suggestion.textContent = 'Cue ' + next.title + (destination.name ? ' on ' + sideLabel(destination) : '');
          suggestion.hidden = false;
        }
      }
      if (moveList) { var active = list.children[state.cut]; if (active && list.scrollHeight > list.clientHeight) list.scrollTop = Math.max(0, active.offsetTop - list.offsetTop - list.clientHeight / 2 + active.offsetHeight / 2); }
    }
    function drawSide(index) {
      state.side = index; var s = currentSide();
      sideBox.innerHTML = sides.map(function (item, i) { return '<button type="button" data-deck-side="' + i + '" aria-pressed="' + (i === index) + '">' + E(sideLabel(item)) + '</button>'; }).join('');
      $('.rf-deck-label-side', el).textContent = s.name ? sideLabel(s) : '';
      list.innerHTML = s.cuts.map(function (c, i) { return '<li><button type="button" data-deck-cut="' + i + '"><span>' + E(c.pos || String(i + 1)) + '</span><span>' + E(c.title) + '</span><time>' + E(c.duration) + '</time></button></li>'; }).join('');
      bands.innerHTML = s.cuts.map(function (c) { var edge = 100 * (outer - (outer - inner) * c.start) / discRadius; return '<i style="width:' + edge.toFixed(3) + '%"></i>'; }).join('');
      touch.setAttribute('aria-valuemax', s.cuts.length);
      $('.rf-deck-instruction', el).textContent = (coarse ? 'Drag' : 'Click or drag') + ' across the grooves to cue.' + (s.cuts.length > 1 ? (s.timed ? ' Bands follow track lengths.' : ' Equal bands. Full timings unavailable.') : '');
      setCue(0, false);
    }
    function cueFromPoint(event) {
      var rect = machine.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width * 1000, y = (event.clientY - rect.top) / rect.height * 665;
      var radius = Math.hypot(x - 408, y - 338), p = Math.max(0, Math.min(1, (outer - radius) / (outer - inner)));
      var cuts = currentSide().cuts, next = cuts.findIndex(function (c) { return p < c.end; }); setCue(next >= 0 ? next : cuts.length - 1, true);
    }
    var dragId = null;
    function grab(event) {
      if (event.button || dragId !== null) return;
      var rect = machine.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width * 1000, y = (event.clientY - rect.top) / rect.height * 665;
      if (Math.hypot(x - 408, y - 338) > discRadius + 7 && !event.target.closest('.rf-deck-cart')) return;
      dragId = event.pointerId; touch.focus({ preventScroll: true }); machine.classList.add('is-lifted'); machine.setPointerCapture(event.pointerId);
      if (!event.target.closest('.rf-deck-cart')) cueFromPoint(event); event.preventDefault();
    }
    machine.addEventListener('pointerdown', grab);
    machine.addEventListener('pointermove', function (e) { if (dragId === e.pointerId) cueFromPoint(e); });
    function release(e) { if (dragId !== e.pointerId) return; dragId = null; machine.classList.remove('is-lifted'); }
    machine.addEventListener('pointerup', release); machine.addEventListener('pointercancel', release); machine.addEventListener('lostpointercapture', release);
    touch.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step || e.key === 'Home' || e.key === 'End') { e.preventDefault(); e.stopPropagation(); setCue(step ? state.cut + step : e.key === 'Home' ? 0 : currentSide().cuts.length - 1, true); }
    });
    function requestBack() { doc.dispatchEvent(new CustomEvent('rf-deck-close-request')); }
    el.addEventListener('cancel', function (e) { e.preventDefault(); requestBack(); });
    el.addEventListener('click', function (e) {
      var side = e.target.closest('[data-deck-side]'), cut = e.target.closest('[data-deck-cut]');
      if (side) { drawSide(+side.dataset.deckSide); $('[data-deck-side="' + state.side + '"]', el).focus({ preventScroll: true }); }
      else if (cut) setCue(+cut.dataset.deckCut, false);
      else if (e.target.closest('[data-deck-match]')) {
        var match = e.target.closest('[data-deck-match]'), targetSide = +match.dataset.targetSide, targetCut = +match.dataset.targetCut;
        if (targetSide !== state.side) drawSide(targetSide);
        setCue(targetCut, true); play.focus({ preventScroll: true });
      }
      else if (e.target.closest('[data-deck-close]')) requestBack();
      else if (e.target.closest('[data-deck-play]')) { var song = currentSide().cuts[state.cut]; if (song.sid) playQueue([song.sid], 0); }
    });
    drawSide(0);
    var bound = null;
    function audioUpdate(e) {
      if (digDeck !== state || !e || !e.data) return;
      // The controller reports playback; selecting a cue never starts rotation.
      var id = String(e.data.playingURI || '').split(':').pop();
      var mine = id && sides.some(function (s) { return s.cuts.some(function (c) { return c.sid === id; }); });
      machine.classList.toggle('is-playing', !!mine && e.data.isPaused === false && !e.data.isBuffering);
    }
    function syncController() {
      var ctrl = typeof _spController !== 'undefined' && _spController;
      if (ctrl && ctrl !== bound) { if (bound && bound.removeListener) { try { bound.removeListener('playback_update', audioUpdate); } catch (e) {} } bound = ctrl; try { ctrl.addListener('playback_update', audioUpdate); } catch (e) {} }
    }
    var clock = setInterval(syncController, 650); syncController();
    state.closeAudio = function () { clearInterval(clock); if (bound && bound.removeListener) { try { bound.removeListener('playback_update', audioUpdate); } catch (e) {} } };
    $('[data-deck-close]', el).focus({ preventScroll: true }); return true;
  }

  /* ---------- Flip the crate: the shelf as a record-shop bin, newest buy first (28 Nov 2026) ---------- */
  var BIN = null, binApi = null, binWatch = null;
  var shelfCredits = {}, shelfCreditsP;
  function loadShelfCredits() {
    if (shelfCreditsP) return shelfCreditsP;
    var oldCopies = fetch('discogs-values.csv').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; });
    shelfCreditsP = Promise.all([oldCopies, loadJSON('vinyl-records.json')]).then(function (sources) {
      // The older pressing catalogue starts with release_id,artist,title. Both text columns allow quoted commas and doubled quotes.
      var row = /^(\d+),("(?:[^"]|"")*"|[^,\r\n]*),("(?:[^"]|"")*"|[^,\r\n]*),/gm, match;
      function field(v) { return (v.charAt(0) === '"' ? v.slice(1, -1).replace(/""/g, '"') : v).trim(); }
      while ((match = row.exec(sources[0]))) shelfCredits[match[1]] = { artist: field(match[2]), album: field(match[3]) };
      (sources[1] || []).forEach(function (r) { shelfCredits[r.did] = { artist: String(r.a || '').replace(/;/g, ' / '), album: r.al || '', art: r.art || '' }; });
    });
    return shelfCreditsP;
  }
  function shelfCredit(did, first) {
    var credit = shelfCredits[did] || {}, name = String(credit.artist || primary(first)).replace(/\s+\(\d+\)/g, '').trim();
    if (/^Various(?: Artists)?$/i.test(name)) name = 'Various Artists';
    else if (norm(name) === norm(primary(first))) name = primary(first);
    return { artist: name, album: credit.album || first.al || first.t };
  }
  function pressingArt(did, tracks, note) {
    var owned = DCOV && DCOV[did], added = shelfCredits[did];
    if (owned && owned[0]) return owned[0];
    if (added && added.art) return added.art;
    // A single's recording match can belong to an entirely different release. Leave its jacket labelled if the pressing image is unavailable.
    return /\b7\s*["″]/.test((note || {}).f || '') ? '' : artFor(tracks, did);
  }
  function shelfRecs() {
    var notes = (NOTES && NOTES.raw && NOTES.raw.notes) || {}, di = didIndex(), recs = [];
    Object.keys(notes).forEach(function (key) {
      var n = notes[key] || {}; if (n.k !== 'owned') return;
      var did = key.replace(/^d/, ''), ids = di[did]; if (!ids || !ids.length) return;
      var ts = ids.map(function (i) { return DATA[i]; }), t = ts[0], credit = shelfCredit(did, t), u = pressingArt(did, ts, n), b = BOUGHT && BOUGHT[did] ? String(BOUGHT[did]) : '', da = 0;
      if (!b) { ts.forEach(function (x) { if (x.da && (!da || x.da < da)) da = x.da; }); if (da) b = String(da).slice(0, 4) + '-' + String(da).slice(4, 6) + '-00'; }
      var cc = {}, pc = 0, py = 0; ts.forEach(function (x) { var c0 = (x.c || [])[0] || 'Other'; cc[c0] = (cc[c0] || 0) + 1; pc += +x.pc || 0; py += +x.py || 0; }); var cr = Object.keys(cc).sort(function (p, q) { return cc[q] - cc[p]; })[0];
      recs.push({ did: did, a: credit.artist, al: credit.album, rid: 'pressing:' + did, art: u ? String(u).replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273') : '', n: n, b: b, da: da, c: cr, pc: pc, py: py });
    });
    recs.sort(function (a, b) { return a.b < b.b ? 1 : a.b > b.b ? -1 : 0; });
    return recs;
  }
  function binItems(crate) {
    var recs = shelfRecs().filter(function (r) { return !crate || r.c === crate; });
    var items = [], at = {}, by = {}, last = null;
    recs.forEach(function (r) { var y = r.b.slice(0, 4) || 'none'; by[y] = by[y] || { n: 0, c: 0 }; by[y].n++; if (r.b && catalogued(r.b)) by[y].c++; });
    recs.forEach(function (r) { var y = r.b.slice(0, 4) || 'none'; if (y !== last) { at[y] = items.length; items.push({ div: y, n: by[y].n, c: by[y].c }); last = y; } items.push(r); });
    return { items: items, at: at, total: recs.length };
  }
  function diggingCounter(v) {
    var years = Object.keys(BIN.at).sort().reverse();
    return '<section class="rf-dig-stage" data-crate="' + E(v) + '">' +
      '<div class="rf-dig-room" aria-hidden="true" inert></div>' +
      '<header class="rf-dig-head"><a class="rf-dig-exit" href="#" data-go="shop" data-v="all">← Shop floor</a>' +
      '<h2>' + E(v) + '</h2><span>' + E(plural(BIN.total, 'record')) + '</span></header>' +
      '<div class="rf-dig-bin rf-bin" tabindex="0" aria-label="' + E(v) + ' crate. Arrow keys flip records. Enter turns the sleeve over.">' +
      '<div class="rf-dig-tray" aria-hidden="true"><i></i><i></i></div><div class="rf-bin-lip" aria-hidden="true"></div></div>' +
      '<div class="rf-dig-ticket"><div class="rf-dig-entry" aria-live="polite"><div class="rf-bin-info"></div></div>' +
      '<div class="rf-dig-thread"></div></div>' +
      '<div class="rf-dig-foot"><div class="rf-dig-controls"><button type="button" data-dig-step="-1" aria-label="Previous sleeve">←</button>' +
      '<button type="button" data-dig-step="1" aria-label="Next sleeve">→</button>' +
      '<span class="rf-dig-how"><span class="rf-dig-desktop">Scroll to flip</span><span class="rf-dig-touch">Swipe to flip</span></span></div>' +
      '<div class="rf-dig-years"><span>Bought in</span><div class="rf-bin-years" aria-label="Jump to purchase year">' +
      years.map(function (y) { return '<button type="button" data-bin-y="' + E(y) + '">' + (y === 'none' ? 'Undated' : E(y)) + '</button>'; }).join('') + '</div></div></div></section>';
  }
  /* Paper remains visible while the printed jacket loads, or if it has no photograph. */
  function counterSleeve(it) {
    var label = String(it.n.l || '').split(' / ')[0];
    return '<div class="rf-dig-paper"><i aria-hidden="true"></i><span>' + E(label) + '</span><strong>' + E(it.a) + '</strong><small>' + E(it.al) + '</small></div>';
  }
  function flipPage(v) {
    var one = v && v !== 'all';
    BIN = binItems(one ? v : null);
    if (one && BIN.total) return diggingCounter(v);
    return head(one ? 'A bin in the shop' : 'Your shelf', one ? v : 'Flip the crate', (one ? E(plural(BIN.total, 'record') + ' in the ' + v + ' bin, newest buy first') + dot() + link('shop', 'all', 'back to the shop floor') : E(fmt(BIN.total) + ' records, newest buy first')) + '<span class="rf-bin-how">' + dot() + 'scroll, swipe or use the arrow keys to flip; tap the front sleeve to turn it over</span>', '', '', '') +
      '<div class="rf-bin-years">' + Object.keys(BIN.at).map(function (y) { return '<button type="button" data-bin-y="' + E(y) + '">' + (y === 'none' ? 'Undated' : E(y)) + '</button>'; }).join('') + '</div>' +
      '<div class="rf-bin" tabindex="0" aria-label="Your records in a crate. Arrow keys flip, Enter turns the front sleeve over."><div class="rf-bin-lip"></div></div><div class="rf-bin-info" aria-live="polite"></div>';
  }
  function mountBin() {
    var bin = $('.rf-bin', roomBody), info = $('.rf-bin-info', roomBody), yb = $('.rf-bin-years', roomBody); if (!bin || !BIN) return;
    var stage = bin.closest('.rf-dig-stage'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var normalLift = 24, singleLift = 38, flipFrom = 0, flipStarted = 0, flipDuration = 0;
    var items = BIN.items, els = [], pos = 0, target = 0, raf = 0, turned = -1, acc = 0, drag = null;
    var GY = 8, GZ = 40, ROT = 80, AHEAD = 14, BEHIND = 5, tabs = ['8%', '38%', '68%'], years = Object.keys(BIN.at);
    function size() {
      if (stage) {
        var size = Math.max(118, Math.min(438, bin.clientWidth * .66, bin.clientHeight * .69));
        normalLift = Math.min(32, bin.clientHeight * .055);
        singleLift = Math.min(65, bin.clientHeight * .11);
        bin.style.setProperty('--S', Math.round(size) + 'px');
        return;
      }
      var S = Math.max(170, Math.min(400, bin.clientWidth * 0.72, bin.clientHeight - (bin.clientWidth > 700 ? 190 : 150))); bin.style.setProperty('--S', Math.round(S) + 'px'); }
    items.forEach(function (it, i) {
      var el = doc.createElement('div'); el.className = 'rf-bin-rec' + (it.div ? ' is-div' : ''); el.dataset.i = i; el.style.display = 'none';
      if (it.div) {
        var yl = it.div === 'none' ? 'Undated' : it.div, sub = it.c ? (it.n - it.c ? plural(it.n - it.c, 'record') + ' bought, ' : '') + fmt(it.c) + ' already on the shelf' : plural(it.n, 'record') + ' bought';
        el.innerHTML = '<div class="rf-bin-dv"><span class="rf-bin-tab" style="left:' + tabs[years.indexOf(it.div) % 3] + '">' + E(yl) + '</span><b>' + E(yl) + '</b><small>' + E(sub) + '</small><i class="rf-bin-shade"></i></div>';
      } else el.innerHTML = '<div class="rf-turn"><div class="rf-turn-f">' + (it.art ? '' : '<span class="rf-bin-noart"><b>' + E(it.a) + '</b>' + E(it.al) + '</span>') + '<i class="rf-bin-shade"></i></div><div class="rf-turn-b"></div></div>';
      if (stage && it.div) el.querySelector('.rf-bin-dv').dataset.year = it.div === 'none' ? 'Undated' : it.div;
      if (stage && !it.div) {
        var seven = /(?:^|[^0-9])7\s*(?:"|″|inch)/i.test(it.n.f || '');
        el.classList.toggle('is-seven', seven);
        el.dataset.did = it.did;
        el.querySelector('.rf-turn-f').insertAdjacentHTML('afterbegin', counterSleeve(it));
        el.querySelector('.rf-turn').insertAdjacentHTML('afterbegin', '<i class="rf-dig-vinyl" aria-hidden="true"></i>');
      }
      bin.appendChild(el); els.push(el);
    });
    function place(el, d) {
      var t, o = 1, sh = 0, z;
      if (d >= 0) { t = 'translate3d(0,' + (-d * GY) + 'px,' + (-d * GZ) + 'px)'; if (d > AHEAD - 4) o = Math.max(0, (AHEAD - d) / 4); sh = Math.min(0.55, d * 0.05); z = 1000 - Math.round(d * 10); }
      else if (d > -1) { t = 'rotateX(' + (d * ROT) + 'deg)'; sh = -d * 0.35; z = 2000 + Math.round(d * 10); }
      else { var k = -d - 1; t = 'translate3d(0,0,' + (k * 9) + 'px) rotateX(' + (-ROT - k * 1.5) + 'deg)'; sh = 0.35 + k * 0.1; o = Math.max(0, 1 - k / BEHIND); z = 2000 + Math.round(d * 10); }
      if (stage && d >= 0) {
        var filed = Math.min(1, d), smallHeld = el.classList.contains('is-seven') && !el.classList.contains('is-reading');
        var lift = normalLift + (smallHeld ? singleLift : 0);
        t = 'translate3d(' + (-Math.min(d, 5) * 1.8) + 'px,' + (-lift * (1-filed) + filed * 18 - Math.min(d, 12) * 3) + 'px,' + (-d * 28) + 'px) rotateY(' + (-5 + filed * 3) + 'deg) rotateZ(' + (-2.8 + filed * 2.2 + Math.sin(+el.dataset.i) * filed) + 'deg) rotateX(' + (4 + filed * 57 + Math.min(d, 7)) + 'deg)';
        sh = Math.min(.66, d * .25);
      }
      if (stage && d < 0) o = Math.max(0, 1 + d);
      if (stage && el.classList.contains('is-seven') && !el.classList.contains('is-reading')) t += ' scale(' + (7 / 12) + ')';
      if (stage) el.classList.toggle('is-held', Math.abs(d) < .5);
      el.style.transform = t; el.style.opacity = o; el.style.zIndex = z;
      var s = el.querySelector('.rf-bin-shade'); if (s) s.style.opacity = sh;
    }
    function paint() {
      for (var i = 0; i < els.length; i++) {
        var d = i - pos, el = els[i];
        if (d < -BEHIND - 1 || d > AHEAD) { if (el.style.display !== 'none') { el.style.display = 'none'; el.classList.remove('is-held'); } continue; }
        if (el.style.display === 'none') { el.style.display = ''; var it = items[i], f = !it.div && it.art && !el.dataset.art ? el.querySelector('.rf-turn-f') : null; if (f) {
          if (stage) {
            var image = new Image();
            image.className = 'rf-dig-photo'; image.alt = ''; image.draggable = false;
            image.addEventListener('error', function () { this.hidden = true; });
            image.src = it.art; f.insertBefore(image, f.querySelector('.rf-bin-shade'));
          } else { f.style.backgroundImage = 'url("' + it.art.replace(/"/g, '%22') + '")'; }
          el.dataset.art = '1';
        } }
        place(el, d);
      }
    }
    function settle() {
      var c = Math.round(pos), it = items[c];
      if (turned >= 0 && turned !== c) { var tq = els[turned].querySelector('.rf-turn'); if (tq) tq.classList.remove('on'); els[turned].classList.remove('is-reading'); turned = -1; }
      if (it.div) info.innerHTML = '<div class="rf-bin-a">' + (it.div === 'none' ? 'No date on file' : 'Bought in ' + E(it.div)) + '</div><div class="rf-bin-meta">' + E(plural(it.n, 'record')) + '</div>';
      else {
        var n = 0; for (var j = 0; j <= c; j++) if (!items[j].div) n++;
        var bt = it.da ? 'added ' + ym(it.da) : boughtText(it.did).replace(/^, /, '');
        var by = artistIndex()[norm(it.a)] ? '<a href="#" class="rf-l" data-go="artist" data-v="' + E(it.a) + '">' + E(it.a) + '</a>' : E(it.a);
        info.innerHTML = '<div class="rf-bin-a">' + by + '</div><div class="rf-bin-al">' + E(it.al) + '</div>' +
          '<div class="rf-bin-meta">' + E([String(it.n.l || '').split(' / ')[0], it.n.y, bt].filter(Boolean).join(' · ')) + '<span class="rf-bin-n">' + n + ' / ' + BIN.total + '</span></div>' +
          '<div class="rf-bin-act"><button type="button" class="rf-btn" data-bin-turn="1">' + (turned === c ? 'Turn it back' : 'Turn it over') + '</button>' + (current && current.t === 'flip' && current.v && current.v !== 'all' ? '' : '') + '<button type="button" class="rf-btn" data-go="sleeve" data-v="' + E(it.rid) + '">Sleeve notes</button></div>';
      }
      if (stage) {
        var prevButton = $('[data-dig-step="-1"]', stage), nextButton = $('[data-dig-step="1"]', stage);
        prevButton.disabled = c === 0; nextButton.disabled = c === items.length - 1;
        if (!it.div) {
          var nfmt = String(it.n.f || ''), detail = [nfmt.split(',').slice(0, 2).join(','), it.n.co].filter(Boolean).join(' · ');
          var number = $('.rf-bin-n', info);
          number.textContent = 'Sleeve ' + n + ' of ' + BIN.total;
          info.insertBefore(number, info.firstChild);
          if (detail) { var spec = doc.createElement('div'); spec.className = 'rf-dig-format'; spec.textContent = detail; info.insertBefore(spec, $('.rf-bin-act', info)); }
        }
        paintDigThread(it);
      }
      var y = it.div || it.b.slice(0, 4) || 'none';
      [].forEach.call(yb.children, function (b) { b.classList.toggle('on', b.dataset.binY === y); });
    }
    function tick(now) {
      if (stage) {
        var fraction = Math.min(1, (now - flipStarted) / flipDuration);
        pos = fraction === 1 ? target : flipFrom + (target - flipFrom) * (1 - Math.pow(1 - Math.max(0, fraction), 3));
        paint();
        if (fraction === 1) { settle(); raf = 0; } else { raf = requestAnimationFrame(tick); }
        return;
      }
      var dl = target - pos;
      if (Math.abs(dl) < 0.002) { pos = target; paint(); settle(); raf = 0; return; }
      pos += dl * (Math.abs(dl) > 6 ? 0.12 : 0.2); paint(); raf = requestAnimationFrame(tick);
    }
    function goTo(i) { target = Math.max(0, Math.min(items.length - 1, Math.round(i))); if (stage) { flipFrom = pos; flipStarted = performance.now(); flipDuration = Math.min(540, 235 + Math.abs(target - pos) * 24); }
      if (calm) { if (raf) cancelAnimationFrame(raf); raf = 0; pos = target; paint(); settle(); } else if (!raf) raf = requestAnimationFrame(tick); }
    function turn() {
      var c = Math.round(pos), it = items[c]; if (!it || it.div) return;
      var el = els[c], b = el.querySelector('.rf-turn-b'), tn = el.querySelector('.rf-turn');
      if (!b.innerHTML) { b.innerHTML = backSleeve({ a: it.a, al: it.al, art: it.art, n: it.n }); fitBack(b); }
      tn.classList.toggle('on'); turned = tn.classList.contains('on') ? c : -1;
      if (stage) { el.classList.toggle('is-reading', turned === c); paint(); }
      var bb = $('[data-bin-turn]', info); if (bb) bb.textContent = turned === c ? 'Turn it back' : 'Turn it over';
    }
    bin.addEventListener('wheel', function (e) { e.preventDefault(); acc += Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(acc) > 40) { goTo(target + (acc > 0 ? 1 : -1)); acc = 0; } }, { passive: false });
    bin.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, p: pos, moved: false, el: e.target.closest('.rf-bin-rec') }; try { bin.setPointerCapture(e.pointerId); } catch (er) {} });
    bin.addEventListener('pointermove', function (e) {
      if (!drag) return; var dy = drag.y - e.clientY, dx = drag.x - e.clientX;
      if (stage && Math.abs(dx) > Math.abs(dy)) dy = dx;
      if (Math.abs(dy) > 6) { drag.moved = true; bin.classList.add('is-drag'); }
      if (drag.moved) { if (raf) { cancelAnimationFrame(raf); raf = 0; } pos = target = Math.max(0, Math.min(items.length - 1, drag.p + dy / 70)); paint(); }
    });
    function up() {
      if (!drag) return; bin.classList.remove('is-drag');
      if (drag.moved) goTo(pos); else if (drag.el) { var i = +drag.el.dataset.i; if (i === Math.round(pos)) turn(); else goTo(i); }
      drag = null;
    }
    bin.addEventListener('pointerup', up); bin.addEventListener('pointercancel', function () { if (drag && drag.moved) goTo(pos); drag = null; bin.classList.remove('is-drag'); });
    yb.addEventListener('click', function (e) { var b = e.target.closest('[data-bin-y]'); if (b) goTo(BIN.at[b.dataset.binY] + (items[BIN.at[b.dataset.binY] + 1] ? 1 : 0)); });
    info.addEventListener('click', function (e) {
      if (e.target.closest('[data-bin-turn]')) turn();
      if (e.target.closest('[data-bin-deck]')) {
        var record = items[Math.round(pos)];
        if (record && !record.div) doc.dispatchEvent(new CustomEvent('rf-deck-request', { detail: { record: record } }));
      }
    });
    if (stage) stage.addEventListener('click', function (e) {
      var step = e.target.closest('[data-dig-step]'); if (step) goTo(target + Number(step.dataset.digStep));
    });
    binApi = { bin: bin, currentDid: function () { return (items[Math.round(pos)] || {}).did || ''; }, step: function (d) { goTo(target + d); }, turn: turn, size: size, at: function (p) { pos = target = p; paint(); settle(); }, turnAt: function (a) { var c = Math.round(pos), el = els[c], b = el && el.querySelector('.rf-turn-b'); if (!b) return; if (!b.innerHTML) { b.innerHTML = backSleeve({ a: items[c].a, al: items[c].al, art: items[c].art, n: items[c].n }); fitBack(b); } var tn = el.querySelector('.rf-turn'); tn.style.transition = 'none'; tn.style.transform = 'rotateY(' + a + 'deg)'; }, index: function (did) { for (var i = 0; i < items.length; i++) if (items[i].did === did) return i; return -1; } };
    window._rfBin = binApi;
    if (items.length > 1 && items[0].div) pos = target = 1;
    var heldEntry = current && (current.t === 'deck' || current.t === 'jacket') ? current.o && current.o.under : current;
    if (stage && heldEntry && heldEntry.o && heldEntry.o.did) {
      var wanted = binApi.index(String(heldEntry.o.did));
      if (wanted >= 0) pos = target = wanted;
    }
    if (!items.length) { info.textContent = 'No records in this bin.'; return; }
    size(); paint(); settle();
    if (binWatch) { binWatch.disconnect(); binWatch = null; }
    if (stage) {
      size();
      if (window.ResizeObserver) {
        binWatch = new ResizeObserver(function () { if (bin.isConnected) size(); });
        binWatch.observe(bin);
      }
      var parked = Array.prototype.find.call(stage.querySelectorAll('.rf-shop-bin'), function (b) { return b.dataset.bin === stage.dataset.crate; });
      var sourceJacket = parked && parked.querySelector('.is-front'), selected = els[Math.round(pos)];
      if (parked) parked.classList.add('rf-dig-source');
      if (sourceJacket && selected && !calm && sourceJacket.dataset.did === selected.dataset.did) {
        var takeoff = floorCache && floorCache.lift;
        var from = takeoff && takeoff.did === selected.dataset.did ? takeoff.rect : sourceJacket.getBoundingClientRect(), to = selected.getBoundingClientRect();
        if (from.width > 0 && to.width > 0) {
          var multiplier = Math.min(1.5, from.width / to.width);
          var tx = from.left + from.width / 2 - to.left - to.width / 2;
          var ty = from.top + from.height / 2 - to.top - to.height / 2;
          selected.animate([{ translate: tx + 'px ' + ty + 'px', scale: String(multiplier) }, { translate: '0px 0px', scale: '1' }], { duration: 560, easing: 'cubic-bezier(.18,.73,.25,1)' });
        }
      }
      if (parked) parked.classList.add('is-lifted');
    }
  }
  /* ---------- The shop floor: the shelf as a record shop in 3D (28 Nov 2026) ---------- */
  var SHOP = null, SW = 1560, SH = 860, SD = 1450;
  function shopPage() {
    var recs = shelfRecs(), bins = {};
    recs.forEach(function (r, k) { (bins[r.c] = bins[r.c] || []).push(k); });
    var order = Object.keys(bins).sort(function (a, b) { return bins[b].length - bins[a].length || (a < b ? -1 : 1); });
    var byPc = recs.map(function (r, k) { return k; }).filter(function (k) { return recs[k].pc > 0; }).sort(function (a, b) { return recs[b].pc - recs[a].pc; });
    var byPy = recs.map(function (r, k) { return k; }).filter(function (k) { return recs[k].py > 0; }).sort(function (a, b) { return recs[b].py - recs[a].py; });
    SHOP = { recs: recs, bins: bins, order: order.slice(0, 12), picks: byPc.slice(0, 8), newin: recs.map(function (r, k) { return k; }).slice(0, 6), repeat: byPy.slice(0, 6) };
    return floorMarkup();
  }
  var floorCache, displayedFloor, digLinks;
  var floorWalls = { all: 'Aisle', newin: 'New in', picks: 'Staff picks', repeat: 'On repeat' };
  function namedBin(e) { return e && e.t === 'flip' && e.v !== 'all'; }
  function floorEntry(e) { return e && (e.t === 'shop' || namedBin(e)); }
  function floorMotion() { return !matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function shopReturn() {
    for (var j = pos - 1; j >= 0; j--) {
      if (stack[j].t === 'shop' || stack[j].t === 'wall') { history.go(j - pos); return; }
      if (!namedBin(stack[j]) && stack[j].t !== 'jacket') break;
    }
    go('shop', 'all');
  }
  function rememberBin() {
    if (current && roomBody && room.classList.contains('open')) current.scroll = roomBody.scrollTop;
    if (namedBin(displayedFloor) && binApi && binApi.bin.isConnected && binApi.currentDid) {
      var did = binApi.currentDid();
      if (did) displayedFloor.o = Object.assign({}, displayedFloor.o, { did: did });
    }
  }
  function shopNotes(rid) {
    floorNoteFocus = doc.activeElement;
    rememberBin();
    go('jacket', rid, { under: displayedFloor });
  }
  function floorTab(key) {
    return '<button type="button" data-shop-wall="' + key + '" aria-pressed="false">' + E(floorWalls[key]) + '</button>';
  }
  function floorMarkup() {
    return '<section class="rf-floor"><header class="rf-floor-head"><div><p class="rf-floor-count">' +
      E(fmt(SHOP.recs.length) + ' records / ' + SHOP.order.length + ' bins') + '</p><h1>The shop floor</h1></div>' +
      '<nav class="rf-floor-tabs" aria-label="Walk to a wall">' + Object.keys(floorWalls).map(floorTab).join('') + '</nav></header>' +
      '<div class="rf-floor-mount"><div class="rf-shop" aria-label="Record shop"><div class="rf-shop-room"></div></div></div>' +
      '<section class="rf-floor-index" aria-label="Browse the shop"></section><div class="rf-floor-other"><button class="rf-floor-mosaic-link" type="button" data-visit-mosaic>The sleeve wall ↗</button></div></section>';
  }
  function floorDirectory(wall) {
    var atBin = wall === 'all';
    var choices = atBin ? SHOP.order.map(function (name) {
      return '<button type="button" class="rf-floor-choice" data-shop-bin="' + E(name) + '"><span>' + E(name) + '</span><small>' + SHOP.bins[name].length + '</small></button>';
    }) : SHOP[wall].map(function (k) {
      var r = SHOP.recs[k], metric = wall === 'picks' ? plural(r.pc,'play') : wall === 'repeat' ? plural(r.py,'play') + ' this year' : r.b ? ym(+r.b.slice(0,7).replace('-','')) : '';
      return '<button type="button" class="rf-floor-choice rf-floor-record" data-shop-record="' + k + '">' +
        '<span>' + E(r.al) + '<small>' + E(r.a) + '</small></span><small>' + E(metric) + '</small></button>';
    });
    return '<div class="rf-floor-key"><h2>' + (atBin ? 'Bin index' : E(floorWalls[wall])) + '</h2>' +
      '<span>' + (atBin ? (matchMedia('(pointer:coarse)').matches || innerWidth < 600 ? 'Swipe the room or tap a bin' : 'Drag the room or choose a bin') : 'Open a sleeve for the pressing and credits') + '</span></div>' +
      '<div class="rf-floor-choices' + (atBin ? '' : ' is-wall') + '">' + choices.join('') + '</div>';
  }
  function ensureFloor() {
    if (floorCache) return;
    var wrap = doc.createElement('div');
    wrap.innerHTML = shopPage();
    var shell = wrap.firstElementChild, scene = $('.rf-shop', shell);
    roomBody.replaceChildren(shell);
    mountShop();
    floorCache = { shell: shell, scene: scene, home: $('.rf-floor-mount', shell), camera: window._rfShop };
    shell.addEventListener('click', function (e) {
      var wall = e.target.closest('[data-shop-wall]'), bin = e.target.closest('[data-shop-bin]'), record = e.target.closest('[data-shop-record]');
      if (e.target.closest('[data-visit-mosaic]')) { go('wall','all'); return; }
      if (wall && current && current.t === 'shop' && current.v !== wall.dataset.shopWall) go('shop', wall.dataset.shopWall);
      if (bin) floorCache.camera.openBin(bin.dataset.shopBin);
      if (record) shopNotes(SHOP.recs[+record.dataset.shopRecord].rid);
    });
  }
  function showFloorScene(e) {
    ensureFloor();
    var f = floorCache, last = displayedFloor, wall = floorWalls[e.v] ? e.v : 'all';
    if (e.t === 'shop') {
      var landed = namedBin(last), detached = !f.shell.isConnected;
      f.home.appendChild(f.scene);
      if (detached) roomBody.replaceChildren(f.shell);
      f.scene.inert = false;
      f.scene.removeAttribute('aria-hidden');
      f.scene.classList.remove('is-parked');
      $$('.rf-dig-source', f.scene).forEach(function (b) { b.classList.remove('rf-dig-source','is-lifted'); });
      f.shell.dataset.wall = wall;
      $$('.rf-floor-tabs button', f.shell).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.shopWall === wall)); });
      $('.rf-floor-index', f.shell).innerHTML = floorDirectory(wall);
      f.camera.stand(e, wall, landed || !!last);
      if (landed) {
        var backFocus = $$('.rf-shop-bin', f.scene).find(function (b) { return b.dataset.bin === last.v; });
        if (backFocus) backFocus.focus({ preventScroll: true });
      }
      if (landed || detached) roomBody.scrollTop = e.floorScroll || 0;
    } else {
      var html = flipPage(e.v);
      if (!BIN.total) {
        roomBody.innerHTML = '<p class="rf-loading">This bin is empty. ' + link('shop','all','Back to the shop floor') + '</p>';
      } else {
        roomBody.innerHTML = html;
        var holder = $('.rf-dig-room', roomBody);
        if (holder) {
          holder.appendChild(f.scene);
          f.scene.classList.add('is-parked');
          f.scene.inert = true;
          f.scene.setAttribute('aria-hidden','true');
          $$('.rf-dig-source', f.scene).forEach(function (b) { b.classList.remove('rf-dig-source','is-lifted'); });
          f.camera.park(e.v);
        }
        mountBin();
        f.lift = null;
        roomBody.scrollTop = 0;
        if (binApi && binApi.bin.isConnected) binApi.bin.focus({ preventScroll:true });
      }
    }
    displayedFloor = e;
  }
  function renderFloor(dest) {
    var notes = dest.t === 'jacket', deck = dest.t === 'deck', overlay = notes || deck;
    var under = overlay ? (dest.o && dest.o.under || entry('shop','all')) : dest;
    var deckWasOpen = typeof digDeckOpen === 'function' && digDeckOpen();
    var returning = !overlay && (deckWasOpen || (snEl && snEl.classList.contains('on')));
    if (!deck && deckWasOpen) closeDigDeck(false);
    if (!notes) closeSleeve(true);
    return Promise.all([loadNotes(), loadBought(), loadShelfCredits()]).then(function () {
      if (current !== dest) return;
      if (deck) {
        ensureFloor();
        var disc = SHOP.recs.find(function (r) { return String(r.did) === dest.v; });
        if (!disc || typeof openDigDeck !== 'function') { shopReturn(); return; }
        if (!namedBin(under) && !(dest.o && dest.o.fromJacket)) under = entry('flip',disc.c,{did:disc.did});
      }
      var attached = displayedFloor && (displayedFloor.t === 'shop' ? floorCache && floorCache.shell.isConnected : $('.rf-dig-stage',roomBody));
      if (!(attached && same(displayedFloor, under) && (overlay || returning))) showFloorScene(under);
      if (deck && openDigDeck(disc)) {
        var exit = $('[data-deck-close]', digDeck.el);
        if (dest.o && dest.o.fromJacket) exit.textContent = '‹ Back to sleeve notes';
        var staged = $('.rf-deck-vinyl',digDeck.el), from = discTakeoff;
        discTakeoff = null;
        if (from && floorMotion() && staged.animate) {
          var shown = staged.getBoundingClientRect(), dx = from.x + from.width / 2 - shown.x - shown.width / 2, dy = from.y + from.height / 2 - shown.y - shown.height / 2;
          var ratio = Math.min(1.1, Math.max(.4, from.width / shown.width));
          staged.animate([{translate:dx+'px '+dy+'px',scale:String(ratio),rotate:'-14deg',opacity:.25},{offset:.7,opacity:1},{translate:'0px 0px',scale:'1',rotate:'0deg',opacity:1}],{duration:580,easing:'cubic-bezier(.21,.76,.25,1)'});
        }
      }
      else if (notes) { openSleeve(dest.v); }
      else if (returning && floorNoteFocus && floorNoteFocus.isConnected) floorNoteFocus.focus({ preventScroll:true });
      paintCrumbs(); paintTint(under); markPlaying(); dropHint();
      document.title = label(dest) + ' · DJ Archive';
    });
  }
  /* A way through the shelf that follows the names on the actual pressings. */
  function digConnections() {
    if (digLinks) return digLinks;
    var byPerson = new Map(), byLabel = new Map(), records = SHOP.recs;
    function add(index, key, value) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(value);
    }
    records.forEach(function (r) {
      var seen = new Set();
      (r.n.cr || []).forEach(function (credit) {
        if (NONMUSIC.test(credit[0]) || !/bass|drum|guitar|vocals?|piano|horn|sax|percussion|producer|arrang|keyboards?|trumpet|compos|written.by|violin|flute|trombone/i.test(credit[0])) return;
        credit[1].forEach(function (name) {
          var key = norm(name);
          if (!key || seen.has(key) || /unknown|various|uncredited|not listed|traditional|anonymous/i.test(name)) return;
          seen.add(key); add(byPerson, key, { record:r, name:name });
        });
      });
      (NOTES.labelOf['d' + r.did] || []).forEach(function (l) { add(byLabel, norm(l.name), { record:r, name:l.name }); });
    });
    var links = new Map();
    [byPerson, byLabel].forEach(function (index, pass) {
      Array.from(index.values()).sort(function (a,b) { return a.length - b.length; }).forEach(function (matches) {
        matches.forEach(function (a) {
          if (links.has(a.record.did)) return;
          var b = matches.find(function (x) { return x.record.c !== a.record.c && x.record.a !== a.record.a && x.record.al !== a.record.al; });
          if (b) links.set(a.record.did, { r:b.record, why:pass ? 'Also on ' + a.name : a.name + ' is credited on both' });
        });
      });
    });
    digLinks = links;
    return links;
  }
  function paintDigThread(it) {
    var host = $('.rf-dig-thread',roomBody);
    if (!host) return;
    var dest = it && !it.div && digConnections().get(it.did);
    host.hidden = !dest;
    if (!dest) { host.replaceChildren(); return; }
    var r = dest.r;
    host.innerHTML = '<button type="button" data-follow-bin="' + E(r.c) + '" data-follow-did="' + E(r.did) + '"><small>' +
      E(dest.why) + '</small><span>' + E(r.a + ' · ' + r.al) + '</span><em>' + E(r.c) + ' →</em></button>';
  }
  var floorNoteFocus, discTakeoff;
  function leaveDeck() {
    if (pos > 0) history.back();
    else if (namedBin(displayedFloor)) go('flip',displayedFloor.v,{did:current.v});
    else go('shop','all');
  }
  doc.addEventListener('rf-deck-request',function (ev) {
    var disc = ev.detail && ev.detail.record;
    if (!disc || !namedBin(current)) return;
    floorNoteFocus = doc.activeElement;
    var jacket = $('.rf-bin-rec.is-held',roomBody);
    discTakeoff = jacket && jacket.getBoundingClientRect();
    rememberBin();
    go('deck',String(disc.did),{under:displayedFloor});
  });
  doc.addEventListener('rf-deck-close-request',function () { if (current && current.t === 'deck') leaveDeck(); });


  // The 400 physical jackets, in Discogs ID order. Every arrangement uses each once.
  /* deep links render before this file finishes, so reach the atlas a moment later */
  function wallAtlasLoad() { return Promise.resolve().then(function () { return pressingAtlas.load(); }); }
  const pressingAtlas = (function () {
    var manP = null, binP = null;
    var api = { ids: [], url: 'wall/atlas.webp', side: 20, cols: 20, rows: 20, tile: 112, missing: [], version: '', map: map, load: load };
    function load() {
      return manP || (manP = fetch('wall/manifest.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('wall manifest'); return r.json(); }).then(function (m) {
        api.ids = (m.ids || []).map(String); api.cols = api.side = m.cols || 20; api.rows = m.rows || Math.ceil(api.ids.length / api.cols); api.tile = m.tile || 112;
        api.version = m.version || ''; api.url = 'wall/atlas.webp' + (api.version ? '?v=' + api.version : '');
        return api;
      }).catch(function (err) { manP = null; throw err; }));
    }
    function arrangements() {
      return binP || (binP = fetch('wall/arrangements.bin' + (api.version ? '?v=' + api.version : '')).then(function (r) { if (!r.ok) throw new Error('wall arrangements'); return r.arrayBuffer(); }).then(function (buf) { return new Uint16Array(buf); }).catch(function (err) { binP = null; throw err; }));
    }
    function map(did) {
      return load().then(function () {
        var row = api.ids.indexOf(String(did));
        if (row < 0) return null;
        return arrangements().then(function (all) { return all.slice(row * 400, row * 400 + 400); });
      });
    }
    return api;
  }());
  setTimeout(function () { pressingAtlas.load().catch(function () {}); }, 1200);

  /* Each cell is one physical pressing. The camera can carry that cell all the way to the edge of the next wall. */
  function mountSleeveWall(canvas, options) {
    var records = options.records, side = 20, ctx = canvas.getContext('2d', { alpha:false });
    var atlas = options.atlas, byId = new Map(), scenes = new Map(), trail = [];
    records.forEach(function (record, index) { if (record) byId.set(String(record.did), index); });
    function load(src) {
      return new Promise(function (resolve, reject) {
        var img = new Image(); img.onload = function () { resolve(img); }; img.onerror = reject; img.src = src;
      });
    }
    var sheetReady = typeof atlas === 'string' ? load(atlas) : Promise.resolve(atlas);
    function bigCover(url) { url = String(url || ''); return /^https:\/\/i\.scdn\.co\/image\/ab67616d0000b273/.test(url) ? url.replace('ab67616d0000b273','ab67616d000082c1') : ''; }
    var state = null, focused = -1, showLens = false, lens = null, transition = null, move = null, intro = null, firstWall = true, frame = 0;
    var camera = { x:.5, y:.5, z:1 }, depth = 0, size = 1, ratio = 1, serial = 0, dead = false, drag = null, pinch = null;
    var motion = matchMedia('(prefers-reduced-motion: reduce)'), pointers = new Map(), events = [];
    var playingDid = '', chosenCell = -1, tour = null;
    var photos = new Map(), pendingPhotos = new Set(), failedPhotos = new Set(), waitingPhotos = [], loadingPhotos = 0, inspectTimer = 0, sharpenedView = '';
    var defaultLabel = canvas.getAttribute('aria-label') || 'The sleeve wall';
    function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
    function mix(a,b,t) { return a + (b-a)*t; }
    function smooth(t) { t = clamp(t,0,1); return t*t*(3-2*t); }
    function boxCanvas(n) { var c = document.createElement('canvas'); c.width = c.height = n; return c; }
    function listen(el, event, handler, opts) { el.addEventListener(event, handler, opts); events.push(function () { el.removeEventListener(event, handler, opts); }); }
    function invalidate() { if (!dead && !frame) frame = requestAnimationFrame(renderFrame); }
    function resize() {
      var rect = canvas.getBoundingClientRect(); size = Math.max(1,Math.round(rect.width));
      var pixels = Math.max(1,Math.min(2000,Math.round(size * Math.min(2,window.devicePixelRatio || 1))));
      ratio = pixels / size;
      if (canvas.width !== pixels || canvas.height !== pixels) { canvas.width = canvas.height = pixels; }
      invalidate();
    }
    function cropped(g,image,x,y,n) {
      var w=image.naturalWidth,h=image.naturalHeight,edge=Math.min(w,h);
      g.drawImage(image,(w-edge)/2,(h-edge)/2,edge,edge,x,y,n,n);
    }
    function pumpPhotos() {
      while (!dead && loadingPhotos<3 && waitingPhotos.length) {
        (function(i){
          loadingPhotos++;
          load(records[i].heroArt || records[i].art).then(function(im){
            if (dead) return;
            photos.set(i,im);if(photos.size>26)photos.delete(photos.keys().next().value);
            var prepared=scenes.get(String(records[i].did));
            if(prepared)prepared.then(function(s){if(!dead && (!s.photo || s.photo.naturalWidth < im.naturalWidth)){s.photo=im;print(s);invalidate();}},function(){});
            invalidate();
          },function(){failedPhotos.add(i);}).then(function(){pendingPhotos.delete(i);loadingPhotos--;pumpPhotos();});
        })(waitingPhotos.shift());
      }
    }
    function sharpen(i,priority) {
      var rec=records[i], url=rec && (rec.heroArt || rec.art);
      if(!url || !/^https:\/\/(?:i\.scdn\.co|i\.discogs\.com|img\.discogs\.com)\//i.test(url) || photos.has(i) || failedPhotos.has(i))return;
      if(pendingPhotos.has(i)){
        var place=waitingPhotos.indexOf(i);
        if(priority && place>0){waitingPhotos.splice(place,1);waitingPhotos.unshift(i);}
        return;
      }
      if(waitingPhotos.length>=28){
        if(!priority)return;
        pendingPhotos.delete(waitingPhotos.pop());
      }
      pendingPhotos.add(i);if(priority)waitingPhotos.unshift(i);else waitingPhotos.push(i);pumpPhotos();
    }
    function hero(g, s, x, y, n) {
      if (s.photo || photos.has(s.id)) {
        cropped(g,s.photo || photos.get(s.id),x,y,n);
      } else {
        var tile = s.sheet.width / side, i = s.id;
        g.drawImage(s.sheet,(i%side)*tile,Math.floor(i/side)*tile,tile,tile,x,y,n,n);
      }
    }
    function print(s) {
      var n = s.poster.width, g = s.poster.getContext('2d');
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.drawImage(s.raw,0,0,n,n);
      /* The big image supplies broad colour and shade. The small jackets supply all the fine detail. */
      var tone = boxCanvas(70);
      hero(tone.getContext('2d'),s,0,0,tone.width);
      var dark = false;
      try { var probe = boxCanvas(12), pg = probe.getContext('2d'), st = s.sheet.width / side; pg.drawImage(s.sheet,(s.id%side)*st,Math.floor(s.id/side)*st,st,st,0,0,12,12); var px = pg.getImageData(0,0,12,12).data, lum = 0; for (var q=0;q<px.length;q+=4) lum += .299*px[q]+.587*px[q+1]+.114*px[q+2]; dark = lum/144 < 62; s.dim = lum/144 < 108; var sq = 0; for (var q2=0;q2<px.length;q2+=4) { var l2 = .299*px[q2]+.587*px[q2+1]+.114*px[q2+2]; sq += (l2-lum/144)*(l2-lum/144); } s.weak = dark || Math.sqrt(sq/144) < 38; s.dark = dark; } catch (err) {}
      if (s.weak) {
        /* Lift the cover's black to a deep grey before it shades the jackets, so none of them drops to nothing. */
        var lift = boxCanvas(tone.width), lg = lift.getContext('2d'), lv = dark ? 80 : 56;
        lg.drawImage(tone,0,0); lg.globalCompositeOperation = 'screen'; lg.fillStyle = 'rgb(' + lv + ',' + lv + ',' + lv + ')'; lg.fillRect(0,0,lift.width,lift.height);
        g.globalCompositeOperation = 'multiply'; g.globalAlpha = dark ? .8 : .62; g.drawImage(lift,0,0,n,n);
        g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .45; g.drawImage(tone,0,0,n,n);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = .12; g.drawImage(tone,0,0,n,n);
      } else {
        g.globalCompositeOperation = 'hard-light'; g.globalAlpha = .91; g.drawImage(tone,0,0,n,n);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = .20; g.drawImage(tone,0,0,n,n);
        if (s.dim) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .34; g.drawImage(tone,0,0,n,n); }
      }
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(12,12,13,.20)'; g.lineWidth = n / 1450; g.beginPath();
      for (var j=1;j<side;j++) { var p = j*n/side; g.moveTo(p,0); g.lineTo(p,n); g.moveTo(0,p); g.lineTo(n,p); }
      g.stroke();
    }
    function build(record) {
      var did = String(record.did);
      if (scenes.has(did)) { var hit = scenes.get(did); scenes.delete(did); scenes.set(did,hit); return hit; }
      var made = Promise.all([sheetReady,options.assignment(record)]).then(function (values) {
        var sheet = values[0], order = Array.from(values[1]), id = byId.get(did);
        if (order.length !== 400 || id == null) throw new Error('This pressing is outside the sleeve wall.');
        var px = Math.min(2240, Math.max(1200, Math.ceil(canvas.width * 1.3 / 112) * 112));
        var raw = boxCanvas(px), g = raw.getContext('2d'), tile = sheet.width/side, cell = raw.width/side;
        for (var i=0;i<order.length;i++) {
          var k=order[i]; g.drawImage(sheet,(k%side)*tile,Math.floor(k/side)*tile,tile,tile,(i%side)*cell,Math.floor(i/side)*cell,cell,cell);
        }
        var scene = { record:record, id:id, map:order, sheet:sheet, raw:raw, poster:boxCanvas(raw.width), photo:null };
        print(scene);
        sharpen(id,true);
        var big = bigCover(record.heroArt || record.art);
        if (big) { scene.big = 'loading'; load(big).then(function (im) { scene.big = 'ok'; if (dead) return; if (!scene.photo || scene.photo.naturalWidth < im.naturalWidth) { scene.photo = im; print(scene); } invalidate(); }, function () { scene.big = 'failed'; invalidate(); }); }
        return scene;
      });
      scenes.set(did,made);
      if (scenes.size > 2) scenes.delete(scenes.keys().next().value);
      made.catch(function () { if (scenes.get(did) === made) scenes.delete(did); });
      return made;
    }
    function loc(cam) { var n=size*cam.z; return {x:size/2-cam.x*n,y:size/2-cam.y*n,n:n}; }
    function originals(s,r) {
      if (r.n*ratio <= s.raw.width || r.n < size*1.3) { ctx.drawImage(s.raw,r.x,r.y,r.n,r.n); return; }
      /* At arm's length paint only the visible jackets, from the full-resolution contact sheet. */
      var n=r.n/side, tile=s.sheet.width/side;
      var left=clamp(Math.floor(-r.x/n),0,side-1), right=clamp(Math.floor((size-r.x)/n),0,side-1);
      var top=clamp(Math.floor(-r.y/n),0,side-1), bottom=clamp(Math.floor((size-r.y)/n),0,side-1);
      var key=[s.id,left,top,right,bottom].join('/'), candidates=[];
      var improve=r.n>size*2.2 && !transition && !move && !intro && !drag && !pinch && key!==sharpenedView;
      for (var row=top;row<=bottom;row++) for (var col=left;col<=right;col++) {
        var i=s.map[row*side+col], x=r.x+col*n, y=r.y+row*n;
        if(photos.has(i))cropped(ctx,photos.get(i),x,y,n+.08);
        else ctx.drawImage(s.sheet,(i%side)*tile,Math.floor(i/side)*tile,tile,tile,x,y,n+.08,n+.08);
        if(improve)candidates.push({id:i,d:Math.hypot(x+n/2-size/2,y+n/2-size/2)});
      }
      if(improve){
        sharpenedView=key;
        candidates.sort(function(a,b){return a.d-b.d;}).slice(0,25).forEach(function(candidate){sharpen(candidate.id,false);});
      }
    }
    function wall(s, r, blend) {
      if (blend >= .995) { ctx.drawImage(s.poster,r.x,r.y,r.n,r.n); return; }
      originals(s,r);
      if (blend > .005) { ctx.globalAlpha=blend; ctx.drawImage(s.poster,r.x,r.y,r.n,r.n); ctx.globalAlpha=1; }
    }
    function coating(z) { return 1-smooth((Math.log(z)-.02)/1.04); }
    function cellRect(i,r) { var n=r.n/side; return { x:r.x+(i%side)*n, y:r.y+Math.floor(i/side)*n, n:n }; }
    function pointAt(p,cam) { return {x:cam.x+(p.x/size-.5)/cam.z,y:cam.y+(p.y/size-.5)/cam.z}; }
    function hitCell(p) {
      var world=pointAt(p,camera);
      return clamp(Math.floor(world.x*side),0,side-1)+side*clamp(Math.floor(world.y*side),0,side-1);
    }
    function clippedCamera(x,y,z) {
      var margin=.5/z; return {x:clamp(x,margin,1-margin),y:clamp(y,margin,1-margin),z:z};
    }
    function selected(i, inspect, announce) {
      if (!state || i < 0 || i >= side*side) return;
      var record=records[state.map[i]];
      if (focused !== i) { focused=i; if (options.onHover) options.onHover(records[state.map[i]],i); }
      if(announce)canvas.setAttribute('aria-label',record.a+' — '+record.al+'. Row '+(Math.floor(i/side)+1)+', column '+(i%side+1)+'. Enter opens this sleeve.');
      clearTimeout(inspectTimer);
      if(inspect)inspectTimer=setTimeout(function(){if(!dead && state && focused===i)sharpen(state.map[i],true);},75);
      showLens=inspect; invalidate();
    }
    function corners(r) {
      var h=Math.max(3,Math.min(9,r.n*.15)), x=r.x+1, y=r.y+1, n=r.n-2;
      ctx.beginPath();
      [[x,y,1,1],[x+n,y,-1,1],[x+n,y+n,-1,-1],[x,y+n,1,-1]].forEach(function (k) {
        ctx.moveTo(k[0]+k[2]*h,k[1]);ctx.lineTo(k[0],k[1]);ctx.lineTo(k[0],k[1]+k[3]*h);
      });
      ctx.lineWidth=2.5;ctx.strokeStyle='rgba(8,9,10,.76)';ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#f1f1f1';ctx.stroke();
    }
    var playerCells = [], playerChosen = -1, playerScene = '', threadKey = '', threadStart = 0;
    function playerMap(cells,index,moveCamera) {
      playerCells = cells; playerChosen=Number.isInteger(index) ? index : -1;
      var tk = cells.join(','); if (tk !== threadKey) { threadKey = tk; threadStart = motion.matches ? 0 : performance.now(); }
      playerScene = options.playerSource();
      if (cells.length && intro) { cancelIntro(); camera = {x:.5,y:.5,z:1}; depth=0; if(options.onDepth)options.onDepth(0); }
      if (cells.length && moveCamera && playerChosen>=0 && camera.z>1) {
        panTo(clippedCamera((index%side+.5)/side,(Math.floor(index/side)+.5)/side,camera.z),true);
      }
      showLens=false; lens=null; invalidate();
    }
    function paintPlayers(s,r) {
      if (!playerCells.length || playerScene !== String(s.record.did)) return;
      ctx.save(); ctx.fillStyle='rgba(0,0,0,.64)';ctx.fillRect(0,0,size,size);
      var step=s.sheet.width/side, boxes=[], many=playerCells.length>8, reserve=options.shelfReserve ? options.shelfReserve() : 118;
      var target=Math.min(Math.max(size/(many?9:6.5),44),size/4.2);
      playerCells.forEach(function (i) {
        var cell=cellRect(i,r), n=Math.max(cell.n,target), x=clamp(cell.x+cell.n/2-n/2,4,size-n-4), y=clamp(cell.y+cell.n/2-n/2,4,size-n-reserve);
        for(var tries=0;tries<24;tries++){
          var hit=boxes.find(function(b){return x<b.x+b.n+6 && x+n+6>b.x && y<b.y+b.n+6 && y+n+6>b.y;});
          if(!hit)break;
          var ang=tries*2.399, dist=(n+8)*(1+Math.floor(tries/6)*.6);
          x=clamp(cell.x+cell.n/2-n/2+Math.cos(ang)*dist,4,size-n-4); y=clamp(cell.y+cell.n/2-n/2+Math.sin(ang)*dist,4,size-n-reserve);
        }
        boxes.push({i:i,x:x,y:y,n:n,id:s.map[i]});
      });
      /* Year order: the sleeves arrive one by one and a line draws through them, earliest to latest. */
      var yearOf=function(id){var rr=records[id];return rr&&rr.n?(+((rr.n.o&&rr.n.o.y)||rr.n.y)||9999):9999;};
      var byYear=boxes.slice().sort(function(a,b){return yearOf(a.id)-yearOf(b.id)||a.i-b.i;});
      byYear.forEach(function(b,k){b.k=k;});
      var gap=170, now=performance.now(), since=threadStart?now-threadStart:1e9, total=gap*byYear.length+520;
      if(since<total)invalidate();
      if(!many && byYear.length>1){
        var pts=byYear.map(function(b){return {x:b.x+b.n/2,y:b.y+b.n/2};}), segs=[], len=0;
        for(var q=1;q<pts.length;q++){var L=Math.hypot(pts[q].x-pts[q-1].x,pts[q].y-pts[q-1].y);segs.push(L);len+=L;}
        var reach=len*clamp((since-120)/(total-320),0,1);
        ctx.save();ctx.strokeStyle='rgba(255,255,255,.82)';ctx.lineWidth=1.5;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
        for(var q2=1;q2<pts.length && reach>0;q2++){var f=Math.min(1,reach/segs[q2-1]);ctx.lineTo(pts[q2-1].x+(pts[q2].x-pts[q2-1].x)*f,pts[q2-1].y+(pts[q2].y-pts[q2-1].y)*f);reach-=segs[q2-1];}
        ctx.stroke();ctx.restore();
      }
      boxes.sort(function(a,b){return (a.i===playerChosen)-(b.i===playerChosen);});
      boxes.forEach(function (b) {
        var chosen=b.i===playerChosen, rise=clamp((since-b.k*gap)/260,0,1); if(rise<=0)return;
        var ease=1-Math.pow(1-rise,3); if(ease<1){ctx.save();ctx.globalAlpha=ease;ctx.translate(b.x+b.n/2,b.y+b.n/2+(1-ease)*10);ctx.scale(.9+.1*ease,.9+.1*ease);ctx.translate(-(b.x+b.n/2),-(b.y+b.n/2));}
        ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=18;ctx.shadowOffsetY=6;
        if(photos.has(b.id))cropped(ctx,photos.get(b.id),b.x,b.y,b.n);
        else ctx.drawImage(s.sheet,(b.id%side)*step,Math.floor(b.id/side)*step,step,step,b.x,b.y,b.n,b.n);
        ctx.shadowColor='transparent';
        ctx.strokeStyle=chosen?'#ffffff':'rgba(255,255,255,.55)';ctx.lineWidth=chosen?3:1;ctx.strokeRect(b.x-.5,b.y-.5,b.n+1,b.n+1);
        var rec=records[b.id];
        if(rec && !chosen && b.i!==focused && !many){
          ctx.font='600 11px Inter,-apple-system,sans-serif';
          var qyr=rec.n && ((rec.n.o && rec.n.o.y) || rec.n.y), quiet=(qyr?qyr+' · ':'')+rec.al, qfull=quiet, qmax=Math.max(b.n+24,96);
          while(quiet.length>4 && ctx.measureText(quiet).width>qmax) quiet=quiet.slice(0,-2);
          if(quiet!==qfull) quiet=quiet.replace(/\s+\S*$/,'')+'…';
          var qw=ctx.measureText(quiet).width, qx=clamp(b.x+b.n/2-qw/2-5,2,size-qw-12), qy=b.y+b.n+5;
          var hits=function(yy){return boxes.some(function(o){return o!==b && qx<o.x+o.n && qx+qw+10>o.x && yy<o.y+o.n && yy+16>o.y;});};
          if(hits(qy) && b.y-21>2 && !hits(b.y-21)) qy=b.y-21;
          var covers=hits(qy);
          if(!covers){ctx.fillStyle='rgba(10,10,10,.86)';ctx.fillRect(qx,qy,qw+10,16);ctx.fillStyle='#f0f0f0';ctx.fillText(quiet,qx+5,qy+12);}
        }
        if(rec && (chosen || b.i===focused)){
          ctx.font='700 12px Inter,-apple-system,sans-serif';
          var cyr=rec.n && ((rec.n.o && rec.n.o.y) || rec.n.y), label=(cyr?cyr+' · ':'')+rec.al, cfull=label, max=Math.max(b.n+60,150);
          while(label.length>4 && ctx.measureText(label).width>max) label=label.slice(0,-2);
          if(label!==cfull) label=label.replace(/\s+\S*$/,'')+'…';
          var w=ctx.measureText(label).width, lx=clamp(b.x+b.n/2-w/2-6,2,size-w-14), ly=b.y+b.n+6;
          ctx.fillStyle='#ffffff';ctx.fillRect(lx,ly,w+12,18);ctx.fillStyle='#0b0b0b';ctx.fillText(label,lx+6,ly+13);
        }
        if(ease<1)ctx.restore();
      });
      ctx.restore();
    }


    /* The open sleeve has a white frame; whatever is playing, a green one. */
    function paintMarks(s,r) {
      if (!s) return;
      if (chosenCell >= 0) { var c = cellRect(chosenCell,r); if (c.n > 3 && c.x < size && c.y < size && c.x+c.n > 0 && c.y+c.n > 0) { ctx.save(); ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(1.5,Math.min(3,c.n*.05)); ctx.strokeRect(c.x+ctx.lineWidth/2,c.y+ctx.lineWidth/2,c.n-ctx.lineWidth,c.n-ctx.lineWidth); ctx.restore(); } }
      if (!playingDid) return;
      for (var i = 0; i < s.map.length; i++) {
        var rec = records[s.map[i]]; if (!rec || String(rec.did) !== playingDid) continue;
        var p = cellRect(i,r); if (p.n < 2) break;
        ctx.save(); ctx.strokeStyle = '#1ed760'; ctx.lineWidth = Math.max(2,Math.min(4,p.n*.07)); ctx.strokeRect(p.x+ctx.lineWidth/2,p.y+ctx.lineWidth/2,p.n-ctx.lineWidth,p.n-ctx.lineWidth);
        var d = Math.max(5,Math.min(14,p.n*.2)); ctx.fillStyle = '#1ed760'; ctx.beginPath(); ctx.arc(p.x+p.n-d*.85,p.y+d*.85,d/2,0,Math.PI*2); ctx.fill(); ctx.restore();
        break;
      }
    }
    function inspectCell() {
      lens=null; if (playerCells.length || !state || focused < 0 || !showLens) return;
      var r=cellRect(focused,loc(camera)), centre={x:r.x+r.n/2,y:r.y+r.n/2};
      if (r.n > size*.12 || centre.x<0 || centre.x>size || centre.y<0 || centre.y>size) { corners(r); return; }
      var radius=clamp(size*.105,42,79), x=clamp(centre.x,radius+3,size-radius-3), y=clamp(centre.y,radius+3,size-radius-3);
      lens={x:x,y:y,r:radius};
      var magnify=radius*1.28/r.n, magnified={x:x+(loc(camera).x-centre.x)*magnify,y:y+(loc(camera).y-centre.y)*magnify,n:size*camera.z*magnify};
      ctx.save();ctx.shadowColor='rgba(0,0,0,.64)';ctx.shadowBlur=radius*.29;ctx.shadowOffsetY=radius*.1;
      ctx.fillStyle='#191a1a';ctx.beginPath();ctx.arc(x,y,radius+.5,0,Math.PI*2);ctx.fill();ctx.restore();
      ctx.save();ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.clip();ctx.fillStyle='#151516';ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      ctx.drawImage(state.raw,magnified.x,magnified.y,magnified.n,magnified.n);
      var visible=cellRect(focused,magnified), idx=state.map[focused], sw=state.sheet.width/side;
      if(photos.has(idx))cropped(ctx,photos.get(idx),visible.x,visible.y,visible.n);
      else ctx.drawImage(state.sheet,(idx%side)*sw,Math.floor(idx/side)*sw,sw,sw,visible.x,visible.y,visible.n,visible.n);
      ctx.restore();
      var rim=ctx.createLinearGradient(x-radius,y-radius,x+radius,y+radius);rim.addColorStop(0,'#f0f0f0');rim.addColorStop(.28,'#9f9f9f');rim.addColorStop(.52,'#383a37');rim.addColorStop(.8,'#d6d6d6');rim.addColorStop(1,'#56554e');
      ctx.strokeStyle=rim;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,radius+.35,0,Math.PI*2);ctx.stroke();
    }
    function passage(t,now) {
      var elapsed=clamp((now-t.start)/t.duration,0,1), phase=t.back?1-elapsed:elapsed, p=smooth(phase);
      var x=(t.index%side+.5)/side, y=(Math.floor(t.index/side)+.5)/side, z=t.cam.z * Math.pow(side/t.cam.z,p);
      var cam={x:x+(t.cam.x-x)*(1-p)*t.cam.z/z,y:y+(t.cam.y-y)*(1-p)*t.cam.z/z,z:z};
      var outside=loc(cam), inside=cellRect(t.index,outside);
      wall(t.outer,outside,coating(z));
      hero(ctx,t.inner,inside.x,inside.y,inside.n);
      ctx.globalAlpha=smooth((p-.34)/.66);ctx.drawImage(t.inner.poster,inside.x,inside.y,inside.n,inside.n);ctx.globalAlpha=1;
      if (elapsed === 1) {
        transition=null; state=t.back?t.outer:t.inner;camera=t.back?t.cam:{x:.5,y:.5,z:1};
        depth=Math.log(camera.z)/Math.log(5);showLens=false;lens=null;focused=-1;
        if (options.onDepth) options.onDepth(depth);
        if (t.back) selected(t.index,false,true); else canvas.setAttribute('aria-label',defaultLabel);t.done(true); invalidate();
      } else invalidate();
    }
    function reveal() {
      if (!state || transition || dead)return;
      move=null;showLens=false;focused=-1;lens=null;canvas.setAttribute('aria-label',defaultLabel);
      if(options.onHover)options.onHover(null,-1);
      if(motion.matches){intro=null;camera={x:.5,y:.5,z:1};depth=0;if(options.onDepth)options.onDepth(0);invalidate();return;}
      var bright=byId.get('25131955'), index=bright!==undefined?state.map.indexOf(bright):209;
      if(index<0)index=209;
      sharpen(state.map[index],true);sharpen(state.id,true);
      intro={index:index,start:performance.now(),wave:true};
      invalidate();
    }
    function cancelIntro() {
      if(!intro)return;
      intro=null;depth=clamp(Math.log(camera.z)/Math.log(5),0,1);
      if(options.onDepth)options.onDepth(depth);
    }
    function pullBack(now) {
      var f=clamp((now-intro.start-140)/1430,0,1), p=1-smooth(f);
      var i=intro.index,x=(i%side+.5)/side,y=(Math.floor(i/side)+.5)/side,z=Math.pow(side,p);
      camera=clippedCamera(x+(.5-x)*(1-p)/z,y+(.5-y)*(1-p)/z,z);
      var level=clamp(Math.log(z)/Math.log(5),0,1);
      if(Math.round(level*100)!==Math.round(depth*100) && options.onDepth)options.onDepth(level);
      depth=level;
      wall(state,loc(camera),coating(z));
      if(f>=1){intro=null;depth=0;if(options.onDepth)options.onDepth(0);}
      else invalidate();
    }
    function waveIntro(now) {
      var s=state, img=s.photo || photos.get(s.id), t=now-intro.start;
      camera={x:.5,y:.5,z:1};
      var r=loc(camera);
      if(!intro.seen){
        if((s.big==='loading' && t<900) || (!img && t<650)){invalidate();return;}
        intro.seen=now;intro.bare=!img;t=0;
      } else t=now-intro.seen;
      var hold=intro.bare?160:1150, spread=1700, each=640, n=r.n/side, src=s.poster.width/side, done=true;
      if(!intro.bare)cropped(ctx,img,r.x,r.y,r.n);
      for(var i=0;i<side*side;i++){
        var cx=(i%side+.5)/side-.5, cy=(Math.floor(i/side)+.5)/side-.5, d=Math.min(1,Math.hypot(cx,cy)/.7071);
        var local=clamp((t-hold-d*spread)/each,0,1);
        if(local<1)done=false;
        if(local<=0)continue;
        var k=smooth(local), w=n*(1+(1-k)*.42), x=r.x+(i%side)*n-(w-n)/2, y=r.y+Math.floor(i/side)*n-(w-n)/2;
        ctx.globalAlpha=k;ctx.drawImage(s.poster,(i%side)*src,Math.floor(i/side)*src,src,src,x,y,w,w);
      }
      ctx.globalAlpha=1;
      if(!done && !intro.bare)paintGhost(smooth(clamp((t-hold-spread*.45)/(spread*.55+each),0,1)));
      if(done){var wantTour=intro.tour;intro=null;settle=now;depth=0;if(options.onDepth)options.onDepth(0);wall(s,loc(camera),coating(1));paintGhost();invalidate();}
      else invalidate();
    }
    function paintGhost(m){
      if(!state || playerCells.length)return;
      var fade=(1-smooth((camera.z-1)/1.4))*(m==null?1:m); if(fade<=.01)return;
      var img=state.photo || photos.get(state.id), r=loc(camera);
      /* Until the full-size cover arrives, the cover's own atlas tile carries its light and shade. */
      if(!img){ if(!state.tileC){var tc=boxCanvas(112),tg=tc.getContext('2d'),ts=state.sheet.width/side;tg.drawImage(state.sheet,(state.id%side)*ts,Math.floor(state.id/side)*ts,ts,ts,0,0,112,112);state.tileC=tc;} img=state.tileC; }
      /* Dark and flat covers: screen adds only the cover's light (the window, the ribbon, the lettering).
         Every other cover: its own light and shade, in grey, so the face and the lettering survive the settle. */
      if(state.weak){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=(state.dark?.5:.3)*fade;if(img===state.tileC)ctx.drawImage(img,r.x,r.y,r.n,r.n);else cropped(ctx,img,r.x,r.y,r.n);ctx.restore();return;}
      var shNow=performance.now(), stale=state.shade && state.shade.src===img && img!==state.tileC && shNow-state.shade.first<4200 && shNow-state.shade.at>900;
      if(!state.shade || state.shade.src!==img || stale){var sh=boxCanvas(512),sg=sh.getContext('2d');sg.filter='grayscale(1) contrast(1.15)';if(img===state.tileC)sg.drawImage(img,0,0,512,512);else cropped(sg,img,0,0,512);var first=state.shade && state.shade.src===img ? state.shade.first : shNow;state.shade={src:img,c:sh,first:first,at:shNow};if(img!==state.tileC && shNow-first<4200)setTimeout(invalidate,950);}
      ctx.save();ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.6*fade;ctx.drawImage(state.shade.c,r.x,r.y,r.n,r.n);ctx.restore();
    }
    var settle=0;
    function paintSettle(now){ if(!settle)return; var k=(now-settle)/420; if(k>=1){settle=0;return;} ctx.fillStyle='rgba(255,255,255,'+(.07*(1-k))+')';ctx.fillRect(0,0,size,size);invalidate(); }
    var peek=0, peekTarget=0;
    function stopTour(){tour=null;}
    function setPeek(on){peekTarget=on?1:0;if(on && state)sharpen(state.id,true);invalidate();}
    function paintPeek(){
      if(peek!==peekTarget){peek+=(peekTarget-peek)*(motion.matches?1:.22);if(Math.abs(peekTarget-peek)<.02)peek=peekTarget;else invalidate();}
      if(peek<=0 || !state)return;
      var img=state.photo || photos.get(state.id), r=loc({x:.5,y:.5,z:1});
      if(!img)return;
      ctx.globalAlpha=peek;cropped(ctx,img,r.x,r.y,r.n);ctx.globalAlpha=1;
    }
    function renderFrame(now) {
      frame=0;if(dead)return;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.globalAlpha=1;
      ctx.fillStyle='#101112';ctx.fillRect(0,0,size,size);
      if (transition) { passage(transition,now);return; } if (!state)return;
      if (intro) {if(intro.wave)waveIntro(now);else pullBack(now);return;}
      if (tour) {
        var tt=(now-tour.start)/tour.dur;
        if (tt>=0) {
          var lvl=smooth(clamp(tt/.36,0,1))*(1-smooth(clamp((tt-.64)/.36,0,1))), tz=1+lvl*2.4;
          camera=clippedCamera(.5+(tour.x-.5)*lvl,.5+(tour.y-.5)*lvl,tz);
          var tl=clamp(Math.log(tz)/Math.log(5),0,1); if(Math.round(tl*100)!==Math.round(depth*100) && options.onDepth)options.onDepth(tl); depth=tl;
          if (tt>=1) { tour=null; camera={x:.5,y:.5,z:1}; depth=0; if(options.onDepth)options.onDepth(0); }
        }
        invalidate();
      }
      if (move) {
        var f=clamp((now-move.start)/move.duration,0,1), p=smooth(f);
        camera=clippedCamera(mix(move.from.x,move.to.x,p),mix(move.from.y,move.to.y,p),mix(move.from.z,move.to.z,p));
        if (f<1) invalidate(); else move=null;
      }
      wall(state,loc(camera),coating(camera.z));paintGhost();paintPlayers(state,loc(camera));paintMarks(state,loc(camera));inspectCell();paintPeek();paintSettle(now);
      if (options.onCamera) options.onCamera(camera);
    }
    function cancelTransition() { if (transition) { transition.done(false);transition=null; } }
    function show(record,fromIndex) {
      if (!record || dead)return Promise.resolve(false);
      var request=++serial;cancelIntro();
      /* Back during a push reverses from the very frame on screen. */
      if (transition) {
        var t=transition, previous=t.back?t.inner:t.outer;
        if (previous.id===byId.get(String(record.did))) {
          var elapsed=clamp((performance.now()-t.start)/t.duration,0,1); t.done(false);
          t.start=performance.now()-(1-elapsed)*t.duration;t.back=!t.back;
          if (t.back) trail.pop();else trail.push({id:t.outer.record.did,child:t.inner.id,index:t.index,cam:t.cam});
          state=previous;camera=t.back?t.cam:{x:.5,y:.5,z:1};invalidate();
          return new Promise(function(done){t.done=done;});
        }
      }
      cancelTransition();move=null;showLens=false;
      return build(record).then(function(next) {
        if (dead || request!==serial)return false;
        var exact=Number.isInteger(fromIndex) && fromIndex>=0 && fromIndex<side*side && state && state.map[fromIndex]===next.id;
        var prev=trail[trail.length-1], back=!exact && state && prev && String(prev.id)===String(record.did) && prev.child===state.id;
        /* A featured pressing is on this very wall as well. Find its real cell instead of cutting away. */
        if (!exact && !back && state) fromIndex=state.map.indexOf(next.id);
        var from=state && !back && fromIndex>=0 && state.map[fromIndex]===next.id;
        if (!state || (!from && !back) || state.id===next.id) {
          state=next;camera={x:.5,y:.5,z:1};depth=0;focused=-1;lens=null;
          canvas.setAttribute('aria-label',defaultLabel);
          if (options.onDepth) options.onDepth(0);
          if(firstWall){firstWall=false;reveal();if(intro)intro.tour=true;}else invalidate();return true;
        }
        var old=state, cam=back?prev.cam:{x:camera.x,y:camera.y,z:camera.z}, index=back?prev.index:fromIndex;
        if (back) trail.pop();else {trail.push({id:old.record.did,child:next.id,index:index,cam:cam});if(trail.length>60)trail.shift();}
        return new Promise(function(done) {
          transition={outer:back?next:old,inner:back?old:next,index:index,back:back,cam:cam,start:performance.now(),duration:motion.matches?1:870,done:done};
          state=next;camera=back?cam:{x:.5,y:.5,z:1};
          invalidate();
        });
      });
    }
    function panTo(cam,animated) {
      if (animated && !motion.matches) move={from:camera,to:cam,start:performance.now(),duration:220};
      else { move=null;camera=cam; }
      invalidate();
    }
    function zoom(value,p,anchor,animated) {
      if (!state || transition)return;
      cancelIntro();
      var next=clamp(Number(value)||0,0,1), z=Math.pow(5,next);
      var target=clippedCamera(anchor.x-(p.x/size-.5)/z,anchor.y-(p.y/size-.5)/z,z);
      showLens=false;depth=next;panTo(target,animated);if(options.onDepth)options.onDepth(next);
    }
    function setDepth(v) {
      if (transition) { transition.done(true); transition=null; focused=-1; }
      var p={x:size/2,y:size/2}, a=pointAt(p,camera);
      if (focused>=0) { a={x:(focused%side+.5)/side,y:(Math.floor(focused/side)+.5)/side}; }
      zoom(v,p,a,true);
    }
    function focusCell(i) {
      if(!state || transition)return;cancelIntro();i=clamp(Math.round(i),0,side*side-1);
      var r=cellRect(i,loc(camera)), edge=Math.min(size*.14,65), x=(i%side+.5)/side,y=(Math.floor(i/side)+.5)/side;
      if(r.x<edge || r.y<edge || r.x+r.n>size-edge || r.y+r.n>size-edge)panTo(clippedCamera(x,y,camera.z),true);
      selected(i,true,true);
    }
    function enter(i) { if (state && !transition && i>=0 && options.onSelect) options.onSelect(records[state.map[i]],i); }
    function local(e) { var r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*size/Math.max(1,r.width),y:(e.clientY-r.top)*size/Math.max(1,r.height)}; }
    function fingerPair() {
      var pair=Array.from(pointers.values()).slice(0,2);
      return {mid:{x:(pair[0].x+pair[1].x)/2,y:(pair[0].y+pair[1].y)/2},distance:Math.max(1,Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y))};
    }
    listen(canvas,'pointerdown',function(e){
      if (!state || transition || e.button>0)return;
      cancelIntro();
      var p=local(e);pointers.set(e.pointerId,p);try{canvas.setPointerCapture(e.pointerId);}catch(err){}
      if(pointers.size===2){var pair=fingerPair();pinch={world:pointAt(pair.mid,camera),z:camera.z,distance:pair.distance};drag=null;showLens=false;invalidate();return;}
      drag={id:e.pointerId,p:p,screenY:e.clientY,camera:camera,moved:false,scroll:canvas.closest('.rf-room-body')||document.scrollingElement};
    });
    listen(canvas,'pointermove',function(e){
      if (!state || transition)return;
      var p=local(e);
      if(pointers.has(e.pointerId))pointers.set(e.pointerId,p);
      if(pinch && pointers.size>=2){var pair=fingerPair();zoom(Math.log(pinch.z*pair.distance/pinch.distance)/Math.log(5),pair.mid,pinch.world,false);return;}
      if(drag && drag.id===e.pointerId){
        var dx=p.x-drag.p.x,dy=p.y-drag.p.y;
        if(Math.hypot(dx,dy)>5)drag.moved=true;
        if(drag.moved){
          showLens=false;
          if(drag.camera.z>1.005)panTo(clippedCamera(drag.camera.x-dx/(size*drag.camera.z),drag.camera.y-dy/(size*drag.camera.z),drag.camera.z),false);
          else if(e.pointerType!=='mouse' && drag.scroll)drag.scroll.scrollTop+=drag.screenY-e.clientY;
        }
        drag.screenY=e.clientY;return;
      }
      if(e.pointerType==='mouse' && !pointers.size && !intro)selected(hitCell(p),true);
    });
    listen(canvas,'pointerup',function(e){
      if (!pointers.has(e.pointerId))return;
      var p=local(e), tapped=drag && drag.id===e.pointerId && !drag.moved && !pinch;
      pointers.delete(e.pointerId);
      if(tapped && state && !transition) {
        var i=hitCell(p), coarse=e.pointerType!=='mouse', overLens=coarse && lens && Math.hypot(p.x-lens.x,p.y-lens.y)<=lens.r;
        if(overLens)i=focused;
        var again=showLens&&focused===i;selected(i,true,coarse);if(!coarse || again)enter(i);
      }
      drag=null;if(pointers.size<2)pinch=null;invalidate();
    });
    listen(canvas,'pointercancel',function(e){pointers.delete(e.pointerId);drag=null;pinch=null;});
    listen(canvas,'pointerleave',function(e){if(e.pointerType==='mouse' && !pointers.size){showLens=false;lens=null;invalidate();}});
    listen(canvas,'wheel',function(e){
      if (!state || transition)return;
      if (!intro && depth===0 && e.deltaY>0 && !e.ctrlKey)return;
      e.preventDefault();
      cancelIntro();
      var p=local(e), delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?size:1);
      zoom(depth-delta*(e.ctrlKey?.009:.0018),p,pointAt(p,camera),false);
    },{passive:false});
    listen(canvas,'keydown',function(e){
      if(!state || transition || e.ctrlKey || e.metaKey || e.altKey)return;
      cancelIntro();
      var i=focused>=0?focused:hitCell({x:size/2,y:size/2}),k=e.key;
      if(k==='ArrowLeft')i-=i%side?1:0;
      else if(k==='ArrowRight')i+=i%side<side-1?1:0;
      else if(k==='ArrowUp')i-=side;else if(k==='ArrowDown')i+=side;
      else if(k==='Home')i=0;else if(k==='End')i=399;
      else if(k==='Enter'||k===' '){e.preventDefault();e.stopPropagation();enter(i);return;}
      else if(k==='+' || k==='=' || k==='-'){e.preventDefault();setDepth(depth+(k==='-'?-.2:.2));return;}
      else return;e.preventDefault();e.stopPropagation();focusCell(i);
    });
    if(canvas.tabIndex<0)canvas.tabIndex=0;
    canvas.style.touchAction='none';canvas.setAttribute('aria-description','Arrow keys choose a record. Enter opens it. Plus and minus change magnification.');
    if(motion.addEventListener)listen(motion,'change',function(){
      if(!motion.matches)return;
      if(intro)reveal();
      if(transition){transition.duration=1;transition.start=performance.now()-1;}
      if(move){camera=move.to;move=null;}
      invalidate();
    });
    ['pointerdown','wheel','keydown'].forEach(function(ev){listen(canvas,ev,function(){tour=null;},{passive:true});});
    var observer=window.ResizeObserver ? new ResizeObserver(resize) : null;
    if(observer)observer.observe(canvas);else listen(window,'resize',resize);
    resize();
    return {stopTour:stopTour,show:show,setPlaying:function(d){playingDid=String(d||'');invalidate();},setChosen:function(c){chosenCell=c==null||c<0?-1:c;invalidate();},setDepth:setDepth,focusCell:focusCell,reveal:reveal,playerMap:playerMap,setPeek:setPeek,destroy:function(){dead=true;serial++;cancelTransition();cancelAnimationFrame(frame);clearTimeout(inspectTimer);if(observer)observer.disconnect();events.forEach(function(off){off();});scenes.clear();photos.clear();waitingPhotos.length=0;pointers.clear();state=null;}};
  }

  /* The printed personnel, physical sides and listening history are independent sources. */
  function wallCreditIndex(records) {
    var byId = new Map(records.filter(Boolean).map(function (r) { return [String(r.did), r]; }));
    var links = new Map(), rooms = new Map(), labels = new Map();
    function append(index, key, value) {
      if (!index.has(key)) index.set(key,[]);
      index.get(key).push(value);
    }
    function trackName(r, pos) {
      var track = (r.n.tl || []).find(function (t) { return t[0] === pos; });
      return track ? '“' + String(track[1]).trim() + '”' : '';
    }
    function connection(source, target, name, role, pos, targetRole, targetPos) {
      var a = byId.get(source), b = byId.get(target);
      if (!a || !b || !wallPlayerCredit(a.n,name,role,pos) || !wallPlayerCredit(b.n,name,targetRole,targetPos)) return;
      var first = pos ? trackName(a,pos) : a.al, last = targetPos ? trackName(b,targetPos) : b.al;
      if (!first || !last) return;
      var desc = role === targetRole ? role.toLowerCase() + ' on ' + first + ' and ' + last : role.toLowerCase() + ' on ' + first + ', ' + targetRole.toLowerCase() + ' on ' + last;
      append(links,source,{ r:b, by:name, sourceCue:pos, cue:targetPos, role:targetRole, detail:name + ' · ' + desc + '.', cut:targetPos ? name + ' · ' + targetRole.toLowerCase() + ' on ' + targetPos + ', ' + last + '.' : '', credit:true });
    }
    [
      ['25032481','9401499','Ron Carter','Bass','','Bass','C3'],
      ['9401499','20316430','Ron Carter','Bass','C3','Bass',''],
      ['20316430','30095996','Herbie Hancock','Piano','','Piano',''],
      ['30095996','5415885','Herbie Hancock','Piano','','Keyboards','D3'],
      ['5415885','30095996','Herbie Hancock','Keyboards','D3','Piano',''],
      ['1725651','9870228','Lani Groves','Backing Vocals','A1','Backing Vocals','A1'],
      ['9870228','1725651','Lani Groves','Backing Vocals','A1','Backing Vocals','A1'],
      ['8827787','7568442','Robert Glasper','Keyboards','C3','Keyboards','C3'],
      ['8827787','7427994','Pino Palladino','Bass','C3','Bass','B3'],
      ['7568442','8827787','Robert Glasper','Keyboards','C3','Keyboards','C3'],
      ['7427994','8827787','Pino Palladino','Bass','B3','Bass','C3'],
      ['100002','496781','Nile Rodgers','Producer','','Producer',''],
      ['496781','100002','Nile Rodgers','Producer','','Producer','']
    ].forEach(function (edge) { connection.apply(null,edge); });
    /* Next, the strongest person this record shares with another artist's record: played, sang, wrote or produced on both. */
    var shelf = shelfPeople(records);
    function strong(h) { return rankRoles(hitRoles(h)).filter(function (x) { return (roleWord(x) || x === 'Artist') && roleTier(x) <= 2 && !pressingRole(x); }); }
    records.filter(Boolean).forEach(function (r) {
      var id = String(r.did); if ((links.get(id) || []).length) return;
      var best = null;
      shelf.forEach(function (p) {
        var h = p.hits.get(id); if (!h || p.hits.size < 2 || !/\s/.test(p.key) || !wallNotable(p, r.a)) return;
        var mine = strong(h); if (!mine.length) return;
        p.hits.forEach(function (h2, did2) {
          if (did2 === id) return;
          var b = byId.get(did2); if (!b || norm(b.a) === norm(r.a) || norm(b.al) === norm(r.al)) return;
          var theirs = strong(h2); if (!theirs.length) return;
          var score = (roleTier(mine[0]) + roleTier(theirs[0])) * 10 - Math.min(p.hits.size, 9);
          if (!best || score < best.score) best = { score:score, p:p, b:b, mine:mine[0], theirs:theirs[0], h2:h2 };
        });
      });
      if (!best) return;
      var cue = best.h2.cues.find(function (c) { return c.role === best.theirs; });
      var row = cue && (best.b.n.tl || []).find(function (t) { return t[0] === cue.pos; });
      var w1 = roleWord(best.mine) || 'artist', w2 = roleWord(best.theirs) || 'artist', there = row ? '“' + String(row[1]).trim() + '” on ' + best.b.al : best.b.al;
      append(links,id,{ r:best.b, by:best.p.name, cue:row ? cue.pos : '', role:best.theirs, detail:best.p.name + ' · ' + (w1 === w2 ? w1 + ' on ' + r.al + ' and ' + there : w1 + ' on ' + r.al + ', ' + w2 + ' on ' + there) + '.', credit:true });
    });
    records.filter(Boolean).forEach(function (r) {
      (r.n.at || []).forEach(function (place) {
        if (place[0] === 'Recorded' && place[1]) append(rooms,place[1],r);
      });
      (NOTES.labelOf['d' + r.did] || []).forEach(function (label) { append(labels,label.name,r); });
    });
    function shared(index, type) {
      index.forEach(function (list, name) {
        var unique = Array.from(new Set(list));
        if (unique.length < 2) return;
        unique.forEach(function (r, i) {
          var existing = links.get(String(r.did)) || [];
          if (existing.some(function (item) { return item.credit; }) || existing.length >= 1) return;
          var other = unique.slice(i+1).concat(unique.slice(0,i)).find(function (b) {
            return b.did !== r.did && norm(b.a) !== norm(r.a) && norm(b.al) !== norm(r.al);
          });
          if (other) append(links,String(r.did),{ r:other, by:name, detail:type === 'room' ? 'Both sleeves credit sessions at ' + name + '.' : 'Another pressing on ' + name + '.' });
        });
      });
    }
    shared(rooms,'room'); shared(labels,'label');
    return links;
  }

  function wallListening(record) {
    var id = String(record.did), tracks = (didIndex()[id] || []).map(function (i) { return DATA[i]; });
    var date = BOUGHT && BOUGHT[id];
    var purchase = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !catalogued(date) ? new Date(date + 'T00:00:00Z') : null;
    function printDate(d) { return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}); }
    var peak = (window.BINGES || []).find(function (v) {
      return norm(v.a) === norm(record.a) && norm(v.al) === norm(record.al);
    });
    if (id === '6008095') {
      var song = (window.OBSESS || []).find(function (v) { return v.l === 'Bileo — You Can Win'; });
      if (song && /^\d{4}-\d{2}$/.test(song.start)) {
        var last = -1, gap = 0, a = 0, b = 0;
        song.c.forEach(function (plays,i) { if (plays > 0) { if (last >= 0 && i-last-1 > gap) { a=last; b=i; gap=b-a-1; } last=i; } });
        if (gap) {
          function moment(index) {
            var t = new Date(song.start + '-01T00:00:00Z'); t.setUTCMonth(t.getUTCMonth() + index);
            return t.toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
          }
          return { title:gap + ' months without a logged play', detail:'“You Can Win” had ' + plural(song.c[a],'logged play') + ' in ' + moment(a) + '. The next ' + (song.c[b] === 1 ? 'came' : fmt(song.c[b]) + ' came') + ' in ' + moment(b) + '.' };
        }
      }
    }
    if (peak && purchase) {
      var md = /^(\d{1,2}) (\w+) (\d{4})$/.exec(peak.dl);
      var month = md ? ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(md[2].slice(0,3)) : -1;
      if (month >= 0) {
        var days = Math.round((purchase.getTime() - Date.UTC(+md[3],month,+md[1])) / 86400000);
        if (days > 0 && days <= 45) return { title:plural(days,'day') + ' from ' + plural(peak.n,'logged play') + ' to buying the vinyl', detail:plural(peak.n,'logged track play') + ' from “' + record.al + '” on ' + peak.dl + '. The copy entered the collection on ' + printDate(purchase) + '.' };
      }
    }
    /* Only use track dates for a cue printed on this physical sleeve. */
    var titles = new Set((record.n.tl || []).map(function (row) { return norm(row[1]); }));
    var heard = tracks.filter(function (t) { return titles.has(norm(t.t)) && t.fp && t.pc; }).sort(function (a,b) { return a.fp - b.fp || b.pc - a.pc; });
    if (heard.length && purchase) {
      var first = heard[0], delta = (purchase.getUTCFullYear()-Math.floor(first.fp/100))*12 + purchase.getUTCMonth()+1-first.fp%100;
      if (delta >= 1) {
        var years = Math.floor(delta/12), remainder = delta%12;
        var span = years ? plural(years,'year') + (remainder ? ' and '+plural(remainder,'month') : '') : plural(delta,'month');
        return { title:'First played ' + ym(first.fp) + ', bought on vinyl ' + span + ' later', detail:'“' + first.t.trim() + '” first appears in the listening history in ' + ym(first.fp) + '. The copy entered the collection on ' + printDate(purchase) + '.' };
      }
    }
    if (peak) return { title:plural(peak.n,'play') + ' in one day', detail:'Track plays logged from “' + record.al + '” on ' + peak.dl + '.' };
    var best = heard.sort(function (a,b) { return b.pc-a.pc; })[0];
    if (best) return { title:plural(best.pc,'logged play'), detail:'“' + best.t.trim() + '” has the most logged plays among the matched tracks on this pressing.' };
    if (purchase) return {title: printDate(purchase), detail:'The date this pressing entered the collection.'};
    return null;
  }

  function wallConnection(state, r, requested) {
    var host = $('.rf-sw-credit',state.shell), id=String(r.did), links = state.connections.get(id) || [], story = wallListening(r), people = wallPlayerButtons(state);
    var mode = requested || state.discoveryMode || (links.length ? 'sleeve' : 'history');
    if (!links.length && mode === 'sleeve') mode = 'history';
    if (!story && mode === 'history' && !links.length && !people) { host.hidden=true; state.wallLinks=[]; return; }
    if (!story && mode === 'history') mode='sleeve';
    if (requested) state.discoveryMode = requested; state.wallLinks=[];
    var panelTitle = '';
    if (mode === 'sleeve' && id === '8827787' && links.length > 1) {
      var cut = (r.n.tl || []).find(function (row) { return row[0] === 'C3'; });
      if (cut) panelTitle = 'Follow a player from ' + cut[0] + ', “' + cut[1].trim() + '”';
    }
    var buttons = '<div class="rf-sw-sections" role="group" aria-label="Explore this pressing">';
    if (links.length) buttons += '<button type="button" data-wall-mode="sleeve" aria-pressed="' + (mode==='sleeve') + '">On the sleeve</button>';
    if (story) buttons += '<button type="button" data-wall-mode="history" aria-pressed="' + (mode==='history') + '">Listening history</button>';
    buttons += '</div>';
    var routes = mode === 'sleeve' ? links : [];
    var article = '';
    if (mode === 'history') {
      article = '<div class="rf-sw-fact"><strong>' + E(story.title) + '</strong><p>' + E(story.detail) + '</p></div>';
      var next = id === '14025860' ? '3366766' : id === '3366766' ? '6008095' : '14025860';
      var nextRecord = state.byId.get(next), nextStory = nextRecord && wallListening(nextRecord);
      if (nextStory) routes = [{r:nextRecord,by:'Listening history',detail:nextStory.title,short:true}];
    }
    var histLine = false ? '<button type="button" class="rf-sw-histline" data-wall-mode="history"><span>Listening history</span> ' + E(story.title) + ' →</button>' : '';
    if (panelTitle) article = '<p class="rf-sw-fork">' + E(panelTitle) + '</p>' + article;
    var visible = routes.slice(0,2);
    host.innerHTML = buttons + article + '<div class="rf-sw-routes">' + visible.map(function (edge, i) {
      return '<button type="button" class="rf-sw-connection' + (edge.short ? ' rf-sw-follow' : '') + '" data-wall-edge="' + i + '"><span class="rf-sw-credit-art"></span><span><strong>' + E(edge.r.a+' · '+edge.r.al) + ' →</strong><i>' + E(panelTitle && edge.cut || edge.detail) + '</i></span></button>';
    }).join('') + '</div>' + histLine + people;
    host.hidden=false;
    state.wallLinks = visible;
    $$('.rf-sw-connection',host).forEach(function (btn,i) { makeWallThumb($('.rf-sw-credit-art',btn),visible[i].r); });
  }

  var CREDIT_ALIAS = { 'pretty purdie':'bernard purdie', 'bernard pretty purdie':'bernard purdie', 'dan casimir':'daniel casimir', 'bob powers':'bob power', 'joey negro':'dave lee' };
  var COMMON_SURNAMES = /^(williams|smith|jones|brown|johnson|davis|miller|wilson|taylor|moore|thomas|jackson|white|harris|martin|thompson|robinson|clark|lewis|lee|walker|hall|allen|young|king|wright|scott|green|baker|adams|hill|wood|evans|ward|turner|parker|collins|edwards|stewart|morris|james|bell|cook|carter|cooper|bailey|reed|kelly|howard|cox|ward|gray|grey|james|watson|brooks|price|bennett|wood|barnes|ross|henderson|coleman|jenkins|perry|powell|long|patterson|hughes|flores|washington|butler|simmons|foster|bryant|alexander|russell|griffin|hayes|myers|ford|hamilton|graham|sullivan|wallace|woods|cole|west|jordan|owens|reynolds|fisher|ellis|harrison|gibson|mcdonald|cruz|marshall|gomez|murray|freeman|wells|webb|simpson|stevens|tucker|porter|hunter|hicks|crawford|henry|boyd|mason|morales|kennedy|warren|dixon|ramos|reyes|burns|gordon|shaw|holmes|rice|robertson|hunt|black|daniels|palmer|mills|nichols|grant|knight|ferguson|rose|stone|hawkins|dunn|perkins|hudson|spencer|gardner|stephens|payne|pierce|berry|matthews|arnold|wagner|willis|ray|watkins|olson|carroll|duncan|snyder|hart|cunningham|bradley|lane|andrews|ruiz|harper|fox|riley|armstrong|carpenter|weaver|greene|lawrence|elliott|chavez|sims|austin|peters|kelley|franklin|lawson)$/i;
  var PERFORMED = new Set(['Bass','Electric Bass','Double Bass','Acoustic Bass','Vocals','Lead Vocals','Backing Vocals','Piano','Electric Piano','Organ','Keyboards','Synthesizer','Guitar','Electric Guitar','Rhythm Guitar','Lead Guitar','Acoustic Guitar','Drums','Percussion','Congas','Handclaps','Trumpet','Flugelhorn','Saxophone','Tenor Saxophone','Alto Saxophone','Soprano Saxophone','Baritone Saxophone','Trombone','Flute','Vibraphone','Strings','Violin','Cello','Harp','Clavinet','Rhodes','Moog']);
  var NAME_VARIANT = {};
  function canonName(x) {
    var k = String(x || '').replace(/\s*\(\d+\)\s*$/, '').replace(/\s*["“”][^"“”]*["“”]\s*/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    k = CREDIT_ALIAS[k] || k;
    return NAME_VARIANT[k] || k;
  }
  /* Two spellings of one person: same surname with a short form or one added/dropped letter in the first name, or
     the same first name with one added/dropped letter in the surname. Groups and joint credits never merge. */
  function nameTokens(k) {
    var s = String(k).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/,?\s+(jr|sr|ii|iii)\.?$/, '').replace(/['´‘’]/g, '');
    if (/,|&|\band\b|^the\s|orchestra|choir|ensemble|brothers|sisters|quartet|quintet|trio|singers|band$|strings$|horns$/.test(s)) return null;
    var t = s.replace(/\./g, ' ').replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean);
    return t.length >= 2 ? t : null;
  }
  function oneIndel(a, b) {
    if (Math.abs(a.length - b.length) !== 1) return false;
    var s = a.length < b.length ? a : b, l = a.length < b.length ? b : a, i = 0;
    while (i < s.length && s[i] === l[i]) i++;
    return s.slice(i) === l.slice(i + 1);
  }
  var NICK = {mike:'michael',mick:'michael',mikey:'michael',bob:'robert',bobby:'robert',rob:'robert',robbie:'robert',bill:'william',billy:'william',will:'william',jim:'james',jimmy:'james',tom:'thomas',tommy:'thomas',dave:'david',joe:'joseph',joey:'joseph',tony:'anthony',rick:'richard',ricky:'richard',dick:'richard',ted:'edward',eddie:'edward',ed:'edward',andy:'andrew',pete:'peter',fred:'frederick',freddie:'frederick',larry:'lawrence',laurence:'lawrence',ron:'ronald',ronnie:'ronald',don:'donald',donnie:'donald',ken:'kenneth',kenny:'kenneth',jerry:'gerald',gerry:'gerald',charlie:'charles',chuck:'charles',danny:'daniel',johnny:'john',jack:'john',steve:'steven',stevie:'steven',nick:'nicholas',greg:'gregory',jeff:'jeffrey',pat:'patrick',walt:'walter',al:'albert',hank:'henry',harry:'henry'};
  function sameNameVariant(a, b) {
    var ta = nameTokens(a), tb = nameTokens(b); if (!ta || !tb) return false;
    var fa = ta[0], fb = tb[0], la = ta[ta.length-1], lb = tb[tb.length-1];
    if (la === lb && fa !== fb && (NICK[fa] || fa) === (NICK[fb] || fb)) return true;
    if (la === lb) {
      if (fa === fb) return ta.length === 2 || tb.length === 2 || ta.join(' ') === tb.join(' ');
      if (Math.min(fa.length, fb.length) >= 3 && (fa.indexOf(fb) === 0 || fb.indexOf(fa) === 0)) return true;
      return Math.min(fa.length, fb.length) >= 4 && oneIndel(fa, fb);
    }
    return fa === fb && fa.length >= 3 && Math.min(la.length, lb.length) >= 4 && oneIndel(la, lb);
  }
  function creditNames(list) {
    var out = [];
    (list || []).forEach(function (n) {
      var parts = String(n).split(/\s+(?:&|And)\s+/);
      if (parts.length > 1 && parts.every(function (p) { return /\s/.test(p.trim()) && !/,/.test(p) && !/^The\s/i.test(p.trim()); })) parts.forEach(function (p) { out.push(p.trim()); });
      else out.push(String(n).trim());
    });
    return out.filter(function (n) { return n && !/^[A-Z0-9.]{2,5}$/.test(n) && !/^(various|unknown artist)$/i.test(n) && !/\b(inc|ltd|llc|limited|studios?|records|recordings|publishing|productions)\.?$/i.test(n) && !(!/\s/.test(n) && (n.length < 4 || COMMON_SURNAMES.test(n))); });
  }
  var shelfPeopleCache = new WeakMap();
  function shelfPeople(records) {
    if (shelfPeopleCache.has(records)) return shelfPeopleCache.get(records);
    var people = new Map();
    function add(r, role, names, pos, orig) {
      creditNames(names).forEach(function (nm) {
        var key = canonName(nm); if (!key) return;
        var p = people.get(key); if (!p) { p = { key:key, names:new Map(), hits:new Map() }; people.set(key,p); }
        p.names.set(nm,(p.names.get(nm) || 0) + 1);
        var did = String(r.did), h = p.hits.get(did); if (!h) { h = { album:[], cues:[] }; p.hits.set(did,h); }
        if (orig) h.orig = true; else h.owned = true;
        if (pos) h.cues.push({ pos:pos, role:role }); else if (h.album.indexOf(role) < 0) h.album.push(role);
      });
    }
    records.filter(Boolean).forEach(function (r) {
      /* The record's own artists count as a credit, so a pressing with no Discogs credits still links. */
      if (r.a && !/^various/i.test(String(r.a))) {
        var arts = String(r.a).split(/\s+\/\s+|\s+(?:feat\.?|featuring|ft\.?|with)\s+/i).map(function (x) { return x.trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
        add(r,'Artist',arts,'');
      }
      (r.n.cr || []).forEach(function (c) { add(r,c[0],c[1],''); });
      Object.values(r.n.tc || {}).forEach(function (t) { (t.cr || []).forEach(function (c) { add(r,c[0],c[1],t.p); }); });
      (r.n.ocr || []).forEach(function (c) { add(r,c[0],c[1],'',true); });
      Object.keys(r.n.otc || {}).forEach(function (title) { var row = (r.n.tl || []).find(function (t) { return snKey(t[1]) === title; }); (r.n.otc[title] || []).forEach(function (c) { add(r,c[0],c[1],row ? row[0] : '',true); }); });
    });
    /* "A. Malheiros" joins "Alex Malheiros" only when exactly one full name on the shelf fits; otherwise it links nothing. Single-word run-out signatures on cutting credits are left out. */
    var full = Array.from(people.values()).filter(function (p) { return !/^[a-z]\.\s?\S/.test(p.key); });
    Array.from(people.values()).forEach(function (p) {
      var m = /^([a-z])\.\s?(.+)$/.exec(p.key); if (!m) return;
      var artOf = function (did) { var rr = records.find(function (x) { return x && String(x.did) === String(did); }); return rr ? norm(rr.a) : ''; }, mine = Array.from(p.hits.keys()), myArts = mine.map(artOf);
      var fits = full.filter(function (q) { var parts = q.key.split(' '); if (!(parts.length >= 2 && parts[0][0] === m[1] && parts.slice(1).join(' ') === m[2])) return false; return Array.from(q.hits.keys()).some(function (did) { return mine.indexOf(did) >= 0 || myArts.indexOf(artOf(did)) >= 0; }); });
      if (fits.length === 1) { var q = fits[0]; p.names.forEach(function (c,nm) { q.names.set(nm,(q.names.get(nm) || 0) + c); }); p.hits.forEach(function (h,did) { var t = q.hits.get(did); if (!t) q.hits.set(did,h); else { h.album.forEach(function (r) { if (t.album.indexOf(r) < 0) t.album.push(r); }); t.cues = t.cues.concat(h.cues); } }); }
      people.delete(p.key);
    });
    /* Spellings of one person merge into the one credited most. */
    var byCount = Array.from(people.values()).sort(function (a,b) { return b.hits.size - a.hits.size || a.key.localeCompare(b.key); });
    byCount.forEach(function (p, i) {
      if (!people.has(p.key)) return;
      for (var j = i + 1; j < byCount.length; j++) {
        var q = byCount[j]; if (!people.has(q.key) || !sameNameVariant(p.key, q.key)) continue;
        q.names.forEach(function (c,nm) { p.names.set(nm,(p.names.get(nm) || 0) + c); });
        q.hits.forEach(function (h,did) { var t = p.hits.get(did); if (!t) p.hits.set(did,h); else { h.album.forEach(function (r) { if (t.album.indexOf(r) < 0) t.album.push(r); }); t.cues = t.cues.concat(h.cues); if (h.owned) t.owned = true; if (h.orig) t.orig = true; } });
        people.delete(q.key); NAME_VARIANT[q.key] = p.key;
      }
    });
    people.forEach(function (p, key) {
      if (/\s/.test(key)) return;
      var roles = []; p.hits.forEach(function (h) { roles = roles.concat(h.album, h.cues.map(function (c) { return c.role; })); });
      if (roles.length && roles.every(function (r) { return /lacquer|cut|master/i.test(r); })) people.delete(key);
    });
    people.forEach(function (p) { p.name = Array.from(p.names.entries()).sort(function (a,b) { var ia = /^[A-Z]\.\s?\S/.test(a[0]), ib = /^[A-Z]\.\s?\S/.test(b[0]); return (ia - ib) || b[1]-a[1] || b[0].length-a[0].length; })[0][0]; });
    people.forEach(function (p) { p.name = String(snAkaFix(p.name)).replace(/^Bro \?uestlove$/,'Questlove').replace(/\?uestlove/,'Questlove'); });
    shelfPeopleCache.set(records,people);
    return people;
  }
  function snKey(s) { s = String(s || '').toLowerCase().replace(/\s*[\(\[].*?[\)\]]/g, '').replace(/\s+-\s+.*$/, ''); return s.replace(/[^a-z0-9]+/g, ' ').trim(); }
  function wallPlayerCredit(note, name, role, position) {
    var credits = note.cr || [], want = canonName(name);
    if (position) {
      var track = Object.values(note.tc || {}).find(function (row) { return row.p === position; });
      credits = track && track.cr || [];
    }
    return credits.some(function (c) { return c[0] === role && Array.isArray(c[1]) && creditNames(c[1]).some(function (n) { return canonName(n) === want; }); });
  }

  function wallArrival(state, record, options) {
    var host = $('.rf-sw-arrival',state.shell);
    var person = options && options.via, role = options && options.arrivalRole, pos = options && options.arrivalCue || '';
    var key = [record.did, person || '', role || '', pos].join('|');
    if (state.arrivalKey === key) return;
    state.arrivalKey = key; state.arrival = null; host.replaceChildren(); host.hidden = true;
    if (!person || !role || !wallPlayerCredit(record.n,person,role,pos)) return;
    var list = record.n.tl || [], row = pos && list.find(function (v) { return v[0] === pos; });
    if (pos && !row) return;
    var side = /^([A-Z])\d+$/.exec(pos), bands = '';
    if (side) {
      var tracks = list.filter(function (v) {return v[0] && v[0][0] === side[1];});
      bands = '<span class="rf-sw-cuebands" aria-hidden="true">' + tracks.map(function (v) {return '<i' + (v[0] === pos ? ' class="on"' : '') + '></i>';}).join('') + '</span>';
    }
    var title = row ? String(row[1]).trim() : 'Album credit';
    var action = row ? 'Open ' + pos + ', ' + title + ' in Sleeve notes' : 'Open the album credit for ' + person + ' in Sleeve notes';
    var credits = person + ' · ' + (roleWord(role) || role);
    host.innerHTML = '<button type="button" class="rf-sw-cuestrip" data-sw-cue aria-label="' + E(action + '. ' + credits) + '">' +
      '<span class="rf-sw-cuecode"><b>' + E(pos || 'LP') + '</b>' + bands + '</span>' +
      '<span class="rf-sw-cuecopy"><strong>' + E(title) + '</strong><small>' + E(credits) + '</small></span>' +
      '<span class="rf-sw-cuelink">Sleeve notes</span></button>';
    state.arrival = {person:person, role:role, pos:pos, title:title};
    host.hidden = false;
  }

  function focusWallCue(pressing) {
    var state = sleeveWallCache, arrival = state && state.arrival;
    if (!arrival || !state.record || String(state.record.did) !== String(pressing.did)) return false;
    var item;
    if (arrival.pos) {
      item = $$('.rf-sn-tl li',snEl).find(function (li) {
        return $('.rf-sn-pos',li).textContent === arrival.pos && $('.rf-sn-tt',li).textContent.trim() === arrival.title;
      });
      if (item) {
        var mark = doc.createElement('small');
        mark.className = 'rf-sn-cueperson';
        mark.textContent = arrival.person + ' · ' + arrival.role;
        item.appendChild(mark);
      }
    } else {
      item = $$('.rf-sn-cr',snEl).find(function (credit) {
        return credit.firstElementChild.textContent === arrival.role &&
          $$('[data-v]',credit).some(function (a) {return canonName(a.dataset.v) === canonName(arrival.person);});
      });
    }
    if (!item) return false;
    item.classList.add('rf-sn-cued'); item.tabIndex = -1;
    item.setAttribute('aria-label', [arrival.pos, arrival.title, arrival.person, arrival.role].filter(Boolean).join(', '));
    item.focus({preventScroll:true}); item.scrollIntoView({block:'center',behavior:'instant'});
    return true;
  }


  function wallPlayerHits(records, person) {
    var p = shelfPeople(records).get(canonName(person));
    if (!p) return [];
    var every = []; p.hits.forEach(function (h) { every = every.concat(hitRoles(h)); });
    var pref = rankRoles(every), at = function (role) { var i = pref.indexOf(role); return i < 0 ? 999 : i; };
    return records.filter(Boolean).map(function (r) {
      var h = p.hits.get(String(r.did)); if (!h) return null;
      var cue = h.cues.slice().sort(function (a,b) { return at(a.role) - at(b.role); })[0] || null;
      var album = h.album.slice().sort(function (a,b) { return at(a) - at(b); })[0] || '';
      var row = cue && (r.n.tl || []).find(function (t) { return t[0] === cue.pos; });
      var useCue = row && (!album || at(cue.role) <= at(album));
      return { orig:!!(h.orig && !h.owned), r:r, by:p.name, role:useCue ? cue.role : album || (cue && cue.role) || '', cue:useCue ? cue.pos : '', title:useCue ? String(row[1]).trim() : '', year:Number((pressingRole(useCue ? cue.role : album || (cue && cue.role)) ? '' : r.n.o && r.n.o.y) || r.n.y) || 0, yearKind:r.n.o && r.n.o.y && !pressingRole(useCue ? cue.role : album || (cue && cue.role)) ? 'First released ' : 'Pressing ' };
    }).filter(Boolean).sort(function (a,b) {return (a.year || 9999)-(b.year || 9999) || a.r.al.localeCompare(b.r.al);});
  }

  var CREDIT_GROUPS = [
    ['Played', function (r) { return r === 'Artist' || PERFORMED.has(r) || /vocal|piano|bass|drum|guitar|sax|trumpet|percussion|keyboard|synth|organ|flute|strings|horn|brass|reed|woodwind|violin|cello|conga|clarinet|harmonica|vibra|trombone|tuba|banjo|accordion/i.test(r); }],
    ['Wrote and produced', function (r) { return /produc|written|writer|compos|arrang|lyric|music by|songwriter|conduct/i.test(r); }],
    ['Engineered', function (r) { return /engineer|record|mix/i.test(r); }],
    ['Sleeve', function (r) { return /design|art direction|artwork|photo|cover|illustrat|layout|liner|notes/i.test(r); }],
    ['Cut and mastered', function (r) { return /master|lacquer|cut/i.test(r); }]
  ];
  function rolePriority(r) {
    var x = String(r).toLowerCase();
    if (x === 'artist') return 0;
    if (/compos|written|writer|lyric|songwriter|music by|words by/.test(x)) return 3;
    if (/produc/.test(x)) return 4;
    if (/lead vocal|^vocals$|^voice$|^rap$/.test(x)) return 0;
    if (/backing|chorus|handclap|choir|harmony/.test(x)) return 2;
    if (PERFORMED.has(r) || /piano|bass|drum|guitar|sax|trumpet|percussion|keyboard|synth|organ|flute|strings|horn|brass|reed|violin|viola|cello|conga|clarinet|harmonica|vibra|trombone|clavinet|tuba|harp|bongo|timbal|tambourine|marimba|banjo|accordion|mellotron/.test(x)) return 1;
    if (/arrang|conduct/.test(x)) return 5;
    return 6;
  }
  function roleWord(r) {
    var x = String(r || '').toLowerCase().replace(/-/g,' ').replace(/\s+/g,' ').trim();
    if (/^(written by|written|writer|songwriter|composed by|composer|music by|lyrics by|words by|words and music by)$/.test(x)) return 'wrote';
    if (x === 'created by' || x === 'accompanied by' || x === 'accompanied' || x === 'artist') return '';
    if (x === 'lead vocals') return 'vocals';
    if (x === 'producer') return 'produced';
    if (x === 'co producer') return 'co-produced';
    if (x === 'engineer') return 'engineered';
    if (x === 'lacquer cut by') return 'cut';
    return x.replace(/ by$/,'');
  }
  function roleLine(list) {
    var words = rankRoles(list).map(roleWord).filter(function (w,i,a) { return w && a.indexOf(w) === i; });
    words = words.filter(function (w) { return !words.some(function (v) { return v !== w && w.slice(-(v.length + 1)) === ' ' + v; }); });
    if (!words.length) return '';
    var second = words[0] !== 'wrote' && words.indexOf('wrote') > 0 ? 'wrote' : words[1];
    return [words[0], second].filter(Boolean).join(', ');
  }
  function pressingRole(r) { return /master|lacquer|cut by|restor|transfer/i.test(String(r || '')); }
  function hitRoles(h) { return h.album.concat(h.cues.map(function (c) { return c.role; })).filter(function (v,i,a) { return a.indexOf(v) === i; }); }
  function roleTier(r) { var p = rolePriority(r); return p <= 2 ? 0 : p - 2; }
  function rankRoles(list) {
    var n = {}; list.forEach(function (v) { n[v] = (n[v] || 0) + 1; });
    return Object.keys(n).sort(function (a,b) { return roleTier(a) - roleTier(b) || n[b] - n[a] || rolePriority(a) - rolePriority(b); });
  }
  /* People worth following: their own records in the archive (and music roles here), two or more productions on
     the shelf, or the record's own artist. Cutting, mastering, engineering and sleeve credits are not offered. */
  var MADE = /produc|arrang|conduct/i;
  function wallNotable(p, ownArtist) {
    var key = norm(p.name); if (!key) return false;
    if (ownArtist && key.length > 2 && norm(ownArtist).indexOf(key) >= 0) return true;
    var made = 0, music = false;
    p.hits.forEach(function (h) { var rs = hitRoles(h); if (rs.some(function (r) { return MADE.test(r); })) made++; if (rs.some(function (r) { return r === 'Artist' || (roleWord(r) && roleTier(r) <= 1 && !pressingRole(r)); })) music = true; });
    if (made >= 2) return true;
    return music && !!artistIndex()[key];
  }
  function wallPlayerButtons(state) {
    var rec = state.record; if (!rec) return '';
    var groups = [{ name:'Produced', people:[] }, { name:'Played', people:[] }, { name:'Wrote', people:[] }];
    shelfPeople(state.records).forEach(function (p) {
      var h = p.hits.get(String(rec.did)); if (!h || p.hits.size < 2 || !wallNotable(p, rec.a)) return;
      var here = hitRoles(h);
      var g = here.some(function (r) { return MADE.test(r); }) ? groups[0] : here.some(function (r) { return r === 'Artist' || (roleWord(r) && roleTier(r) === 0); }) ? groups[1] : here.some(function (r) { return roleTier(r) === 1; }) ? groups[2] : null;
      if (g) g.people.push({ p:p, role:roleLine(here) });
    });
    var html = groups.filter(function (g) { return g.people.length; }).map(function (g) {
      g.people.sort(function (a,b) { return b.p.hits.size - a.p.hits.size || a.p.name.localeCompare(b.p.name); });
      return '<div class="rf-sw-people-row"><span class="rf-sw-people-k">' + E(g.name) + '</span>' + g.people.map(function (x) {
        return '<button type="button" class="rf-sw-findplayer" data-sw-player="' + E(x.p.name) + '" aria-expanded="false" title="' + E(x.p.name + ', ' + x.role + ', on ' + x.p.hits.size + ' records on the wall') + '"><b>' + E(x.p.name) + '</b><i>' + E(x.role) + '</i><em>on ' + x.p.hits.size + '</em></button>';
      }).join('') + '</div>';
    }).join('');
    if (!html) return '';
    var lead = (groups[0].people[0] || (groups.find(function (g) { return g.people.length; }) || {people:[]}).people[0]);
    var prompt = lead ? '<button type="button" class="rf-sw-people-prompt" data-sw-player="' + E(lead.p.name) + '">' + E(lead.p.name) + (lead.role ? ' (' + E(lead.role) + ' here)' : '') + ' is on ' + lead.p.hits.size + ' records on this wall. <span>Light them up</span></button>' : '';
    if (!state.playerLists) state.playerLists = new Map();
    return '<div class="rf-sw-people"><p class="rf-sw-people-h">Find them on the wall</p>' + prompt + '<div class="rf-sw-people-list">' + html + '</div></div>';
  }

  function wallShowPlayer(state,panel,index,fromControl) {
    var host = $('.rf-sw-playershelf',state.shell), hit = panel.hits[index];
    if (!hit) return;
    panel.i = index; var self = String(hit.r.did) === String(state.record.did);
    var via = (roleWord(hit.role) || (hit.role === 'Artist' ? 'artist' : 'credited')) + (hit.cue ? ' · ' + hit.cue + ' “' + hit.title + '”' : ' · Album credit') + (hit.orig ? ' · on the first release' : '');
    var yrs = panel.hits.map(function (h) { return h.year; }).filter(Boolean), allRoles = [], pp = shelfPeople(state.records).get(canonName(panel.name));
    panel.hits.forEach(function (h) { var x = pp && pp.hits.get(String(h.r.did)); if (x) allRoles = allRoles.concat(hitRoles(x)); else if (h.role) allRoles.push(h.role); });
    var mainRole = roleLine(allRoles), hereHit = pp && pp.hits.get(String(state.record.did)), hereRole = hereHit ? roleLine(hitRoles(hereHit)) : '';
    var span = yrs.length ? (Math.min.apply(null,yrs) === Math.max.apply(null,yrs) ? String(yrs[0]) : Math.min.apply(null,yrs) + ' to ' + Math.max.apply(null,yrs)) : '';
    $('[data-player-caption]',host).innerHTML = E([panel.name, hereRole ? hereRole.toLowerCase() + ' here' : '', 'on ' + plural(panel.hits.length,'record') + (mainRole && mainRole !== hereRole ? ' (' + mainRole.toLowerCase() + ')' : ''), span].filter(Boolean).join(' · ')) + ' <a href="#" class="rf-l rf-sw-out" data-go="person" data-v="' + E(panel.name) + '">Their page →</a>';
    var hop = $('.rf-sw-hop',host), lit = new Set(panel.hits.map(function (h) { return String(h.r.did); })), also = [];
    shelfPeople(state.records).forEach(function (p) {
      if (canonName(p.name) === canonName(panel.name)) return;
      var n = 0; p.hits.forEach(function (h,did) { if (lit.has(did)) n++; });
      if (n >= 2 && wallNotable(p)) { var rs = []; p.hits.forEach(function (h,did) { if (lit.has(did)) rs = rs.concat(hitRoles(h)); }); also.push([p.name,n,roleLine(rs)]); }
    });
    var tierOf = function (line) { var w = String(line || '').split(',')[0].trim(); return !w ? 9 : /choir|backing|chorus|handclap/.test(w) ? 1.5 : /^(wrote|produced|co-produced)$/.test(w) ? 1 : /engineer|mix|master|cut|record|design|photo|art|cover|liner|consult|assist/.test(w) ? 3 : /arrang|conduct/.test(w) ? 2 : 0; };
    also.sort(function (a,b) { return (tierOf(a[2]) > 1) - (tierOf(b[2]) > 1) || b[1]-a[1] || tierOf(a[2]) - tierOf(b[2]) || a[0].localeCompare(b[0]); });
    var showAll = state.hopAll === panel.name, shown = showAll ? also : also.slice(0,6);
    hop.innerHTML = also.length ? '<span>Also on these</span>' + shown.map(function (x) { return '<button type="button" class="rf-sw-findplayer" data-sw-player="' + E(x[0]) + '" aria-expanded="false"><b>' + E(x[0]) + '</b><i>' + E(x[2]) + '</i><em>on ' + x[1] + '</em></button>'; }).join('') + (also.length > 6 && !showAll ? '<button type="button" class="rf-sw-hopmore" data-sw-hopmore>' + (also.length - 6) + ' more</button>' : '') : '';
    hop.hidden = !also.length;
    $('[data-player-title]',host).textContent = hit.r.a + ' · ' + hit.r.al;
    var stopTs = (didIndex()[String(hit.r.did)] || []).map(function (i) { return DATA[i]; }), stopPlays = stopTs.reduce(function (n, t) { return n + (t.pc || 0); }, 0);
    var stopFirst = stopTs.map(function (t) { return +t.fp || 0; }).filter(Boolean).sort()[0], stopBought = BOUGHT && BOUGHT[String(hit.r.did)];
    var stopLife = [stopBought && /^\d{4}-\d{2}/.test(stopBought) && !catalogued(stopBought) ? 'bought ' + ym(+stopBought.slice(0,7).replace('-','')) : '', stopPlays ? plural(stopPlays,'play') : '', stopFirst ? 'first played ' + ym(stopFirst) : ''].filter(Boolean).join(' · ');
    $('[data-player-detail]',host).textContent = [hit.year ? hit.yearKind + hit.year : '',via,stopLife].filter(Boolean).join(' · ');
    $('[data-player-enter]',host).disabled=self;
    $('[data-player-enter]',host).textContent=self ? 'This cover' : 'Open sleeve →';
    host.dataset.playerDid = hit.r.did; host.dataset.playerIndex=hit.index;
    host.hidden = false;
    state.engine.playerMap(panel.hits.map(function (h) {return h.index;}),hit.index,fromControl);
    $$('.rf-sw-findplayer',state.shell).forEach(function (b) {b.setAttribute('aria-expanded',String(b.dataset.swPlayer === panel.name));});
  }

  function wallStartPlayer(state,person,entry,preferred,fromControl) {
    if (!state.playerLists) state.playerLists = new Map();
    var list = state.playerLists.get(person);
    if (!list) { list = wallPlayerHits(state.records, person); state.playerLists.set(person, list); }
    if (!list || list.length < 2 || !entry || !state.record) return;
    var source = state.record, request = state.playerRequest = {};
    pressingAtlas.map(String(source.did)).then(function (order) {
      if (state.playerRequest !== request || state.record !== source || current !== entry || !order) return;
      var positions = new Map(Array.from(order,function (n,i) {return [String(pressingAtlas.ids[n]),i];}));
      var matches = list.filter(function (edge) {return positions.has(String(edge.r.did));}).map(function (edge) {
        return Object.assign({index:positions.get(String(edge.r.did))},edge);
      });
      if (!matches.length) return;
      if (!state.playerVisits) state.playerVisits = new WeakMap();
      var choice = preferred || (state.connections.get(String(source.did)) || []).find(function (edge) {return edge.by === person;}) || {};
      var did = preferred && preferred.did || (choice.r && choice.r.did);
      var chosen = matches.findIndex(function (v) {return String(v.r.did) === String(did);});
      if (chosen < 0) chosen = 0;
      if (choice.cue && choice.role && wallPlayerCredit(matches[chosen].r.n, person, choice.role, choice.cue)) {
        var row = (matches[chosen].r.n.tl || []).find(function (x) {return x[0] === choice.cue;});
        if (row) Object.assign(matches[chosen],{cue:choice.cue,role:choice.role,title:String(row[1]).trim()});
      }
      var panel = state.player = {name:person,hits:matches,i:chosen};
      state.playerVisits.set(entry,panel);
      wallShowPlayer(state,panel,chosen,false);
      if (fromControl) { try { history.pushState(Object.assign({}, history.state || {}, { swFind: person }), ''); state.findDepth = (state.findDepth || 0) + 1; } catch (err) {} }
      if (fromControl) {
        $('[data-player-enter]',state.shell).focus({preventScroll:true});
        if (matchMedia('(max-width:900px)').matches) { var fr = $('.rf-sw-frame',state.shell); if (fr) setTimeout(function () { if (fr.getBoundingClientRect().top < 40) fr.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'}); }, 80); }
      }
    });
  }

  var swFindSkip = false;
  window.addEventListener('popstate', function () {
    if (swFindSkip) { swFindSkip = false; return; }
    var s = sleeveWallCache, want = history.state && history.state.swFind;
    if (!s || !current || current.t !== 'wall') return;
    if (!want) { if (s.player) { var name = s.player.name; wallEndPlayer(s,false,true); s.findDepth = 0; var chip = $$('.rf-sw-findplayer',s.shell).find(function (b) { return b.dataset.swPlayer === name; }); if (chip) chip.focus({preventScroll:true}); } }
    else if (typeof want === 'string' && (!s.player || s.player.name !== want)) { s.findDepth = Math.max(0,(s.findDepth || 1) - 1); wallStartPlayer(s,want,current,null,false); }
  }, true);
  function wallEndPlayer(state,keepVisit,fromHistory) {
    if (!keepVisit && !fromHistory && history.state && history.state.swFind) { swFindSkip = true; history.go(-Math.max(1,state.findDepth || 1)); state.findDepth = 0; }
    var wasName = state.player && state.player.name;
    state.playerRequest = null; state.player = null;
    if (!keepVisit && wasName && matchMedia('(max-width:900px)').matches) { var back = $$('.rf-sw-people .rf-sw-findplayer',state.shell).find(function (b) { return b.dataset.swPlayer === wasName; }); if (back) setTimeout(function () { back.scrollIntoView({block:'center',behavior:'instant'}); back.focus({preventScroll:true}); }, 0); }
    var host = $('.rf-sw-playershelf',state.shell);
    host.hidden = true; delete host.dataset.playerDid; delete host.dataset.playerIndex;
    if (state.engine) state.engine.playerMap([],null,false);
    $$('.rf-sw-findplayer',state.shell).forEach(function (b) {b.setAttribute('aria-expanded','false');});
    if (!keepVisit && state.playerVisits && current) state.playerVisits.delete(current);
  }

  function wallEnterPlayer(state,hit) {
    if (hit && String(hit.r.did)!==String(state.record.did)) openWallRecord(hit.r,hit.index,hit.by,hit);
  }

  function wallPlayerClick(state,b) {
    var person = b.dataset.swPlayer;
    if (person) {
      if (state.player && state.player.name === person) wallEndPlayer(state,false);
      else wallStartPlayer(state,person,current,null,true);
      return true;
    }
    var panel = state.player;
    if (!panel || !b.closest('.rf-sw-playershelf')) return false;
    if (b.hasAttribute('data-player-step')) {
      wallShowPlayer(state,panel,(panel.i+Number(b.dataset.playerStep)+panel.hits.length)%panel.hits.length,true);
    } else if (b.hasAttribute('data-player-enter')) wallEnterPlayer(state,panel.hits[panel.i]);
    else if (b.hasAttribute('data-player-exit')) {
      var name=panel.name;
      wallEndPlayer(state,false);
      var opener = $$('.rf-sw-findplayer',state.shell).find(function(btn){return btn.dataset.swPlayer===name;});
      if (opener) opener.focus({preventScroll:true});
    }
    return true;
  }


  /* A cover built from the physical collection. Every square keeps its pressing identity. */
  var sleeveWallCache;
  const longTakeSequence = {"title":"The long take","selection":"Ten unranked sleeves from Ben’s collection","opening":{"title":"A New Perspective","caption":"Chrome catches the light along the edge of a car grille.","from":{"x":0.18,"y":0.586,"size":0.3,"angle":-48},"to":{"x":0.5,"y":0.5,"size":1,"angle":0},"note":"Open with the actual jacket visible, then take up the chrome glint. Ivory and black, no graphic flare."},"shots":[{"did":30095996,"atlasIndex":315,"artist":"Donald Byrd","title":"A New Perspective","note":"A bright bonnet falls away to a chrome-rimmed oval grille."},{"did":32419512,"atlasIndex":341,"artist":"Tom Noble Presents House Of Spirits","title":"House Of Spirits","note":"A pale hand balances a glass. A tiny pink figure sits in its bowl."},{"did":700471,"atlasIndex":13,"artist":"Chaka Khan","title":"I Feel For You","note":"A long pink glove rises in front of dark glasses and painted gold hair."},{"did":32545953,"atlasIndex":343,"artist":"Lynda Dawn","title":"11th Hour","note":"A gold face in left profile fills a black circle on burnt orange."},{"did":13965784,"atlasIndex":131,"artist":"Zero 7","title":"When It Falls","note":"Inside a left-facing gold head, coloured bands descend through the neck."},{"did":15564568,"atlasIndex":172,"artist":"Greg Foat","title":"Symphonie Pacifique","note":"A broad cream curve cuts through blue bands above a little fan of warm triangles."},{"did":23003426,"atlasIndex":247,"artist":"Azymuth","title":"Light As A Feather","note":"A triangular white plane meets blue and red faces above the desert floor."},{"did":14660713,"atlasIndex":150,"artist":"Rainer Trüby","title":"Soulgliding","note":"One pilot hangs below a gold wing, against a tilted band of blue."},{"did":16076927,"atlasIndex":184,"artist":"Family Of Swede","title":"Set You Free","note":"A white-hot sun and its reflection cut through bands of orange and brown."},{"did":5415885,"atlasIndex":39,"artist":"Stevie Wonder","title":"Songs In The Key Of Life","note":"A small pale centre sits inside ragged, concentric rings of red and ochre."}],"joins":[{"title":"Chrome into crystal","caption":"Follow the chrome around the grille. The same glint runs up the bowl of a glass.","type":"rim","from":{"x":0.125,"y":0.655,"size":0.4,"angle":-68,"line":[[0.066,0.782],[0.04,0.705],[0.051,0.626],[0.096,0.561],[0.158,0.52],[0.232,0.503],[0.3,0.509]]},"to":{"x":0.225,"y":0.342,"size":0.32,"angle":-73,"line":[[0.252,0.479],[0.216,0.446],[0.2,0.389],[0.201,0.328],[0.219,0.256],[0.248,0.196],[0.286,0.156]]},"focus":{"x":0.35,"y":0.53},"direction":[0.2,-1],"matchSize":0.76,"roll":-4,"seconds":5.4,"cue":0.55,"rhythm":{"push":[0.13,0.5],"cut":[0.34,0.74],"pull":[0.56,0.94],"travel":[-0.095,-0.035],"turn":1,"zoom":[4.8,4.8]}},{"title":"A show of hands","caption":"The pale hand under the glass turns into Chaka Khan’s long pink glove.","type":"hand","from":{"x":0.432,"y":0.666,"size":0.63,"angle":-24,"polygon":[[0.073,0.784],[0.132,0.739],[0.252,0.621],[0.356,0.558],[0.471,0.508],[0.5,0.513],[0.5,0.55],[0.428,0.59],[0.495,0.596],[0.568,0.583],[0.709,0.535],[0.726,0.552],[0.696,0.59],[0.576,0.648],[0.737,0.599],[0.758,0.627],[0.743,0.649],[0.59,0.71],[0.698,0.691],[0.708,0.712],[0.67,0.752],[0.566,0.791],[0.327,0.811],[0.239,0.853],[0.225,0.941],[0.115,0.895]]},"to":{"x":0.285,"y":0.482,"size":0.58,"angle":-81,"polygon":[[0,0.82],[0.076,0.72],[0.174,0.666],[0.191,0.614],[0.18,0.568],[0.218,0.446],[0.215,0.198],[0.234,0.181],[0.262,0.216],[0.286,0.4],[0.336,0.181],[0.363,0.156],[0.386,0.176],[0.333,0.407],[0.434,0.225],[0.467,0.218],[0.471,0.255],[0.378,0.444],[0.473,0.367],[0.506,0.359],[0.501,0.394],[0.397,0.511],[0.472,0.502],[0.5,0.521],[0.494,0.54],[0.373,0.57],[0.317,0.664],[0.238,0.715],[0.141,1],[0,1]]},"focus":{"x":0.38,"y":0.555},"direction":[0.36,-0.93],"matchSize":0.69,"seconds":4.3,"cue":0.47,"rhythm":{"push":[0.035,0.38],"cut":[0.24,0.69],"pull":[0.55,0.94],"travel":[0.155,-0.115],"turn":0.42,"zoom":[1.46,1.44]}},{"title":"Into the eye","caption":"Chaka Khan’s shadowed eye opens onto Lynda Dawn’s circular portrait.","type":"iris","from":{"x":0.539,"y":0.35,"size":0.218,"angle":-46},"to":{"x":0.505,"y":0.511,"size":0.505,"angle":0},"focus":{"x":0.5,"y":0.475},"direction":[0.5,0.5],"matchSize":0.64,"aspect":0.88,"seconds":5.8,"cue":0.56,"rhythm":{"push":[0.07,0.43],"cut":[0.4,0.72],"pull":[0.64,0.965],"travel":[0.045,-0.05],"turn":1,"zoom":[4.8,4.8]}},{"title":"In profile","caption":"Lynda’s forehead, nose and chin find the same outline in Zero 7’s painted head.","type":"silhouette","from":{"x":0.399,"y":0.522,"size":0.316,"angle":0,"polygon":[[0.335,0.696],[0.351,0.654],[0.407,0.635],[0.443,0.632],[0.428,0.602],[0.379,0.598],[0.353,0.586],[0.349,0.556],[0.342,0.546],[0.351,0.533],[0.338,0.526],[0.342,0.507],[0.327,0.499],[0.328,0.483],[0.345,0.464],[0.347,0.414],[0.356,0.386],[0.38,0.358],[0.425,0.326],[0.492,0.302],[0.552,0.315],[0.606,0.362],[0.655,0.425],[0.706,0.526],[0.731,0.599],[0.712,0.653],[0.663,0.721],[0.58,0.755],[0.496,0.757],[0.403,0.739]]},"to":{"x":0.441,"y":0.639,"size":0.51,"angle":0,"polygon":[[0.507,0.999],[0.535,0.922],[0.539,0.855],[0.515,0.838],[0.468,0.838],[0.426,0.858],[0.382,0.862],[0.364,0.844],[0.359,0.818],[0.365,0.799],[0.354,0.786],[0.36,0.765],[0.352,0.754],[0.357,0.731],[0.35,0.718],[0.356,0.695],[0.32,0.67],[0.323,0.653],[0.35,0.64],[0.377,0.566],[0.381,0.471],[0.405,0.384],[0.461,0.319],[0.536,0.27],[0.623,0.254],[0.746,0.254],[0.834,0.278],[0.893,0.322],[0.944,0.401],[0.956,0.495],[0.951,0.59],[0.92,0.668],[0.909,0.733],[0.94,0.825],[1,0.896],[1,1]]},"focus":{"x":0.332,"y":0.64},"direction":[-1,0.06],"matchSize":0.53,"seconds":2.9,"cue":0.465,"rhythm":{"push":[0.065,0.37],"cut":[0.37,0.56],"pull":[0.54,0.78],"travel":[-0.024,0],"turn":0,"zoom":[1.75,1.1]}},{"title":"Follow the blue","caption":"The coloured strands in Zero 7’s neck turn sideways and run through Greg Foat’s painting.","type":"ribbon","from":{"x":0.758,"y":0.846,"size":0.36,"angle":77,"line":[[0.71,0.681],[0.729,0.764],[0.747,0.857],[0.758,0.935],[0.756,1]]},"to":{"x":0.699,"y":0.39,"size":0.57,"angle":0,"line":[[0.416,0.409],[0.485,0.355],[0.565,0.322],[0.661,0.313],[0.821,0.313],[0.988,0.313]]},"focus":{"x":0.6,"y":0.54},"direction":[0.98,-0.12],"matchSize":0.74,"roll":-2,"seconds":4.7,"cue":0.47,"rhythm":{"push":[0,0.33],"cut":[0.27,0.7],"pull":[0.49,0.99],"travel":[-0.148,-0.024],"turn":1,"zoom":[4.5,3.0]}},{"title":"A folded corner","caption":"The warm triangles at the foot of Greg Foat’s painting become the faces of Azymuth’s sculpture.","type":"fold","from":{"x":0.662,"y":0.821,"size":0.43,"angle":37,"polygon":[[0.521,0.637],[0.995,0.997],[0.529,0.997]]},"to":{"x":0.326,"y":0.414,"size":0.381,"angle":35,"polygon":[[0.208,0.208],[0.512,0.406],[0.334,0.404],[0.168,0.585]]},"focus":{"x":0.47,"y":0.62},"direction":[-0.63,-0.78],"matchSize":0.49,"seconds":4.1,"cue":0.62,"rhythm":{"push":[0.055,0.45],"cut":[0.465,0.78],"pull":[0.71,0.945],"travel":[0.028,0.02],"turn":0.65,"zoom":[1.24,1.22]}},{"title":"Lift-off","caption":"Azymuth’s white wedge lifts out of the sand as the gold wing of a hang glider.","type":"wing","from":{"x":0.326,"y":0.36,"size":0.344,"angle":28,"polygon":[[0.202,0.214],[0.244,0.192],[0.326,0.205],[0.266,0.229],[0.512,0.403],[0.336,0.398]]},"to":{"x":0.516,"y":0.657,"size":0.79,"angle":-13,"polygon":[[0.108,0.832],[0.501,0.52],[0.892,0.623],[0.862,0.652],[0.528,0.637]]},"focus":{"x":0.5,"y":0.55},"direction":[0.86,-0.51],"matchSize":1.04,"seconds":5.0,"cue":0.46,"rhythm":{"push":[0.018,0.345],"cut":[0.27,0.64],"pull":[0.57,0.97],"travel":[0.19,-0.125],"turn":1,"zoom":[3.75,1.48]}},{"title":"Over the water","caption":"The tilted blue band behind the pilot levels out at the far edge of Family Of Swede’s water.","type":"line","from":{"x":0.505,"y":0.357,"size":0.86,"angle":-8,"line":[[0.05,0.43],[0.961,0.282]]},"to":{"x":0.5,"y":0.621,"size":0.88,"angle":0,"line":[[0.046,0.625],[0.958,0.622]]},"focus":{"x":0.49,"y":0.495},"direction":[0,1],"matchSize":1.13,"seconds":4.9,"cue":0.53,"rhythm":{"push":[0.055,0.275],"cut":[0.245,0.83],"pull":[0.76,0.97],"travel":[0.215,0],"turn":1,"zoom":[1.62,1.64]}},{"title":"The sun on paper","caption":"The sun on Set You Free lands on the little face at the centre of Stevie Wonder’s printed rings.","type":"sun","from":{"x":0.438,"y":0.352,"size":0.269,"angle":0},"to":{"x":0.51,"y":0.353,"size":0.268,"angle":0},"focus":{"x":0.5,"y":0.43},"direction":[0,-1],"matchSize":0.75,"aspect":1,"seconds":9.7,"cue":0.31,"rhythm":{"push":[0.06,0.267],"cut":[0.207,0.365],"pull":[0.525,0.765],"travel":[0,0],"turn":0,"zoom":[4.8,4.8]}}],"ending":{"title":"Songs In The Key Of Life","caption":"Hold on the whole sleeve. The little sun sits just above the middle.","note":"Ease all the way back from the pale central ring, then settle in a long, motionless full-cover hold. Make the hand-off to the wall available after the image has resolved."}};
  const designPlates = {"ids":["14130525","16941774","20316430","26441327","28647442","28940779","29810041","30095996","31488536"],"side":3,"url":"wall/take-designs.webp"};

  const longTakePlates = {"ids":["30095996","32419512","700471","32545953","13965784","15564568","23003426","14660713","16076927","5415885"],"columns":5,"rows":2,"url":"wall/take-plates.webp","hd":["700471", "32545953", "13965784", "15564568", "14660713", "16076927"],"hdUrl":"wall/take-hd/{id}.webp"};
  /* All geometry is normalised to the jacket. A frame can be painted in either direction. */
  function mountLongTakeCanvas(canvas, options) {
    const sequence = options.sequence;
    const shots = sequence.shots || sequence.records;
    const joins = sequence.joins;
    const context = canvas.getContext('2d', { alpha: false });
    const photos = [];
    const indexed = new Map(pressingAtlas.ids.map((id, i) => [String(id), i]));
    const sheetInfo = typeof longTakePlates === 'object' ? longTakePlates : null;
    let position = 0;
    let disposed = false;
    let atlas;
    let plates;
    let width = 1;
    let height = 1;
    const pi = Math.PI;
    
    const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
    const lerp = (a, b, t) => a + (b - a) * t;
    function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
    function phase(t, a, b) { return ease((t - a) / (b - a)); }
    function load(url) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Could not load the jacket photograph'));
        image.src = url;
      });
    }
    function surface(w, h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      return c;
    }
    function shotId(i) { return String(shots[i].did || shots[i].id || shots[i]); }
    function tile(image, index, columns, rows) {
      return { image:image, x:(index % columns) * image.width / columns,
        y:Math.floor(index / columns) * image.height / rows, w:image.width / columns, h:image.height / rows };
    }
    function plate(i) {
      if (plates && sheetInfo) {
        const k = sheetInfo.ids.indexOf(shotId(i));
        if (k >= 0) return tile(plates,k,sheetInfo.columns,sheetInfo.rows);
      }
      if (photos[i]) {
        const im = photos[i], edge = Math.min(im.width, im.height);
        return {image:im, x:(im.width-edge)/2, y:(im.height-edge)/2, w:edge, h:edge};
      }
      const k = indexed.get(shotId(i));
      return atlas && k != null ? tile(atlas,k,pressingAtlas.side,pressingAtlas.side) : null;
    }
    function print(ctx, i, x, y, w, h) {
      const b = plate(i);
      if (b) ctx.drawImage(b.image, b.x, b.y, b.w, b.h, x, y, w, h);
    }
    function anchor(o) {
      return { x:clamp(o.x,0,1), y:clamp(o.y,0,1), size:clamp(o.size || .3,.035,1.5), angle:o.angle || 0 };
    }
    function angleDifference(a,b) {
      return ((b-a+540)%360)-180;
    }
    /* Pose the two photographs so the same feature has the same centre, angle and apparent size. */
    function pose(point, eye, z, degrees) {
      const a=degrees*pi/180, c=Math.cos(a), s=Math.sin(a);
      z=Math.max(z,Math.abs(c)+Math.abs(s));
      const border=(Math.abs(c)+Math.abs(s))/(2*z);
      const ox=(eye.x-.5)/z, oy=(eye.y-.5)/z;
      const cx=clamp(point.x-c*ox-s*oy,border,1-border);
      const cy=clamp(point.y+s*ox-c*oy,border,1-border);
      return {z:z, c:c, s:s, cx:cx, cy:cy};
    }
    function project(cam,x,y) {
      return { x:.5+cam.z*(cam.c*(x-cam.cx)-cam.s*(y-cam.cy)), y:.5+cam.z*(cam.s*(x-cam.cx)+cam.c*(y-cam.cy)) };
    }
    const hd = [];
    function paint(ctx,i,cam) {
      ctx.save();
      ctx.translate(.5,.5);
      ctx.transform(cam.z*cam.c,cam.z*cam.s,-cam.z*cam.s,cam.z*cam.c,0,0);
      print(ctx,i,-cam.cx,-cam.cy,1,1);
      /* Pushing in, the aligned full-size art fades in over the jacket photograph. */
      const sharp = plates ? hd[i] : null, blend = sharp ? ease((cam.z - 1.25) / .9) : 0;
      if (blend > .01) {
        const op = ctx.globalCompositeOperation, alpha = ctx.globalAlpha;
        if (op === 'source-in') ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = alpha * blend;
        ctx.drawImage(sharp,0,0,sharp.width,sharp.height,-cam.cx,-cam.cy,1,1);
        ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha;
      }
      ctx.restore();
    }
    const still={z:1,c:1,s:0,cx:.5,cy:.5};
    function fitFocalPoint(point,eye,angle) {
      const r=angle*pi/180,c=Math.cos(r),s=Math.sin(r);
      let zoom=1;
      for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]) {
        const dx=c*(x-eye.x)+s*(y-eye.y), dy=-s*(x-eye.x)+c*(y-eye.y);
        zoom=Math.max(zoom,Math.abs(dx)/(dx<0?point.x:1-point.x),Math.abs(dy)/(dy<0?point.y:1-point.y));
      }
      return zoom;
    }
    function cameras(j,t) {
      const a=anchor(j.from), b=anchor(j.to);
      if(j.type==='silhouette') { a.x=.328;a.y=.49;b.x=.323;b.y=.658; }
      const rhythm=j.rhythm, cut=rhythm.cut;
      const travel=phase(t,rhythm.push[0],rhythm.pull[1])-.5;
      const shared={x:j.focus.x+rhythm.travel[0]*travel,y:j.focus.y+rhythm.travel[1]*travel};
      const da=angleDifference(a.angle,b.angle)*rhythm.turn,roll=j.roll || 0;
      const aa=da*.5+roll,ab=-da*.5+roll;
      const span=Math.max(j.matchSize,a.size*fitFocalPoint(a,j.focus,aa),b.size*fitFocalPoint(b,j.focus,ab));
      const za=clamp(span/a.size,1,rhythm.zoom[0]),zb=clamp(span/b.size,1,rhythm.zoom[1]);
      const enter=phase(t,rhythm.push[0],rhythm.push[1]),exit=1-phase(t,rhythm.pull[0],rhythm.pull[1]);
      const ca=pose(a,{x:lerp(a.x,shared.x,enter),y:lerp(a.y,shared.y,enter)}, Math.pow(za,enter),aa*enter);
      const cb=pose(b,{x:lerp(b.x,shared.x,exit),y:lerp(b.y,shared.y,exit)}, Math.pow(zb,exit),ab*exit);
      const pa=project(ca,a.x,a.y), pb=project(cb,b.x,b.y), cross=phase(t,cut[0],cut[1]);
      return {ca:ca,cb:cb,x:lerp(pa.x,pb.x,cross),y:lerp(pa.y,pb.y,cross),
        size:lerp(a.size*ca.z,b.size*cb.z,cross),angle:lerp(a.angle+aa*enter,b.angle+ab*exit,cross)*pi/180};
    }
    function strip(ctx,x,y,n,lo,hi) {
      const tx=-n.y, ty=n.x;
      ctx.beginPath();
      ctx.moveTo(x+n.x*lo-tx*3,y+n.y*lo-ty*3);
      ctx.lineTo(x+n.x*hi-tx*3,y+n.y*hi-ty*3);
      ctx.lineTo(x+n.x*hi+tx*3,y+n.y*hi+ty*3);
      ctx.lineTo(x+n.x*lo+tx*3,y+n.y*lo+ty*3);
      ctx.closePath();
    }
    function cut(ctx,i,cam,makeClip) {
      ctx.save(); makeClip();ctx.clip();paint(ctx,i,cam);ctx.restore();
    }
    function aperture(ctx, j, f, q) {
      const radius=Math.max(.025, f.size*.5);
      const reach=Math.max(Math.hypot(f.x,f.y),Math.hypot(1-f.x,1-f.y),Math.hypot(f.x,1-f.y),Math.hypot(1-f.x,f.y))*1.05/Math.min(1,j.aspect||1);
      const r=q<.43 ? radius*ease(q/.43) : lerp(radius,reach,ease((q-.43)/.57));
      ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*(j.aspect || 1),f.angle,0,pi*2);
    }
    function projected(cam, shape) {
      return shape.map(p => project(cam, p[0], p[1]));
    }
    function path(points) {
      const line = new Path2D();
      line.moveTo(points[0].x,points[0].y);
      for (let i=1;i<points.length;i++) line.lineTo(points[i].x,points[i].y);
      return line;
    }
    function clipShape(ctx, shape, cam) {
      const outline=path(projected(cam,shape));
      outline.closePath();ctx.clip(outline);
    }
    function polygon(ctx, i, cam, shape) {
      ctx.save();clipShape(ctx,shape,cam);paint(ctx,i,cam);ctx.restore();
    }
    function clipBand(ctx, i, cam, origin, normal, lower, upper) {
      cut(ctx,i,cam,()=>strip(ctx,origin.x,origin.y,normal,lower,upper));
    }
    function between(points,t) {
      const p=clamp(t,0,1)*(points.length-1), k=Math.min(points.length-2,Math.floor(p));
      return {x:lerp(points[k].x,points[k+1].x,p-k),y:lerp(points[k].y,points[k+1].y,p-k)};
    }
    function transitionLine(j,f,q) {
      const a=projected(f.ca,j.from.line),b=projected(f.cb,j.to.line);
      /* A smooth curve through the traced points, so a wide stroke has no facets. */
      const smoothAt=(points,t)=>{
        const m=points.length-1, p=clamp(t,0,1)*m, k=Math.min(m-1,Math.floor(p)), u=p-k;
        const P0=points[Math.max(0,k-1)],P1=points[k],P2=points[k+1],P3=points[Math.min(m,k+2)];
        const cr=(w,x,y,z)=>.5*(2*x+(-w+y)*u+(2*w-5*x+4*y-z)*u*u+(-w+3*x-3*y+z)*u*u*u);
        return {x:cr(P0.x,P1.x,P2.x,P3.x),y:cr(P0.y,P1.y,P2.y,P3.y)};
      };
      return Array.from({length:65},(_,n)=>{
        const p=smoothAt(a,n/64),r=smoothAt(b,n/64);
        return {x:lerp(p.x,r.x,q),y:lerp(p.y,r.y,q)};
      });
    }
    // The transparent print layer takes its shape from an actual line or edge in the artwork.
    const layer=surface(1,1), layerContext=layer.getContext('2d');
    function inkLayer(ctx,i,cam,matte) {
      const side=Math.min(1100,Math.max(width,height));
      if (layer.width!==side) layer.width=layer.height=side;
      const g=layerContext;g.setTransform(side,0,0,side,0,0);g.clearRect(0,0,1,1);
      g.globalCompositeOperation='source-over';g.strokeStyle=g.fillStyle='#fff';
      matte(g);
      g.globalCompositeOperation='source-in';paint(g,i,cam);g.globalCompositeOperation='source-over';
      ctx.drawImage(layer,0,0,1,1);
    }
    function strokeLine(g,points,reach,width,offset) {
      if(reach<=0 || width<=0)return;
      const end=clamp(reach,0,1)*(points.length-1), line=new Path2D();
      for(let n=0;n<=Math.ceil(end);n++) {
        const a=points[Math.max(0,n-1)],b=points[Math.min(points.length-1,n+1)];
        const len=Math.hypot(b.x-a.x,b.y-a.y)||1;
        const p=n>end?between(points,end/(points.length-1)):points[n];
        const x=p.x-(b.y-a.y)*offset/len, y=p.y+(b.x-a.x)*offset/len;
        if(n===0)line.moveTo(x,y);else line.lineTo(x,y);
      }
      g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke(line);
    }
    function tracing(ctx,i,j,f,q) {
      const points=transitionLine(j,f,ease(q));
      inkLayer(ctx,i+1,f.cb,g=>{
        const width=.003+.043*phase(q,.13,.49)+2.55*phase(q,.43,1);
        strokeLine(g,points,phase(q,0,.43),width,0);
      });
    }
    function hands(ctx,i,j,f,q) {
      const coming=j.to.polygon, going=j.from.polygon, up={x:-.25,y:-.968};
      const boundary=lerp(-1.12,1.12,phase(q,.12,.88));
      clipBand(ctx,i+1,f.cb,f,up,-3,boundary);
      // Keep the hand holding the glass in front while the sitter and room change behind it.
      ctx.save();clipShape(ctx,going,f.ca);
      clipBand(ctx,i,f.ca,f,up,lerp(-1.16,1.16,phase(q,.36,.87)),3);ctx.restore();
      // The pink glove enters at the cuff. Each photographed finger has its own edge.
      ctx.save();clipShape(ctx,coming,f.cb);
      clipBand(ctx,i+1,f.cb,f,up,-3,lerp(-1.15,1.15,phase(q,0,.68)));ctx.restore();
    }
    function profiles(ctx,i,j,f,q) {
      const left={x:-1,y:0};
      // Reveal the second print within the head before turning over the ground around its contour.
      const background=lerp(-1.1,1.1,phase(q,.31,.97));
      const face=lerp(-1.1,1.1,phase(q,.02,.70));
      clipBand(ctx,i+1,f.cb,f,left,-3,background);
      ctx.save();clipShape(ctx,j.to.polygon,f.cb);
      clipBand(ctx,i+1,f.cb,f,left,-3,face);ctx.restore();
    }
    function folding(ctx,i,j,f,q) {
      const n={x:-Math.sin(f.angle),y:Math.cos(f.angle)};
      const corners=[0,n.x,n.y,n.x+n.y], high=Math.max(...corners)+.005,low=Math.min(...corners)-.005;
      const hinge=lerp(high,low,ease(q));
      paint(ctx,i+1,f.cb);
      clipBand(ctx,i,f.ca,{x:0,y:0},n,-3,hinge);
      // Rotate the printed corner around its own diagonal. The reverse side occupies only the turned paper.
      ctx.save();strip(ctx,0,0,n,-3,hinge);ctx.clip();
      ctx.transform(1-2*n.x*n.x,-2*n.x*n.y,-2*n.x*n.y,1-2*n.y*n.y,2*hinge*n.x,2*hinge*n.y);
      strip(ctx,0,0,n,hinge,3);ctx.clip();clipShape(ctx,j.from.polygon,f.ca);paint(ctx,i,f.ca);
      ctx.fillStyle='rgba(25,25,25,.19)';ctx.fillRect(-1,-1,3,3);ctx.restore();
    }
    function wing(ctx,i,j,f,q) {
      const a=projected(f.ca,j.from.polygon),b=projected(f.cb,j.to.polygon);
      // The sweep follows the leading edge of the sail, with air opening behind the tip.
      const apexA=a[1],apexB=b[1],apex={x:lerp(apexA.x,apexB.x,q),y:lerp(apexA.y,apexB.y,q)};
      const front=lerp(-1.55,1.65,phase(q,.14,.94));
      cut(ctx,i+1,f.cb,()=>{
        ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(3,-3);
        ctx.lineTo(3,apex.y+front+.15*(3-apex.x));ctx.lineTo(apex.x,apex.y+front);
        ctx.lineTo(-2,apex.y+front+.65*(apex.x+2));ctx.closePath();
      });
      ctx.save();clipShape(ctx,j.from.polygon,f.ca);
      clipBand(ctx,i,f.ca,f,{x:.84,y:-.54},lerp(-1.3,1.3,phase(q,.27,.74)),3);ctx.restore();
      // The two printed planes meet point to point before the gold wing catches its full span.
      ctx.save();ctx.translate(apex.x,apex.y);
      const lift=phase(q,0,.72);
      ctx.transform(lerp(.35,1,lift),-.065*(1-lift),0,lerp(.015,1,lift),0,0);
      ctx.translate(-apexB.x,-apexB.y);
      polygon(ctx,i+1,f.cb,j.to.polygon);ctx.restore();
    }
    function horizon(ctx,i,j,f,q) {
      const line=j.to.line, start=line[0],end=line[line.length-1];
      // Build the change from the actual sunset exposure. Highlights in the clouds and the narrow
      // reflection appear before the darker water. Both photographed horizons stay registered.
      const field=fieldForPlate('horizon',i+1,(x,y,pixel,n)=>{
        const centreY=start[1]+(x-start[0])*(end[1]-start[1])/(end[0]-start[0]);
        const dy=y-centreY;
        const light=(.30*pixel[n]+.55*pixel[n+1]+.15*pixel[n+2])/255;
        const distanceToLight=Math.min(1,Math.abs(x-.438)*1.9);
        const water=phase(dy,-.018,.10);
        const spread=.24*Math.sqrt(Math.abs(dy))+.17*distanceToLight;
        return .12+spread+.32*(1-light)+water*(.12+.10*distanceToLight);
      });
      if(!field){cut(ctx,i+1,f.cb,()=>aperture(ctx,j,f,q));return;}
      const edge=transitionLine(j,f,q);
      if(q<.57)inkLayer(ctx,i+1,f.cb,g=>strokeLine(g,edge,phase(q,0,.27),.0028,0));
      const skyLight=project(f.cb,.438,.352);
      ctx.save();ctx.globalCompositeOperation='soft-light';
      const light=ctx.createRadialGradient(skyLight.x,skyLight.y,0,skyLight.x,skyLight.y,1.3);
      const glow=.33*Math.sin(pi*q);
      light.addColorStop(0,'rgba(255,176,67,'+glow+')');
      light.addColorStop(1,'rgba(148,148,148,0)');ctx.fillStyle=light;ctx.fillRect(0,0,1,1);ctx.restore();
      revealPrint(ctx,i+1,f.cb,field,lerp(-.08,1.22,q),.205);
      const sail=joins[i-1].to.polygon;
      if(sail && q<.84) {
        ctx.save();ctx.globalAlpha=1-phase(q,.54,.84);polygon(ctx,i,f.ca,sail);ctx.restore();
      }
    }
    const castMasks=new Map(), maskSide=360;
    const mask=surface(maskSide,maskSide), maskCtx=mask.getContext('2d');
    const maskPixels=maskCtx.createImageData(maskSide,maskSide);
    for(let n=0;n<maskPixels.data.length;n+=4) maskPixels.data[n]=maskPixels.data[n+1]=maskPixels.data[n+2]=255;
    function fieldForPlate(key,i,measure) {
      if(castMasks.has(key))return castMasks.get(key);
      const g=surface(maskSide,maskSide).getContext('2d',{willReadFrequently:true});
      print(g,i,0,0,maskSide,maskSide);
      let source;
      try {source=g.getImageData(0,0,maskSide,maskSide).data;} catch(e){return null;}
      const map=new Float32Array(maskSide*maskSide);
      for(let n=0;n<map.length;n++) {
        map[n]=measure((n%maskSide+.5)/maskSide,(Math.floor(n/maskSide)+.5)/maskSide,source,n*4);
      }
      castMasks.set(key,map);return map;
    }
    function revealPrint(ctx,i,cam,field,edge,feather) {
      for(let n=0;n<field.length;n++)maskPixels.data[4*n+3]=255*clamp((edge-field[n])/feather,0,1);
      maskCtx.putImageData(maskPixels,0,0);
      inkLayer(ctx,i,cam,g=>{
        g.save();g.translate(.5,.5);g.transform(cam.z*cam.c,cam.z*cam.s,-cam.z*cam.s,cam.z*cam.c,0,0);
        g.drawImage(mask,-cam.cx,-cam.cy,1,1);g.restore();
      });
    }
    function printRadius(cam,centre) {
      const p=project(cam,centre.x,centre.y);
      return Math.max(Math.hypot(p.x,p.y),Math.hypot(1-p.x,p.y),Math.hypot(p.x,1-p.y),Math.hypot(1-p.x,1-p.y))/cam.z;
    }
    function solarPrint(ctx,i,j,f,q) {
      const centre=j.to;
      const field=fieldForPlate('sun',i+1,(x,y,p,n)=>{
        const paper=(.25*p[n]+.6*p[n+1]+.15*p[n+2])/255;
        return Math.hypot(x-centre.x,y-centre.y)+.072*(1-paper);
      });
      if(!field){cut(ctx,i+1,f.cb,()=>aperture(ctx,j,f,q));return;}
      const radius=lerp(-.015,printRadius(f.cb,centre)+.093,ease(q));
      revealPrint(ctx,i+1,f.cb,field,radius,.014);
    }
    function blueBands(ctx,i,j,f,q) {
      const line=j.to.line;
      const field=fieldForPlate('blue',i+1,(x,y,p,n)=>{
        let k=0;
        while(k+2<line.length && line[k+1][0]<x)k++;
        const a=line[k],b=line[k+1],height=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
        const blue=clamp((p[n+2]-.9*p[n])/72,0,1)*clamp((p[n+1]-.8*p[n])/58,0,1);
        const shade=(p[n+1]+p[n+2])/510;
        return Math.abs(y-height)+(1-blue)*.143+shade*.021;
      });
      if(!field){tracing(ctx,i,j,f,q);return;}
      const reach=printRadius(f.cb,j.to)+.40;
      const width=.016+.19*phase(q,.02,.53)+reach*phase(q,.48,1);
      revealPrint(ctx,i+1,f.cb,field,width,.009);
    }
    function frame(i,j,t) {
      const ctx=context, f=cameras(j,t), q=phase(t,j.rhythm.cut[0],j.rhythm.cut[1]);
      if(q<=0){paint(ctx,i,f.ca);return;}
      if(q>=1){paint(ctx,i+1,f.cb);return;}
      paint(ctx,i,f.ca);
      switch(j.type) {
        case 'rim':tracing(ctx,i,j,f,q);break;
        case 'hand':hands(ctx,i,j,f,q);break;
        case 'iris':cut(ctx,i+1,f.cb,()=>aperture(ctx,j,f,q));break;
        case 'silhouette':profiles(ctx,i,j,f,q);break;
        case 'ribbon':blueBands(ctx,i,j,f,q);break;
        case 'fold':folding(ctx,i,j,f,q);break;
        case 'wing':wing(ctx,i,j,f,q);break;
        case 'line':horizon(ctx,i,j,f,q);break;
        case 'sun':solarPrint(ctx,i,j,f,q);break;
      }
    }
    function draw() {
      if (disposed || (!atlas && !plates)) return;
      context.setTransform(width,0,0,height,0,0);
      context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
      const i=Math.min(shots.length-2,Math.floor(position));
      const local=position-i;
      if(local<=joins[i].rhythm.push[0]) paint(context,i,still);
      else if(local>=joins[i].rhythm.pull[1]) paint(context,i+1,still);
      else frame(i,joins[i],local);
      if (options.onFrame) options.onFrame(position);
    }
    function resize() {
      if (disposed) return;
      const r=canvas.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio || 1);
      width=Math.max(1,Math.min(2200,Math.round(r.width*dpr)));
      height=Math.max(1,Math.min(2200,Math.round(r.height*dpr)));
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      draw();
    }
    function setProgress(p) {
      if(!Number.isFinite(Number(p)) || disposed)return;
      position=clamp(Number(p),0,shots.length-1); draw();
    }
    function drawMotif(target,joinIndex,which) {
      if(!target || disposed || (!atlas && !plates))return;
      const i=clamp(Math.floor(joinIndex),0,joins.length-1);
      const dest=which==='to', point=anchor(joins[i][dest?'to':'from']), source=plate(i+(dest?1:0));
      if(!source)return;
      const r=target.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round((r.width||60)*dpr)), h=Math.max(1,Math.round((r.height||60)*dpr));
      if(target.width!==w)target.width=w;if(target.height!==h)target.height=h;
      const g=target.getContext('2d'), span=clamp(point.size*1.25,.10,1);
      const sx=clamp(point.x-span/2,0,1-span), sy=clamp(point.y-span/2,0,1-span);
      g.drawImage(source.image,source.x+sx*source.w,source.y+sy*source.h,span*source.w,span*source.h,0,0,w,h);
    }
    const observer=typeof ResizeObserver!=='undefined' ? new ResizeObserver(resize) : null;
    if(observer)observer.observe(canvas);else window.addEventListener('resize',resize);
    resize();
    const records=options.records instanceof Map ? options.records : new Map((options.records || []).map(r=>[String(r.did),r]));
    const ready=Promise.all([load(pressingAtlas.url).then(im=>{atlas=im;draw();}),
      sheetInfo ? load(sheetInfo.url).then(im=>{plates=im;castMasks.clear();draw();}).catch(()=>{}) : Promise.resolve()
    ]).then(()=>{
      if(disposed)return;
      if(plates && sheetInfo.hd) shots.forEach((shot,i)=>{
        const id=shotId(i);
        if(sheetInfo.hd.indexOf(id)>=0) load(sheetInfo.hdUrl.replace('{id}',id)).then(im=>{if(!disposed){hd[i]=im;draw();}},()=>{});
      });
      if(!plates) shots.forEach((shot,i)=>{
        const r=records.get(shotId(i));
        if(r && r.art)load(r.art).then(im=>{if(!disposed){photos[i]=im;castMasks.delete(i);draw();}},()=>{});
      });
      if(options.onReady)options.onReady();
    });
    return {setProgress:setProgress,drawMotif:drawMotif,ready:ready,destroy:function(){
      disposed=true;if(observer)observer.disconnect();else window.removeEventListener('resize',resize);
      castMasks.clear();photos.length=0;
    }};
  }

  var longTakeView;
  function renderLongTake(dest) {
    closeSleeve(true);
    if (typeof digDeckOpen === 'function' && digDeckOpen()) closeDigDeck(false);
    return Promise.all([loadNotes(),loadBought(),loadShelfCredits(),wallAtlasLoad()]).then(function () {
      if (current !== dest) return;
      if (!longTakeView) longTakeView = createLongTake();
      var view = longTakeView;
      if (!view.shell.isConnected) roomBody.replaceChildren(view.shell);
      displayedFloor = null;
      roomBody.scrollTop = 0;
      paintCrumbs(); paintTint(dest);
      document.title = 'The long take · DJ Archive';
      view.enter(dest);
    });
  }
  function createLongTake() {
    var seq = longTakeSequence, all = shelfRecs(), byId = new Map(all.map(r => [String(r.did),r]));
    var records = seq.shots.map(s => byId.get(String(s.did)) || { did:String(s.did), a:s.artist, al:s.title, n:{}, gone:true });
    var last = records.length - 1, beats = seq.joins.map(j => j.seconds || 5.2);
    var times = beats.reduce((t,d) => t.concat(t[t.length - 1] + d),[0]);
    var dur = times[last], shell = doc.createElement('section');
    shell.className = 'rf-take';
    shell.style.setProperty('--wall-atlas','url("' + pressingAtlas.url + '")');
    shell.innerHTML = '<header class="rf-tk-head"><h1>The long take</h1><p>A 47-second film through ten sleeves, each cut to the next on a shape they share.</p><nav class="rf-tk-doors" aria-label="Explore the collection"><button type="button" data-tk-credits>Follow the credits</button><button type="button" data-tk-wall>The sleeve wall →</button></nav></header>' +
      '<div class="rf-tk-body"><div class="rf-tk-stage"><button type="button" class="rf-tk-bigplay" data-tk-bigplay aria-label="Play the film"><span aria-hidden="true"></span>Play the film</button><canvas class="rf-tk-art" tabindex="0" aria-label="The long take. Drag sideways to wind the film, or use the time slider below."></canvas></div>' +
      '<div class="rf-tk-score"><div class="rf-tk-label"><span class="rf-tk-chapter"></span><p class="rf-tk-artist"></p><h2></h2><p class="rf-tk-imprint"></p><button type="button" class="rf-tk-open" data-tk-pressing>Explore this sleeve →</button></div>' +
      '<div class="rf-tk-match"><div class="rf-tk-match-head"><span>At the join</span><span class="rf-tk-join-count"></span></div><button type="button" class="rf-tk-motifs" data-tk-trace aria-label="Trace this match on both original sleeves"><canvas width="200" height="200" aria-hidden="true"></canvas><span aria-hidden="true">→</span><canvas width="200" height="200" aria-hidden="true"></canvas><small>Trace match</small></button><h3></h3><p class="rf-tk-caption"></p><button type="button" data-tk-loop>Watch this join ↻</button></div></div>' +
      '<div class="rf-tk-edit"><div class="rf-tk-transport"><button type="button" data-tk-play>Play film</button><button type="button" data-tk-reverse aria-label="Play backwards" title="Play backwards">◀◀</button><time></time><input type="range" min="0" max="'+last+'" value="0" step="0.001" aria-label="Wind the film"><span class="rf-tk-total"></span></div>' +
      '<nav class="rf-tk-strip" aria-label="Jump to a sleeve"></nav><p class="rf-tk-hint">Drag the picture to wind the film.</p></div></div>';
    var $one = s => shell.querySelector(s), art = $one('.rf-tk-art'), slider = $one('input'), strip = $one('.rf-tk-strip');
    var motifs = shell.querySelectorAll('.rf-tk-motifs canvas'), media = matchMedia('(prefers-reduced-motion: reduce)');
    var p = 0, direction = 0, dest, ready = false, raf = 0, prev = 0, limit = null, active = -1, join = -1, pointer;
    var timeString = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
    var seconds = v => { var i = Math.min(last-1, Math.floor(v)); return times[i] + (v-i)*beats[i]; };
    var position = t => { var i = beats.findIndex((_,n) => t < times[n+1]); return i < 0 ? last : i + (t-times[i])/beats[i]; };
    $one('.rf-tk-total').textContent = timeString(dur);
    records.forEach(function(r,i) {
      var b = doc.createElement('button'); b.type = 'button'; b.dataset.tkStep = i;
      b.title = r.a + ' · ' + r.al; b.setAttribute('aria-label',b.title);
      makeWallThumb(b,r); strip.append(b);
    });
    // Project the registration pencil marks on the original print at any viewport size.
    var trace = doc.createElement('dialog'), traceSource = new Image(), traceAt=0, ink=true, traceFocus, traceFallback=false;
    trace.className='rf-tk-trace';
    trace.setAttribute('aria-labelledby','rf-tk-trace-title');
    trace.innerHTML='<div class="rf-tk-trace-head"><span>At the join</span><button type="button" data-tr-close aria-label="Close match study">Close ×</button></div><h2 id="rf-tk-trace-title"></h2><div class="rf-tk-print-pair"><figure><canvas width="640" height="640"></canvas><figcaption></figcaption></figure><figure><canvas width="640" height="640"></canvas><figcaption></figcaption></figure></div><p></p><div class="rf-tk-trace-actions"><button type="button" data-tr-ink aria-pressed="true">Hide pencil lines</button><button type="button" data-tr-play>Watch this join ↻</button></div>';
    shell.append(trace);
    function drawMarks() {
      if(!trace.open || !traceSource.naturalWidth) return;
      trace.querySelectorAll('figure').forEach(function(fig,k) {
        var r=records[traceAt+k], atlas=traceFallback?pressingAtlas:longTakePlates;
        var n=atlas.ids.map(String).indexOf(String(r.did)), cols=atlas.columns||atlas.side, rows=atlas.rows||atlas.side;
        var a=fig.querySelector('canvas'), g=a.getContext('2d'), width=a.width, size=traceSource.width/cols, high=traceSource.height/rows;
        if(n<0) return;
        g.drawImage(traceSource,n%cols*size,Math.floor(n/cols)*high,size,high,0,0,width,width);
        if (!ink) return;
        var detail=seq.joins[traceAt][k?'to':'from'], points=detail.line || detail.polygon;
        g.save();g.scale(width,width);g.beginPath();
        if (points && points.length) {
          var closed=!!detail.polygon, m=points.length;
          if (m < 3) points.forEach(function(q,i){if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1]);});
          else {
            var mid=function(a,b){return [(a[0]+b[0])/2,(a[1]+b[1])/2];}, s0=closed?mid(points[m-1],points[0]):points[0];
            g.moveTo(s0[0],s0[1]);
            for (var pi=closed?0:1; pi<(closed?m:m-1); pi++) { var q=points[pi], nx=points[(pi+1)%m], e=mid(q,nx); g.quadraticCurveTo(q[0],q[1],e[0],e[1]); }
            if (closed) g.closePath(); else g.lineTo(points[m-1][0],points[m-1][1]);
          }
        } else g.arc(detail.x,detail.y,detail.size*.48,0,2*Math.PI);
        g.lineJoin='round';g.lineCap='round';
        g.lineWidth=.0052;g.strokeStyle='rgba(19,19,19,.55)';g.stroke();
        g.lineWidth=.0022;g.strokeStyle='#f2f2f2';g.stroke();
        g.restore();
      });
    }
    function openTrace(trigger) {
      stop(); traceAt=Math.max(0,join); ink=true; traceFocus=trigger;
      var cut=seq.joins[traceAt];
      trace.querySelector('h2').textContent=cut.title;
      trace.querySelector('p').textContent=cut.caption;
      trace.querySelectorAll('figcaption').forEach(function(f,k){var r=records[traceAt+k];f.textContent=r.a+' · '+r.al;});
      var toggle=trace.querySelector('[data-tr-ink]');toggle.textContent='Hide pencil lines';toggle.setAttribute('aria-pressed','true');
      if(!trace.open){trace.showModal();takeModalPush();}
      if(!traceSource.src){
        traceSource.onload=drawMarks;
        traceSource.onerror=function(){if(!traceFallback){traceFallback=true;traceSource.src=pressingAtlas.url;}};
        traceSource.src=longTakePlates.url;
      }else drawMarks();
    }
    trace.addEventListener('click',function(e){
      var b=e.target.closest('button');
      if(!b){if(e.target===trace){var box=trace.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)trace.close();}return;}
      if('trClose' in b.dataset) trace.close();
      if('trInk' in b.dataset){ink=!ink;b.textContent=ink?'Hide pencil lines':'Show pencil lines';b.setAttribute('aria-pressed',String(ink));drawMarks();}
      if('trPlay' in b.dataset){trace.close();seek(traceAt);play(1,traceAt+1);}
    });
    function takeModalPush(){ if (history.state && history.state.tkModal) return; try { history.pushState(Object.assign({}, history.state || {}, { tkModal: 1 }), ''); } catch (err) {} }
    var takeModalLeaving = false;
    function takeModalPop(){ if (history.state && history.state.tkModal) { takeModalSkip = true; history.back(); } }
    var takeModalSkip = false;
    window.addEventListener('popstate', function () { if (takeModalSkip) { takeModalSkip = false; return; } if (history.state && history.state.tkModal) return; if (trace.open) trace.close(); if (credits.open) credits.close(); }, true);
    trace.addEventListener('close',function(){ takeModalPop(); if(traceFocus && traceFocus.isConnected) traceFocus.focus({preventScroll:true}); });

    var credits = doc.createElement('dialog');
    credits.className='rf-tk-trace rf-tk-credits';
    credits.setAttribute('aria-labelledby','rf-tk-credits-title');
    credits.innerHTML='<div class="rf-tk-trace-head"><span>Sleeve credits</span><button type="button" data-cr-close aria-label="Close sleeve credits">Close ×</button></div><h2 id="rf-tk-credits-title">Follow the credits</h2><p class="rf-cr-threads"></p><div class="rf-cr-tabs" role="group" aria-label="Browse credits"><button type="button" data-cr-tab="design">Reid Miles · design</button><button type="button" data-cr-tab="music">Herbie Hancock · keys</button></div><div class="rf-cr-content"></div>';
    shell.append(credits);
    var creditMode='design', designRecords=all.filter(r=>pressingAtlas.ids.indexOf(String(r.did))>=0 && (r.n.cr||[]).some(c=>['Design','Cover'].includes(c[0]) && c[1].includes('Reid Miles'))).sort((a,b)=>Number(a.n.o?.y||a.n.y)-Number(b.n.o?.y||b.n.y)||a.al.localeCompare(b.al));
    var creditIndex, creditTrigger;
    function artwork(el,r){
      var sheet=typeof designPlates!=='undefined'?designPlates:null, i=sheet?sheet.ids.indexOf(String(r.did)):-1;
      if(i<0){makeWallThumb(el,r);return;}
      el.style.backgroundImage='var(--tk-design-art)';
      el.style.backgroundSize=sheet.side*100+'% '+sheet.side*100+'%';
      el.style.backgroundPosition=(i%sheet.side)*100/(sheet.side-1)+'% '+Math.floor(i/sheet.side)*100/(sheet.side-1)+'%';
    }
    function showCreditMode(mode) {
      creditMode=mode;
      credits.querySelectorAll('[data-cr-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.crTab===mode)));
      var panel=credits.querySelector('.rf-cr-content');
      panel.replaceChildren();
      var intro=doc.createElement('p'), list=doc.createElement('div');
      panel.append(intro,list);
      if(mode==='design'){
        intro.textContent='The car on Donald Byrd’s sleeve is one of '+designRecords.length+' designs credited to Reid Miles on this shelf.';
        list.className='rf-cr-grid';
        designRecords.forEach(function(r) {
          var b=doc.createElement('button');b.type='button';b.dataset.crDesign=r.did;
          b.innerHTML='<span aria-hidden="true"></span><small>'+E(r.a)+'</small><strong>'+E(r.al)+'</strong>';b.title=r.a+' · '+r.al+' — open on the sleeve wall';
          artwork(b.firstElementChild,r);list.append(b);
        });
      }else{
        if(!creditIndex)creditIndex=wallCreditIndex(all);
        var home=records[0], end=records[last];
        var edge=(creditIndex.get(String(home.did))||[]).find(e=>e.by==='Herbie Hancock' && String(e.r.did)===String(end.did));
        var back=(creditIndex.get(String(end.did))||[]).find(e=>e.by==='Herbie Hancock' && String(e.r.did)===String(home.did));
        if(!edge || !back){intro.textContent='The two physical pressing credits could not be loaded.';return;}
        intro.textContent='The opening and closing jackets share a musician. Herbie Hancock plays piano on A New Perspective and keyboards on “As”, side D of Songs In The Key Of Life.';
        list.className='rf-cr-pair';
        [back,edge].forEach(function(e,k) {
          var b=doc.createElement('button');b.type='button';b.dataset.crMusic=k;
          var cue=e.cue|| (k?'D3':''), role=e.role||(k?'Keyboards':'Piano');
          var rw=roleWord(role)||String(role).toLowerCase();b.innerHTML='<span aria-hidden="true"></span><small>'+E(e.r.a)+'</small><strong>'+E(e.r.al)+'</strong><i>'+E(cue?cue+' · As · '+rw:rw+' · album credit')+' →</i>';
          b.creditEdge={r:e.r,by:e.by,cue:cue,role:role};
          var plateIndex=longTakePlates.ids.indexOf(String(e.r.did)), cover=b.firstElementChild;
          if(plateIndex>=0){
            cover.style.backgroundImage='var(--tk-film-art)';
            cover.style.backgroundSize=(longTakePlates.columns*100)+'% '+(longTakePlates.rows*100)+'%';
            cover.style.backgroundPosition=(plateIndex%longTakePlates.columns)*100/(longTakePlates.columns-1)+'% '+Math.floor(plateIndex/longTakePlates.columns)*100/(longTakePlates.rows-1)+'%';
          }else makeWallThumb(cover,e.r);
          list.append(b);
        });
        var jump=doc.createElement('button');jump.type='button';jump.className='rf-cr-jump';jump.dataset.crJump=active===last?'0':String(last);
        jump.textContent=active===last?'Return to Donald Byrd’s opening shot ↺':'Jump to Stevie’s closing shot →';
        panel.append(jump);
      }
      credits.scrollTop=0;
    }
    function openCredits(trigger,mode){
      stop();creditTrigger=trigger;
      if(typeof designPlates!=='undefined')credits.style.setProperty('--tk-design-art','url("'+designPlates.url+'")');
      credits.style.setProperty('--tk-film-art','url("'+longTakePlates.url+'")');
      var onDesign=designRecords.some(function(r){return String(r.did)===String((records[active]||{}).did);});
      showCreditMode(mode||(active===last || (!onDesign && active>0)?'music':'design'));
      var inFilm=records.filter(function(r){return designRecords.some(function(d){return String(d.did)===String(r.did);});}).length;
      credits.querySelector('.rf-cr-threads').textContent='Two threads run through the film. Reid Miles: '+designRecords.length+' sleeves on the shelf, '+(inFilm===1?'one':inFilm)+' of them in the film. Herbie Hancock: on the first sleeve and the last.';
      if(!credits.open){credits.showModal();takeModalPush();}
    }
    credits.addEventListener('click',function(e){
      var b=e.target.closest('button');
      if(!b){if(e.target===credits){var r=credits.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)credits.close();}return;}
      if('crClose' in b.dataset)credits.close();
      if('crTab' in b.dataset)showCreditMode(b.dataset.crTab);
      if('crJump' in b.dataset){credits.close();var next=+b.dataset.crJump;seek(next===last?last-1:0);play(1,next===last?last:1);}
      if('crDesign' in b.dataset || 'crMusic' in b.dataset){
        var edge=b.creditEdge, id=edge?edge.r.did:b.dataset.crDesign;
        dest.takeFocus='credits';dest.takeCredits=creditMode;
        takeModalLeaving=true;credits.close();
        go('wall',String(id),{fromTake:true,via:edge?edge.by:'Reid Miles',arrivalRole:edge?edge.role:'Design',arrivalCue:edge?edge.cue:''});
      }
    });
    credits.addEventListener('close',function(){if(takeModalLeaving){takeModalLeaving=false;}else takeModalPop();if(creditTrigger && creditTrigger.isConnected) creditTrigger.focus({preventScroll:true});});

    function setProgress(v) {
      p = Math.max(0,Math.min(last,v));
      if (dest) dest.takeProgress = p;
      var transition = Math.min(last-1,Math.floor(p)), index = transition + Number(p-transition >= (seq.joins[transition].cue ?? .5));
      if (engine && ready) engine.setProgress(media.matches && direction ? index : p);
      slider.value = String(p);
      slider.style.setProperty('--tick',(p/last*100)+'%');
      slider.setAttribute('aria-valuetext',timeString(seconds(p))+' · '+records[index].a+' · '+records[index].al);
      $one('time').textContent = timeString(seconds(p));
      if (index !== active) {
        active = index; var r = records[index];
        $one('.rf-tk-chapter').textContent = 'Sleeve ' + String(index+1).padStart(2,'0') + ' / ' + String(last+1);
        $one('.rf-tk-artist').textContent = (r.a.length > r.al.length + 3 && r.a.slice(-r.al.length) === r.al) ? r.a.slice(0, -r.al.length).trim().replace(/\bPresents$/, 'presents') : r.a;
        $one('h2').textContent = r.al;
        (function (h) { h.style.fontSize = ''; if (!matchMedia('(min-width:901px)').matches) return; var fs = parseFloat(getComputedStyle(h).fontSize), guard = 0; while (h.scrollWidth > h.clientWidth + 1 && fs > 24 && guard++ < 40) { fs -= 2; h.style.fontSize = fs + 'px'; } })($one('h2'));
        $one('.rf-tk-imprint').textContent = [String(r.n.l || '').split(' / ')[0],[r.n.y,r.n.co,'pressing'].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
        Array.from(strip.children).forEach((b,i) => b.setAttribute('aria-pressed',String(index===i)));
      }
      if (transition !== join && ready) {
        join = transition; var cut = seq.joins[join];
        $one('.rf-tk-join-count').textContent = String(join+1).padStart(2,'0') + ' / 09';
        $one('h3').textContent = cut.title;
        $one('.rf-tk-caption').textContent = cut.caption;
        engine.drawMotif(motifs[0],join,'from'); engine.drawMotif(motifs[1],join,'to');
      }
    }
    function stop() {
      direction = 0; prev = 0; limit = null;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      $one('[data-tk-play]').textContent = p >= last ? 'Replay film' : 'Play film';
      $one('[data-tk-reverse]').setAttribute('aria-pressed','false');
    }
    function tick(now) {
      if (!dest || current !== dest || !shell.isConnected || doc.hidden || !room.classList.contains('open')) { stop(); return; }
      var t = Math.max(0,Math.min(dur,seconds(p) + direction*(prev ? Math.min(.15,(now-prev)/1000) : 0))); prev = now;
      var next = position(t), done = direction > 0 ? next >= (limit ?? last) : next <= (limit ?? 0);
      setProgress(done ? (limit ?? (direction>0 ? last : 0)) : next);
      if (done) stop(); else raf = requestAnimationFrame(tick);
    }
    function play(dir,to) {
      var bigPlay=shell.querySelector('.rf-tk-bigplay'); if(bigPlay) bigPlay.hidden=true;
      stop(); if (!ready || doc.hidden) return;
      if (dir>0 && p>=last) setProgress(0);
      if (dir<0 && p<=0) setProgress(last);
      direction = dir; limit = to ?? null;
      $one('[data-tk-play]').textContent = 'Pause film';
      $one('[data-tk-reverse]').setAttribute('aria-pressed',String(dir<0));
      raf = requestAnimationFrame(tick);
    }
    function seek(to) { stop(); setProgress(to); stop(); }
    shell.addEventListener('click',function(e) {
      var b = e.target.closest('button'); if (!b) return;
      if ('tkCredits' in b.dataset) openCredits(b);
      if ('tkTrace' in b.dataset) openTrace(b);
      if ('tkPlay' in b.dataset) direction ? stop() : play(1);
      if ('tkBigplay' in b.dataset) play(1);
      if ('tkReverse' in b.dataset) direction<0 ? stop() : play(-1);
      if ('tkStep' in b.dataset) seek(+b.dataset.tkStep);
      if ('tkLoop' in b.dataset) { var j=join; if(j>=0){ seek(j); play(1,j+1); } }
      if ('tkPressing' in b.dataset) { stop(); dest.takeFocus = 'pressing'; go('wall',String(records[active].did),{fromTake:true}); }
      if ('tkWall' in b.dataset) {
        stop(); dest.takeFocus='wall';
        if (pos>0 && stack[pos-1].t==='wall') history.back(); else go('wall','all',{fromTake:true});
      }
    });
    slider.addEventListener('input',() => seek(Number(slider.value)));
    art.addEventListener('pointerdown',function(e) {
      if (!ready || e.button!==0 || !e.isPrimary) return;
      stop(); pointer = {id:e.pointerId,x:e.clientX,y:e.clientY,p:p}; art.setPointerCapture(e.pointerId);
    });
    art.addEventListener('pointermove',function(e) {
      if (!pointer || e.pointerId!==pointer.id) return;
      setProgress(pointer.p - (e.clientX-pointer.x)/Math.max(180,art.clientWidth)*2.25);
    });
    function release(e) { if(pointer && pointer.id===e.pointerId){ pointer=null; stop(); } }
    art.addEventListener('pointerup',release); art.addEventListener('pointercancel',release); art.addEventListener('lostpointercapture',release);
    function onKey(e) {
      if (trace.open || credits.open || e.metaKey || e.ctrlKey || e.altKey || e.target===slider || !shell.contains(e.target) || e.key==='Tab') return;
      if ((e.key===' ' || e.key==='Enter') && e.target===art) {e.preventDefault(); direction ? stop() : play(1);}
      var jumps = {ArrowLeft:Math.ceil(p-.001)-1,ArrowRight:Math.floor(p+.001)+1,Home:0,End:last};
      if (Object.prototype.hasOwnProperty.call(jumps,e.key)) {e.preventDefault(); seek(jumps[e.key]);}
    }
    // Native arrow keys advance a useful interval while fine positions remain available to the pointer.
    slider.addEventListener('keydown',function(e) {
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') {e.preventDefault();seek(position(Math.max(0,Math.min(dur,seconds(p)+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?2:.25)))));}
    });
    shell.addEventListener('keydown',onKey);
    doc.addEventListener('visibilitychange',() => { if (doc.hidden) stop(); });
    function reduceChanged(){ stop(); setProgress(p); }
    media.addEventListener('change',reduceChanged);
    var engine = mountLongTakeCanvas(art,{sequence:seq,records:records.map(r=>r)});
    Promise.resolve(engine.ready).then(function() {
      ready = true; shell.classList.add('rf-take-ready'); setProgress(p);
      if (dest && current===dest) dest.takeSeen=true;
      if (dest) dest.takeSeen=true;
    }).catch(function() { $one('.rf-tk-hint').textContent='Film images could not open. Reopen the preview to try again.'; });
    function enter(entry) {
      stop(); dest = entry; active = join = -1; var resume = entry.takeProgress;
      var initial = seq.shots.findIndex(s=>String(s.did)===String(entry.v));
      setProgress(resume ?? Math.max(0,initial)); stop();
      if (ready && !entry.takeSeen) {entry.takeSeen=true;}
      if (entry.takeFocus==='credits') {openCredits($one('[data-tk-credits]'),entry.takeCredits);delete entry.takeFocus;delete entry.takeCredits;} else if (entry.takeFocus) { $one(entry.takeFocus==='wall'?'[data-tk-wall]':'[data-tk-pressing]').focus({preventScroll:true}); delete entry.takeFocus; }
    }
    return {shell:shell,enter:enter,stop:function(){stop(); if(trace.open)trace.close();if(credits.open)credits.close();},escape:function(){if(credits.open){credits.close();return true;} if(trace.open){trace.close();return true;}return false;}};
  }

  function wallDestination(e) {
    return e && (e.t === 'wall' || (e.t === 'jacket' && e.o && e.o.under && e.o.under.t === 'wall'));
  }
  /* ---------- the record window: a sleeve's own page from the archive, beside the wall ---------- */
  var swWinSkip = false;
  function swWinKey(r) {
    var ts = (didIndex()[String(r.did)] || []).map(function (i) { return DATA[i]; }); if (!ts.length) return '';
    var t = ts.filter(function (x) { return normTitle(x.al) === normTitle(r.al); })[0] || ts[0];
    return t.al + '|' + (t.r || '');
  }
  function swWinSids(r) {
    return (didIndex()[String(r.did)] || []).map(function (i) { return DATA[i]; }).filter(function (t) { return isSp(t); }).map(function (t) { return t.sid; });
  }
  function wallWindow(state, r, cell, match) {
    var win = state && $('.rf-sw-window',state.shell); if (!win || !r || r.gone) return;
    var key = swWinKey(r), html = '';
    try { html = key ? recordPage(key) : ''; } catch (err) { html = ''; }
    if (!html) html = '<header class="rf-h"><div class="rf-h-t"><div class="rf-eyebrow">Record</div><h2>' + E(r.al) + '</h2><p class="rf-facts">' + E(r.a) + '</p></div></header>';
    $('.rf-sw-win-body',win).innerHTML = html; $('.rf-sw-win-body',win).scrollTop = 0;
    $$('.rf-sw-win-body [data-go="wall"]',win).forEach(function (x) { x.remove(); });
    var who = wallWho(state, r); if (who) { var hd = $('.rf-sw-win-body .rf-h',win); if (hd) hd.insertAdjacentHTML('afterend', who); else $('.rf-sw-win-body',win).insertAdjacentHTML('afterbegin', who); }
    var self = state.record && String(state.record.did) === String(r.did);
    $('[data-sw-win-step]',win).hidden = !!self; $('[data-sw-win-full]',win).hidden = !key;
    state.win = { did:String(r.did), r:r, cell:Number.isInteger(cell) ? cell : -1, match:match || null, key:key };
    if (!matchMedia('(max-width:900px)').matches) { var top = Math.max(0, Math.round(state.shell.getBoundingClientRect().top)); var body0 = state.shell.closest('.rf-room-body'); if (body0) top = Math.max(0, Math.round(body0.getBoundingClientRect().top)); win.style.top = top + 'px'; } else win.style.top = '';
    win.hidden = false; state.shell.classList.add('has-window'); if (matchMedia('(max-width:900px)').matches) body.classList.add('rf-sheet-open');
    if (state.engine.setChosen) state.engine.setChosen(self ? -1 : state.win.cell);
    if (!(history.state && history.state.swWin)) { try { history.pushState(Object.assign({}, history.state || {}, { swWin:1 }), ''); } catch (err) {} }
    markPlaying();
    win.focus({preventScroll:true});
  }
  /* The back of the sleeve: everyone credited on this pressing, in the order a sleeve lists them. */
  var WHO_ORDER = [/vocal|voice|rap|sing/, /drum/, /bass/, /piano|keyboard|organ|synth|clavinet|rhodes|wurlitzer|mellotron/, /guitar|banjo|sitar|ukulele/, /sax|trumpet|trombone|horn|brass|flute|reed|woodwind|clarinet|flugel|tuba|cornet|lyricon/, /percussion|conga|bongo|vibra|marimba|timbal|tambourine|cowbell|shaker/, /string|violin|viola|cello|harp/, /solo/];
  function whoRank(role) { var x = String(role).toLowerCase(); if (/backing|choir|chorus|harmony|handclap/.test(x)) return WHO_ORDER.length - .5; var i = WHO_ORDER.findIndex(function (re) { return re.test(x); }); return i < 0 ? WHO_ORDER.length : i; }
  function wallWho(state, r) {
    var did = String(r.did), rows = [];
    shelfPeople(state.records).forEach(function (p) {
      var h = p.hits.get(did); if (!h) return;
      var roles = rankRoles(hitRoles(h)).filter(function (x) { return roleWord(x); }); var artistOnly = !roles.length && hitRoles(h).indexOf('Artist') >= 0; if (artistOnly) roles = ['Artist']; if (!roles.length) return;
      var pos = {}; h.cues.forEach(function (c) { (pos[c.role] = pos[c.role] || []).indexOf(c.pos) < 0 && pos[c.role].push(c.pos); });
      var lead = roles[0], tier = roleTier(lead);
      var words = [];
      roles.forEach(function (x) { var w = roleWord(x) || (x === 'Artist' ? 'artist' : ''); if (!w || words.some(function (v) { return v.w === w || w.slice(-(v.w.length + 1)) === ' ' + v.w; })) return; var ps = (pos[x] || []).filter(Boolean).sort(function (a, b) { return String(a).localeCompare(String(b), undefined, {numeric:true}); }); words.push({ w:w, ps:ps }); });
      rows.push({ p:p, tier:norm(p.name) === norm(r.a) ? -1 : tier, rank:norm(p.name) === norm(r.a) ? -1 : tier === 0 ? whoRank(lead) : 0, g:(CREDIT_GROUPS.find(function (g) { return g[1](lead); }) || ['Also credited'])[0], words:words });
    });
    if (!rows.length) return '';
    var gi = function (g) { var i = ['Played','Wrote and produced','Engineered','Cut and mastered','Sleeve','Also credited'].indexOf(g); return i < 0 ? 9 : i; };
    rows.forEach(function (x) { if (x.tier === -1) x.g = 'Played'; });
    rows.sort(function (a, b) { return gi(a.g) - gi(b.g) || a.rank - b.rank || b.p.hits.size - a.p.hits.size || a.p.name.localeCompare(b.p.name); });
    var html = '', last = '';
    rows.forEach(function (x) {
      if (x.g !== last) { html += (last ? '</ul>' : '') + '<p class="rf-sw-who-g">' + E(x.g) + '</p><ul>'; last = x.g; }
      var titleAt = function (p) { var row = (r.n.tl || []).find(function (t) { return t[0] === p; }); return row ? String(row[1]).trim() : ''; };
      var roles = x.words.map(function (v) { if (!v.ps.length) return E(v.w); if (v.ps.length === 1) { var tt = titleAt(v.ps[0]); return E(v.w) + ' <small>' + (tt ? '“' + E(tt) + '” ' : '') + E(v.ps[0]) + '</small>'; } var ps = v.ps.slice(0, 4); return E(v.w) + ' <small>' + v.ps.length + ' tracks: ' + E(ps.join(' ')) + (v.ps.length > 4 ? ' +' + (v.ps.length - 4) : '') + '</small>'; }).join(', ');
      var n = x.p.hits.size;
      html += '<li><a href="#" class="rf-l" data-go="person" data-v="' + E(x.p.name) + '">' + E(x.p.name) + '</a><span class="rf-sw-who-r">' + roles + '</span>' + (n > 1 ? '<button type="button" class="rf-sw-who-lit" data-sw-player="' + E(x.p.name) + '">on ' + n + ' shelf records · light up</button>' : '') + '</li>';
    });
    return '<section class="rf-s rf-sw-who"><h3><span class="rf-s-t">On this record</span><small>as the sleeve credits them</small></h3>' + html + '</ul></section>';
  }
  function wallWindowHide(state) {
    var win = state && $('.rf-sw-window',state.shell); if (!win) return;
    win.hidden = true; state.shell.classList.remove('has-window'); state.win = null; body.classList.remove('rf-sheet-open'); win.style.transform = ''; win.style.transition = '';
    if (state.engine && state.engine.setChosen) state.engine.setChosen(-1);
  }
  function wallWindowClose(state, viaHistory) {
    if (!state || !state.win) return;
    wallWindowHide(state);
    if (!viaHistory && history.state && history.state.swWin) { swWinSkip = true; history.back(); }
    var cv = $('.rf-sw-art',state.shell); if (cv) cv.focus({preventScroll:true});
  }
  /* Leaving from the window keeps it in the history: Back returns to the wall with it open. */
  function wallWindowLeave(state) {
    if (!state || !state.win || !current) return;
    var bodyW = $('.rf-sw-win-body',state.shell); current.swWin = { did:state.win.did, cell:state.win.cell, scroll:bodyW ? bodyW.scrollTop : 0 };
    wallWindowHide(state);
  }
  window.addEventListener('popstate', function () {
    if (swWinSkip) { swWinSkip = false; return; }
    if (history.state && history.state.swWin) return;
    if (sleeveWallCache && sleeveWallCache.win) wallWindowHide(sleeveWallCache);
  }, true);
  function wallWindowStep(state) {
    var w = state.win; if (!w) return;
    var match = w.match, r = w.r, cell = w.cell;
    wallWindowLeave(state);
    if (match && state.player) wallEnterPlayer(state,match); else openWallRecord(r,cell);
  }

  function openWallRecord(record, cell, via, edge) {
    if (!record || !sleeveWallCache || !current || current.t !== 'wall') return;
    if (sleeveWallCache.win) wallWindowLeave(sleeveWallCache);
    var previous = sleeveWallCache.record;
    if (previous && String(previous.did) === String(record.did)) {
      sleeveWallCache.engine.setDepth(0); return;
    }
    go('wall', String(record.did), { cell:Number.isInteger(cell) ? cell : null, viaDid:String(previous.did), via:via || (cell == null ? 'cover' : 'tile'), arrivalCue:edge && edge.cue, arrivalRole:edge && edge.role });
  }
  function makeWallThumb(el, record) {
    var i = pressingAtlas.ids.indexOf(String(record.did));
    if (i < 0) { el.style.backgroundImage = record.art ? 'url("' + record.art.replace(/"/g,'%22') + '")' : ''; return; }
    var cols = pressingAtlas.cols, rows = pressingAtlas.rows;
    el.style.backgroundImage = 'var(--wall-atlas)';
    el.style.backgroundSize = cols * 100 + '% ' + rows * 100 + '%';
    el.style.backgroundPosition = ((i % cols) * 100 / (cols - 1)) + '% ' + (rows > 1 ? Math.floor(i / cols) * 100 / (rows - 1) : 0) + '%';
  }
  function heroTracks(r, ts) {
    var exact = ts.filter(function (t) { return t && String(t.al || '').trim().toLowerCase() === String(r.al || '').trim().toLowerCase(); });
    if (exact.length) return exact;
    var want = snKey(r.al), same = ts.filter(function (t) { return t && snKey(t.al) === want; });
    return same;
  }
  function buildSleeveWall() {
    var recs = shelfRecs(), byId = new Map(recs.map(function (r) { return [String(r.did), r]; }));
    var heroFor = function (r) { if (!r || r.gone) return r; var ts = (didIndex()[String(r.did)] || []).map(function (i) { return DATA[i]; }); ts = heroTracks(r, ts); if (/^various/i.test(String(r.a || '')) || new Set(ts.map(function (t) { return norm(primary(t)); })).size > 1) ts = []; var u = ts.length ? artFor(ts) : ''; if (u) r.heroArt = String(u).replace(/^https:\/\/image-cdn-(?:fa|ak)\.spotifycdn\.com\/image\//, 'https://i.scdn.co/image/').replace(/ab67616d0000(?:1e02|4851)/, 'ab67616d0000b273'); return r; };
    var ordered = pressingAtlas.ids.map(function (id) { return byId.get(String(id)) || { did:String(id), a:'', al:'No longer on the shelf', c:'', rid:'', art:'', n:{ tl:[], cr:[], tc:{} }, pc:0, py:0, gone:true }; });
    ordered.forEach(heroFor);
    var picks = recs.slice().sort(function (a,b) { return b.pc - a.pc; }).slice(0,8);
    var gallery = ['25032481','30095996','9401499','1725651','10504693','8827787','7568442','3366766'];
    var featured = gallery.map(function (did) { return byId.get(did); }).filter(Boolean), preferred = featured[0] || picks[0];
    var shell = doc.createElement('section'); shell.className = 'rf-sleeve-wall';
    shell.style.setProperty('--wall-atlas','url("' + pressingAtlas.url + '")');
    shell.innerHTML = '<div class="rf-sw-work"><div class="rf-sw-frame"><canvas class="rf-sw-art" tabindex="0" role="group" aria-label="A mosaic of record sleeves. Arrow keys select a sleeve. Enter opens it."></canvas></div>' +
      '<div class="rf-sw-playershelf" hidden><p data-player-caption></p><div class="rf-sw-playerfocus" aria-live="polite" aria-atomic="true"><strong data-player-title></strong><small data-player-detail></small></div><div class="rf-sw-playernav"><button type="button" data-player-step="-1" aria-label="Previous credited pressing">←</button><button type="button" data-player-step="1" aria-label="Next credited pressing">→</button><button type="button" data-player-enter>Open sleeve →</button><button type="button" data-player-exit>Close</button></div></div><div class="rf-sw-view"><span class="rf-sw-locator" hidden aria-hidden="true"><i></i></span><button type="button" data-sw-peek aria-pressed="false">Hold for the cover</button><button type="button" data-sw-depth="0">Whole cover</button><input type="range" min="0" max="100" step="1" value="0" aria-label="Magnify the sleeves"><button type="button" data-sw-depth="1">Close up</button><button type="button" class="rf-sw-fullbtn" data-sw-full aria-pressed="false" aria-label="Full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>Full screen</span></button></div></div>' +
      '<div class="rf-sw-copy"><header><button type="button" class="rf-sw-back" hidden></button><p class="rf-sw-kicker">The sleeve wall</p><p class="rf-sw-artist"></p><h1 aria-live="polite" aria-atomic="true"></h1><p class="rf-sw-imprint"></p><div class="rf-sw-arrival" hidden></div></header>' +
      '<div class="rf-sw-entry"><p class="rf-sw-premise"></p><div class="rf-sw-guide"><p class="rf-sw-instructions"></p>' +
      '<div class="rf-sw-target" hidden><div class="rf-sw-target-art" aria-hidden="true"></div><button type="button" class="rf-sw-inspect"><small>Inside this cover</small><span></span><i></i></button></div></div>' +
      '<div class="rf-sw-actions"><button type="button" data-sw-play>Play</button><button type="button" data-sw-win-open>The record</button><button type="button" data-sw-reveal>Replay reveal</button><button type="button" data-sw-notes>Sleeve notes</button><button type="button" data-sw-bin></button></div></div>' +
      '<div class="rf-sw-credit" hidden></div><div class="rf-sw-rail"><div class="rf-sw-rail-head"><h2>On the wall</h2></div><nav aria-label="Featured covers"></nav></div></div>' +
      '<aside class="rf-sw-window" hidden tabindex="-1" aria-label="Record"><div class="rf-sw-win-bar"><span class="rf-sw-win-grab" aria-hidden="true"></span><button type="button" class="rf-sw-win-step" data-sw-win-step>Step inside this cover</button><button type="button" data-sw-win-full>Open full page →</button><button type="button" class="rf-sw-win-x" data-sw-win-close aria-label="Close the record">×</button></div><div class="rf-sw-win-body"></div></aside>';
    var canvas = $('.rf-sw-art', shell), rail = $('.rf-sw-rail nav',shell);
    var fullBtn = $('[data-sw-full]',shell), work = $('.rf-sw-work',shell);
    var nativeFull = !!(doc.fullscreenEnabled && work.requestFullscreen), immSkip = false;
    function setFullLabel(on) { $('span',fullBtn).textContent = on ? 'Leave full screen' : 'Full screen'; fullBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); fullBtn.setAttribute('aria-pressed',String(on)); shell.classList.toggle('is-full',on); }
    /* Where the browser cannot go full screen (iPhone), the wall fills the screen on its own. */
    function immersive(on, viaHistory) {
      if (on === shell.classList.contains('is-immersive')) return;
      shell.classList.toggle('is-immersive',on); body.classList.toggle('rf-immersive',on); setFullLabel(on);
      if (on) { try { history.pushState(Object.assign({}, history.state || {}, { swImm:1 }), ''); } catch (err) {} canvas.focus({preventScroll:true}); }
      else if (!viaHistory && history.state && history.state.swImm) { immSkip = true; history.back(); }
    }
    window.addEventListener('popstate',function () { if (immSkip) { immSkip = false; return; } if (history.state && history.state.swImm) return; if (shell.classList.contains('is-immersive')) immersive(false,true); }, true);
    function toggleFull() {
      if (!nativeFull) { immersive(!shell.classList.contains('is-immersive')); return; }
      if (doc.fullscreenElement === work) { doc.exitFullscreen(); return; }
      try { work.requestFullscreen().then(function () { canvas.focus({preventScroll:true}); }, function () {}); } catch (err) {}
    }
    fullBtn.addEventListener('click',function (ev) { ev.stopPropagation(); toggleFull(); });
    canvas.addEventListener('keydown',function (ev) { if ((ev.key === 'f' || ev.key === 'F') && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { ev.preventDefault(); toggleFull(); } });
    doc.addEventListener('fullscreenchange',function () { var on = doc.fullscreenElement === work; $('span',fullBtn).textContent = on ? 'Leave full screen' : 'Full screen'; fullBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); fullBtn.setAttribute('aria-pressed',String(on)); shell.classList.toggle('is-full',on); });
    var winEl = $('.rf-sw-window',shell);
    winEl.addEventListener('click',function (ev) {
      var st = sleeveWallCache, b = ev.target.closest('button,a'); if (!b || !st) return;
      if (b.hasAttribute('data-sw-win-close')) { ev.stopPropagation(); wallWindowClose(st); return; }
      if (b.hasAttribute('data-sw-win-step')) { ev.stopPropagation(); wallWindowStep(st); return; }
      if (b.hasAttribute('data-sw-win-full')) { ev.stopPropagation(); var k = st.win && st.win.key; wallWindowLeave(st); if (k) go('record',k); return; }
      if (b.dataset.swPlayer && matchMedia('(max-width:900px)').matches && st.win && current) { var bw = $('.rf-sw-win-body',st.shell); current.swWin = { did:st.win.did, cell:st.win.cell, scroll:bw ? bw.scrollTop : 0 }; wallWindowHide(st); return; }
      if (b.closest('[data-go]')) { var here = current, w = st.win; if (w && here) { here.swWin = { did:w.did, cell:w.cell, scroll:$('.rf-sw-win-body',st.shell).scrollTop }; setTimeout(function () { if (current === here) delete here.swWin; else if (st.win) wallWindowHide(st); }, 0); } }
    });
    winEl.addEventListener('keydown',function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); wallWindowClose(sleeveWallCache); } });
    /* Phone: pull the sheet down by its bar to close it. */
    var sheetDrag = null, sheetBar = $('.rf-sw-win-bar',winEl);
    sheetBar.addEventListener('pointerdown',function (ev) { if (ev.pointerType === 'mouse' || !matchMedia('(max-width:900px)').matches || ev.target.closest('button')) return; sheetDrag = { y:ev.clientY, id:ev.pointerId }; winEl.style.transition = 'none'; try { sheetBar.setPointerCapture(ev.pointerId); } catch (err) {} });
    sheetBar.addEventListener('pointermove',function (ev) { if (!sheetDrag || ev.pointerId !== sheetDrag.id) return; winEl.style.transform = 'translateY(' + Math.max(0, ev.clientY - sheetDrag.y) + 'px)'; });
    function sheetDrop(ev) {
      if (!sheetDrag) return; var dy = Math.max(0, ev.clientY - sheetDrag.y); sheetDrag = null; winEl.style.transition = 'transform .2s ease';
      if (dy > 90) { winEl.style.transform = 'translateY(100%)'; setTimeout(function () { wallWindowClose(sleeveWallCache); }, 190); } else winEl.style.transform = '';
    }
    sheetBar.addEventListener('pointerup',sheetDrop); sheetBar.addEventListener('pointercancel',sheetDrop);
    if (window.matchMedia && matchMedia('(max-width: 900px)').matches) $('.rf-sw-frame',shell).after($('.rf-sw-playershelf',shell)); else $('.rf-sw-frame',shell).appendChild($('.rf-sw-playershelf',shell));
    $('.rf-sw-playershelf',shell).insertAdjacentHTML('beforeend','<div class="rf-sw-hop" hidden></div>');
    $('.rf-sw-copy',shell).insertAdjacentHTML('afterbegin','<nav class="rf-sw-dig" aria-label="Your dig so far" hidden></nav>');
    var state = { shell:shell, record:null, picked:null, cell:null, records:ordered, byId:byId, first:preferred, featured:featured, connections:wallCreditIndex(ordered) };
    $('.rf-sw-premise',shell).textContent = 'One cover, built from the ' + fmt(ordered.length) + ' records on the shelf.';
    $('.rf-sw-instructions',shell).textContent = coarse || innerWidth < 620 ? 'Pinch to zoom. Tap a sleeve to see it. Tap again to open its record.' : 'Move across the cover to find a sleeve. Click a sleeve to open its record. Click again to step inside.';
    featured.forEach(function (r) {
      var b = doc.createElement('button'); b.type = 'button'; b.dataset.swRecord = r.did;
      b.setAttribute('aria-label', r.a + ', ' + r.al); b.title = r.a + ' · ' + r.al;
      makeWallThumb(b,r); rail.appendChild(b);
    });
    function highlight(r,i) {
      var target = $('.rf-sw-target',shell);
      if (!r) { target.hidden = true; state.picked = null; state.cell = null; return; }
      if (state.player) {
        var matched=state.player.hits.findIndex(function(h){return h.index===i;});
        if (matched>=0 && matched!==state.player.i) wallShowPlayer(state,state.player,matched,false);
        target.hidden=true; state.picked=null; state.cell=null; return;
      }
      if (state.picked === r && state.cell === i) return;
      state.picked = r; state.cell = i; target.hidden = false;
      makeWallThumb($('.rf-sw-target-art',target),r);
      $('.rf-sw-inspect span',target).textContent = r.al;
      $('.rf-sw-inspect i',target).textContent = r.a;
      $('.rf-sw-inspect',target).setAttribute('aria-label','Step inside ' + r.al + ' by ' + r.a);
    }
    var range = $('input[type=range]',shell);
    state.engine = mountSleeveWall(canvas, { shelfReserve:function () { var sh = $('.rf-sw-playershelf',shell); return sh && sh.parentNode === $('.rf-sw-frame',shell) && !sh.hidden ? sh.offsetHeight + 12 : 22; }, records:ordered, atlas:pressingAtlas.url, playerSource:function(){return state.record && String(state.record.did);}, assignment:function (r) { return pressingAtlas.map(String(r.did)); },
      onHover:highlight, onCamera:function (cam) {
        var map = $('.rf-sw-locator',shell), box = map.firstElementChild;
        map.hidden = cam.z < 2;
        if (!map.hidden) {
          var width = 100/cam.z;
          box.style.cssText = 'width:'+width+'%;height:'+width+'%;left:'+(100*cam.x-width/2)+'%;top:'+(100*cam.y-width/2)+'%';
        }
      }, onSelect:function (r,i) {
        if (!r || r.gone) return;
        var match = null;
        if (state.player) {
          match = state.player.hits.find(function (h) {return h.index===i;});
          if (!match) return;
          state.player.i=state.player.hits.indexOf(match);
        }
        if (state.win && state.win.did === String(r.did)) wallWindowStep(state);
        else wallWindow(state,r,i,match);
      }, onDepth:function (value) { range.value = Math.round(value*100); range.setAttribute('aria-valuetext',Math.round(value*100) + ' per cent closer'); } });
    state.highlight = highlight;
    range.addEventListener('input',function () { if (state.engine.stopTour) state.engine.stopTour(); state.engine.setDepth(Number(range.value)/100); });
    var peekBtn = $('[data-sw-peek]',shell);
    function peekOn(e) { if (e.button > 0) return; state.engine.setPeek(true); peekBtn.setAttribute('aria-pressed','true'); }
    function peekOff() { if (peekBtn.dataset.lock) return; state.engine.setPeek(false); peekBtn.setAttribute('aria-pressed','false'); }
    peekBtn.addEventListener('pointerdown',peekOn); ['pointerup','pointerleave','pointercancel'].forEach(function (ev) { peekBtn.addEventListener(ev,peekOff); });
    peekBtn.addEventListener('click',function (e) { if (e.detail) return; var on = peekBtn.dataset.lock ? false : true; if (on) peekBtn.dataset.lock = '1'; else delete peekBtn.dataset.lock; state.engine.setPeek(on); peekBtn.setAttribute('aria-pressed',String(on)); });
    shell.addEventListener('click',function (ev) {
      var b = ev.target.closest('button');
      if (!b || !state.record) return;
      if (b.hasAttribute('data-sw-hopmore') && state.player) { state.hopAll = state.player.name; wallShowPlayer(state,state.player,state.player.i,false); return; }
      if (wallPlayerClick(state,b)) return;
      if (b.classList.contains('rf-sw-back')) { if (pos > 0 && (stack[pos-1].t === 'wall' || stack[pos-1].t === 'take')) history.back(); else if (current.o) go('wall',current.o.viaDid); }
      else if (b.hasAttribute('data-sw-depth')) state.engine.setDepth(+b.dataset.swDepth);
      else if (b.dataset.swRecord) openWallRecord(byId.get(String(b.dataset.swRecord)));
      else if (b.closest('.rf-sw-target')) { if (state.picked) wallWindow(state,state.picked,state.cell); }
      else if (b.hasAttribute('data-sw-win-open')) wallWindow(state,state.record,-1);
      else if (b.hasAttribute('data-sw-play')) playQueue(swWinSids(state.record),0);
      else if (b.hasAttribute('data-sw-reveal') && state.engine.reveal) state.engine.reveal();
      else if (b.hasAttribute('data-sw-cue')) {
        floorNoteFocus = b; go('jacket',state.record.rid,{under:current,wallCue:true});
      }
      else if (b.dataset.wallMode) {
        wallConnection(state,state.record,b.dataset.wallMode);
        var tab = $('.rf-sw-credit [data-wall-mode="' + b.dataset.wallMode + '"]',shell);
        if (tab) tab.focus({preventScroll:true});
      }
      else if (b.hasAttribute('data-wall-edge')) {
        var edge = state.wallLinks[Number(b.dataset.wallEdge)];
        if (edge) {
          var from = state.record;
          pressingAtlas.map(String(from.did)).then(function (indices) {
            if (state.record !== from || !indices) return;
            var cell = indices.findIndex(function (n) { return String(pressingAtlas.ids[n]) === String(edge.r.did); });
            if (cell >= 0) openWallRecord(edge.r,cell,edge.by,edge);
          });
        }
      }
      else if (b.hasAttribute('data-sw-take')) go('take',longTakeSequence.shots.some(s=>String(s.did)===String(state.record.did))?String(state.record.did):'all');
      else if (b.hasAttribute('data-sw-shop')) go('shop','all');
      else if (b.hasAttribute('data-sw-bin')) go('flip', state.record.c, {did:state.record.did});
      else if (b.hasAttribute('data-sw-notes')) { floorNoteFocus = b; go('jacket',state.record.rid,{under:current}); }
    });
    return state;
  }
  function renderSleeveWall(dest) {
    var returningFromSleeve = dest.t !== 'jacket' && snEl && snEl.classList.contains('on');
    var notes = dest.t === 'jacket', entry = notes ? dest.o.under : dest;
    if (!notes) closeSleeve(true);
    if (typeof digDeckOpen === 'function' && digDeckOpen()) closeDigDeck(false);
    return Promise.all([loadNotes(),loadBought(),loadShelfCredits(),wallAtlasLoad()]).then(function () {
      if (current !== dest) return;
      var state = sleeveWallCache || (sleeveWallCache = buildSleeveWall()), shell = state.shell;
      var rec = (pressingAtlas.ids.indexOf(String(entry.v)) >= 0 && state.byId.get(String(entry.v))) || state.first, previous = state.record;
      if (!shell.isConnected) { roomBody.replaceChildren(shell); roomBody.scrollTop = 0; }
      displayedFloor = null;
      var origin = entry.o && state.byId.get(String(entry.o.viaDid)), back = $('.rf-sw-back',shell);
      back.hidden = !origin && !(entry.o && entry.o.fromTake);
      if (!origin && entry.o && entry.o.fromTake) back.textContent = '← The long take';
      if (origin) back.textContent = '← ' + origin.al + (entry.o.via === 'tile' ? ' · back to this tile' : entry.o.via === 'cover' ? '' : ' · via ' + entry.o.via);
      wallArrival(state,rec,entry.o);
      if (previous !== rec) {
        state.dig = state.dig || [];
        var at = state.dig.indexOf(rec);
        if (at < 0) { state.dig.push(rec); if (state.dig.length > 14) state.dig.shift(); }
        var digNav = $('.rf-sw-dig',shell);
        if (state.dig.length > 1) {
          digNav.innerHTML = '<span>Your dig · ' + state.dig.length + ' records</span>' + state.dig.map(function (r) { return '<button type="button" data-sw-record="' + E(r.did) + '"' + (r === rec ? ' aria-current="true"' : '') + ' title="' + E(r.a + ' · ' + r.al) + '" aria-label="' + E(r.a + ', ' + r.al) + '"></button>'; }).join('<i aria-hidden="true">›</i>');
          $$('button',digNav).forEach(function (b) { makeWallThumb(b, state.byId.get(b.dataset.swRecord)); });
          digNav.hidden = false;
        } else digNav.hidden = true;
        wallEndPlayer(state,true); state.record = rec;
        var premise = $('.rf-sw-premise',shell); if (!state.homeDid) state.homeDid = String(rec.did); var shortP = String(rec.did) !== state.homeDid; var told = shortP ? wallListening(rec) : null, peakN = told && /^(\d+) plays? in one day$/.exec(told.title);
        if (told && !(/without a logged play|to buying the vinyl|bought on vinyl/.test(told.title) || (peakN && +peakN[1] >= 5))) told = null;
        state.premiseStory = told ? told.title : '';
        premise.classList.toggle('is-short', shortP && !told); premise.classList.toggle('is-story', !!told);
        premise.textContent = told ? told.title + '.' : shortP ? 'Built from the same ' + fmt(state.records.length) + ' records.' : 'One cover, built from the ' + fmt(state.records.length) + ' records on the shelf.'; state.premiseSeen = true;
        var guideLine = $('.rf-sw-instructions',shell); if (guideLine) { if (!guideLine.dataset.base) guideLine.dataset.base = guideLine.textContent; guideLine.textContent = (told ? 'Built from the same ' + fmt(state.records.length) + ' records. ' : '') + guideLine.dataset.base; }
        var peekB = $('[data-sw-peek]',shell); delete peekB.dataset.lock; peekB.setAttribute('aria-pressed','false'); state.engine.setPeek(false); makeWallThumb($('.rf-sw-locator',shell),rec); $('.rf-sw-locator',shell).hidden = true; state.highlight(null,null); wallConnection(state,rec);
        $('.rf-sw-artist',shell).innerHTML = '<a href="#" class="rf-l rf-sw-out" data-go="artist" data-v="' + E(rec.a) + '">' + E(rec.a) + '</a>';
        $('h1',shell).textContent = rec.al; $('h1',shell).classList.toggle('is-long', Math.max.apply(null, String(rec.al).split(/\s+/).map(function (w) { return w.length; })) >= 11);
        var original = rec.n.o && rec.n.o.y, pressing = [rec.n.y, rec.n.co, 'pressing'].filter(Boolean).join(' ');
        var labs = (NOTES.labelOf && NOTES.labelOf['d' + rec.did]) || [], labTxt = String(rec.n.l || '').split(' / ')[0];
        var labHtml = labs.length ? '<a href="#" class="rf-l rf-sw-out" data-go="label" data-v="' + E(labs[0].name) + '">' + E(labTxt || labs[0].name) + '</a>' : E(labTxt);
        var yr0 = original || rec.n.y, yrHtml = yr0 ? (original && +original !== +rec.n.y ? 'First released ' : '') + '<a href="#" class="rf-l rf-sw-out" data-go="year" data-v="' + E(yr0) + '">' + E(yr0) + '</a>' : '';
        $('.rf-sw-imprint',shell).innerHTML = [labHtml, yrHtml, E((function (a) { return a.length ? a.concat('pressing').join(' ') : ''; })([original && +original !== +rec.n.y ? rec.n.y : '', rec.n.co].filter(Boolean)))].filter(Boolean).join(' · ');
        $('[data-sw-bin]',shell).textContent = rec.c + ' bin →';
        $$('[data-sw-record]',shell).forEach(function (b) { b.setAttribute('aria-pressed',String(b.dataset.swRecord === String(rec.did))); });
        var from = entry.o && previous && String(previous.did) === entry.o.viaDid ? entry.o.cell : null;
        state.engine.show(rec,from).catch(function () { return false; }).then(function(){
          var saved=state.playerVisits && state.playerVisits.get(entry);
          if (saved && current===entry && state.record===rec && !state.player) {
            state.player=saved; wallShowPlayer(state,saved,saved.i,false);
          }
        });
      }
      if (notes) openSleeve(dest.v);
      else if (floorNoteFocus && floorNoteFocus.isConnected && floorNoteFocus.closest('.rf-sleeve-wall') && (returningFromSleeve || doc.activeElement === doc.body)) floorNoteFocus.focus({preventScroll:true});
      else if (previous && previous !== rec && (doc.activeElement === doc.body || !shell.contains(doc.activeElement))) { var artFocus = $('.rf-sw-art',shell); if (artFocus) artFocus.focus({preventScroll:true}); }
      (function () { var under = $('.rf-sw-underprompt',shell), pr = $('.rf-sw-people .rf-sw-people-prompt',shell); if (!under) { under = doc.createElement('div'); under.className = 'rf-sw-underprompt'; $('.rf-sw-view',shell).after(under); } under.innerHTML = pr ? pr.outerHTML : ''; under.hidden = !pr; })();
      if (entry.swWin) { var back = entry.swWin; delete entry.swWin; var backRec = state.byId.get(String(back.did)); if (backRec) setTimeout(function () { if (current === entry) { wallWindow(state,backRec,back.cell); if (back.scroll) $('.rf-sw-win-body',state.shell).scrollTop = back.scroll; } }, 0); }
      else if (state.win && !(history.state && history.state.swWin)) wallWindowHide(state);
      paintCrumbs(); paintTint(entry); document.title = rec.al + ' · The sleeve wall';
    });
  }


  function mountShop() {
    var view = $('.rf-shop', roomBody), room = view && $('.rf-shop-room', view); if (!room || !SHOP) return;
    var W = SW, H = SH, DEP = SD, FW = 600, R = SHOP.recs, binPos = {}, look = { x: 0, y: 0 }, panX = 0, walking = false, moved = false, pd = null;
    function mk(cls, cssText, html) { var d = doc.createElement('div'); d.className = cls; if (cssText) d.style.cssText = cssText; if (html) d.innerHTML = html; return d; }
    function bgu(u) { return u ? 'background-image:url("' + String(u).replace(/"/g, '%22') + '")' : ''; }
    function jit(k) { var s = Math.sin(k * 12.9898) * 43758.5453; return s - Math.floor(s) - 0.5; }
    function lens() { return wallKey !== 'all' && !parked && view.clientWidth < 620 ? 350 : 1000; }
    function frame(x, y, z, yaw, scale) {
      return 'translateZ(' + (lens() - lens() / scale) + 'px) rotateY(' + yaw + 'deg) translate3d(' + -x + 'px,' + -y + 'px,' + -z + 'px)';
    }
    var wallKey = 'all', standing, parked, timer = 0, releaseClick = false;
    function cam() {
      var w = view.clientWidth, h = view.clientHeight;
      if (wallKey !== 'all') {
        var backWall = wallKey === 'picks', side = wallKey === 'newin' ? -1 : 1;
        var scale = Math.min((w - 22) / (backWall ? 1550 : 756), (h - 25) / (backWall ? 740 : 770), 1.13);
        return backWall ? frame(0, -52, -DEP, 0, scale) : frame(side * W / 2, -10, -575, side * 90, scale);
      }
      var small = w < 640, base = small ? -580 + (w - 390) * .65 : Math.min(25, (w - 1320) * .6, 45 + (h - 560) * 1.9);
      return 'translate3d(' + (panX - look.x * 23) + 'px,' + (-69 - look.y * 9) + 'px,' + base + 'px) rotateY(' + (look.x * 1.3) + 'deg)';
    }
    function binCam(name) {
      var p = binPos[name];
      if (!p) return cam();
      var scale = Math.min(view.clientWidth * .66 / 170, view.clientHeight * .62 / 170, 2.05);
      return frame(p[0], H / 2 - 165, p[1], 0, scale);
    }


    /* the room */
    var floor = mk('rf-shop-plane rf-shop-floor', 'left:' + (-W / 2) + 'px;top:' + (H / 2) + 'px;width:' + W + 'px;height:' + (DEP + FW) + 'px;transform-origin:50% 0;transform:translateZ(' + FW + 'px) rotateX(-90deg)');
    var ceil = mk('rf-shop-plane rf-shop-ceil', 'left:' + (-W / 2) + 'px;top:' + (-H / 2 - DEP - FW) + 'px;width:' + W + 'px;height:' + (DEP + FW) + 'px;transform-origin:50% 100%;transform:translateZ(' + FW + 'px) rotateX(90deg)');
    var back = mk('rf-shop-plane rf-shop-back', 'left:' + (-W / 2) + 'px;top:' + (-H / 2) + 'px;width:' + W + 'px;height:' + H + 'px;transform:translateZ(' + (-DEP) + 'px)');
    var left = mk('rf-shop-plane rf-shop-wall', 'left:' + (-W / 2) + 'px;top:' + (-H / 2) + 'px;width:' + (DEP + FW) + 'px;height:' + H + 'px;transform-origin:0 50%;transform:translateZ(' + FW + 'px) rotateY(90deg)');
    var right = mk('rf-shop-plane rf-shop-wall', 'left:' + (W / 2 - DEP - FW) + 'px;top:' + (-H / 2) + 'px;width:' + (DEP + FW) + 'px;height:' + H + 'px;transform-origin:100% 50%;transform:translateZ(' + FW + 'px) rotateY(-90deg)');
    [floor, ceil, back, left, right].forEach(function (p) { room.appendChild(p); });
    /* The listening counter sits between two racks cut into the back wall. */
    back.dataset.wall = 'picks'; left.dataset.wall = 'newin'; right.dataset.wall = 'repeat';
    back.appendChild(mk('rf-shop-bloom'));
    back.appendChild(mk('rf-shop-neon', '', 'DJ<span>Archive</span>'));
    back.appendChild(mk('rf-shop-sign rf-shop-picks-sign', '', 'Staff picks'));
    var counter = mk('rf-shop-counter', '', '<i class="rf-shop-deck"></i><i class="rf-shop-deck"></i>');
    counter.setAttribute('aria-hidden', 'true');
    back.appendChild(counter);
    [0, 1].forEach(function (side) {
      var speaker = mk('rf-shop-monitor' + (side ? ' on-right' : ''), '', '<i class="rf-shop-horn"></i><i class="rf-shop-woofer"></i>');
      speaker.setAttribute('aria-hidden', 'true');
      back.appendChild(speaker);
    });

    function wallSleeve(wall, k, x, y, size, caption) {
      var r = R[k], el = doc.createElement('button');
      el.type = 'button';
      el.className = 'rf-shop-sleeve';
      el.dataset.k = k;
      el.title = r.a + ' · ' + r.al;
      el.setAttribute('aria-label', r.a + ', ' + r.al + '. Sleeve notes');
      el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + size + 'px;height:' + size + 'px;' + bgu(r.art);
      if (!r.art) el.appendChild(mk('rf-shop-plain', '', '<b>' + E(r.a) + '</b><span>' + E(r.al) + '</span>'));
      wall.appendChild(el);
      var tag = mk('rf-shop-tag', 'left:' + x + 'px;top:' + (y + size + 8) + 'px;width:' + size + 'px', caption);
      wall.appendChild(tag);
    }
    var pickSize = 224, pickGap = 19, outer = 30;
    SHOP.picks.forEach(function (k, j) {
      var r = R[k], col = j % 4, row = Math.floor(j / 4);
      var x = col < 2 ? outer + col * (pickSize + pickGap) : W - outer - (4 - col) * (pickSize + pickGap) + pickGap;
      var y = 76 + row * 322;
      wallSleeve(back, k, x, y, pickSize, '<b>' + E(r.a) + '</b><em>' + plural(r.pc, 'play') + '</em>');
    });
    [0, 1].forEach(function (row) {
      [outer - 5, W - outer - 2 * pickSize - pickGap - 5].forEach(function (x) {
        back.appendChild(mk('rf-shop-ledge', 'left:' + x + 'px;top:' + (76 + row * 322 + pickSize) + 'px;width:' + (pickSize * 2 + pickGap + 10) + 'px'));
      });
    });

    function rack(wall, title, list, note, fromFront) {
      var size = 194, gap = 38, cols = Math.ceil(list.length / 2);
      var leftEdge = fromFront ? FW + 250 : DEP - 250 - size - (cols - 1) * (size + gap);
      wall.appendChild(mk('rf-shop-sign', 'top:128px;left:' + (fromFront ? leftEdge : leftEdge + (cols - 1) * (size + gap) + 8) + 'px', title));
      list.forEach(function (k, j) {
        var r = R[k], col = j % cols, row = Math.floor(j / cols);
        var x = leftEdge + (fromFront ? col : cols - 1 - col) * (size + gap), y = 170 + row * 310;
        wallSleeve(wall, k, x, y, size, '<b>' + E(r.a) + '</b><em>' + note(r) + '</em>');
      });
      [0, 1].forEach(function (row) {
        wall.appendChild(mk('rf-shop-ledge', 'left:' + (leftEdge - 6) + 'px;top:' + (170 + row * 310 + size) + 'px;width:' + (cols * (size + gap) - gap + 12) + 'px'));
      });
    }
    rack(left, 'New in', SHOP.newin, function (r) {
      var m = +String(r.b).slice(5, 7); return E(m ? MONL[m - 1].slice(0, 3) + ' ' + String(r.b).slice(0, 4) : '');
    }, true);
    if (SHOP.repeat.length) rack(right, 'On repeat', SHOP.repeat, function (r) { return plural(r.py, 'play') + ' this year'; }, false);

    /* Suspended strip lights and the reflected wash share the same position in the room. */
    [-1, 1].forEach(function (side) {
      var x = side * 445;
      var tube = mk('rf-shop-tube', 'left:' + (x - 208) + 'px;top:' + (-H / 2 + 95) + 'px;transform:translateZ(-620px)', '<i></i>');
      tube.setAttribute('aria-hidden', 'true');
      room.appendChild(tube);
      floor.appendChild(mk('rf-shop-floor-wash', 'left:' + (W / 2 + x - 365) + 'px;top:' + (FW + 340) + 'px'));
    });

    var maxCount = Math.max.apply(null, SHOP.order.map(function (name) { return SHOP.bins[name].length; }));
    SHOP.order.forEach(function (name, j) {
      var ks = SHOP.bins[name], row = Math.floor(j / 6), col = j % 6, bw = 194, recS = 180;
      var side = col < 3 ? -1 : 1, slot = col < 3 ? 2 - col : col - 3;
      var yaw = -side * 14, bx = side * (225 + slot * 199), bz = (row === 0 ? -365 : -865) + (slot - 1) * 47;
      binPos[name] = [bx, bz];
      var depth = 35 + ks.length / maxCount * 198;
      var bin = mk('rf-shop-bin', 'left:' + (bx - bw / 2) + 'px;top:' + (H / 2 - 310) + 'px;width:' + bw + 'px;height:310px;--rack-depth:' + Math.round(depth) + 'px;transform:translateZ(' + bz + 'px) rotateY(' + yaw + 'deg)');
      bin.dataset.bin = name;
      bin.dataset.count = ks.length;
      bin.dataset.yaw = yaw;
      bin.setAttribute('role', 'button');
      bin.setAttribute('aria-label', name + ' bin, ' + plural(ks.length, 'record'));
      bin.appendChild(mk('rf-shop-tray'));
      bin.appendChild(mk('rf-shop-cheek'));
      bin.appendChild(mk('rf-shop-cheek on-right'));
      /* Every pressing has an edge. Only the front few need a painted cover. */
      for (var q = ks.length - 1; q >= 0; q--) {
        var r = R[ks[q]], small = /(?:^|\W)7\s*(?:["″”]|-?inch)/i.test(r.n.f || '');
        var size = small ? recS * 7 / 12 : recS;
        var z = -q * 198 / maxCount, rise = Math.min(20, -z * 0.10);
        var jacket = mk('rf-shop-rec' + (q === 0 ? ' is-front' : '') + (small ? ' is-single' : '') + (q > 5 ? ' is-edge' : ''),
          'left:' + ((bw - size) / 2 + jit(j * 101 + q) * 3) + 'px;bottom:' + (75 + rise + jit(q + j) * 3) + 'px;width:' + size + 'px;height:' + size + 'px;--paper:' + (57 + Math.round((jit(q + 5 * j) + .5) * 70)) + '%;transform:translateZ(' + z + 'px) rotateX(' + (7 + 8 * q / Math.max(1, ks.length - 1)) + 'deg) rotateZ(' + (jit(j + 3 * q) * 3.5) + 'deg);' + (q < 6 ? bgu(r.art) : ''));
        jacket.dataset.did = r.did;
        if (q < 6 && !r.art) jacket.appendChild(mk('rf-shop-plain', '', '<b>' + E(r.a) + '</b><span>' + E(r.al) + '</span>'));
        bin.appendChild(jacket);
      }
      var tabZ = Math.min(198, depth - 35);
      bin.appendChild(mk('rf-shop-tab', 'left:11px;bottom:' + (recS + 81 + tabZ * .10) + 'px;transform:translateZ(' + (-tabZ) + 'px) rotateX(12deg)', E(name)));
      bin.appendChild(mk('rf-shop-panel', 'transform:translateZ(7px)', '<b>' + E(name) + '</b><small>' + plural(ks.length, 'record') + '</small>'));
      room.appendChild(bin);
      var shadow = mk('rf-shop-shadow', 'width:' + (bw + 58) + 'px;height:' + (depth + 60) + 'px;left:' + (W / 2 + bx - bw / 2 - 29) + 'px;top:' + (FW - bz - 31) + 'px');
      floor.appendChild(shadow);
      shadow.style.transform = 'rotate(' + (-yaw) + 'deg)';
      var front = R[ks[0]];
      if (front.art) floor.appendChild(mk('rf-shop-reflection', 'width:' + recS + 'px;left:' + (W / 2 + bx - recS / 2) + 'px;top:' + (FW - bz - 190) + 'px;transform:rotate(' + (-yaw) + 'deg);' + bgu(front.art)));
    });
    function move(t, ms) {
      room.style.transition = floorMotion() && ms ? 'transform ' + ms + 'ms cubic-bezier(.26,.72,.22,1)' : 'none';
      room.style.transform = t;
    }
    function openBin(name) {
      if (!binPos[name] || !current || current.t !== 'shop') return;
      var start = current;
      clearTimeout(timer);
      walking = true;
      standing.floorScroll = roomBody.scrollTop;
      parked = name;
      view.style.perspective = lens() + 'px';
      room.querySelectorAll('.rf-shop-bin').forEach(function (b) { b.classList.toggle('is-selected', b.dataset.bin === name); });
      var ms = floorMotion() ? 600 : 0;
      move(binCam(name), ms);
      timer = setTimeout(function () {
        walking = false;
        if (current === start && view.isConnected) {
          var cover = room.querySelector('.is-selected .is-front');
          floorCache.lift = cover && { did:cover.dataset.did, rect:cover.getBoundingClientRect() };
          go('flip', name);
        }
      }, ms);
    }
    function stand(e, key, animate) {
      clearTimeout(timer); walking = false; parked = null; pd = null;
      room.querySelectorAll('.rf-shop-bin.is-selected').forEach(function (b) { b.classList.remove('is-selected'); });
      view.dataset.facing = key;
      room.querySelectorAll('.rf-shop-bin').forEach(function (b) { b.inert = key !== 'all'; });
      room.querySelectorAll('[data-wall]').forEach(function (w) { w.inert = key !== 'all' && w.dataset.wall !== key; });
      standing = e; wallKey = key; panX = e.pan || 0;
      look.x = look.y = 0;
      view.style.perspective = lens() + 'px';
      if (!animate && floorMotion()) {
        move(cam() + ' translateZ(-125px)',0); room.getBoundingClientRect();
        move(cam(),680);
      } else move(cam(), animate ? 680 : 0);
      view.classList.toggle('is-lit', floorMotion());
    }
    view.addEventListener('pointerdown', function (e) {
      if (view.inert || e.button || walking) return;
      pd = { x:e.clientX, y:e.clientY, p:panX, id:e.pointerId };
      moved = false;
    });
    function limit() { return Math.max(220, W / 2 - view.clientWidth / 3); }
    view.addEventListener('pointermove', function (e) {
      if (view.inert || walking) return;
      if (!pd) {
        if (wallKey !== 'all' || e.pointerType !== 'mouse' || !floorMotion()) return;
        var b = view.getBoundingClientRect();
        look.x = (e.clientX - b.left) / b.width - .5; look.y = (e.clientY - b.top) / b.height - .5;
        move(cam(), 380); return;
      }
      if (e.pointerId !== pd.id) return;
      var dx = e.clientX - pd.x, dy = e.clientY - pd.y;
      if (!moved && (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy))) return;
      moved = true;
      if (view.setPointerCapture && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);
      if (wallKey === 'all') { panX = Math.max(-limit(),Math.min(limit(),pd.p + dx * 1.9)); standing.pan = panX; move(cam(),0); }
    });
    view.addEventListener('pointerup', function (e) {
      if (!pd) return;
      var dx = e.clientX - pd.x;
      if (moved) {
        releaseClick = true; setTimeout(function () { releaseClick = false; },100);
        var key = wallKey === 'all' ? (Math.abs(panX) >= limit() - 1 ? (panX > 0 ? 'newin' : 'repeat') : null) : Math.abs(dx) > 50 ? 'all' : null;
        if (key) go('shop',key);
      }
      pd = null; moved = false;
    });
    view.addEventListener('pointercancel',function () { pd = null; moved = false; });
    view.addEventListener('click',function (e) {
      if (releaseClick || moved || walking || view.inert) return;
      var bin = e.target.closest('.rf-shop-bin'), cover = e.target.closest('.rf-shop-sleeve');
      if (bin) openBin(bin.dataset.bin);
      if (cover) { standing.floorScroll = roomBody.scrollTop; shopNotes(R[+cover.dataset.k].rid); }
    });
    view.addEventListener('keydown',function (e) {
      var el = e.target.closest('[role=button]');
      if (el && el.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
    });
    room.querySelectorAll('.rf-shop-bin').forEach(function (b) { b.tabIndex = 0; });
    var watch = new ResizeObserver(function () {
      if (!view.isConnected || walking) return;
      if (view.clientWidth === storedWidth && view.clientHeight === storedHeight) return;
      storedWidth = view.clientWidth; storedHeight = view.clientHeight;
      move(parked ? binCam(parked) : cam(),0);
    });
    var storedWidth, storedHeight;
    watch.observe(view);
    window._rfShop = {
      stand:stand, openBin:openBin, binCam:binCam, floor:cam,
      cam:function (t) { move(t,0); },
      park:function (name) {
        clearTimeout(timer); walking = false; parked = name; view.dataset.facing = 'all'; view.style.perspective = '1000px';
        room.querySelectorAll('.rf-shop-bin').forEach(function (b) { b.classList.toggle('is-selected', b.dataset.bin === name); });
        move(binCam(name),0);
      }
    };

  }

  window.addEventListener('keydown', function (e) {
    if ((current && current.t === 'deck') || !binApi || !binApi.bin.isConnected || !room.classList.contains('open') || (snEl && snEl.classList.contains('on'))) return;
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
      if (!wide() || fullRoom) shut();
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
  paintSaved();
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', paintSaved);
  addEventListener('archive-saved', paintSaved);
  addEventListener('pageshow', paintSaved);
  addEventListener('storage', function (e) { if (!e.key || e.key === 'dj_music_home_v1') paintSaved(); });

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
    body.classList.toggle('rf-split', !fullRoom && wide() && room.classList.contains('open'));
    var b = $('.rf-fullbtn', room);
    if (b) { b.innerHTML = (fullRoom ? SVG.contract : SVG.expand) + '<span>' + (fullRoom ? 'Side by side' : 'Full screen') + '</span>'; b.title = fullRoom ? 'Show the page side by side with the list (f)' : 'Show the page full screen (f)'; b.setAttribute('aria-label', fullRoom ? 'Show as a side panel' : 'Show full screen'); b.hidden = phone(); }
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
    return '<span class="rf-issue-mark" hidden></span>' + head('Every year as a magazine issue', 'Your years', plural(ys.length, 'issue') + dot() + ys[ys.length - 1] + '–' + ys[0] + dot() + 'each cover is a record from that year, the ones you bought on vinyl first', '') + '<div class="rf-issgrid">' + tiles + '</div>';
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
        bits.push(top.pc === pc ? 'Every play has been ' + tl + '.' : 'Most played: ' + tl + ' (' + top.pc + ' of ' + pc + ' plays).');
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
    if(e.t === "take"){ open(); render(e); return; }
    if (wallDestination(e)) { open(); render(e); return; }
    if (floorEntry(e) || e.t === 'jacket' || e.t === 'deck') { open(); render(e); return; }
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
      var bs = document.createElement('button'); bs.type = 'button'; bs.className = 'cc-quick-btn'; bs.id = 'btn-shop'; bs.textContent = 'The shop floor'; bs.addEventListener('click', function () { go('shop', 'all'); }); bs.hidden = true; bf.parentNode.insertBefore(bs, bf);
      var wallButton = doc.createElement('button'); wallButton.type = 'button'; wallButton.className = 'cc-quick-btn'; wallButton.id = 'btn-sleeve-wall';
      wallButton.textContent = 'The sleeve wall'; wallButton.addEventListener('click',function () { go('wall','all'); }); bf.parentNode.insertBefore(wallButton,bs);
      var takeButton = wallButton.cloneNode(false); takeButton.id='btn-long-take'; takeButton.textContent='The long take';takeButton.hidden=true; takeButton.addEventListener('click',function(){go('take','all');}); bf.parentNode.insertBefore(takeButton,bs);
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

  /* Switch views synchronously. The scroll container changes from the page
     to the track list. Deferring that change to a view transition can leave
     Safari hit-testing the list at the previous page's scroll offset. */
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
    ['Listen', 'The Selector', 'Find me a mix: type a mood, a place or an artist. 25 tracks, in order.', 'mix'],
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
    ['Dig', 'The sleeve wall', 'One cover built from the records on your shelf. Step through a sleeve to see it fill the wall.', 'go:wall:all'],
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
        c.push(['issues', 'all', 'Every year as a magazine issue', 'Your years']);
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
        c.push(['issues', 'all', 'Every year as a magazine issue', 'Your years']);
      } else if (t === 'remember') {
        c.push(['issues', 'all', 'Every year as a magazine issue', 'Your years']);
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
    g._rfh = 1; window[k] = g;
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

/* Full archive toolbar. The original controls still own all filtering, navigation and playback. */
(() => {
  const one = s => document.querySelector(s);
  const bar = one('.stats-bar'), row = one('.rf-ccrow'), sorts = one('.sort-controls');
  if (!bar || !row || !sorts || one('#archive-tools-dialog') || !window.HTMLDialogElement?.prototype.showModal || !CSS.supports('container-type: inline-size')) return;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'an-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'archive-tools-dialog');
  trigger.setAttribute('aria-label', 'Archive tools');
  trigger.title = 'Browse, filter and build sets';
  trigger.innerHTML = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.5" y="1.5" width="5" height="5" rx="1"/><rect x="9.5" y="1.5" width="5" height="5" rx="1"/><rect x="1.5" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/></svg><span>Tools</span>';

  const dialog = document.createElement('dialog');
  dialog.id = 'archive-tools-dialog';
  dialog.setAttribute('aria-labelledby', 'an-heading');
  dialog.innerHTML = `
    <header><h2 id="an-heading">Archive tools</h2><button type="button" aria-label="Close archive tools">×</button></header>
    <input type="search" aria-label="Find a tool" placeholder="Find a tool, e.g. playlists, vinyl or a mix" autocomplete="off" spellcheck="false">
    <div class="an-results"></div>
    <p role="status" hidden>No matching tools. Try “mix”, “labels” or “year”.</p>
    <footer><span><kbd>/</kbd> Search music</span><span><kbd>?</kbd> Shortcuts</span><span><kbd>Esc</kbd> Close</span></footer>`;
  const field = dialog.querySelector('input'), results = dialog.querySelector('.an-results');
  const empty = dialog.querySelector('p');
  document.body.append(dialog);
  bar.append(trigger);

  /* Shortcuts resolve at open time so labels, filters and available actions follow the current list. */
  function build() {
    results.replaceChildren();
    function group(title) {
      const section = document.createElement('section'), label = document.createElement('h3');
      label.textContent = title;
      section.append(label);
      results.append(section);
      return (selector, name, detail = '') => {
        const feature = typeof selector === 'string' && selector.startsWith('go:');
        const source = feature ? null : typeof selector === 'string' ? one(selector) : selector;
        if (!feature && (!source || source.hidden || source.style.display === 'none')) return;
        const item = document.createElement('button');
        item.type = 'button';
        item.textContent = name || source.textContent.trim().replace(/\s+/g, ' ');
        if (detail) {
          const sub = document.createElement('small');
          sub.textContent = detail;
          item.append(sub);
        }
        if (feature) item.dataset.feat = selector;
        else {
          if (source.classList.contains('active')) item.setAttribute('aria-pressed', 'true');
          item.addEventListener('click', () => { dialog.close(); source.click(); });
        }
        section.append(item);
      };
    }
    const dig = group('Explore');
    dig('go:index:playlists', 'Playlists', 'Revisit your track lists');
    dig('go:index:crates', 'Crates', 'Explore by sound');
    dig('go:index:labels', 'Labels', 'Find records by label');
    dig('go:index:walk', 'Walk the map', 'Follow the links between artists');
    dig('#btn-sleeve-wall', null, 'See your vinyl collection together');
    dig('#btn-flip', null, 'Browse records one sleeve at a time');
    dig('go:index:records', 'Sleeve notes', 'Credits, sides and pressings');

    const mix = group('Listen & build');
    mix('#btn-dealer', null, 'A mix from a mood, place or artist');
    mix('#btn-night', null, 'Plan the music hour by hour');
    mix('.cc-quick-actions [onclick="generateSet()"]', null, 'Build a set from the current list');
    mix('.cc-quick-actions [onclick="shuffleFiltered()"]', null, 'Reorder the current list');
    mix('.cc-quick-actions [href="gigs.html"]', 'Gig Radar', 'Upcoming shows in London');
    mix('.rf-try > span:first-child', 'Try today', one('.rf-try b')?.textContent);
    mix('#btn-contents', null, 'See the full guide to the archive');

    const listen = group('Listening history');
    listen('#btn-years', null, 'A music magazine for each year');
    listen('#rediscover-btn', null, 'Old favourites you’ve left behind');
    listen('go:drift:all', 'Taste drift', 'How your genres changed over time');
    listen('.stats-hero', null, 'Charts, decades and listening habits');
    listen('.rf-otd', 'On this day', one('.rf-otd b')?.textContent || 'Past plays on this date');
    listen('.rf-about', 'About DJ Archive');

    const filter = group('Filter the list');
    filter('#btn-full-az', null, 'Clear filters and order by artist');
    filter('#btn-back-recent');
    row.querySelectorAll('.time-chip').forEach(c => {
      const count = c.querySelector('.ct')?.textContent;
      filter(c, c.firstChild.textContent.trim() + (count ? ' · ' + count + ' tracks' : ''));
    });
    filter('.cc-vinyl-link', 'Vinyl only');
    const links = group('Music services');
    links('#btn-spotify-connect');
    if (one('#playlist-actions')?.style.display === 'flex') {
      links('#playlist-actions .save-spotify');
      links('#save-recent-btn');
    }
    links('#btn-match-spotify');
    links('.cc-footer a[href*="discogs.com"]', 'Discogs collection ↗');
    links('.cc-footer a[href^="spotify:"]', 'Spotify profile ↗');
    const pills = one('#cc-recent-moods');
    if (pills && pills.style.display !== 'none') {
      const save = group('Save recent music to Spotify');
      pills.querySelectorAll('button').forEach(el => save(el));
    }
  }

  function search() {
    const query = field.value.trim().toLowerCase().split(/\s+/);
    for (const section of results.children) {
      for (const item of section.querySelectorAll('button')) {
        const words = [section.firstChild.textContent, item.textContent, item.lastChild.textContent].join(' ').toLowerCase();
        item.hidden = !query.every(q => words.includes(q));
      }
      section.hidden = !section.querySelector('button:not([hidden])');
    }
    empty.hidden = !!results.querySelector('button:not([hidden])');
    results.scrollTop = 0;
  }
  trigger.addEventListener('click', () => {
    field.value = '';
    build();
    search();
    dialog.showModal();
    if (matchMedia('(pointer:fine)').matches) field.focus();
  });
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    }
  });
  /* The archive handles data-feat links in the document capture phase. */
  window.addEventListener('click', e => {
    if (dialog.open && e.target.closest('#archive-tools-dialog [data-feat]')) dialog.close();
  }, true);
  window.addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
  field.addEventListener('input', search);
  dialog.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); dialog.close(); return; }
    const items = Array.from(results.querySelectorAll('button:not([hidden])'));
    if (!items.length) return;
    if (e.key === 'Enter' && e.target === field) {
      e.preventDefault();
      if (field.value.trim() && items.length === 1) items[0].click();
      else items[0].focus();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = items.indexOf(e.target);
      if (e.key === 'ArrowUp' && i === 0) field.focus();
      else items[e.key === 'ArrowDown' ? (i + 1) % items.length : i < 0 ? items.length - 1 : i - 1].focus();
    }
  });

  /* Use a native sort picker when the full set of sort buttons will not fit. */
  const picker = document.createElement('select');
  picker.className = 'an-sort';
  picker.setAttribute('aria-label', 'Sort tracks by');
  const buttons = Array.from(sorts.querySelectorAll('[data-s]'));
  for (const b of buttons) picker.add(new Option(b.textContent.trim(), b.dataset.s));
  picker.add(new Option('Reverse order', 'reverse'));
  sorts.after(picker);
  picker.addEventListener('change', () => {
    const target = picker.value === 'reverse' ? sorts.querySelector('.active') : buttons.find(b => b.dataset.s === picker.value);
    if (target) target.click();
  });
  const chips = document.querySelectorAll('.time-chip, .sort-btn');
  function sync() {
    for (const c of chips) c.setAttribute('aria-pressed', String(c.classList.contains('active')));
    const active = sorts.querySelector('.active');
    if (active) picker.value = active.dataset.s;
  }
  const changes = new MutationObserver(sync);
  for (const c of chips) {
    c.tabIndex = 0;
    c.setAttribute('role', 'button');
    c.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); }
    });
    changes.observe(c, { attributes: true, attributeFilter: ['class'] });
  }
  sync();
  bar.classList.add('an-ready');
})();
