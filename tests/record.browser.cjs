// The single record page. Headless WebKit and local files only. Run after build.py.
const {webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const root = path.join(__dirname,'..'), origin = 'https://archive.test';

async function open(browser,width,url,late) {
  const page = await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  await page.route('**/*',async route=>{
    const u = new URL(route.request().url()), file = path.join(root,decodeURIComponent(u.pathname));
    if (u.origin !== origin || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
    if (late && file.endsWith('constellation.json')) await late;
    return route.fulfill({path:file}).catch(()=>{});
  });
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
  await page.goto(origin+url,{waitUntil:'domcontentloaded'});
  return {page,errors};
}
const at = (page,title) => page.waitForFunction(t=>document.querySelector('.rf-room.open .rp h2')?.textContent===t,title);
const fits = async page => assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('.rp-h,.rp-two,.rp-hist')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)),'the page fits its width');

async function check(browser,width) {
  // One page: head, reasons to dig, tracks by side, credits, history, copy.
  const {page,errors} = await open(browser,width,'/index.html?view=records#room=record:Vila%7C2026');
  await at(page,'Vila');
  const rp = page.locator('.rf-room.open .rp');
  await rp.locator('.rp-dig .rp-c b').first().waitFor();
  await fits(page);
  assert.equal(await rp.locator('.rp-tr li').count(),10,'a track filed under two spellings is listed once');
  const plays = (await rp.locator('.rp-tr .rp-pc').allTextContents()).reduce((n,x)=>n+(+x||0),0);
  assert.equal(+(await rp.locator('.rp-m b').textContent()),plays,'the total is the sum of the tracks');
  assert.deepEqual(await rp.locator('.rp-tracks h4').allTextContents(),['Side A','Side B']);
  assert(await rp.locator('.rp-acts [data-go=wall]').count(),'the sleeve wall is one step away');
  assert(await rp.locator('.rp-hist [data-go=playlist]').count() && await rp.locator('.rp-copy dt').count());
  assert(await rp.locator('.rp-doors .ax-choose').count(),'every track tool is still reachable');

  // A name opens that person's other records in place.
  const more = rp.locator('.rp-x').first();
  await more.click();
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  assert(await rp.locator('.rp-strip .rp-c').count());
  await more.click();
  assert.equal(await rp.locator('.rp-strip').count(),0);

  // A filter keeps to its reason, and the next page says why it was opened.
  await rp.locator('.rp-filt [data-k=people]').click();
  assert.equal(await rp.locator('.rp-filt [aria-pressed=true]').textContent(),'People');
  const card = rp.locator('.rp-dig .rp-c').first(), who = await card.locator('b').textContent();
  await card.click();
  await page.waitForFunction(()=>document.querySelector('.rf-room.open .rp h2')?.textContent!=='Vila');
  await page.locator('.rf-room-body').getByText(who).first().waitFor();
  await page.goBack();
  await at(page,'Vila');

  // Add the record to the set once, however often it is pressed.
  await rp.locator('[data-rp=set]').click();
  assert.equal(await page.evaluate(()=>djSet.length),10);
  await rp.locator('[data-rp=set]').click();
  assert.equal(await page.evaluate(()=>djSet.length),10);
  await page.evaluate(()=>{djSet.length=0;renderSet();});

  // The whole sleeve, front and back. Escape closes the sleeve, not the page.
  await rp.locator('.rp-artb').click();
  await page.locator('.rp-big [data-big=turn]').click();
  assert.match(await page.locator('.rp-big .rf-turn-b').textContent(),/Trenzinho/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('.rp-big'));
  await at(page,'Vila');

  // Mixes stay apart when the sleeve lists them apart.
  await page.evaluate(()=>RF.go('record','Judge Not (Ray Mang Mixes)|2018'));
  await at(page,'Judge Not (Ray Mang Mixes)');
  assert.equal(await rp.locator('.rp-tr .is-mine').count(),3);
  // One track here is tied to the band's earlier LP. The page keeps to the right pressing.
  await page.evaluate(()=>RF.go('record','Orbits|2025'));
  await at(page,'Orbits');
  assert.equal(await rp.locator('.rp-tracks>.rp-tr .is-mine').count(),9);
  assert.match(await rp.locator('.rp-m').textContent(),/SNDWLP199/);
  assert.match(await rp.locator('.rp-tracks').textContent(),/Also filed here.*Bliss - Part 2/s);
  // Various artists, and a title with nothing left once it is simplified.
  await page.evaluate(()=>RF.go('record','Gilles Peterson Presents International Anthem|2024'));
  await at(page,'Gilles Peterson Presents International Anthem');
  assert.equal((await rp.locator('.rp-by').textContent()).trim(),'Various Artists');
  await page.evaluate(()=>RF.go('record','シーナリィ|1976'));
  await at(page,'シーナリィ');
  await fits(page);
  assert.deepEqual(errors,[]);
  await page.close();
}
async function sparse(browser) {
  // Few links: the page waits for the wiki's credits, then adds them.
  let release; const late = new Promise(r=>release=r);
  const {page,errors} = await open(browser,390,'/index.html?view=records#room=record:It%20Goes%20On%7C2026',late);
  await at(page,'It Goes On');
  await page.waitForTimeout(600);
  assert(await page.locator('.rp-dig').isVisible());
  release();
  await page.locator('.rp-dig .rp-c b').first().waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
}
async function places(browser) {
  // Discover's card, the sleeve index and the wall's record window all give the same page.
  const {page,errors} = await open(browser,1280,'/index.html');
  const card = page.locator('.gh-shelf-first .gh-card').nth(1), name = await card.getAttribute('data-album');
  await card.locator('.gh-card-art').click();
  await at(page,name);
  await page.goBack();
  await page.waitForFunction(()=>!document.querySelector('.rf-room.open'));
  await page.evaluate(()=>RF.go('index','records'));
  const row = page.locator('.rf-room.open [data-go=record]').first();
  await row.click();
  await page.locator('.rf-room.open .rp').waitFor();
  assert.equal(await page.locator('.rf-sn.on,.gh-detail.open').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}
async function shared(browser) {
  // A title many artists use: the shelf walk and the cards stay with the right one.
  const {page,errors} = await open(browser,1280,'/index.html?view=records#room=record:Greatest%20Hits%7C2012%7CAl%20Green');
  await at(page,'Greatest Hits');
  const by = () => page.locator('.rp-h .rp-by').textContent();
  assert.equal(await by(),'Al Green');
  for (const d of ['-1','1']) {
    const was = await page.locator('.rp').getAttribute('data-record');
    await page.locator('.rp-walk [data-d="'+d+'"]').click();
    await page.waitForFunction(v=>document.querySelector('.rf-room.open .rp')?.dataset.record!==v,was);
    assert.equal(await by(),'Al Green','stepping along Al Green\'s records stays with Al Green');
  }
  await at(page,'Greatest Hits');
  // A guest named in one title and not the other is still the same track.
  await page.evaluate(()=>RF.go('record','Black Sands|2011'));
  await at(page,'Black Sands');
  assert.equal(await page.locator('.rp-tracks h4',{hasText:'Also filed here'}).count(),0);
  assert.equal(await page.locator('.rp-tr .is-not').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser = await webkit.launch();
  try { await Promise.all([check(browser,1280),check(browser,390),sparse(browser),places(browser),shared(browser)]); }
  finally { await browser.close(); }
  console.log('Record page checks passed');
})().catch(e=>{console.error(e);process.exit(1);});
