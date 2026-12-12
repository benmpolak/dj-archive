// Offline checks against the built archive. Run with Node and Playwright.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';

async function check(engine,width) {
  const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
  try {
    const ctx=await browser.newContext({viewport:{width,height:844},timezoneId:'Europe/London',hasTouch:width<700});
    const page=await ctx.newPage(),errors=[],writes=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    await ctx.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+url.pathname);
      if(request.method()!=='GET'){writes.push(url.pathname);return route.abort()}
      if(url.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/index.html?view=records#q=larry%20mizell',{waitUntil:'domcontentloaded'});
    const credited=page.locator('#tbody tr.rf-credrow');
    await credited.first().waitFor({state:'attached'});
    const count=await page.evaluate(()=>filtered.length);
    await page.locator('.rf-active .is-cred').evaluate(el=>el.click());
    assert.equal(await credited.count(),0);
    assert.ok(await page.evaluate(()=>filtered.length)<count);
    await page.locator('.rf-active .is-add').evaluate(el=>el.click());
    await credited.first().waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>filtered.length),count);
    const result=await page.evaluate(()=>{
      const original=window.rows;
      let paints=0;
      window.rows=function(...args){paints++;return original.apply(this,args)};
      F.search='larry mizell';applyFilters();
      window.rows=original;
      F.search='sergio mendes';applyFilters();
      const accent=filtered.some(t=>/sérgio mendes/i.test(t.a));
      F.search='zznonexistent789';applyFilters();
      const zero=filtered.length===0&&document.querySelector('#s-bpm').textContent==='—';
      const cursor=page;loadMore();loadMore();
      const stable=cursor===page;
      const key='100% live, "in session"';
      const list=['cr','vb','dec','g','tag','era','sg'].map(p=>p+'='+encodeURIComponent(key)).join('&');
      readState('#q=%ZZ&days=%22&'+list);
      const roundTrip=[F.crates,F.vibes,F.decades,F.genres,F.tags,F.eras,F.subgenres].every(s=>s.has(key)&&s.size===1);
      return {paints,accent,zero,stable,roundTrip};
    });
    assert.deepEqual(result,{paints:1,accent:true,zero:true,stable:true,roundTrip:true});
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
    console.log('PASS',engine.name(),width,'bookmarked credits, accents, render count, empty results, filter links');
  } finally {await browser.close()}
}
(async()=>{for(const engine of [chromium,webkit])for(const width of [390,1280])await check(engine,width)})().catch(e=>{console.error(e);process.exitCode=1});
