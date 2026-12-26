import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare();w.chooseDog(0)
const hz=+(process.env.HZ||60),dir=process.env.MARKS||'build/passi'
mkdirSync(dir,{recursive:true})
const diff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
for(const film of [0,1]){
 w.preset(film?1:10);if(film)w.stageStart(34)
 const frames=[],pins=[null,null,null,null],logs=[],errors=[]
 let largest=0,maxDelta=0,maxLift=0,previous
 for(let i=0;i<=(film?18:2.2)*hz;i++){
  const t=i/hz
  w.direct(3,film?4:1,film,1,t,0,0,0,0);w.step(0,0,0,1/hz,1)
  assert(w.sharedFrame(640,360,film?-1.28:.04,-.255,6.25,1/hz)>0)
  const data=Array.from(new Float32Array(w.memory.buffer,w.footMarks(),24))
  assert(data.every(Number.isFinite))
  const [yaw,lead,trail,chest,hips,skull,phase,speed]=data.slice(16)
  const paws=[]
  for(let j=0;j<4;j++){
    const [x,y,z,down]=data.slice(j*4,j*4+4)
    if(down&&!pins[j])pins[j]={t,x,y,z,j,drift:0,n:0}
    const anchor=pins[j]
    if(down){
       anchor.n++;anchor.drift=Math.max(anchor.drift,Math.hypot(anchor.x-x,anchor.y-y,anchor.z-z))
    }else if(anchor){if(anchor.n>=2)logs.push(anchor);pins[j]=null}
    if(previous){
      const p=previous.paws[j]
      const jump=Math.hypot(p.x-x,p.y-y,p.z-z)
      maxLift=Math.max(maxLift,jump)
      if(jump>.18)errors.push([t,j,jump])
    }
    paws.push({x,y,z,down})
  }
  if(previous){
    largest=Math.max(largest,Math.abs(diff(previous.yaw,yaw))*180/Math.PI)
    maxDelta=Math.max(maxDelta,Math.abs(skull-previous.skull))
  }
  previous={t,yaw,lead,trail,chest,hips,skull,phase,speed,paws};frames.push(previous)
 }
 for(const pin of pins)if(pin?.n>=2)logs.push(pin)
 const drift=logs.map(x=>x.drift).sort((a,b)=>a-b)
 const stats={film,hz,count:logs.length,p95m:drift[Math.floor(drift.length*.95)],maxm:drift.at(-1),maxYawDeg:largest,maxFootFrame:maxLift,maxSkullFrame:maxDelta,leaps:errors.length}
 console.log(JSON.stringify(stats))
 writeFileSync(dir+'/'+(film?'riva':'finta')+hz+'.json',JSON.stringify({stats,errors,logs,frames}))
 assert(logs.length&&stats.p95m<=.02)
}
