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
 await go('browse:sounds~yacht');await sel('.sj-tabs').waitFor();await fit();
 const tabs=await sel('.sj-tabs button').allTextContents();
 console.log(width,tabs);
 const total=Number(tabs[0].split('·')[1].trim().replace(',',''));
 assert.ok(total>=534&&total<18000);
 assert.equal(await sel('[data-sj="shelf-all"]').getAttribute('aria-pressed'),'true');
 await click('[data-sj=shelf-links]');await sel('.sj-matches .sj-why [data-go=links]').first().waitFor();
 const rows=await sel('.sj-matches .sj-row').evaluateAll(rr=>rr.slice(0,5).map(r=>[r.querySelector('.sj-tune').innerText.replaceAll('\n',' / '),r.querySelector('.sj-why').innerText]));
 console.log(width,rows);
 await click(sel('.sj-matches .sj-why [data-go=links]').first());
 await sel('.wk-links').waitFor();
 await p.goBack();await sel('.sj-tabs').waitFor();
 assert.equal(await sel('[data-sj=shelf-links]').getAttribute('aria-pressed'),'true');
 await click('[data-sj=shelf-gliding]');assert.match(await sel('.sj-matches p').first().textContent(),/534/);
 await click('[data-sj=shelf-all]');
 await sel('.sj-filters input').fill('Steely Dan');assert.ok(await sel('.sj-matches .sj-row').count()>5);
 await click(sel('.sj-matches .sj-turn').first());
 await sel('.sj-turns .sj-exits').waitFor();await fit();console.log('Crossings',(await sel('.sj-turns .sj-exits').innerText()).slice(0,425));
 await click(sel('.sj-turns .sj-exits [data-v^="sounds~from"]').first());
 await sel('.sj-turns').waitFor();await fit();
 await p.goBack();await sel('.sj-tabs').waitFor();assert.equal(await sel('.sj-filters input').inputValue(),'Steely Dan');
 await go('browse:sounds');await sel('.sj-cloud').waitFor();await fit();
 await click('[data-sj="tab-p"]');assert.ok((await sel('.sj-grid a').count())>=25);
 await go('browse:sounds~g-deep%20house');await sel('.sj-route').waitFor();
 const ix=await sel('.sj-route .sj-row').evaluateAll(rr=>rr.map(r=>+r.dataset.sjRow));
 const away=await sel('.sj-exits li').evaluateAll(rr=>rr.map(r=>[+r.dataset.routeFrom,+r.dataset.routeTo,r.dataset.routeWhy,DATA[+r.dataset.routeTo].g]));
 console.log('Outside deep house',away.slice(0,2));assert.ok(away.length>=1&&away.every(([i,j,r,g])=>ix.includes(i)&&!ix.includes(j)&&r&&!(g||'').split(',').map(s=>s.trim().toLowerCase()).includes('deep house')));
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS',engine.name(),width,'wider collection, comparison, branches, exits and Back');
 }finally{await b.close()}
}
(async()=>{await check(chromium,1300);await check(webkit,390)})().catch(e=>{console.error(e);process.exitCode=1});
