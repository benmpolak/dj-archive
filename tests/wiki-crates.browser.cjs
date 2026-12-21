const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const live=process.argv.includes('live'), visual=process.argv.includes('visual'), root=path.resolve(__dirname,'..');
const origin=live?'https://benmpolak.github.io':'https://archive.test';
const prefix=live?'/dj-archive/':'/index.html';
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
 const ids=async()=>sel('.sj-route .sj-row').evaluateAll(rows=>rows.map(r=>DATA[+r.dataset.sjRow].sid));
 const read=async()=>sel('.sj h1').innerText();
 await go('browse:sounds');await sel('.sj-crates').waitFor();
 const crates=await sel('.sj-crates a').evaluateAll(rr=>rr.map(b=>b.dataset.v));
 assert.equal(crates.length,12);await fit();await snap('crates');
 const all=engine===chromium?crates:[crates[0],crates[1],crates.at(-1)];
 for(const value of all){
   const crate=value.slice('sounds~c-'.length);
   await click('.sj-crates [data-v="'+value+'"]');await sel('.sj-editor').waitFor();await fit();
   assert.equal(await read(),crate);
   const name=await sel('.sj-editor strong').innerText();
   assert.equal((await ids()).length,6);
   assert.ok(await sel('.sj-route .sj-row').evaluateAll((rr,k)=>rr.every(r=>DATA[+r.dataset.sjRow].c.includes(k)),crate));
   if(crate==='Jazz')await snap('Jazz');
   await click('[data-sj=overlap]');await sel('.sj-cross .sj-chip').first().waitFor();
   if(crate==='Jazz'){
     await snap('overlaps');
     const shared=sel('.sj-cross a').filter({hasText:/^House/}).first();
     const n=Number((await shared.locator('small').textContent()).replaceAll(',',''));
     await click(shared);await p.waitForFunction(()=>document.querySelector('.sj h1')?.textContent==='Jazz · House');
     const actual=await sel('.sj-route .sj-row').evaluateAll(rr=>rr.every(r=>['Jazz','House'].every(c=>DATA[+r.dataset.sjRow].c.includes(c))));
     assert.ok(actual);assert.equal(await sel('.sj-split a').count(),2);
     assert.ok((await sel('[data-sj=shelf-all]').textContent()).replaceAll(',','').endsWith(String(n)));
     console.log('Jazz and house',n);await fit();await p.goBack();await sel('.sj-editor').waitFor();
   }
   await click('[data-sj=shelf-across]');
   const external=await sel('.sj-matches .sj-row').evaluateAll((rr,k)=>rr.map(r=>[DATA[+r.dataset.sjRow].c.includes(k),r.querySelector('.sj-why').innerText]),crate);
   assert.ok(external.length>0&&external.every(([inside,why])=>!inside&&why.includes(' + ')));
   const started=Date.now();await click('[data-sj=shelf-credits]');
   await sel('.sj-matches .sj-why [data-go=links]').first().waitFor();
   const credit=await sel('.sj-matches .sj-row').evaluateAll((rr,k)=>rr.every(r=>!DATA[+r.dataset.sjRow].c.includes(k)),crate);
   assert.ok(credit);
   console.log(engine.name(),width,crate,name,(await sel('.sj-tabs button').allTextContents()).join(' / '),'credits ms',Date.now()-started);
   await click('.sj-editor');await p.waitForFunction(n=>document.querySelector('.sj h1')?.textContent===n,name);
   assert.equal((await ids()).length,6);
   const start=await sel('.sj-route .sj-row').evaluateAll((rr,k)=>rr.map(r=>DATA[+r.dataset.sjRow].c.includes(k)),crate);
   assert.ok(start[0]&&start[1]&&start.includes(false));await fit();
   await p.goBack();await sel('.sj-editor').waitFor();assert.equal(await sel('[data-sj=shelf-credits]').getAttribute('aria-pressed'),'true');
   await p.goBack();await sel('.sj-crates').waitFor();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS',engine.name(),width,'crates, overlaps, outside links, hand-picked routes and return');
 }finally{await b.close()}
}
(async()=>{await check(chromium,1300);await check(webkit,390)})().catch(e=>{console.error(e);process.exitCode=1});
