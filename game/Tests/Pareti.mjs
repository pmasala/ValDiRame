import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)),{})).instance.exports;
w._initialize();w.reset();w.prepare();
// Reference from 0.24 at the river. Only include the positions in the
// triangle stream, so artists can change pigments without moving a ridge.
const hash=createHash('sha256'),positions=new Set();
for(let i=0;i<16;i++){
  w.preset(1);
  assert(w.gpuFrame(1200,650,i*Math.PI/8,.075,25,0)>0);
  const buffer=new Float32Array(w.memory.buffer,w.triangles(),w.ridgeCount()*6);
  for(let j=0;j<buffer.length;j+=6){
    const xyz=buffer.subarray(j,j+3);
    hash.update(xyz);
    positions.add(xyz.join(','));
  }
}
assert.equal(positions.size,4*360*4);
assert.equal(hash.digest('hex'),'547f455b812bff8d71f81264a1f029be6d9f9f1e0446170dd8f4c816c5eb0261');
const ink=new Uint8Array(w.memory.buffer,w.ridgeInk(),1024*512*4);
let snow=0,forest=0;
for(let i=0;i<ink.length;i+=4){
  const row=i>>12;
  if(row<50)assert.equal(ink[i+1],0);
  if(row>140)assert.equal(ink[i+2],0);
  if(ink[i+1]>175)snow++;
  if(ink[i+2]>175)forest++;
}
assert(snow>20000&&forest>10000);
console.log('PASS original four ridges, 5760 unique positions, snow and forest masks');
