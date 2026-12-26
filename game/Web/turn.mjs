import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();w.chooseDog(0);
const r=w.readState, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const times=[];
for(const fast of [0,1])for(const hz of [30,60,120])for(const angle of [1.57,-1.57,Math.PI]){
 w.preset(78);w.step(0,0,2,0,1);
 for(let i=0;i<Math.round(.5*hz);++i)w.step(1,0,fast,1/hz,1);
 const first=r(105),start=r(14),pace=r(63);
 let last=first,peak=0,pivot=0,brake=pace,elapsed=0,steps=0;
 for(let i=1;i<=.8*hz;i++){
   w.step(Math.cos(angle),Math.sin(angle),fast,1/hz,1);
   const yaw=r(105);
   peak=Math.max(peak,Math.abs(wrap(yaw-last))*hz);last=yaw;
   pivot=Math.max(pivot,r(108));brake=Math.min(brake,r(63));
   if(i===Math.round(.067*hz))assert.ok(Math.abs(r(106))>Math.abs(wrap(yaw-first)));
   if(!elapsed&&Math.abs(wrap(yaw-angle))<.175){elapsed=i/hz;steps=r(14)-start}
 }
 assert.ok(peak>4&&peak<10.1);
 assert.ok(Math.abs(wrap(last-angle))<.035);
 assert.ok(brake<.84*pace&&pivot>.23);
 assert.ok(steps>2&&elapsed>0&&elapsed<.57);
 if(angle===Math.PI){
   assert.ok(steps>6&&elapsed>.31);
   times.push(elapsed);
 }
}
assert.ok(Math.max(...times)-Math.min(...times)<.055);
w.preset(78);
assert.equal(r(108),0);
assert.equal(r(106),0);
console.log('PASS 18 turns at 30, 60 and 120 Hz, 180° within 10° in',times,'seconds');
