// Exercise the real room controller, place evidence and Set studio in isolated contexts.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), origin='https://archive.test';
async function check(browser,width){
  const phone=width<700, errors=[], writes=[];
  const ctx=await browser.newContext({viewport:{width,height:880},hasTouch:phone,reducedMotion:'reduce'});
  try{
    const page=await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*',route=>{
      const r=route.request(), url=new URL(r.url()), f=path.resolve(root,'.'+url.pathname);
      if(r.method()!=='GET'){writes.push(url.pathname);return route.abort();}
      if(url.origin!==origin || !f.startsWith(root+path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile())return route.abort();
      return route.fulfill({path:f});
    });
    const loc=s=>page.locator(s), jump=el=>phone?el.tap():el.click();
    const hit=k=>jump(loc('[data-pu="'+k+'"]'));
    const number=loc('.pu-number span'), slider=loc('.pu-strip input');
    const tracks=()=>loc('.pu-panel').evaluateAll(rows=>rows.map(e=>e.dataset.sid));
    const fit=async()=>assert.deepEqual(await loc('.wk-parallel, .pu-panel, .pu-tools, .pu-place').evaluateAll(rows=>rows.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[]);
    const visit=arg=>page.goto(origin+'/index.html?view=records#room=parallel:'+arg,{waitUntil:'domcontentloaded'});
    const year=async expected=>assert.equal(await number.textContent(),String(expected));
    await visit('all');
    await year(1976);
    await fit();
    assert.equal((await tracks()).length,3);
    assert.equal(new Set(await tracks()).size,3);
    assert.ok(await loc('.pu-panel [data-wk-open=dig]').count());
    assert.ok(await loc('.pu-panel .rf-play').count());
    for(const a of await loc('.pu-credit a').all())assert.match(await a.getAttribute('href'),/^https:\/\//);
    if(phone){
      await hit('jump-1');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.place),'1');
    }
    await slider.focus();
    await slider.press('ArrowRight');
    await year(1977);
    assert.match(page.url(),/room=parallel:1977/);
    await hit('previous');
    await year(1976);
    await hit('decade-1980');
    await year(1980);
    await hit('next');
    await year(1981);
    await loc('.pu-number select').selectOption('1976');
    await hit('city');
    await hit('session');
    assert.ok(await loc('.pu-credit').count());
    for(const label of await loc('.pu-credit span').allTextContents())assert.match(label,/^(Track recorded|Album sessions)/);
    await fit();
    await hit('artist');
    await hit('country');
    const leader=loc('[data-place="0"]');
    await leader.selectOption('Brazil');
    assert.equal(await leader.inputValue(),'Brazil');
    const before=await tracks();
    await hit('next-0');
    assert.notEqual((await tracks())[0],before[0]);
    const picked=await tracks();
    await jump(loc('.pu-links [data-go=globe]').first());
    await loc('.wg-people h2').waitFor();
    assert.equal(await loc('.wg-people h2').innerText(),'Brazil');
    await page.goBack();
    await year(1976);
    assert.deepEqual(await tracks(),picked);
    await hit('first');
    assert.match(await loc('.pu-summary').innerText(),/first played in/);
    const fp=await number.textContent();
    for(const text of await loc('.pu-memory').allTextContents())assert.ok(text.includes(fp));
    assert.ok(+fp>=2012);
    await fit();
    await hit('release');
    await year(1976);
    await hit('surprise');
    assert.notEqual(await number.textContent(),'1976');
    await fit();
    await loc('.pu-number select').selectOption('1976');
    await hit('pick');
    assert.equal(await loc('.wk-bar [data-wk-count]').innerText(),'3');
    const defaultTracks=await tracks();
    await hit('shuffle');
    assert.notDeepEqual(await tracks(),defaultTracks);
    await loc('.pu-number select').selectOption('1977');
    await hit('previous');
    await hit('studio');
    await loc('.ws-summary').waitFor();
    assert.match(await loc('.ws-summary').innerText(),/3 tracks/);
    await visit('1976');
    await year(1976);
    const track=loc('.pu-title [data-go=track]').first();
    const ref=await track.getAttribute('data-v');
    await visit(ref);
    await year(1976);
    assert.equal(await track.getAttribute('data-v'),ref);
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    console.log('PASS',browser.browserType().name(),width,'Parallel Universes');
  }finally{await ctx.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try{await Promise.all([1360,320].map(width=>check(browser,width)));}
    finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
