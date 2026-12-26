import {readFileSync} from 'node:fs';
import {navigation,entry,exitNear,screenPoint,groundPoint} from '../docs/passi.js';
import {views} from '../docs/viste.js';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState;
let n=0,errors=0;
for(const view of [8,12,13,14,15,16,17,18])for(let dog=0;dog<6;dog++)for(let role=0;role<2;role++){
  w.chooseDog(dog);w.preset(view);if(role)w.step(0,0,2,0,1);
  const nav=navigation(w),door=entry(w),rate=[10,20,30,60,120,12][dog];
  assert.ok(door,'missing entry '+view);
  nav.enter(door);
  for(let i=0;i<rate*14&&nav.goal;i++){
    const vec=nav.drive(1/rate);
    if(!vec||vec==='blocked')break;
    w.step(vec[0],vec[1],+vec[2],1/rate,1);
  }
  for(let j=0;j<rate*2;j++)w.step(0,0,0,1/rate,1);
  if(w.room(0)<2||w.room(1)<2){
    if(!role)console.log('FAIL',view,dog,w.room(0),w.room(1),r(4).toFixed(2),r(5).toFixed(2),r(78),r(79));
    errors++;
  }
  const way=exitNear(w);
  if(!way){errors++;if(!role)console.log('no exit',view,r(4),r(5));continue}
  nav.leave(way);
  for(let i=0;i<rate*14&&nav.goal;i++){
    const vec=nav.drive(1/rate);
    if(!vec||vec==='blocked')break;
    w.step(vec[0],vec[1],+vec[2],1/rate,1);
  }
  for(let j=0;j<rate*2;j++)w.step(0,0,0,1/rate,1);
  if(w.room(0)>=2||w.room(1)>=2){
    if(!role)console.log('exit fail',view,dog,w.room(0),w.room(1),r(4),r(5));
    errors++;
  }
  n++;
}
console.log('Round trips',n,'failed',errors);
assert.equal(errors,0);
for(const [width,height] of [[320,568],[844,390],[768,1024],[1180,820]]){
  w.preset(11);w.gpuFrame(width,height,...views[10].slice(0,3),0);
  const x=r(4)+3,y=r(5),pos=screenPoint(w,width,height,x,y,w.height(x,y));
  const [tx,ty]=groundPoint(w,width,height,pos[0]/width,pos[1]/height);
  assert.ok(Math.hypot(tx-x,ty-y)<.2);
  const nav=navigation(w);nav.go(tx,ty);
  for(let j=0;j<150&&nav.goal;j++){
    const v=nav.drive(1/30);
    if(!v)break;
    w.step(v[0],v[1],+v[2],1/30,1);
  }
  assert.ok(Math.hypot(r(4)-x,r(5)-y)<.35);
  nav.go(110,110);nav.cancel();assert.equal(nav.drive(.1),null);
}
console.log('PASS tap projection, automatic walking, cancellation in four formats');
