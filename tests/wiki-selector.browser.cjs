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
 const ledger=JSON.parse(fs.readFileSync(path.join(root,'add-ledger.json'),'utf8'));
 const raw=fs.readFileSync(path.join(root,'index.html'),'utf8').split('const DATA=')[1].split('\n')[0];
 const data=JSON.parse(raw.slice(0,raw.lastIndexOf(']')+1));
 const playlist='Soul & Disco revival';
 await p.goto(origin+'/index.html?view=records#room=playlist:'+encodeURIComponent(playlist),{waitUntil:'domcontentloaded'});
 await click(el('[data-wp=open]'));await el('[data-wp-track]').first().waitFor();
 const grid=el('.wp-grid');
 const shelfFits=()=>el('.wp-shelf').evaluate(e=>e.scrollWidth<=e.clientWidth+1);
 assert.ok(await shelfFits());
 const read=()=>el('[data-wp-track]').evaluateAll(rr=>rr.map(e=>+e.dataset.wpTrack));
 const first=await read();
 assert.equal(first.length,6);
 const sids=first.map(i=>data[i].sid);
 assert.ok(sids.every(k=>!Object.hasOwn(ledger[playlist],k)));
 assert.equal(new Set(sids).size,6);
 const aim=el('[data-wp-aim]');
 const pin=await aim.locator('option').nth(1).getAttribute('value');
 await aim.selectOption(pin);
 assert.equal(await aim.inputValue(),pin);
 assert.ok((await read()).every(i=>data[i].sid!==data[pin].sid));
 assert.equal(await grid.locator('footer [data-q]').count(),6);
 assert.ok(await shelfFits());
 await click(el('[data-wp=reset]'));
 assert.deepEqual(await read(),first);
 await click(el('[data-wp=skip]').first());
 assert.ok(!(await read()).includes(first[0]));
 await click(el('[data-wp=undo]'));
 assert.deepEqual(await read(),first);
 await click(el('[data-wp=closer]').first());
 assert.equal(await aim.inputValue(),String(first[0]));
 assert.ok(!(await read()).includes(first[0]));
 assert.ok(await shelfFits());
 await click(el('[data-wp=reset]'));
 assert.deepEqual(await read(),first);
 await click(el('[data-wp=more]'));
 assert.ok((await read()).every(i=>!sids.includes(data[i].sid)));
 await click(el('[data-wp=fresh]'));
 const names=new Set(data.filter(t=>ledger[playlist][t.sid]!=null).map(t=>t.a.split(';')[0].trim().toLowerCase()));
 for(const i of await read())assert.ok(!names.has(data[i].a.split(';')[0].trim().toLowerCase()));
 await click(el('[data-wp=credits]'));
 assert.equal(await grid.locator('.wp-proof').count(),6);
 const through=await read();assert.ok(await shelfFits());
 assert.equal(await p.evaluate(()=>localStorage.getItem('dj_archive_studio_v1')),null);
 await click(el('[data-wp=studio]'));await el('.ws-summary').waitFor();
 assert.equal(await el('.ws-track').count(),through.length);
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('dj_archive_studio_v1')).work);
 const control=cmd=>click(el('[data-ws="'+cmd+'"]').first());
 await click(el('[data-row="3"] [data-ws=pin]'));
 const fixed=await state();
 await click(el('[data-blend=credits]'));await fit();
 await control('sequence');
 const reordered=await state();
 assert.deepEqual(reordered.ids.slice().sort(),fixed.ids.slice().sort());
 assert.equal(reordered.ids[0],fixed.ids[0]);assert.equal(reordered.ids[3],fixed.ids[3]);
 assert.deepEqual(reordered.pins,fixed.pins);
 if(reordered.ids.some((v,k)=>v!==fixed.ids[k])){
   await control('undo');assert.deepEqual(await state(),fixed);
   await control('redo');assert.deepEqual(await state(),reordered);
 }
 await click(el('[data-row="3"] [data-ws=select]'));
 assert.ok(await el('[data-ws=pair]').isVisible());
 assert.ok(await el('.ws-overview').isVisible());await fit();
 assert.equal(await el('[data-blend=credits]').getAttribute('aria-pressed'),'true');
 await click(el('[data-blend=tight]'));await fit();
 const field=k=>el('[data-field="'+k+'"]');
 const act=k=>click(el('[data-ws="'+k+'"]').first());
 await act('new');await field('query').fill('Fashionable Whale');await act('accept');
 await field('query').fill('Spaceway 70');await act('accept');await click(el('[data-row="1"] [data-ws=pin]'));
 await field('count').fill('2');await field('count').press('Tab');
 await act('build');assert.match(await el('.ws-status').innerText(),/too far apart/);
 assert.equal(await el('.ws-track').count(),2);
 await click(el('[data-row="1"] [data-ws=pin]'));await field('count').fill('6');await field('count').press('Tab');
 await act('build');
 const steps=await el('.ws-track .ws-metric b').allTextContents();
 assert.equal(steps.length,6);
 const bpms=steps.map(v=>parseFloat(v.replace('~','')));
 assert.ok(bpms.every((b,i)=>b>0&&(!i||Math.abs(b-bpms[i-1])<=3.01)));
 await act('new');await p.goBack();await el('[data-wp-track]').first().waitFor();
 assert.deepEqual(await read(),through);
 await click(el('[data-wp=from]'));await field('pool').waitFor();
 assert.equal(await field('pool').locator('option:checked').innerText(),playlist);
 await act('accept');await act('build');await fit();
 const original=await p.evaluate(()=>JSON.parse(localStorage.getItem('dj_archive_studio_v1')).work.ids);
 assert.equal(original.length,10);
 assert.ok(original.every(k=>k.startsWith('sp:')&&ledger[playlist][k.slice(3)]!=null));
 await act('new');
 await open('trail/i16134');
 await click(el('[data-rt-set]'));await el('.ws-track').first().waitFor();
 assert.match(await el('.ws-track').first().innerText(),/Luna Gioia \(Part 2\)/i);
 await act('new');
 await click(el('.wk-more'));await click(el('.wk-bar nav [data-wk-open=web]'));await el('.nw-main').waitFor();
 await p.goBack();await field('name').waitFor();assert.equal(await el('.ws-track').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'playlist exclusions, source links, tight mix, pinned jumps, handoff, pressing and Back');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
