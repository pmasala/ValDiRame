import {gridAtlas,rangeQueue} from '../web/bands.js'
import {diamondField} from '../web/diamonds.js'
import {arrayRuns,streamHead} from '../web/transfer.js'
import {lensGLSL,focalStrength} from '../web/lens.js'
import assert from 'node:assert/strict'
for(const [pitch,rows,t,g] of [[901,50,25,5],[65,32,8,2],[145,36,12,4]]){
 const atlas=gridAtlas(pitch,rows,t,g)
 for(let x=0;x<rows*3;x+=t)for(let y=0;y<pitch-1;y+=t){
   const {base,start}=atlas.locate(x,y);let k=start
   for(let a=x;a<x+t;a+=g)for(let b=y;b<y+t;b+=g)
    for(let i=a;i<a+g;i++)for(let j=b;j<b+g;j++){
      const p=i*pitch+j
      for(const q of [p,p+pitch,p+pitch+1,p,p+pitch+1,p+1])assert.equal(atlas.indices[k++]+base,q)
    }
 }
}
assert.throws(()=>gridAtlas(1025,64,16))
const pitch=251,field=diamondField(pitch),land=Float32Array.from({length:pitch*pitch},(_,i)=>Math.sin(i*.25)+Math.sin(i*.028))
for(const row of [0,25,150,225]){
 const a=new Uint16Array(3750),b=new Uint32Array(3750)
 field.measure(land,pitch*row+50)
 const n=field.write(a,0,.24,pitch*row),m=field.write(b,0,.24)
 assert.deepEqual(n,m)
 for(let i=0;i<n.end;i++)assert.equal(a[i]+row*pitch,b[i])
}
console.log('PASS 01 three independent layouts, all template faces, shifted cuts and overflow')
let result=[],out=new Uint32Array(20000)
const gl={UNSIGNED_SHORT:2,UNSIGNED_INT:4,bindBuffer(){},bufferSubData(t,b,x){out.set(x,b/4)},
 drawArrays(m,f,n){for(let j=0;j<n;j++)result.push(j+f)},
 drawElements(m,n,t,f){this.drawArrays(m,f/t,n)}}
const expect=[]
for(const multi of [false,true]){
 if(multi)gl.getExtension=()=>({multiDrawArraysWEBGL(m,f,a,c,b,n){for(let i=0;i<n;i++)gl.drawArrays(m,f[i],c[i])},
 multiDrawElementsWEBGL(m,c,a,k,f,b,n){for(let i=0;i<n;i++)gl.drawElements(m,c[i],k,f[i])}})
 for(const elem of [false,true]){
   result=[];expect.length=0
   const pipe=elem?rangeQueue(gl,4,2):arrayRuns(gl,4)
   for(let i=0;i<199;i++){
     const x=12*i,len=i%2?12:6
     if(elem)pipe.push(x,x+len);else pipe.add(x,len)
     for(let q=x;q<x+len;q++)expect.push(q)
   }
   pipe.flush();assert.deepEqual(result,expect)
 }
}
const update=streamHead(gl,{},out.length)
const source=new Uint32Array(out.length)
for(let i=0;i<300;i++){
 const a=source.subarray(0,20000-7*(i%9));a[(i*51)%a.length]=0x7f800001+i
 update.upload(a,a.length);assert.deepEqual(out.subarray(0,a.length),a)
 assert.equal(update.upload(a,a.length).sent,0)
}
console.log('PASS 02 796 submissions, 300 dynamic streams, repeated writes zero')
assert.equal(focalStrength(440,800),0);assert.equal(focalStrength(2000,800),1)
assert.ok(lensGLSL.includes('opticalResolve'));console.log('PASS 10 focus gain bounded')
