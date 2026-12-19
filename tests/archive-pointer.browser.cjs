// Run offline. Use pointer coordinates from the visible text, never element.click().
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';

async function check(engine, width) {
  const browser = await engine.launch(engine === chromium ? {channel: 'chrome', args: ['--mute-audio']} : {});
  try {
    const ctx = await browser.newContext({viewport: {width, height: 817}, deviceScaleFactor: 2});
    await ctx.route('**/*', route => {
      const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + url.pathname);
      if (req.method() !== 'GET' || url.origin !== origin || !file.startsWith(root + path.sep) ||
          !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
      return route.fulfill({path: file});
    });
    const p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(6000);
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => {
      window.badScrolls = [];
      const scroll = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (...args) {
        if (this.matches('.main-area') && args[0]?.behavior === 'smooth')
          badScrolls.push(document.body.className);
        return scroll.apply(this, args);
      };
    });
    await p.goto(origin + '/index.html?view=records', {waitUntil:'domcontentloaded'});
    await p.locator('#tbody .rf-name').first().waitFor();
    const discover = p.locator('.music-nav [href="index.html"]:not(.music-brand)');
    const archive = p.locator('.music-nav [href="?view=records"]');
    for (const i of [9, 1]) {
      await discover.click();
      await p.locator('body.guest-focus').waitFor();
      if (i === 1) await p.evaluate(() => window.scrollTo(0, 560));
      await archive.click();
      await p.locator('body.rf:not(.guest-focus)').waitFor();
      await p.waitForTimeout(500);
      assert.deepEqual(await p.evaluate(() => badScrolls), [], 'no second scroll across view switches');
      assert.equal(await p.evaluate(() => window.scrollY), 0, 'list viewport starts at the top');
      const artist = p.locator('#tbody tr[data-i="' + i + '"] .rf-name').first();
      const name = (await artist.innerText()).trim(), r = await artist.boundingBox();
      const x = r.x + Math.min(24,r.width/2), y = r.y + r.height/2;
      assert.ok(y > 0 && y < 817, name + ' visible');
      await p.mouse.move(x,y);
      await p.waitForFunction(i => document.querySelector('#tbody tr:hover')?.dataset.i === String(i), i);
      await p.mouse.click(x,y);
      await p.locator('.rf-room.open h2').first().waitFor();
      assert.equal((await p.locator('.rf-room.open h2').first().innerText()).trim(), name);
      await p.locator('.rf-room.open .rf-home').click();
      await p.locator('.rf-room.open').waitFor({state:'detached'});
      await p.waitForTimeout(250);
    }
    const panel = p.locator('#track-popover');
    const added = p.locator('#tbody tr[data-i="3"] .col-da');
    await added.click();
    await panel.waitFor();
    await p.locator('#table-wrap th.col-a').click();
    assert.equal(await panel.isVisible(), false, 'header sort closes the previous track panel');
    await p.locator('#tbody tr[data-i="6"] .col-da').click();
    await panel.waitFor();
    await p.locator('#tbody tr[data-i="1"] .rf-name').first().click();
    await p.locator('.rf-room.open').waitFor();
    assert.equal(await panel.isVisible(), false, 'following an artist closes the previous track panel');
    assert.deepEqual(errors, []);
    console.log('PASS', engine.name(), width, 'Discover to Full archive, pointer on two artists and back');
  } finally {await browser.close()}
}
(async () => {for (const engine of [webkit,chromium]) for (const width of [1419,1080]) await check(engine,width)})()
.catch(e => {console.error(e); process.exitCode=1});
