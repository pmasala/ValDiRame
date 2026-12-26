import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {highlands} from '../docs/valichi.js';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).instance.exports;
w._initialize();w.reset();w.prepare();
// Reference samples and directed links taken before the material pass, v0.30.
const bytes=(offset,n)=>new Uint8Array(w.memory.buffer,offset,n);
const digest=b=>createHash('sha256').update(b).digest('hex');
assert.equal(digest(bytes(w.relief(),4*(2*w.extent()+1)**2)),'993e8cb34709163890458df121fd53a93ca6eb87f1f8e91b66fde4eb1af0b01e');
assert.equal(digest(bytes(w.pathLinks(),(2*w.pathRadius()+1)**2)),'9ea51db99a730b0dc458d1494ce09338c53063abdecb5c3f6474e3bbfebdc35c');
const rock=bytes(w.strata(),512*512*4),sig=digest(rock);
for(let ch=0;ch<4;ch++){
 let min=255,max=0;
 for(let k=ch;k<rock.length;k+=4){min=Math.min(min,rock[k]);max=Math.max(max,rock[k]);}
 assert(max-min>100 && min<114 && max>141);
}
assert.equal(digest(bytes(w.strata(),rock.length)),sig);
console.log('PASS v0.30 relief and routes unchanged, baked joint normals, pigment and relief');
// Intercept real descriptors and draw calls. Check the original triangles,
// then the common, morphed boundary of adjacent patches at different levels.
let bound,active,area=0,large,vertices=0,uploads=0,grids=0,shared=0,maxError=0,mixed=0;
const noop=()=>{},seen=new Map(),edges=new Map();
const driver={createVertexArray:()=>({}),createBuffer:()=>({}),ARRAY_BUFFER:34962,UNSIGNED_SHORT:5123,
 enableVertexAttribArray:noop,vertexAttribDivisor:noop,vertexAttribPointer:noop,
 bindVertexArray(v){active=v},
 bindBuffer(target,b){if(target===34962)bound=b},
 bufferData(target,data){
   if(data instanceof Uint16Array){
     grids++;
     const n=Math.sqrt(data.length/6);
     for(const i of data)assert(i<(n+1)**2);
   }
   if(!(data instanceof Uint32Array))return;
   const side=2*w.extent()+1;
   large=new Uint32Array(data.length/3+1);
   for(let j=0;j<data.length;j+=3){
     const a=data[j],b=data[j+1],c=data[j+2];
     const x=Math.floor(a/side),y=a%side;
     const twice=(Math.floor(b/side)-x)*(c%side-y)-(Math.floor(c/side)-x)*(b%side-y);
     assert(twice>0);
     large[j/3+1]=large[j/3]+twice;
   }
 },
 bufferSubData(target,byteOffset,arr){
    assert.equal(byteOffset,0);uploads++;
    active.data=bound.data=arr.slice();
 },
 drawElements(mode,n,type,offset){
   assert.equal(offset%12,0);
   area+=large[(offset/4+n)/3]-large[offset/12];
 },
 drawElementsInstanced(mode,n,type,offset,count){
   const data=active.data,f=new Float32Array(data.buffer),t=new Uint32Array(data.buffer);
   assert.equal(count*60,data.byteLength);
   area+=2*count;
   for(let i=0;i<count*15;i+=15){
     const x=f[i],y=f[i+1],steps=f[i+2];
     assert.equal(n,steps*steps*6);
     assert(!seen.has(x+','+y));seen.set(x+','+y,steps);
     if(!inspect)continue;
     const a=f[i+3],b=f[i+4],c=f[i+5],d=f[i+6];
     for(let u=0;u<=steps;u++)for(let v=0;v<=steps;v++){
       const z=a*(1-Math.max(u,v)/steps)+b*Math.max(0,u-v)/steps+c*Math.min(u,v)/steps+d*Math.max(0,v-u)/steps;
       maxError=Math.max(maxError,Math.abs(z-w.height(x+u/steps,y+v/steps)));vertices++;
     }
     function edge(key,r,s){
       const lod=Math.max(f[i+11+r],f[i+11+s]);
       const base=2**Math.floor(lod),p=lod-Math.floor(lod);
       const line=[f[i+3+r],f[i+3+s],t[i+7+r],t[i+7+s],f[i+11+r],f[i+11+s]];
       let last=-1;
       for(let j=0;j<=steps;j++){
         const parent=Math.floor(j*base/steps)/base,child=Math.floor(2*j*base/steps)/(2*base);
         const at=parent+(child-parent)*p*p*(3-2*p);
         if(at!==last)line.push(at);
         last=at;
       }
       if(edges.has(key)){
         const cell=edges.get(key);
         assert.deepEqual(line,cell.line);shared++;if(cell.steps!==steps)mixed++;
       }else edges.set(key,{line,steps});
     }
     edge('x'+x+','+y,0,1);edge('x'+x+','+(y+1),3,2);
     edge('y'+x+','+y,0,3);edge('y'+(x+1)+','+y,1,2);
   }
 }
};
const draw=highlands(driver,w),all={visible:()=>true},none={visible:()=>false};
let inspect=false;
function frame(p,view=all,pass=0,focal=742){
  area=0;seen.clear();edges.clear();draw(view,p,pass,focal);
  assert(draw.stats.draws<=6);
  return area;
}
const total=frame([0,0,0]);assert(total>1000000);assert.equal(grids,0);
assert(!draw.needsStone(all,[0,0,0]));
inspect=true;
for(const id of [75,76,77]){
 w.preset(id);const p=[4,5,6].map(k=>w.readState(k));
 assert(!draw.needsStone(none,p));assert(draw.needsStone(all,p));
 assert.equal(frame(p,none),0);assert.equal(draw.stats.bytes,0);
 assert.equal(frame(p),total);const warmed=uploads;
 assert.equal(frame(p,all,1),total);assert.equal(uploads,warmed);
 assert.equal(draw.stats.bytes,0);
 frame(p,all,0,295);const low=draw.stats.triangles;
 frame(p,all,0,1380);assert(draw.stats.triangles>low);
}
assert(mixed>100&&shared>2000&&maxError<.0002);
console.log('PASS',vertices,'pre-displacement vertices,',shared,'matched boundaries,',mixed,'mixed LOD, peak height error',maxError);
inspect=false;
for(let f=0;f<=120;f++){
 const x=208+(60-Math.abs(60-f))*.89,y=180+12*Math.sin(f*.17);
 const p=[x,y,w.height(x,y)+1.2];
 assert.equal(frame(p),total);const before=uploads;
 assert.equal(frame(p,all,1),total);assert.equal(uploads,before);
}
assert.equal(grids,6);
console.log('PASS 121 cameras, unchanged projected coverage, six reusable grids, zero repeat uploads');

// Sun camera is independent of the current view and must reuse the static
// buffer. A ray parallel to either horizontal axis is a valid test case.
const beforeShadows=uploads;
let shadowMax=0;
for(const id of [73,74,75,76,77]){
 w.preset(id);
 const origin=[4,5,6].map(k=>w.readState(k));
 for(const sun of [[1,0,.2],[0,1,.05],[-1,0,.24],[0,-1,.49],[.42,.25,.89],[0,0,1]]){
    const scene=new Float32Array(24);
    scene.set(sun,12);area=0;draw.cast(origin,scene);
    assert(area>0&&area<total*.105);
    shadowMax=Math.max(shadowMax,area);
 }
}
assert.equal(uploads,beforeShadows);
console.log('PASS 30 terrain shadow volumes, static indices only, peak triangles',shadowMax);
