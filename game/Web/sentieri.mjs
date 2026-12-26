import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {navigation,entry,exitNear,stair,screenPoint,groundPoint,pickHouse,pickHandle} from '../docs/passi.js';
import {arrive} from '../docs/visita.js';
import {views} from '../docs/viste.js';
import {houses} from '../docs/case.js';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState,nav=navigation(w);
let cases=0,label='';
const close=(a,b)=>Math.hypot(a-r(4+6*r(2)),b-r(5+6*r(2)))<.32;
function finish(rate=24,settle=1.6){
  const dt=1/rate;
  for(let i=0;i<60*rate&&nav.goal;++i){
    const v=nav.drive(dt);
    assert.notEqual(v,'blocked',label+' '+r(4)+','+r(5));
    if(v)w.step(v[0],v[1],+v[2],dt,1);
  }
  assert.ok(!nav.goal,label);
  for(let i=0;i<settle*rate;i++)w.step(0,0,0,dt,1);
  cases++;
}
function both(inHouse){
  for(const i of [0,1])assert.equal(w.room(i)>=2,inHouse,label+' actor '+i+' room '+w.room(i));
}
const sizes=[[320,568],[390,844],[844,390],[768,1024],[1180,820]];
for(const v of [8,12,13,14,15,16,17,18]){
  w.preset(v);const door=entry(w);
  for(const [W,H] of sizes){
    w.gpuFrame(W,H,...views[v-1].slice(0,3),0);
    const [x,y]=screenPoint(w,W,H,door.x,door.y,w.walkHeight(door.x,door.y)+1.55);
    assert.equal(pickHouse(w,W,H,x/W,y/H)?.id,door.id,'wall '+door.id+' '+W);
  }
  for(const side of [-1,1])for(const rate of [12,30]){
    label='lateral '+door.id+' '+side+' '+rate;
    w.preset(v);nav.go(r(4)+side*3.7,r(5));finish(rate);
    assert.equal(entry(w)?.id,door.id,label);
    nav.enter(door);finish(rate);both(true);
    nav.leave(exitNear(w));finish(rate);both(false);
  }
  label='bookmark '+door.id;
  arrive(w,door.id);nav.leave(exitNear(w));finish();both(false);
  if(stairAfterEntering()){
    label='stairs '+door.id;
    nav.climb(stair(w));finish(30,4);
    for(const i of [0,1])assert.equal(w.room(i),5,label+' actor '+i);
    nav.leave(exitNear(w));finish(30,4);both(false);
  }
  function stairAfterEntering(){
    w.preset(v);nav.enter(door);finish(30);return stair(w);
  }
}
console.log('PASS 40 facade projections, 32 lateral round trips, 8 interior exits, 5 ascents with dog and exits from upstairs');
for(const h of houses){
  label='village street '+h.id;
  w.preset(11);nav.enter({x:h.x-h.s*h.u,y:h.y-h.s*h.b,s:h.s,id:h.id});
  finish();both(true);
}
console.log('PASS seven houses from the village street');
for(let role=0;role<2;role++)for(const rate of [10,20,30,60]){
  label='forest '+role+' '+rate;
  w.preset(10);if(role)w.step(0,0,2,0,1);
  nav.go(-5.2,22.5);assert.ok(nav.path.length>=2);
  finish(rate);assert.ok(close(-5.2,22.5),label);
  w.preset(10);if(role)w.step(0,0,2,0,1);
  nav.go(-9.6,22.5);const g=nav.goal;finish(rate);
  assert.ok(close(g.x,g.y)&&Math.hypot(g.x+9.6,g.y-22.5)<1.9,label);
  w.preset(7);if(role)w.step(0,0,2,0,1);
  label='bridge '+role+' '+rate;nav.bridge();finish(rate);assert.ok(close(-49,7.82),label);
  nav.bridge();finish(rate);assert.ok(close(-49,-13.14),label);
}
console.log('PASS trunk detours and near-side taps, both roles and bridge in both directions');
for(const [W,H] of sizes){
  w.preset(7);w.gpuFrame(W,H,...views[6].slice(0,3),0);
  const a=-49,b=-5;
  const [x,y]=screenPoint(w,W,H,a,b,w.walkHeight(a,b));
  const [u,v]=groundPoint(w,W,H,x/W,y/H);
  assert.ok(Math.hypot(u-a,v-b)<.22,'deck '+W);
}
for(const v of [10,2])for(let i=0;i<24;i++){
  label='woodland '+v+' '+i;
  w.preset(v);w.chooseDog(i%6);
  if(i%2)w.step(0,0,2,0,1);
  const k=4+6*r(2),a=i*Math.PI/12;
  nav.go(r(k)+Math.cos(a)*21,r(k+1)+Math.sin(a)*21);
  const g=nav.goal;finish(20);
  assert.ok(close(g.x,g.y),label);
}
console.log('PASS 48 woodland routes from two starting points');
w.chooseDog(0);
label='window';
w.preset(9);const n=w.handles(),data=new Float64Array(w.memory.buffer,w.handlesData(),7*n);
const [key,x,y,z]=data.slice(3*7,4*7);
w.gpuFrame(390,844,Math.atan2(y-r(5),x-r(4)),-.12,5,0);
const dot=screenPoint(w,390,844,x,y,z);
const handle=pickHandle(w,390,844,dot[0]/390,dot[1]/844,390,844);
assert.equal(handle.key,key);
nav.handle(handle);finish(30,2);assert.equal(w.fitting(key),1);
nav.handle(handle);finish(30,2);assert.equal(w.fitting(key),0);
console.log('PASS bridge touch in 5 sizes, window by touch, '+cases+' guided actions');
