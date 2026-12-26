// A 25 m sector owns 25 independently refinable 5 m fans. Edge vertices are
// shared at full resolution, even at mixed cuts and on the outer grid seam.
const edge=[]
for(let k=0;k<5;k++)edge.push([k,0],[5,k],[5-k,5],[0,5-k])
// The two piecewise linear height fields have extrema of their difference
// only at vertices of the overlay. Include fan/grid edge intersections.
const probes=[]
for(const [x,y] of edge){
 const dx=x-2,dy=y-2
 for(const n of [Math.abs(dx),Math.abs(dy),Math.abs(dx-dy)]){
  for(let k=1;k<n;k++)probes.push([2+dx*k/n,2+dy*k/n])
 }
}
for(let i=1;i<5;i++)for(let j=1;j<5;j++)probes.push([i,j])
const table=probes.map(([x,y])=>{
 const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
 const dx=x-2,dy=y-2,tx=dx>0?dx/3:-dx/2,ty=dy>0?dy/3:-dy/2
 const t=Math.max(tx,ty),cross=tx>=ty
 const k=cross?(dx>0?5:0):(dy>0?5:0)
 const q=Math.max(0,Math.min(5,2+(cross?dy:dx)/(t||1)))
 const j=Math.min(4,Math.floor(q))
 return {a,b,u,v,t,i:cross?k:j,j:cross?j:k,r:q-j,cross}
})
export function patchField(data,size=250,pitch=9){
 const side=size+1,blocks=[],pages=[]
 const ring=edge.map(([x,y])=>[x*side+y,x*side+y+(y===0&&x<5?side:x===5&&y<5?1:y===5&&x>0?-side:-1)])
 if(size%25||side**2>65535||data.length!==side*side*pitch)throw Error('Patch grid')
 const stream=new Uint16Array(size*size*210/25)
 let n=0
 for(let x=0;x<size;x+=25)for(let y=0;y<size;y+=25){
   let bottom=Infinity,top=-Infinity
   const first=pages.length
   for(let i=x;i<x+25;i+=5)for(let j=y;j<y+25;j+=5){
     const root=i*side+j,full=n,mid=root+2*side+2
     let lo=Infinity,hi=-Infinity,same=true
     for(let a=0;a<=5;a++)for(let b=0;b<=5;b++){
       const p=root+a*side+b,h=data[p*pitch+2]
       lo=Math.min(lo,h);hi=Math.max(hi,h)
       if(data[p*pitch+6]!==data[root*pitch+6])same=false
       if(a===5||b===5)continue
       stream[n++]=p;stream[n++]=p+side;stream[n++]=p+side+1
       stream[n++]=p;stream[n++]=p+side+1;stream[n++]=p+1
     }
     for(const [a,b] of ring){stream[n++]=mid;stream[n++]=root+a;stream[n++]=root+b}
     bottom=Math.min(bottom,lo);top=Math.max(top,hi)
     const safe=same&&(lo>.42||hi<-.22)
     let error=safe?0:Infinity
     if(safe)for(const p of table){
       const s=(root+p.a*side+p.b)*pitch+2,f=(root+p.i*side+p.j)*pitch+2
       const a=data[s],b=data[s+(p.u>p.v?side:1)*pitch],c=data[s+(side+1)*pitch]
       const h=a+(b-a)*Math.max(p.u,p.v)+(c-b)*Math.min(p.u,p.v)
       const t=data[f]+p.r*(data[f+(p.cross?1:side)*pitch]-data[f])
       error=Math.max(error,Math.abs(h-((1-p.t)*data[mid*pitch+2]+p.t*t)))
     }
     pages.push({x:i+2.5-size/2,y:j+2.5-size/2,z:(hi+lo)/2,h:(hi-lo)/2,error,full,coarse:false})
   }
   blocks.push({first,x:x+12.5-size/2,y:y+12.5-size/2,z:(bottom+top)/2,h:(top-bottom)/2})
 }
 return {pages,blocks,stream}
}
export function clusterGround(gl,data){
 const {pages,blocks,stream}=patchField(data)
 const stats={fine:0,parent:0,culled:0,maxError:0,changes:0,bytes:0}
 const banks=[0,1].map(()=>{
   const buffer=gl.createBuffer()
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,pages.length*300,gl.DYNAMIC_DRAW)
   return {buffer,cut:new Uint8Array(pages.length),last:new Uint8Array(pages.length),out:new Uint16Array(pages.length*150),count:0}
 })
 function draw(view,mirror,eye,lens,mask=null){
  const bank=banks[+mirror],{buffer,cut,last,out}=bank
  cut.fill(0)
  const sign=mirror?-1:1
  let gpuSkipped=0,fine=0,parent=0,maxError=0,changes=0
  for(const block of blocks){
    if(!view.visible(block.x,block.y,sign*block.z,12.5,block.h+.01))continue
    for(let i=block.first;i<block.first+25;i++){
      if(!mirror&&mask&&mask[i]===0){gpuSkipped++;continue}
      const p=pages[i]
      if(!view.visible(p.x,p.y,sign*p.z,2.5,p.h+.01))continue
      if(!mirror&&view.behind?.(p.x,p.y,p.z,2.51,p.h+.02))continue
      // Use the nearest possible depth in either pass. Preserve the walking
      // surface, water line and all transitions between ground covers.
      const d=(p.x-eye[0])*eye[3]+(p.y-eye[1])*eye[4]-eye[2]*eye[5]-
        2.5*(Math.abs(eye[3])+Math.abs(eye[4]))-(Math.abs(p.z)+p.h)*Math.abs(eye[5])
      const error=d>18?p.error*lens*1.6/d:Infinity
      p.coarse=error<(p.coarse?.88:.65)
      cut[i]=p.coarse?2:1
      if(p.coarse){parent++;maxError=Math.max(error,maxError)}else fine++
    }
  }
  let dirty=false
  for(let i=0;i<cut.length;i++)if(last[i]!==cut[i]){
    dirty=true
    if(last[i]&&cut[i])changes++
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
  if(dirty){
    let n=0
    for(let i=0;i<cut.length;i++)if(cut[i]){
      const a=pages[i].full+(cut[i]===2?150:0),len=cut[i]===2?60:150
      out.set(stream.subarray(a,a+len),n);n+=len
    }
    if(n)gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,out.subarray(0,n))
    bank.count=n;last.set(cut)
  }
  if(!mirror)Object.assign(stats,{gpuSkipped,fine,parent,culled:pages.length-fine-parent,maxError,changes,bytes:dirty?bank.count*2:0})
  if(bank.count)gl.drawElements(gl.TRIANGLES,bank.count,gl.UNSIGNED_SHORT,0)
 }
 return {draw,stats,inspect(){return {pages,cut:banks[0].cut}}}
}
