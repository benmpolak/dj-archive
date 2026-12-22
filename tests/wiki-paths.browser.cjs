const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(19500);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});

 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const checkErrors=()=>assert.deepEqual(errors,[]);
 const panel=el('#ax-trail'),trail=el('.rf-trailbtn'),bar=el('.rf-room-bar');
 const stop=n=>panel.locator('li button[data-stop="'+n+'"]');
 const testName='Soul / branching <test>';
 const profile=()=>p.evaluate(()=>({draft:djSet.length}));
 const before=await profile();
 await click(el('.fr-ways [data-feat="go:place:playlists"]'));await click(el('.pl-tools [data-feat="go:browse:mine"]'));
 const menu=el('.db-filters input');
 await menu.fill('Soul & Disco revival');
 await click(el('.ab-items h2 a').filter({hasText:'Soul & Disco revival'}).first());
 await click(el('.rf-plmade .pw-choice').first());
 await el('.pw-ways li').first().waitFor();await click(el('[data-pw=next]'));
 const title=await el('.pw-title strong').first().innerText();
 await click(el('.pw-follow').first());await el('.sf-head').waitFor();
 await click(el('[data-sf-next]').first());await el('.sf-path').waitFor();
 const old=await el('.sf-now h1').innerText();
 await click(el('.sf-small [data-wk-open=dig]'));await el('.da-meta h2').waitFor();
 await click(trail);await panel.waitFor();assert.equal(await panel.locator('li').count(),6);
 await click(panel.locator('[data-keep]'));await panel.locator('input').fill(testName);
 await click(panel.locator('[data-path-save]'));assert.match(await panel.locator('.ap-status').innerText(),/Saved/);
 await click(stop(3));await el('.sf-head').waitFor();
 await click(el('.sf-small [data-wk-open=mine]'));await el('.wm-head').waitFor();
 await click(trail);await click(panel.locator('[data-library=forks]'));
 await click(panel.locator('[data-path-view]').first());assert.equal(await panel.locator('li').count(),6);
 await click(stop(4));await el('.sf-now h1').waitFor();
 assert.equal(await el('.sf-now h1').innerText(),old);
 await click(el('[data-path-dir="1"]'));await el('.da-meta h2').waitFor();
 await click(bar.locator('[data-nav=home]'));await el('[data-kept-home]').waitFor();
 await p.reload({waitUntil:'domcontentloaded'});await el('[data-recent-trail]').waitFor();
 await click(el('[data-kept-home]'));await panel.waitFor();
 assert.equal(await panel.locator('[data-path-view] strong').innerText(),testName);
 await click(panel.locator('[data-path-view]'));assert.equal(await panel.locator('li').count(),5);
 assert.ok(await panel.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 await click(stop(1));await el('.pw-ways li').first().waitFor();
 assert.equal(await el('.pw-title strong').first().innerText(),title);
 await click(el('[data-path-dir="1"]'));await el('.sf-head').waitFor();
 assert.equal((await el('.sf-now h1').innerText()).toLowerCase(),title.toLowerCase());
 await click(el('[data-path-inspect]'));await click(stop(4));await el('.da-meta h2').waitFor();
 await click(el('[data-path-inspect]'));await click(panel.locator('[data-path-set]'));await el('.ws-summary').waitFor();
 assert.match(await el('.ws-summary').innerText(),/2 tracks/);
 assert.deepEqual(await profile(),before);
 await click(bar.locator('[data-nav=home]'));await click(el('[data-kept-home]'));
 const remove=panel.locator('[data-path-remove]');await click(remove);await click(remove);
 await panel.locator('.ap-paths p').waitFor();await p.keyboard.press('Escape');
 assert.equal(await el('[data-kept-home]').count(),0);
 checkErrors();console.log("PASS",browser.browserType().name(),width,"branch, save, reopen, exact playlist, named path, studio and removal");
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
