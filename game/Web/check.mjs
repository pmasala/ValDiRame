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

// Validate the scene the WebGL renderer consumes without requiring a GPU.
// No graphics API is mocked here. Shader and interaction tests are separate.
const {views}=await import('../docs/viste.js');
assert.equal(views.length,31);
const memory=w.memory.buffer;
const floats=(ptr,length)=>new Float32Array(memory,ptr,length);
const ground=floats(w.groundBuffer(),251*251*9);
for(let i=0;i<251*251;i+=47){
  const [x,y,z]=ground.subarray(9*i,9*i+3);
  assert.equal(x,Math.floor(i/251)-125);
  assert.equal(y,i%251-125);
  assert.ok(Math.abs(w.height(x,y)-z)<.00001);
}
for(const layer of [0,1]){
  const n=w.plantCount(layer),p=w.plants(layer);
  assert.ok(n>(layer?5000:500));
  const plants=floats(p,n*7),packed=new Int32Array(memory,p,n*7);
  for(let i=0;i<7*n;i+=7){
    const [x,y,z,h]=plants.subarray(i,i+4);
    assert.ok(Math.abs(w.height(x,y)-z)<.00001&&h>0);
    const k=packed[i+6];
    assert.ok(layer?((k>=4&&k<=9)||(k>=20&&k<40)):((k>=0&&k<=3)||(k>=10&&k<20)));
  }
}
assert.equal(w.texture(49)-w.texture(0),49*512*512*4);
assert.equal(w.gpuFrame(0,512,0,0,7,0),0);
console.log('PASS geometry, plant strides, texture array and WebGL size guards');
let peak=0;
for(const [i,[yaw,pitch,distance,name]] of views.entries()){
  const args=[800,450,yaw,pitch,distance,0];
  const snapshot=()=>{
    w.preset(i+1);
    const n=w.gpuFrame(...args);
    assert.ok(n>0&&n<=(i<18?65536:131072)&&n%3===0);
    assert.ok(w.ridgeCount()>0&&w.ridgeCount()<n&&w.ridgeCount()%3===0);
    assert.equal(read(2),0);assert.equal(read(0),0);
    assert.equal(read(1),[17.45,8.65,15.8,21.4,15.45,16.75,15.45,17.25,20.85,14.2,15.8,...Array(7).fill(15.85),...Array(7).fill(15.74),16.8,17.85,18.41,17.87,15.74,15.74][i]);
    assert.equal(read(6)<0,i===2);assert.equal(read(12)<0,i===2);
    const stream=floats(w.triangles(),n*6);
    assert.ok(stream.every(Number.isFinite));
    const camera=floats(w.sceneData(),24).slice();
    assert.ok(camera.every(Number.isFinite));
    const sample=stream.slice();
    assert.ok(w.frame(...args));
    assert.deepEqual(floats(w.sceneData(),24),camera);
    return sample;
  };
  const expected=snapshot();
  for(let j=0;j<36;j++){
    w.step(.8,-.6,j===12?3:1,.08,180);
    const n=w.gpuFrame(390,844,j*.18,j*.019-.64,4.7+.3*j,.08);
    peak=Math.max(peak,n);
    assert.ok(n>0&&n<=(i<18?65536:131072)&&n%3===0);
  }
  assert.deepEqual(snapshot(),expected);
  console.log('PASS',name,'repeated camera, clock and mesh after crossing and role swap');
}
assert.equal(w.memory.buffer,memory);
console.log('PASS stable memory, maximum observed vertices',peak,'of 131072 (initial views within the original 65536)');

await import('./companion.mjs');
await import('./turn.mjs');
await import('./weather.mjs');
await import('./performance.mjs');
await import('./riva.mjs');
await import('./vegetazione.mjs');
await import('./casa.mjs');
await import('./borgo.mjs');
await import('./luoghi.mjs');
await import('./dogs.mjs');
await import('./fetch.mjs');
await import('./tocco.mjs');
await import('./sentieri.mjs');
await import('./soglie.mjs');
await import('./lod.mjs');
await import('./emozioni.mjs');
await import('./continuita.mjs');
await import('./efficienza.mjs');
await import('./mesh22.mjs');
await import('./monitor22.mjs');
await import('./flower22.mjs');
await import('./pipeline23.mjs');
await import('./pipeline24.mjs');
await import('./profiloPrato.mjs');
await import('../Tests/Pareti.mjs');
await import('../Tests/Pendici.mjs');
await import('../Tests/Larici.mjs');
await import('../Tests/Valichi.mjs');
await import('../Tests/Strati.mjs');
await import('../Tests/Calcite.mjs');
await import('../Tests/Sassifraga.mjs');
