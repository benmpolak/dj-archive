const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../guest.js'),'utf8');
function make(data, map={}) {
  const ctx={DATA:data,window:{},localStorage:{getItem:()=>null},setTimeout,clearTimeout};
  vm.createContext(ctx);
  vm.runInContext(source.slice(source.indexOf('  function E(s)'),source.indexOf('  function shuffleShelf(')),ctx);
  const rows=ctx.rotationCatalogue(data,map);
  return {ctx,table:name=>ctx.rotationTable(rows,name)};
}
const sid=n=>String(n).padStart(22,'0');
const track=(id,plays,attr={})=>({sid:sid(id),a:'One',t:'Cut '+id,al:'LP',p1:plays,p2:plays+2,pc:plays+5,r:1971,da:201702,...attr});
test('A single can belong to an album without double-counting its Spotify ID',()=>{
  const album=['One','LP',1971,'303'];
  const data=[track(1,7),track(2,8,{al:'Single',a:'One;Two'}),track(2,8,{vy:1,did:'303'}),track(3,12,{al:'Single - Remix'}),track(4,2,{a:'Two;One;One',al:'Oldies',r:1964})];
  const before=JSON.stringify(data);
  const {table}=make(data,{[sid(1)]:album,[sid(2)]:album});
  assert.equal(table('recent').records[0].total,15);
  assert.equal(table('recent').tracks.length,4);
  assert.equal(table('recent').artists.find(g=>g.name==='One').total,29);
  assert.equal(table('recent').artists.find(g=>g.name==='Two').total,10);
  assert.equal(table('previous').records[0].total,4);
  assert.equal(table('ever').records[0].total,25);
  assert.equal(JSON.stringify(data),before);
});
test('Heavily played releases keep their place and their sleeve when another shelf already has them',()=>{
  const data=[1,2,3,4].map(i=>track(i,50-i,{a:'Artist '+i,al:'Old LP '+i,vy:1,r:i===4?new Date().getFullYear():1963}));
  const {ctx,table}=make(data);
  for(const n of [1,2,3])ctx._shelfSeen['artist '+n+'|old lp '+n]=1;
  const r=table('recent');
  const order=html=>[...html.matchAll(/data-album="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(order(ctx.rotationShelf(r,false)),['Old LP 1','Old LP 2','Old LP 3','Old LP 4']);
  assert.equal(order(ctx.rotationShelf(r,false)).length,4,'A second yearly rack may show them again');
  assert.equal(r.records[0].name,'Old LP 1');
  assert.equal(r.artists[2].name,'Artist 3');
  assert.equal(r.records[2].rank,3);
});
test('The shuffled long view still leaves out a sleeve that another shelf has',()=>{
  const data=[1,2,3].map(i=>track(i,50-i,{a:'Artist '+i,al:'Old LP '+i}));
  const {ctx,table}=make(data);
  ctx._shelfSeen['artist 1|old lp 1']=1;
  ctx.shuffleShelf=x=>x;
  const html=ctx.rotationShelf(table('ever'),true);
  assert.doesNotMatch(html,/Old LP 1/);
  assert.match(html,/Old LP 2/);
  assert.equal(ctx.rotationShelf(table('ever'),true),'');
});
test('Excluded records stay off the ranked racks and an artist takes one place',()=>{
  const data=[track(1,30,{a:'A',al:'Cuban 45s (DJ Mix)'}),track(2,20,{a:'B',al:'First'}),track(3,10,{a:'B',al:'Second'})];
  const {ctx,table}=make(data);
  const html=ctx.rotationShelf(table('recent'),false);
  assert.doesNotMatch(html,/Cuban|Second/);
  assert.match(html,/First/);
});
test('Buying an unplayed record adds no plays and excluded listening stays out of the chart',()=>{
  const {table}=make([track(1,0,{pc:0,p2:0,vy:1}),track(2,110,{a:'Everton F.C.'}),track(3,20,{t:'Paddington Bear'}),track(4,11,{a:'Daft Punk',t:'One More Time'})]);
  assert.equal(table('recent').tracks.length,0);
  assert.equal(table('ever').artists.length,0);
});
test('Plays pool by artist across multiple singles without making any one of them an album',()=>{
  const {table}=make([track(1,7,{al:'A'}),track(2,7,{al:'B'}),track(3,12,{a:'Another artist',al:'C'})]);
  assert.equal(table('recent').artists[0].total,14);
  assert.equal(table('recent').records[0].total,12);
  assert.equal(table('recent').records[2].rank,2);
});
