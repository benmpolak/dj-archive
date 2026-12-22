// The player on every page, shelves that play on, and the What's on page. Run after build.py.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
/* A stand-in for Spotify's player: it records what was asked for and can end a track. */
const fake=()=>{
 window.__sp={uris:[],ctrl:null};
 window.__spStart=()=>window.onSpotifyIframeApiReady({createController(slot,opt,done){
  const on={},c={play(){},togglePlay(){window.__sp.toggled=(window.__sp.toggled||0)+1;},seek(){},destroy(){},addListener(k,f){(on[k]=on[k]||[]).push(f);},emit(k,d){(on[k]||[]).forEach(f=>f({data:d}));}};
  window.__sp.uris.push(opt.uri);window.__sp.ctrl=c;done(c);
 }});
};
async function pages(browser,width,opt={}){
 const ctx=await browser.newContext({viewport:{width,height:844},timezoneId:'Europe/London',reducedMotion:'reduce',...opt});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await ctx.addInitScript(fake);
 await ctx.route('**/*',r=>{
  const q=r.request(),u=new URL(q.url()),f=path.resolve(root,'.'+u.pathname);
  if(q.method()!=='GET'){errors.push('unexpected write');return r.abort();}
  return u.origin===origin&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort();
 });
 return {ctx,p,errors,open:async tail=>{await p.goto('about:blank');await p.goto(origin+'/index.html'+(tail||''),{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.onSpotifyIframeApiReady&&document.querySelector('.music-nav'));await p.evaluate(()=>window.__spStart());}};
}
async function check(browser,width){
 const name=browser.browserType().name()+' '+width,{ctx,p,errors,open}=await pages(browser,width),el=s=>p.locator(s);
 const now=()=>p.evaluate(()=>window.__sp.uris.at(-1).split(':').pop());
 const end=async()=>{const n=await p.evaluate(()=>window.__sp.uris.length);await p.evaluate(()=>window.__sp.ctrl.emit('playback_update',{position:199500,duration:200000,isPaused:false}));await p.waitForFunction(n=>window.__sp.uris.length>n,n);};
 try{
  await open();
  const shelf=el('.gh-shelf').filter({has:el('.gh-ranking')}).first();await shelf.scrollIntoViewIfNeeded();
  const title=(await shelf.locator('.gh-shelf-title').evaluate(e=>e.childNodes[0].textContent)).trim();
  const sids=await shelf.locator('.gh-card-play').evaluateAll(a=>[...new Set(a.map(b=>/playPreview\('(\w{22})'/.exec(b.getAttribute('onclick')||'')?.[1]).filter(Boolean))]);
  await shelf.locator('.gh-card-play[onclick*="'+sids[1]+'"]').first().click();
  // The whole player is here, nothing overlaps, and the sleeve says it is playing.
  assert.equal(await now(),sids[1]);
  assert.equal(await shelf.locator('.gh-card.is-playing').count(),1);
  for(const s of ['.rf-mp-tr [title="Previous track"]','.rf-pp','.rf-mp-tr [title="Next track"]','.on-open','.rf-prog','.mini-player-close'])assert.ok(await el('#mini-player '+s).isVisible(),s+' is missing on Discover');
  const boxes=await el('.rf-mp-tr>*,.rf-mp-right>*').evaluateAll(a=>a.filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect()).map(r=>[r.left,r.right]));
  boxes.forEach(([l,r],i)=>{assert.ok(l>=0&&r<=width+1,'a control is off the screen');if(i)assert.ok(l>=boxes[i-1][1]-1,'controls overlap '+JSON.stringify(boxes));});
  if(width>480)assert.equal(await el('.rf-next-mode').innerText(),'Plays next: '+title);
  // Next, Previous, and a track ending all walk the shelf.
  await el('.rf-mp-tr [title="Next track"]').click();assert.equal(await now(),sids[2]);
  await end();assert.equal(await now(),sids[3]);
  await el('.rf-mp-tr [title="Previous track"]').click();assert.equal(await now(),sids[2]);
  await p.evaluate(()=>document.activeElement?.blur());const was=await p.evaluate(()=>window.__sp.toggled||0);await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>window.__sp.toggled),was+1);
  // What's on: the right tune, its people, what follows, and it keeps up.
  await el('.on-open').click();await el('.rp.on').waitFor();
  assert.equal(await el('.rp.on').getAttribute('data-on-sid'),sids[2]);
  assert.equal(await el('.on-k').innerText(),'3 of '+sids.length+' in '+title);
  assert.ok(await el('.rf-room-body').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'wider than the screen');
  assert.equal(await el('.on-next [data-on=jump]').count(),Math.min(24,sids.length-3));
  await el('.on-next [data-on=jump]').nth(1).click();
  await p.waitForFunction(s=>document.querySelector('.rp.on')?.dataset.onSid===s,sids[4]);assert.equal(await now(),sids[4]);
  await end();await p.waitForFunction(s=>document.querySelector('.rp.on')?.dataset.onSid===s,sids[5]);
  await el('.on-mode').click();assert.match(await el('.on-next').innerText(),/Flow is on/);
  await el('.on-mode').click();assert.equal(await el('.on-next [data-on=jump]').count(),Math.min(24,sids.length-6));
  // Its links are pages, and Back returns to the music.
  const by=el('.on-t .rp-by a').first(),who=await by.innerText();await by.click();
  await p.waitForFunction(()=>/room=artist/.test(location.hash));assert.ok(await el('#mini-player.visible').count(),'the music stopped');
  await p.goBack();await el('.rp.on').waitFor();assert.equal(await el('.on-t .rp-by a').first().innerText(),who);
  await el('.on-open').click();await p.waitForFunction(()=>!document.querySelector('.rf-room.open'));
  assert.ok(await el('#mini-player.visible').count(),'closing the page stopped the music');
  // A record plays through, says so, and Flow carries on after its last track.
  await open('#room=record:Vila%7C2026');await el('.rp-play').click();
  const q=JSON.parse(await el('.rp-play').getAttribute('data-q'));assert.equal(await now(),q[0]);
  if(width>480)assert.equal(await el('.rf-next-mode').innerText(),'Plays next: Vila');
  for(let i=1;i<q.length;i++){await end();assert.equal(await now(),q[i]);}
  await end();assert.ok(!q.includes(await now()),'the record went round again');
  if(width>480)assert.equal(await el('.rf-next-mode').innerText(),'Plays next: Flow');
  // One line at the top of the page, on every width, with nothing pushed off it.
  assert.ok(await el('.rf-room-bar').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.offsetHeight<=60));
  assert.ok(await el('.rf-room-body').evaluate(e=>e.getBoundingClientRect().top-document.querySelector('.rf-room-bar').getBoundingClientRect().bottom<=1),'a second line is back');
  assert.ok(await el('.ax-section select:visible').count(),'Jump to is missing');
  // With nothing playing the page says so.
  await el('.mini-player-close').click();await open('#room=playing:now');await el('.on.is-empty').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS',name,'player, shelves that play on, What’s on, one line at the top');
 }finally{await ctx.close();}
}
/* Side by side from the Full archive, several pages deep, every button stays on screen. */
async function beside(browser){
 const {ctx,p,errors,open}=await pages(browser,1405),el=s=>p.locator(s);
 try{
  await open('?view=records');await el('#tbody tr[data-i="1"] .rf-name').first().click();await el('.rf-room.open .rf-room-bar').waitFor();
  await el('.rf-room-bar [data-nav=full]').click();await p.waitForFunction(()=>document.body.classList.contains('rf-split'));
  const fits=async at=>{await p.waitForTimeout(500);const r=await p.evaluate(()=>{const b=document.querySelector('.rf-room-bar'),k=[...b.querySelectorAll('button')].filter(e=>e.offsetWidth).map(e=>[e.dataset.nav||e.className,e.getBoundingClientRect()]);return {over:b.scrollWidth-b.clientWidth,out:k.filter(([,r])=>r.right>innerWidth).map(x=>x[0]),hit:k.filter(([,r],i)=>k.some(([,q],j)=>j>i&&r.right>q.left+1&&q.right>r.left+1)).map(x=>x[0]),close:!!b.querySelector('.rf-x').offsetWidth};});assert.deepEqual(r,{over:0,out:[],hit:[],close:true},at);};
  await fits('one deep');
  for(const go of ['record','artist','record']){const was=await p.evaluate(()=>location.hash);await el('.rf-room-body [data-go='+go+']:visible').first().click();await p.waitForFunction(h=>location.hash!==h,was);await fits(go);}
  await el('.rf-room-bar [data-nav=back]').click();await fits('after Back');await el('.rf-room-bar .rf-x').click();await p.waitForFunction(()=>!document.body.classList.contains('rf-room-open'));
  assert.deepEqual(errors,[]);console.log('PASS',browser.browserType().name(),'side by side toolbar fits');
 }finally{await ctx.close();}
}
/* A set, a changed list, a finished shelf and a record with several mixes all tell the truth. */
async function truth(browser){
 const {ctx,p,errors,open}=await pages(browser,1405),el=s=>p.locator(s);
 const on=async sid=>{if(!await el('.rf-room.open .rp.on').count())await el('.on-open').click();await p.waitForFunction(s=>document.querySelector('.rp.on')?.dataset.onSid===s,sid);};
 const now=()=>p.evaluate(()=>window.__sp.uris.at(-1).split(':').pop());
 const end=async()=>{const n=await p.evaluate(()=>window.__sp.uris.length);await p.evaluate(()=>window.__sp.ctrl.emit('playback_update',{position:199500,duration:200000,isPaused:false}));await p.waitForFunction(n=>window.__sp.uris.length>n,n);};
 try{
  // The list changes under the tune: no invented place, and Next starts the new list.
  await open('?view=records');await el('#search').fill('house');await p.waitForFunction(()=>filtered.length>0&&filtered.length<17000);
  const row=el('#tbody tr').filter({has:p.locator('.play-btn[onclick*=playPreview]')}).nth(3);await row.hover();await row.locator('.play-btn').click({force:true});
  const kept=await now();await on(kept);assert.match(await el('.on-k').innerText(),/^\d+ of [\d,]+ in the full archive list$/);
  await el('.rf-room-bar .rf-x').click();await el('#search').fill('jazz');await p.waitForFunction(s=>filtered.length<17000&&!filtered.some(t=>t.sid===s),kept);
  await on(kept);assert.equal(await el('.on-k').innerText(),'Playing now');
  const first=await p.evaluate(()=>filtered.find(t=>t.sid?.length===22).sid);await el('.rf-mp-tr [title="Next track"]').click();assert.equal(await now(),first);
  // A mix's remixer is on that mix only.
  const mixes=await p.evaluate(()=>[...new Set(DATA.filter(t=>t.al==='What You Gonna Ask For'&&t.sid).map(t=>t.sid))]);assert.ok(mixes.length>1);
  for(const sid of mixes){
   await p.evaluate(s=>playPreview(s,null),sid);await on(sid);await el('.on-who li').first().waitFor();await p.waitForTimeout(700);const title=await el('.on h2').innerText();
   assert.equal(/\bdego\b/i.test(await el('.on-who').innerText()),/dego/i.test(title),title);
  }
  // Pressing a sleeve lets go of a set that is playing.
  await open();const card=el('.gh-shelf-first .gh-card-play[onclick*=playPreview]');
  await p.evaluate(()=>{djSet=DATA.filter(t=>t.sid?.length===22).slice(0,3);playSet();});await p.waitForFunction(()=>_setPlaying);
  await card.first().click();assert.equal(await p.evaluate(()=>_setPlaying),false);assert.match(await el('.rf-next-mode').innerText(),/^Plays next: New in/);
  // A finished shelf hands to Flow, and going back to it starts it again.
  const shelf=await card.evaluateAll(a=>[...new Set(a.map(b=>/'(\w{22})'/.exec(b.getAttribute('onclick'))[1]))]);
  await card.last().click({force:true});await end();const flow=await now();assert.ok(!shelf.includes(flow));
  await on(flow);assert.equal(await el('.on-k').innerText(),'Flow');await el('.on-mode').click();
  assert.equal(await el('.on-k').innerText(),'Playing now');await el('.rf-mp-tr [title="Next track"]').click();assert.equal(await now(),shelf[0]);
  assert.deepEqual(errors,[]);console.log('PASS',browser.browserType().name(),'places, mixes, sets and Flow are told truly');
 }finally{await ctx.close();}
}
/* On a phone, Play on Discover still hands the tune to the Spotify app. */
async function phone(browser){
 const {ctx,p,errors,open}=await pages(browser,390,{isMobile:true,hasTouch:true});
 try{
  await p.addInitScript(()=>{window.__opened=[];window.open=u=>{window.__opened.push(u);return {closed:false};};});
  await open();await p.locator('.gh-shelf-first .gh-card-play').first().tap();
  assert.match(await p.evaluate(()=>window.__opened[0]||''),/^spotify:track:\w{22}$/);assert.equal(await p.locator('#mini-player.visible').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS chromium phone hands over to Spotify');
 }finally{await ctx.close();}
}
(async()=>{
 const run=async engine=>{const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});try{await Promise.all([...[1419,390,320].map(w=>check(b,w).catch(e=>{console.error(engine.name(),w,e.message.slice(0,500),(e.stack||'').match(/playing\.browser[^)]*/)?.[0]);throw e;})),truth(b),beside(b),...(engine===chromium?[phone(b)]:[])]);}finally{await b.close();}};
 await run(chromium);await run(webkit);
})().catch(e=>{console.error(String(e.message).slice(0,300));process.exitCode=1;});
