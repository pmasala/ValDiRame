import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState;
let peak=0,count=0;
for(let id=0;id<6;id++){
  const reference=[];
  for(let hz of [30,60,120])for(let role of [0,1]){
    w.chooseDog(id);w.preset(1);
    if(role)w.step(0,0,2,0,1);
    const origin=[4,5,10,11].map(r);
    const poses=[];
    for(let i=0;i<5*hz;i++){
      w.step(0,0,i===0?64:0,1/hz,1);
      const n=(i+1)*2;
      if(n%hz===0){
        poses.push([r(97),r(98),r(99)]);
        if(hz===60){
          const verts=w.gpuFrame(role?390:960,role?844:540,-.092,-.17,4.8,.25);
          peak=Math.max(peak,verts);
          assert(verts>0&&verts<=131072);
          assert.ok(new Float32Array(w.memory.buffer,w.triangles(),verts*6).every(Number.isFinite));
        }
      }
      if(i===2*hz){
        assert.ok(r(96)>0&&r(97)>.98&&r(98)>.96&&r(99)>.84);
        assert.deepEqual([4,5,10,11].map(r),origin);
        assert.equal(r(2),role);
      }
    }
    assert.equal(r(96),0);assert(r(97)<.06&&r(98)<.01);
    // Compare the same leader. At 4.2s the follower starts walking again.
    const first=reference[role]??=poses;
    for(let j=0;j<poses.length;j++)for(let m=0;m<3;m++)assert(Math.abs(poses[j][m]-first[j][m])<.045);
    count++;
  }
  w.preset(1);
  w.step(0,0,4,.2,1);
  for(let k=0;k<8;k++)w.step(0,0,0,.2,1);
  assert(r(97)>.95);
  w.step(0,0,8,.2,1);w.step(0,0,0,.21,1);assert(r(97)<.39);
  w.step(0,0,64,.1,1);w.step(1,0,0,.1,1);assert.equal(r(96),0);
  w.preset(3);w.step(0,0,64,.1,1);assert.equal(r(96),0);
}
console.log('PASS',count,'greetings, 6 dogs, 2 roles, 30/60/120 Hz, wait, recall, water and interruption. Peak',peak);
