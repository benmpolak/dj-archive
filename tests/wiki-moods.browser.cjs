const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const live=process.argv.includes('live'), visual=process.argv.includes('visual'), root=path.resolve(__dirname,'..');
const origin=live?'https://benmpolak.github.io':'https://archive.test';
const prefix=live?'/dj-archive/':'/index.html';
// Read the published selection order from the same hand-picked source modules as the build.
const entries=new Map(['warm','quiet','night'].flatMap(k=>{
 const source=fs.readFileSync(path.join(root,'wiki',k+'-moods.js'),'utf8');
 const runs=JSON.parse(require('node:vm').runInNewContext(source+'\nJSON.stringify('+k+'Moods)'));
 return runs.map(r=>[r.mood,r.ids]);
}));
async function check(engine,width){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try {
 const ctx=await b.newContext({viewport:{width,height:880},hasTouch:width<700,reducedMotion:'reduce',serviceWorkers:'block'}),errors=[],writes=[];
 // Resolve artwork inside the page. WebKit can cancel routed oEmbed requests on navigation.
 await ctx.addInitScript(()=>{
   const send=window.fetch;
   window.fetch=function(input,...opts){
     if(String(input).startsWith('https://open.spotify.com/oembed?'))return Promise.resolve(new Response('{}',{status:200,headers:{'Content-Type':'application/json'}}));
     return send.call(this,input,...opts);
   };
 });
 await ctx.route('**/*',r=>{
  const req=r.request(),u=new URL(req.url());
  if(req.method()!=='GET'){writes.push(u.hostname);return r.abort()}
  if(visual&&['i.scdn.co','image-cdn-fa.spotifycdn.com','image-cdn-ak.spotifycdn.com'].includes(u.hostname))return r.continue();
  if(u.origin!==origin)return r.abort();
  if(live)return r.continue();
  const f=path.resolve(root,'.'+u.pathname);
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
  return r.fulfill({path:f});
 });
 const p=await ctx.newPage(),sel=q=>p.locator(q),click=async q=>{const el=typeof q==='string'?sel(q):q;await (width<700?el.tap():el.click())};
 p.on('pageerror',e=>{errors.push(e.message);console.error('ERROR',e.stack?.slice(0,600))});
 p.setDefaultTimeout(20000);
 const go=async hash=>{if(hash){await p.waitForLoadState('networkidle');await p.goto('about:blank')};const res=await p.goto(origin+prefix+(hash?'?view=records#room='+hash:''),{waitUntil:'domcontentloaded'});assert.equal(res.status(),200)};
 const fit=async()=>{await sel('.sj h1').waitFor();const dims=await sel('.wk-shell').evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(dims[0]<=dims[1]+1,JSON.stringify(dims))};
 const snap=async name=>{if(visual){await p.waitForTimeout(540);await p.screenshot({path:process.env.SHOTS+'/'+width+name+'.jpg',quality:76})}};
 const rows=async()=> {
   await sel('.sj-route .sj-row').first().waitFor();
   const tracks=await sel('.sj-route .sj-row').evaluateAll(rr=>rr.map(r=>{
     const t=DATA[+r.dataset.sjRow];
     return {id:t.sid,mood:t.vb,crate:t.c[0],artist:t.a.split(';')[0].trim().toLowerCase(),plays:t.pc};
   }));
   assert.equal(tracks.length,6);assert.equal(new Set(ids(tracks)).size,6);
   return tracks;
 };
 const ids=rr=>rr.map(r=>r.id);
 const checkMood=(rr,m,min)=>{
   assert.ok(rr.every(t=>t.mood===m),m);
   const crates=new Set(rr.map(t=>t.crate).filter(c=>c&&!/^uncategori[sz]ed$/i.test(c)));
   assert.ok(crates.size>=min,m+' covers '+[...crates].join(', '));
 };
 const dest='select[data-sj-destination]';
 await go('browse:sounds');await sel('.sj-cloud a').first().waitFor();await fit();
 const moods=await sel('.sj-cloud a').evaluateAll(rr=>rr.map(a=>a.dataset.v));
 assert.equal(moods.length,10);assert.deepEqual(moods.sort(),[...entries.keys()].map(m=>'sounds~m-'+m).sort());
 await sel('.sj-cloud').evaluate(el=>el.scrollIntoView({block:'center'}));await snap('moodHome');
 for(const mood of engine===chromium?[...entries.keys()]:['Chill','Ambient']){
   await click('.sj-cloud a[data-v="sounds~m-'+mood+'"]');const first=await rows();await fit();
   assert.equal(await sel('.sj h1').innerText(),mood);checkMood(first,mood,5);
   assert.deepEqual(ids(first),entries.get(mood),mood+' opener');
   const options=await sel(dest+' option').evaluateAll(rr=>rr.map(o=>o.value));
   assert.deepEqual(options.sort(),['',...[...entries.keys()].filter(m=>m!==mood)].sort());
   if(mood==='Chill')await snap('moodEntry');
   await click('[data-sj=next]');const next=await rows();checkMood(next,mood,4);
   assert.ok(next.every(t=>!ids(first).includes(t.id)),mood+' repeats an opener');
   await click('[data-sj=previous]');assert.deepEqual(ids(await rows()),ids(first));
   await click('[data-sj=rare]');await sel('[data-sj=rare][aria-pressed=true]').waitFor();
   const rare=await rows();checkMood(rare,mood,1);
   assert.ok(rare.every(t=>t.plays>=1&&t.plays<=5),mood+' rare plays '+rare.map(t=>t.plays));
   await p.goBack();await sel('[data-sj=rare]:not([aria-pressed=true])').waitFor();
   assert.deepEqual(ids(await rows()),ids(first));
   if(mood==='Ambient'){
     await sel(dest).selectOption('Peak Time');
     await p.waitForFunction(()=>document.querySelector('.sj h1')?.textContent==='Ambient → Peak Time');
     const compare=sel('.sj-route .sj-why [data-go=links]').first();
     await compare.waitFor();const bridge=await rows();await fit();
     const mid=bridge[2].mood;
     assert.ok(entries.has(mid)&&!['Ambient','Peak Time'].includes(mid));
     assert.deepEqual(bridge.map(t=>t.mood),['Ambient','Ambient',mid,mid,'Peak Time','Peak Time']);
     assert.equal(new Set(bridge.map(t=>t.artist)).size,6);
     assert.deepEqual(JSON.parse(await sel('.sj-actions [data-q]').first().getAttribute('data-q')),ids(bridge));
     const back=async()=>{
       await p.goBack();await compare.waitFor();assert.equal(await sel(dest).inputValue(),'Peak Time');
       assert.deepEqual(ids(await rows()),ids(bridge));await fit();
     };
     await snap('moodFinish');
     await click(compare);await sel('.wk-links').waitFor();await back();
     await click('[data-sj=studio]');await sel('.ws-summary').waitFor();
     assert.match(await sel('.ws-summary').innerText(),/6 tracks/i);
     assert.deepEqual(await sel('.ws-track [data-q]').evaluateAll(rr=>rr.map(r=>JSON.parse(r.dataset.q)[0])),ids(bridge));
     await back();
     await p.goBack();await p.waitForFunction(()=>document.querySelector('select[data-sj-destination]')?.value==='');
     assert.deepEqual(ids(await rows()),ids(first));
   }
   await p.goBack();await sel('.sj-cloud a').first().waitFor();
   console.log('OK',engine.name(),width,mood);
 }
 await click('[data-sj=surprise]');await sel('.sj-steps').waitFor();await fit();
 const surprise=await rows();
 assert.notEqual(surprise[0].mood,surprise[5].mood);
 await click(sel('.sj-route .sj-turn').nth(2));
 await click(sel('.sj-turns [data-sj^=surprise-]').first());
 await p.waitForFunction(m=>document.querySelector('.sj h1')?.textContent.startsWith(m+' → '),surprise[2].mood);
 const branch=await rows();assert.equal(branch[0].id,surprise[2].id);
 await click('[data-sj=rare]');await sel('[data-sj=rare][aria-pressed=true]').waitFor();
 const filtered=await rows();assert.equal(filtered[0].id,branch[0].id);
 assert.ok(filtered.slice(1).every(t=>t.plays>0&&t.plays<=5));
 await p.goBack();await sel('[data-sj=rare][aria-pressed=false]').waitFor();
 assert.deepEqual(ids(await rows()),ids(branch));
 await p.goBack();await sel('.sj-turns').waitFor();assert.deepEqual(ids(await rows()),ids(surprise));
 await go('browse:sounds~m-Deep%20%26%20Mellow~all~to-Dark%20%26%20Moody');
 await sel('.sj-steps').waitFor();await fit();const deepLink=await rows();
 assert.equal(deepLink[0].mood,'Deep & Mellow');assert.equal(deepLink[5].mood,'Dark & Moody');
 await click(sel('.sj-route .sj-filing a').nth(4));
 await sel('[data-sj-refine]').waitFor();
 assert.ok(await sel('.sj-route .sj-row').evaluateAll(rr=>rr.length>0&&rr.every(r=>DATA[+r.dataset.sjRow].vb==='Dark & Moody')));
 await p.goBack();await sel('.sj-steps').waitFor();assert.deepEqual(ids(await rows()),ids(deepLink));
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS',engine.name(),width,'mood journeys, fresh six, rare tracks, destination, comparison, set order and Back');
 }finally{await b.close()}
}
(async()=>{await check(chromium,1300);await check(webkit,390);if(!live)await check(webkit,320)})().catch(e=>{console.error(e);process.exitCode=1});
