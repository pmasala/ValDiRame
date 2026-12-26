// Fixed-size spatial runs. Keep primitive order and bitwise attribute seams.
// Indices are local to the resident batch, not to the submission page.
export function compactFaces(data,triangles=384){
  if(!(data instanceof Float32Array)||data.length%18||triangles<1)throw Error('invalid triangle stream')
  const src=new Uint32Array(data.buffer,data.byteOffset,data.length),dest=new Uint32Array(src.length)
  const indices=new Uint32Array(src.length/6),pages=[]
  const capacity=2**Math.ceil(Math.log2(1+indices.length*1.35)),mask=capacity-1
  const hash=new Uint32Array(capacity)
  let count=0
  for(let i=0;i<indices.length;){
    const from=i,end=Math.min(from+triangles*3,indices.length)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(;i<end;i++){
      const p=i*6,x=data[p],y=data[p+1],z=data[p+2]
      x0=Math.min(x,x0);x1=Math.max(x,x1)
      y0=Math.min(y,y0);y1=Math.max(y,y1)
      z0=Math.min(z,z0);z1=Math.max(z,z1)
      let h=0x811c9dc5
      for(let j=0;j<6;j++)h=Math.imul(h^src[p+j],16777619)
      let at=(h^(h>>>16))&mask
      while(hash[at]){
        const v=6*(hash[at]-1)
        let j=0
        while(j<6&&dest[v+j]===src[p+j])j++
        if(j===6)break
        at=(at+1)&mask
      }
      if(!hash[at]){
        for(let j=0;j<6;j++)dest[6*count+j]=src[p+j]
        hash[at]=++count
      }
      indices[i]=hash[at]-1
    }
    pages.push({from,end,x:.5*(x1+x0),y:.5*(y1+y0),z:.5*(z1+z0),
      r:.5*Math.max(x1-x0,y1-y0)+.002,h:.5*(z1-z0)+.002})
  }
  return {vertices:new Float32Array(dest.buffer,0,count*6),
    indices:count<=65535?new Uint16Array(indices):indices,pages}
}

// Keep adjacent accepted pages in a single draw. Reject in reflection space
// separately. Depth for the light is independent of the screen frustum.
export function submitRuns(pages,view,pass,eye,emit){
  let start=-1,end=0,n=0
  for(const p of pages){
    const {x,y,z,r,h}=p
    if(pass===2?view.casts&&!view.casts(x,y,z,r,h,eye):
      pass===1?view.mirror&&!view.mirror.visible(x,y,-z,r,h):!view.visible(x,y,z,r,h))continue
    if(start>=0&&p.from!==end){emit(start,end-start);start=-1}
    if(start<0)start=p.from
    end=p.end;n++
  }
  if(start>=0)emit(start,end-start)
  return n
}

// A page of immutable instances can be reused by three independent cameras.
// Compare all bytes including the wind lookup id and the species.
export function instancePage(gl,stride){
  const buffer=gl.createBuffer()
  let previous=new Uint32Array(0),last=0
  return {buffer,update(data,count){
    const length=count*stride
    if(length===0)return 0
    const src=new Uint32Array(data.buffer,data.byteOffset,length)
    let diff=last!==length
    for(let i=0;!diff&&i<length;i++)diff=previous[i]!==src[i]
    if(!diff)return 0
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    if(previous.length<length){
      previous=new Uint32Array(2**Math.ceil(Math.log2(Math.max(32,length))))
      gl.bufferData(gl.ARRAY_BUFFER,previous.byteLength,gl.DYNAMIC_DRAW)
    }
    previous.set(src);last=length
    gl.bufferSubData(gl.ARRAY_BUFFER,0,src)
    return length*4
  }}
}

// Each 5x5 parent uses a fan centred at (2,2). Interior rays end at a
// corner. On tile borders they end on consecutive full-resolution samples.
// Measure the residual on the original integer lattice, in world units.
export function fanError(land,origin,pitch){
  let worst=0
  for(let x=0;x<25;x+=5)for(let y=0;y<25;y+=5){
    const a=origin+x*pitch+y,mid=land[a+2*pitch+2]
    for(let i=0;i<=5;i++)for(let j=0;j<=5;j++){
      const dx=i-2,dy=j-2,tx=dx>0?dx/3:-dx/2,ty=dy>0?dy/3:-dy/2
      const t=Math.max(tx,ty)
      if(!t)continue
      const across=tx>=ty,side=across?(dx>0?5:0):(dy>0?5:0)
      const u=Math.min(5,Math.max(0,2+(across?dy:dx)/t))
      const outside=(across?x:y)+side
      const width=(outside===0||outside===25)?1:5
      const start=Math.min(5-width,Math.floor(u/width)*width)
      const base=a+(across?side*pitch+start:start*pitch+side)
      const edge=land[base]+(land[base+(across?1:pitch)*width]-land[base])*(u-start)/width
      worst=Math.max(worst,Math.abs(land[a+i*pitch+j]-(mid+(edge-mid)*t)))
    }
  }
  return worst
}

