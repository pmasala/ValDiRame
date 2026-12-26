import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(process.env.WASM||'docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare();w.chooseDog(0)
const hz=+(process.env.HZ||60),dir=process.env.MARKS||'build/suole'
mkdirSync(dir,{recursive:true})
const ptr=w.soleMarks()
for(const film of [0,1]){
 w.preset(film?1:10);if(film)w.stageStart(34)
 const steps=[],run=[],pins=[null,null,null,null],depth=[0,0,0,0]
 let worst=0,under=0,above=0,samples=0
 for(let i=0;i<=(film?18:2.2)*hz;i++){
  const t=i/hz
  w.direct(3,film?4:1,film,1,t,0,0,0,0);w.step(0,0,0,1/hz,1)
  assert(w.sharedFrame(640,360,film?-1.28:.04,-.255,6.25,1/hz)>0)
  const data=new Float32Array(w.memory.buffer,w.footMarks(),24)
  const feet=new Float32Array(w.memory.buffer,ptr,20)
  const row={t,feet:[],yaw:data[16],chest:data[19],hips:data[20],nose:data[21]}
  for(let j=0;j<4;j++){
    const [x,y,z,idx,id]=feet.slice(j*5,j*5+5)
    assert(id===j+1&&z<100)
    let floor=w.soleFloor(x,y),err=z-floor
    const down=data[4*j+3]===1
    row.feet.push([x,y,z,idx,down,err])
    if(err<-.02)depth[j]++;else depth[j]=0
    worst=Math.max(worst,depth[j]/hz)
    under=Math.max(under,-err)
    if(down){above=Math.max(above,err);samples++}
    if(down&&!pins[j])pins[j]={t,x,y,z,j,idx,drift:0,n:0,freeze:0}
    const anchor=pins[j]
    if(down){
       anchor.n++
       const dx=x-anchor.x,dy=y-anchor.y,dz=z-anchor.z
       const a=(w.soleFloor(x+.005,y)-w.soleFloor(x-.005,y))*100
       const b=(w.soleFloor(x,y+.005)-w.soleFloor(x,y-.005))*100
       const normal=(dz-a*dx-b*dy)/Math.hypot(a,b,1)
       anchor.drift=Math.max(anchor.drift,Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-normal*normal)))
       if(anchor.idx!==idx)anchor.freeze++
    }else if(anchor){steps.push(anchor);pins[j]=null}
  }
  run.push(row)
 }
 steps.push(...pins.filter(Boolean))
 const dist=steps.map(s=>s.drift).sort((a,b)=>a-b)
 const summary={hz,film,samples,steps:steps.length,p95:dist[Math.ceil(.95*dist.length)-1],max:dist.at(-1),under,above,worst,changed:steps.filter(s=>s.freeze).length}
 console.log(JSON.stringify(summary))
 writeFileSync(dir+'/'+hz+'-'+film+'.json',JSON.stringify({summary,steps,run}))
}
