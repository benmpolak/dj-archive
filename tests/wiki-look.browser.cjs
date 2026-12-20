const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(18000);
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
 const dialog=el('#ax-look'),row=el('#tbody [data-quick-row]').first();
 await click(el('.music-nav [href="?view=records"]'));await row.waitFor();
 await click(row);await dialog.waitFor();await dialog.locator('.ql-follow').first().waitFor();
 const name=()=>dialog.locator('h2').innerText(),orig=await name();
 await click(el('[data-look=next]'));assert.notEqual(await name(),orig);await click(el('[data-look=prev]'));assert.equal(await name(),orig);
 await click(dialog.locator('.ql-follow').first());assert.notEqual(await name(),orig);
 await click(dialog.locator('[data-look=trail]'));
 await el('#ax-trail[open]').waitFor();
 assert.equal(await el('#ax-trail li').count(),2);
 assert.match(await el('#ax-trail [data-path-set]').innerText(),/2 tracks/);
 await p.keyboard.press('Escape');await el('#ax-trail').waitFor({state:'hidden'});
 assert.ok(await dialog.isVisible());
 await click(dialog.locator('[data-look=back]'));assert.equal(await name(),orig);
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await p.evaluate(()=>window.RF.go('artist','Leon Ware'));await el('.rf-h h2').filter({hasText:'Leon Ware'}).waitFor();
 const song=el('.rf-room .rf-jump[data-go=jump]').first();
 const title=await song.innerText();await click(song);await dialog.waitFor();assert.equal(await name(),title);
 await dialog.locator('.ql-follow').first().waitFor();
 assert.ok(await dialog.evaluate(e=>e.clientWidth+1>=e.scrollWidth));
 await click(dialog.locator('[data-look-page=dig]'));await el('.da-meta').waitFor();
 await click(el('.rf-room-bar [data-nav=back]'));await el('.rf-h h2').filter({hasText:'Leon Ware'}).waitFor();
 assert.equal(await song.innerText(),title);
 await click(el('.rf-trailbtn'));await click(el('[data-library=forks]'));
 await click(el('[data-path-view]').first());await click(el('#ax-trail li [data-stop="0"]'));
 await el('.ap-ribbon').waitFor();
 assert.ok((await el('.rf-room-body').innerText()).includes(orig));
 checkErrors();console.log("PASS",browser.browserType().name(),width,"quick view and follow via artist, filtered row and list");
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
