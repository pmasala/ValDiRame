import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {cliffMaterial,ridgeMaterial} from '../docs/calcare.js';

const encoded=readFileSync(new URL('../docs/calcite.bin',import.meta.url));
const original=globalThis.fetch;
let loads=0,send,freed=0,last,uploaded=0;
const fallback={};
const gl={TEXTURE_2D:3553,createTexture:()=>({}),deleteTexture(){freed++},
  generateMipmap(){},texParameteri(){},
  texImage2D(t,l,i,x,y,b,f,q,pixels){
    assert.equal(x,1024);assert.equal(x,y);assert.equal(pixels.length,x*y*4);
    uploaded++;
  }};
const bind=(unit,t,o)=>{assert.equal(unit,14);last=o};
try{
  globalThis.fetch=async (url,{signal})=>{
    assert.equal(url,'./calcite.bin?v=36');assert(!signal.aborted);loads++;
    return new Response(encoded);
  };
  const frame=cliffMaterial(gl,bind,fallback);
  for(let i=0;i<60;i++)frame(false,1/30);
  assert.equal(loads,0);assert.equal(last,fallback);
  for(let i=0;i<5;i++)frame(true,1/30);
  assert.equal(loads,1);
  const end=Date.now()+15000;
  while(frame(true,1/60)===0&&Date.now()<end)await tick();
  assert.equal(uploaded,1);assert.notEqual(last,fallback);
  assert(frame.stats.mix>0&&frame.stats.mix<1);
  for(let i=0;i<60;i++)frame(true,1/60);
  assert.equal(frame.stats.mix,1);
  for(let i=0;i<65;i++)frame(false,.2);
  frame(true,.1);assert.equal(loads,1);
  for(let i=0;i<76;i++)frame(false,.2);
  assert.equal(freed,1);assert.equal(last,fallback);assert.equal(frame.stats.mix,0);
  console.log('PASS calcite stream, valley idle, preload, fade, rapid return, eviction after 15 s');
  let signal;
  const late=cliffMaterial(gl,bind,fallback,s=>{signal=s;return new Promise(r=>send=r)});
  late(true,.1);
  for(let i=0;i<76;i++)late(false,.2);
  assert(signal.aborted);send(new Uint8Array(4194304));await tick();
  late(false,.1);assert.equal(uploaded,1);
  const retry=cliffMaterial(gl,bind,fallback,()=>new Uint8Array(8));
  retry(true,.1);assert.equal(retry.stats.requests,1);
  for(let i=0;i<26;i++)retry(true,.2);
  assert.equal(retry.stats.requests,1);
  for(let i=0;i<7;i++)retry(true,.2);
  assert.equal(retry.stats.requests,2);
  assert.equal(last,fallback);assert.equal(uploaded,1);
  console.log('PASS interrupted and invalid material loads, delayed retry, continuous fallback');
}finally{globalThis.fetch=original}

// Exercise the browser path with the actual compressed atlas. In particular,
// binding another material in an interior must not retire the mountain map.
try{
  const tile=readFileSync(new URL('../docs/dolomia.bin',import.meta.url));
  let requests=0,samples,bound;
  globalThis.fetch=async (url,{signal})=>{
    assert.equal(url,'./dolomia.bin?v=35');assert(!signal.aborted);requests++;
    return new Response(tile);
  };
  const ridges=ridgeMaterial({...gl,texImage2D(t,l,i,x,y,b,f,q,pixels){
    assert.equal(x,512);assert.equal(x,y);assert.equal(pixels.length,x*y*4);
    samples=pixels;
  }},(unit,t,o)=>{assert.equal(unit,10);bound=o},fallback);
  assert.equal(ridges(false,.1),0);assert.equal(requests,0);
  assert.equal(ridges(true,.1),0);assert.equal(bound,fallback);
  const end=Date.now()+15000;
  while(ridges(true,1/60)===0&&Date.now()<end)await tick();
  assert(samples&&ridges.stats.mix>0&&ridges.stats.mix<1);
  const resident=bound;
  bound={};ridges.bind();assert.equal(bound,resident);
  for(let i=0;i<30;i++)ridges(true,1/60);
  assert.equal(ridges.stats.mix,1);assert.equal(requests,1);
  assert.equal(ridges.stats.uploads,1);
  for(let i=0;i<76;i++)ridges(false,.2);
  assert.equal(bound,fallback);assert.equal(ridges.stats.resident,false);
  console.log('PASS skyline material request, upload, progressive fade, rebind and release');
  // Compare mean jumps across both tile seams with interior neighbours.
  for(const stride of [4,2048])for(let c=0;c<4;c++){
    let seam=0,all=0;
    for(let i=c;i<samples.length;i+=4){
      const edge=Math.floor(i/stride)%512===0;
      const diff=Math.abs(samples[i]-samples[i+(edge?511:-1)*stride]);
      if(edge)seam+=diff;
      all+=diff;
    }
    assert(all>512*512);
    assert(seam*512<1.6*all);
  }
  console.log('PASS dolomite relief, pigment and runoff variation across both wrap seams');
}finally{globalThis.fetch=original}

const {gunzipSync}=await import('node:zlib');
const source=gunzipSync(encoded);
for(const stride of [4,4096])for(let c=0;c<4;c++){
 let seam=0,all=0;
 for(let i=c;i<source.length;i+=4){
   const edge=Math.floor(i/stride)%1024===0;
   const difference=Math.abs(source[i]-source[i+(edge?1023:-1)*stride]);
   if(edge)seam+=difference;
   all+=difference;
 }
 assert(all>1024*1024);
 assert(seam*1024<1.6*all);
}
for(const [limit,expected] of [[0,0],[2,2],[16,4]]){
 let taps=0;
 const anisotropic={...gl,
   getExtension:name=>name==='EXT_texture_filter_anisotropic'&&limit?{MAX_TEXTURE_MAX_ANISOTROPY_EXT:1,TEXTURE_MAX_ANISOTROPY_EXT:2}:null,
   getParameter:key=>{assert.equal(key,1);return limit},
   texParameterf(t,parameter,v){assert.equal(parameter,2);taps=v}
 };
 const layer=cliffMaterial(anisotropic,bind,fallback,()=>source);
 layer(false,.2);assert.equal(taps,0);
 layer(true,.2);assert.equal(taps,expected);
 assert.equal(layer.stats.uploads,1);
}
console.log('PASS 1024² calcite seam continuity, trilinear fallback, 2x and 4x filtering cap');
