const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
  const ctx=await browser.newContext({viewport:{width,height:932},hasTouch:width<650,timezoneId:'Europe/London',serviceWorkers:'block',reducedMotion:'reduce'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
  p.setDefaultTimeout(10000);
  const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
  const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'content fits');
  try{
    await ctx.route('**/*',r=>{
      const req=r.request(),u=new URL(req.url()),f=path.resolve(root,'.'+u.pathname);
      if(req.method()!=='GET'||u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
      return r.fulfill({path:f});
    });
    await p.goto(origin+'/index.html?view=records#room=web:all',{waitUntil:'domcontentloaded'});
    const song=el('.ww-lead [data-go=web]').filter({hasText:'I Want You'}).first();
    await song.waitFor();
    assert.match(await song.getAttribute('data-route-why'),/Leon Ware/);
    await click(song);
    await el('.ww-hub.ww-record').waitFor();
    assert.match(await el('.ww-lead p').innerText(),/Leon Ware.*I Want You.*Feels So Good/);
    assert.ok(await el('.ww-selected [data-person="leon ware"]').count());
    await fit();
    await p.goBack();await el('.ww-hub.ww-person').waitFor();
    await click(el('[data-nw-mode=songs]'));
    assert.ok(await el('.nw-guide').evaluate(e=>e.nextElementSibling.classList.contains('nw-chain')));
    const sample=el('.nw-chain .nw-open').first();
    const checkSong=async()=>{
      assert.match(await el('.nw-origin').innerText(),/Daylight[\s\S]*Bonita Applebum/i);
      await fit();await p.goBack();await sample.waitFor();
    };
    await click(sample);await el('.ww-hub').waitFor();
    await click(el('.nw-origin [data-go=links]'));
    assert.match(await el('.cx-bridge[data-kind=song] .cx-proof').first().innerText(),/sampled by/i);
    await p.goBack();await el('.ww-hub').waitFor();await checkSong();
    await click(el('.nw-chain .rt-cover').first());await el('.rt-pair').waitFor();await checkSong();
    await click(el('[data-nw-mode=mine]'));
    const listNames=()=>el('[data-nw-list]').evaluateAll(nodes=>nodes.map(x=>x.selectedOptions[0].textContent.replace(/ \(\d+\)$/,'')));
    const names=await listNames();
    assert.equal(names.length,2);
    const labels=()=>el('.cx-list-name').allTextContents();
    await click(el('.nw-cards [data-go=links]').first());
    await el('.cx-pair').waitFor();
    assert.deepEqual(await labels(),['From · '+names[0],'To · '+names[1]]);
    await fit();
    await click(el('.cx-swap'));await el('.cx-list-name').first().filter({hasText:names[1]}).waitFor();
    assert.deepEqual(await labels(),['From · '+names[1],'To · '+names[0]]);
    await p.goBack();await el('.cx-list-name').first().filter({hasText:names[0]}).waitFor();
    await p.goBack();await el('[data-nw-list=From]').waitFor();
    assert.deepEqual(await listNames(),names);
    await p.goto(origin+'/index.html?view=records&bands=1#room=browse:web~Bands%20%26%20aliases',{waitUntil:'domcontentloaded'});
    await el('.db-filters input').fill('Cleo Sol');
    await click(el('.ab-items h2 > *').filter({hasText:'Cleo Sol · SAULT'}).first());
    assert.match(await el('.nw-content h2').first().innerText(),/Cleo Sol · SAULT/);
    const family=el('[data-nw-act="Cleo Sol|SAULT"]').first();
    assert.match(await family.getAttribute('data-route-why'),/member of/i);
    await click(family.locator('h3 .nw-open').first());
    assert.match(await el('.nw-origin').innerText(),/Cleo Sol.*member of.*SAULT/i);
    await fit();
    await p.goBack();await family.waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS',browser.browserType().name(),width,'credit, song, playlist pair, artist relationship and return');
  }finally{await ctx.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try{await check(browser,engine===chromium?1366:390);}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
