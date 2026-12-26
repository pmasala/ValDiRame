import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();w.chooseDog(0);w.preset(78);
let maxCount=0,maxElems=0,mem=w.memory.buffer;
for(let i=0;i<4;i++){
 w.closeUp(i);
 for(const [x,y] of [[390,844],[844,390],[1152,700]]){
  w.step(0,0,0,.08,1);
  let n=w.sharedFrame(x,y,3.24,-.105,3.45,.08);
  const a=w.actorElements(),start=w.actorStart();
  assert.ok(n>start&&n<=262144&&a>0&&a<=851968&&a%3===0);
  assert.ok(new (n<65535?Uint16Array:Uint32Array)(mem,w.actorData(),a).every(v=>v>=start&&v<n));
  assert.ok(new Float32Array(mem,w.triangles(),n*6).every(Number.isFinite));
  maxCount=Math.max(n,maxCount);maxElems=Math.max(a,maxElems);
 }
}
w.closeUp(0);assert.equal(w.readState(4),-39.2);assert.equal(w.readState(104),1);
console.log('PASS 12 views, original positions and visible actors, peak vertex and index counts',maxCount,maxElems);
