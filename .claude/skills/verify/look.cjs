#!/usr/bin/env node
// Opens the app the way Ben does, on a desktop and on a phone, walks the journeys in journeys.cjs,
// takes a picture of every screen and fails on anything a person would call broken.
//   node .claude/skills/verify/look.cjs [--only phone|desktop] [--walk "name"] [--out folder]
// It never writes: anything but a plain read is stopped and reported. The same file is in each of Ben's apps;
// what differs is journeys.cjs beside it. Change one, change them all.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), os = require('node:os');
const root = path.resolve(__dirname, '../../..'), arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? '' : process.argv[i + 1] || ''; };

function kit() {
  const codex = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  for (const m of [process.env.PLAYWRIGHT_MODULE, 'playwright', path.join(root, 'node_modules/playwright'), codex, path.join(path.dirname(process.execPath), '../lib/node_modules/playwright'), 'playwright-core']) {
    if (m) try { return require(m); } catch { /* try the next */ }
  }
  console.error('No browser kit. Put one outside the project:\n  npm install --prefix /tmp/playwright playwright && /tmp/playwright/node_modules/.bin/playwright install chromium\nthen run this again with PLAYWRIGHT_MODULE=/tmp/playwright/node_modules/playwright in front.'); process.exit(2);
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
// Serves a folder as it stands. `api` answers first and returns true when it has.
function serve(dir, api) {
  const base = path.resolve(root, dir);
  const server = http.createServer(async (req, res) => {
    try {
      if (api && await api(req, res)) return;
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = path.join(base, p.endsWith('/') ? p + 'index.html' : p);
      if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
    } catch (e) { console.error(e); res.writeHead(500).end(); }
  });
  return new Promise(ok => server.listen(0, 'localhost', () => ok({ origin: 'http://localhost:' + server.address().port, stop: () => new Promise(r => { server.closeAllConnections?.(); server.close(r); }) })));
}

// What a person would notice, read off the page itself.
const problems = fine => {
  const out = [], seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > .05; };
  const over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) {
    const wide = [...document.querySelectorAll('body *')].filter(e => seen(e) && e.getBoundingClientRect().right > innerWidth + 1).pop();
    out.push('the page is ' + over + 'px wider than the screen' + (wide ? ' (' + wide.tagName.toLowerCase() + (wide.className && typeof wide.className === 'string' ? '.' + wide.className.trim().split(/\s+/)[0] : '') + ')' : ''));
  }
  const text = document.body.innerText.split('\n').filter(l => !fine.some(f => l.includes(f))).join('\n');
  if (text.trim().length < 40) out.push('the page is blank');
  for (const w of ['undefined', 'NaN', '[object Object]', 'Invalid Date']) if (new RegExp('(^|[\\s(>£:])' + w.replace(/[[\]]/g, '\\$&') + '($|[\\s).,<:%])', 'm').test(text)) out.push('it shows the word "' + w + '"');
  const sorry = text.match(/[^\n]*(could(n['’]t| not) (be )?(load|read|reach|open)|something went wrong|hiccup)[^\n]*/i);
  if (sorry) out.push('it is showing an error: "' + sorry[0].trim().slice(0, 80) + '"');
  // Words squeezed so thin that they run down the page a letter at a time.
  const thin = [...document.querySelectorAll('body *')].filter(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(''); if (t.length < 8 || !seen(e)) return false; const r = e.getBoundingClientRect(); return r.width < 26 && r.height > r.width * 3 && getComputedStyle(e).writingMode === 'horizontal-tb' && !e.closest('[aria-hidden=true]'); });
  if (thin.length) out.push(thin.length + ' pieces of text are squashed, first "' + thin[0].textContent.trim().slice(0, 30) + '"');
  const broken = [...document.images].filter(i => i.complete && !i.naturalWidth && seen(i) && i.currentSrc.startsWith(location.origin));
  if (broken.length) out.push(broken.length + ' missing pictures, first ' + broken[0].currentSrc.split('/').pop());
  const plain = [...document.querySelectorAll('a[href]')].filter(a => seen(a) && a.textContent.trim() && ['rgb(0, 0, 238)', 'rgb(85, 26, 139)'].includes(getComputedStyle(a).color));
  if (plain.length) out.push(plain.length + ' links have no styling (browser blue), first "' + plain[0].textContent.trim().slice(0, 30) + '"');
  return out;
};

async function main() {
  const J = require('./journeys.cjs'), { chromium } = kit(), out = arg('out') || fs.mkdtempSync(path.join(os.tmpdir(), 'look-')), only = arg('only'), walk = arg('walk');
  fs.mkdirSync(out, { recursive: true });
  const chrome = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
  const browser = await chromium.launch({ ...(chrome ? { executablePath: chrome } : {}), headless: true, args: ['--mute-audio'] });
  const site = await J.start({ root, serve }).catch(async e => { await browser.close(); throw e; });
  const jobs = ['desktop', 'phone'].filter(z => !only || only === z).flatMap(size => J.walks.filter(w => (!walk || w.name.toLowerCase().includes(walk.toLowerCase())) && (!w.on || w.on === size)).map(w => ({ size, w })));
  let bad = 0; const lines = [];
  async function run({ size, w }, i) {
    const phone = size === 'phone';
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, timezoneId: 'Europe/London', locale: 'en-GB', reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await ctx.newPage(), found = [], shots = []; page.setDefaultTimeout(15000);
    page.on('pageerror', e => found.push('the page threw an error: ' + e.message.split('\n')[0]));
    await ctx.route('**/*', r => {
      const q = r.request(), here = q.url().startsWith(site.origin);
      if (!['GET', 'HEAD'].includes(q.method())) { if (!(J.mayPost || []).some(p => q.url().startsWith(site.origin + p))) { if (here) found.push('it tried to write: ' + q.method() + ' ' + new URL(q.url()).pathname); return r.abort(); } return r.continue(); }
      return here || q.url().startsWith('data:') || ['image', 'font'].includes(q.resourceType()) ? r.continue() : r.abort(); // sleeves and logos load, but no outside feed can fail it
    });
    const h = {
      phone, page, origin: site.origin, find: s => page.locator(s).filter({ visible: true }).first(),
      hit: async s => { const l = typeof s === 'string' ? h.find(s) : s; await l.scrollIntoViewIfNeeded(); return phone ? l.tap() : l.click(); },
      sees: async (...words) => { for (const t of words) await page.waitForFunction(t => document.body.innerText.toLowerCase().includes(t.toLowerCase()), t, { timeout: 8000 }).catch(() => found.push('"' + t + '" isn’t on the screen')); },
      must: (ok, why) => { if (!ok) found.push(why); },
      shot: async name => { await page.waitForTimeout(250); await page.waitForFunction(() => [...document.images].every(i => { const b = i.getBoundingClientRect(); return i.complete || !b.width || b.top > innerHeight || b.bottom < 0; }), null, { timeout: 4000 }).catch(() => {}); for (const p of await page.evaluate(problems, J.fine || [])) if (!found.includes(name + ': ' + p)) found.push(name + ': ' + p); const f = path.join(out, `${size} - ${w.name} - ${name}.png`.replace(/[/:]/g, '-')); await page.screenshot({ path: f }); shots.push(f); },
    };
    const t0 = Date.now();
    try { if (J.ready) await J.ready(h); await w.go(h); } catch (e) { found.push('stopped: ' + e.message.split('\n')[0]); await page.screenshot({ path: path.join(out, `${size} - ${w.name} - WHERE IT STOPPED.png`.replace(/[/:]/g, '-')) }).catch(() => {}); }
    bad += found.length > 0;
    lines[i] = [`${found.length ? 'FAIL' : 'ok  '} ${size.padEnd(7)} ${w.name} (${shots.length} pictures, ${((Date.now() - t0) / 1000).toFixed(1)}s)`, ...found.map(f => '       - ' + f)].join('\n');
    await ctx.close();
  }
  // Four at a time: quick, without the pages slowing each other into false alarms.
  try { let next = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (next < jobs.length) { const i = next++; await run(jobs[i], i); } })); }
  finally { await browser.close(); await site.stop(); }
  console.log(lines.join('\n') + `\n\n${J.app}: ${jobs.length - bad} of ${jobs.length} walks fine. Pictures: ${out}`);
  process.exitCode = bad || !jobs.length ? 1 : 0;
}
main().catch(e => { console.error(e); process.exitCode = 1; });
