// Discover rankings, independently counted from the built catalogue. No media, accounts or external requests.
const { webkit, chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.env.ARCHIVE_REVIEW_ROOT || path.join(__dirname, '..'));
const origin = 'https://archive.test';
const vinyl = JSON.parse(fs.readFileSync(path.join(root, 'vinyl-records.json'), 'utf8'));
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const joined = JSON.parse(html.match(/var _rotationEvidence=(\{.*\});/)[1]);
const data = JSON.parse(html.match(/^const DATA=(\[.*\]);/m)[1]);
const unique = new Map();
for (const t of data) if (/^[a-zA-Z0-9]{22}$/.test(t.sid) && !unique.has(t.sid)) unique.set(t.sid,t);
const tracks = [...unique.values()];
const norm = s => s.trim().toLowerCase();
const byArtist = (t,name) => t.a.split(';').map(norm).includes(norm(name));
const count = (t,period) => period === 'recent' ? (t.p1 || 0) : Math.max(0, (t.p2 || 0) - (t.p1 || 0));
const sum = (rows,period='recent') => rows.reduce((total,t)=>total+count(t,period),0);
const pressing = vinyl.find(r=>norm(r.a)==='sparklmami' && norm(r.al)==='in this body');
assert(pressing, 'Sparklmami pressing missing');
const onRecord = new Set(pressing.tracks.map(t=>t.sid));
const plays = {
  records: tracks.filter(t=>onRecord.has(t.sid)),
  artists: tracks.filter(t=>byArtist(t,pressing.a))
};
assert(sum(plays.artists)>sum(plays.records), 'The fixture includes singles and guest credits outside the pressing');

function topRecord(period) {
  const grouped = new Map();
  for (const t of tracks) {
    if (!t.al || !count(t,period)) continue;
    // The built release map also includes older pressings outside vinyl-records.json.
    const [artist,album] = joined[t.sid] || [t.a.split(';')[0], t.al.trim()];
    const key = norm(artist) + '|' + norm(album);
    if (!grouped.has(key)) grouped.set(key,{artist,album,plays:0});
    grouped.get(key).plays+=count(t,period);
  }
  return [...grouped.values()].sort((x,y)=>y.plays-x.plays)[0];
}

