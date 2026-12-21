import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const r=w.readState,delta=1/60;
const dist=()=>Math.hypot(r(4)-r(10),r(5)-r(11));
const pose=()=>[r(4),r(5),r(10),r(11)];
const simulation=(x,y,flags,frames,verify)=>{
  for(let i=0;i<frames;i++){
    w.step(x,y,i?flags&1:flags,delta,1);
    verify?.();
  }
};
const idle=(n,flag=0)=>simulation(0,0,flag,n);

w.preset(1);
assert.equal(r(54),1);
idle(78,32);assert.equal(r(52),6);assert.ok(r(58)>.9);
assert.ok(dist()>=.94&&dist()<1.25);
idle(95);assert.equal(r(52),0);
w.preset(3);idle(1,32);assert.equal(r(54),0);assert.notEqual(r(52),6);
w.preset(1);idle(170,16);assert.equal(r(53),1);assert.equal(r(52),2);
assert.ok(dist()>3&&r(57)>.7);
idle(180,8);assert.ok(dist()<1.6);assert.equal(r(53),0);
const before=pose();
w.step(0,0,2,0,1);assert.equal(r(2),1);assert.deepEqual(pose(),before);
assert.equal(r(54),0);
console.log('PASS pet on dry ground, free roaming, sniff, whistle and in-place transfer');

// Independent clearance measurements on the actual generated map.
// Bucket the trunks so this check can run after each 1/60 s substep.
const buckets=new Map(),trees=new Float32Array(w.memory.buffer,w.plants(0),w.plantCount(0)*7);
const key=(x,y)=>Math.floor(x)*1024+Math.floor(y);
for(let i=0;i<trees.length;i+=7){
  const [x,y,,h]=trees.subarray(i,i+4);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const k=key(x+dx,y+dy);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push([x,y,.4+h*.023]);
  }
}
const homes=Array.from({length:8},(_,i)=>[w.house(i,0),w.house(i,1)]);
let previous,checks=0;
function verify(){
  const p=pose();
  for(let i=0;i<4;i+=2){
    const x=p[i],y=p[i+1];
    assert.ok(Math.abs(x)<=124&&Math.abs(y)<=124);
    if(previous)assert.ok(Math.hypot(x-previous[i],y-previous[i+1])<=8.85001*delta,'teleport');
    for(const [a,b] of homes)assert.ok(Math.abs(x-a)>=2.84||Math.abs(y-b)>=2.54,'wall penetration');
    for(const [a,b,rad] of buckets.get(key(x,y))??[])assert.ok(Math.hypot(x-a,y-b)>=rad-1e-8,'trunk penetration');
  }
  assert.ok(dist()>=.94-1e-8,'overlapping actors');
  previous=p;checks++;
}

let count=0,detours=0,longest=0;
for(const view of [1,2,4])for(const lead of [0,1])for(let n=0;n<40;n++){
  w.preset(view);previous=pose();
  if(lead)w.step(0,0,2,0,1);
  const x=lead?4:10,fixed=[r(x),r(x+1)];
  const theta=n*3.883222;
  simulation(Math.cos(theta),Math.sin(theta),5,90+n%6*41,verify);
  simulation(Math.cos(theta+1.57),Math.sin(theta+1.57),1,135,verify);
  simulation(0,0,0,24,verify);
  assert.deepEqual([r(x),r(x+1)],fixed);
  let frame=0;
  do{
    w.step(0,0,frame===0?8:0,delta,1);verify();frame++;
  }while(dist()>1.6&&frame<1200);
  assert.ok(dist()<=1.6,'recall '+[view,lead,n]);
  longest=Math.max(frame,longest);
  if(r(56)>0)detours++;
  count++;
}
assert.ok(detours>30);
console.log('PASS',count,'recalls with both roles,',detours,'detours,',checks,'steps, slowest return',longest,'frames');

for(const lead of [0,1]){
  w.preset(1);previous=pose();
  if(lead)w.step(0,0,2,0,1);
  let swam=false,wet=false;
  simulation(1,0,1,450,verify);
  simulation(0,-1,1,530,()=>{
    verify();swam||=r(60)>.95&&r(61)>.95;wet||=r(59)>.9;
  });
  assert.ok(swam&&wet);
  simulation(0,0,0,360,verify);
  assert.ok(r(6)>0&&r(12)>0&&dist()<1.6);
  assert.equal(r(55),1);
  simulation(0,1,1,640,verify);
  simulation(0,0,0,360,verify);
  assert.ok(r(6)>0&&r(12)>0&&r(5)>w.river(r(4))&&r(11)>w.river(r(10)));
  assert.equal(r(55),2);
}
console.log('PASS swimming, two dry exits and one shake per crossing, both roles');

w.preset(1);previous=pose();
for(const direction of [1,-1]){
  simulation(direction*.8,-direction*.6,1,480,verify);
  simulation(0,0,0,240,verify);
  assert.ok(r(6)>0&&r(12)>0&&dist()<1.6);
  assert.ok(direction*(r(5)-w.river(r(4)))<0);
}
assert.equal(r(55),2);
console.log('PASS round trip through shallow ford');
