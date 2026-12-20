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

 const tools=el('.music-nav [data-wk-index]');
 const dir=el('.ax-directory');
 const choose=async key=>click(dir.locator('[data-feat="shelf:'+key+'"]'));
 await click(tools);await dir.waitFor();
 for(const [key,group] of [['recent','My history'],['long','My history'],['new','Discover'],['style','Discover']]){
   const cat=dir.locator('[data-ax-cat="'+group+'"]');
   await click(cat);
   await choose(key);
   const home=el('#guest-hero .ax-shelf-back');
   await home.waitFor();
   assert.match(await home.innerText(),new RegExp(group));
   if(key==='recent'||key==='new')await p.goBack();else await click(home);
   await dir.waitFor();
   assert.equal(await cat.getAttribute('aria-pressed'),'true');
   if(key==='recent'){
     await p.goForward();await home.waitFor();await click(home);await dir.waitFor();
     assert.equal(await cat.getAttribute('aria-pressed'),'true');
   }
 }
 await click(dir.locator('[data-ax-cat="Browse"]'));await click(dir.locator('[data-feat=records]'));
 await dir.waitFor({state:'hidden'});
 const inp=el(width<700?'#mobile-search':'#search');
 await inp.fill("Talking Drums");
 await click(el('.rf-suggest:visible .rf-sg-i').filter({hasText:/Talking Drums/i}).first());
 await el('.rf-room.open .rf-h h2').waitFor();
 await click(el('.rf-home'));await el('.rf-room.open').waitFor({state:'hidden'});
 await p.waitForTimeout(470);
 assert.equal((await inp.inputValue()).toLowerCase(),'talking drums');
 assert.ok(await el('#tbody tr[data-i]').first().isVisible());
 checkErrors();
 console.log('PASS',browser.browserType().name(),width,'shelf routes, Back, Forward, categories, full list and returning to search');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