// A second cut between the full lattice and its distant approximation.
// Keep all perimeter samples. For non-planar patches, retain the original
// triangles instead of penalising an entire 25 m sector for one outlier.
export function intermediate(land,pitch,origin,out,start,limit=.48){
  let n=start,error=0,merged=0
  for(let x=0;x<25;x+=5)for(let y=0;y<25;y+=5){
    const a=origin+x*pitch+y,c=a+2*pitch+2
    let deviation=0
    for(let i=1;i<5;i++)for(let j=1;j<5;j++){
      const dx=i-2,dy=j-2,tx=dx>0?dx/3:-dx/2,ty=dy>0?dy/3:-dy/2
      const t=Math.max(tx,ty)
      if(!t)continue
      const across=tx>=ty,side=across?(dx>0?5:0):(dy>0?5:0)
      const u=Math.min(5,Math.max(0,2+(across?dy:dx)/t)),b=Math.min(4,Math.floor(u))
      const q=a+(across?side*pitch+b:b*pitch+side)
      const edge=land[q]+(u-b)*(land[q+(across?1:pitch)]-land[q])
      deviation=Math.max(deviation,Math.abs(land[a+i*pitch+j]-(land[c]+t*(edge-land[c]))))
    }
    if(deviation>limit){
      for(let i=0;i<5;i++)for(let j=0;j<5;j++){
        const b=a+i*pitch+j
        out[n++]=b;out[n++]=b+pitch;out[n++]=b+pitch+1
        out[n++]=b;out[n++]=b+pitch+1;out[n++]=b+1
      }
    }else{
      merged++;error=Math.max(error,deviation)
      for(let i=0;i<5;i++){
        const s=a+i*pitch,e=a+5*pitch+i,f=a+(5-i)*pitch+5,g=a+5-i
        out[n++]=c;out[n++]=s;out[n++]=s+pitch
        out[n++]=c;out[n++]=e;out[n++]=e+1
        out[n++]=c;out[n++]=f;out[n++]=f-pitch
        out[n++]=c;out[n++]=g;out[n++]=g-1
      }
    }
  }
  return {end:n,error,merged}
}

// No command reordering. Submit a list of EBO byte ranges per VAO when
// available, otherwise replay those exact ranges with core WebGL 2.
export function rangeQueue(gl,capacity=1024){
  const ext=gl.getExtension?.('WEBGL_multi_draw')
  const multi=typeof ext?.multiDrawElementsWEBGL==='function'
  const counts=new Int32Array(capacity),offsets=new Int32Array(capacity)
  let n=0
  function flush(){
    if(n===0)return
    if(n===1)gl.drawElements(gl.TRIANGLES,counts[0],gl.UNSIGNED_INT,offsets[0])
    else ext.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,gl.UNSIGNED_INT,offsets,0,n)
    n=0
  }
  function push(first,end){
    if(!multi){gl.drawElements(gl.TRIANGLES,end-first,gl.UNSIGNED_INT,4*first);return}
    offsets[n]=first*4;counts[n++]=end-first
    if(n===capacity)flush()
  }
  return {push,flush,multi}
}

// Split the original uninterrupted index order. Interior nodes contain all
// conservative child bounds, including the lateral margin on wide pages.
export function pageTree(pages,lo=0,hi=pages.length){
 if(hi-lo<2)return pages[lo]
 const mid=(lo+hi)>>1,a=pageTree(pages,lo,mid),b=pageTree(pages,mid,hi)
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2,z=(a.z+b.z)/2
 return {x,y,z,r:Math.max(a.r,b.r)+Math.max(Math.abs(x-a.x),Math.abs(y-a.y))+.0001,
  h:Math.max(a.h,b.h)+Math.abs(z-a.z)+.0001,a,b,total:hi-lo}
}
export function submitTree(tree,view,hidden,emit,stats){
 let start=-1,end=0,n=0
 function visit(p){
   const {x,y,z,r,h}=p
   if(!view.visible(x,y,z,r,h))return
   if(hidden?.(x,y,z,r,h)){stats.blocked+=p.total||1;return}
   if(p.a){visit(p.a);visit(p.b);return}
   if(start>=0&&p.from!==end){emit(start,end-start);start=-1}
   if(start<0)start=p.from
   end=p.end;n++
 }
 if(tree)visit(tree)
 if(start>=0)emit(start,end-start)
 return n
}
