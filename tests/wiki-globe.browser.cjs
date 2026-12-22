// Local Music wiki regression. Isolated browser contexts, local resources.
const {chromium,webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';


async function check(browser,width) {
  const phone = width < 700;
  const ctx = await browser.newContext({viewport:{width,height:880}, hasTouch:phone, timezoneId:'Europe/London',reducedMotion:'reduce'});
  const page = await ctx.newPage(), errors = [], writes = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => { errors.push(err.message); console.error(err.message); });
  try {
    await ctx.route('**/*', route => {
      const r = route.request(), u = new URL(r.url()), f = path.resolve(root,'.'+u.pathname);
      if (r.method() !== 'GET') { writes.push(u.pathname); return route.abort(); }
      if (u.origin !== origin || !f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return route.abort();
      return route.fulfill({path:f});
    });
    const click=el=>phone?el.tap():el.click();
    const gl=name=>page.locator('[data-gl="'+name+'"]');
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    await click(page.locator('.fr-ways [data-feat="go:place:places"]'));await click(page.locator('.pl-tools [data-feat="go:globe:all"]'));
    await page.locator('#wg-place').waitFor();
    const title=page.locator('.wg-place h2');
    const find=page.locator('.wg-filter input');
    const source=page.locator('.wg-song .wg-source');
    const line=page.locator('.wg-line [data-gl-hop]');
    const shell=page.locator('.wk-view.wk-globe');
    assert.ok(await shell.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await page.locator('#wg-place option').count()>850);
    assert.match(await page.locator('.wg-credit').innerText(),/1[1-7],\d{3} of 1[7-9],\d{3}/);
    await click(gl('uk'));
    assert.equal(await title.innerText(),'London');
    const net=page.locator('.wg-people'), picker=net.locator('[data-wg-country]');
    await click(page.locator('.wg-network-jump'));
    await click(gl('change'));
    assert.equal(await picker.inputValue(),'UK');
    await picker.selectOption('Brazil');
    assert.equal(await net.locator('.wn-head h2').innerText(),'Brazil');
    await net.locator('[data-wg-town]').selectOption('rio de janeiro|brazil');
    assert.equal(await net.locator('.wn-head h2').innerText(),'Rio de Janeiro');
    assert.equal(await gl('change').getAttribute('aria-expanded'),'false');
    await click(gl('change'));
    await picker.press('Escape');
    assert.equal(await gl('change').getAttribute('aria-expanded'),'false');
    await click(net.locator('.wg-follow [data-wk-open="surf"]'));
    await page.locator('.wk-view.wk-surf').waitFor();
    await page.goBack();
    await gl('map').waitFor();
    assert.equal(await net.locator('.wn-head h2').innerText(),'Rio de Janeiro');
    await click(gl('map'));
    await click(gl('uk'));
    await click(gl('closer'));
    await click(page.locator('[data-gl-near]').first());
    assert.notEqual(await title.innerText(),'London');
    await click(gl('artist'));
    await find.fill('sparklmami');
    await find.press('Enter');
    assert.equal(await title.innerText(),'Texas');
    assert.match(await source.first().innerText(),/Sparklmami.*Texas/);
    assert.match(await source.first().getAttribute('href'),/^https:\/\/tbaagency.com/);
    await click(gl('br'));
    assert.equal(await title.innerText(),'Rio de Janeiro');
    await click(gl('session'));
    await find.fill('Vila');
    await click(page.locator('[data-wg-find]').filter({hasText:/^Vila .*Rio de Janeiro/}).first());
    assert.match(await source.first().innerText(),/Album.*Vila/);
    assert.match(await source.first().getAttribute('href'),/bandcamp.com/);
    await click(gl('world'));
    await click(gl('both'));
    assert.equal(await line.count(),6);
    const nextTitle=await page.locator('.wg-line h3').nth(1).innerText();
    await click(line.nth(1));
    assert.equal(await page.locator('.wg-song h3').first().innerText(),nextTitle);
    const route=await line.allTextContents();
    await click(gl('another'));
    assert.notDeepEqual(await line.allTextContents(),route);
    await click(gl('toset'));
    assert.match(await page.locator('.ws-summary').innerText(),/6 tracks/i);
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'globe entry, geographic jumps, artist and session evidence, route and studio');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try { await Promise.all([1419,390].map(width=>check(browser,width))); }
    finally { await browser.close(); }
  }
})().catch(err=>{console.error(err);process.exitCode=1});
