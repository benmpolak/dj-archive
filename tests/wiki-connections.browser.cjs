// Offline WebKit. Only the isolated test context gets a link or picks.
const {webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path'), assert = require('node:assert/strict');
const root = process.env.ARCHIVE_REVIEW_ROOT || path.resolve(__dirname,'..');
const base = 'https://archive.test';
const files = new Set(['index.html','music-home.css','music-home.js','music-core.js','refresh.js','refresh.css',
  'wiki/constellation.json','sleeve-notes.json','guest-art.json','discogs-covers.json','sleeves.json','add-ledger.json',
  'enrichment/discogs-connections.json','enrichment/discogs-artists.json','vinyl-records.json']);
async function run(browser,width) {
  const page = await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const u = new URL(route.request().url()), file = u.pathname.slice(1);
    return u.origin===base && files.has(file) ? route.fulfill({path:path.join(root,file)}) : route.abort();
  });
  const l = selector=>page.locator(selector);
  const open = async pair=>{
    await page.goto(base+'/index.html?view=records#room=links:'+pair,{waitUntil:'domcontentloaded'});
    await l('.cx-shell').waitFor();
  };
  const size = async () => {
    for(const sel of ['.cx-shell','.rf-room-body']) assert(await l(sel).evaluate(el=>el.scrollWidth<=el.clientWidth+1),sel+' overflows at '+width);
  };
  const seed='0sCeNwt8xRCMR4NhKpMyBe';
  await open(seed);
  await size();
  const count=await l('.cx-stop').count();
  assert(count>=3,'Real multi-record route');
  assert.equal(await l('.cx-bridge[data-kind=music]').count(),count-1);
  assert.match(await l('.cx-line').innerText(),/Larry Mizell/i);
  assert.doesNotMatch(await l('.cx-line').innerText(),/Mastered by|Lacquer cut|Engineer|Sleeve notes/i);
  // A middle stop can become either end. A suggestion must open exactly
  // the linked track, keep the advertised evidence, and return to this stop.
  const ids=()=>l('.cx-stop').evaluateAll(els=>els.map(el=>+el.dataset.index));
  const original=await ids();
  const back=async()=>{
    await page.goBack();
    await l('.cx-current .cx-steps').waitFor();
    assert.deepEqual(await ids(),original);
    assert.equal(await l('.cx-current').getAttribute('data-index'),String(original[1]));
  };
  await l('.cx-onward').nth(1).click();
  await size();
  const suggestion=l('.cx-current .cx-destination').first();
  const other=Number(await suggestion.getAttribute('data-i'));
  const reason=await suggestion.getAttribute('data-edge');
  await suggestion.click();
  await l('.cx-bridge').waitFor();
  assert.deepEqual(await ids(),[original[1],other]);
  assert.equal(await l('.cx-bridge').first().getAttribute('data-kind'),reason.split(':')[0]);
  await back();
  await l('.cx-current .cx-start').click();
  await l('.cx-bridge').waitFor();
  assert.equal((await ids())[0],original[1]);
  assert.equal((await ids()).at(-1),original.at(-1));
  await back();
  await l('.cx-current .cx-end').click();
  await l('.cx-bridge').waitFor();
  assert.equal((await ids())[0],original[0]);
  assert.equal((await ids()).at(-1),original[1]);
  await back();
  await l('.cx-current .cx-choose').click();
  await l('.cx-input input').press('Escape');
  assert.ok(await l('.cx-choose').evaluate(el=>document.activeElement===el));
  await l('.cx-current [data-wk-open=dig]').click();
  await l('.da-meta').waitFor();
  await back();
  await l('.cx-segment').first().click();
  await l('.cx-bridge').waitFor();
  assert.deepEqual(await ids(),original.slice(0,2));
  await back();
  await l('.cx-avoid').first().click();
  await l('.cx-reset').click();
  await l('.cx-collect').click();
  assert.equal(await l('.cx-stop .wk-pick[aria-pressed=true]').count(),count);
  await l('.cx-connect').click();
  const text = 'Private <em>memory</em>';
  await l('#wk-note').fill(text);
  await l('#wk-dialog form .primary').click();
  assert.equal(await l('.cx-note').count(),0);
  await l('.cx-private').click();
  assert.equal(await l('.cx-bridge[data-kind=mine] .cx-note').textContent(),text);
  assert.equal(await l('.cx-note em').count(),0);
  await l('.cx-onward').last().click();
  await l('.cx-current [data-wk-open=surf]').click();
  await l('.sf-head').waitFor();
  await page.goBack();
  await l('.cx-current .cx-steps').waitFor();
  assert.equal(await l('.cx-bridge[data-kind=mine] .cx-note').textContent(),text);
  assert(!await page.evaluate(t=>JSON.stringify(history.state).includes(t),text));
  await l('.cx-swap').click();
  await l('.cx-edit[data-side=To] b').filter({hasText:/Empyrean Isles/i}).waitFor();
  assert.equal(await l('.cx-bridge[data-kind=mine] .cx-note').textContent(),text);
  assert(!decodeURIComponent(page.url()).includes(text));
  await l('.cx-private').click();
  assert.equal(await l('.cx-note').count(),0);
  await l('.cx-edit[data-side=From]').click();
  await l('.cx-input input').fill('Dominoes');
  await l('.cx-result').filter({hasText:'Places And Spaces'}).first().click();
  await l('.cx-edit[data-side=From] b').filter({hasText:'Places And Spaces'}).waitFor();
  await l('.cx-edit[data-side=To]').click();
  await l('.cx-input input').fill('Stepping Into Tomorrow');
  await l('.cx-input input').press('Enter');
  await l('.cx-edit[data-side=To] b').filter({hasText:'Stepping Into Tomorrow'}).waitFor();
  await l('.cx-bridge summary').first().click();
  await size();
  await l('.cx-mode[data-mode=label]').click();
  assert(await l('.cx-proof [data-go=label]').count()>0);
  await l('.cx-mode[data-mode=playlist]').click();
  await l('.cx-bridge summary').first().click();
  await l('.cx-album [data-go=record]').first().click();
  await page.waitForFunction(()=>location.hash.includes('room=record:'));
  await page.goBack();
  await l('.cx-shell').waitFor();
  assert.equal(await l('[data-mode=playlist]').getAttribute('aria-pressed'),'true');
  assert.ok(await l('.cx-bridge details').first().evaluate(el=>el.open));
  await page.reload({waitUntil:'domcontentloaded'});
  await l('.cx-edit[data-side=To] b').filter({hasText:'Stepping Into Tomorrow'}).waitFor();
  assert.equal(await l('.cx-private').getAttribute('aria-pressed'),'false');
  await l('.cx-album [data-go=record]').first().click();
  await page.waitForFunction(()=>location.hash.includes('room=record:'));
  await page.goBack();
  await l('.cx-shell').waitFor();
  await open('1fs6jfw4daGEu61bKwW3ml~6jfyyklEZIOTYd69fZzacq');
  assert.equal(await l('.cx-line .cx-globe').count(),0,'Places must be an explicit choice');
  await l('.cx-mode[data-mode=place]').click();
  const city=l('.cx-line .cx-globe').filter({hasText:'Rio de Janeiro'}).first();
  const proof=city.locator('xpath=ancestor::div[contains(@class,"cx-proof")]');
  assert.match(await proof.textContent(),/Recording session.*Artist origin/);
  assert.equal(await proof.locator('a.cx-evidence[href^="https://"]').count(),2);
  if (!(await city.isVisible())) await l('.cx-bridge summary').first().click();
  await size();
  await city.click();
  await l('.wg-place h2').filter({hasText:'Rio de Janeiro'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Connections passed at '+width+'px');
  await page.close();
}
(async()=>{
  const browser=await webkit.launch({headless:true});
  try{for(const width of [1419,390,320]) await run(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
