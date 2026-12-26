import {intervals} from '../docs/fluidita.js';
import assert from 'node:assert/strict';
const meter=intervals();
function windowOf(next){
  for(let i=0;i<200;i++){
    const sample=meter.sample(next(i),4);
    if(sample)return sample;
  }
  assert.fail('missing performance interval');
}
assert.equal(meter.sample(0,0),undefined);
const ideal=windowOf(()=>1000/60);
assert.ok(Math.abs(ideal.fps-60)<1e-6);
assert.equal(ideal.frame.p95,1000/60);
assert.equal(ideal.cpu.median,4);
assert.equal(ideal.gpu,null);
const drops=windowOf(i=>i%10===0?50:1000/60);
assert.ok(drops.fps<51&&drops.frame.p95===50&&drops.stalls>=7);
meter.sample(1400,4);
meter.gpu().push(27);
meter.reset();
const resumed=windowOf(()=>100);
assert.equal(resumed.frame.samples,15);
assert.equal(resumed.fps,10);
assert.equal(resumed.gpu,null);
console.log('PASS 60 Hz, stalls, pause and absent GPU timing');

// Exercise the optional display with and without a timer extension.
const previous=globalThis.document;
let label;
try{
  globalThis.document={
    createElement:()=>({setAttribute(){},append(...parts){this.parts=parts}}),
    body:{append(v){label=v}}
  };
  const display=(await import('../docs/fluidita.js')).meter();
  for(const driver of ['WebGL 2','CPU']){
    display.connect(driver==='CPU'?null:{getExtension(){return null}},driver);
    for(let i=0;i<100;i++){
      const now=1000+i*1000/60;
      display.begin(now,!!i);
      display.end(now,performance.now()-4,390,760);
    }
    const [top,bottom]=label.parts;
    assert.match(top.textContent,/60,0 FPS.*P95 17 ms/);
    assert.ok(bottom.textContent.startsWith(driver)&&bottom.textContent.includes('390×760'));
    assert.equal(bottom.textContent.includes('GPU'),false);
    assert.equal(/CPU [0-9]+ ms/.test(bottom.textContent),driver!=='CPU');
  }
}finally{
  if(previous===undefined)delete globalThis.document;
  else globalThis.document=previous;
}
console.log('PASS local frame display and renderer switch');
