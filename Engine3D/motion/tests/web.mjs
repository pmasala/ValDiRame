import {performer} from '../web/motion.js'
import {resolveGLSL,focusParams} from '../web/resolve.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const mod=await WebAssembly.compile(readFileSync(new URL('../web/motion.wasm',import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(mod),[])
const a=await performer(mod),b=await performer(mod)
const data=[.88,.16,1,.033]
for(let i=0;i<10;i++)a.attend(1,data)
assert.ok(a.attend(1,data)[2]>.5&&b.attend(1,data)[2]===0)
a.reset()
assert.equal(a.attend(1,data)[2],0)
assert.throws(()=>a.attend(-1,data))
assert.equal(a.swing([1,.3,0,.3,.81,.11])[0],1)
assert.equal(a.settle([.9,.8,0,.8])[0],0)
assert.ok(a.settle([.9,.71,0,.8])[0]>.4)
assert.ok(Math.abs(a.ground([.1,.3,0,1,0,.02,0,1,.01])-.002)<1e-6)
for(const [name,n] of [['chain',5],['portrait',12],['cornea',8],['strand',11],['coat',18]]){
 const input=Array(n).fill(.25),out=new Float32Array(10)
 assert.equal(a[name](input,out),out)
 assert.ok(out.every(Number.isFinite)&&out[0]>0)
 assert.throws(()=>a[name]([]))
}
const pose=[0,0,1,0,0,610,390,844,.016,4,0,1,.3,.3,.9,4,2,.3,.4,.4,.3, .05,.05,.05,.09,4,3,.3,.4,.4,.3,.25]
assert.ok(a.compose(pose)[5]<610)
assert.equal(a.compose(pose,true)[5],610)
assert.throws(()=>a.compose(pose.slice(1)))
assert.throws(()=>a.compose(pose.concat(Array(98).fill(1))))
assert.throws(()=>a.chain([1,0,0,NaN,0]))
assert.ok(resolveGLSL.includes('silkEdge'))
assert.equal(focusParams(.96,false,1,.8)[1],0)
assert.ok(focusParams(.96,true,1,.8)[1]>.40)
assert.throws(()=>focusParams(NaN,true,1,.8))
console.log('85 PASS focus parameters. WASM exports isolated, two independent instances, all entry points.')
