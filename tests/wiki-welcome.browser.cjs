const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(18500);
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
 await el('.ax-welcome').waitFor();
 const nav=el('.music-nav [data-wk-index]'),directory=el('.ax-directory'),field=directory.locator('input');
 const inside=async locator=>assert.ok(await locator.evaluate(e=>{
   const r=e.getBoundingClientRect();
   return r.width>1&&r.x>=0&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
 }),await locator.getAttribute('class')||await locator.innerText());
 const back=el('.rf-room-bar [data-nav=back]');
 const home=el('.rf-room-bar [data-nav=home]');
 await p.evaluate(()=>{document.querySelector('.music-nav a[href="?view=saved"]').style.display='inline-flex';});
 await inside(nav);if(width>=385)await inside(el('.rf-launch-search'));
 const menu=el('.music-nav a:not(.music-brand):visible');
 assert.deepEqual((await menu.allInnerTexts()).filter(t=>t!=='Saved'),['Discover','Full archive','All tools','Gigs','The Dial']);
 for(let i=0;i<await menu.count();i++)await inside(menu.nth(i));
 assert.deepEqual(await el('.fr-ways a').allInnerTexts(),['Playlists','People','Places','Your years','Sets','Sleeve wall','All tools']);
 await click(el('.fr-ways [data-feat="go:place:playlists"]'));await click(el('.pl-tools [data-feat="go:browse:mine"]'));
 await el('.ab-items h2').first().waitFor();await fit();
 assert.equal(await el('.db-filters input').getAttribute('placeholder'),'Search playlists');
 assert.equal(await el('.wk-bar nav').isVisible(),false);
 await click(el('.wk-more'));await el('[data-list-tab=globe]').waitFor();await fit();
 await click(el('.wk-more'));await click(el('.ab-items h2 a').first());
 await el('.wp-shelf').waitFor();
 await click(home);await el('.ax-welcome').waitFor();
 await el('.ax-resume [data-resume-stop]').waitFor();assert.match(await el('.ax-resume [data-resume-stop]').innerText(),/Soul & Disco revival/);
 await click(nav);await field.waitFor();await inside(field);
 const routes=await directory.locator('.ax-entry [data-feat]').evaluateAll(els=>els.map(a=>a.dataset.feat));
 assert.ok(routes.length>=50);assert.equal(routes.length,new Set(routes).size);
 assert.ok(await directory.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 await field.fill('who played');assert.ok(await directory.locator('[data-feat="go:dig:all"]').isVisible());
 await field.fill('nothing matches this phrase');await el('.ax-empty').waitFor();
 await click(el('.ax-empty [data-ax-cat]'));assert.equal(await field.inputValue(),'');
 await click(el('[data-ax-cat=Places]'));assert.equal(await el('.ax-groups h2').count(),1);
 await field.fill('trips');await click(el('[data-ax-pin="go:browse:mine~Trips"]'));
 await field.press('ArrowDown');await p.keyboard.press('Enter');
 await el('[data-ab-label=Trips][aria-pressed=true]').waitFor();await el('.ab-items h2').first().waitFor();await fit();
 await click(back);await field.waitFor();assert.equal(await field.inputValue(),'trips');
 await click(home);await el('#ax-pins a').first().waitFor();
 await p.reload({waitUntil:'domcontentloaded'});
 await click(el('#ax-pins [data-feat="go:browse:mine~Trips"]'));
 await el('[data-ab-label=Trips][aria-pressed=true]').waitFor();
 await click(nav);await click(el('[data-ax-cat=Starred]'));
 assert.equal(await el('.ax-entry').count(),1);await click(el('.ax-pin'));
 await el('.ax-empty').waitFor();await click(el('.ax-empty [data-ax-cat]'));
 await field.fill('samples');await click(el('.ax-entry [data-feat="go:web:songs"]'));
 await p.waitForURL(/room=web:songs/);await click(back);await field.waitFor();
 await field.fill('Heavy rotation');await click(el('.ax-entry [data-feat="shelf:recent"]'));
 await p.waitForTimeout(370);
 const y=await el('.gh-rotation[data-period=recent]').evaluate(e=>e.closest('.gh-shelf').getBoundingClientRect().top);
 assert.ok(Math.abs(y-72)<9,'Heavy rotation heading at '+y+' on '+width);
 await p.evaluate(()=>window.scrollTo(0,0));
 await click(nav);await field.fill('set studio');await click(el('.ax-entry [data-feat="go:studio:all"]'));
 await el('.wk-studio').waitFor();await fit();
 checkErrors();console.log("PASS",browser.browserType().name(),width,"Discover, tools, list paths, keyboard, favourites, shelf jumps and Back");
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
