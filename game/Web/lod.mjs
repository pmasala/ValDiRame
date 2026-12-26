import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {approach,ease,fade,flora,houseLOD,houseWeight,homeRange,quality} from '../docs/lod.js';
import {buildings,stream} from '../docs/stanze.js';
import {grove} from '../docs/visibilita.js';
const asset=file=>readFileSync(new URL('../docs/'+file,import.meta.url));
const w=new WebAssembly.Instance(new WebAssembly.Module(asset('ford.wasm'))).exports;
w._initialize();w.reset();w.prepare();
let loads=0,evicted=0;
const io={
 read(id){if(id===2)loads++;const b=gunzipSync(asset('soglie/'+id+'.bin'));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)},
 async jpg(){return {}}
};
w.preset(8);
const town=stream(w,io,k=>k,m=>m,m=>{if(m.h.id===2)evicted++});
await town.update();
assert.equal(town.live(),7);
let a=town.step(0),peak=0;
assert.equal(a,1);
for(const v of [-1,1,-1,1]){
 let middle=0;
 for(let j=0;j<705;j++){
  w.step(0,v,0,1/60,1);
  const old=a;
  a=town.step(1/60);
  peak=Math.max(peak,Math.abs(a-old));
  if(a>0&&a<1)middle++;
  assert.equal(a,ease((32-Math.hypot(w.readState(4)+49,w.readState(5)-22))/14));
 }
 assert.ok(middle>300);
 assert.equal(a,v>0?1:0);
}
assert.ok(peak<.005);assert.equal(loads,1);assert.equal(evicted,0);
console.log('PASS 2820 steps on the bridge, four crossings, one red cottage download, peak weight change',peak);
// This is the actual user-facing start, just outside the transition.
w.preset(7);
const walk=stream(w,io,k=>k,m=>m,()=>{});
await walk.update();
assert.equal(walk.live(),7);
let progression=walk.step(1/60);
assert.equal(progression,0);
for(let f=0;f<400;f++){
  w.step(0,1,0,1/60,1);
  const next=walk.step(1/60);
  assert.ok(next>=progression&&next-progression<.005);
  progression=next;
}
assert.equal(progression,1);
console.log('PASS view 7, preloaded before 32 m and fully detailed by 18 m');
for(const {x,y} of buildings){
 let owner=-1;
 for(let i=0;i<buildings.length;i++){
  const h=buildings[i];
  for(let n=0;n<=200;n++){
   const k=n/200;
   const lod=houseLOD(buildings,x+(h.x-x)*k,y+(h.y-y)*k,owner);
   if(lod.owner!==owner&&n>0&&lod.owner>=0&&owner>=0)assert.ok(lod.target>=houseWeight(Math.hypot(h.x-x,h.y-y)*(1-k)));
   owner=lod.owner;
   if(n===200){assert.equal(owner,i);assert.equal(lod.target,1)}
  }
 }
}
// All four buildings around the square should coexist. Real asset reads,
// with enough event-loop turns for serialized background work to finish.
let pos=[-19,52];
const sim={readState:n=>n===2?0:pos[n-4]};
const square=stream(sim,io,k=>k,m=>m,()=>{});
await square.update();
for(let i=0;i<42;i++){square.step(.04);await new Promise(r=>setImmediate(r))}
for(const id of [0,1,2,3])assert.ok(square.visible.find(m=>m.id===id)?.amount>.93);
pos=[-22,52];for(let j=0;j<20;j++)square.step(.04);
for(let f=0;f<=240;f++){
  pos=[-22+5*f/240,52];square.step(1/60);
  for(const id of [0,1]){
    const h=buildings[id],r=Math.hypot(pos[0]-h.x,pos[1]-h.y);
    assert.equal(square.visible.find(m=>m.id===id)?.amount,ease(houseWeight(r)));
  }
}
assert.equal(mergedWeight(18),1);
function mergedWeight(d){return ease(houseWeight(d))}
assert.equal(mergedWeight(25),.5);assert.equal(mergedWeight(32),0);
assert.equal(homeRange.prepare,40);assert.ok(homeRange.retain>homeRange.prepare);
console.log('PASS simultaneous facades, full detail at 18 m, half at 25 m, starts at 32 m');
for(const dt of [1/120,1/60,1/30,.1,.25,1]){
 let u=0;
 for(const target of [1,.15,.87,0]){
  for(let j=0;j<110;j++){
   const next=approach(u,target,dt);
   assert.ok(Math.abs(ease(next)-ease(u))<=.113);
   u=next;
  }
  assert.equal(u,target);
 }
}
console.log('PASS eight houses, reversal, frame stalls and 120/60/30 Hz');
const sizes=quality();
let scale=1,last=-Infinity;
for(let frame=0;frame<520;frame++){
 const now=frame*16.67,slow=frame<200;
 if(frame%20===0)sizes.sample(slow?77:9,slow?17:60,false);
 const next=sizes.next(scale,now,slow,!slow);
 assert.ok(next>=.97*scale&&next<=1.025*scale&&next<=1);
 if(scale!==next){assert.ok(now-last>=110);last=now}
 scale=next;
 if(frame===195)assert.ok(scale<.75);
}
assert.ok(scale>.8);
const stable=quality();
for(let i=0;i<40;i++){
 stable.sample(i%2?34:27,30,true);
 assert.equal(stable.next(1,i*500,false,false),1);
}
console.log('PASS resolution bounds and no oscillation around 30 fps');
const calls=[];
const gl={bindBuffer(){},bufferSubData(){},bindVertexArray(){},drawArraysInstanced(mode,start,n,count){calls.push([start,n,count])}};
const all={visible:()=>true};
const group=grove(gl,()=>({}),[80,85,98,110,115].flatMap(x=>[x,0,0,6,1,1,0]),0);
group(all,[0,0,0],[0,0,0],0);
assert.deepEqual(calls,[[0,18,4],[flora.billboardVertex,6,4]]);
for(const [lo,hi] of Object.values(flora).filter(Array.isArray)){
 assert.equal(fade(lo,hi,lo),1);
 assert.equal(fade(lo,hi,hi),0);
 assert.ok(Math.abs(fade(lo,hi,(lo+hi)/2)-.5)<.00001);
}
console.log('PASS overlapping distant trees, callbacks and coverage boundaries');
