import assert from 'node:assert/strict'
import {motionField} from '../web/frame.js'
import {frameBudget,contactBus} from '../web/runtime.js'
const f=motionField(),b=motionField(),p=new Float32Array(18)
assert.equal(f.update(p),false)
p[9]=.24
assert.equal(f.update(p),true)
assert(Math.abs(f.delta[12]+.24)<.0001)
assert.equal(b.update(p),false)
p[9]=4
assert.equal(f.update(p),false)
assert(f.delta.every(x=>x===0))
assert.equal(f.update(p,true),false)
console.log('0.74 per-joint translation, isolated instances, cut and teleport invalidation')
let a=0,s=0
let bus=contactBus({stone:[h=>{a++;assert(Object.isFrozen(h))},()=>s++]})
for(let i=1;i<=200;i++){
 const hit={lane:i%4,actor:1,serial:i,surface:'stone',seconds:i/60,point:[0,0,0],normal:[0,0,1],impulse:1}
 assert(bus.publish(hit));assert(!bus.publish(hit))
}
assert.equal(a,200);assert.equal(s,200)
console.log('0.75 200 contacts and 200 duplicate submissions, two sinks')
const logs=[]
const timer=frameBudget({target:30,observe:m=>logs.push(m)})
for(const interval of [52,24]){
 for(let i=0;i<60*(interval===52?6:18);i++){
   const k=timer.sample(interval,844,390)
   assert.equal(k.face,1)
   assert.equal(k.silhouette,1)
 }
 assert.equal(timer.level,interval===52?0:3)
}
assert.equal(logs.length,24)
assert.throws(()=>timer.sample(NaN,1,1))
console.log('0.76 1440 synthetic intervals, levels',logs.map(m=>m.level).join(''))
import {surfaceTracks} from '../web/runtime.js'
const out=new Float32Array(4),audio=[]
const tracks=surfaceTracks(3,{snow:{displacement:.035,duration:10},water:{ripple:1.6},grass:{bend:.21}},e=>audio.push(e.seconds))
for(const [i,surface] of ['snow','water','grass'].entries()){
 tracks.publish({actor:1,lane:i,serial:1,seconds:i,point:[0,0,0],normal:[0,0,1],impulse:1,surface})
 assert(tracks.sample(i,i+.025,out))
 assert([out[0]<0,out[1]>0&&out[2]>0,out[3]>0][i])
 assert(!tracks.sample(i,i+11,out))
}
assert.deepEqual(audio,[0,1,2])
tracks.reset();assert.equal(tracks.count,0)
console.log('0.75 snow / water / grass on shared clock, decay and reset')
import {createStudio} from '../web/studio.js'
import {readFileSync} from 'node:fs'
const mod=new WebAssembly.Module(readFileSync('web/studio.wasm'))
assert.deepEqual(WebAssembly.Module.imports(mod),[])
const u=createStudio(mod),v=createStudio(mod)
const cam=[-3.1,0,1.44,.15,-.06,790]
const group=[0,0,.8,.3,.23,.84,-.47,1,.20,.34,.23,.22,.32,-1,.71,.26,.34,.72]
assert(u.frame(cam,group,390,844,1/30).fit>.999)
assert.equal(v.frame(cam,group,390,844,.016,{manual:true}).lens,790)
assert.throws(()=>u.frame(cam,[],1,1,.03))
assert(u.gaze(4,3,1,.6,1,.08).eye[0]>.3)
assert(!u.gaze(6,1,0,0,1,.03).accepted)
assert(v.gaze(6,1,0,0,1,.03).accepted)
for(let i=0;i<5;i++)assert(u.material(i,[.8,.5,.3,.7,.5,.5,.3,1,0]).every(Number.isFinite))
for(let i=0;i<8;i++)assert(u.limb(i,true,.016,[0,0,.3,0,0,0,1,0,0,.19,.19])[6]<1e-5)
console.log('WASM zero imports, two separate views, 8 supports, 5 materials')
