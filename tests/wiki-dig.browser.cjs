const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[], sent=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(11000);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.hostname==='musicbrainz.org'){
     sent.push(u.searchParams.get('query'));
     if(width===320 && sent.length===1)return r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'}});
     return r.fulfill({json:{releases:[{id:'2c8066f3-da37-4875-b1f6-11442f11a313',title:'I Want You',date:'1976','artist-credit':[{name:'Marvin Gaye'}]},{id:'1c8066f3-da37-4875-b1f6-11442f11a313',title:'<b>Test record</b>',date:'1976', 'artist-credit':[{name:'Leon Ware'}],'label-info':[{label:{name:'Motown'}}]}]},headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});

 const hitTitle=async name=>click(el('.da-grid .da-name').filter({hasText:name}).first());
 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const go=async hash=>{
   await p.goto(origin+'/index.html?view=records#room='+hash,{waitUntil:'domcontentloaded'});
 };
 await click(el('.fr-ways [data-feat="go:place:people"]'));await click(el('.pl-tools [data-feat="go:dig:all"]'));
 await el('.db-index').waitFor();await fit();
 assert.match(await el('.db-feature').innerText(),/Leon Ware/);
 await click(el('[data-da-find]'));
 assert.ok(await el('.db-filters input').evaluate(e=>e===document.activeElement));
 await click(el('.db-feature .db-actions [data-go=dig]'));
 await el('.da-results .da-grid').waitFor();await fit();
 assert.equal(await el('.da-meta h2').innerText(),'Feels So Good');
 assert.match(await el('.da-lead').innerText(),/Leon Ware.*[\s\S]*Writer, Vocals/);
 const gaye=el('.da-grid article').filter({hasText:'Marvin Gaye'}).first();
 assert.match(await gaye.innerText(),/I Want You[\s\S]*Writer, Producer, Rhythm arranger/);
 assert.ok(await gaye.locator('a[href*="qobuz.com"]').count());
 assert.match(await el('.da-grid').innerText(),/Peter Hunnigale[\s\S]*Marcos Valle/);
 // The suggested stop follows the active person. Back returns to the same record.
 assert.match(await el('.da-next').innerText(),/Leon Ware/);
 const next=await el('.da-grid .da-name').first().innerText();
 await click(el('.da-next'));
 await el('.da-trail').waitFor();await fit();
 assert.equal(await el('.da-meta h2').innerText(),next);
 if(await el('[data-da-expand]').count()){
   await click(el('[data-da-expand]'));
   await el('.da-match').fill('leon ware');
   assert.equal(await el('.da-people button').count(),1);
   await click(el('.da-people [data-da-via="leon ware"]'));await fit();
 }
 await p.goBack();await el('.da-meta h2').getByText('Feels So Good').waitFor();
 await click(el('.da-listing summary'));
 await click(el('.da-listing [data-da-via="leon ware"]'));
 assert.ok(await el('.da-next').evaluate(e=>e===document.activeElement));
 await click(el('.da-count [data-da-change]'));
 assert.ok(await el('.da-people [aria-pressed=true]').evaluate(e=>e===document.activeElement));
 await click(el('[data-da-kind="Writing"]'));
 await click(el('[data-da-more]'));
 assert.ok(await el('.da-grid article').count()>6);
 await hitTitle(/^I Want You$/);
 await el('.da-trail').waitFor();await fit();
 assert.equal(await el('.da-meta h2').innerText(),'I Want You');
 assert.doesNotMatch(await el('.da-meta').innerText(),/South Street/);
 assert.match(await el('.da-lead').innerText(),/Leon Ware/);
 await click(el('[data-da-set=trail]'));
 await el('.ws-summary').waitFor();assert.match(await el('.ws-summary').innerText(),/2 tracks/);
 await p.goBack();await el('.da-trail').waitFor();
 await p.goBack();await el('[data-da-kind="Writing"][aria-pressed=true]').waitFor();
 assert.ok(await el('.da-grid article').count()>6);
 await click(el('.da-people [data-da-via="marcos valle"]'));
 assert.match(await el('.da-lead').innerText(),/Marcos Valle/);
 await click(el('.da-people [data-da-via="leon ware"]'));
 await click(el('.da-meta .wk-pick'));
 assert.equal(await el('.wk-shell [data-wk-count]').innerText(),'1');
 await click(el('.da-stories summary'));
 assert.ok(await el('[data-da-story]').count()>=24);
 await click(el('[data-da-story]').filter({hasText:/Sparklmami/i}));
 await el('.da-note').waitFor();
 assert.match(await el('.da-meta').innerText(),/Sparklmami/i);
 await click(el('.da-switch summary'));
 const field=el('.wlk input');
 await field.fill('JD55');await field.press('Enter');
 const cat=el('.wlk-local .wlk-row').first();await cat.waitFor();
 assert.match(await cat.innerText(),/Far Out Recordings JD55/);
 await click(cat);
 await el('.da-meta h2').getByText(/Instrumental/).waitFor();
 assert.match(await el('.da-lead').innerText(),/Sleeve.*Co-producer/i);
 assert.doesNotMatch(await el('.da-lead').innerText(),/Vocals/);
 await click(el('.da-switch summary'));
 await field.fill('123456789012');await field.press('Enter');
 assert.equal(sent.length,0);
 await click(el('[data-wlk-remote]'));
 await el('.wlk-remote .wlk-row').first().waitFor();
 assert.match(await el('.wlk-remote .wlk-paths button').first().innerText(),/^I Want You · Marvin Gaye/);
 assert.equal(sent.length,width===320?2:1);
 assert.match(sent[0],/barcode:"123456789012"/);
 assert.equal(await el('.wlk-remote b').count(),0);await fit();
 await click(el('.wlk-paths button[data-wlk-via="leon ware"]').first());
 await el('.da-lead').waitFor();
 assert.match(await el('.da-lead').innerText(),/Leon Ware/);
 await go('links:5J5OBEBN7EIbwI6zvqfquG~52xaJc4wvVDV4KJMEnerF1');
 const proof=el('.cx-proof').filter({hasText:'Leon Ware'}).first();
 await proof.waitFor();assert.ok(await proof.locator('[href*="qobuz"]').count());
 await click(proof.locator('[data-wk-open=dig]'));
 await el('.da-lead').waitFor();assert.match(await el('.da-lead').innerText(),/Leon Ware/);
 await click(el('.da-lead [data-go=person]'));
 await el('.da-door').waitFor();await click(el('.da-door'));
 await el('.da-lead').waitFor();assert.match(await el('.da-lead').innerText(),/Leon Ware/);
 await click(el('.da-meta [data-go=parallel]'));await el('.pu-board').waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'roles, track vs sleeve, trail, set, return, story, catalogue, lookup, connections, artist, year');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
