/* Local presentation regression: no venue fetches, media or account actions.
   GIG_REVIEW_ROOT points to an isolated no-fetch build. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {execFileSync} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const repo = path.resolve(__dirname, '..');
const review = process.env.GIG_REVIEW_ROOT || repo;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gig-presentation-test-'));
const visible = '.gig-row:not([hidden])';
const errors = [];
function expectEqual(actual, expected, message) { assert.deepEqual(actual, expected, message); }
execFileSync('python3', ['-c', String.raw`
import importlib.util, sys
from pathlib import Path
from datetime import date
spec=importlib.util.spec_from_file_location('g', Path(sys.argv[1])/'gigs-fetch.py')
g=importlib.util.module_from_spec(spec);spec.loader.exec_module(g)
g.TODAY=date(2026,11,9)
def row(day, artist, **extra):
    value={'date':day,'title':artist+' live','venue':'Fixture Venue','url':'https://tickets.example.test/'+artist.replace(' ','-')+'/'+day,'source':'RA','how':'lineup','score':20,'etype':'gig','first_seen':'2026-11-08','all_names':[artist,'Guest Performer'],'co':[],'artist':{'name':artist,'tracks':3,'plays':1,'p1':1,'crate':'Uncategorized','max_da':202611}}
    value.update(extra);return value
rows=[]
for day in ['2026-11-30','2026-12-01','2026-12-02']: rows.append(row(day,'Month Artist'))
for day in ['2026-11-12','2026-11-13','2026-11-14','2026-11-15','2026-11-16']: rows.append(row(day,'Weekend Artist'))
for day in ['2026-12-09','2026-12-10']: rows.append(row(day,'Range Artist'))
for day in ['2026-11-08','2026-11-09','2026-11-10']: rows.append(row(day,'Today Artist'))
rows.append(row('2026-11-11','Calendar Artist',title='Special, duo; evening\\show',source='RonnieSongkick',checked_at='2026-11-06'))
weak=row('2026-11-17','Weak Artist');weak['artist']['tracks']=1;rows.append(weak)
# A saved key identifies a night. Two listings can still carry different ticket URLs.
rows.append(row('2027-01-06','Split Artist',venue='Blue Note London',title='Split Artist',score=30,all_names=['Split Artist']))
rows.append(row('2027-01-06','Split Artist',venue='Blue Note London',title='Late session',etype='dj',all_names=['Split Artist','Night Guest'],url='https://tickets.example.test/late'))
rows.append(row('2027-01-07','Dual Artist',venue='Blue Note London',score=30))
rows.append(row('2027-01-07','Dual Artist',venue='Other Hall',title='Evening set',url='https://tickets.example.test/hall'))
for public in [False,True]:
 g.render(rows,50,10,'Existing source warning',str(Path(sys.argv[2])/('fixture-share.html' if public else 'fixture.html')),public=public,generated='2026-11-06')
`, repo, temp], {stdio:'pipe'});

(async () => {
  const server = http.createServer((request, response) => {
    let pathname = decodeURIComponent(new URL(request.url, 'http://local').pathname);
    const target = path.join(pathname.startsWith('/fixture') ? temp : review, pathname);
    try {const data = fs.readFileSync(target);response.writeHead(200, {'Content-Type':target.endsWith('.css')?'text/css':'text/html'});response.end(data);}
    catch {response.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  async function newPage(width=390) {
    const page=await browser.newPage({viewport:{width,height:844},acceptDownloads:true});
    await page.clock.setFixedTime(new Date('2026-11-09T12:00:00Z'));
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    return page;
  }
  async function dates(page) {return page.locator(visible).evaluateAll(rows=>rows.flatMap(row=>[...row.querySelectorAll('.gig-date-detail:not([hidden])')].map(x=>x.dataset.d)));}
  async function label(page,artist) {return page.locator('.gig-row[data-artist="'+artist+'"] .date-range').textContent();}
  async function seedSaved(page, keys) {await page.evaluate(keys=>localStorage.setItem('gr_saved_gigs_v1',JSON.stringify(Object.fromEntries(keys.map(k=>[k,1])))),keys);}
  const measurements=[];
    // Expected counts come from source-date payloads, so a listing refresh is safe.
    // Pixel limits retain the Job 2 acceptance baseline; synthetic dates stay fixed.
  try {
    for (const width of [1280,390,320]) for (const file of ['gigs.html','gigs-share.html']) {
      const page=await newPage(width);
      await page.goto(origin+'/'+file);
      const measurement=await page.evaluate(()=>{
        const all=[...document.querySelectorAll('.gig-row')].map(el=>({el,items:JSON.parse(el.dataset.members).filter(x=>x.d>='2026-11-09')})),rows=all.filter(x=>!x.el.hidden).map(x=>x.el);
        const allRows=all.filter(x=>x.items.length).length,allDates=all.reduce((n,x)=>n+x.items.length,0),strongRows=all.filter(x=>x.items.some(m=>m.tracks>=3)).length,strongDates=all.flatMap(x=>x.items).filter(x=>x.tracks>=3).length;
        const box=selector=>{const r=rows[0].querySelector(selector).getBoundingClientRect();return {width:r.width,height:r.height}};
        const pick=document.querySelector('#picks-w:not([hidden]) .pick');
        return {allRows,allDates,strongRows,strongDates,height:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth>innerWidth,rows:rows.length,dates:rows.reduce((n,el)=>n+el.querySelectorAll('.gig-date-detail:not([hidden])').length,0),sticky:document.querySelector('.filters').getBoundingClientRect().height,save:box('.group-save'),tickets:box('.tix'),picks:document.querySelectorAll('#picks-w .pick').length,pickVisible:!!pick&&pick.getClientRects().length>0};
      });
      measurements.push({width,file,...measurement});
      // September layout (Ben's pick, 28 Nov 2026): every show listed, Top picks above. 22 Dec 2026: filters behind their button at every width.
      expectEqual(measurement.rows,measurement.allRows,'every grouped row listed by default');expectEqual(measurement.dates,measurement.allDates,'every original date listed by default');
      assert(measurement.picks>=1&&measurement.picks<=3&&measurement.pickVisible,'Top picks shown by default');
      assert(!measurement.overflow,'no document horizontal overflow');
      assert(measurement.sticky<=64,'one-line sticky bar');
      expectEqual(await page.locator('.filters').evaluate(e=>getComputedStyle(e).position),'sticky','quick controls really remain pinned');
      if(width<700){assert(measurement.save.width>=36&&measurement.save.height>=36,'phone save target');assert(measurement.tickets.width>=36&&measurement.tickets.height>=36,'phone Tickets target')}
      const wide=width>=900;
      assert(await page.locator('#filter-more').isHidden(),'filters closed by default at every width');
      expectEqual(await page.locator('#filters-toggle').getAttribute('aria-expanded'),'false');
      expectEqual(await page.locator('#filters-toggle').getAttribute('aria-controls'),'filter-more');
      expectEqual(await page.locator('#filters-toggle').textContent(),'Filters','no count while nothing is on');
      assert(await page.locator('#clear-shown').isHidden(),'nothing to clear on an unfiltered page');
      assert(await page.evaluate(()=>{const s=document.querySelector('.filter-summary').getBoundingClientRect(),p=document.querySelector('#picks-w').getBoundingClientRect();return p.top-s.bottom<40&&p.top<innerHeight/2}),'Top picks come first');
      const menu=await page.locator('.music-nav a:not(.music-brand):visible').evaluateAll(a=>a.map(x=>{const r=x.getBoundingClientRect(),c=getComputedStyle(x);return {text:x.textContent,left:r.left,right:r.right,height:r.height,color:c.color,current:x.getAttribute('aria-current')}}));
      expectEqual(menu.map(x=>x.text),['Discover','Full archive','All tools','Gigs','The Dial'],'one menu, same five items at every width');
      assert(menu.every(x=>x.left>=0&&x.right<=width),'every menu item on screen');
      if(!wide)assert(menu.every(x=>x.height>=44),'menu items are full-size tap targets');
      expectEqual([...new Set(menu.filter(x=>!x.current).map(x=>x.color))].length,1,'no menu item singled out by colour');
      for(const selector of ['#q','.fc-range[data-range="weekend"]','.fc-range[data-range="30"]','#fsaved','#filters-toggle']) {
        await page.locator(selector).first().scrollIntoViewIfNeeded();
        assert(await page.locator(selector).first().isVisible(),'control available without opening Filters: '+selector);
        if(width<560&&selector!=='#q'){const b=await page.locator(selector).boundingBox();assert(b.x>=0&&b.x+b.width<=width,'phone quick control fully visible: '+selector)}
      }
      await page.evaluate(()=>window.scrollTo(0,0));
      if(wide){
        await page.locator('#filters-toggle').click();assert(await page.locator('#filter-more').isVisible(),'Filters opens the panel');
        await page.locator('#filters-toggle').click();assert(await page.locator('#filter-more').isHidden(),'Filters folds the open panel');
      } else {
        await page.locator('#filters-toggle').click();assert(await page.locator('#filter-more').isVisible());
        expectEqual(await page.locator('.filters').evaluate(e=>e.getBoundingClientRect().height),measurement.sticky,'drawer leaves pinned height unchanged');
        assert(await page.locator('#venue').isVisible());
        assert(await page.locator('#venue').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}),'open drawer controls are above listing cards');
        const initialPanel=await page.locator('#filter-more').boundingBox();assert(initialPanel.y>=0&&initialPanel.y+initialPanel.height<=844,'initial drawer stays within viewport');
        await page.keyboard.press('Escape');assert(await page.locator('#filter-more').isHidden());
      }
      // by keyboard: Enter opens, Escape closes and hands focus back
      await page.locator('#filters-toggle').focus();await page.keyboard.press('Enter');
      assert(await page.locator('#filter-more').isVisible());expectEqual(await page.locator('#filters-toggle').getAttribute('aria-expanded'),'true');
      for(const selector of ['.fc-mo','#venue','.fc-t','.fc-c','#fnew','#fstrong','#copy-link','#clear'])assert(await page.locator(selector).first().isVisible(),'in the open panel: '+selector);
      await page.locator('.fc-mo').first().focus();await page.keyboard.press('Escape');
      assert(await page.locator('#filter-more').isHidden());expectEqual(await page.locator('#filters-toggle').getAttribute('aria-expanded'),'false');
      expectEqual(await page.evaluate(()=>document.activeElement.id),'filters-toggle');
      assert(!await page.locator('.fc-c[data-c="Uncategorized"]').count());
      await page.evaluate(()=>window.scrollTo(0,2500));
      const navBox=await page.locator('.music-nav').boundingBox();
      expectEqual(Math.round(navBox.y),0,'the app bar stays on screen while scrolling (seamless switching, 28 Nov)');
      expectEqual(Math.round((await page.locator('.filters').boundingBox()).y),Math.round(navBox.height),'quick bar pinned right under the app bar');
      expectEqual(await page.locator('.filters').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)','pinned rows are solid black');
      assert(!(await page.locator('.music-nav a[href*="the-dial"]').getAttribute('target')),'The Dial opens in the same tab');
      if(!wide){
        await page.locator('#filters-toggle').click();
        const scrolledPanel=await page.locator('#filter-more').boundingBox();assert(scrolledPanel.y>=navBox.height+56&&scrolledPanel.y+scrolledPanel.height<=844,'scrolled drawer opens inside viewport below quickbar');
        await page.keyboard.press('Escape');
      } else {
        // from down the page the button brings the panel into view, open or not
        for(const state of ['closed','open above']){
          await page.evaluate(()=>window.scrollTo(0,2500));await page.locator('#filters-toggle').click();
          const panel=await page.locator('#filter-more').boundingBox(),bar=await page.locator('.filters').boundingBox();
          assert(panel.y>=bar.y+bar.height-1&&panel.y+panel.height<=844,'panel in view under the bar from '+state);
        }
        await page.keyboard.press('Escape');
      }
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.locator('#filters-toggle').click();
      await page.locator('#fstrong').click();expectEqual(await page.locator(visible).count(),measurement.strongRows,'3+ archive tracks rows');
      expectEqual((await dates(page)).length,measurement.strongDates,'3+ archive tracks dates');assert(await page.locator('#picks-w').isHidden(),'Top picks step aside while filtering');
      await page.locator('#fstrong').click();expectEqual(await page.locator(visible).count(),measurement.allRows);
      await page.keyboard.press('Escape');
      const groupData=await page.locator(visible).evaluateAll(rows=>rows.map((el,index)=>({index,key:el.dataset.key,artist:el.dataset.artist,items:JSON.parse(el.dataset.members).filter(x=>x.d>='2026-11-09')})).find(row=>row.items.length>1));
      // Real data may occasionally have no consecutive run; fixed fixtures always do.
      if(groupData){
        const group=page.locator(visible).nth(groupData.index);
        await group.locator('.dates-toggle').click();assert(await group.evaluate(e=>e.open),'group Tickets opens date choices');
        expectEqual(await group.locator('.gig-date-detail:not([hidden]) .tix').count(),groupData.items.length);
        assert(await group.locator('.hear-link').isVisible());assert(await group.locator('.sp-link').isVisible());
        const selected=groupData.items[groupData.items.length-1];
        await seedSaved(page,[selected.key]);
        await page.goto(origin+'/'+file+'?saved=1');expectEqual(await page.locator(visible).count(),1);
        expectEqual(await dates(page),[selected.d],'old later-night save opens correct group/date');
        await page.locator(visible+' .group-save').click();expectEqual(await page.locator(visible).count(),0);
        expectEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('gr_saved_gigs_v1'))),{});
      }
      const room=await page.evaluate(()=>{const b=[...document.querySelectorAll('.room')].find(x=>!x.hidden);return b&&{name:b.dataset.room,names:JSON.parse(b.dataset.names)}});
      if(room){await page.goto(origin+'/'+file);await page.locator('.room[data-room="'+room.name+'"]').click();
        const venues=await page.locator(visible).evaluateAll(rows=>rows.flatMap(r=>[...r.querySelectorAll('.gig-date-detail:not([hidden])')].map(x=>x.dataset.v)));
        assert(venues.length>0&&venues.every(v=>room.names.includes(v)),'room tile shows only that room');
        assert(await page.locator('#picks-w').isHidden());assert(page.url().includes('room='),'room kept in the link');
        assert(await page.locator('#rooms-w').isHidden(),'one venue at a time: the rooms shelf steps aside');
        await page.locator('#venue-back').click();await page.waitForTimeout(100);expectEqual(await page.locator(visible).count(),measurement.allRows,'All gigs returns from a room');assert(await page.locator('#rooms-w').isVisible());}
      // a venue name opens everything on at that venue, with Back and "All gigs" returning to the board
      await page.goto(origin+'/'+file);
      const vlink=page.locator(visible+' .r-venue.venue-link').first();const vinfo=await vlink.evaluate(a=>({v:a.dataset.venue,room:a.dataset.room||''}));
      const roomNames=vinfo.room?await page.evaluate(r=>JSON.parse(document.querySelector('.room[data-room="'+r+'"]').dataset.names),vinfo.room):[vinfo.v];
      await vlink.click();
      assert(await page.locator('#venue-view').isVisible(),'venue header shows');expectEqual(await page.locator('#venue-name').textContent(),vinfo.room||vinfo.v);
      const vvenues=await page.locator(visible).evaluateAll(rows=>rows.flatMap(r=>[...r.querySelectorAll('.gig-date-detail:not([hidden])')].map(x=>x.dataset.v)));
      assert(vvenues.length>0&&vvenues.every(v=>roomNames.includes(v)),'only that venue');assert(await page.locator('#picks-w').isHidden());
      assert(await page.evaluate(()=>!document.querySelector('.gig-row[open]')),'the click opened no row');
      await page.goBack();await page.waitForTimeout(100);expectEqual(await page.locator(visible).count(),measurement.allRows,'browser Back returns to the board');assert(await page.locator('#venue-view').isHidden());
      await page.locator(visible+' .r-venue.venue-link').first().click();await page.locator('#venue-back').click();await page.waitForTimeout(100);
      expectEqual(await page.locator(visible).count(),measurement.allRows,'All gigs returns to the board');
      const pickKey=await page.evaluate(()=>{const c=document.querySelector('.pick');return c&&c.dataset.key});
      if(pickKey){await page.goto(origin+'/'+file);await page.locator('.pick .pick-save').first().click();
        expectEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('gr_saved_gigs_v1'))),{[pickKey]:1},'Top pick save uses the date key');
        await page.locator('.pick .pick-save').first().click();}
      await page.close();
    }
    for(const file of ['fixture.html','fixture-share.html']) {
      // a link that arrives with filters on: panel closed, count on the button, the count line says what is on and clears it
      for(const width of [1405,390,375,320]) {
        const page=await newPage(width);
        await page.goto(origin+'/'+file+'?mo=2026-12&t=gig&strong=1');
        assert(await page.locator('#filter-more').isHidden(),'closed even when a link brings filters');
        expectEqual(await page.locator('#filters-toggle').textContent(),'Filters · 3');
        assert(await page.locator('#filters-toggle').evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentNode.getBoundingClientRect();return r.right<=p.right+1&&r.right<=innerWidth}),'the count is not cut off');
        const said=await page.locator('#result-count').textContent();
        assert(said.startsWith('Showing ')&&said.endsWith(' · Dec · Live gigs · 3+ archive tracks'),said);
        await page.locator('#filters-toggle').click();
        expectEqual(await page.locator('#filter-more .fc[aria-pressed="true"]').allTextContents(),['Dec','Live gigs','3+ archive tracks'],'panel shows what the link turned on');
        assert(await page.locator('#clear-shown').isHidden(),'one Clear filters at a time');
        await page.locator('#fstrong').click();expectEqual(await page.locator('#filters-toggle').textContent(),'Filters · 2');
        await page.locator('#filters-toggle').click();
        assert(await page.locator('#clear-shown').isVisible());
        await page.locator('#clear-shown').click();
        assert((await page.locator('#result-count').textContent()).startsWith('All '));assert(await page.locator('#clear-shown').isHidden());
        expectEqual(await page.locator('#filters-toggle').textContent(),'Filters');expectEqual(new URL(page.url()).search,'');
        expectEqual(await page.evaluate(()=>document.activeElement.id),'filters-toggle','focus is not lost with the button');
        await page.goto(origin+'/'+file+'?v=Other%20Hall');
        expectEqual(await page.locator('#filters-toggle').textContent(),'Filters · 1');assert((await page.locator('#result-count').textContent()).endsWith(' · Other Hall'));
        await page.locator('#filters-toggle').click();expectEqual(await page.locator('#venue').inputValue(),'Other Hall');
        await page.close();
      }
      // touch: opens on a tap; a tap on the dimmed page closes it without reaching the gig underneath
      {
        const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),page=await context.newPage();
        await page.clock.setFixedTime(new Date('2026-11-09T12:00:00Z'));page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/'+file);await page.locator('#filters-toggle').tap();assert(await page.locator('#filter-more').isVisible());
        await page.evaluate(()=>{window.landed=[];document.addEventListener('click',e=>window.landed.push(e.target.id),true)});
        const bottom=await page.locator('#filter-more').evaluate(e=>e.getBoundingClientRect().bottom);assert(bottom<830);
        await page.touchscreen.tap(195,(bottom+844)/2);
        assert(await page.locator('#filter-more').isHidden());expectEqual(await page.evaluate(()=>window.landed),['scrim']);
        await context.close();
      }
      const page=await newPage();
      await page.goto(origin+'/'+file);
      expectEqual(await label(page,'Today Artist'),'9–10 Nov','past member removed from live date range');
      expectEqual(await label(page,'Month Artist'),'30 Nov – 2 Dec');
      assert(!(await page.locator('body').innerText()).includes('1 plays'));
      await page.goto(origin+'/'+file+'?mo=2026-12');
      expectEqual(await label(page,'Month Artist'),'1–2 Dec','cross-month range narrowed to chosen month');
      expectEqual(await dates(page),['2026-12-01','2026-12-02','2026-12-09','2026-12-10']);
      expectEqual(await page.locator('.gig-row[data-artist="Month Artist"]').evaluate(el=>el.closest('.day').dataset.d),'2026-12-01','a run narrowed to December sits under its first December date');
      await page.goto(origin+'/'+file+'?mo=2026-11');expectEqual(await label(page,'Month Artist'),'30 Nov');
      expectEqual(await page.locator('.gig-row[data-artist="Month Artist"]').evaluate(el=>el.closest('.day').dataset.d),'2026-11-30');
      await page.goto(origin+'/'+file);
      expectEqual(await page.locator('.gig-row[data-artist="Month Artist"]').evaluate(el=>el.closest('.day').dataset.d),'2026-11-30','the run returns to its own day');
      const shownDays=await page.locator('.day:not([hidden])').evaluateAll(s=>s.map(x=>x.dataset.d));expectEqual(shownDays.length,new Set(shownDays).size,'each date printed once');
      expectEqual(await page.locator('.day:not([hidden]) .dh-rel').evaluateAll(s=>s.map(x=>x.textContent).filter(Boolean)),['Today'],'today named (tomorrow belongs to a run shown under today)');
      await page.goto(origin+'/'+file+'?range=weekend');expectEqual(await dates(page),['2026-11-13','2026-11-14','2026-11-15']);expectEqual(await label(page,'Weekend Artist'),'13–15 Nov');
      await page.goto(origin+'/'+file+'?range=30');expectEqual(await label(page,'Range Artist'),'9 Dec');assert(!(await dates(page)).includes('2026-12-10'));
      await seedSaved(page,['2026-11-30|Month Artist|Fixture Venue','2026-12-02|Month Artist|Fixture Venue','2026-11-17|Weak Artist|Fixture Venue']);
      await page.goto(origin+'/'+file+'?saved=1');expectEqual(await label(page,'Month Artist'),'30 Nov, 2 Dec','partial saved gaps are not a false continuous range');
      expectEqual(await dates(page),['2026-11-17','2026-11-30','2026-12-02'],'Saved includes existing one-track match');
      await page.goto(origin+'/'+file+'?saved=1&mo=2026-12');expectEqual(await dates(page),['2026-12-02']);expectEqual(await label(page,'Month Artist'),'2 Dec');
      await page.goto(origin+'/'+file+'?q=Weak');expectEqual(await dates(page),['2026-11-17'],'direct search can retrieve weak existing artist');
      await page.goto(origin+'/'+file+'?q=Late%20session');
      const split=page.locator('.gig-row[data-artist="Split Artist"]');
      const details=split.locator('.gig-date-detail:not([hidden])');
      expectEqual(await details.count(),1,'a shared save key must not reveal an unrelated ticket link');
      expectEqual(await details.locator('.tix').getAttribute('href'),'https://tickets.example.test/late');
      expectEqual(await split.locator('.ev-title').innerText(),'Late session');
      expectEqual(await split.locator('.r-type').textContent(),'DJ night');
      expectEqual(await split.locator('.also').textContent(),'with Night Guest');
      await split.locator('.group-save').click();
      assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('gr_saved_gigs_v1'))['2027-01-06|Split Artist|Blue Note London']===1));
      await page.locator('#q').fill('');
      expectEqual(await details.count(),2,'clearing search restores both listings');
      expectEqual(await split.locator('.group-save').getAttribute('aria-pressed'),'true','the date is still saved');
      assert(await split.locator('.ev-title').isHidden());
      assert(await split.locator('.also').isHidden());
      expectEqual(await split.locator('.r-type').textContent(),'Live gig');
      await page.locator('.room[data-room="Blue Note"]').click();
      await page.locator('#filters-toggle').click();
      await page.locator('#venue').selectOption('Other Hall');
      await page.keyboard.press('Escape');
      expectEqual(await page.locator(visible).count(),1,'venue selector replaces the room filter');
      assert(!new URL(page.url()).searchParams.has('room'));
      expectEqual(await page.locator('#venue-name').textContent(),'Other Hall');
      const venue=page.locator(visible+' .r-venue');
      expectEqual(await venue.innerText(),'Other Hall');
      expectEqual(await venue.getAttribute('href'),'?v=Other%20Hall');
      assert(!await venue.getAttribute('data-room'));
      expectEqual(await page.locator(visible+' .ev-title').innerText(),'Evening set');
      await page.goto(origin+'/'+file+'?room=Blue%20Note&v=Other%20Hall');
      expectEqual(await page.locator(visible).count(),1,'older links carrying both filters prefer the explicit venue');
      await page.goto(origin+'/'+file+'?room=constructor');
      assert(await page.locator(visible).count()>1,'unknown room names are ignored');
      await page.goto(origin+'/'+file+'?q=Calendar');
      const cal=page.locator(visible);await cal.locator('.detail-cue').click();
      expectEqual(await cal.locator('.source-check').textContent(),'Songkick listing · checked 6 Nov');
      const [download]=await Promise.all([page.waitForEvent('download'),cal.locator('.row-cal').click()]);
      const body=fs.readFileSync(await download.path(),'utf8');
      assert(body.includes('\r\nDTSTART;VALUE=DATE:20261111\r\n'));assert(body.includes('DTEND;VALUE=DATE:20261112\r\n'));
      assert(body.includes('SUMMARY:Calendar Artist — Special\\, duo\\; evening\\\\show\r\n'),'ICS special characters escaped');
      assert(body.includes('URL:https://tickets.example.test/Calendar-Artist/2026-11-11\r\n'));
      assert(!body.includes('DTSTART;VALUE=DATE:20261112'),'calendar does not shift to another member date');
      await page.close();
    }
    expectEqual(errors,[],'no browser exceptions');
    console.log(JSON.stringify({status:'PASS',contexts:18,measurements},null,2));
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
