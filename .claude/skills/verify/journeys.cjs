// The DJ Archive as Ben uses it. Reads the built pages straight off the disk, so run build.py first.
const list = async h => { await h.page.goto(h.origin + '/index.html?view=records'); await h.page.locator('#tbody tr, .row, [data-sid]').filter({ visible: true }).first().waitFor(); };
const discover = async h => { await h.page.goto(h.origin + '/index.html'); await h.page.locator('#guest-hero .gh-shelf-first .gh-bin').waitFor(); };
module.exports = {
  app: 'DJ Archive',
  start: ({ serve }) => serve('.'),
  walks: [
    { name: 'Discover', go: async h => { await discover(h); await h.sees('New in', 'Just bought on vinyl', 'Heavy rotation'); await h.shot('front page'); } },
    { name: 'Search to an artist and back', go: async h => {
      await discover(h); await h.hit('#gh-input'); await h.page.locator('#gh-input').fill('roy ayers');
      await h.page.waitForFunction(() => /^Roy Ayers\b/.test(document.querySelector('#guest-hero .rf-sg-n')?.textContent || '')); await h.page.locator('#gh-input').press('Enter');
      await h.page.waitForFunction(() => location.hash.includes('room=artist:')); await h.sees('Roy Ayers', 'Where next'); await h.shot('artist page');
      await h.page.goBack(); await h.page.waitForFunction(() => !document.querySelector('.rf-room.open')); await h.page.locator('#guest-hero').waitFor();
    } },
    { name: 'Open a record', go: async h => { await discover(h); await h.hit('#guest-hero .gh-shelf-first .gh-bin .gh-card, #guest-hero .gh-shelf-first .gh-bin > *'); await h.page.waitForFunction(() => location.hash.includes('room=')); await h.sees('Keep digging'); await h.shot('record page'); } },
    { name: 'Full archive', go: async h => { await list(h); await h.sees('Filters', 'Artist', 'Track'); await h.shot('the list'); } },
    { name: 'All tools', go: async h => { await h.page.goto(h.origin + '/index.html?view=records#room=contents:all'); await h.page.locator('.rf-room.open').waitFor(); await h.sees('Flip the crate', 'Sleeve notes'); await h.shot('all tools'); } },
    { name: 'Gigs', go: async h => { await h.page.goto(h.origin + '/gigs.html'); await h.sees('Gig'); await h.shot('gigs'); } },
    { name: 'The old site still works', go: async h => { await h.page.goto(h.origin + '/index.html?og'); await h.sees('Find me a mix'); h.must(await h.page.evaluate(() => !document.querySelector('link[href^="refresh.css"]')), '?og is showing the new site'); await h.shot('og'); } },
  ],
};
