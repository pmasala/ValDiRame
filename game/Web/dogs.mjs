import {readFileSync} from 'node:fs';
import {views} from '../docs/viste.js';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState,mem=w.memory.buffer;
const state=()=>Array.from({length:88},(_,i)=>r(i));
const gap=()=>Math.hypot(r(4)-r(10),r(5)-r(11));
const run=(count,flags=0,x=0,y=0)=>{
  for(let f=0;f<count;f++)w.step(x,y,f?flags&1:flags,1/60,1);
};
const faces=new Set(),drafts=new Set(),speeds=new Set();
let peak=0;
for(let id=0;id<6;id++){
  assert.equal(w.chooseDog(id),id);
  for(const [j,[yaw,pitch,distance]] of views.entries()){
    w.preset(j+1);
    assert.equal(w.chooseDog(-1),id);
    const n=w.gpuFrame(390,844,yaw,pitch,distance,0);
    peak=Math.max(peak,n);assert.ok(n>0&&n<=131072);
    assert.ok(new Float32Array(mem,w.triangles(),n*6).every(Number.isFinite));
  }
  w.preset(1);run(78,32);
  assert.equal(r(52),6);assert.ok(r(58)>.9);assert.ok(gap()<1.25);
  const a=state();
  const ptr=w.portrait(id,252,1.9,4.03,0);
  assert.ok(ptr);
  const pic=new Uint32Array(mem,ptr,252**2);
  faces.add(pic.reduce((h,v)=>Math.imul(h^v,16777619),1));
  assert.ok(pic.filter(x=>x>>>24===255).length>6000);
  w.portrait((id+1)%6,184,1,3.52,1);
  assert.deepEqual(state(),a);
  assert.equal(w.chooseDog(-1),id);
  assert.ok(w.frame(390,844,-.092,-.235,4.35,.04));
  w.preset(1);run(190,16);assert.equal(r(53),1);run(192,8);assert.ok(gap()<1.6);
  w.preset(7);run(56,7,0,1);assert.equal(r(2),1);speeds.add(r(63).toFixed(2));
  w.preset(3);run(230,7,1,0);assert.equal(r(15),1);assert.ok(r(61)>.95);
  drafts.add(r(12).toFixed(3));assert.ok(r(12)>-.5);
  w.preset(1);run(84,32);const start=gap();
  w.chooseDog(5);run(27,6,0,1);assert.ok(gap()>start);
  console.log('PASS model',id,'selection, rendering, movement, recall, water and switch after pet');
}
assert.equal(speeds.size,6);assert.equal(faces.size,6);assert.equal(drafts.size,6);
assert.equal(w.portrait(6,160,1,1,1),0);
assert.equal(w.portrait(0,2000,1,1,1),0);
assert.equal(w.memory.buffer,mem);
console.log('PASS six portraits, six sprint speeds, six drafts and 108 views, peak',peak);
