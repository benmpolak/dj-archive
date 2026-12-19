// Local Music wiki regression. Isolated browser contexts, local resources and a playback spy.
const {chromium,webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), origin = 'https://archive.test';
const sid = '7k6phfGndOSCfL4TZRtLft';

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
    await page.goto(origin+'/index.html?view=records#room=wiki:'+sid, {waitUntil:'domcontentloaded'});
    const room = page.locator('.wk-wiki .lr');
    const tab = key => room.locator('[data-lr-key="'+key+'"]');
    const cards = room.locator('.lr-card');
    const first = cards.first();
    const ids = () => cards.evaluateAll(els=>els.map(el=>+el.dataset.lrTrack));
    const click = item => phone ? item.tap() : item.click();
    await first.waitFor();
    assert.equal(await room.locator('.lr-intro h2').innerText(),'You Can Win');
    assert.equal(await cards.count(),5);
    assert.equal(await room.locator('.lr-tag').count(),5);
    const initial = await ids();
    assert.equal(new Set(initial).size,5);
    assert.equal(await room.locator('.lr-card .lr-sleeve').count(),5);
    assert.ok(await room.evaluate(el => el.scrollWidth <= el.clientWidth+1));
    assert.ok(await first.locator('.lr-summary').evaluate(el=>el.getBoundingClientRect().width > 130));
    assert.ok(await first.locator('.lr-connect').evaluate(el => {
      const b=el.getBoundingClientRect(),a=el.parentNode.querySelector('.lr-pair').getBoundingClientRect();
      return b.bottom<=a.top || b.top>=a.bottom || b.right<=a.left || b.left>=a.right;
    }));
    // The queue is real. No Spotify calls, user sessions or outgoing writes.
    await page.evaluate(()=> { window.playPreview = () => {}; });
    await click(first.locator('[data-lr="pair"]'));
    assert.deepEqual(await page.evaluate(()=>RF.queue().list),[sid, await page.evaluate(i=>DATA[i].sid,initial[0])]);
    await click(room.locator('[data-lr="collect"]'));
    assert.equal(await page.locator('.wk-shell [data-wk-count]').innerText(),'5');
    await click(room.locator('[data-lr="next"]'));
    assert.ok((await ids()).every(i=>!initial.includes(i)));
    await click(tab('history'));
    assert.ok(await cards.count()>0);
    assert.ok(await room.locator('.lr-lists [data-go="playlist"]').count()>0);
    await click(tab('label'));
    assert.ok(await first.locator('[data-go="label"]').isVisible());
    await click(tab('vinyl'));
    assert.ok(await page.evaluate(list=>list.every(i=>DATA[i].vy),await ids()));
    await click(tab('tempo'));
    assert.ok(await page.evaluate(({list,sid})=>list.every(i=>Math.abs(DATA.find(t=>t.sid===sid).tp-DATA[i].tp)<3.01),{list:await ids(),sid}));
    await click(tab('replay'));
    assert.ok(await page.evaluate(list=>{
      const last=DATA.reduce((v,t)=>Math.max(v,+t.lp||0),0);
      return list.every(i=>DATA[i].pc>=3 && DATA[i].lp>0 && DATA[i].lp<=last-400);
    },await ids()));
    await click(first.locator('[data-lr="connect"]'));
    await page.locator('#wk-note').fill('Saved test link <img src=x>');
    await click(page.locator('#wk-dialog form button.primary'));
    await click(tab('saved'));
    assert.equal(await cards.count(),1);
    assert.match(await first.innerText(),/Saved test link <img src=x>/);
    assert.equal(await first.locator('img[src="x"]').count(),0);
    const pair = (await ids())[0];
    const target = await page.evaluate(i=>DATA[i].t,pair);
    await click(first.locator('[data-wk-open="wiki"]'));
    await room.locator('.lr-intro h2').filter({hasText:target}).waitFor();
    await click(tab('saved'));
    assert.match(await first.innerText(),/You Can Win/i);
    await click(page.locator('.rf-room-bar [data-nav="back"]'));
    await room.locator('.lr-intro h2').filter({hasText:'You Can Win'}).waitFor();
    assert.equal(await tab('saved').getAttribute('aria-pressed'),'true');
    await click(room.locator('[data-lr="surprise"]'));
    await page.waitForFunction(()=>document.querySelector('.lr-intro h2')?.innerText && !document.querySelector('.lr-intro h2').innerText.includes('You Can Win'));
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'wiki directions, play pair, picks, custom links, dig, back and surprise');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try { await Promise.all([1419,390].map(width=>check(browser,width))); }
    finally { await browser.close(); }
  }
})().catch(err=>{console.error(err);process.exitCode=1});
