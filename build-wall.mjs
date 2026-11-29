#!/usr/bin/env node
// Build the sleeve wall from a record collection (29 Nov 2026).
// For every record, one portrait: its cover rebuilt on a 20 x 20 grid from the sleeves in the collection, each
// square holding a different record, matched on colour and light. Writes three files:
//   wall/manifest.json      the record ids in atlas order, grid sizes, a version
//   wall/atlas.webp         every sleeve as a 112px square, 20 to a row
//   wall/arrangements.bin   for each record in manifest order, 400 little-endian uint16 atlas indices
// Sources:
//   default      the DJ Archive in the current folder: owned records from sleeve-notes.json, covers from
//                discogs-covers.json (150px Discogs thumbnails), Spotify art as a fallback
//   --csv FILE   a Discogs collection export plus --covers FILE, a JSON map of release_id to cover URL
// Covers are cached in .wall-cache/ so a rebuild only downloads new ones. Nothing is sent anywhere.
// Usage: node build-wall.mjs [--out wall] [--csv collection.csv --covers covers.json] [--chrome-port 9580]
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : dflt; };
const ROOT = resolve(opt('root', '.'));
const OUT = resolve(ROOT, opt('out', 'wall'));
const CACHE = resolve(ROOT, opt('cache', '.wall-cache'));
const PORT = +opt('chrome-port', 9580);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. the records and a cover for each
function archiveRecords() {
  const notes = JSON.parse(readFileSync(join(ROOT, 'sleeve-notes.json'), 'utf8')).notes;
  const covers = JSON.parse(readFileSync(join(ROOT, 'discogs-covers.json'), 'utf8')).covers;
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const line = html.slice(html.indexOf('const DATA=') + 11, html.indexOf('\n', html.indexOf('const DATA=')));
  const data = JSON.parse(line.replace(/;\s*$/, ''));
  const art = existsSync(join(ROOT, 'guest-art.json')) ? JSON.parse(readFileSync(join(ROOT, 'guest-art.json'), 'utf8')) : {};
  const vinyl = existsSync(join(ROOT, 'vinyl-records.json')) ? JSON.parse(readFileSync(join(ROOT, 'vinyl-records.json'), 'utf8')) : [];
  const vinylArt = new Map(vinyl.filter((v) => v.did && v.art).map((v) => [String(v.did), v.art]));
  const rows = new Map();
  for (const t of data) if (t.did) { const k = String(t.did); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(t); }
  const out = [];
  for (const [key, n] of Object.entries(notes)) {
    if (n.k !== 'owned') continue;
    const did = key.slice(1), ts = rows.get(did);
    if (!ts) continue;
    let url = covers[did] ? (covers[did][1] || covers[did][0]) : '';
    if (!url && vinylArt.has(did)) url = vinylArt.get(did);
    if (!url) for (const t of ts) if (art[t.sid]) { url = art[t.sid]; break; }
    out.push({ id: did, url });
  }
  return out;
}
function csvRecords(file, coversFile) {
  const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter(Boolean);
  const parse = (l) => { const o = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === ',') { o.push(cur); cur = ''; } else cur += c; } o.push(cur); return o; };
  const head = parse(lines[0]).map((h) => h.trim().toLowerCase()), col = head.indexOf('release_id');
  if (col < 0) throw new Error('No release_id column: is this a Discogs collection export?');
  const covers = coversFile ? JSON.parse(readFileSync(coversFile, 'utf8')) : {};
  const seen = new Set(), out = [];
  for (const l of lines.slice(1)) { const id = (parse(l)[col] || '').trim(); if (id && !seen.has(id)) { seen.add(id); out.push({ id, url: covers[id] || '' }); } }
  return out;
}
const csv = opt('csv');
let records = csv ? csvRecords(resolve(csv), opt('covers') && resolve(opt('covers'))) : archiveRecords();
records.sort((a, b) => Number(a.id) - Number(b.id) || a.id.localeCompare(b.id));
const noCover = records.filter((r) => !r.url);
records = records.filter((r) => r.url);
if (records.length < 16) throw new Error(`Only ${records.length} records with covers; a wall needs at least 16.`);

