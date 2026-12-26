export function rangeQueue(gl,capacity=1024,width=4){
  if(!Number.isInteger(capacity)||capacity<=0)throw RangeError("Capacity")
  if(width!==4&&width!==2)throw Error('Unknown index width')
  const kind=width===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT
  const ext=gl.getExtension?.('WEBGL_multi_draw')
  const multi=typeof ext?.multiDrawElementsWEBGL==='function'
  const counts=new Int32Array(capacity),offsets=new Int32Array(capacity)
  let n=0
  function flush(){
    if(n===0)return
    if(n===1)gl.drawElements(gl.TRIANGLES,counts[0],kind,offsets[0])
    else ext.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,kind,offsets,0,n)
    n=0
  }
  function push(first,end){
    if(!multi){gl.drawElements(gl.TRIANGLES,end-first,kind,width*first);return}
    offsets[n]=first*width;counts[n++]=end-first
    if(n===capacity)flush()
  }
  return {push,flush,multi}
}

// A strip of rows shares the same index pattern across the entire field.
// Vertices are supplied by the host, in row-major order. The last row
// belongs to both neighbours. Index 65535 stays reserved for restart.
export function gridAtlas(pitch,rows,tile,group=tile){
 if(![pitch,rows,tile,group].every(x=>Number.isSafeInteger(x)&&x>0)||
    (rows+1)*pitch>65535||rows%tile||(pitch-1)%tile||tile%group||pitch===1)
   throw RangeError('Grid dimensions')
 const step=rows*pitch, length=rows*(pitch-1)*6
 const indices=new Uint16Array(length)
 let j=0
 for(let x=0;x<rows;x+=tile)for(let y=0;y<pitch-1;y+=tile){
   for(let a=x;a<x+tile;a+=group)for(let b=y;b<y+tile;b+=group){
     for(let i=a;i<a+group;i++)for(let k=b;k<b+group;k++){
       const p=i*pitch+k
       indices[j++]=p;indices[j++]=p+pitch;indices[j++]=p+pitch+1
       indices[j++]=p;indices[j++]=p+pitch+1;indices[j++]=p+1
     }
   }
 }
 function locate(x,y){
   if(x<0||y<0||x%tile||y%tile||y+tile>=pitch||!Number.isSafeInteger(x+y))throw RangeError('Misaligned patch')
   const band=Math.floor(x/rows)
   return {band,base:band*step,start:((x%rows)*(pitch-1)+y*tile)*6}
 }
 return {indices,locate,step}
}
