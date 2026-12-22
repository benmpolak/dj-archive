const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(11000);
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
 await click(el('.fr-crates [data-feat="go:surf:all"]'));await el('.sf-head').waitFor();await fit();

 const rows=el('[data-sf-next]');
 assert.ok(await rows.count()>=2);
 const lead=()=>el('.sf-now h1').innerText();
 const start=await lead();
 await click(rows.first());await el('.sf-path').waitFor();await fit();
 const second=await lead();
 assert.equal(await el('.sf-stops button').count(),2);
 await click(rows.last());await el('.sf-path').waitFor();assert.equal(await el('.sf-stops button').count(),3);await fit();
 await p.goBack();await el('.sf-path').waitFor();
 assert.equal(await lead(),second);
 await click(el('.sf-path summary'));
 await click(el('[data-sf-back="0"]'));await el('.sf-now h1').filter({hasText:start}).waitFor();
 assert.equal(await el('.sf-path').count(),0);
 await p.goto(origin+'/index.html?view=records#room=playlist:'+encodeURIComponent('Soul & Disco revival'),{waitUntil:'domcontentloaded'});
 await el('.pw-ways').waitFor();
 const fits=async()=>assert.ok(await el('.pw-ways').evaluate(n=>n.clientWidth+1>=n.scrollWidth));
 await fits();
 assert.equal(await el('.pw-six button').count(),6);
 const first=await el('.pw-six button').first().getAttribute('data-idx');
 await click(el('[data-pw=next]'));assert.notEqual(await el('.pw-six button').first().getAttribute('data-idx'),first);
 await click(el('[data-pw=back]'));
 assert.equal(await el('.pw-six button').first().getAttribute('data-idx'),first);
 await click(el('[data-pw=expand]'));
 await el('.pw-ways li').nth(1).waitFor();
 await fits();
 await click(el('.rf-bars .pw-choice').first());await fits();
 await click(el('.rf-plmade .pw-choice').first());await fits();
 if(await el('[data-pwf=menu]').isVisible()){
   for(const value of ['years:0','shared:0','new'])await el('[data-pwf=menu]').selectOption(value);
 }else{
   await el('[data-pwf=years]').selectOption({index:1});await fits();
   await el('[data-pwf=shared]').selectOption({index:1});await fits();
   await click(el('[data-pw=new]'));
 }

 const original=await el('.pw-title strong').first().innerText();
 const field=el('.pw-find input');
 await field.fill('No matching song with this long name');
 assert.equal(await el('.pw-follow').count(),0);
 await field.fill(original);
 await el('.pw-follow').first().waitFor();
 const title=await el('.pw-title strong').first().innerText();
 await click(el('.pw-follow').first());await el('.sf-head').waitFor();await fit();
 assert.equal((await lead()).toLowerCase(),title.toLowerCase());
 if(await el('.sf-filter').isVisible())await el('.sf-filter').selectOption('list');
 else await click(el('[data-sf-direction=list]'));
 await fit();
 const firstPage=await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.sfNext));
 await click(el('.sf-options [data-sf=more]'));
 const secondPage=await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.sfNext));
 assert.ok(firstPage.every(index=>!secondPage.includes(index)),'No repeats when paging');
 await click(rows.first());await el('.sf-path').waitFor();
 assert.match(await el('.sf-incoming').innerText(),/Starting playlist/);
 const card=await el('.sf-title').first().boundingBox();
 assert.ok(card.y<705,'First recommendation visible at '+card.y);
 await click(el('.sf-path summary'));
 await click(el('[data-sf=set]'));await el('.ws-summary').waitFor();
 assert.match(await el('.ws-summary').innerText(),/2 tracks/);
 await p.goBack();await el('.sf-path').waitFor();
 await p.goBack();await el('.sf-head').waitFor();
 assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.sfNext)),secondPage);
 await click(el('.sf-manual summary'));
 await el('.sf-manual input').fill('Steely Dan');
 await click(el('[data-sf-manual]').first());
 await el('.sf-incoming').filter({hasText:'Your choice'}).waitFor();
 await p.goBack();await el('.sf-manual input').waitFor();
 assert.equal(await el('.sf-manual input').inputValue(),'Steely Dan');
 await p.goBack();await el('.pw-follow').first().waitFor();
 assert.equal(await field.inputValue(),original);
 await click(el('[data-pw=clear]'));
 assert.equal(await el('.pw-title strong').first().innerText(),original);
 assert.equal(await el('[data-pw=new]').getAttribute('aria-pressed'),'true');
 await click(el('[data-wp=open]'));await el('[data-wp-aim]').waitFor();
 const deliberate=await p.evaluate(()=>DATA.findIndex(t=>/^daft punk(;|$)/i.test(t.a)&&/^(one more time|around the world)$/i.test(t.t)));
 if(deliberate>=0){
   const expected=await p.evaluate(i=>DATA[i].t,deliberate);
   await p.evaluate(i=>window.RF.go('surf','i'+i),deliberate);
   await el('.sf-now h1').waitFor();
   assert.equal((await lead()).toLowerCase(),expected.toLowerCase());
   console.log('PASS',width,'Explicit track is never randomised',expected);
 }
 checkErrors();
 console.log('PASS',browser.browserType().name(),width,'surf, path, branch, large playlist, years, shared, tracks, set, Back and suggestions');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
