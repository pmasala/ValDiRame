import {readFileSync as file} from 'node:fs'
import {gunzipSync as unpack} from 'node:zlib'
import {beginVillage} from '../docs/quartieri62.js'
import {district} from '../docs/paese.js'
import {houses} from '../docs/case.js'
import assert from 'node:assert/strict'
const w=new WebAssembly.Instance(new WebAssembly.Module(file('docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare()
const part=k=>unpack(file('docs/quartieri/'+k+'.vdr'))
const gl=new Proxy({},{get:()=>()=>({})})
const cities=houses
const street=cities[0],x=street.x,y=street.y
let early=0,stops=0,chunks=0,coldBytes=0
const started=new Set()
let position=0
const stream=beginVillage(w,part('base'),async (k,s)=>{
 if(k==='0-1'&&position>63)early++
 if(!s.aborted){assert.ok(!started.has(k));started.add(k)}
 return part(k)
})
const districtGL=district(gl,w,()=>({vao:{},buffer:{}}))
async function move(radius,dt){
 position=radius
 districtGL.update([x+radius,y,street.z+2],640,dt,{visible:()=>true})
 await new Promise(r=>setImmediate(r))
 const {chunk,network}=districtGL.stats
 assert.ok(chunk<=3072&&network.pending<=2&&!network.errors)
 if(chunk)chunks++
}
for(let j=0;j<90;j++)await move(73-j*.2,1/30)
assert.ok(early)
for(let j=0;j<48;j++)await move(63+.45*Math.sin(j/5),1/30)
for(let n=0;n<3;n++){
 let count=0
 do{
   await move(3,1/20)
   assert.ok(++count<1000)
 }while(districtGL.stats.backlog)
 for(let j=0;j<20;j++)await move(3,1/20)
 if(!n)coldBytes=stream.stats.bytes
 else assert.equal(stream.stats.bytes,coldBytes)
 await move(410,1/30)
 assert.equal(districtGL.stats.resident,0)
 stops++
}
assert.ok(districtGL.stats.pacing.deferrals>0)
assert.ok(chunks>10)
console.log('PASS predictive fetch, oscillating boundary, 3 visits at 20 Hz and full eviction',JSON.stringify({early,stops,chunks,coldBytes,state:districtGL.stats.pacing,allocations:districtGL.stats.copies,peakScratch:districtGL.stats.staging}))
stream.stop()
