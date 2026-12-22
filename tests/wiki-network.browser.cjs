// Local Music wiki regression. Isolated browser contexts, local resources.
const {chromium,webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';


async function check(browser,width) {
  const phone = width < 700;
  const ctx = await browser.newContext({viewport:{width,height:880}, hasTouch:phone, timezoneId:'Europe/London',reducedMotion:'reduce'});
  const page = await ctx.newPage(), errors = [], writes = [];
  page.setDefaultTimeout(13500);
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
    const net=page.locator('.wg-people');
    const subject=net.locator('h2');
    const search=net.locator('input');
    const hit=name=>click(net.locator('[data-net="'+name+'"]').first());
    const fit=async()=>assert.ok(await net.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Network overflow');
    await click(gl('br'));
    await click(page.locator('.wg-network-jump'));
    await fit();
    assert.equal(await subject.innerText(),'Rio de Janeiro');
    assert.match(await net.locator('.wn-lede').innerText(),/Marcos Valle|Azymuth|Gilberto/);
    await click(gl('countries'));
    await page.locator('#wc-country').waitFor();
    assert.ok(await page.locator('#wc-country option').count()>=120);
    assert.equal(await subject.innerText(),'Brazil');
    assert.ok(await net.locator('.wn-memory').isVisible());
    assert.match(await net.locator('.wn-memory').innerText(),/First logged/);
    await fit();
    const pickCountry=page.locator('.wc-find input');
    await pickCountry.fill('United Kingdom');
    await pickCountry.press('Enter');
    assert.equal(await subject.innerText(),'UK');
    await page.locator('#wc-town').selectOption('london|uk');
    assert.equal(await subject.innerText(),'London');
    await page.locator('.wg-map canvas').waitFor();
    await click(gl('countries'));
    await page.locator('#wc-country').selectOption('Brazil');
    await click(page.locator('[data-wc-town="rio de janeiro|brazil"]'));
    assert.equal(await subject.innerText(),'Rio de Janeiro');
    await click(page.locator('.wg-network-jump'));
    const before=await net.locator('.wn-node').allInnerTexts();
    await hit('next');
    assert.notDeepEqual(await net.locator('.wn-node').allInnerTexts(),before);
    await hit('prev');
    await search.fill('marcos valle');
    await search.press('Enter');
    assert.match(await net.locator('.wn-centre').innerText(),/Marcos Valle/i);
    assert.ok(await net.locator('.wn-lit').count()>0);
    assert.ok(await net.locator('.wn-row').filter({hasText:/Azymuth/}).count());
    const open=net.locator('.wn-open [data-go="artist"]');
    await click(open);
    const h=page.locator('.rf-room.open h2').first();
    await h.waitFor();
    assert.equal((await h.innerText()).trim(),'Marcos Valle');
    await page.goBack();
    await subject.waitFor();
    assert.equal(await subject.innerText(),'Rio de Janeiro');
    await hit('country');
    assert.equal(await subject.innerText(),'Brazil');
    await search.fill('arthur verocai');
    await hit('focus');
    assert.match(await net.locator('.wn-centre').innerText(),/Arthur Verocai/i);
    await fit();
    await hit('city');
    assert.equal(await subject.innerText(),'Rio de Janeiro');
    await click(gl('uk'));
    await hit('country');
    assert.equal(await subject.innerText(),'UK');
    await search.fill('unexpected <input> string');
    assert.equal(await net.locator('.wn-node').count(),0);
    assert.equal(await net.locator('input').count(),1);
    await hit('clear');
    await click(gl('area'));
    assert.ok(await page.locator('.wg-caveat').isVisible());
    assert.ok(await page.locator('.wg-source').count());
    await click(gl('session'));
    assert.equal(await page.locator('.wg-caveat').isVisible(),false);
    await click(gl('br'));
    await fit();
    await click(gl('both'));
    await hit('pick');
    assert.ok(+(await page.locator('.wk-shell [data-wk-count]').innerText())>=4);
    await hit('studio');
    await page.locator('.ws-summary').waitFor();
    assert.match(await page.locator('.ws-summary').innerText(),/[4-8] tracks/i);
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'network, artist page, return, search, places, picks and studio');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try { await Promise.all([1419,390,320].map(width=>check(browser,width))); }
    finally { await browser.close(); }
  }
})().catch(err=>{console.error(err);process.exitCode=1});
