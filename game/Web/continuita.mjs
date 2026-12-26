// Test the geometry, independently of screen resolution or a GL driver.
// Each refined triangle must either collapse to a line or agree with the
// next index buffer, including its material, UVs and spring.
import assert from 'node:assert/strict';
import {herb,levels,refinement,plantScale,flowerStreams} from '../docs/corolle.js';
import {flora} from '../docs/lod.js';
import {grove} from '../docs/visibilita.js';
let links=0;
const equal=(a,i,b,j)=>{
 for(let q=0;q<13;q++)if(a[13*i+q]!==b[13*j+q])return false;
 return true;
};
for(let species=20;species<40;species++){
 for(const software of [false,true]){
   const m=herb(species,software);
   assert.equal(m.outer.length*13,m.vertices.length);
   for(let v=0;v<m.outer.length;v++){
     const mid=m.middle[v],last=m.outer[v];
     assert.equal(m.middle[mid],mid);
     assert.equal(m.outer[mid],last);
     assert.equal(m.outer[last],last);
     for(const q of [11,12])assert.equal(m.vertices[13*v+q],m.vertices[13*last+q]);
   }
   const chain=levels(m);
   for(const lod of chain)for(const v of [lod.vertices,lod.target]){
     const {shape,surface}=flowerStreams(v);
     const restored=new Float32Array(v.length);
     for(let i=0;i<v.length/13;i++){
       for(let j=0;j<3;j++)restored[13*i+j]=shape[4*i+j];
       restored[13*i+12]=shape[4*i+3];
       for(let j=0;j<9;j++)restored[13*i+j+3]=surface[9*i+j];
     }
     assert.ok(Buffer.from(v.buffer).equals(Buffer.from(restored.buffer)),'lossless flower streams');
   }
   for(let k=0;k<2;k++){
     const child=chain[k],parent=chain[k+1];
     let n=0;
     for(let j=0;j<child.indices.length;j+=3){
       const a=child.indices[j],b=child.indices[j+1],c=child.indices[j+2];
       if(equal(child.target,a,child.target,b)||equal(child.target,b,child.target,c)||equal(child.target,a,child.target,c))continue;
       for(let corner=0;corner<3;corner++){
         const id=child.indices[j+corner];
         assert.ok(equal(child.target,id,parent.vertices,parent.indices[n++]),'Triangle mismatch '+species+'/'+k+'/'+j);
       }
     }
     assert.equal(n,parent.indices.length);
     links++;
   }
 }
}
console.log('PASS',links,'exact topology joins for petals, stems, leaves and CPU models');
for(const h of [.17,.39,.61,.88,1.42]){
 const scale=plantScale(h);
 for(const [k,band] of [flora.flower,flora.spray].entries()){
   const edge=band[1]*scale;
   let before=refinement(edge-.0001,h),after=refinement(edge+.0001,h);
   assert.equal(before[0],k);assert.equal(after[0],k+1);
   assert.ok(before[1]>.99999&&after[1]<.00001);
   assert.equal(before[2],1);assert.equal(after[2],1);
 }
}
console.log('PASS continuous refinement for five plant heights');
const gl={bindBuffer(){},bufferSubData(){},bindVertexArray(){},drawArraysInstanced(mode,start,n,count){calls.push([start,n,count])}};
const calls=[],all={visible:()=>true};
const shrubs=grove(gl,()=>({}),[0,0,0,1.5,2,1,4,0,0,0,.8,2,1,5],1,{info:Float32Array.of(1,0,0,0,1,0),ids:[0,1]});
for(const r of [2,6,12,17.99,18,24,52,84,108,140,24,12,5]){
 calls.length=0;
 shrubs(all,[r,0,0],[r,0,0],0);
 assert.deepEqual(calls[0],[0,576,2]);
 assert.equal(calls.length,r<18?2:1);
 if(r<18)assert.deepEqual(calls[1],[3072,4608,2]);
}
console.log('PASS both painted crowns retained from 2 to 140 m and on reversal');
// The old call without a projection retains full coverage. With a lens,
// verify all three indexed prefixes on both sides of each transition.
for(const focal of [160,320,640,960,1280,1920])for(const r of [2,6,12,17.99,18,24,52,84,108,140,24,12,5]){
 calls.length=0
 shrubs(all,[r,0,0],[r,0,0],0,focal)
 assert.deepEqual(calls.shift(),[0,576,2])
 const expected=[0,0,0]
 if(r<18)for(const h of [1.5,Math.fround(.8)]){
  const px=h*focal/r
  expected[px>77.95?2:px>43.95?1:0]++
 }
 assert.deepEqual(calls,expected.map((n,k)=>[3072,1152*(1<<k),n]).filter(x=>x[2]))
}
console.log('PASS 78 projected shrub cuts with unchanged crowns and seed prefixes')
