const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[], sent=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(16000);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.hostname==='musicbrainz.org'){
     sent.push(u.searchParams.get('query'));
     return r.fulfill({json:{releases:[{id:'1c8066f3-da37-4875-b1f6-11442f11a313',title:'<b>Test record</b>',date:'1976', 'artist-credit':[{name:'Leon Ware'}],'label-info':[{label:{name:'Motown'}}]}]},headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});

 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const open=async v=>{
   await p.goto(origin+'/index.html?view=records#room=web:'+encodeURIComponent(v),{waitUntil:'domcontentloaded'});
   await el('.nw-main').waitFor();
 };
 await click(el('.fr-ways [data-feat="go:place:people"]'));await click(el('.pl-tools [data-feat="go:web:all"]'));await el('.ww-hub').waitFor();
 const search=el('.nw-search input');
 await search.fill('Sigma Sound');
 const sigma=el('#nw-hits a[data-v="rooms/d264049"]');
 await sigma.waitFor();
 assert.match(await sigma.innerText(),/Philadelphia/);
 assert.match(await el('#nw-hits a[data-v="rooms/d270335"]').innerText(),/New York/);
 await click(sigma);await el('.nw-venue-head').waitFor();await fit();
 assert.match(await el('.nw-venue-head h2').innerText(),/Sigma Sound/);
 assert.ok(await el('.nw-cards article').count()>2);
 await click(el('.nw-venue-head a[data-go=globe]'));
 await el('.wg-place h2').filter({hasText:'Philadelphia'}).waitFor();
 await p.goBack();await el('.nw-venue-head').waitFor();
 await el('.nw-venue-select select').selectOption('d274478');
 await el('.nw-venue-head h2').filter({hasText:'Van Gelder'}).waitFor();
 await fit();
 const player=el('.nw-players [data-nw-who]').first();
 const chosen=await player.getAttribute('data-nw-who');
 await click(player);
 assert.equal(await player.getAttribute('aria-pressed'),'true');
 assert.ok(await el('.nw-cards .nw-role').count()>1);
 await click(el('[data-nw-who=""]'));
 assert.equal(await player.getAttribute('aria-pressed'),'false');
 const exact=el('[data-nw-exact]');
 await click(exact);
 assert.equal(await exact.getAttribute('aria-pressed'),'true');
 assert.ok(await el('.nw-cards .nw-cite[href*="musicbrainz.org/recording/"]').count()>0);
 assert.equal(await el('.nw-cards .nw-cite[href*="discogs.com/release/"]').count(),0);
 await click(el('.nw-venue-head [data-nw-set]'));
 await el('.ws-summary').waitFor();
 await p.goBack();await el('.nw-venue-head').waitFor();
 assert.equal(await exact.getAttribute('aria-pressed'),'true');
 await search.fill('JIM');
 await click(el('#nw-hits a').filter({hasText:/^JIM ·/i}).first());await el('.ww-hub').waitFor();
 await click(el('.nw-tabs [data-nw-mode=family]'));
 assert.match(await el('.nw-content').innerText(),/Ron Basejam/);
 await fit();
 await open('3n4uDHyNFxQRUjdLA7hdN8');
 await el('.ww-hub').filter({hasText:/John Morales/}).waitFor();
 assert.ok(await el('.nw-family a[data-v="52xaJc4wvVDV4KJMEnerF1"]').count()>0);
 await fit();
 await open('3OhPxSKeQotvgquG6dTWCP');await el('.ww-hub').filter({hasText:/grounded/i}).waitFor();
 assert.match(await el('.ww-nodes').innerText(),/Eddie Burns|William Corduroy/);
 await fit();
 await search.fill('Stardust');
 const artists=el('#nw-hits a[data-v*="~stardust"]');
 assert.ok(await artists.count()>=2);
 assert.match(await el('#nw-hits').innerText(),/Stardust \(Blaze\)/i);
 assert.match(await el('#nw-hits').innerText(),/Stardust \(French trio\)/i);
 await click(artists.filter({hasText:'Blaze'}).first());
 await el('.ww-hub').filter({hasText:/Blaze/i}).waitFor();
 assert.doesNotMatch(await el('.ww-nodes').innerText(),/Music Sounds Better With You/i);
 await p.goto(origin+'/index.html?view=records#room=links:50y3iimnZiN3cLjsnuievK~2Wc9GxXnRMOHLk2y379Lmh',{waitUntil:'domcontentloaded'});
 const bridge=el('.cx-proof').filter({hasText:/Also records as/i}).first();
 await bridge.waitFor({state:'attached'});
 assert.match(await bridge.textContent(),/JIM.*Ron Basejam/i);
 assert.ok(await bridge.locator('a[href^="https://jim-uk.bandcamp.com/"]').count());
 await fit();
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'studio evidence and filters, globe, set, aliases, remixes and Sparklmami');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
