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

 const dir=el('.ax-directory'),gig=dir.locator('[data-feat="href:gigs.html"]');
 await click(el('.music-nav [data-wk-index]'));await dir.waitFor();
 await gig.evaluate(a=>a.scrollIntoView({block:'center'}));
 const scroll=()=>el('.rf-room-body').evaluate(x=>x.scrollTop);
 const previous=await scroll();assert.ok(previous>400);
 await click(gig);await p.waitForURL(/gigs\.html/);
 if(width>800){
   await click(p.getByText('Next 30 days',{exact:true}).first());
   await click(el('#filters-toggle'));
   await click(p.getByText('Jazz',{exact:true}).first());
 }
 await p.goBack();await gig.waitFor();
 await p.waitForFunction(expected=>Math.abs(document.querySelector('.rf-room-body').scrollTop-expected)<12,previous,{timeout:3600});
 assert.ok(await gig.evaluate(x=>x.getBoundingClientRect().bottom<innerHeight+2));
 const find=dir.locator('input');
 await find.fill('gigs');await click(gig);await p.waitForURL(/gigs\.html/);
 await p.goBack();await gig.waitFor();
 assert.equal(await find.inputValue(),'gigs');
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'Gig Radar returns to All tools at original position, then to filtered search');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
