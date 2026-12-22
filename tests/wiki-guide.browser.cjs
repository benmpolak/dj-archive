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
 await click(el('.fr-ways [data-feat="go:contents:all"]'));await click(el('.ax-directory header [data-feat="go:guide:all"]'));
 await el('.ag-start').waitFor();await fit();
 const sizes=[4,3,3,3,3];
 for(const [w,count] of sizes.entries()){
   await click(el('[data-ag-choose="'+w+'"]'));await fit();
   assert.equal(await el('.ag-feature li').count(),count);
   await click(el('.ag-start'));
   for(let n=1;n<=count;n++){
     await el('.ag-coach small').filter({hasText:n+' of '+count}).waitFor();
     checkErrors();
     if(w===1&&n===1)await el('.wp-shelf').waitFor();
     else await fit();
     if(w===0&&n===2)assert.match(await el('.da-lead').innerText(),/Leon Ware/);
     await click(el('[data-ag-next]'));
   }
   await el('.ag-start').waitFor();
 }
 await click(el('[data-ag-choose="0"]'));await click(el('.ag-start'));
 await click(el('[data-ag-close]'));assert.equal(await el('.ag-coach').count(),0);
 const featured=el('.db-feature h2');
 assert.match(await featured.innerText(),/Leon Ware/);await click(el('[data-db-next]'));
 assert.doesNotMatch(await featured.innerText(),/Leon Ware/);
 for(const b of await el('[data-db-tab]').all()){
   await click(b);await el('.db-list article').first().waitFor();await fit();
 }
 await click(el('[data-db-tab=Writers]'));
 const lens=el('[data-db=Collection]');
 for(const label of ['On vinyl','Last 12 months','All records']){
   await lens.selectOption({label});await el('.db-person').first().waitFor();await fit();
 }
 const filter=el('.wk-view .db-filters input');
 await filter.fill('Leon Ware');await filter.press('Enter');
 await click(el('.db-person h3 a').filter({hasText:'Leon Ware'}).first());
 await el('.da-lead').waitFor();
 await p.goBack();await el('.db-index').waitFor();
 assert.equal(await filter.inputValue(),'Leon Ware');
 assert.equal(await el('[data-db-tab=Writers]').getAttribute('aria-pressed'),'true');
 for(const k of ['wiki','mine','web','links','ear','finds','globe','parallel','studio']){
   await click(el('.wk-more'));
   await click(el('[data-list-tab="'+k+'"]'));
   await el('.ab-items h2').first().waitFor();await fit();
   const first=el('[data-ab-label]').first();
   for(const b of await el('[data-ab-label]').all()){
     await click(b);await fit();checkErrors();
     if(!['My picks','My stories','Favourites','My links'].includes(await b.innerText()))
       assert.ok(await el('.ab-items h2').count(),k+' / '+await b.innerText());
   }
   await click(first);
   const name=await first.innerText();
   const chosen=await el('.ab-items h2').first().innerText();
   await click(el('.ab-items h2').first().locator('button,a'));
   await el('.ab-return').first().waitFor();checkErrors();
   if(k==='ear')assert.equal(await el('.we-copy h2').first().innerText(),chosen);
   await p.goBack();await el('.ab-items h2').first().waitFor();
   assert.equal(await first.innerText(),name);
 }
 await click(el('.wk-more'));
 await click(el('[data-list-tab=web]'));
 const choose=async(label,term)=>{
   await click(el('[data-ab-label="'+label+'"]'));
   await filter.fill(term);await filter.press('Enter');
   await click(el('.ab-items h2').first().locator('a,button'));
 };
 await choose('Labels','Motown');
 await el('.nw-label select').waitFor();
 assert.match(await el('.nw-label option:checked').innerText(),/Motown/i);
 await p.goBack();await el('.ab-items h2').first().waitFor();
 assert.equal(await filter.inputValue(),'Motown');
 await choose('Bands & aliases','Cleo Sol');
 await el('.nw-cards h3').first().waitFor();
 assert.match(await el('.nw-cards h3').first().innerText(),/Cleo Sol/i);
 await p.goBack();await el('.ab-items h2').first().waitFor();
 await click(el('.wk-more'));
 await click(el('[data-list-tab=links]'));
 await choose('Samples & versions','La Fique');
 await el('.cx-line').waitFor();
 assert.match(await el('.cx-line').innerText(),/Michael Wycoff/i);
 assert.equal(await el('.cx-line a[href*="lighthouserecords.jp"]').count(),1);
 await click(el('.cx-connect'));await el('#wk-note').fill('test-only recollection');
 await click(el('#wk-dialog form .primary'));
 await p.goBack();await el('.ab-items h2').first().waitFor();
 await click(el('[data-ab-label="My links"]'));
 await click(el('.ab-items h2 button').first());
 await el('.cx-bridge[data-kind=mine] .cx-note').filter({hasText:'test-only recollection'}).waitFor();
 assert.ok(!(p.url().includes('recollection')));
 checkErrors();
 console.log('PASS',browser.browserType().name(),width,'five walks, ten directories, filters, record links and Back');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
