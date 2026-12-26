// Retain only the predictable head. The animated suffix is always sent.
// Equality covers all bits including signed zero and packed attributes.
export function streamHead(gl,buffer,limit=98304){
 const saved=new Uint32Array(limit)
 let valid=0
 function upload(vertices,prefixWords){
   if(vertices.byteLength%4||vertices.byteOffset%4||!Number.isInteger(prefixWords)||prefixWords<0)
     throw RangeError('Stream alignment')
   const data=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4)
   const keep=Math.min(prefixWords,limit,data.length)
   let i=0
   while(i<valid&&i<keep&&saved[i]===data[i])i++
   if(i<keep)saved.set(data.subarray(i,keep),i)
   valid=keep
   if(i<data.length){
     gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
     gl.bufferSubData(gl.ARRAY_BUFFER,4*i,data.subarray(i))
   }
   return {sent:(data.length-i)*4,saved:i*4}
 }
 return {upload,reset(){valid=0}}
}

// Submit consecutive triangles in original order. One buffer pair for each
// view avoids the shadow pass replacing the primary visibility list.
export function arrayRuns(gl,capacity=1024){
 if(!(capacity>0&&Number.isInteger(capacity)))throw RangeError('Capacity')
 const first=new Int32Array(capacity),size=new Int32Array(capacity)
 const ext=gl.getExtension?.('WEBGL_multi_draw')
 const multi=typeof ext?.multiDrawArraysWEBGL==='function'
 let n=0
 function flush(){
   if(!n)return
   if(multi&&n>1)ext.multiDrawArraysWEBGL(gl.TRIANGLES,first,0,size,0,n)
   else for(let j=0;j<n;j++)gl.drawArrays(gl.TRIANGLES,first[j],size[j])
   n=0
 }
 function add(from,count){
   if(!Number.isInteger(from)||from<0||!Number.isInteger(count)||count<0||count%3||from+count>2147483647)throw RangeError('Triangle range')
   if(!count)return
   if(n&&from===first[n-1]+size[n-1]){size[n-1]+=count;return}
   if(n===capacity)flush()
   first[n]=from;size[n++]=count
 }
 return {add,flush,multi}
}
