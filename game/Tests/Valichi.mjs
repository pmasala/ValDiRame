import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {navigation} from '../docs/passi.js';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)),{})).instance.exports;
w._initialize();w.reset();if(process.env.CONCA)await (await import("../Tools/Rilievo.mjs")).survey(w);w.prepare();w.chooseDog(0);
const r=w.readState,nav=navigation(w);
const R=w.pathRadius(),N=2*R+1,A=new Uint8Array(w.memory.buffer,w.pathLinks(),N*N);
const dirs=[1,N,-1,-N,N+1,N-1,-1-N,1-N];
w.preset(1);
for(const back of [0,1]){
 const seen=new Uint8Array(A.length),q=new Int32Array(A.length);
 let start=0,tail=0;const seed=R+Math.round(r(4))+(R+Math.round(r(5)))*N;
 seen[seed]=1;q[tail++]=seed;
 while(start<tail){
  let i=q[start++];
  for(let k=0;k<8;k++){
    let j=i+dirs[k];if(seen[j]||!(back?A[j]&(1<<(k^2)):A[i]&(1<<k))) continue;
    seen[j]=1;q[tail++]=j;
  }
 }
 let gaps=[],outside=0,alpine=0;
 for(let i=0;i<A.length;i++){
   let x=i%N-R,y=Math.floor(i/N)-R;
   if(Math.hypot(x,y)<89||!A[i])continue;
   if(seen[i]){alpine++;continue}
   if(gaps.length<12)gaps.push([x,y,A[i]]);outside++;
 }
 assert(alpine>460000);assert.equal(outside,0,JSON.stringify(gaps));console.log("PASS",back?"return":"outbound",alpine,"connected hillside nodes");
}
const routes=[[121,120],[-121,121],[-122,-120],[122,-119],[397,35],[96,383],[-298,237],[-116,-375],[180,80],[220,90],[233,5],[0,-280],[0,310],[-280,0],[360,0],[105,267],[-221,83],[238,193],[-110,286],[126,-295]];
if(process.env.CONCA)routes.push([-34,143],[-61,228],[-184,328],[-124,346],[20,-231]);
let steps=0;
for(const lead of [0,1])for(const end of routes){
 w.preset(1);if(lead)w.step(0,0,2,0,1);
 const k=4+6*lead,home=[r(k),r(k+1)];
 for(const [x,y] of [end,home]){
   nav.go(x,y);let n=0;
   assert(nav.path.length>0);
   while(nav.goal&&n++<10000){
     const a=nav.drive(.05);
     assert.notEqual(a,'blocked',JSON.stringify({lead,end,x,y,at:[r(k),r(k+1)]}));
     if(a)w.step(a[0],a[1],+a[2],.05,1);
     for(const j of [4,10]){
       const u=r(j),v=r(j+1);
       assert(w.rockDistance(u,v)>=1.1399);
       if(Math.max(Math.abs(u),Math.abs(v))>125){
         const ground=w.height(u,v);
         if(r(j+5))assert(ground<r(j+2)&&r(j+2)<0);
         else assert(Math.abs(ground-r(j+2))<.0002);
       }
     }
     steps++;
   }
   assert(!nav.goal&&Math.hypot(r(k)-x,r(k+1)-y)<.35,[lead,x,y,r(k),r(k+1)]);
   for(let f=0;f<300&&Math.hypot(r(4)-r(10),r(5)-r(11))>=4;f++)w.step(0,0,0,.05,1);
   assert(Math.hypot(r(4)-r(10),r(5)-r(11))<4,[lead,end,x,y,r(4),r(5),r(10),r(11)]);
 }
}
console.log('PASS',routes.length*4,'mountain journeys, outbound and return, both leaders,',steps,'steps');
