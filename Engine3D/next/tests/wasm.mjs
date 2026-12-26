import {readFileSync as file} from 'node:fs'
import assert from 'node:assert/strict'
import {createEngine,layout} from '../web/engine.js'
const mod=new WebAssembly.Module(file(new URL('../web/engine.wasm',import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(mod),[])
const a=createEngine(mod),b=createEngine(mod)
for(const [kind,[,ins,outs]] of Object.entries(layout)){
 const count=a.capacity*2+9
 const rows=Float32Array.from({length:ins*count},(_,i)=>(i*31%97)/97)
 const got=new Float32Array(count*outs)
 assert.equal(a.batch(kind,rows,got),got)
 assert.ok(got.some(x=>x!==0))
 assert.ok(got.every(Number.isFinite))
 for(const i of [0,1,2047,2048,2049,4095,4096,count-1])
  assert.deepEqual(got.slice(outs*i,outs*(i+1)),b.batch(kind,rows.slice(ins*i,ins*(i+1))))
 assert.throws(()=>a.batch(kind,rows.subarray(1)))
 assert.throws(()=>a.batch(kind,rows,rows))
}
const eye=a.batch('rig',Float32Array.of(.075,1,1,0,0,0,0,-1))
assert.ok(eye[0]>.8&&eye[1]===0)
const root=a.batch('ribbon',Float32Array.of(0,.1,.2,1,1,1))
assert.deepEqual(Array.from(root.slice(0,4)),[1,0,0,0].map((x,i)=>i===1?Math.abs(x):x))
const s=a.batch('spring',Float32Array.of(0,0,.4,1,3,1))
assert.ok(Math.abs(s[0]-.4)<1e-5)
console.log('PASS WASM zero imports, 6 operations x 4105 records, 2 isolated instances')
