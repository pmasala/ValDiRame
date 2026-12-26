import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const wasm=readFileSync(new URL('../docs/ford.wasm',import.meta.url));
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
w._initialize();
w.reset();
w.prepare();
const read=w.readState, memory=w.memory.buffer;
const count=w.cottageMesh();
assert.ok(count>0 && count<65536);
function move(u,v,n,flag=0){
  for(let j=0;j<n;j++)w.step(-u,v,j?0:flag,1/60,1);
}
function idle(n=45,flag=0){move(0,0,n,flag)}
// Walk in local coordinates. Only use controls available to the player.
function go(u,v){
  for(let j=0;j<240;j++){
    const dx=u+49+read(4),dy=v+22-read(5),l=Math.hypot(dx,dy);
    if(l<.047)break;
    move(dx/Math.max(l,.4),dy/Math.max(l,.4),1);
  }
  idle(20);
  assert.ok(Math.hypot(u+49+read(4),v+22-read(5))<.1,
    'Unreachable '+[u,v]+' from '+[-49-read(4),read(5)-22]);
}
function use(i,to){
  assert.equal(read(78),i,'nearest fitting at '+[-49-read(4),read(5)-22]);
  assert.equal(w.interact(),i+1);
  idle(9);
  assert.ok(w.fitting(i)>0 && w.fitting(i)<1);
  idle();
  assert.equal(w.fitting(i),to);
}
const windows=new Set();
function pane(i,u,v){
  go(u,v);
  const closed=read(80);
  use(i,1);
  assert.ok(read(80)>closed);
  use(i,0);
  assert.equal(read(80),closed);
  windows.add(i);
}

w.preset(7);
move(0,1,845);
idle(30);
assert.equal(w.room(0),1);
assert.ok(read(5)<22);
use(0,1);
go(0,2.4);
idle(60);
assert.deepEqual([w.room(0),w.room(1)],[2,2]);
use(0,0);
go(0,1.1);go(1.7,.76);go(3,.8);go(3,4);
go(1.6,4);go(.6,3);go(-2,2.7);
idle(200,8);
assert.deepEqual([w.room(0),w.room(1)],[5,5]);
go(1.3,3);go(1.83,4);go(3,4);go(3,.75);go(.19,.75);go(0,2);
idle(120,8);
assert.deepEqual([w.room(0),w.room(1)],[2,2]);
go(-2,2);go(-2,4);idle(90);
assert.equal(w.room(0),3);
assert.equal(w.interact(),-1,'dog in the bedroom doorway');
go(-2,2);go(0,2);go(0,1.3);
use(0,1);
go(0,-4);idle(140,8);
assert.ok([0,1].every(i=>w.room(i)<2));
console.log('PASS bridge, closed door, entry, loft, recall, bedroom, dog in doorway and exit');

w.preset(8);
idle(1,4);
go(0,-1);
use(0,1);
go(0,0);
assert.equal(w.interact(),-1,'walker on the threshold');
go(0,2);
go(-2,2);
use(1,0);
move(0,1,60);
assert.equal(w.room(0),2);
go(-2,2);
use(1,1);
go(0,2);
pane(9,0,3.98);
go(0,.8);go(3,.8);go(3,4);
pane(11,3.55,3.82);
go(1.7,4);go(.6,3);
pane(10,-3.3,2.65);
w.preset(8);
idle(1,4);
go(0,-4);go(-2.57,-4);
pane(2,-2.57,-.7);
go(-2.57,-4);go(-4.9,-4);
pane(4,-4.9,1.36);
pane(5,-4.9,4);
go(-4.9,6.1);
pane(8,-1.85,6.1);
go(4.9,6.1);
pane(7,4.9,4.05);
pane(6,4.9,1.36);
go(4.9,-4);go(2.57,-4);
pane(3,2.57,-.7);
assert.equal(windows.size,10);
idle(1,2);
assert.equal(w.interact(),0,'dog cannot open a window');
w.preset(9);
for(let i=0;i<12;i++)assert.equal(w.fitting(i),Number(i===1));
assert.equal(w.memory.buffer,memory);
console.log('PASS 2 doors, 10 windows, aperture gain, reset and static cottage vertices',count);
