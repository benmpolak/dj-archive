// Real pointer, touch and keyboard checks. No account, media or remote requests.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';

async function check(engine) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome', args: ['--mute-audio'] } : {});
  try {
    for (const width of [1419, 390]) {
      const mobile = width < 700;
      const ctx = await browser.newContext({ viewport: { width, height: 817 }, hasTouch: mobile });
      const page = await ctx.newPage(), errors = [], writes = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(7500);
      await ctx.route('**/*', route => {
        const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + url.pathname);
        if (req.method() !== 'GET') { writes.push(req.method()); return route.abort(); }
        if (url.origin !== origin || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
        return route.fulfill({ path: file });
      });
      const tools = page.locator('.an-trigger'), modal = page.locator('#archive-tools-dialog');
      const field = modal.locator('input');
      const press = loc => mobile ? loc.tap() : loc.click();
      const tool = label => modal.getByRole('button', { name: label });
      const checkBar = async () => {
        for (const selector of ['.stats-bar', '.rf-ccrow']) {
          const bar = page.locator(selector);
          if (await bar.isVisible()) assert(await bar.evaluate(b => b.scrollWidth <= b.clientWidth + 1), selector + ' overflows');
        }
        assert(await tools.evaluate(b => {
          const r = b.getBoundingClientRect();
          return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }), 'Tools accessible at its visible centre');
      };
      await page.goto(origin + '/index.html?view=records', {waitUntil:'domcontentloaded'});
      await page.locator('#tbody .rf-name').first().waitFor();
      await tools.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkBar();
      const top = async () => (await page.locator('#table-wrap').boundingBox()).y;
      const initial = await top();
      await press(tools);
      await field.fill('nonexistent123');
      assert(await modal.locator('[role="status"]').isVisible());
      await field.fill('playlists');
      await field.press('ArrowDown');
      assert(await tool(/^Playlists/).evaluate(el => document.activeElement === el));
      await page.keyboard.press('Enter');
      await page.locator('.rf-room.open').waitFor();
      assert(!(await modal.isVisible()));
      assert((await page.locator('.rf-room.open').innerText()).toLowerCase().includes('playlists'));
      await press(page.locator('.rf-room .rf-home'));
      await page.locator('.rf-room').waitFor({state:'hidden'});
      await checkBar();
      assert(Math.abs(initial - await top()) < 2, 'List stays put when a page closes');

      await press(tools);
      await field.fill('last 60 days');
      await field.press('Enter');
      await modal.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(() => F.timeDays), 60);
      await press(tools);
      await press(tool(/^Last 60 days/));
      assert.equal(await page.evaluate(() => F.timeDays), null);
      await press(tools);
      await press(tool(/^Needs filing/));
      await press(tools);
      assert(await tool(/^Save to Spotify/).isVisible(), 'Save remains available for a filtered list');
      await press(tool(/^Needs filing/));
      assert.equal(await page.evaluate(() => F.quick), null);
      await press(tools);
      await field.press('Escape');
      assert(!(await modal.isVisible()));
      if (mobile) {
        const select = page.locator('.an-sort');
        await select.selectOption('artist');
        assert.equal(await page.evaluate(() => sorted_key), 'artist');
        await select.selectOption('reverse');
        assert.equal(await page.evaluate(() => sdir), -1);
        assert.equal(await select.inputValue(), 'artist');
      } else {
        const sort = page.locator('.sort-btn[data-s="artist"]');
        await sort.press('Enter');
        assert.equal(await sort.getAttribute('aria-pressed'), 'true');
        await page.locator('.cc-dismiss').click();
        await checkBar();
        await page.locator('.rf-cc-reopen').click();
      }
      for (const w of mobile ? [320, 375, 430, width] : [1024, 1280, 1536, width]) {
        await page.setViewportSize({ width:w, height:817 });
        await page.waitForFunction(() => {
          const t = document.querySelector('.an-trigger'), r = t.getBoundingClientRect();
          return t.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        });
        await checkBar();
      }
      await press(tools);
      await press(tool(/^Random mix/));
      await page.waitForFunction(() => djSet.length === 10);
      assert.deepEqual(errors, []);
      assert.deepEqual(writes, []);
      console.log('PASS', engine.name(), width, 'Tools, playlists, return, time filters, sort, toolbar widths, Random mix');
      await ctx.close();
    }
  } finally { await browser.close(); }
}
(async () => { for (const engine of [webkit, chromium]) await check(engine); })().catch(e => { console.error(e); process.exitCode = 1; });
