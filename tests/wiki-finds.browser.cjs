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
    const goto=()=>page.goto(origin+'/index.html?view=records#room=finds:'+sid,{waitUntil:'domcontentloaded'});
    const room=page.locator('.wk-view.wk-finds');
    const click=el=>phone?el.tap():el.click();
    const edit=room.locator('.wf-head [data-wf-edit]');
    const dialog=page.locator('dialog.wk-finds');
    const cards=room.locator('.wf-card');
    const select=(key,value)=>room.locator('[data-wf-filter="'+key+'"]').selectOption(value);
    await goto();
    await edit.waitFor();
    assert.equal(await cards.count(),6);
    assert.ok(await room.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.evaluate(()=>{window.playPreview=()=>{};});
    await click(room.locator('.wf-tools [data-q]'));
    assert.ok(await page.evaluate(()=>RF.queue().list.length>0));
    await click(room.locator('[data-wf-collect]'));
    assert.equal(await page.locator('.wk-shell [data-wk-count]').innerText(),'6');
    for(const type of ['First play','On a playlist','On vinyl','Played years later']){
      await select('type',type);
      assert.equal(await cards.count(),6);
      const clue=await cards.first().locator('.wf-facts').innerText();
      assert.ok(clue.includes({'First play':'First Spotify play','On a playlist':'On ','On vinyl':'On vinyl','Played years later':'Played again'}[type]));
    }
    await click(edit);
    await dialog.locator('select').selectOption('Radio');
    await dialog.locator('input').fill('Test <station>');
    await dialog.locator('textarea').fill('First note <img src=x>');
    await click(dialog.locator('.primary'));
    await page.reload({waitUntil:'domcontentloaded'});
    await edit.waitFor();
    assert.match(await room.locator('.wf-head blockquote').innerText(),/First note <img src=x>/);
    assert.equal(await room.locator('blockquote img').count(),0);
    await select('place','Test <station>');
    await select('via','Radio');
    assert.equal(await cards.count(),1);
    await click(edit);
    await dialog.locator('textarea').fill('An edit');
    await click(dialog.locator('.primary'));
    assert.match(await cards.first().innerText(),/An edit/);
    await click(edit);
    const remove=dialog.locator('[data-wf-delete]');
    await click(remove);await click(remove);
    await select('type','My stories');
    assert.equal(await cards.count(),0);
    await click(room.locator('[data-wf-clear]'));
    assert.equal(await cards.count(),6);
    assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'Finds stories, filters, persistence, playback and picks');
  } finally { await ctx.close(); }
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try { await Promise.all([1419,390].map(width=>check(browser,width))); }
    finally { await browser.close(); }
  }
})().catch(err=>{console.error(err);process.exitCode=1});
