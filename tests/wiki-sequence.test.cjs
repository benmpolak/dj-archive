const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'..','wiki','studio.js'),'utf8');
const {sequence}=vm.runInNewContext(code+'\n;({sequence:wikiSequence})',{labViews:{}});
const tight=(a,b)=>Math.abs(a-b)<=3?-Math.abs(a-b):-Infinity;
test('finds an order around a fixed point without dropping a cut',()=>{
 const initial=[100,111,103,107,104,109];
 const result=sequence(initial,j=>j===3,tight);
 assert.deepEqual(Array.from(result),[100,103,104,107,109,111]);
 assert.deepEqual(initial,[100,111,103,107,104,109]);
});
test('keeps an equal order and refuses impossible jumps or missing records',()=>{
 const v=[100,103,106];
 assert.equal(sequence(v,()=>false,tight),v);
 assert.equal(sequence([100,103,112],()=>false,tight),null);
 assert.equal(sequence([100,undefined,104],()=>false,tight),null);
 assert.equal(sequence([100,106,103],j=>j===1,tight),null);
});
test('prefers a better run over the strongest first pairing',()=>{
 const score=(a,b)=>a===1&&b===3?9:(a===1&&b===2||a===2&&b===3||a===3&&b===4)?7:0;
 const v=[1,3,2,4];
 assert.deepEqual(Array.from(sequence(v,j=>j===3,score)),[1,2,3,4]);
});
