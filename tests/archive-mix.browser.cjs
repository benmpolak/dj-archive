const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:962},hasTouch:width<650,timezoneId:'Europe/London',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,400));});
 p.setDefaultTimeout(16000);
 const el=sel=>p.locator(sel),click=loc=>width<650?loc.tap():loc.click();
 try{
 await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()), f=path.resolve(root,'.'+u.pathname);
   if(req.method()!=='GET') {errors.push('unexpected write');return r.abort();}
   if(u.hostname==='open.spotify.com'&&u.pathname==='/oembed')return r.fulfill({json:{},headers:{'Access-Control-Allow-Origin':'*'}});
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });


 await p.goto(origin+'/index.html?view=records',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof window.archiveMixAffinity==='function');
 const result=await p.evaluate(async()=>{
   const seed=DATA.find(t=>t.sid==='52xaJc4wvVDV4KJMEnerF1');
   await instantMix(seed);
   const ids=djSet.map(t=>t.sid);
   const focus=djSet.at(-1);
   const bonus=window.archiveMixAffinity(focus);
   const candidates=findSimilarTracks(focus,8);
   const scores=candidates.map(t=>bonus(t));
   return {ids,scores,same:bonus(focus)===-Infinity,helper:document.querySelectorAll('#transition-helper .th-track').length};
 });
 assert.equal(result.ids.length,12);
 assert.equal(new Set(result.ids).size,12);
 assert.ok(result.same&&result.helper);
 assert.ok(result.scores.some(n=>n!==0)&&result.scores.every(Number.isFinite));
 await p.evaluate(async()=>{await buildSetFrom(DATA.find(t=>t.sid==='52xaJc4wvVDV4KJMEnerF1'));});
 assert.equal(await p.evaluate(()=>djSet.length),10);
 await p.evaluate(async()=>{await extendSetlist();});
 assert.ok(await p.evaluate(()=>djSet.length>10&&djSet.length<=15));
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'quick sets, instant mix, extension and transition suggestions');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