// 2. covers, cached
mkdirSync(CACHE, { recursive: true });
const cacheName = (r) => createHash('sha1').update(r.url).digest('hex').slice(0, 16) + '.img';
let fetched = 0;
for (const r of records) {
  const file = join(CACHE, cacheName(r));
  r.file = cacheName(r);
  if (existsSync(file)) continue;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(r.url, { headers: { 'User-Agent': 'DJArchiveWall/1.0' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      writeFileSync(file + '.part', Buffer.from(await res.arrayBuffer())); renameSync(file + '.part', file); fetched++;
      break;
    } catch (err) { if (attempt === 2) { console.error('cover failed', r.id, err.message); r.file = ''; } await sleep(800); }
  }
  await sleep(120);
}
records = records.filter((r) => r.file);

// 3. lay out and match in headless Chrome (canvas for the pictures, plain arrays for the matching)
const PAGE = `<!doctype html><meta charset=utf-8><script>
const ACOLS = 20, TILE = 112, SUB = 3; let SIDE = 20, CELLS = 400;
function load(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error(src));i.src=src;});}
function crop(g,img,x,y,n){const w=img.naturalWidth,h=img.naturalHeight,e=Math.min(w,h);g.drawImage(img,(w-e)/2,(h-e)/2,e,e,x,y,n,n);}
function lab(r,g,b){const f=c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);};r=f(r);g=f(g);b=f(b);
 let x=(r*.4124+g*.3576+b*.1805)/.95047,y=r*.2126+g*.7152+b*.0722,z=(r*.0193+g*.1192+b*.9505)/1.08883;
 const t=v=>v>.008856?Math.cbrt(v):7.787*v+16/116;x=t(x);y=t(y);z=t(z);return[116*y-16,500*(x-y),200*(y-z)];}
function grid(img,n){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';crop(g,img,0,0,n);return g.getImageData(0,0,n,n).data;}
function features(px,n,block){const out=[];for(let by=0;by<n;by+=block)for(let bx=0;bx<n;bx+=block){let r=0,g=0,b=0,k=0;for(let y=by;y<by+block;y++)for(let x=bx;x<bx+block;x++){const i=(y*n+x)*4;r+=px[i];g+=px[i+1];b+=px[i+2];k++;}out.push(...lab(r/k,g/k,b/k));}return out;}
function hungarian(cost,n,m){const INF=1e30,u=new Float64Array(n+1),v=new Float64Array(m+1),p=new Int32Array(m+1),way=new Int32Array(m+1);
 for(let i=1;i<=n;i++){p[0]=i;let j0=0;const minv=new Float64Array(m+1).fill(INF),used=new Uint8Array(m+1);
  do{used[j0]=1;const i0=p[j0],row=(i0-1)*m;let delta=INF,j1=0;
   for(let j=1;j<=m;j++)if(!used[j]){const cur=cost[row+j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}
   for(let j=0;j<=m;j++){if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minv[j]-=delta;}j0=j1;}while(p[j0]!==0);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);}
 const ans=new Int32Array(n);for(let j=1;j<=m;j++)if(p[j])ans[p[j]-1]=j-1;return ans;}
async function build(files){
 const imgs=[];for(let i=0;i<files.length;i+=24){imgs.push(...await Promise.all(files.slice(i,i+24).map(f=>load('/c/'+f))));}
 const N=imgs.length; SIDE=Math.min(20,Math.floor(Math.sqrt(N))); CELLS=SIDE*SIDE; const rows=Math.ceil(N/ACOLS),atlas=document.createElement('canvas');atlas.width=ACOLS*TILE;atlas.height=rows*TILE;
 const ag=atlas.getContext('2d');ag.imageSmoothingQuality='high';ag.fillStyle='#111';ag.fillRect(0,0,atlas.width,atlas.height);
 imgs.forEach((im,i)=>crop(ag,im,(i%ACOLS)*TILE,Math.floor(i/ACOLS)*TILE,TILE));
 const D=SUB*SUB*3, tiles=new Float64Array(N*D);
 imgs.forEach((im,i)=>{tiles.set(features(grid(im,SUB),SUB,1),i*D);});
 // a cover's 20 x 20 cells, each split 3 x 3, with its contrast stretched so every cover uses the full range of sleeves
 const arr=new Uint16Array(N*CELLS), cost=new Float64Array(CELLS*N);
 const tileL=[];for(let i=0;i<N;i++){let s=0;for(let k=0;k<SUB*SUB;k++)s+=tiles[i*D+k*3];tileL.push(s/(SUB*SUB));}
 const sortedL=tileL.slice().sort((a,b)=>a-b), lo=sortedL[Math.floor(N*.03)], hi=sortedL[Math.floor(N*.97)];
 for(let t=0;t<N;t++){
  const px=grid(imgs[t],SIDE*SUB), f=features(px,SIDE*SUB,1);
  let mn=1e9,mx=-1e9;for(let k=0;k<f.length;k+=3){mn=Math.min(mn,f[k]);mx=Math.max(mx,f[k]);}
  const span=Math.max(12,mx-mn);for(let k=0;k<f.length;k+=3)f[k]=lo+(f[k]-mn)/span*(hi-lo);
  for(let c=0;c<CELLS;c++){const cx=c%SIDE,cy=Math.floor(c/SIDE),cell=[];
   for(let sy=0;sy<SUB;sy++)for(let sx=0;sx<SUB;sx++){const k=((cy*SUB+sy)*SIDE*SUB+(cx*SUB+sx))*3;cell.push(f[k],f[k+1],f[k+2]);}
   for(let j=0;j<N;j++){let s=0;for(let d=0;d<D;d+=3){const dl=cell[d]-tiles[j*D+d],da=cell[d+1]-tiles[j*D+d+1],db=cell[d+2]-tiles[j*D+d+2];s+=2*dl*dl+da*da+db*db;}cost[c*N+j]=s;}}
  const own=t;let best=0,bs=1e30;for(let c=0;c<CELLS;c++){if(cost[c*N+own]<bs){bs=cost[c*N+own];best=c;}}
  for(let c=0;c<CELLS;c++)if(c!==best)cost[c*N+own]+=1e9;
  const pick=hungarian(cost,CELLS,N);for(let c=0;c<CELLS;c++)arr[t*CELLS+c]=pick[c];
  if(t%25===0)document.title='matched '+t+'/'+N;
 }
 const webp=atlas.toDataURL('image/webp',.86).split(',')[1];
 let bin='';const bytes=new Uint8Array(arr.buffer);for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
 return {N,rows,side:SIDE,webp,arr:btoa(bin)};
}
</script>`;
const server = createServer((req, res) => {
  if (req.url === '/' ) { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  const m = req.url.match(/^\/c\/([0-9a-f]{16}\.img)$/);
  if (m && existsSync(join(CACHE, m[1]))) { res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(readFileSync(join(CACHE, m[1]))); return; }
  res.writeHead(404); res.end();
}).listen(0, '127.0.0.1');
await new Promise((r) => server.on('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'wall-'))}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 60 && !target; i++) { try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch {} await sleep(250); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((ok) => { const i = ++id; pending.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Page.navigate', { url: base });
await sleep(1500);
const t0 = Date.now();
const r = await send('Runtime.evaluate', { expression: `build(${JSON.stringify(records.map((x) => x.file))})`, awaitPromise: true, returnByValue: true, timeout: 1800000 });
ws.close(); chrome.kill('SIGKILL'); server.close();
if (r.result.exceptionDetails) throw new Error('Build failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
const out = r.result.result.value;

// 4. write the three files
mkdirSync(OUT, { recursive: true });
const atlas = Buffer.from(out.webp, 'base64'), arr = Buffer.from(out.arr, 'base64');
const version = createHash('sha1').update(atlas).update(arr).digest('hex').slice(0, 10);
writeFileSync(join(OUT, 'atlas.webp'), atlas);
writeFileSync(join(OUT, 'arrangements.bin'), arr);
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ version, built: new Date().toISOString(), side: out.side, cols: 20, rows: out.rows, tile: 112, count: out.N, ids: records.map((x) => x.id) }, null, 1));
console.log(`Built the wall: ${out.N} records, atlas ${atlas.length} bytes, arrangements ${arr.length} bytes, version ${version}, ${fetched} covers downloaded, ${((Date.now() - t0) / 1000).toFixed(0)}s matching.` + (noCover.length ? ` Left out for lack of a cover: ${noCover.map((x) => x.id).join(', ')}.` : ''));