async function check(browser,width) {
  const mobile = width<=500;
  const ctx=await browser.newContext({viewport:{width,height:817},hasTouch:mobile,reducedMotion:'reduce'});
  try {
    const page=await ctx.newPage(), errors=[], writes=[];
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url()), file=path.resolve(root,'.'+url.pathname);
      if (req.method()!=='GET') { writes.push(req.method()); return route.abort(); }
      if (url.origin!==origin || !file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path:file});
    });
    await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    const hit=async loc=>mobile ? loc.tap() : loc.click();
    const chart=period=>page.locator('.gh-rotation[data-period="'+period+'"]');
    const current=chart('recent');
    const shelfOf=period=>page.locator('.gh-shelf').filter({has:chart(period)});
    const ranking=period=>shelfOf(period).locator('.gh-ranking');
    const mode=key=>current.locator('[data-gr-mode="'+key+'"]');
    const rows=current.locator('.gr-row');
    const search=current.locator('input[type="search"]');
    async function fit(group) {
      const geometry=await group.evaluate(el=>({
        page: document.documentElement.scrollWidth - innerWidth,
        overflow: el.scrollWidth - el.clientWidth,
        clipped: [...el.querySelectorAll('.gr-row,[data-gr-mode],[data-gr-all]')].some(c=>{
          const r=c.getBoundingClientRect();
          return r.width>0 && (r.left < -1 || r.right > innerWidth+1);
        })
      }));
      assert(geometry.page<=1 && geometry.overflow<=1 && !geometry.clipped,'Clipped controls at '+width+': '+JSON.stringify(geometry));
    }
    async function expectRow(row, name, total) {
      await row.waitFor({state:'visible'});
      const text=await row.innerText();
      assert(norm(text).includes(norm(name)), 'Missing '+name+' in '+text);
      assert.equal((await row.locator('.gr-count').innerText()).replace(/,/g,''),total+' '+(total===1?'play':'plays'),'Expected '+total+' plays in '+text);
      assert(await row.evaluate(r=>{
        const button=r.matches('button,[role=button]') ? r : r.querySelector('button,[role=button]');
        return button && button.tabIndex>=0 && !button.disabled && button.getBoundingClientRect().height>0;
      }), 'A rank must be a focusable control');
    }
    for (const period of ['recent','previous']) {
      const group=chart(period), first=group.locator('.gr-row').first(), top=topRecord(period);
      // The ranking is closed until asked for, so the leading sleeve must say the same thing.
      assert.equal(await group.isVisible(),false);
      assert.match(await shelfOf(period).locator('.gh-card-meta').first().innerText(),new RegExp('^No\\. 1 · '+top.plays+' plays?\\b'));
      await hit(ranking(period));
      await expectRow(first,top.album,top.plays);
      assert.equal(await first.locator('.gr-rank').innerText(),'1');
      assert.equal(await group.locator('[data-gr-mode="records"]').getAttribute('aria-pressed'),'true');
      assert(norm(await first.innerText()).includes(norm(top.artist)));
      await fit(group);
    }

    // The long-view sleeves shuffle. The numbers above them must still be ranked.
    for (const period of ['decade','ever']) {
      const group=chart(period);
      await hit(ranking(period));
      await group.waitFor({state:'visible'});
      await fit(group);
      const totals=(await group.locator('.gr-count').allInnerTexts()).map(t=>parseInt(t.replace(/,/g,''),10));
      assert(totals.length>3);
      assert(totals.every((n,i)=>n>0&&(!i||totals[i-1]>=n)),period+' must be ranked');
      await hit(ranking(period));await group.waitFor({state:'hidden'});
    }

    // Heavy rotation shows the real order, so its sleeves can also be on New in or Just bought.
    for (const period of ['recent','previous']) {
      const strip=await page.evaluate(p=>{
        const box=document.querySelector('.gh-rotation[data-period="'+p+'"]');
        const cards=[...box.closest('.gh-shelf').querySelectorAll('.gh-bin .gh-card[data-album]')].map(c=>({artist:c.dataset.artist,album:c.dataset.album,plays:Number(c.dataset.meta.match(/([\d,]+) plays?/)[1].replace(/,/g,''))}));
        return {cards,first:box.querySelector('.gr-name').firstChild.textContent};
      },period);
      assert.equal(norm(strip.cards[0].album),norm(topRecord(period).album),'The most played record must lead its sleeves: '+period);
      assert(strip.cards.every((c,i,all)=>!i||all[i-1].plays>=c.plays),period+' sleeves must run in play order');
      assert.equal(new Set(strip.cards.map(c=>norm(c.artist).split(',')[0])).size,strip.cards.length,'One sleeve per artist: '+period);
    }
    // Every other sleeve rack must remain unique.
    assert(await page.locator('#guest-hero .gh-shelf .gh-card[data-album]').count()>0,'The sleeve racks must load');
    const duplicate=await page.evaluate(()=>{
      const seen=new Set();
      for (const rack of document.querySelectorAll('#guest-hero .gh-shelf')) {
        if (rack.closest('.gh-rotation,#gh-rifle-results')) continue;
        if (rack.querySelector('.gh-rotation[data-period="recent"],.gh-rotation[data-period="previous"]')) continue;
        const artists=new Set();
        for (const c of rack.querySelectorAll('.gh-card[data-album]')) {
          const a=c.dataset.artist.trim().toLowerCase(), album=c.dataset.album.trim().toLowerCase();
          const who=a==='various artists' ? a+'|'+album : a.split(',')[0].trim();
          const key=a+'|'+album;
          if (seen.has(key) || artists.has(who)) return key;
          seen.add(key); artists.add(who);
        }
      }
      return '';
    });
    assert.equal(duplicate,'','Repeated sleeve or duplicate artist on a rack: '+duplicate);
    const first=rows.first();
    const all=ranking('recent');
    assert.equal(await all.getAttribute('aria-expanded'),'true');
    if (mobile) await hit(first);
    else await first.press('Space');
    assert.equal(await first.getAttribute('aria-expanded'),'true');
    await current.locator('.gr-songs:visible [data-wk-open="wiki"]').first().waitFor();
    await fit(current);
    const close=current.locator('[data-gr-close]');
    if (mobile) await hit(close);
    else {
      await close.press('Enter');
      assert(await first.evaluate(el=>el===document.activeElement),'Closing a breakdown must return focus to the row');
    }
    assert.equal(await first.getAttribute('aria-expanded'),'false');
    await search.waitFor({state:'visible'});
    assert((await search.getAttribute('aria-label'))?.length,'Search must have an accessible name');
    const more=current.locator('[data-gr-more]');
    const before=await rows.count();
    if (mobile) await hit(more);
    else await more.press('Enter');
    assert((await rows.count())>before,'Show more should reveal further results');
    if (!mobile) assert(await rows.nth(before).evaluate(el=>el===document.activeElement),'Show more must focus the first new row for keyboard users');
    await hit(all);
    await current.waitFor({state:'hidden'});
    assert.equal(await all.getAttribute('aria-expanded'),'false');
    await hit(all);
    assert.equal(await rows.count(),before);
    await fit(current);
    const openSparklmami=async key=>{
      if (key!=='records') await hit(mode(key));
      assert.equal(await mode(key).getAttribute('aria-pressed'),'true');
      if (!(await search.isVisible())) await hit(all);
      await search.fill('sparklmami');
      const row=key==='records' ? rows.filter({hasText:/in this body/i}).first() : rows.filter({hasText:/sparklmami/i}).first();
      await expectRow(row,key==='records'?pressing.al:pressing.a,sum(plays[key]));
      if (mobile) await hit(row);
      else {
        const trigger=await row.evaluate(r=>r.matches('button,[role=button]')) ? row : row.locator('button,[role=button]').first();
        await trigger.press('Enter');
      }
      const songs=current.locator('.gr-songs:visible');
      await songs.first().waitFor();
      const links=songs.locator('[data-wk-open="wiki"]');
      await links.first().waitFor();
      const ids=await links.evaluateAll(nodes=>nodes.map(n=>DATA[Number(n.dataset.idx)]?.sid));
      const expected=plays[key].filter(t=>count(t,'recent')>0).map(t=>t.sid);
      assert.equal(new Set(ids).size,ids.length,'Each song must appear once in the breakdown');
      assert.deepEqual(ids.slice().sort(),expected.sort(),key+' breakdown matches the counted songs');
      await fit(current);
      return links;
    };
    await openSparklmami('records');
    await hit(mode('tracks'));
    if (!(await search.isVisible())) await hit(all);
    await search.fill('grounded');
    const song=tracks.find(t=>byArtist(t,'Sparklmami') && norm(t.t)==='grounded');
    await expectRow(rows.filter({hasText:/sparklmami/i}).first(),song.t,count(song,'recent'));
    await search.fill('no-such-song-881971');
    assert.equal(await rows.count(),0);
    await search.fill('');
    const links=await openSparklmami('artists');
    const i=Number(await links.first().getAttribute('data-idx'));
    const target=await page.evaluate(i=>DATA[i].t,i);
    await hit(links.first());
    await page.locator('.wk-view.wk-wiki').waitFor({state:'visible'});
    assert((await page.locator('.wk-wiki').innerText()).includes(target));
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'Discover rotation, recent and previous, unique IDs, sleeve racks, modes, filters, wiki');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [webkit,chromium]){
    const browser=await engine.launch(engine===chromium ? {channel:'chrome',args:['--mute-audio']} : {});
    try { for(const width of [1419,390,320]) await check(browser,width); }
    finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
