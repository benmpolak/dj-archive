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
 p.setDefaultTimeout(9000);
 const go=async hash=>{if(hash){await p.waitForLoadState('networkidle');await p.goto('about:blank')};const res=await p.goto(origin+prefix+(hash?'?view=records#room='+hash:''),{waitUntil:'domcontentloaded'});assert.equal(res.status(),200)};
 const fit=async()=>{await sel('.sj h1').waitFor();const dims=await sel('.wk-shell').evaluate(e=>[e.scrollWidth,e.clientWidth]);assert.ok(dims[0]<=dims[1]+1,JSON.stringify(dims))};
 const snap=async name=>{if(visual){await p.waitForTimeout(540);await p.screenshot({path:process.env.SHOTS+'/'+width+name+'.jpg',quality:76})}};
 const ids=async()=>sel('.sj-route .sj-row').evaluateAll(rows=>rows.map(r=>DATA[+r.dataset.sjRow].sid));
 const read=async()=>sel('.sj h1').innerText();
 await go('');
 await click('.fr-crates [data-feat="go:browse:sounds"]');
 await sel('.sj-cloud').waitFor();await fit();await snap('dir');
 assert.equal(await sel('.sj-cloud a').count(),10);
 await click('.sj-feature[data-v="sounds~yacht"]');
 await sel('.sj-tabs').waitFor();await fit();await snap('yacht');
 assert.equal(await read(),'Yacht Rock');
 console.log(width,await sel('.sj-tabs').innerText());
 await click('[data-sj=shelf-chilled]');
 await sel('.sj-matches').getByText(/of 108 tracks/).waitFor();
 await sel('.sj-matches .sj-row').first().getByText(/Under The Jamaican Moon/i).waitFor();
 await sel('.sj-filters input').fill('peg');
 assert.equal(await sel('.sj-matches .sj-row').count(),1);
 await click(sel('.sj-matches .sj-tune a').first());await sel('.rf-h').first().waitFor();
 await p.goBack();await sel('.sj-tabs').waitFor();
 assert.equal(await sel('.sj-filters input').inputValue(),'peg');assert.equal(await sel('[data-sj=shelf-chilled]').getAttribute('aria-pressed'),'true');
 await click('.sj-feature[data-v="sounds~run0"]');
 await sel('.sj-route').waitFor();await fit();await snap('first');
 const first=await ids();assert.equal(first[0],'5AT5RnJRI7oWQ1L4umdWHc');assert.equal(first.length,6);
 assert.deepEqual(JSON.parse(await sel('.sj-actions [data-q]').getAttribute('data-q')),first);
 await click(sel('.sj-turn').first());
 await sel('.sj-turns').waitFor();await snap('branch');
 await click('.sj-turns [data-v^="sounds~m-Chill~"]');
 await sel('.sj-catalogue').waitFor();await fit();await snap('mood');
 assert.equal(await read(),'Chill');const mood=await ids();assert.equal(mood[0],first[0]);assert.equal(mood.length,6);
 assert.ok(await sel('.sj-route .sj-row').evaluateAll(rr=>rr.every(r=>DATA[+r.dataset.sjRow].vb==='Chill')));
 await click('[data-sj=next]');const next=await ids();assert.equal(next[0],first[0]);assert.ok(next.slice(1).every(id=>!mood.includes(id)));
 await click('[data-sj=previous]');assert.deepEqual(await ids(),mood);
 await p.goBack();await sel('.sj-turns').waitFor();
 assert.deepEqual(await ids(),first);
 await click('[data-sj=studio]');await sel('.ws-summary').waitFor();assert.match(await sel('.ws-summary').innerText(),/6 tracks/i);
 await p.goBack();await sel('.sj-route').waitFor();
 await click('.sj-top [data-v=sounds]');await sel('.sj-cloud').waitFor();
 await sel('.sj-filters input').fill('deep house');await click('.sj-grid a[data-v="sounds~g-deep house"]');
 await sel('.sj-route').waitFor();assert.equal(await read(),'deep house');await fit();
 assert.ok(await sel('.sj-route .sj-row').evaluateAll(rr=>rr.length===6&&rr.every(r=>DATA[+r.dataset.sjRow].g.split(',').map(v=>v.trim()).includes('deep house'))));
 const firstMood=await sel('[data-sj-refine] option').nth(1).getAttribute('value');
 await sel('[data-sj-refine]').selectOption(firstMood);
 await p.waitForFunction(()=>document.querySelector('.sj h1')?.textContent.includes(' · '));
 assert.ok(await sel('.sj-route .sj-row').evaluateAll((rr,m)=>rr.length&&rr.every(r=>DATA[+r.dataset.sjRow].vb===m.slice(2)),firstMood));
 await p.goBack();await p.waitForFunction(()=>document.querySelector('.sj h1')?.textContent==='deep house');
 await p.goBack();await sel('.sj-cloud').waitFor();assert.equal(await sel('.sj-filters input').inputValue(),'deep house');
 await click('[data-sj=tab-p]');
 assert.ok(await sel('.sj-grid a').count()>20);
 await go('playlist:70s%20and%2080s%20Chilled');
 await click('.ab-return [data-v="sounds~yacht"]');await sel('.sj-tabs').waitFor();
 await click('.sj-top [data-v=sounds]');await sel('.sj-cloud').waitFor();
 await click('[data-v="sounds~run3"]');await sel('.sj-route').waitFor();await fit();
 assert.equal((await ids()).length,6);
 await p.waitForLoadState('networkidle');await p.goto('about:blank');
 await p.goto(origin+prefix+'?view=records#g=yacht%20rock',{waitUntil:'domcontentloaded'});
 await click('.rf-active .sj-filter');await sel('.sj-tabs').waitFor();
 await go('');
 await click('.fr-crates [data-fr=rifle]');await click(sel('.gh-rifle-genre').first());
 await click(sel('.gh-rifle-vibe').first());await click('.sj-rifle');await sel('.sj-route').waitFor();
 console.log('Discover selection',await read());
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS',engine.name(),width,'journeys, source playlist, branch, return, Set studio, search, exact genres and moods');
 }finally{await b.close()}
}
(async()=>{await check(chromium,1300);await check(webkit,390);if(!live)await check(webkit,320)})().catch(e=>{console.error(e);process.exitCode=1});
