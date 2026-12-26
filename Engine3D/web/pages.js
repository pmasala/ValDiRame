// Fixed-size independent triangle clusters. The coarse mesh is permanently
// resident. A single main/reflection cut avoids mismatched water silhouettes.
function branch(list){
  if(list.length===1)return list[0]
  let lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
  for(const p of list)for(let k=0;k<3;k++){
    const r=k===2?p.h:p.r
    lo[k]=Math.min(lo[k],p.c[k]-r);hi[k]=Math.max(hi[k],p.c[k]+r)
  }
  const span=hi.map((x,k)=>(x-lo[k])*.5),axis=span.indexOf(Math.max(...span))
  list.sort((a,b)=>a.c[axis]-b.c[axis])
  const m=list.length>>1
  return {c:lo.map((x,i)=>x+span[i]),r:Math.max(span[0],span[1]),h:span[2],
    left:branch(list.slice(0,m)),right:branch(list.slice(m))}
}
const ramp=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function virtualMesh(gl,geometry,source,count,ops,gpu,capacity=[64,24],terrain=[]){
  if(count%3||count<=0||!source.length||source.length%(6*count))throw Error('Cluster alignment')
  const leaves=[],base=source.length/6
  for(let off=0;off<base;off+=count){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(n=>-n)
    let edge=0
    for(let i=off*6;i<(off+count)*6;i+=6){
      const j=i+(i%18===12?-12:6)
      edge=Math.max(edge,Math.hypot(source[i]-source[j],source[i+1]-source[j+1],source[i+2]-source[j+2]))
      for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],source[i+k]);hi[k]=Math.max(hi[k],source[i+k])}
    }
    const c=lo.map((x,i)=>(x+hi[i])*.5),pad=.14*edge+.001
    leaves.push({c,err:.085*edge,r:Math.max(hi[0]-c[0],hi[1]-c[1])+pad,h:hi[2]-c[2]+pad,
      off,slots:[null,null],requested:[0,0],lod:0})
  }
  let end=base
  const root=branch(leaves.slice()),pools=capacity.map((n,k)=>Array.from({length:n},()=>{
    const size=count*(k?16:4),offset=end;end+=size
    return {size,offset,weight:0,touched:-1,patch:null,data:null}
  }))
  const mesh=geometry(end*24,24),indices=new Uint32Array(end),staging=new Float32Array(count*16*6)
  gl.bindVertexArray(mesh.vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,source)
  const cuts=[0,1].map(()=>{
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.byteLength,gl.DYNAMIC_DRAW)
    return {buffer,last:new Uint32Array(leaves.length*2),n:0}
  })
  const stats={total:leaves.length,bytesGL:32*end,backend:gpu?'pending':'CPU',generated:0,gpu:0,evicted:0}
  let frame=0,compute=null,busy=false,completed=null,issued=0,sequence=0
  function fail(reason){
    stats.backend='CPU';stats.fallback=String(reason).slice(0,120)
    const old=compute;compute=null;old?.close()
    sequence++;busy=false
  }
  const ready=gpu?ops.makeCompute(gpu,fail).then(service=>{
    compute=service;stats.backend='WebGPU'
  }).catch(fail):Promise.resolve()
  const visible=[],wish=[[],[]]
  const nodes=[]
  function number(p){
    p.index=nodes.length;nodes.push(p)
    if(p.left){number(p.left);number(p.right)}
  }
  number(root)
  const bounds=new Float32Array((nodes.length+terrain.length)*8)
  let extent=0
  for(const p of nodes){
    bounds.set([...p.c,0,p.r,p.r,p.h,0],p.index*8)
    extent=Math.max(extent,Math.hypot(...p.c)+Math.hypot(p.r,p.r,p.h))
  }
  // One asynchronous dispatch for both river and terrain. A packet is
  // conservative only for its original main view, never for reflections.
  for(let i=0;i<terrain.length;i++){
    const {x,y,z,h}=terrain[i]
    bounds.set([x,y,z,0,2.52,2.52,h+.03,0],(nodes.length+i)*8)
    extent=Math.max(extent,Math.hypot(x,y,z)+Math.hypot(2.52,2.52,h+.03))
  }
  stats.terrain=terrain.length
  let pending=false,packet=null,filter=null,issuedMask=-100
  const planes=new Float32Array(16)
  function prefilter(view,eye){
    filter=null;stats.rejected=0;stats.gpuCut=false
    if(!compute?.classify||!view.planes)return
    let deviation=0
    for(let i=0;i<4;i++){
      const p=view.planes,j=i*6,k=i*4
      const len=Math.hypot(p[j],p[j+1],p[j+2])
      if(!(len>.01))return
      for(let d=0;d<3;d++)planes[k+d]=p[j+d]/len
      planes[k+3]=-eye[0]*planes[k]-eye[1]*planes[k+1]-eye[2]*planes[k+2]
      if(packet){
        const old=packet.planes
        deviation=Math.max(deviation,Math.abs(planes[k+3]-old[k+3])+
          extent*Math.hypot(planes[k]-old[k],planes[k+1]-old[k+1],planes[k+2]-old[k+2]))
      }
    }
    // A separating plane had at least four metres of clearance. The
    // support of every box changes by <= drift. Reject stale cuts.
    if(packet&&deviation<3.8){filter=packet.keep;stats.gpuCut=true}
    if(pending||frame-issuedMask<8||(packet&&deviation<2))return
    const copy=planes.slice(),owner=compute
    pending=true;issuedMask=frame
    compute.classify(bounds,copy).then(keep=>{
      if(owner===compute&&keep.length===bounds.length/8)packet={planes:copy,keep,land:keep.subarray(nodes.length)}
    }).catch(e=>{if(owner===compute)fail(e)}).finally(()=>{pending=false})
  }
  function visit(p,view,mirror,eye,focal,mask){
    const [x,y,z]=p.c
    if(mask&1&&filter&&!filter[p.index]){stats.rejected++;mask&=2}
    if(mask&1&&(!view.visible(x,y,z,p.r,p.h)||view.behind?.(x,y,z,p.r,p.h)))mask&=2
    if(mask&2&&!mirror.visible(x,y,-z,p.r,p.h))mask&=1
    if(!mask)return
    if(p.left){
      visit(p.left,view,mirror,eye,focal,mask);visit(p.right,view,mirror,eye,focal,mask);return
    }
    p.mask=mask
    p.px=focal*p.err/Math.max(.15,Math.hypot(x-eye[0],y-eye[1],z-eye[2]))
    visible.push(p)
  }
  function commit({list,k,data}){
    const length=count*(k?16:4)*12
    if(data.length!==length*list.length||!data.every(Number.isFinite)){fail('invalid geometry');return}
    list.forEach((p,i)=>{
      if(p.requested[k]!==frame||p.slots[k])return
      let slot=null
      for(const s of pools[k])if(s.touched<frame&&(!slot||s.touched<slot.touched))slot=s
      if(!slot)return
      if(slot.patch){slot.patch.slots[k]=null;stats.evicted++}
      slot.patch=p;slot.touched=frame;slot.weight=-1;slot.age=0
      slot.data=data.slice(i*length,(i+1)*length)
      p.slots[k]=slot;stats.generated++
    })
  }
  function schedule(k){
    if(busy)return
    const list=wish[k].filter(p=>!p.slots[k]).slice(0,k?4:12)
    if(!list.length)return
    const input=new Float32Array(count*12*list.length)
    list.forEach((p,i)=>input.set(ops.packPatch(source.subarray(p.off*6,(p.off+count)*6),p.c),i*count*12))
    if(!compute){commit({list,k,data:ops.splitCPU(input,k+1)});return}
    const serial=++sequence
    busy=true;issued=frame
    compute.split(input,k+1).then(data=>{
      if(serial!==sequence)return
      completed={list,k,data};stats.gpu+=list.length;busy=false
    }).catch(e=>{if(serial===sequence)fail(e)})
  }
  function upload(s,weight){
    if(Math.abs(s.weight-weight)<.001)return
    s.weight=weight
    const data=s.data
    for(let i=0,j=0;i<data.length;i+=12,j+=6){
      for(let k=0;k<3;k++){
        staging[j+k]=data[i+k]-(1-weight)*data[i+8+k]
        staging[j+3+k]=data[i+4+k]
      }
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,s.offset*24,staging.subarray(0,s.size*6))
    stats.upload+=s.size*24
  }
  function prepare(view,mirror,eye,focal,dt){
    stats.reflection=0;frame++;visible.length=wish[0].length=wish[1].length=0
    if(busy&&frame-issued>100)fail('compute timeout')
    stats.indexBytes=0;prefilter(view,eye)
    visit(root,view,mirror,eye,focal,mirror?3:1)
    visible.sort((a,b)=>b.px-a.px)
    stats.visible=visible.length;stats.upload=stats.l1=stats.l2=0
    for(const p of visible){
      for(let k=0;k<2;k++){
        if(wish[k].length>=capacity[k]||p.px<(k?2.8:.62)*(p.slots[k]?.82:1))break
        wish[k].push(p);p.requested[k]=frame
        if(p.slots[k])p.slots[k].touched=frame
      }
    }
    if(completed){commit(completed);completed=null}
    schedule(0);schedule(1)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer)
    for(const p of visible){
      p.first=p.off;p.size=count
      let level=0
      for(let k=0;k<2;k++){
        const s=p.slots[k]
        if(!s||p.requested[k]!==frame)break
        s.age+=Math.min(.05,Math.max(0,dt))
        const weight=ramp((p.px/(k?4:1)-.62)/1.07)*ramp(s.age/.14)
        if(weight<=0)break
        upload(s,weight)
        p.first=s.offset;p.size=s.size;level++
        if(weight<1)break
      }
      if(level===2)stats.l2++
      if(level===1)stats.l1++
    }
  }
  function draw(pass){
    const bank=cuts[pass===1?1:0]
    let n=0,j=0,dirty=false
    for(const p of visible)if(p.mask&(pass===1?2:1)){
      if(bank.last[j]!==p.first||bank.last[j+1]!==p.size)dirty=true
      bank.last[j++]=p.first;bank.last[j++]=p.size
      n+=p.size
    }
    dirty||=j!==bank.n;bank.n=j
    stats[['triangles','reflection','shadow'][pass]]=n/3
    if(!n)return
    gl.bindVertexArray(mesh.vao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,bank.buffer)
    if(dirty){
      let t=0
      for(let i=0;i<j;i+=2){
        const start=bank.last[i],stop=start+bank.last[i+1]
        for(let v=start;v<stop;v++)indices[t++]=v
      }
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices.subarray(0,n))
      stats.indexBytes+=n*4
    }
    gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0)
  }
  return {prepare,draw,stats,ready,get land(){return filter?packet.land:null},close(){sequence++;compute?.close()}}
}
