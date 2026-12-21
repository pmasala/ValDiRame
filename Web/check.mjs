import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const bytes=readFileSync(new URL('../docs/ford.wasm',import.meta.url));
const mod=new WebAssembly.Module(bytes);
assert.deepEqual(WebAssembly.Module.imports(mod),[]);
const w=new WebAssembly.Instance(mod).exports;
w._initialize();
w.reset();
w.prepare();
const read=w.readState;
assert.equal(read(4),-9);
assert.equal(read(5),8.5);
assert.ok(w.height(0,0)<0 && w.height(0,10)>0);
for(let j=0;j<8;j++)assert.ok(w.bank(w.house(j,0),w.house(j,1))>=5);
let together=false,wet=false;
for(let n=0;n<480;n++){
  w.step(.8,-.6,1,1/60,1);
  together ||= read(6)<0 && read(12)<0;
  wet ||= Array.from({length:12},(_,i)=>read(18+3*i)).some(age=>age<1);
}
assert.ok(together && wet,'both enter water and generate waves');
assert.ok(read(6)>0 && read(12)>0 && read(5)<w.river(read(4)),'both reach the other bank');
console.log('PASS ford, waves, opposite bank and eight dry house sites');
w.step(0,0,2,.1,1);
assert.equal(read(2),1);
w.step(0,0,4,.1,1);
const saved=[read(4),read(5)];
for(let i=0;i<36;i++) w.step(0,1,0,.1,1);
assert.deepEqual([read(4),read(5)],saved);
w.step(0,0,8,.1,1);
for(let i=0;i<80;i++) w.step(0,0,0,.1,1);
assert.ok(Math.hypot(read(4)-read(10),read(5)-read(11))<1.6);
console.log('PASS character swap, wait and recall');
w.reset();
w.setHour(23.999);w.step(0,0,0,.1,180);
assert.ok(read(1)<1);
for(const [x,y] of [[390,844],[844,390],[1280,720]]){
  const frames=new Set();
  for(const h of [6.45,12.15,17.45,22]){
    w.setHour(h);
    const ptr=w.frame(x,y,-.15,-.126,8.5,.016);
    assert.ok(ptr);
    const data=new Uint32Array(w.memory.buffer,ptr,x*y);
    for(let i=0;i<data.length;i+=231)assert.equal(data[i]>>>24,255);
    // A single shadowed pixel may match at dawn and sunset. Sample the full view.
    const grid=[];
    for(let i=0;i<data.length;i+=419)grid.push(data[i]);
    frames.add(grid.join(','));
    assert.ok(new Set(data).size>500);
  }
  assert.equal(frames.size,4);
  console.log('PASS',x,y,'dawn, midday, sunset and night');
}
assert.equal(w.frame(0,390,0,0,4,.016),0);
assert.equal(w.frame(2048,2048,0,0,4,.016),0);
for(let j=0;j<32;j++)assert.ok(w.frame(400,224,j*.4,-.64+j*.022,4.7+(j%8),.05));
console.log('PASS viewport bounds and camera orbit');
