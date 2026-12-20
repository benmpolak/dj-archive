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
   if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   return r.fulfill({path:f});
 });
 await p.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});


 const back=el('.rf-room-bar [data-nav=back]'),item=el('.ab-items h2 :is(a,button)').first();
 const title=el('.ag-heading h1'),search=el('.db-filters input');
 const tools=async key=>{
   await click(el('.music-nav [data-wk-index]'));
   await click(el('.ax-entry [data-feat="go:browse:'+key+'"]'));
   await title.waitFor();
 };
 async function fit(){
   assert.ok(await el('.wk-shell').evaluate(e=>e.scrollWidth<=e.clientWidth+1),await title.innerText());
 }
 const query=async term=>{
   await search.fill(term);await search.press('Enter');
 };
 await tools('wiki~Recent plays');
 await fit();
 const dates=await el('.ab-items article p').allInnerTexts();
 assert.ok(dates.length>1);
 const months=dates.map(line=>Date.parse('1 '+line.match(/Last played (\w+ \d{4})/)[1]));
 assert.ok(months.every((v,i)=>!i||v<=months[i-1]));
 await tools('mine~Eras');
 await query('Prehistory');
 assert.equal(await el('.ab-total').innerText(),'1 match');
 await click(item);await title.filter({hasText:'Prehistory'}).waitFor();await fit();
 await click(item);await el('.wm-head').waitFor();
 await click(back);await title.filter({hasText:'Prehistory'}).waitFor();
 await click(back);await title.filter({hasText:'Eras'}).waitFor();
 assert.equal(await search.inputValue(),'Prehistory');
 await click(el('[data-ab-label=Trips]'));
 const datesLabel=await item.innerText();
 await click(item);await el('[data-ab-rename]').waitFor();await fit();
 assert.equal(await title.innerText(),datesLabel);
 assert.ok(await el('.ab-items h2').count()>0);
 await click(el('[data-ab-rename]'));await el('#wm-trip').waitFor();
 await p.keyboard.press('Escape');await el('#wm-trip').waitFor({state:'hidden'});
 await click(back);await title.filter({hasText:'Trips'}).waitFor();
 await click(el('[data-ab-label="Listening years"]'));await click(item);await title.filter({hasText:'On repeat'}).waitFor();
 await fit();
 await tools('globe');
 await query('Brazil');assert.equal(await item.innerText(),'Brazil');
 await tools('parallel~First plays');
 await query('2026');
 const yearCount=(await el('.ab-items article p').first().innerText()).split(' tracks')[0];
 await click(item);await el('.pu-summary').waitFor();
 assert.ok((await el('.pu-summary').innerText()).startsWith(yearCount+' tracks first played in 2026'));
 await tools('mine');
 await query('Soul & Disco revival');
 const matched=(await el('.ab-items article p').first().innerText()).split(' matched tracks')[0];
 await click(item);await el('.pw-ways').waitFor();
 assert.ok((await el('.pw-ways header').innerText()).includes(matched+' matched tracks'));
 await tools('finds~My stories');
 await click(el('.ab-empty a'));await item.waitFor();await click(item);
 await el('.wf-head [data-wf-edit]').waitFor();
 await click(back);await title.filter({hasText:'Finds'}).waitFor();
 await click(back);await title.filter({hasText:'My stories'}).waitFor();
 await tools('wiki~My picks');await click(el('.ab-empty a'));await item.waitFor();
 await click(el('.ab-items [data-wk-pick]').first());
 await click(back);await title.filter({hasText:'My picks'}).waitFor();
 await item.waitFor();await fit();
 const toSet=el('[data-ab-studio]');
 assert.match(await toSet.innerText(),/1 pick to Set studio/i);
 await click(toSet);await el('.ws-track').first().waitFor();
 assert.equal(await el('.ws-track').count(),1);
 await click(back);await title.filter({hasText:'My picks'}).waitFor();
 await click(el('.ab-items [data-wk-pick]').first());await el('.ab-empty a').waitFor();
 assert.equal(await toSet.isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS',browser.browserType().name(),width,'months, eras, trips, years, exact countries, counts, empty states and Back');
 }finally{await ctx.close();}
}
(async()=>{
 for(const engine of [chromium,webkit]){
 const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
 try{await Promise.all([1419,320,390].map(w=>check(b,w)));}finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
