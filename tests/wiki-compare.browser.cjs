// Offline check of the two-record picker and the existing suggested pairs.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),base='https://archive.test';
async function check(browser,width){
  const context=await browser.newContext({viewport:{width,height:880},hasTouch:width<700,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.message));
  const q=s=>page.locator(s);
  const click=el=>width<700?el.tap():el.click();
  try{
    await context.route('**/*',r=>{
      const u=new URL(r.request().url()),f=path.resolve(root,'.'+u.pathname);
      if(r.request().method()!=='GET'||u.origin!==base||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
      return r.fulfill({path:f});
    });
    const cold=width!==390;
    await page.goto(base+'/index.html'+(cold?'?view=records#room=browse:links':''),{waitUntil:'domcontentloaded'});
    if(!cold){
      await click(q('.music-nav [data-wk-index]'));
      await click(q('.ax-directory [data-feat="go:browse:links"]'));
    }
    const input=q('#cq-0'),target=q('#cq-1'),results=q('[data-cq-result]'),go=q('[data-cq-go]');
    await input.fill('Marvin Gaye I Want You');
    const a=results.filter({hasText:/I Want You.*Marvin Gaye/i}).first();
    await click(a);
    assert.ok(await go.isDisabled());
    await target.fill('Marcos Valle Feels So Good');
    await results.first().waitFor();
    await target.press('ArrowDown');
    await page.keyboard.press('Enter');
    const names=await q('[data-cq-edit] b').allTextContents();
    assert.equal(names.length,2);assert.match(names[1],/Feels So Good/i);
    assert.ok(await q('.ab-items article').count()>1);
    assert.ok(await q('.cq-chooser').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await click(go);
    await q('.cx-shell').waitFor();
    assert.equal(await q('.cx-stop').count(),2);
    await page.goBack();
    await go.waitFor();
    assert.deepEqual(await q('[data-cq-edit] b').allTextContents(),names);
    await click(q('[data-ab-label="Samples & versions"]'));
    assert.equal(await go.count(),0);
    await click(q('[data-ab-label="My links"]'));
    assert.deepEqual(await q('[data-cq-edit] b').allTextContents(),names);
    await click(q('[data-cq-edit="0"]'));
    await input.fill('nothingfoundhere1234567');
    await q('#cq-results [role=status]').waitFor();
    await input.press('Escape');
    assert.ok(await input.isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS',browser.browserType().name(),width,'choose two records, route, Back, tabs and empty search');
  }finally{await context.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try{await Promise.all([1360,320,390].map(w=>check(b,w)));}finally{await b.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
