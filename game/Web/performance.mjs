import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolution,openGL,identifyGL} from '../docs/grafica.js';
import {frustum,groundPatches,grove} from '../docs/visibilita.js';
import {gpuTimer,stages,summary,floraBudget} from '../docs/misura.js';
import {views} from '../docs/viste.js';

assert.deepEqual(resolution(1920,1080,1,true,1),[1920,1080]);
assert.deepEqual(resolution(960,540,2,true,1),[1920,1080]);
assert.deepEqual(resolution(3840,2160,1,true,1),[1920,1080]);
assert.deepEqual(resolution(390,844,1,true,1),[390,844]);
for(const [w,h] of [[3840,2160],[2048,2732],[1920,1080],[320,640]]){
  const [x,y]=resolution(w,h,3,false,1);
  assert.ok(x*y<=1160000&&x<=1920&&y<=1728);
}
const calls=[];
assert.equal(openGL({getContext:(kind,options)=>{calls.push(options);return options.powerPreference?null:21}}),21);
assert.equal(calls.length,2);
assert.equal(identifyGL({getExtension:()=>({}),getParameter:()=>'ANGLE (SwiftShader)'}).software,true);
assert.equal(identifyGL({getExtension:()=>null}).renderer,'');
console.log('PASS native 1080p, HiDPI, CPU bounds and device reporting');

const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).exports;
w._initialize();w.reset();w.prepare();
const land=new Float32Array(w.memory.buffer,w.groundBuffer(),251*251*9);
const patches=groundPatches(land);
const seen=new Set();
for(let i=0;i<patches.indices.length;i+=6){
  const n=patches.indices[i];
  assert.ok(n%251<250&&Math.floor(n/251)<250);
  const a=patches.indices;
  assert.ok(a[i+1]===n+251&&a[i+2]===n+252&&a[i+3]===n&&a[i+4]===n+252&&a[i+5]===n+1);
  seen.add(n);
}
assert.equal(seen.size,62500);
const view=frustum();
let points=0,runs=0,total=0;
for(let i=0;i<32;i++){
  const id=1+i%4;
  w.preset(id);
  const [width,height]=i%3?[1920,1080]:[390,844];
  const focal=Math.max(width*.724,height*.99),sx=2*focal/width,sy=2*focal/height;
  const [yaw,pitch,distance]=views[id-1];
  assert.ok(w.gpuFrame(width,height,i<4?yaw:i*.257,i<4?pitch:-.64+.025*i,distance,0)>0);
  const s=new Float32Array(w.memory.buffer,w.sceneData(),24);
  view.set(s,sx,sy);
  for(const mirror of [false,true]){
    let submitted=new Set();
    patches.draw({drawElements(mode,length,type,bytes){
      assert.ok(bytes%2===0&&length>0&&length%6===0);
      runs++;total+=length;
      for(let j=bytes/2;j<bytes/2+length;j+=6)submitted.add(patches.indices[j]);
    }},view,mirror);
    // Independent projection of every sampled interior grid point. A point
    // inside either viewport must never belong to an omitted patch.
    for(let n=0;n<250*251;n+=11){
      if(n%251===250)continue;
      const x=land[9*n]-s[0],y=land[n*9+1]-s[1],z=land[n*9+2]*(mirror?-1:1)-s[2];
      const depth=x*s[3]+y*s[4]+z*s[5];
      if(depth<.09||Math.abs(x*s[6]+y*s[7]+z*s[8])*sx>depth||Math.abs(x*s[9]+y*s[10]+z*s[11])*sy>depth)continue;
      points++;assert.ok(submitted.has(n));
    }
  }
}
assert.ok(points>10000&&runs>0&&total<.58*64*375000);
console.log('PASS 62500 terrain cells,',points,'visible points in 64 camera and mirror projections');

