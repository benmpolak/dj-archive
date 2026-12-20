// Run on the assembled checkout. All requests, including artwork, stay offline.
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const root = path.resolve(__dirname,'..'), origin = 'https://archive.test';

async function check(browser, width) {
  const phone = width < 640, height = phone ? 844 : 817;
  const ctx = await browser.newContext({viewport:{width,height},hasTouch:phone,
    serviceWorkers:'block',reducedMotion:'reduce'});
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', e => errors.push(e.message));
  const loc = s => page.locator(s);
  const click = t => phone ? t.tap() : t.click();
  const open = async route => {
    await click(loc('.music-nav [data-wk-index]'));
    await click(loc('.ax-directory .ax-entry [data-feat="' + route + '"]'));
  };
  const onScreen = async (target, name) => {
    await target.waitFor();
    const rect = await target.boundingBox();
    assert.ok(rect.x >= -1 && rect.x + rect.width <= width + 1 &&
      rect.y >= 0 && rect.y + rect.height <= height + 1, name + ' clipped at ' + width);
    assert.ok(await target.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }), name + ' obscured');
    return rect;
  };
  try {
    await ctx.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      const file = path.resolve(root,'.' + url.pathname);
      if (req.method() !== 'GET' || url.origin !== origin || !file.startsWith(root+path.sep) ||
          !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(origin + '/index.html',{waitUntil:'domcontentloaded'});
    await open('go:remember:1');
    const first = loc('.rf-daylist .rf-dayt [data-go=track]').first();
    const rect = await onScreen(first,'First forgotten track');
    assert.match(await first.getAttribute('data-route-why'), /plays.*last played/);
    assert.equal(await loc('.rf-daynav [data-go=remember]').count(),0);
    assert.equal(await loc('.rf-daynav [data-go]').count(),4);
    assert.ok((await loc('.rf-daynav').boundingBox()).y > rect.y);
    await click(first);
    await page.waitForURL(/room=track:/);
    await click(loc('.rf-room-bar [data-nav=back]'));
    await first.waitFor();

    await open('go:drift:all');
    const jazz = loc('[data-drift-f=jazz]');
    await click(jazz);
    assert.equal(await jazz.getAttribute('aria-pressed'),'true');
    assert.match(await loc('.rf-dread').innerText(),/Jazz.*%.*%/);
    await click(loc('[data-drift-clear]'));
    assert.equal(await jazz.getAttribute('aria-pressed'),'false');
    const year = loc('.rf-dc[data-go=lyear]').last();
    if (phone) {
      await click(year.locator('.rf-dhit'));
      await loc('.rf-dtip:visible').waitFor();
    }
    await click(year.locator('.rf-dhit'));
    await page.waitForURL(/room=lyear:/);

    await open('stats');
    const tabs = loc('#stats-dash .sd-tab');
    await tabs.first().waitFor();
    assert.equal(await tabs.count(),5);
    for (const tab of await tabs.all()) await onScreen(tab,await tab.innerText());
    await click(loc('#stats-dash [data-st=timeline]'));
    await loc('#stats-dash .sd-section[data-tab=timeline]').first().waitFor();
    await click(loc('#stats-dash [data-st=listening]'));
    const track = loc('#toyList a').first();
    const row = await onScreen(track,'Monthly track');
    assert.ok(row.height >= (phone ? 44 : 38));
    assert.match(await track.getAttribute('href'),/^https:\/\/open\.spotify\.com\/track\//);
    await click(loc('#stats-dash .sd-close'));
    await loc('#stats-dash-overlay.visible').waitFor({state:'hidden'});

    await open('go:wall:all');
    const record = loc('[data-sw-win-open]');
    const button = await onScreen(record,'The record');
    if (phone) {
      await onScreen(loc('.rf-sw-primary span'),'Zoom hint');
      assert.ok(button.y < (await loc('.rf-sw-art').boundingBox()).y);
      assert.ok((await loc('.rf-sw-view input').boundingBox()).width >= 64);
    }
    await click(record);
    await loc('.rf-sw-window:visible').waitFor();
    await click(loc('[data-sw-win-close]'));
    await loc('.rf-sw-window:visible').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS',browser.browserType().name(),width,'history, drift, stats and wall');
  } finally { await ctx.close(); }
}
(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel:'chrome',args:['--mute-audio']} : {});
    try { for (const width of [390,1419]) await check(browser,width); }
    finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
