// Headless WebKit, temporary storage and local assets only. Run after build.py.
const {webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.env.ARCHIVE_REVIEW_ROOT || path.join(__dirname,'..');
const origin = 'https://archive.test';
const files = ['index.html','music-home.css','music-home.js','music-core.js','refresh.css','refresh.js'];

async function check(browser,width) {
  const page = await browser.newPage({viewport:{width,height:817},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.route('**/*',route=>{
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1);
    return url.origin===origin && files.includes(file) ? route.fulfill({path:path.join(root,file)}) : route.abort();
  });
  await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
  await page.goto(origin+'/index.html',{waitUntil:'load'});
  const shelf = page.locator('.gh-shelf-first');
  const cards = shelf.locator('.gh-card');
  const toggle = shelf.locator('.gh-expand');
  const scroll = () => shelf.locator('.gh-bin').evaluate(b=>b.scrollLeft);
  // Phones swipe. Anything wider has arrows.
  const along = async s => {
    if (width>640) await s.locator('.gh-shelf-arrow.next').click();
    else { assert.equal(await s.locator('.gh-shelf-arrow.next').isVisible(),false); await s.locator('.gh-bin').evaluate(b=>{b.scrollLeft=b.clientWidth;}); }
  };
  await along(shelf);
  assert(await scroll() > 0);
  const position = await scroll();
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.equal(await shelf.locator('.gh-bin').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await shelf.locator('.gh-card[tabindex="0"]').count(),1);
  await cards.first().focus();
  await page.keyboard.press('ArrowDown');
  assert(await cards.first().evaluate(c=>document.activeElement.offsetTop>c.offsetTop));
  await page.keyboard.press('ArrowUp');
  assert(await cards.first().evaluate(c=>document.activeElement===c));
  await page.keyboard.press('End');
  assert(await cards.last().evaluate(c=>document.activeElement===c));
  await toggle.click();
  assert(Math.abs(await scroll()-position)<2);
  assert(await toggle.evaluate(b=>b.getBoundingClientRect().top>=52));
  await cards.first().focus();
  await page.keyboard.press('ArrowRight');
  assert(await cards.nth(1).evaluate(c=>document.activeElement===c));
  await page.keyboard.press('Enter');
  // A sleeve opens the record's own page, and the arrows walk the shelf it came from.
  const record = page.locator('.rf-room.open .rp');
  await record.waitFor();
  assert.equal(await page.locator('.gh-detail.open').count(),0);
  assert.match(await record.locator('.rp-walk').textContent(),/2 of \d+ in /);
  const named = n => page.waitForFunction(t=>document.querySelector('.rp h2')?.textContent===t,n);
  await named(await cards.nth(1).getAttribute('data-album'));
  assert(await record.locator('.rp-by a[data-go="artist"]').count());
  await record.locator('.rp-walk button').nth(1).click();
  await named(await cards.nth(2).getAttribute('data-album'));
  await record.locator('.rp-walk button').nth(0).click();
  await named(await cards.nth(1).getAttribute('data-album'));
  await page.keyboard.press('ArrowRight');
  await named(await cards.nth(2).getAttribute('data-album'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('.rf-room.open'));
  await page.waitForFunction(()=>document.activeElement?.classList.contains('gh-card'));
  assert(await cards.nth(2).evaluate(c=>document.activeElement===c));
  await page.locator('[data-fr=rifle]').click();
  await page.locator('.gh-rifle-genre').first().click();
  const results=page.locator('#gh-rifle-results');
  await along(results);
  await results.locator('.gh-rifle-clear').click();
  assert(await results.isHidden());
  // Both long shelves are open on the page, each with its own Show all.
  for (const long of ['decade','ever']) await page.locator('.gh-long-shelf[data-long='+long+'] .gh-expand:not(.gh-ranking)').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('Discover navigation passed at '+width+'px');
  await page.close();
}
(async()=>{
  const browser=await webkit.launch({headless:true});
  try {for (const width of [1419,768,390,320]) await check(browser,width)}
  finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
