// Local archive only. Credit graph hit targets, source scopes, navigation and hand-off.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
async function check(browser,width){
  const phone=width<650;
  const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:phone,reducedMotion:'reduce'});
  try{
    const page=await ctx.newPage(),errors=[],writes=[];
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,420));});
    await ctx.route('**/*',r=>{
      const request=r.request(),url=new URL(request.url()),f=path.resolve(root,'.'+url.pathname);
      if(request.method()!=='GET'){writes.push(url.pathname);return r.abort();}
      if(url.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
      return r.fulfill({path:f});
    });
    const el=s=>page.locator('.ww-wrap '+s);
    const click=l=>phone?l.tap():l.click();
    const hit=k=>click(el('[data-ww="'+k+'"]').first());
    const visit=s=>page.goto(origin+'/index.html?view=records#room=web:'+s,{waitUntil:'domcontentloaded'});
    const identities=sel=>el(sel).evaluateAll(nodes=>nodes.map(n=>n.dataset.person||n.dataset.row));
    const covers=()=>identities('button.ww-record');
    async function geometry(){
      await el('.ww-edges path[data-branch]').first().waitFor({state:'attached'});
      const issues=await el('.ww-field').evaluate(async field=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const problems=[];
        for(const root of [field.parentElement,...field.querySelectorAll('.ww-node')]){
          if(root.scrollWidth>root.clientWidth+1)problems.push('overflow '+root.className);
        }
        for(const arm of field.querySelectorAll('.ww-arm')){
          const nodes=[field.querySelector('.ww-hub'),...arm.querySelectorAll('.ww-node')];
          const edges=field.querySelectorAll('path[data-branch="'+arm.dataset.arm+'"]');
          if(nodes.length!==edges.length+1)problems.push('edge count');
          edges.forEach((edge,n)=>{
            for(const step of [0,1]){
              const p=edge.getPointAtLength(step*edge.getTotalLength()).matrixTransform(edge.getScreenCTM());
              const target=nodes[n+step], r=(target.querySelector('.ww-cover')||target).getBoundingClientRect();
              if(Math.hypot(r.left+r.width/2-p.x,r.top+r.height/2-p.y)>2)problems.push('line missed '+target.textContent);
              if(step && p.y>0&&p.y<innerHeight && p.y>field.getBoundingClientRect().top){
                const hit=document.elementFromPoint(p.x,p.y)?.closest('button.ww-node');
                if(hit&&hit!==target)problems.push('overlap');
              }
            }
          });
        }
        return problems;
      });
      assert.deepEqual(issues,[]);
      for(const nodes of [await covers(),await identities('button.ww-person')]){
        assert.equal(nodes.length,new Set(nodes).size,'duplicate end points');
      }
    }
    await visit('52xaJc4wvVDV4KJMEnerF1');
    await el('.ww-hub.ww-record').waitFor();
    assert.match(await el('.ww-hub').innerText(),/I Want You/);
    await geometry();
    const leon=el('button[data-person="leon ware"]');
    await click(leon);
    const proof=el('.ww-proof[data-credit="leon ware"]').first();
    assert.match(await proof.innerText(),/Writer, Producer, Rhythm arranger/);
    assert.ok(await proof.locator('a[href*="qobuz.com"]').count());
    if(phone){
      await hit('return');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.person),'leon ware');
    }
    // Find a specific next turn on Leon's branch. Back must reopen the
    // branch with the same search and graph selection.
    await click(el('.ww-options summary'));
    const branch=el('.ww-option .nw-open'), local=el('.ww-options input');
    await branch.first().waitFor();
    const name=(await branch.first().innerText()).replace(/ →$/,'');
    await local.fill(name);
    const found=await branch.allTextContents();
    await click(branch.first());
    await el('.ww-hub.ww-record .ww-copy>span').filter({hasText:name}).waitFor();
    await page.goBack();
    await local.waitFor();
    assert.equal(await local.inputValue(),name);
    assert.deepEqual(await branch.allTextContents(),found);
    assert.equal(await leon.getAttribute('aria-pressed'),'true');
    await click(el('.ww-options summary'));
    const first=await covers();
    await hit('another');
    assert.notDeepEqual(await covers(),first);
    const alternate=await covers();
    await geometry();
    await hit('person');
    await el('.ww-hub.ww-person').waitFor();
    assert.match(await el('.ww-hub').innerText(),/Leon Ware/);
    await geometry();
    const start=await covers();
    await hit('next');
    assert.notDeepEqual(await covers(),start);
    await hit('prev');
    assert.deepEqual(await covers(),start);
    await hit('filter');
    assert.doesNotMatch(await el('.ww-facts').innerText(),/sleeve/i);
    assert.equal(await el('.ww-top [data-ww=filter]').getAttribute('aria-pressed'),'true');
    await hit('filter');
    const graph=el('.ww-arm').first();
    await graph.locator('.ww-mid').focus();
    await graph.locator('.ww-mid').press('ArrowDown');
    assert.notEqual(await el('.ww-selected').getAttribute('data-arm'),'0');
    await click(graph.locator('.ww-mid'));
    assert.equal(await el('.ww-selected').getAttribute('data-arm'),'0');
    await hit('another');
    await geometry();
    if(!phone){
      await page.setViewportSize({width:630,height:970});
      await page.locator('.ww-wrap.ww-compact').waitFor();
      await geometry();
      await page.setViewportSize({width,height:900});
      await page.locator('.ww-wrap:not(.ww-compact)').waitFor();
      await geometry();
    }
    await page.goBack();
    await el('.ww-hub.ww-record').waitFor();
    assert.deepEqual(await covers(),alternate);
    const title=await el('.ww-selected .ww-end .ww-copy>span').textContent();
    await hit('record');
    await el('.ww-hub.ww-record .ww-copy>span').filter({hasText:title}).waitFor();
    await geometry();
    await page.goBack();
    await leon.waitFor();
    const count=(await covers()).length+1;
    assert.ok(await el('.ww-detail .rf-play').count()>0);
    const queue=JSON.parse(await el('.ww-bottom [data-q]').getAttribute('data-q'));
    assert.equal(queue.length,new Set(queue).size);
    await hit('pick');
    assert.equal(Number(await page.locator('.wk-bar [data-wk-count]').innerText()),count);
    await hit('set');
    await page.locator('.ws-summary').waitFor();
    assert.match(await page.locator('.ws-summary').innerText(),new RegExp(count+' tracks'));
    // With only a credited lead artist, the selected branch can still
    // turn through other records. New credit imports may add more branches.
    await visit('0UAu4pJ44T9X2AmaUh1hHO');
    await el('.ww-hub.ww-record').waitFor();
    await geometry();
    if(await el('.ww-spare').count()){
      const old=await covers();
      await click(el('.ww-spare').first());
      assert.notDeepEqual(await covers(),old);
      await geometry();
    }
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
    console.log('PASS',browser.browserType().name(),width,'web geometry, roles, navigation, paging, picks, set');
  }finally{await ctx.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const b=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try{await Promise.all([1400,390,320].map(w=>check(b,w)));}
    finally{await b.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
