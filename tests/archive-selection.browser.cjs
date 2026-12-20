const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(16000);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});


 const tools=async key=>{
   await click(el('.music-nav [data-wk-index]'));
   await click(el('.ax-entry [data-feat="'+key+'"]'));
 };
 const button=name=>p.getByRole('button',{name,exact:true}).first();
 const list=el('.ws-track'), dialog=el('#music-dialog[open]');
 await tools('go:browse:studio~Openers');
 await click(el('.ab-items h2 a').first());
 await list.first().waitFor();
 const started=await list.first().locator('.ws-name').innerText();
 await tools('saved');
 await click(button('Open The Selector'));
 await click(el('[data-preset="Brazilian Sunshine"]'));
 await click(button('Keep selection'));
 await click(button('Save on this device'));
 await dialog.getByText(/Kept on this device/).first().waitFor();
 await click(button('Back to saved selections'));
 const saved=dialog.locator('.mh-saved-row .mh-saved-item');
 await saved.first().waitFor();
 assert.match(await saved.first().innerText(),/Brazilian.*Sunshine.*25 tracks/i);
 await click(saved.first());
 await click(button('Open in Set studio'));
 await el('[data-ws="route"]').waitFor();
 assert.equal(await list.count(),1);
 assert.equal(await list.first().locator('.ws-name').innerText(),started);
 await click(el('[data-ws="route"]'));
 await list.nth(23).waitFor();
 assert.equal(await list.first().getAttribute('data-row'),'0');
 const count=await list.count();
 assert.ok(count>=25&&count<=26);
 assert.equal(await el('.ws-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
 await click(el('[data-ws="transfer"]'));
 await click(el('[data-ws="reveal"]'));
 await el('.rf-room.open').waitFor({state:'hidden'});
 await el('#set-builder.visible #set-body').waitFor();
 await p.waitForFunction(()=>!document.body.classList.contains('guest-focus'));
 assert.ok(await el('#set-tracks').isVisible());
 assert.equal(await p.evaluate(()=>djSet.length),count);
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'Saved selections, Selector, save and reopen, add after existing opener',count);
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
