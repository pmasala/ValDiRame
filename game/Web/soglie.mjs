import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {arrive,stops} from '../docs/visita.js';
import {buildings,stream,fit} from '../docs/stanze.js';
import {loadVillage} from '../docs/paese.js';
const asset=file=>readFileSync(new URL('../docs/'+file,import.meta.url));
const w=new WebAssembly.Instance(new WebAssembly.Module(asset('ford.wasm'))).exports;
w._initialize();w.reset();w.prepare();
await loadVillage(w,()=>gunzipSync(asset('paese.vdr')));
const r=w.readState;
const wait=()=>{for(let j=0;j<90;j++)w.step(0,0,0,1/60,1)};
for(let dog=0;dog<6;dog++){
  w.chooseDog(dog);
  for(const {id} of stops){
    arrive(w,id);
    assert.ok(w.room(0)>=2&&w.room(1)>=2,'Ingresso '+id);
    const k=r(78);
    assert.ok(k>=0);
    const initial=w.fitting(k);
    assert.equal(w.interact(),k+1,'Soglia ingombra, casa '+id);
    wait();
    assert.equal(w.fitting(k),1-initial);
    assert.equal(w.interact(),k+1);
    wait();
    assert.equal(w.fitting(k),initial);
  }
}
console.log('PASS 108 interior starts, companion present, nearest fitting opens and closes');
const io={
  async read(id){
    const b=gunzipSync(asset('soglie/'+id+'.bin'));
    return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  },
  async jpg(key){
    const jpg=asset('soglie/'+key+'.jpg');assert.equal(jpg.readUInt16BE(),0xffd8);
    return key;
  }
};
let total=0,panes=0;
const dispose=()=>{};
const rooms=stream(w,io,k=>k,m=>m,dispose);
for(const [i,h] of buildings.entries()){
  arrive(w,h.id);await rooms.update();
  assert.equal(rooms.live(),i);
  const {d,geo,maps}=rooms.model();
  assert.ok(d.story.name&&d.story.text);
  assert.ok(geo.length<=16*1024*1024);
  if(h.id!==2)assert.equal(geo.length,d.vertexBytes+d.indexBytes+4*d.probes.size.reduce((a,b)=>a*b,1));
  assert.ok(d.chunks.some(g=>g.kind===5));
  for(const g of d.chunks){
    assert.ok(g.n<=49152&&g.count%3===0&&g.kind>=0);
    if(g.tex)assert.ok(maps.has(g.tex));
    if(g.angle)assert.ok(d.openings[g.op]);
    if(g.kind===5)panes++;
    const indices=new Uint32Array(geo.buffer,geo.byteOffset+d.vertexBytes+g.offset,g.count);
    assert.ok(indices.every(j=>j>=g.first&&j<g.first+g.n));
  }
  fit(w,d);
  for(const [j,o] of d.openings.entries()){
    if(h.id!==2)assert.ok(d.chunks.some(g=>g.op===j&&g.angle),'Infisso '+o.id);
    assert.ok(o.index>=0&&o.index<98);total++;
  }
}
assert.equal(total,96); // The cottage's two doors remain in House/Rooms.h.
assert.ok(panes>=81);
console.log('PASS 96 linked fittings plus two original river doors, all eight model and UV buffers');
let release,role=0;
const delayed={...io,read:async(id)=>{if(id===1)await new Promise(r=>release=r);return io.read(id)}};
const sim={readState:k=>k===2?role:[0,0,0,0,buildings[0].x,buildings[0].y,0,0,0,0,buildings[1].x,buildings[1].y][k]};
const selected=stream(sim,delayed,k=>k,m=>m,dispose);
const old=selected.update();
role=1;await selected.update();assert.equal(selected.live(),1);
release();await old;assert.equal(selected.live(),1);
console.log('PASS late transfers cannot replace the controlled companion’s current house');
