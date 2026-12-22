// Discover's front page: one search box, one line of links, the five places. Run after build.py.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const phone=width<650,name=browser.browserType().name()+' '+width;
 const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:phone,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 const el=s=>p.locator(s),hit=l=>phone?l.tap():l.click();
 try{
  await ctx.route('**/*',r=>{
   const q=r.request(),u=new URL(q.url()),f=path.resolve(root,'.'+u.pathname);
   if(q.method()!=='GET'){errors.push('unexpected write');return r.abort();}
   return u.origin===origin&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort();
  });
  const open=async tail=>{await p.goto('about:blank');await p.goto(origin+'/index.html'+(tail||''),{waitUntil:'domcontentloaded'});};
  const closed=()=>p.waitForFunction(()=>!document.querySelector('.rf-room.open'));
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' is wider than the screen');
  await open();await el('#guest-hero.fr .fr-ways').waitFor();
  // The sleeves come first: the second shelf of controls no longer pushes them down.
  assert.ok(await el('.gh-shelf-first .gh-bin').evaluate(e=>e.getBoundingClientRect().top)<420,'New in starts too low at '+name);
  assert.equal(await el('#guest-hero input:visible').count(),1);
  await fits();
  assert.deepEqual(await el('#guest-hero .gh-shelf-title:visible').evaluateAll(a=>a.map(e=>e.childNodes[0].textContent)),
   ['New in','Just bought on vinyl','Heavy rotation','Heavy rotation, the year before','Unearthed recently','This decade','Ever']);
  const shown=await el('.gh-expand[data-n]').evaluateAll(a=>a.map(b=>[+b.dataset.n,b.closest('.gh-shelf').querySelector('.gh-bin').childElementCount]));
  assert.ok(shown.length>=7&&shown.every(([n,have])=>n===have),'Show all counts '+JSON.stringify(shown));
  // Empty box offers mixes, typing offers music, Enter takes the marked line.
  const box=el('#gh-input'),rows=el('#guest-hero .rf-suggest [role=option]');
  await hit(box);await rows.first().waitFor();
  assert.equal(await rows.count(),7);assert.match(await rows.first().innerText(),/Brazilian sunshine/);
  await box.fill('roy ayers');await p.waitForFunction(()=>/^Roy Ayers\b/.test(document.querySelector('#guest-hero .rf-sg-n')?.textContent||''));
  assert.equal(await rows.first().getAttribute('aria-selected'),'true');
  assert.match(await rows.nth(await rows.count()-2).innerText(),/Make a mix\s+25 tracks for “roy ayers”/);
  await box.press('Enter');await p.waitForFunction(()=>location.hash.includes('room=artist:'));
  await p.goBack();await closed();await el('#guest-hero').waitFor();
  // Fast typists get the same answer, and a bare style is a mix.
  await box.fill('');await box.pressSequentially('roy ayers');await box.press('Enter');await p.waitForFunction(()=>location.hash.includes('room=artist:'));
  await p.goBack();await closed();
  for(const [q,first] of [['house',/^Make a mix/],['dub',/^Make a mix/],['soul ii soul',/^Soul II Soul/]]){
   await box.fill(q);await p.waitForFunction(q=>document.querySelector('#guest-hero .rf-sg-f')?.textContent.includes('“'+q+'”'),q);assert.match(await rows.first().locator('.rf-sg-n').innerText(),first,q);
  }
  await box.fill('90s deep house');await p.waitForFunction(()=>/^Make a mix/.test(document.querySelector('#guest-hero .rf-sg-n')?.textContent||''));
  await box.press('Enter');await el('.dlr-overlay.visible,.dealer-overlay.visible,#dlr-input:visible').first().waitFor();
  assert.equal(await el('#dlr-input').inputValue(),'90s deep house');
  await open();await el('.fr-ways').waitFor();
  // The places. Between them they must hold real tools, none twice.
  const placed=[];
  for(const [key,title,strip] of [['playlists','Playlists',1],['people','People',1],['places','Places',0],['years','Your years',1],['sets','Sets',0]]){
   await hit(el('.fr-ways [data-feat="go:place:'+key+'"]'));
   const page=el('.pl[data-place='+key+']');await page.waitFor();
   assert.equal(await page.locator('h2').innerText(),title);
   assert.ok(await page.locator('.pl-tools b').evaluateAll(a=>a.length>2&&a.every(b=>b.textContent.trim())),key+' has an unnamed link');
   assert.ok(await el('.rf-room-body').evaluate(e=>e.scrollWidth<=e.clientWidth+1),key+' is wider than the screen');
   placed.push(...await page.locator('.pl-tools [data-feat]').evaluateAll(a=>a.map(b=>b.dataset.feat)));
   if(strip){
    await page.locator('.rp-row:not(.is-wait) a').first().waitFor();
    assert.ok(await page.locator('.rp-row a').count()>=10);
    const first=page.locator('.rp-row a').first(),want=await first.locator('b').innerText(),line=await first.locator('span').last().innerText();
    await hit(first);await p.waitForFunction(k=>!location.hash.includes('place:'),key);
    await p.waitForFunction(w=>document.querySelector('.rf-room-body')?.textContent.includes(w),want);
    // The figure on the card must be the figure on the page it opens.
    const n=+line.replace(/,/g,'').match(/(\d+) track/)[1];
    if(key==='people')await p.waitForFunction(n=>new RegExp('(^|\\D)'+(n-1)+' other track').test(document.querySelector('.da-people [aria-pressed=true]')?.textContent||''),n);
    if(key==='years')assert.match((await el('.rf-room-body').innerText()).replace(/,/g,''),new RegExp('\\b'+n+' added'));
    await p.goBack();await page.waitFor();
   }else assert.equal(await page.locator('.rp-row').count(),0);
   await p.goBack();await closed();
  }
  assert.equal(placed.length,new Set(placed).size);
  await hit(el('.fr-ways [data-feat="go:contents:all"]'));await el('.ax-entry').first().waitFor();
  const tools=await el('.ax-entry [data-feat]').evaluateAll(a=>a.map(b=>b.dataset.feat));
  assert.ok(tools.length>=53);assert.deepEqual(placed.filter(r=>!tools.includes(r)),[],'A place links to something All tools does not have');
  for(const [key,title] of [['playlists','Playlists'],['people','People'],['places','Places'],['years','Your years'],['sets','Sets'],['','Records'],['','More']])
   assert.ok(await el('[data-ax-cat="'+title+'"]').count(),title+' is missing from All tools');
  // A place has its own address, and its tools and shelves work from there.
  await open('?view=records#room=place:years');await el('.pl[data-place=years]').waitFor();
  await hit(el('.pl-tools [data-feat="shelf:long"]'));await closed();await p.waitForTimeout(400);
  const y=await el('.gh-long-shelf[data-long=decade]').evaluate(e=>e.getBoundingClientRect().top);
  assert.ok(y>40&&y<140,'This decade lands at '+y+' on '+name);
  assert.match(await el('.ax-shelf-back').innerText(),/Your years/);
  await hit(el('.ax-shelf-back'));await el('.pl[data-place=years]').waitFor();
  // Crates open their own page.
  await open();await hit(el('.fr-crates [data-feat^="go:crate:"]').first());
  await p.waitForFunction(()=>/room=crate/.test(location.hash));
  // The old front page keeps its own layout.
  await open('?og');await el('#guest-hero .gh-chips').waitFor();
  assert.equal(await el('.fr-ways').count(),0);assert.ok(await el('#gh-select').isVisible());assert.ok(await el('.gh-longview summary').isVisible());
  assert.deepEqual(errors,[]);console.log('PASS',name,'one box, five places, shelves, addresses and the OG page');
 }finally{await ctx.close();}
}
(async()=>{
 const run=async engine=>{const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});try{await Promise.all([1419,390,320].map(w=>check(b,w).catch(e=>{console.error(engine.name(),w,e.message.slice(0,600),(e.stack||'').match(/discover-front[^)]*/)?.[0]);throw e;})));}finally{await b.close();}};
 await run(chromium);await run(webkit);
})().catch(()=>{process.exitCode=1});
