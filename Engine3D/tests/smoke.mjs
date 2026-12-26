import assert from 'node:assert/strict'
import {orbit} from '../web/orbit.js'
import {followRig,ahead} from '../web/follow.js'
import {frustum,gridPatches} from '../web/visibility.js'
import {stats} from '../web/metrics.js'
import {resolution,openGL} from '../web/display.js'
import {createDevice} from '../web/device.js'
import {depthTiles} from '../web/occlusion.js'
import {fade} from '../web/quality.js'
const view=orbit({wide:[-.25,11]}, {near:3,far:9,minPitch:-1,maxPitch:0})
let lens
const output={composition(...values){lens=values}}
view.choose('wide')
view.tick(output,.016,true)
assert.deepEqual(lens,[-.25,9,1])
view.reset()
view.tick(output,.016,true)
assert.equal(lens[2],0)
let now=0
const rig=followRig(()=>now), other=followRig(()=>now)
rig.manual()
now=1499
assert.ok(rig.held && !other.held)
now++
assert.ok(!rig.held)
assert.equal(ahead([{x:0,y:5}],0,0,0,1),Math.PI/2)
const f=frustum()
f.set([0,0,0,1,0,0,0,1,0,0,0,1],1,1)
assert.ok(f.visible(2,0,0,.1,.1) && !f.visible(-2,0,0,.1,.1))
assert.equal(gridPatches(new Float32Array(27),2,1,3,1).indices.length,24)
assert.throws(()=>gridPatches([],2,0,3,1),RangeError)
const hidden=depthTiles(8,8)([0,0,0,1,0,0,0,1,0,0,0,1],1,1,add=>add(0,2,-4,4,-4,4))
assert.ok(hidden(4,0,0,.1,.1) && !hidden(1,0,0,.1,.1))
assert.equal(stats([2,10,1]).median,2)
assert.equal(fade(0,1,1),0)
assert.deepEqual(resolution(960,540,2,true,1),[1920,1080])
const calls=[]
const gl={TEXTURE0:10,activeTexture(i){calls.push(i)},bindTexture(t,obj){calls.push(t,obj)}}
assert.equal(openGL({getContext:k=>k==='webgl2'?gl:null}),gl)
createDevice(gl).texture(2,1,99)
assert.deepEqual(calls,[12,1,99])
console.log('PASS ES modules without DOM, assets or host runtime')
import {focusPlane,opticsGLSL} from '../web/optics.js'
import {mediumGLSL} from '../web/medium.js'
const eye=[3,4,2,0,1,0]
assert.equal(focusPlane(eye,[8,6,9]),2)
assert.equal(focusPlane(eye,[2,3,2]),0)
assert.equal(focusPlane(eye,[NaN,6,0]),0)
assert.ok(opticsGLSL.includes('lensGather')&&mediumGLSL.includes('transmit'))
console.log('PASS axial focus, off-axis subject, behind lens, invalid pose')
import {historyState} from '../web/history.js'
{
  const history=historyState()
  const b=new Float32Array([0,0,1,1,0,0,0,1,0,0,0,1,1,0,.2,1,.9,0])
  const next=(tag=1,w=768,dt=.033)=>history.advance(b,[1,1.77],tag,dt,w,432,b[17]*1000)
  assert.equal(next(),null)
  b[0]=.04;b[17]=.033
  assert.equal(next().basis[0],0)
  b[0]=2;assert.equal(next(),null)
  assert.equal(next(2),null)
  assert.equal(next(2,450),null)
  assert.equal(next(2,450,.12),null)
  b[17]=.8;assert.equal(next(2,450),null)
  b[3]=-1;assert.equal(next(2,450),null)
  b[15]=0;assert.equal(next(2,450),null)
  history.clear();assert.equal(next(2,450),null)
  console.log('PASS history snapshot, camera cuts, tag, resize, pause, clock, reversal, lighting, reset')
}
