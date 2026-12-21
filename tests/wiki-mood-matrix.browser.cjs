// Exercise all endpoint pairs with the actual in-browser archive indexes.
// The hook exists only in the copy served to this isolated browser.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{
  const browser=await b.newContext({serviceWorkers:'block'});
  await browser.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url()),f=path.resolve(root,'.'+u.pathname);
    if(req.method()!=='GET'||u.origin!=='https://archive.test'||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
    if(f===path.join(root,'refresh.js'))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(f,'utf8').replace('function wikiSounds(host,s,X){',
      'function wikiSounds(host,s,X){ window.inspectMoods={lib:soundLibrary(),moodSequence,moodCrate,wikiSelector};')});
    return r.fulfill({path:f});
  });
  const p=await browser.newPage();
  await p.goto('https://archive.test/index.html?view=records#room=browse:sounds',{waitUntil:'domcontentloaded'});
  await p.locator('.sj-cloud').waitFor();
  const stats=await p.evaluate(()=>{
    const {lib,moodSequence,moodCrate,wikiSelector}=window.inspectMoods;
    const {records}=wikiSelector(),res={count:0,crates:{},reasons:{},longest:0};
    const check=(condition,pair)=>{if(!condition)throw Error(pair)};
    const hand=[...lib.moodPicks.values()].flatMap(o=>o.items);
    check(hand.length===60&&new Set(hand).size===60,'ten different opening journeys');
    for(const a of lib.moods)for(const z of lib.moods)if(a!==z)for(const limited of [false,true]){
      const start=performance.now();
      const {items,why}=moodSequence(lib,a,z,-1,0,new Set(),limited);
      res.longest=Math.max(res.longest,Math.round(performance.now()-start));
      const pair=[a.name,z.name,limited].join(' / '),mood=items.map(i=>DATA[i].vb);
      check(items.length===6&&why.length===6&&why.every(Boolean),pair);
      check(mood[0]===a.name&&mood[1]===a.name&&mood[4]===z.name&&mood[5]===z.name&&mood[2]===mood[3]&&![a.name,z.name].includes(mood[2]),pair+' moods');
      check(items.every(i=>records[i].eligible&&DATA[i].sid.length===22),pair+' eligibility');
      check(!limited||items.every(i=>DATA[i].pc>0&&DATA[i].pc<=5),pair+' rare');
      check(new Set(items.map(i=>records[i].lead)).size===6,pair+' duplicate lead');
      const crates=new Set(items.map(moodCrate)).size;
      check(crates>=4,pair+' only '+crates+' crates');
      res.crates[crates]=(res.crates[crates]||0)+1;
      for(const cue of why.slice(1)){
        const type=cue.startsWith('Stay with')||cue.startsWith('Change to')?'mood':cue.startsWith('Together on')?'playlist':cue.startsWith('Shared genre')?'genre':cue.startsWith('Both tagged')?'tag':cue.endsWith(' BPM')?'pace':'credits or song';
        res.reasons[type]=1+(res.reasons[type]||0);
      }
      if(!limited&&a.name==='Ambient'&&z.name==='Peak Time')res.example=items.map((i,n)=>[DATA[i].t,moodCrate(i),why[n]]);
      res.count++;
    }
    return res;
  });
  assert.equal(stats.count,180);
  console.log('PASS mood destinations and less played',JSON.stringify(stats));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
