import assert from "node:assert/strict";
import {core} from '../Tools/Rilievo.mjs';
let {w,atlas}=await core(),sum=0,n=0,max=0;
for(let i=0;i<1536;i++){
 let top=2000;
 for(let y=-108;y<398;y++){
  let x=(768-i)*(y+260)/1260,z=w.height(x,y);
  let v=358+1260*(92-z)/(260+y);
  top=Math.min(top,v);
 }
 let err=top-atlas.outline[i];
 if(Math.abs(err)>5)n++;sum+=Math.abs(err);max=Math.max(max,Math.abs(err));
}
console.log('average,max,>5px',sum/1536,max,n);
assert(sum/1536<1.1 && max<9 && n<10);
// The fallback also renders the landscape from 3D, even without WebGL.
const buffer=w.northAtlas();
new Uint8Array(w.memory.buffer,buffer,atlas.pixels.length).set(atlas.pixels);
let last;
for(const [width,height,whole,slide,advance] of [[768,531,0,0,0],[768,531,0,-18,42],[388,844,1,0,0],[845,391,1,0,0],[390,844,0,0,0]]){
  const ptr=w.northView(width,height,768,531,1,slide,advance,0,whole);
  assert(ptr);
  const c=new Uint32Array(w.memory.buffer,ptr,width*height);
  assert(c.every(v=>(v>>>24)===255));
  if(slide)assert.notDeepEqual(last,c);
  if(!last)last=c.slice();
}
console.log('PASS software landscape, moving camera, portrait and landscape');
