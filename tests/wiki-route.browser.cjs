const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(21000);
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
 const bar=el('.rf-room-bar'),trail=el('.rf-trailbtn'),panel=el('#ax-trail');
 const menu=el('.db-filters input'),rbody=el('.rf-room-body');
 const inside=async loc=>{
   const out=await loc.evaluate(e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.right),innerWidth,e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))];});
   assert.ok(out[0]>=0&&out[1]<=width+1&&out[3],JSON.stringify(out));
 };
 await click(el('.fr-ways [data-feat="go:place:playlists"]'));await click(el('.pl-tools [data-feat="go:browse:mine"]'));await menu.fill('Soul & Disco revival');
 await el('.ab-items h2').filter({hasText:'Soul & Disco revival'}).first().waitFor();
 await click(el('.ab-items h2 a').filter({hasText:'Soul & Disco revival'}).first());
 await el('.pw-ways').waitFor();
 const sections=el(width<769?'.ax-location select':'.rf-crumbs select');
 await sections.waitFor();
 await sections.selectOption({label:'When you filled it'});
 await el('.rf-bars').first().waitFor();
 assert.ok(await rbody.evaluate(e=>e.scrollTop>0));
 await sections.selectOption('top');
 await click(el('.ax-choose summary'));await el('.ax-actions [data-wk-open=surf]').waitFor();
 await el('.ax-choose select').selectOption({index:5});
 assert.equal(await el('.ax-actions [data-wk-open=surf]').getAttribute('data-idx'),await el('.ax-choose select').inputValue());
 await click(el('.ax-choose summary'));
 await click(el('.rf-plmade .pw-choice').first());await el('.pw-ways li').first().waitFor();
 await click(el('[data-pw=next]'));await el('.pw-follow').first().scrollIntoViewIfNeeded();
 const title=await el('.pw-title strong').first().innerText();
 const saved=await rbody.evaluate(e=>e.scrollTop);
 await click(el('.pw-follow').first());await el('.sf-head').waitFor();
 await click(el('[data-sf-next]').first());await el('.sf-path').waitFor();
 await click(el('.sf-small [data-wk-open=dig]'));await el('.da-meta').waitFor();await fit();
 await inside(trail);await inside(bar.locator('[data-nav=home]'));
 const originLink=el(width<769?'.ax-location button':'.rf-crumbs .ax-origin');
 await inside(originLink);
 assert.match(await originLink.innerText(),/Soul & Disco revival/);
 await click(originLink);await el('.pw-ways li').first().waitFor();
 assert.equal(await el('.pw-title strong').first().innerText(),title);
 assert.ok(Math.abs(saved-(await rbody.evaluate(e=>e.scrollTop)))<5);
 await click(trail);await click(panel.locator('li [data-stop="5"]'));await el('.da-meta').waitFor();
 await click(trail);await panel.waitFor();assert.equal(await panel.locator('li').count(),6);
 assert.match(await panel.locator('[aria-current=step]').innerText(),/Archaeology/i);
 assert.match(await panel.locator('.ax-anchor').innerText(),/Soul & Disco revival/);
 assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
 await click(panel.locator('.ax-anchor'));await el('.pw-ways li').first().waitFor();
 assert.equal(await el('.pw-title strong').first().innerText(),title);
 const restored=await rbody.evaluate(e=>e.scrollTop);
 assert.ok(Math.abs(restored-saved)<5,'Playlist '+saved+' → '+restored);
 await inside(trail);await inside(bar.locator('[data-nav=fwd]'));await inside(bar.locator('.rf-x'));
 await click(trail);await click(panel.locator('li [data-stop="5"]'));await el('.da-meta').waitFor();
 await click(trail);await click(panel.locator('li [data-stop="1"]'));await menu.waitFor();
 assert.equal(await menu.inputValue(),'Soul & Disco revival');
 await click(bar.locator('[data-nav=fwd]'));await el('.pw-ways li').first().waitFor();
 await click(bar.locator('[data-nav=home]'));await el('[data-recent-trail]').waitFor();
 await click(el('[data-recent-trail]'));await panel.waitFor();
 await click(panel.locator('li [data-stop="1"]'));await el('.pw-ways li').first().waitFor();
 assert.equal(await el('.pw-title strong').first().innerText(),title);
 await click(trail);await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
 assert.equal(await trail.getAttribute('aria-expanded'),'false');
 for(const name of ['Leon Ware','Marvin Gaye','Leon Ware']){
   await p.evaluate(name=>window.RF.go('artist',name),name);
   await el('.rf-h h2').filter({hasText:name}).waitFor();
 }
 await click(bar.locator('[data-nav=back]'));await el('.rf-h h2').filter({hasText:'Marvin Gaye'}).waitFor();
 checkErrors();console.log("PASS",browser.browserType().name(),width,"playlist, linked tracks, credits, six stops, return, forward and reopen");
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
