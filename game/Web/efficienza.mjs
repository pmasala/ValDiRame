import assert from 'node:assert/strict';
import {model,indexedTree} from '../docs/rami.js';
import {frustum} from '../docs/visibilita.js';
import {riverWindow,shadowVolume} from '../docs/luce-visibile.js';

let old=0,shared=0;
for(let i=0;i<30;i++){
  const mesh=model(i%10,Math.floor(i/10));
  const {vertices,indices}=indexedTree(mesh);
  const expanded=new Float32Array(mesh.length);
  for(let n=0;n<indices.length;n++){
    const start=indices[n]*10;
    expanded.set(vertices.subarray(start,start+10),n*10);
  }
  assert.ok(Buffer.from(expanded.buffer).equals(Buffer.from(mesh.buffer)),'tree attributes and triangle order');
  old+=mesh.length/10;
  shared+=vertices.length/10;
}
assert.ok(shared<old);
console.log('PASS bitwise identical tree triangles, shared vertices',shared,'of',old);

const main=frustum(),mirror=frustum(),land=new Float32Array(251*251*9);
const scene=[0,0,2,0,1,0,1,0,0,0,0,1,1,0,.4];
main.set(scene,1,1);
mirror.set(scene,1,1,[-.5,.5,-1,0]);
land.fill(1);
assert.equal(riverWindow(land)(main,scene,500,500,250,0),null);
for(let j=128;j<=140;j++)land[(125*251+j)*9+2]=-1;
const window=riverWindow(land)(main,scene,500,500,250,0);
assert.ok(window[0]<0&&window[1]>0&&window[2]<-.2&&window[3]>-.2);
const light=shadowVolume(main,mirror,land);
light.set(scene,[0,8,2],true);
assert.equal(main.visible(15,8,6,.1,.1),false);
assert.ok(light.casts(15,8,6,.1,.1,scene),'off-screen tree casts onto visible terrain');
assert.ok(!light.casts(-15,8,6,.1,.1,scene),'shadow extends away from view');
for(const a of [-.9,-.35,0,.6,.87])for(const b of [-.6,.6])for(const c of [.15,.45,.9]){
  scene.splice(12,3,a,b,c);
  light.set(scene,[0,8,2],true);
  for(let height=0;height<8;height+=.5)for(let x=-7;x<=7;x++){
    const s=height/Math.max(.27,c);
    assert.ok(light.casts(x+a*s,8+b*s,height,.1,.1,scene),'visible shadow receiver');
  }
}
console.log('PASS river bounds and off-screen shadows through low and high sun');
