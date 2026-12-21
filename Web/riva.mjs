import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {riverStones} from '../docs/riva.js';
import {frustum} from '../docs/visibilita.js';
import {views} from '../docs/viste.js';

const w=new WebAssembly.Instance(new WebAssembly.Module(
  readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const shore=riverStones(w),v=shore.vertices;
assert.deepEqual(v,riverStones(w).vertices);
assert.ok(v.length>0&&v.length%18===0&&v.every(Number.isFinite));
const count=v.length/6;
let sent=0,inside=0;
const f=frustum();
for(let j=0;j<20;j++){
  const preset=j%4;
  w.preset(1+preset);
  const [yaw,pitch,distance]=views[preset];
  const [width,height]=j%3===1?[390,844]:[1920,1080];
  const focal=Math.max(width*.724,height*.99);
  const n=w.gpuFrame(width,height,j<4?yaw:j*.63,pitch,distance,0);
  assert.ok(n>0&&n<65536);
  const s=new Float32Array(w.memory.buffer,w.sceneData(),24);
  f.set(s,2*focal/width,2*focal/height);
  const drawn=new Uint8Array(count);
  shore.draw({drawArrays(mode,first,num){
    assert.ok(first>=0&&first%3===0&&num>0&&num%3===0&&first+num<=count);
    for(let i=first;i<first+num;i++)assert.equal(drawn[i]++,0);
    sent+=num;
  }},f);
  for(let i=0;i<count;i++){
    const x=v[6*i]-s[0],y=v[6*i+1]-s[1];
    for(const sign of [-1,1]){
      const z=sign*v[6*i+2]-s[2];
      const dot=k=>x*s[k]+y*s[k+1]+z*s[k+2];
      const d=dot(3);
      if(d<.09||Math.abs(dot(6))*focal>width*.5*d||Math.abs(dot(9))*focal>height*.5*d)continue;
      inside++;assert.equal(drawn[i],1);
    }
  }
}
assert.ok(inside>count&&sent<20*count*.8);
console.log('PASS deterministic banks,',inside,'visible stone vertices in 40 direct and mirrored views');

// Sweep the wider desktop and portrait frusta on either side of the notch.
// Verify finite animated geometry, the stream budget and a repeatable reset.
let peak=0;
function crossing(){
  w.preset(1);
  let stream;
  for(let i=0;i<480;i++){
    if(i===90)w.breeze(1);
    if(i===185)w.weather(1);
    w.step(.8,-.6,1,1/60,1);
    if(i%4!==3)continue;
    const [x,y]=i%8===3?[1920,1080]:[390,844];
    const n=w.gpuFrame(x,y,-.15+Math.sin(i*.039)*Math.PI,-.126,8.5,4/60);
    assert.ok(w.ridgeCount()>0&&n>w.ridgeCount()&&n<=65536);
    stream=new Float32Array(w.memory.buffer,w.triangles(),n*6);
    assert.ok(stream.every(Number.isFinite));peak=Math.max(peak,n);
  }
  return stream.slice();
}
assert.deepEqual(crossing(),crossing());
console.log('PASS two repeatable camera sweeps with wind and rain, peak',peak,'vertices');
