import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const read=w.readState;
const run=(seconds,hz=60)=>{for(let i=0;i<seconds*hz;i++)w.step(0,0,0,1/hz,1)};
for(const hz of [30,120]){
  w.preset(1);w.weather(1);
  run(1,hz);assert.ok(read(64)>.3&&read(65)<.1,'clouds before drops');
  run(9,hz);assert.ok(read(65)>.97&&read(66)>.84);
  w.weather(3);run(4,hz);
  assert.ok(read(65)<.05&&read(66)>.70,'soil dries after shower');
  run(130,hz);assert.ok(read(66)<.02);
  console.log('PASS transitions, ground moisture at',hz,'Hz');
}
w.preset(1);
run(80);assert.ok(read(65)<.01);
run(80);assert.ok(read(65)>.9);
run(130);assert.ok(read(65)<.01);
w.preset(1);
assert.equal(read(65),0);assert.equal(read(66),0);assert.equal(read(68),0);
assert.equal(read(69),0);assert.equal(read(70),0);
console.log('PASS automatic cycle and reproducible restart');
for(const mode of [0,1]){
  w.preset(1);w.breeze(mode);run(5);
  const x=w.house(0,0),y=w.house(0,1),sign=mode?-1:1;
  let lag=0,early=0,lee=0,open=0;
  // Cross-correlation on opposite banks, averaged over two passing fronts.
  const a=[],b=[];
  for(let i=0;i<60*18;i++){
    w.step(0,0,0,1/60,1);
    a.push(w.currentAt(0,-6));b.push(w.currentAt(0,6));
    lee+=Math.abs(w.currentAt(x+sign*1.12,y+sign*3.84));
    open+=Math.abs(w.currentAt(x-sign*1.12,y-sign*3.84));
  }
  // Compare propagation time independently of different bank exposure.
  for(const series of [a,b]){
    const peak=Math.max(...series.map(Math.abs));assert.ok(peak>.25);
    series.forEach((v,i)=>series[i]=v/peak);
  }
  for(let i=140;i<a.length;i++){
    lag+=Math.abs(a[i-127]-b[i]);early+=Math.abs(a[i]-b[i-127]);
  }
  assert.ok(mode?early<lag*.15:lag<early*.15,'opposite order on the banks');
  assert.ok(lee<open*.65,'wall provides shelter');
  console.log('PASS direction',sign,'lag order, leeward/exposed speed ratio',(lee/open).toFixed(3));
}
w.preset(3);w.breeze(2);run(5);assert.equal(w.currentAt(0,0),0);
for(let i=0;i<30;i++)w.step(1,0,1,1/60,1);
assert.ok(Array.from({length:12},(_,k)=>read(18+3*k)).some(v=>v<1));
console.log('PASS actor ripples in still air');
