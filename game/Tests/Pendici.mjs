import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {navigation} from '../docs/passi.js';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)),{})).instance.exports;
w._initialize();w.reset();w.prepare();w.chooseDog(0);
const r=w.readState,nav=navigation(w);
// Sample the rendered faces independently of the collision bake.
const faces=new Set();
let exposed=0;
for(let yaw=0;yaw<8;yaw++){
  w.preset(1);
  assert(w.gpuFrame(960,540,yaw*Math.PI/4,.01,8,0)>0);
  const a=new Float32Array(w.memory.buffer,w.triangles(),w.ridgeCount()*6);
  for(let i=0;i<a.length;i+=18){
    if(Math.hypot(a[i],a[i+1])>195)continue;
    const token=[a[i],a[i+1],a[i+6],a[i+7],a[i+12],a[i+13]].join(',');
    if(faces.has(token))continue;
    faces.add(token);
    for(let j=0;j<=23;j++)for(let k=0;k<=23-j;k++){
      const point=n=>a[i+n]+((a[i+6+n]-a[i+n])*j+(a[i+12+n]-a[i+n])*k)/23;
      const x=point(0),y=point(1);
      if(Math.abs(x)>124||Math.abs(y)>124||point(2)<w.height(x,y)+.08)continue;
      assert(w.rockDistance(x,y)<1.14,'unprotected rock '+[x,y]);
      exposed++;
    }
  }
}
assert(exposed>1000);
console.log('PASS',exposed,'exposed face samples protected');
const bins=Array.from({length:4},()=>({sum:0,count:0,trees:0,height:0}));
const data=new Float32Array(w.memory.buffer,w.plants(0),w.plantCount(0)*7);
const band=z=>Math.min(3,Math.max(0,Math.floor(z/4)));
for(let i=0;i<data.length;i+=7){
  const [x,y,z,h]=data.subarray(i,i+4);
  if(Math.hypot(x,y)<90||Math.max(Math.abs(x),Math.abs(y))>124)continue;
  const b=bins[band(z)];b.trees++;b.height+=h;
  assert(Math.abs(z-w.height(x,y))<1e-4);
}
for(let x=-124;x<=124;x++)for(let y=-124;y<=124;y++){
  if(Math.hypot(x,y)<90||w.bank(x,y)<2||w.rockDistance(x,y)<1.14)continue;
  const b=bins[band(w.height(x,y))];
  b.sum+=w.coverAt(x,y);b.count++;
}
const cover=bins.map(b=>b.sum/b.count),trees=bins.map(b=>b.height/b.trees);
console.log('Height bands, cover and tree height',cover,trees);
for(let i=1;i<4;i++)assert(cover[i]<cover[i-1]);
assert(trees[3]<trees[0]*.7);
console.log('PASS thinning grass and lower canopy with elevation');
let approaches=0,steps=0,min=Infinity;
function check(){
  for(const k of [4,10]){
    const x=r(k),y=r(k+1),d=w.rockDistance(x,y);
    min=Math.min(min,d);assert(d>=1.1399,'crossed wall '+[x,y,d]);
    if(Math.hypot(x,y)>92&&w.height(x,y)>0)assert(Math.abs(w.height(x,y)-r(k+2))<.0002);
  }
  steps++;
}
for(const lead of [0,1])for(const [x,y] of [[116.97,116.54],[-104.87,104.8],[-101.89,-97.13],[115.58,-112.75],[-112,-111]]){
  w.preset(1);if(lead)w.step(0,0,2,0,1);
  const k=4+6*lead;
  for(let j=0;j<6&&w.rockDistance(r(k),r(k+1))>2.1;j++){
    nav.go(x,y);
    assert(nav.path.length>0,'unreachable touch target');
    for(let n=0;nav.goal&&n<3000;n++){
      const move=nav.drive(.05);
      assert.notEqual(move,'blocked','blocked '+[x,y,lead]);
      if(move)w.step(move[0],move[1],+move[2],.05,1);
      check();
    }
    assert(!nav.goal);
  }
  assert(w.rockDistance(r(k),r(k+1))<2.1);
  const a=Math.atan2(y-r(k+1),x-r(k));
  for(let n=0;n<42;n++){
    w.step(Math.cos(a),Math.sin(a),1,.25,1);
    check();
  }
  for(let n=0;n<30;n++){
    w.step(-Math.cos(a),-Math.sin(a),1,1/30,1);
    check();
  }
  approaches++;
}
assert(min<1.17);
console.log('PASS',approaches,'touch approaches and attempted sprints, both roles,',steps,'checks, minimum clearance',min);
