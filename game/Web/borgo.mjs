import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {houses} from '../docs/case.js';
import {views} from '../docs/viste.js';
import {loadVillage} from '../docs/paese.js';

const asset=name=>readFileSync(new URL('../docs/'+name,import.meta.url));
const w=new WebAssembly.Instance(new WebAssembly.Module(asset('ford.wasm'))).exports;
w._initialize();
w.reset();
w.prepare();
await loadVillage(w,()=>gunzipSync(asset('paese.vdr')));
const mem=w.memory.buffer,r=w.readState;
let faces=0;
for(const [i,h] of houses.entries()){
  w.preset(12+i);
  for(let tier=0;tier<=4;tier++){
    const count=w.district(i,tier,0);
    faces+=count;
    let offset=0;
    while(offset<count){
      const size=w.district(i,tier,offset+1);
      assert.ok(size>0&&size%3===0&&size<=60000);
      assert.ok(new Float32Array(mem,w.triangles(),size*6).every(Number.isFinite));
      offset+=size/3;
    }
    assert.equal(offset,count);
  }
  function move(v,n,flags=0){
    for(let k=0;k<n;k++)w.step(0,h.s*v,k?0:flags,1/60,1);
  }
  move(1,345);
  move(0,45);
  const k=r(78);
  assert.ok(k>=12&&r(85)===1,'entrance '+h.name);
  const latch=r(80);
  const leaves=()=>new Float32Array(mem,w.triangles(),w.district(i,4,1)*6).slice();
  const shut=leaves();
  assert.equal(w.interact(),k+1);
  move(0,67);
  assert.equal(w.fitting(k),1);
  assert.ok(r(80)>latch);
  assert.notDeepEqual(leaves(),shut);
  move(1,9);
  assert.equal(w.interact(),-1,'cannot close through the player');
  move(1,73);
  move(0,85,8);
  assert.ok(w.room(0)>=2&&w.room(1)>=2,'both inside '+h.id);
  for(const pitch of [-.78,.74]){
    assert.ok(w.frame(390,844,views[11+i][0],pitch,5,.05));
    assert.ok(w.gpuFrame(1920,1080,views[11+i][0],pitch,5,.05));
  }
  move(-1,268);move(0,90,8);
  assert.ok(w.room(0)<2&&w.room(1)<2,'exit '+h.id);
  w.preset(12+i);
  assert.equal(w.fitting(k),0);
  console.log('PASS',h.name,'entrance, threshold, both inside, exit, reset');
}
assert.equal(faces,800591);
for(let i=7;i<20;i++)for(let tier=0;tier<5;tier++)faces+=w.district(i,tier,0);
assert.equal(faces*20+3*(faces-800591),w.villageSize());
assert.equal(w.memory.buffer,mem);
console.log('PASS',faces,'static and hinged facets, WASM bytes',mem.byteLength);

// Travel from the street into the existing map without resetting either actor.
for(const [x,stop] of [[4,22],[26,21],[-41,15],[33,52]]){
  w.preset(11);
  const dir=Math.sign(x-r(4));
  for(let n=0;n<2100&&dir*(x-r(4))>0;n++)w.step(dir,0,0,1/60,1);
  assert.ok(Math.abs(r(4)-x)<.1,'street obstructed near '+x);
  for(let n=0;n<1100&&r(5)>stop;n++)w.step(0,-1,0,1/60,1);
  for(const body of [4,10])assert.ok(Math.hypot(r(body)-x,r(body+1)-stop)<2,'path '+[x,stop]);
}
console.log('PASS main road and links to meadow, old village and red house');
