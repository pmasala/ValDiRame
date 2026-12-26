import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState,az=-.092;
let count=0,maxMesh=0;
for(let dog=0;dog<6;dog++)for(let role=0;role<2;role++){
  w.chooseDog(dog);w.preset(1);
  if(role)w.step(0,0,2,0,1);
  for(let toy=0;toy<4;toy++){
    assert.equal(w.throwToy(toy,az),1);
    assert.equal(w.throwToy(toy,az),0);
    const sequence=[],rate=[30,60,120][(dog+toy+role)%3];
    let far=0;
    for(let i=0;r(88)&&i<rate*20;++i){
      if(sequence.at(-1)!==r(88)){
        sequence.push(r(88));
        const mesh=w.gpuFrame(role?390:960,role?844:540,az,-.18,5.6,.1);
        assert(mesh>0);
        maxMesh=Math.max(maxMesh,mesh);
      }
      w.step(0,0,0,1/rate,1);
      const gap=Math.hypot(r(10)-r(4),r(11)-r(5));
      far=Math.max(far,gap);
      assert(gap>.63&&r(6)>0&&r(12)>0);
      assert.equal(r(2),role);
      if(r(88)===4)assert(r(92)>=w.height(r(90),r(91)));
    }
    assert.deepEqual(sequence,[1,2,3,4,5,6,7]);
    assert.equal(r(89),toy+1);
    assert(far>2&&Math.hypot(r(10)-r(4),r(11)-r(5))<1.86);
    count++;
  }
}
w.preset(3);assert.equal(w.throwToy(0,0),-2);
w.preset(1);assert.equal(w.throwToy(4,0),0);
for(let mode=0;mode<5;mode++){
  w.preset(1);assert.equal(w.throwToy(0,az),1);
  for(let j=0;j<125;j++)w.step(0,0,0,1/30,1);
  assert(w.readState(88));
  if(mode===0)w.stopPlay();
  if(mode===1)w.chooseDog(2);
  if(mode===2)w.step(0,0,8,1/30,1);
  if(mode===3)w.step(1,0,0,1/30,1);
  if(mode===4)w.preset(1);
  assert.equal(r(88),0);assert.equal(r(89),0);
}
console.log('PASS',count,'retrieves over 6 dogs, 4 toys and both roles. Mesh peak',maxMesh,'vertices. Dry-land guard and five interruptions.');
