import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {loadVillage} from '../docs/paese.js'
const path=process.env.OLD?'../dist/larici':'docs'
const w=new WebAssembly.Instance(new WebAssembly.Module(file(path+'/ford.wasm'))).exports
w._initialize();w.reset();w.prepare();await loadVillage(w,()=>gunzipSync(file(path+'/paese.vdr')))
for(const [x,y] of [[960,540],[1113,528],[1920,1080],[1728,798],[844,390],[390,844],[1024,1366]]){
 for(const [preset,chapter,yaw] of [[20,2,1.63],[10,3,.04],[1,4,-1.05]]){
  w.reset();w.chooseDog(0);w.preset(preset);w.pairOnly();w.stageStart(chapter);w.direct(chapter,0,0,1,0,0,0,0,0);w.setHour(16.85)
  w.step(0,0,0,1/30,1)
  const n=w.sharedFrame(x,y,yaw,-.25,6.25,1/30),i=w.actorElements()
  console.log(x,y,preset,n,i,w.actorStart())
  if(!n||i>=851968||n>262144)process.exitCode=1
 }
}
