// Collapse the crest of a three-rail strip in secondary passes only.
// Source layout: L0 C0 L1, C0 C1 L1, C0 R0 C1, R0 R1 C1.
// The new strip retains all border vertices and the original winding.
export function flatten(src,runs,dst,first=0,last=src.length){
 let j=0,i=first
 for(let k=0;k<runs.length;k+=2){
   const start=runs[k],end=runs[k+1]
   if(start<i||end>src.length||(end-start)%12||start%3||end<=start)throw Error('strip range')
   for(;i<start;i++)dst[j++]=src[i]
   for(;i<end;i+=12){
     const a=src[i],b=src[i+7],c=src[i+2],d=src[i+10]
     dst[j++]=a;dst[j++]=b;dst[j++]=c;dst[j++]=b;dst[j++]=d;dst[j++]=c
   }
 }
 for(;i<last;i++)dst[j++]=src[i]
 return j
}
export function stripCut(gl){
 const buffer=gl.createBuffer(),stats={full:0,proxy:0,bytes:0}
 let data=null,length=0,allocated=0,previous=null,from=0,to=0,valid=0
 return {stats,update(src,runs){
   stats.full=stats.proxy=src.length/3;stats.bytes=0
   if(!runs){length=valid=0;return}
   from=runs[0];to=runs[runs.length-1]
   const capacity=to-from
   if(!data||data.constructor!==src.constructor||data.length<capacity){
     data=new src.constructor(Math.ceil(capacity/4096)*4096)
     previous=new src.constructor(data.length);valid=0
   }
   length=flatten(src,runs,data,from,to);stats.proxy=(src.length-capacity+length)/3
   // Exact comparison is required: vertex numbering may change on a turn.
   let start=0,end=length
   if(valid===length){
     while(start<end&&previous[start]===data[start])start++
     while(end>start&&previous[end-1]===data[end-1])end--
   }
   if(start===end)return
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
   if(allocated<data.byteLength){
     allocated=data.byteLength;gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,allocated,gl.DYNAMIC_DRAW)
     start=0;end=length
   }
   const stride=src.BYTES_PER_ELEMENT
   gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,start*stride,data.subarray(start,end))
   valid=length
   previous.set(data.subarray(start,end),start)
   stats.bytes=(end-start)*stride
 },draw(base,size,type,secondary){
   const reduced=secondary&&length>0
   if(!reduced){gl.drawElements(gl.TRIANGLES,size,type,0);return}
   if(from)gl.drawElements(gl.TRIANGLES,from,type,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
   gl.drawElements(gl.TRIANGLES,length,type,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,base)
   if(to<size)gl.drawElements(gl.TRIANGLES,size-to,type,to*data.BYTES_PER_ELEMENT)
 }}
}

// A small topology change ahead of an articulated surface shifts its entire
// index stream. Anchor both the EBO and the vertex origin to the suffix.
// Reuse is exact, with no collision-prone hash or inter-frame assumptions.
export function residentActors(gl,vertices,capacity=851968){
 const vao=gl.createVertexArray(),target=gl.ELEMENT_ARRAY_BUFFER
 gl.bindVertexArray(vao)
 for(let i=0;i<2;i++)gl.enableVertexAttribArray(i)
 const primary=gl.createBuffer(),proxy=gl.createBuffer()
 const previous=new Uint32Array(capacity)
 let lastBase=-1,span=0,offset=0,count=0,valid=0,lower=0,upper=0
 let scratch=new Uint32Array(0),saved=new Uint32Array(0),size=0,oldSize=0
 let oldRanges=new Uint32Array(0),rangeLength=-1
 const stats={full:0,proxy:0,bytes:0,primaryBytes:0,retained:0}
 gl.bindBuffer(target,primary);gl.bufferData(target,capacity*4,gl.DYNAMIC_DRAW)
 function update(src,runs,first,n){
   if(src.length>capacity)throw Error('index capacity')
   if(!span||n<span||n-span>first)span=Math.min(n,n-first+1024)
   const base=n-span
   gl.bindVertexArray(vao)
   if(lastBase!==base){
     gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
     for(let i=0;i<2;i++)gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,base*24+i*12)
     lastBase=base
   }
   count=src.length;offset=capacity-count
   let start=0,end=count
   if(count===valid)while(start<end&&src[start]-base===previous[offset+start])start++
   const floor=Math.max(start,count-valid)
   while(end>floor&&src[end-1]-base===previous[offset+end-1])end--
   stats.primaryBytes=(end-start)*4;stats.retained=count-(end-start)
   if(end>start){
     for(let j=start;j<end;j++)previous[offset+j]=src[j]-base
     gl.bindBuffer(target,primary)
     gl.bufferSubData(target,4*(offset+start),previous.subarray(offset+start,offset+end))
   }
   valid=count;stats.bytes=0;stats.full=stats.proxy=count/3
   if(!runs?.length){rangeLength=-1;size=0;return}
   lower=runs[0];upper=runs[runs.length-1]
   let reuse=rangeLength===runs.length&&(start===end||end<=lower||start>=upper)
   for(let j=0;reuse&&j<runs.length;j++)reuse=runs[j]+offset===oldRanges[j]
   if(!reuse){
     if(oldRanges.length<runs.length)oldRanges=new Uint32Array(runs.length)
     rangeLength=runs.length
     for(let j=0;j<runs.length;j++)oldRanges[j]=runs[j]+offset
     gl.bindBuffer(target,proxy)
     if(upper-lower>scratch.length){
       scratch=new Uint32Array(Math.ceil((upper-lower)/8192)*8192)
       saved=new Uint32Array(scratch.length);oldSize=0
       gl.bufferData(target,scratch.byteLength,gl.DYNAMIC_DRAW)
     }
     size=flatten(previous.subarray(offset),runs,scratch,lower,upper)
     let a=0,b=size
     if(size===oldSize){
       while(a<b&&saved[a]===scratch[a])a++
       while(b>a&&saved[b-1]===scratch[b-1])b--
     }
     if(a<b){
       gl.bufferSubData(target,a*4,scratch.subarray(a,b))
       saved.set(scratch.subarray(a,b),a);stats.bytes=4*(b-a)
     }
     oldSize=size
   }
   stats.proxy=(count-upper+lower+size)/3
 }
 function draw(secondary){
   gl.bindVertexArray(vao)
   gl.bindBuffer(target,primary)
   if(!secondary||!size){gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,4*offset);return}
   if(lower)gl.drawElements(gl.TRIANGLES,lower,gl.UNSIGNED_INT,4*offset)
   gl.bindBuffer(target,proxy)
   gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_INT,0)
   gl.bindBuffer(target,primary)
   if(upper<count)gl.drawElements(gl.TRIANGLES,count-upper,gl.UNSIGNED_INT,4*(offset+upper))
 }
 return {update,draw,stats}
}
