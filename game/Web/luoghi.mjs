import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {loadVillage} from '../docs/paese.js';
import {entry,navigation,exitNear,screenPoint,pickHouse} from '../docs/passi.js';
import {views} from '../docs/viste.js';
import {lodges} from '../docs/libro.js';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
await loadVillage(w,()=>gunzipSync(readFileSync(new URL('../docs/paese.vdr',import.meta.url))));
const r=w.readState,nav=navigation(w);
let peak=0,failures=0;
function finish(){
 for(let n=0;n<960&&nav.goal;n++){
  const d=nav.drive(1/24);
  if(d==='blocked')throw Error('blocked '+r(4)+' '+r(5));
  if(d)w.step(d[0],d[1],+d[2],1/24,1)
 }
 assert.ok(!nav.goal);
 for(let i=0;i<60;i++)w.step(0,0,0,1/24,1);
}
for(let v=19;v<=31;v++){
 w.preset(v);
 for(let j=0;j<36;j++){
  w.step(.8,-.6,j===12?3:1,.08,180);
  const n=w.gpuFrame(390,844,j*.18,j*.019-.64,4.7+.3*j,.08);
  assert.ok(n>0&&n<=131072&&n%3===0);peak=Math.max(peak,n);
 }
 if([20,27,28].includes(v))continue;
 try{
  w.preset(v);
  const d=entry(w),id=v===19?9:v<27?v-11:v-13;
  assert.equal(d?.id,id);
  const [yaw,pitch,distance]=views[v-1];
  for(const [W,H] of [[390,844],[844,390],[1920,1080]]){
   w.gpuFrame(W,H,yaw,pitch,distance,0);
   const p=screenPoint(w,W,H,d.x,d.y,w.walkHeight(d.x,d.y)+1.55);
   assert.equal(pickHouse(w,W,H,p[0]/W,p[1]/H)?.id,id,'projection');
  }
  nav.enter(d);finish();
  assert.ok(w.room(0)>=2&&w.room(1)>=2,'ingresso '+w.room(0)+' '+w.room(1));
  assert.equal(r(84),id-2);
  nav.leave(exitNear(w));finish();
  assert.ok(w.room(0)<2&&w.room(1)<2,'uscita '+w.room(0)+' '+w.room(1));
  w.preset(100+id);
  assert.equal(r(84),id-2);
  assert.equal(w.interact(),12+86+(id-9)*5+2,'door inside');
  for(let i=0;i<50;i++)w.step(0,0,0,1/60,1);
  assert.equal(w.fitting(12+86+(id-9)*5+1),0);
  console.log('PASS',lodges[id-9].name);
 }catch(e){failures++;console.error('FAIL',v,e.message,[r(4),r(5),r(10),r(11)])}
}
console.log('Peak',peak);
assert.equal(failures,0)
let passed=0;
for(let id=9;id<19;id++){
 for(const opening of [0,2,3,4]){
   w.preset(100+id);
   let count=w.handles(),a=new Float64Array(w.memory.buffer,w.handlesData(),count*7);
   const [key,u,v,,x,y]=a.slice(opening*7,opening*7+6);
   try{
    nav.handle({x,y,key,door:false});finish();
    assert.equal(w.fitting(key),1);
    assert.ok(w.useWindow(key));
    for(let i=0;i<36;i++)w.step(0,0,0,1/60,1);
    assert.equal(w.fitting(key),0);
    passed++;
   }catch(e){failures++;console.error('Window',id,opening,e.message,r(4),r(5),u,v)}
 }
}
console.log(passed,'windows opened and closed');
assert.equal(failures,0);
