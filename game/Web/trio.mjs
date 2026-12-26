import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {loadVillage} from '../docs/paese.js';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
await loadVillage(w,()=>gunzipSync(readFileSync(new URL('../docs/paese.vdr',import.meta.url))));
const r=w.readState, gap=(a,b)=>Math.hypot(r(a)-r(b),r(a+1)-r(b+1));
w.chooseDog(0);w.preset(78);
assert.equal(r(104),1);
assert.ok(gap(4,100)>.8&&gap(4,10)>.65&&gap(10,100)>1.25);
const start=r(4),bx=r(100);
let peak=0,elems=0;
function verify(a){
 const n=w.sharedFrame(...a),p=w.actorStart(),m=w.actorElements();
 assert.ok(n>p&&n<=262144&&m>0&&m<=851968&&m%3===0);
 const index=new (n<65535?Uint16Array:Uint32Array)(w.memory.buffer,w.actorData(),m);
 assert.ok(index.every(x=>x>=p&&x<n));
 assert.ok(new Float32Array(w.memory.buffer,w.triangles(),n*6).every(Number.isFinite));
 peak=Math.max(peak,n);elems=Math.max(elems,m);
}
for(const [x,y,d] of [[390,844,6.3],[844,390,4.2],[1152,700,3.45]]){
 verify([x,y,3.24,-.105,d,.05]);
}
for(let i=0;i<80;i++){
 w.step(1,0,0,.05,1);
 assert.ok(r(104)===1&&gap(4,100)<3&&Number.isFinite(r(102)));
 if(i%10===0)verify([960,540,3.24,-.105,3.8,.05]);
}
assert.ok(r(4)>start+4&&r(100)>bx+4&&r(103)>5);
w.step(0,0,2,.05,1);assert.equal(r(2),1);
w.step(0,0,4,.05,1);w.step(0,0,2,.05,1);assert.equal(r(2),0);
w.preset(78);assert.equal(r(100),bx);assert.equal(r(103),0);
console.log('PASS trio, movement, reset, controls, peak vertices and elements',peak,elems);
