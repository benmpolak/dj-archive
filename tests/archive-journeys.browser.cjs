// Exercise actual pointer, keyboard and history behaviour without contacting external services.
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';

async function check(engine, width) {
  const phone = width < 900;
  const browser = await engine.launch(engine === chromium ? {channel:'chrome',args:['--mute-audio']} : {});
  try {
    const ctx = await browser.newContext({viewport:{width, height:817},hasTouch:phone, timezoneId:'Europe/London'});
    const page = await ctx.newPage(), errors = [], writes = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await ctx.route('**/*', route => {
      const request = route.request(), url = new URL(request.url()), file = path.resolve(root,'.'+url.pathname);
      if (request.method() !== 'GET') { writes.push(url.pathname); return route.abort(); }
      if (url.origin !== origin || !file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/index.html?view=records', {waitUntil:'domcontentloaded'});
    const search = page.locator(phone ? '#mobile-search' : '#search');
    const room = page.locator('.rf-room.open');
    const home = room.locator('.rf-home');
    const heading = room.locator('.rf-h h2,.rp-h h2');
    const row = page.locator('#tbody tr[data-i="326"]');
    await search.waitFor();
    await page.waitForFunction(()=>window.RF && !document.documentElement.classList.contains('rf-boot'));
    await page.evaluate(()=>loadMore());
    await row.locator('.rf-name').first().evaluate(e => e.scrollIntoView({block:'center'}));
    await page.waitForTimeout(350);
    const start = await row.boundingBox();
    await row.locator('.rf-name').first().click();
    await heading.waitFor();
    await home.click();
    await room.waitFor({state:'detached'});
    await page.waitForTimeout(550);
    const returned = await row.boundingBox();
    assert.ok(returned && Math.abs(returned.y-start.y) < 6, JSON.stringify({start,returned}));
    assert.equal(await row.evaluate(e=>e.classList.contains('rf-came')),true);
    await search.fill('whale talking');
    await page.locator('.rf-suggest:visible .rf-sg-i').filter({hasText:'Fashionable Whale'}).first().waitFor();
    await search.fill('fashionable whale');
    const result = page.locator('.rf-suggest:visible .rf-sg-i').filter({hasText:'Talking Drums'}).first();
    await result.waitFor();
    assert.equal(await result.locator('.rf-sg-k').innerText().then(v=>v.toLowerCase()),'track');
    await search.press('ArrowDown');
    assert.ok(await search.getAttribute('aria-activedescendant'));
    await search.press('Escape');
    assert.equal(await search.getAttribute('aria-expanded'),'false');
    assert.equal(await search.inputValue(),'fashionable whale');
    await search.press('ArrowDown');
    await search.press('Enter');
    await room.locator('button[data-go="jump"]').waitFor();
    assert.match(await heading.innerText(),/Fashionable Whale/i);
    await room.locator('.rf-h [data-go="record"]').first().click();
    await heading.filter({hasText:/Pier Pressure/i}).waitFor();
    await room.locator('[data-nav="back"]').click();
    await heading.filter({hasText:/Fashionable Whale/i}).waitFor();
    assert.equal(await room.locator('.rf-c.is-ahead').count(),1);
    await room.locator('[data-nav="fwd"]').click();
    await heading.filter({hasText:/Pier Pressure/i}).waitFor();
    await room.locator('[data-nav="back"]').click();
    await heading.filter({hasText:/Fashionable Whale/i}).waitFor();
    if (phone) {
      await room.locator('.rf-trailbtn').tap();
      await page.keyboard.press('Escape');
      assert.equal(await room.locator('.rf-trailbtn').getAttribute('aria-expanded'),'false');
      await room.locator('.rf-findbtn').tap();
      await page.keyboard.press('Escape');
      assert.equal(await room.locator('.rf-findbtn').getAttribute('aria-expanded'),'false');
    }
    await room.locator('button[data-go="jump"]').click();
    await room.waitFor({state:'detached'});
    await page.waitForTimeout(550);
    assert.match(await page.locator('#tbody tr.rf-sel .col-t').innerText(),/Fashionable Whale/i);
    await search.fill('Talking Drums');
    const artist = page.locator('.rf-suggest:visible .rf-sg-i').filter({hasText:/ArtistTalking Drums/i}).first();
    if (phone) await artist.tap(); else await artist.click();
    await heading.waitFor();
    await room.locator('[data-go="filter-artist"]').click();
    await room.waitFor({state:'detached'});
    await page.waitForTimeout(550);
    assert.equal((await search.inputValue()).toLowerCase(),'talking drums');
    assert.match(await page.locator('#tbody tr').first().innerText(), /Talking Drums/i);
    const discover = page.locator('.music-nav [href="index.html"]:not(.music-brand)');
    await discover.click();
    const launch = page.locator('.rf-launch-search');
    if (phone) await launch.tap(); else await launch.click();
    // Discover has one search box. Its last line carries the words into the full list.
    const front = page.locator('#gh-input');
    assert(await front.evaluate(el => document.activeElement === el), 'Discover opens its own search box');
    await front.fill('whale talking');
    await page.locator('#guest-hero .rf-suggest .rf-sg-i').filter({hasText:/Fashionable Whale/i}).first().waitFor();
    const list = page.locator('#guest-hero .rf-sg-f');
    if (phone) await list.tap(); else await list.click();
    await page.waitForFunction(() => /Fashionable Whale/i.test(document.querySelector('#tbody tr')?.innerText || ''));
    for (const q of ['whale talking', 'Talking Drums - Fashionable Whale', 'whale, talking drums']) {
      await search.fill(q);
      assert.match(await page.locator('#tbody tr').first().innerText(), /Fashionable Whale/i);
    }
    await search.press('Enter');
    if (!phone) {
      const filters = page.locator('.rf-side-toggle');
      await filters.click();
      assert.equal(await filters.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.locator('.sidebar').isVisible(), false);
      await filters.click();
      assert.equal(await page.locator('.sidebar').isVisible(), true);
      await discover.click();
      await page.keyboard.press('/');
      assert(await front.evaluate(el => document.activeElement === el), 'Slash from Discover');
    }
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',engine.name(),width,'deep-list return, search, track, record, trail and artist filtering');
  } finally { await browser.close(); }
}
(async()=>{let results=await Promise.allSettled([chromium,webkit].flatMap(engine=>[1419,390].map(width=>check(engine,width).catch(err=>{console.error(engine.name(),width,err.message);throw err}))));if(results.some(r=>r.status==='rejected'))process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
