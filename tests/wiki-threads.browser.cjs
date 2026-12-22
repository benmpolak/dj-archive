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

 const tab=async mode=>click(el('[data-nw-mode="'+mode+'"]'));
 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await click(el('.fr-ways [data-feat="go:place:people"]'));await click(el('.pl-tools [data-feat="go:web:all"]'));await el('.ww-hub').waitFor();
 await fit();
 assert.match(await el('.ww-lead p').innerText(),/Leon Ware.*Feels So Good.*I Want You/);
 assert.ok(await el('.ww-lead [data-go=web]').count()>=2);
 if(width<650)assert.ok(await el('.ww-selected').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'first connection should be in view');
 await tab('songs');await fit();
 assert.match(await el('.nw-chain').innerText(),/RAMP[\s\S]*A Tribe Called Quest[\s\S]*Soul Supreme/);
 assert.equal(await el('.nw-chain .nw-cite').count(),2);
 const chain=await el('.nw-chain').innerText();
 await click(el('[data-nw-chain]'));
 assert.notEqual(chain,await el('.nw-chain').innerText());
 await click(el('.nw-chain [data-nw-set]'));
 await el('.ws-summary').waitFor();assert.match(await el('.ws-summary').innerText(),/3 tracks/);
 await p.goBack();await el('.nw-chain').waitFor();
 await click(el('[data-nw-filter=Samples]'));await fit();
 assert.match(await el('.nw-cards').innerText(),/Sample|sample|SAMPLE/);
 assert.equal(await el('.nw-chain').count(),0);
 await click(el('.nw-more'));assert.ok(await el('.nw-cards article').count()>9);
 const shown=await el('.nw-cards article').count();
 const cover=el('.nw-cards .rt-cover').first();
 const wanted=await cover.getAttribute('data-v');
 await click(cover);
 await el('.rt-pair').waitFor();
 assert.equal(decodeURIComponent(new URL(p.url()).hash).split('room=web:').pop(),wanted);
 await p.goBack();await el('.nw-cards article').first().waitFor();
 await tab('mine');await fit();
 await tab('songs');assert.equal(await el('.nw-cards article').count(),shown);
 assert.equal(await el('[data-nw-filter=Samples]').getAttribute('aria-pressed'),'true');
 await tab('mine');
 assert.ok(await el('[data-nw-list=From] optgroup[label=Eras] option').count()>=2);
 assert.ok(await el('[data-nw-list=To] optgroup[label=Playlists] option').count()>30);
 assert.ok(await el('.nw-cards article').count()>0);
 await click(el('.nw-cards [data-go=links]').first());
 await el('.cx-proof').first().waitFor();
 await p.goBack();await el('[data-nw-list=From]').waitFor();
 const opts=el('[data-nw-list=To] optgroup[label=Eras] option:not([disabled])');
 await el('[data-nw-list=To]').selectOption(await opts.first().getAttribute('value'));
 await fit();
 await tab('family');await el('.nw-label select').waitFor();await fit();
 assert.ok(await el('.nw-content a[href^="https://"]').count()>0);
 const field=el('.nw-search input');await field.fill('Cleo Sol');
 await click(el('#nw-hits a').first());await el('.ww-hub').waitFor();
 assert.match(await el('.ww-hub').innerText(),/Cleo Sol/i);
 await tab('family');await fit();
 assert.match(await el('.nw-content').innerText(),/SAULT/i);
 assert.ok(await el('.nw-content a[href*="musicbrainz.org/artist/"]').count()>0);
 await p.goto(origin+'/index.html?view=records#room=links:558hmBcLhGPGhqwQqcMRMd~2B2MpyO86cVAVjNyBDhXYc',{waitUntil:'domcontentloaded'});
 await el('.cx-proof').first().waitFor();
 assert.match(await el('.cx-line').innerText(),/Daylight/);
 assert.match(await el('.cx-proof').allTextContents().then(a=>a.join(' ')),/sample/i);
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'episodes, playlist pairs, credits, labels, membership, samples, studio');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
