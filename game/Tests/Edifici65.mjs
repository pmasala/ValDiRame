import {readFileSync as file} from 'node:fs'
import {gunzipSync as unpack} from 'node:zlib'
import {beginVillage} from '../docs/quartieri62.js'
import {district} from '../docs/paese.js'
import {houses} from '../docs/case.js'
import {sets} from '../docs/libro.js'
import assert from 'node:assert/strict'
const w=new WebAssembly.Instance(new WebAssembly.Module(file('docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare()
const part=k=>unpack(file('docs/quartieri/'+k+'.vdr'))
const stream=beginVillage(w,part('base'),async key=>part(key))
let buffer
const gl={
 createBuffer:()=>({}),bindBuffer(_,b){buffer=b},
 bufferData(_,data){buffer.data=typeof data==='number'?new Uint8Array(data):new Uint8Array(data.buffer,data.byteOffset,data.byteLength).slice()},
 bufferSubData(_,offset,data){buffer.data.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),offset)},
 bindVertexArray(){},deleteBuffer(){},deleteVertexArray(){}
}
function geometry(data){
 const b=gl.createBuffer()
 gl.bindBuffer(0,b);gl.bufferData(0,data)
 return {vao:{},buffer:b}
}
const model=houses.concat(sets),eye=[0,0,0]
let triangles=0,poses=0
let current
gl.bindVertexArray=o=>{current=o}
const store=(data,stride)=>{const slot=geometry(data,stride);slot.vao.v=slot.buffer;return slot}
const original=gl.bindBuffer
gl.ELEMENT_ARRAY_BUFFER=1;gl.ARRAY_BUFFER=2
gl.UNSIGNED_SHORT=3;gl.UNSIGNED_INT=4
gl.bindBuffer=(t,b)=>{if(t===1)current.e=b;original(t,b)}
const active=district(gl,w,store)
for(let i=0;i<model.length;i++){
 const h=model[i];eye[0]=h.x;eye[1]=h.y;eye[2]=h.z+2
 for(let j=0;j<800;j++){
  active.update(eye,640,1/30)
  await new Promise(r=>setImmediate(r))
  if(!active.stats.backlog)break
 }
 assert.equal(active.stats.backlog,0)
 let tier=0,offset=0
 function read(count){
  while(tier<=4&&!w.district(i,tier,0))tier++
  assert.ok(tier<=4)
  const dst=new Uint32Array(count*6)
  let n=0
  while(n<count){
   const size=w.district(i,tier,1+(offset+n)/3)
   assert.ok(size)
   const take=Math.min(size,count-n)
   dst.set(new Uint32Array(w.memory.buffer,w.triangles(),take*6),6*n);n+=take
  }
  offset+=count
  if(offset===w.district(i,tier,0)*3){tier++;offset=0}
  triangles+=count/3
  return dst
 }
 gl.drawArrays=(_,start,n)=>{const want=read(n),got=new Uint32Array(current.v.data.buffer);assert.deepEqual(got,want)}
 gl.drawElements=(_,n,type,at)=>{
  const raw=new Uint32Array(current.v.data.buffer)
  const idx=type===3?new Uint16Array(current.e.data.buffer,at,n):new Uint32Array(current.e.data.buffer,at,n)
  const want=read(n)
  for(let j=0;j<n;j++)for(let k=0;k<6;k++)if(raw[idx[j]*6+k]!==want[6*j+k])throw Error([i,tier,j,k])
 }
 active.draw({send(){}},{visible:()=>true},eye,0,k=>k===i)
 while(tier<=4&&!w.district(i,tier,0))tier++
 assert.equal(tier,5);assert.equal(offset,0);poses++
}
assert.equal(poses,20);assert.equal(triangles,1106829)
console.log('PASS',poses,'buildings,',triangles,'faces, all vertex and colour bits match WASM, packed data',stream.stats.parts,'parts')
