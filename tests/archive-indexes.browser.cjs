// Run after assembly. Exercise the actual All tools links, including the two
// overlays that dismiss in place rather than creating a new room entry.
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';
const indexes = [
  ['playlists', 'playlist', 'Soul', 'Soul & Disco revival'],
  ['crates', 'crate', 'Jazz', 'Jazz'],
  ['labels', 'label', 'Blue Note', 'Blue Note'],
  ['records', 'sleeve', 'Marvin', 'I Want You (Deluxe Edition)'],
  ['walk', 'map', 'Marvin', 'Marvin Gaye']
];

async function check(browser, width) {
  const phone = width < 700;
  const ctx = await browser.newContext({
    viewport:{width, height:844}, hasTouch:phone, reducedMotion:'reduce', serviceWorkers:'block'
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(12000);
  const click = loc => phone ? loc.tap() : loc.click();
  const directory = page.locator('.ax-directory');
  const tools = directory.locator('.ax-entry [data-feat]');
  const toolSearch = directory.locator('.ax-find input');
  const room = page.locator('.rf-room.open');
  const back = room.locator('.rf-room-bar [data-nav="back"]');
  const search = room.locator('.rf-ix-q');
  const rows = room.locator('.rf-ix:visible');
  const count = async () => {
    const visible = await rows.count();
    const counter = await room.locator('.rf-ix-n').innerText();
    assert.equal(Number(counter.replace(/\D/g,'')), visible, 'Displayed total matches visible entries');
    return visible;
  };
  try {
    await ctx.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      const file = path.resolve(root, '.' + url.pathname);
      if (req.method() !== 'GET') errors.push('Unexpected ' + req.method() + ' ' + url.pathname);
      if (req.method() !== 'GET' || url.origin !== origin || !file.startsWith(root + path.sep) ||
          !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(origin + '/index.html', {waitUntil:'domcontentloaded'});
    await click(page.locator('.music-nav [data-wk-index]'));
    for (const [key, kind, query, title] of indexes) {
      const cat = key === 'walk' ? 'Connections' : 'Browse';
      const category = directory.locator('[data-ax-cat="' + cat + '"]');
      const tool = directory.locator('.ax-entry [data-feat="go:index:' + key + '"]');
      await toolSearch.fill('');
      await click(directory.locator('[data-ax-cat="All"]'));
      const groupSize = await tools.count();
      // The directory resets the category to All when typing. Exercise
      // category-only filtering on touch and text filtering on desktop.
      const term = phone ? '' : (await tool.locator('b').innerText()).trim();
      if (phone) await click(category); else await toolSearch.fill(term);
      const results = await tools.count();
      assert.ok(results > 0 && results < groupSize, key + ' directory narrowed');
      await click(tool);
      await search.waitFor();
      const total = await count();
      assert.ok(total > 1, key + ' opens a populated index');
      await search.fill(query);
      const matched = await count();
      assert.ok(matched > 0 && matched < total, key + ' index narrowed');
      const chosen = rows.filter({has:page.getByText(title,{exact:true})}).first();
      await click(chosen);
      if (kind === 'sleeve' || kind === 'map') {
        const sleeve = kind === 'sleeve';
        const panel = page.locator(sleeve ? '.rf-sn.on' : '.rf-walk.open');
        await panel.waitFor();
        const heading = panel.locator(sleeve ? 'h1' : '.rf-wnode.is-centre b');
        assert.equal((await heading.innerText()).trim(), title);
        await click(panel.locator(sleeve ? '.rf-sn-x' : '.rf-walk-x'));
        await panel.waitFor({state:'hidden'});
      } else {
        await page.waitForFunction(k => location.hash.includes('room=' + k + ':'), kind);
        await room.locator('.rf-h h2').filter({hasText:title}).first().waitFor();
        if (phone) await click(back); else await page.goBack();
      }
      await search.waitFor();
      assert.equal(await search.inputValue(), query, key + ' keeps index search');
      assert.equal(await count(), matched, key + ' keeps result count');
      assert.ok(await chosen.isVisible(), key + ' contains the same item');
      await click(back);
      await tool.waitFor();
      assert.equal(await directory.locator('[data-ax-cat][aria-pressed=true]').getAttribute('data-ax-cat'),
        phone ? cat : 'All', 'Restored category');
      assert.equal(await toolSearch.inputValue(), term, 'Restored directory search');
      assert.equal(await tools.count(), results, 'Restored directory count');
      assert.deepEqual(errors, []);
      console.log('PASS', browser.browserType().name(), width, key, matched, 'matches and return to filtered All tools');
    }
  } finally { await ctx.close(); }
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel:'chrome',args:['--mute-audio']} : {});
    try { await Promise.all([1419,390].map(width=>check(browser,width))); }
    finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
