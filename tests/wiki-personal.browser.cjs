// Exercise wiki rooms from the top navigation using isolated, offline profiles.
const {webkit,chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..'), origin='https://archive.test';
async function check(browser,width) {
  const phone=width<800,ctx=await browser.newContext({viewport:{width,height:850},hasTouch:phone});
  const page=await ctx.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url()), file=path.resolve(root,'.'+url.pathname);
    requests.push(url.href);
    if(req.method()!=='GET'||url.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
    return route.fulfill({path:file});
  });
  const l=sel=>page.locator(sel).first();
  const tap=async sel=>phone?l(sel).tap():l(sel).click();
  const fit=async sel=>assert(await l(sel).evaluate(el=>el.scrollWidth<=el.clientWidth+1),sel+' horizontal overflow at '+width);
  const tab=async kind=>{
    if(!await l('.wk-bar nav').isVisible())await tap('.wk-more');
    await tap('.wk-bar [data-wk-open="'+kind+'"]');
  };
  try{
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    await tap('.music-nav [data-wk-index]');
    await tap('.ax-directory [data-feat="go:browse:wiki"]');
    await l('.ab-items h2').first().waitFor();
    await tap('.wk-more');
    await l('.wk-search input').fill('You Can Win');
    await page.locator('#wk-hits [data-wk-open="wiki"][data-idx="'+(await page.evaluate(()=>DATA.findIndex(t=>t.sid==='7k6phfGndOSCfL4TZRtLft')))+'"]').click();
    await l('.lr-intro').waitFor();
    await fit('.rf-room-body');
    await tap('.wk-more');
    await l('.wk-search input').fill('herbie hancock cantaloupe');
    assert.match(await l('#wk-hits button').innerText(),/Cantaloupe Island/);
    await l('.wk-search input').press('ArrowDown');
    await page.keyboard.press('Escape');
    await l('#wk-hits').waitFor({state:'hidden'});
    await tab('mine');
    await l('.wm-head').waitFor();
    assert.match(await l('.wm-head').innerText(),/You Can Win/);
    await tap('[data-m-sel="Wedding DJ set"]');
    assert.equal(await l('.wm-summary h2').textContent(),'Wedding DJ set');
    await tap('[data-m-pane=eras]');
    assert.equal(await l('.wm-summary h2').textContent(),'Finding the Sound');
    await tap('[data-m-pane=listening]');
    assert.match(await l('.wm-summary h2').textContent(),/Apr 2015/);
    assert(await page.locator('.wm-row').count());
    await tap('[data-m-pane=trips]');
    await fit('.rf-room-body');
    await tap('[data-m-rename]');
    await l('#wm-trip').fill('TestTrip42 <b>offline</b>');
    await tap('#wk-dialog .primary');
    assert.match(await l('.wm-summary h2').textContent(),/TestTrip42/);
    assert.equal(await page.locator('.wm-summary h2 b').count(),0);
    await tap('[data-m-pane=notes]');
    await l('.wm-find input').fill('Cantaloupe Island');
    await tap('.wm-find [data-m-note]');
    await l('#wk-note').fill('TestLink42 <i>text</i>');
    await tap('#wk-dialog .primary');
    assert.match(await l('.wm-why').innerText(),/TestLink42/);
    assert.equal(await page.locator('.wm-why i').count(),0);
    await page.reload({waitUntil:'domcontentloaded'});
    await tap('[data-m-pane=trips]');
    assert.match(await l('.wm-summary h2').textContent(),/TestTrip42/);
    await tap('[data-m-pane=notes]');
    assert.match(await l('.wm-why').innerText(),/TestLink42/);
    await tab('ear');
    await l('.we-deck').waitFor();
    await fit('.rf-room-body');
    assert.equal(await page.locator('.we-deck').count(),2);
    assert.match(await l('.we-case').innerText(),/Gwen McCrae/i);
    await tap('[data-we=star]');
    await l('.we-head select').selectOption('star');
    assert.equal(await page.locator('[data-we=show]').count(),1);
    await tap('[data-we=pick]');
    assert.equal(await l('[data-wk-count]').innerText(),'2');
    await tap('[data-wk-tray]');
    await tap('[data-wk-studio]');
    await l('.ws-grid').waitFor();
    assert.match(await l('.ws-summary').innerText(),/2 tracks/);
    await page.goBack();
    await l('.we-case').waitFor();
    await tap('.we-deck [data-go=track]');
    await l('.wk-doors').waitFor();
    await fit('.rf-room-body');
    await tap('.wk-doors [data-wk-open=links]');
    await l('.cx-shell').waitFor();
    assert.match(await l('.cx-shell').innerText(),/Bileo/i);
    await tap('.rf-x');
    await l('.rf-room.open').waitFor({state:'detached'});
    assert.equal(requests.some(x=>/TestLink42|TestTrip42/.test(x)),false);
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),width,'OK');
  }finally{await ctx.close();}
}
(async()=>{
  for(const engine of [webkit,chromium]){
    const browser=await engine.launch(engine===webkit?{}:{channel:'chrome',args:['--mute-audio']});
    try{for(const width of [1419,390,320])await check(browser,width);}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
