import {flowers} from '../docs/corolle.js';
import assert from 'node:assert/strict';
// One stationary clump. The camera, contact row and visibility can change
// independently of the shadow and reflection. Track writes per buffer.
const buffer=new ArrayBuffer(16384);
new Float32Array(buffer,0,7).set([0,5,0,1,1,1,0]);
new Int32Array(buffer,0,7)[6]=30;
const info=Float32Array.of(1,0,0);
const w={memory:{buffer},plantCount:()=>1,plants:()=>0,organMap:()=>64};
let bound;
const updates=[],draws=[];
const gl=new Proxy({
  createBuffer:()=>({}),createVertexArray:()=>({}),
  bindBuffer(target,b){bound=b},
  bufferSubData(target,offset,v){updates.push({buffer:bound,values:v.slice()})},
  drawElementsInstanced(mode,n,type,offset,count){draws.push(count)}
},{get:(obj,key)=>obj[key]??(()=>{})});
const submit=flowers(gl,w,info);
const eye=[0,0,0],main={visible:()=>true,casts:()=>true},mirror={visible:()=>false};
function tick(){
  for(const pass of [2,1,0])submit(pass===1?mirror:main,eye,pass,.12,1);
}
tick();
assert.equal(updates.length,2);
assert.notEqual(updates[0].buffer,updates[1].buffer);
tick();
assert.equal(updates.length,2);
assert.deepEqual(draws,[1,1,1,1]);
mirror.visible=()=>true;
tick();
assert.equal(updates.length,3);
assert.equal(new Set(updates.map(x=>x.buffer)).size,3);
info[2]=4;
tick();
assert.equal(updates.length,6);
assert.ok(updates.slice(3).every(x=>x.values[9]===4));
eye[1]=-1.5;
tick();
assert.equal(updates.length,9);
assert.notEqual(updates[8].values[10],updates[5].values[10]);
console.log('PASS stable flower instances, reflected view, contact and camera change');
