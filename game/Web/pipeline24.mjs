import assert from 'node:assert/strict';
import {projectedLevel,herb,levels,jointStride,flowers} from '../docs/corolle.js';
import {mobileRuns,byVersion} from '../docs/confronto.js';
import {summary} from '../docs/misura.js';
import {organVertex,organFragment,flowerVertex,trailFragment,washFragment} from '../docs/luce.js';

let last=2;
for(let i=0;i<20001;i++){
  const level=projectedLevel(i*.01);
  assert.ok(level>=0&&level<=last&&last-level<.001);
  last=level;
}
assert.equal(projectedLevel(Infinity),0);
assert.deepEqual([16,35,46,78].map(projectedLevel),[2,1,1,0]);
for(let id=20;id<40;id++)for(const mesh of levels(herb(id))){
  for(let i=12;i<mesh.vertices.length;i+=13){
    const j=mesh.vertices[i];
    assert.ok(j>=0&&Number.isInteger(j)&&j<jointStride-1);
    assert.equal(j,mesh.target[i]);
  }
}
console.log('PASS continuous projected detail and shared control points for 60 meshes');

// The exact high-frequency component is evaluated in the joint pass. Check
// the small-angle residual at the leaf, independently of half-float storage.
let max=0;
for(let i=0;i<=100;i++)for(let j=0;j<=100;j++){
  const theta=i*Math.PI/50,s=j/100,a=(s-.5)*.56,a2=a*a;
  const swing=Math.sin(theta+.28)*(1+a2*(-.5+a2/24))+
    Math.cos(theta+.28)*a*(1+a2*(-1/6+a2/120));
  max=Math.max(max,Math.abs(swing-Math.sin(theta+.56*s)));
}
assert.ok(max<.0000007);
assert.ok(organVertex.includes('packHalf2x16')&&organFragment.includes('uvec4'));
assert.ok(flowerVertex(true).includes('unpackHalf2x16'));
assert.ok(trailFragment.includes('#define OPEN_TRAIL'));
assert.ok(!washFragment.includes('#define OPEN_TRAIL'));
console.log('PASS residual wind curve and full / open-air filter variants');

const buffer=new ArrayBuffer(24576);
new Float32Array(buffer,0,7).set([0,5,0,1,1,1,0]);
new Int32Array(buffer,0,7)[6]=34;
const info=Float32Array.of(1,0,0);
const w={memory:{buffer},plantCount:()=>1,plants:()=>0,organMap:()=>64};
const uploads=[],poses=[],draws=[];
const gl=new Proxy({
  createBuffer:()=>({}),createVertexArray:()=>({}),
  bufferSubData(target,offset,v){uploads.push(v.slice())},
  drawArraysInstanced(mode,first,n,count){poses.push([n,count])},
  drawElementsInstanced(mode,n,type,offset,count){draws.push(count)}
},{get:(obj,key)=>obj[key]??(()=>{})});
const submit=flowers(gl,w,info,true);
function tick(flags){
  const scene=[0,0,0,0,1,0,1,0,0,0,0,1,0,0,.8];
  const view={visible:()=>!!(flags&1),casts:()=>!!(flags&4)},mirror={visible:()=>!!(flags&2)};
  const n=poses.length,k=draws.length;
  submit.pose(scene,.12,1,800,1536/76,view,mirror);
  for(const p of [2,1,0])submit(p===1?mirror:view,scene,p,.12,1);
  assert.equal(poses.length-n,+!!flags);
  assert.equal(draws.length-k,[1,2,4].filter(f=>flags&f).length);
  if(flags)assert.deepEqual(poses.at(-1),[jointStride,1]);
}
tick(7);
assert.equal(uploads.length,4);
const addr=uploads[0][4];
assert.ok(addr>=65536&&addr+jointStride<=65536+256*submit.rows);
for(const stream of uploads.slice(1))assert.equal(stream[12],addr);
tick(7);assert.equal(uploads.length,4);
info[2]=6;tick(7);
assert.equal(uploads[4][5],6);
for(let f=0;f<=7;f++)tick(f);
console.log('PASS one pose per plant across eight visibility combinations and contact changes');

assert.deepEqual(mobileRuns.map(s=>s.reference),[true,false,false,true]);
const runs=mobileRuns.map((s,i)=>({intervals:Array(s.frames).fill(s.reference?50:25),cpu:[2],gpu:[3+i]}));
const results=byVersion(runs);
assert.deepEqual(results.map(r=>summary(r).fps),[20,40]);
assert.deepEqual(results.map(r=>r.intervals.length),[192,192]);
assert.deepEqual(results[0].gpu,[3,6]);
assert.deepEqual(results[1].gpu,[4,5]);
assert.throws(()=>byVersion(runs.slice(0,3)));
console.log('PASS 1113 x 528 mobile benchmark grouping and rejected partial runs');
