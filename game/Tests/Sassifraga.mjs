import {readFileSync} from 'node:fs';
import {fissurePlants} from '../docs/sassifraga.js';
import {frustum} from '../docs/visibilita.js';
import assert from 'node:assert/strict';
const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).instance.exports;
w._initialize();w.reset();w.prepare();w.chooseDog(0);
const noop=()=>{};
let positions=[],sizes=[],active;
const gl={createBuffer:()=>({}),bindBuffer:noop,bindVertexArray:vao=>{active=vao},enableVertexAttribArray:noop,vertexAttribPointer:noop,vertexAttribDivisor:noop,
  bufferData(t,bytes){sizes.push(bytes)},
  bufferSubData(t,o,v){
    active.count=v.length/6;
    assert.equal(o,0);
    assert(v.byteLength<=Math.min(...sizes));
    for(let i=0;i<v.length;i+=6){
      const [x,y,z,c,s,scale]=v.subarray(i,i+6);
      assert(Math.abs(w.height(x,y)-z)<.00015);
      assert(z>17.99&&z<94.01);
      assert(Math.abs(c*c+s*s-1)<.0001);
      assert(scale>=0&&scale<=1.36);
    }
    positions.push(...v)
  },
  drawArraysInstanced(mode,start,n,count){
    assert.equal(start,0);assert(count<=active.count);assert.equal(n%3,0);
  }
};
const draw=fissurePlants(gl,w,mesh=>{assert(mesh.every(Number.isFinite));return {vao:{}}});
const view=frustum();
function sample([id,yaw,p,z]){
 w.preset(id);for(let n=0;n<9;n++)w.step(0,0,0,1/30,1);
 w.sharedFrame(1024,576,yaw,p,z,0);
 const scene=new Float32Array(w.memory.buffer,w.sceneData(),24),f=w.readState(83);
 view.set(scene,2*f/1024,2*f/576);
 positions=[];draw(scene,view);
 assert(draw.stats.draws<=3);
 assert.equal(positions.length,6*draw.stats.instances);
 const last=draw.stats.uploads,draws=draw.stats.draws;
 draw(scene,view);assert.equal(last,draw.stats.uploads);assert.equal(draws,draw.stats.draws);
 return positions;
}
const views=[[73,-.95,-.15,8.5],[75,3.361,-.043,6.7],[76,4.908,-.043,6.7],[77,.063,-.043,6.7]];
const first=views.map(sample);
assert(first.every(v=>v.length>0));
for(const other of [[10,0,-.35,6.9],[74,3.54,-.407,8.5]])assert.equal(sample(other).length,0);
for(let i=0;i<views.length;i++)assert.deepEqual(sample(views[i]),first[i]);
console.log('PASS anchored ledge plants, stable return, altitude limits, up to three draws',first.map(v=>v.length/6));
