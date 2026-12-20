// Exercise the scanner inside the real archive closure with local files only.
// Run with PLAYWRIGHT_MODULE pointing to Playwright, or npm's default resolution.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://archive.test';
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const manifest=JSON.parse(read('wall/manifest.json'));
const scan=read('wiki/scan.js'), assembled=read('refresh.js');
const app=assembled.replace('/* END MUSIC WIKI */',()=>`
  ${assembled.includes(scan.trim())?'':scan}
  window.testScan=()=>{
    const node=document.createElement('main');
    node.className='wk-shell';
    node.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#121210;overflow:auto';
    document.body.appendChild(node);
    window.disposeScan=wikiScanner(node,wikiApi,i=>window.selection=String(DATA[i].did),text=>window.searchCode=text);
  };
`);

async function check(browser,width) {
  const phone=width<500;
  const ctx=await browser.newContext({viewport:{width,height:840},hasTouch:phone,reducedMotion:'reduce'});
  const page=await ctx.newPage(),errors=[],leaks=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await ctx.route('**/*',route=>{
      const r=route.request(),u=new URL(r.url()),file=path.resolve(root,'.'+u.pathname);
      if (u.protocol==='blob:') return route.continue();
      if (r.method()!=='GET'||r.url().includes('camera-test')||r.postData()) leaks.push(r.url());
      if (u.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) return route.abort();
      if(u.pathname==='/refresh.js') return route.fulfill({contentType:'text/javascript',body:app});
      return route.fulfill({path:file});
    });
    await page.goto(origin+'/index.html?view=records',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof window.testScan==='function');
    await page.addStyleTag({content:read('wiki/scan.css')});
    await page.evaluate(()=>window.testScan());
    const el=sel=>page.locator('.wsc '+sel), click=loc=>phone?loc.tap():loc.click();
    const fits=async()=>assert.ok(await page.locator('.wsc').evaluate(r=>r.scrollWidth<=r.clientWidth+1),'scanner width');
    assert.ok(await el('.wsc-panel').isHidden());
    await click(el('.wsc-toggle'));
    assert.equal(await el('input').first().getAttribute('capture'),'environment');
    await fits();
    // Generate inputs from real atlas tiles. Keep the tests offline and avoid
    // third-party photography or storing any user photo on disk.
    async function feed(idx,mode) {
      const bytes=await page.evaluate(async({idx,mode,manifest:m})=>{
        const c=document.createElement('canvas');c.width=600;c.height=mode==='barcode'?220:600;
        const g=c.getContext('2d');
        g.fillStyle='#eee';g.fillRect(0,0,c.width,c.height);
        if(mode.startsWith('barcode')) {
          // EAN-13 4006381333931. L G L L G G
          const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
          const R=L.map(s=>Array.from(s,n=>1-Number(n)).join('')), G=R.map(s=>s.split('').reverse().join(''));
          const bars='101'+L[0]+G[0]+L[6]+L[3]+G[8]+G[1]+'01010'+R[3]+R[3]+R[3]+R[9]+R[3]+R[mode==='barcode'?1:2]+'101';
          g.fillStyle='black';
          Array.from(bars,(b,i)=>{if(b==='1')g.fillRect(60+i*5,10,5,190);});
        } else if(mode!=='blank') {
          const atlas=new Image();atlas.src='wall/atlas.webp';await atlas.decode();
          g.translate(300,300);
          if(mode==='offset') { g.translate(96,-86);g.transform(.53,.05,-.05,.55,0,0); }
          if(mode==='angle') {
            g.rotate(.12);g.scale(.8,.8);
          }
          g.drawImage(atlas,idx%m.cols*m.tile,Math.floor(idx/m.cols)*m.tile,m.tile,m.tile,-300,-300,600,600);
          if(mode==='angle') {g.fillStyle='rgba(47,30,14,.3)';g.fillRect(-300,-300,600,600);}
        }
        return c.toDataURL('image/jpeg',.8).split(',')[1];
      },{idx,mode,manifest});
      await el('input').nth(phone?0:1).setInputFiles({name:'camera-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from(bytes,'base64')});
    }
    for(const [i,mode] of [[2,'flat'],[56,'angle'],[129,'angle']]) {
      await feed(i,mode);
      await el('.wsc-hit').first().waitFor();
      assert.equal(await el('.wsc-hit').count(),4);
      await fits();
      await click(el('.wsc-hit').first());
      assert.equal(await page.evaluate(()=>window.selection),String(manifest.ids[i]),'first choice for '+mode+' sample '+i);
      if(i===2 && process.env.SCAN_SHOTS) await page.screenshot({path:path.join(process.env.SCAN_SHOTS,'scan-'+width+'.png')});
    }
    const corner=el('[data-corner="0"]');
    const from=await corner.evaluate(e=>e.style.left);
    await corner.press('ArrowRight');
    assert.notEqual(await corner.evaluate(e=>e.style.left),from);
    await click(el('.wsc-reset'));
    assert.equal(await corner.evaluate(e=>e.style.left),from);
    await click(el('.wsc-turn'));
    await el('.wsc-hit').first().waitFor();
    await feed(2,'offset');
    await el('.wsc-hit').first().waitFor();
    // Match the affine transform above using the actual pointer controls.
    await el('.wsc-stage').scrollIntoViewIfNeeded();
    for(const [j,[x,y]] of [[252,34],[570,64],[540,394],[222,364]].entries()){
      const rect=await el('.wsc-stage').boundingBox();
      const handle=el('[data-corner="'+j+'"]'), box=await handle.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(rect.x+rect.width*x/600,rect.y+rect.height*y/600,{steps:6});
      await page.mouse.up();
      const got=await handle.evaluate(e=>[parseFloat(e.style.left),parseFloat(e.style.top)]);
      assert.ok(Math.abs(got[0]-x/6)<2 && Math.abs(got[1]-y/6)<2, 'crop handle '+j+' ended at '+got);
    }
    await el('.wsc-hit').first().waitFor();
    await click(el('.wsc-hit').first());
    assert.equal(await page.evaluate(()=>window.selection),String(manifest.ids[2]),'corrected crop');
    await feed(-1,'blank');
    await el('.wsc-message').filter({hasText:'Too little detail'}).waitFor();
    assert.equal(await el('.wsc-hit').count(),0);
    await feed(-1,'barcode-invalid');
    await el('.wsc-hit').first().waitFor();
    assert.ok(await el('.wsc-code').isHidden());
    await feed(-1,'barcode');
    const code=el('.wsc-code');
    await code.waitFor();
    assert.equal(await page.evaluate(()=>window.searchCode),undefined);
    await click(code);
    assert.equal(await page.evaluate(()=>window.searchCode),'4006381333931');
    await click(el('.wsc-clear'));
    assert.ok(await el('.wsc-desk').isHidden());
    await el('input').last().setInputFiles({name:'invalid.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
    await el('.wsc-alert').filter({hasText:'Couldn’t read'}).waitFor();
    await click(el('.wsc-toggle'));
    assert.ok(await el('.wsc-panel').isHidden());
    await page.evaluate(()=>window.disposeScan());
    assert.equal(await page.locator('.wsc').count(),0);
    assert.deepEqual(errors,[]); assert.deepEqual(leaks,[]);
    console.log('PASS',browser.browserType().name(),width,'local sleeve scanner, rotation, crop, barcode, errors, cleanup');
  } finally {await ctx.close();}
}
(async()=>{
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch(engine===chromium?{channel:'chrome',args:['--mute-audio']}:{});
    try{await Promise.all([1180,320].map(w=>check(browser,w)));}finally{await browser.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
