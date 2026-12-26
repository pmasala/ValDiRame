import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const w=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const mem=w.memory.buffer,r=w.readState,dt=1/60;
const n=w.plantCount(1),info=new Float32Array(mem,w.plantInfo(),3*n);
const plants=new Float32Array(mem,w.plants(1),7*n);
const bend=new Float32Array(mem,w.bendData(),34*4*256);
const offsets=id=>{
  const row=info[3*id+2];
  return row?bend.slice((row-1)*136,row*136):new Float32Array(136);
};
const run=(frames,x,y,flags=0)=>{
  for(let i=0;i<frames;i++)w.step(x,y,i?flags&1:flags,dt,1);
};
const role=i=>{if(i)w.step(0,0,2,0,1)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,[a,b]);
const size=w.gardenMesh();
assert.ok(size>12000&&size<=65536);
assert.ok(new Float32Array(mem,w.triangles(),6*size).every(Number.isFinite));
for(const i of [0,1]){
  const lead=4+6*i,pal=10-6*i;
  w.preset(7);role(i);
  run(56,0,1,5);
  close(r(62+i),i?8.4:7.2);
  assert.ok(r(75+i)>.91);
  w.preset(7);role(i);
  const waiting=r(pal+1);
  run(71,0,1,4);close(r(62+i),2.45);
  if(i)assert.ok(r(77)>.85&&r(76)<.01);
  let peak=0;
  for(let j=0;j<390;j++){
    w.step(0,1,0,dt,1);
    const y=r(lead+1);
    close(r(pal+1),waiting);
    assert.ok(!r(lead+5)&&r(lead+2)>.49);
    if(Math.abs(y+2.66)<8.5)close(r(lead+2),1.65-1.08*((y+2.66)/8.5)**2);
    peak=Math.max(peak,r(lead+2));
  }
  assert.ok(peak>1.649&&r(lead+1)>5.84);
  for(let j=0;j<300;j++){
    w.step(0,0,j?0:8,dt,1);
    assert.ok(r(pal+2)>.48&&!r(pal+5));
  }
  assert.ok(Math.hypot(r(4)-r(10),r(5)-r(11))<1.6);
  for(let k=18;k<52;k+=3)assert.ok(r(k)>=1,'no water rings on deck');
  w.preset(5);role(i);run(90,1,0,5);
  close(r(lead),-49+1.6-.37);
  const stride=r(lead+4);
  run(45,1,0,1);close(r(lead+4),stride);close(r(62+i),0);
}
console.log('PASS both leads at walk and sprint, arched deck, rail stops and dry recall');

// Entirely transparent cards cannot collide. Fill the test atlas with opaque
// paint and replay in still air, independently inspecting each spring column.
w.silhouettes();w.preset(6);run(30,1,0,5);assert.equal(w.bendCount(),0);
new Uint8Array(mem,w.texture(4),6*512*512*4).fill(255);w.silhouettes();
for(const lead of [0,1]){
  w.preset(6);role(lead);
  assert.equal(w.bendCount(),0);assert.equal(r(67),0);
  run(38,1,0,5);
  assert.ok(r(71+lead)>0&&r(72-lead)===0);
  const active=w.bendCount();
  assert.ok(active>0&&active<256);
  const rows=new Set(),track=[];
  let untouched=0,partial=0;
  for(let id=0;id<n;id++){
    const [x,y,,h,width]=plants.subarray(id*7,id*7+5);
    const [a,b,row]=info.subarray(id*3,id*3+3);
    if(!row){
      if(Math.hypot(x-r(4+6*lead),y-r(5+6*lead))<1)untouched++;
      continue;
    }
    assert.ok(row>0&&row<=active&&!rows.has(row));rows.add(row);
    let hit=0;
    for(let j=0;j<34;j++){
      const index=(row-1)*136+j*4;
      if(!bend[index+2])continue;
      hit++;
      const q=(j%17/16-.5)*h*width;
      const sx=x+(j<17?a:-b)*q,sy=y+(j<17?b:a)*q;
      // The waiting dog turns its muzzle as it tracks the walker.
      const turning=!lead&&Math.hypot(sx+16.5,sy-13.1)<.76;
      assert.ok(turning||sx>=-17.7&&sx<=r(4+6*lead)+1.08);
      assert.ok(turning||Math.abs(sy-14.4)<.29||Math.abs(sy-13.1)<.29);
      if(lead&&sx>-15&&sx< -14&&Math.abs(sy-13.1)<.28)track.push([id,j]);
    }
    if(hit>0&&hit<34)partial++;
  }
  assert.equal(rows.size,active);assert.ok(partial>4&&untouched>0);
  if(lead){
    assert.ok(track.length>0);
    run(6,1,0,1);
    assert.ok(track.some(([id,j])=>offsets(id)[j*4+2]<0));
    run(130,1,0,1);
    assert.ok(track.every(([id,j])=>offsets(id)[j*4+2]===0));
  }else{
    run(90,1,0,1);
    assert.ok(r(4)<-8.79&&r(4)>-8.81);
    assert.equal(r(71),0);
  }
  console.log('PASS',lead?'dog':'walker',active,'live,',partial,'partial,',untouched,'nearby untouched');
}
w.preset(6);assert.equal(w.bendCount(),0);
assert.ok(info.every((x,j)=>j%3!==2||x===0));
console.log('PASS transparent gaps, release, quiet at rest and complete reset');

// The follower must not yield across the other lane while accelerating.
for(const lead of [0,1])for(const hz of [30,60,120]){
  w.preset(7);role(lead);
  for(let j=0;j<hz*3;j++){
    w.step(0,1,j>=hz?1:0,1/hz,1);
    assert.ok(r(4)-r(10)>1&&Math.abs(r(5)-r(11))<.5);
    assert.ok(r(6)>.46&&r(12)>.46);
  }
  assert.ok(Math.abs(r(62)-r(63))<.03);
  close(r(62+lead),lead?8.4:7.2);
}
console.log('PASS parallel lanes and matched gait at 30, 60 and 120 Hz');
