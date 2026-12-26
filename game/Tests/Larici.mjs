import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {groundCover} from '../docs/sottobosco.js';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)),{})).instance.exports;
w._initialize();w.reset();w.prepare();
const count=w.crownCount(),buf=w.memory.buffer;
assert(count>8000&&count<19000);
const tree=new Float32Array(buf,w.crowns(),count*7);
const bands=Array.from({length:3},()=>({sum:0,n:0}));
const compass=new Array(16).fill(0);
for(let i=0;i<tree.length;i+=7){
  const [x,y,z,h,width,light,species]=tree.subarray(i,i+7);
  assert(Math.max(Math.abs(x),Math.abs(y))>=127&&z>0&&z<71);
  assert(h>0&&width>0&&light>0&&[10,11,12,13].includes(species));
  const b=bands[z<20?0:z<35?1:2];
  b.sum+=h;b.n++;
  compass[Math.floor((Math.atan2(y,x)+Math.PI)*8/Math.PI)%16]++;
}
const averages=bands.map(b=>b.sum/b.n);
assert(averages[0]>averages[1]&&averages[1]>averages[2]);
assert(Math.min(...compass)>100);
console.log('PASS',count,'fir crowns, 16 sectors, average heights',averages);
const tile=groundCover(w),tested=[0,0,0,0];
for(let side=0;side<4;side++){
  const sign=side%2?-1:1;
  for(let j=-27;j<=27;j+=3){
    const row=sign===1?31:-32;
    const g=(side<2?tile(row,j):tile(j,row)).grass;
    for(let i=0;i<g.length;i+=8){
      const [x,y,z,sx,sy]=g.subarray(i,i+5);
      assert([x,y,z,sx,sy].every(Number.isFinite));
      if(Math.max(Math.abs(x),Math.abs(y))<125)continue;
      // The one-metre terrain has the same diagonal on every side.
      const u=x,v=y,at=w.height;
      const a=Math.floor(u),b=Math.floor(v),t=u-a,s=v-b;
      const first=at(a,b),last=at(a+1,b+1);
      const height=(1-Math.max(s,t))*first+Math.min(s,t)*last+Math.abs(t-s)*(t>s?at(a+1,b):at(a,b+1));
      assert(Math.abs(z-height)<.0001);
      tested[side]++;
    }
  }
}
assert(Math.min(...tested)>100);
console.log('PASS grass on all four outer edges',tested);
for(const id of [69,70,71,72,73,74,75,76,77]){
  w.preset(id);
  for(const key of [4,10]){
    const x=w.readState(key),y=w.readState(key+1);
    assert(w.rockDistance(x,y)>1.14);
    const roots=new Float32Array(buf,w.plants(0),w.plantCount(0)*7);
    for(let i=0;i<roots.length;i+=7)
      assert(Math.hypot(roots[i]-x,roots[i+1]-y)>.4+.023*roots[i+3]);
  }
}
console.log('PASS two clear starting positions at each approach');
