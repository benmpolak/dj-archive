const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(21000);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});

 const fit=async()=>assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 const checkErrors=()=>assert.deepEqual(errors,[]);

 const title=el('.da-meta h2'),why=el('.aw-link'),trail=el('.rf-trailbtn'),panel=el('#ax-trail');
 const snap=async name=>{if(process.env.DJ_CAPTURE)await p.screenshot({path:path.join(process.env.DJ_CAPTURE,name+'-'+width+'.jpg'),quality:80})};
 const label=el('.aw-link summary');
 const show=async expected=>{
   await label.waitFor();
   if(!await why.evaluate(x=>x.open))assert.match(await label.innerText(),expected);
   if(!await why.evaluate(x=>x.open))await click(label);
   await why.locator('.aw-body ul').first().waitFor();
   assert.match(await why.innerText(),expected);
   assert.ok(await why.evaluate(x=>x.scrollWidth<=x.clientWidth+1));
   await fit();
 };
 await click(el('.fr-ways [data-feat="go:place:people"]'));await click(el('.pl-tools [data-feat="go:dig:all"]'));
 await click(el('.db-feature .db-actions [data-go=dig]'));
 await title.filter({hasText:'Feels So Good'}).waitFor();
 assert.match(await label.innerText(),/Leon Ware/);
 await click(el('.da-grid article').filter({hasText:'Marvin Gaye'}).first().locator('.da-name'));
 await title.filter({hasText:'I Want You'}).waitFor();
 await show(/Leon Ware/);
 const proof=await why.innerText();
 assert.match(proof,/Writer, Vocals[\s\S]*Writer, Producer/);
 const names=why.locator('.aw-record strong');
 assert.deepEqual(await names.allTextContents(),['Feels So Good','I Want You']);
 await snap('proof');
 await click(why.locator('[data-aw=compare]'));await el('.cx-shell').waitFor();await fit();
 await p.goBack();await title.filter({hasText:'I Want You'}).waitFor();
 await why.locator('[data-aw=trail]').waitFor();await click(why.locator('[data-aw=trail]'));await panel.waitFor();
 const item=panel.locator('li').filter({hasText:'I Want You'}).filter({has:el('[aria-current=step]')});
 assert.match(await item.innerText(),/Leon Ware/);
 assert.ok(await panel.locator('[data-aw-listen]').isVisible());
 assert.ok(await panel.evaluate(x=>x.scrollWidth<=x.clientWidth+1));
 await snap('trail');
 await click(panel.locator('[data-keep]'));await panel.locator('input').fill('Two records');
 await click(panel.locator('[data-path-save]'));await p.keyboard.press('Escape');
 await click(why.locator('[data-aw=back]'));await title.filter({hasText:'Feels So Good'}).waitFor();
 await p.goForward();await title.filter({hasText:'I Want You'}).waitFor();await show(/Leon Ware/);
 await click(el('.rf-room-bar [data-nav=home]'));await el('[data-kept-home]').waitFor();
 await p.reload({waitUntil:'domcontentloaded'});
 await click(el('[data-kept-home]'));await click(panel.locator('[data-path-view]'));
 await click(panel.locator('li').last().locator('button'));await title.filter({hasText:'I Want You'}).waitFor();
 await show(/Leon Ware/);assert.deepEqual(await names.allTextContents(),['Feels So Good','I Want You']);
 await click(el('.music-nav [data-wk-index]'));
 await click(el('.ax-entry [data-feat="go:browse:wiki"]'));await click(el('.ab-items h2 a').first());
 await el('.lr-card').first().waitFor();
 assert.equal(await el('.lr-intro .wk-kicker').innerText().then(t=>t.toLowerCase()),'track ideas');
 const card=el('.lr-card').first(),note=await card.getAttribute('data-route-why');
 await click(card.locator('.lr-summary h3 a'));
 await el('.rf-room .rf-h').waitFor();
 await label.waitFor();assert.ok((await label.textContent()).includes(note.trim()));
 await snap('track');assert.ok(await why.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await click(label);await why.locator('[data-aw=set]').waitFor();
 await click(why.locator('[data-aw=set]'));await el('.ws-summary').waitFor();
 assert.match(await el('.ws-summary').innerText(),/2 tracks/);
 checkErrors();
 console.log('PASS',browser.browserType().name(),width,'Leon Ware proof, Back, Forward, saved trail, track ideas and set from actual pair');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{for(const w of [390,1419,320])await check(b,w);}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
