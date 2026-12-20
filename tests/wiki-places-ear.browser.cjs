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
    const el=q=>page.locator(q),item=el('.ab-items h2 a').first(),search=el('.db-filters input');
    const tools=async key=>{
      await click(el('.music-nav [data-wk-index]'));
      await click(el('.ax-entry [data-feat="go:browse:'+key+'"]'));
      await item.waitFor();
    };
    const query=async term=>{await search.fill(term);await search.press('Enter');};
    const count=async which=>Number((await which.innerText()).match(/([\d,]+) tracks/)[1].replaceAll(',',''));
    await tools('globe~Cities & places');
    await query('Rio de Janeiro');
    const n=await count(el('.ab-items article p').first());
    assert.ok(n>0);
    await click(item);
    const basis=el('.wn-basis'),reason=el('.wn-evidence');
    await basis.waitFor();
    assert.equal(await count(basis.locator('p')),n);
    assert.equal(await gl('network').count(),1);
    const first=await reason.innerText();
    assert.ok(await el('.wn-lede [data-wk-open=wiki][data-route-why]').count());
    await click(basis.locator('[data-net=sessions]'));
    assert.equal(await basis.locator('[data-net=sessions]').getAttribute('aria-pressed'),'true');
    assert.notEqual(await reason.innerText(),first);
    await click(basis.locator('[data-net=origins]'));
    assert.equal(await reason.innerText(),first);
    await tools('ear');await click(item);
    const note=el('.we-listen');
    await note.waitFor();
    const bounds=await note.boundingBox(),text=await note.innerText();
    assert.ok(bounds.y>=0&&bounds.y+bounds.height<=880,JSON.stringify(bounds));
    assert.equal(await el('.we-deck[data-route-why]').count(),2);
    await click(el('[data-we=next]'));
    assert.notEqual(await note.innerText(),text);
    await tools('web~Studios');
    await query('Van Gelder');
    const names=(await el('.ab-items article p').first().innerText()).split(' · ').slice(-3);
    assert.equal(new Set(names).size,3);
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'city totals and evidence, pairing notes, studio samples');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try { for(const width of [1419,390])await check(browser,width); }
    finally { await browser.close(); }
  }
})().catch(err=>{console.error(err);process.exitCode=1});
