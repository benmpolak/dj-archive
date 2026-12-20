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
   if(u.hostname==='open.spotify.com'&&u.pathname==='/oembed')return r.fulfill({json:{},headers:{'Access-Control-Allow-Origin':'*'}});
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });


 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const open=async v=>{
   await p.goto(origin+'/index.html?view=records#room=web:'+encodeURIComponent(v),{waitUntil:'domcontentloaded'});
   await el('.nw-main').waitFor();
 };
 await open('trail/52xaJc4wvVDV4KJMEnerF1');
 const strip=el('.rt-strip button'), pair=el('.rt-pair'), next=el('[data-rt-move="1"]');
 await pair.waitFor();
 await fit();
 const layout=()=>el('.rt').evaluate(e=>e.scrollWidth<=e.clientWidth+1);
 assert.ok(await layout());
 const titles=()=>el('.rt-strip button > span:last-child').allTextContents(), first=await titles();
 assert.ok(first.length>=3);
 assert.equal(new Set(first.map(t=>t.slice(4))).size,first.length);
 assert.ok(await el('.rt-pair .rt-bridge').count());
 assert.ok(await el('.rt-pair .nw-cite').count());
 assert.ok(JSON.parse(await el('.rt-top .rf-play').getAttribute('data-q')).length<=first.length);
 await click(next);
 assert.match(await el('.rt-move small').innerText(),/Link 2/);
 await click(strip.first());await click(el('[data-rt-fork]').first());
 const after=await titles();assert.equal(first[0],after[0]);assert.notEqual(first[1],after[1]);
 await click(el('[data-rt-undo]'));assert.deepEqual(await titles(),first);
 await click(el('[data-rt-redo]'));assert.deepEqual(await titles(),after);
 await click(el('.rt-bridge [data-go=links]'));
 await el('.wk-view.wk-links').waitFor();
 await p.goBack();await pair.waitFor();
 assert.deepEqual(await titles(),after);
 await click(el('[data-rt-undo]'));assert.deepEqual(await titles(),first);
 await click(el('[data-rt-lens=vy]'));
 assert.match(await el('[data-rt-person]').first().innerText(),/track/);
 await click(el('[data-rt-lens=pc]'));await click(el('[data-rt-names]'));
 await click(el('[data-rt-person]').first());
 assert.match(await el('.rt-top h2').innerText(),/Following/);
 assert.equal(await el('.rt-pair .rt-role').count(),2);
 const follow=await titles();
 await click(el('[data-rt-set]'));await el('.ws-summary').waitFor();
 await p.goBack();await pair.waitFor();assert.deepEqual(await titles(),follow);
 await click(el('[data-nw-mode=map]'));await el('.ww-hub').waitFor();
 await click(el('[data-nw-mode=trails]'));assert.deepEqual(await titles(),follow);
 const search=el('.nw-search input');await search.fill('Sparklmami');
 await click(el('#nw-hits a[data-v^="trail/"]').first());
 await el('.rt-strip').filter({hasText:/Sparklmami/i}).waitFor();
 await fit();assert.ok(await layout());
 await click(el('.rt-card h3 a').first());await el('.da-grid').waitFor();
 await click(el('a[data-v^="trail/"]').first());await pair.waitFor();await fit();
 await p.goto(origin+'/index.html?view=records#room=dig:i2282',{waitUntil:'domcontentloaded'});
 await el('.da-listing[open] article').first().waitFor();
 assert.match(await el('.da-meta').innerText(),/Goodnight/);
 const drummer=el('.da-listing article').filter({hasText:'Francis Kweku Osei'});
 assert.match(await drummer.innerText(),/Drums/);
 assert.ok(await drummer.locator('a[href*="philipowusu.bandcamp.com"]').count());
 await fit();
 await click(el('.da-listing summary'));assert.equal(await drummer.isVisible(),false);
 await click(el('.da-listing summary'));assert.equal(await drummer.isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'record trails, source, fork and undo, personal lenses, Set studio, history and search');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
