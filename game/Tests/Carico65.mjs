import {streamPace} from '../docs/engine3d/pacing.js'
import {coverage} from '../docs/engine3d/coverage.js'
import {bankIndices} from '../docs/argine.js'
import assert from 'node:assert/strict'
for(const hz of [15,25,30,60,120]){
 const s=streamPace()
 let chunks=0,stalled=0
 for(let i=0;i<6*hz;i++){
   s.update(5*i/hz,0,1/hz)
   const ok=s.allow(true)
   if(ok){stalled=0;chunks++}else stalled++
   assert.ok(stalled<=2)
   assert.ok(s.state.dx>=0&&s.state.dx<=7)
 }
 assert.ok(s.state.dx>5)
 assert.equal(chunks,hz<30?hz*2:hz*6)
 s.update(70,0,1/60);assert.equal(s.state.dx,0)
 for(let i=0;i<2*hz;i++)s.update(70-9*i/hz,0,1/hz)
 assert.ok(s.state.dx< -6.99)
 console.log('PASS',hz,'Hz',chunks,'slices in 6 s, stalls <= 2 frames, cut and turn')
}
const field=coverage()
let seed=958,draw=0,empty=0
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const eye=[0,0,0,1,0,0,0,1,0,0,0,1]
for(let i=0;i<100;i++){
 field.start(eye,1,1)
 assert.equal(field.accepts(1,0,0,.1,.1),true)
 const boxes=[]
 for(let j=0;j<20;j++){
   const x=rand()*2-1,y=rand()*2-1
   const box=[x,x+rand()*.34,y,y+rand()*.34]
   field.add(...box);boxes.push(box)
 }
 field.finish()
 for(let j=0;j<1000;j++){
   const x=rand()*2-1,y=rand()*2-1,r=rand()*.23
   const d=rand()*100+.3
   const yes=field.accepts(d,d*x,d*y,r*d,r*d)
   if(boxes.some(([l,u,b,t])=>x+r>=l&&x-r<=u&&y+r>=b&&y-r<=t))assert.ok(yes)
   if(yes)draw++;else empty++
 }
}
assert.ok(empty>1000)
console.log('PASS 100000 receiver queries, no loss, kept',draw,'omitted',empty)
for(let k=0;k<3;k++){
 const ids=bankIndices(k)
 assert.ok(ids.every((v,i)=>v<=i&&v<ids.length))
 assert.equal(ids.length,[48,60,54][k])
}
console.log('PASS bank index ranges')
