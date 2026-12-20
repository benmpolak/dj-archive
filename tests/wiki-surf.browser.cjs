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
 await click(el('.gh-surf'));await el('.sf-head').waitFor();await fit();

 const rows=el('[data-sf-next]');
 assert.ok(await rows.count()>=2);
 const lead=()=>el('.sf-now h1').innerText();
 const start=await lead();
 await click(rows.first());await el('.sf-path').waitFor();await fit();
 const second=await lead();
 assert.equal(await el('.sf-path button').count(),2);
 await click(rows.last());await el('.sf-path button').nth(2).waitFor();await fit();
 await p.goBack();await el('.sf-path button').nth(1).waitFor();
 assert.equal(await lead(),second);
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

 const title=await el('.pw-title strong').first().innerText();
 await click(el('.pw-follow').first());await el('.sf-head').waitFor();await fit();
 assert.equal((await lead()).toLowerCase(),title.toLowerCase());
 await click(rows.first());await el('.sf-path').waitFor();
 await click(el('[data-sf=set]'));await el('.ws-summary').waitFor();
 assert.match(await el('.ws-summary').innerText(),/2 tracks/);
 await p.goBack();await el('.sf-path').waitFor();
 await p.goBack();await el('.sf-head').waitFor();
 await p.goBack();await el('.pw-ways li').nth(1).waitFor();
 assert.equal(await el('[data-pw=new]').getAttribute('aria-pressed'),'true');
 await click(el('[data-wp=open]'));await el('[data-wp-aim]').waitFor();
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