assert.equal(stages.reduce((n,s)=>n+s.frames,0),1680);
const samples=stages.map(()=>({stats:{frame:{p95:33.3,max:97}}}));
assert.ok(floraBudget(samples).passed);assert.ok(!floraBudget(samples).target60);
samples.at(-1).stats.frame.max=101;assert.ok(!floraBudget(samples).passed);
samples.at(-1).stats.frame={max:70,p95:35};assert.ok(!floraBudget(samples).passed);
for(const item of samples)item.stats.frame={max:50,p95:16.7};
assert.ok(floraBudget(samples).target60);
samples[5].stats.frame.max=51;assert.ok(!floraBudget(samples).target60);
samples[5].stats.frame={max:25,p95:17};assert.ok(!floraBudget(samples).target60);
assert.ok(!floraBudget(samples.slice(0,-1)).target60);
assert.equal(stages.at(-2).macro,true);assert.equal(stages.at(-1).dog,true);
const meadow=stages.find(s=>s.walk);
assert.deepEqual(meadow.cam,views[meadow.view-1].slice(0,3));
w.preset(meadow.view);
for(let f=0;f<meadow.frames;f++)w.step(1,0,0,1/60,1);
assert.ok(Math.abs(w.readState(4)+10.2484)<.001);
const sample=summary({intervals:[...Array(95).fill(16),...Array(5).fill(36)],cpu:[3,5],gpu:[]});
assert.equal(sample.frame.p95,16);assert.equal(sample.stalls,5);assert.equal(sample.gpu,null);
assert.ok(Math.abs(sample.fps-1000/17)<.00001);
assert.throws(()=>summary({intervals:[]}));
const pending=gpuTimer({getExtension:()=>null});
pending.begin(0,[]);pending.end();assert.equal(pending.poll(),false);pending.close();
let ready=false,disjoint=false,deleted=0;
const driver={
  getExtension:()=>({TIME_ELAPSED_EXT:4,GPU_DISJOINT_EXT:5}),getParameter:()=>disjoint,
  createQuery:()=>({}),deleteQuery:()=>deleted++,beginQuery(){},endQuery(){},
  QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
  getQueryParameter(q,k){if(k===1)return ready;assert.ok(ready);return 12300000}
};
const timer=gpuTimer(driver),times=[];
timer.begin(0,times);timer.end();assert.ok(timer.poll());assert.equal(times.length,0);
ready=true;timer.poll();assert.deepEqual(times,[12.3]);
timer.begin(4,times);timer.end();disjoint=true;timer.poll();
assert.equal(timer.close(),true);assert.equal(deleted,8);assert.equal(times.length,1);
console.log('PASS frame pacing arithmetic, missing, delayed and disjoint timer results');

// A shadow may land in view even if the corresponding tree is behind us.
// Also verify that the mirror has its own visibility test and that a stable
// list of instances does not trigger a new transfer on the next frame.
const draws=[],uploads=[];
let buffer,vao;
const mock={
  bindBuffer(target,id){buffer=id;},
  bufferSubData(target,offset,payload){buffer.data=payload.slice();uploads.push(buffer);},
  bindVertexArray(v){vao=v;},
  drawArraysInstanced(mode,offset,sides,count){
    draws.push([sides,...Array.from({length:count},(_,i)=>vao.data[i*7])]);
  }
};
const geometry=()=>{const id={};return {vao:id,buffer:id}};
const roots=[-44,-8,4,50,80,116].flatMap(x=>[x,0,1,6,1,1,0]);
const trees=grove(mock,geometry,roots,0);
const screen={visible:(x,y,z)=>x>0&&(z>0||x<10)};
const allPasses=()=>{for(const pass of [2,1,0])trees(screen,[0,0,0],[0,0,0],pass);};
allPasses();
assert.deepEqual(draws,[[18,-44,50],[18,50,80],[6,116]]);
const previousUploads=uploads.length;
allPasses();
assert.equal(uploads.length,previousUploads);
const grass=grove(mock,geometry,[10,20,110].flatMap(x=>[x,0,0,.4,2,1,6]),2);
const open={visible:()=>true};
draws.length=0;
for(const pass of [1,2,0])grass(open,[0,0,0],[0,0,0],pass);
grass(open,[100,0,0],[0,0,0],0);
grass(open,[0,0,0],[0,0,0],0);
assert.deepEqual(draws,[[6,10,20],[6,110],[6,10,20]]);
console.log('PASS off-screen casters, reflected trees, distant crowns and grass cell changes');
