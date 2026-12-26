import assert from 'node:assert/strict';
import {roomDepth,worldPanel} from '../docs/occlusione.js';
import {herb,levels,drawableFaces} from '../docs/corolle.js';
import {walls} from '../docs/pareti.js';
import {quality,pacedQuality} from '../docs/lod.js';
import {meter} from '../docs/fluidita.js';

const room=roomDepth(),eye=[0,0,1.5, 0,1,0, 1,0,0, 0,0,1];
const h={x:0,y:2,z:0,s:1},view={visible:()=>true};
const wall={h,amount:1,batches:[{base:[0,0,0],box:{x:0,y:1,z:0,h:2,r:3}}],
  panels:[worldPanel(h,[0,1,0,-3,3,-2,5])]};
const update=()=>room(eye,1,1,[wall],view);
const behind=update();
assert.equal(behind(0,6,1.5,.1,.1),true);
assert.equal(behind(0,1,1.5,.1,.1),false);
assert.equal(behind(0,6,1.5,.1,.1,0,-5,0),false);
assert.equal(behind(0,6,1.5,.1,.1,0,1,0),true);
wall.panels=[[0,1,2,-3,-.4,-2,5],[0,1,2,.4,3,-2,5]];
assert.equal(update()(0,6,1.5,.1,.1),false);
assert.equal(update()(2.5,6,1.5,.1,.1),true);
assert.equal(update()(2.5,6,1.5,.1,.1,-2,0,0),false);
wall.amount=.999;
assert.equal(update(),null);
wall.amount=1;
assert.equal(room(eye,1,1,[wall],{visible:()=>false}),null);
assert.equal(behind(0,6,1.5,.1,.1),false);
assert.equal(Object.keys(walls).length,8);
for(const [vb,ib,bounds,panels] of Object.values(walls)){
  assert.ok(vb&&ib&&panels.length&&panels.length<=96);
  for(const [i,axis,p,x,X,y,Y] of panels)assert.ok(bounds[i]&&[0,1,2].includes(axis)&&Number.isFinite(p)&&x<X&&y<Y);
}
console.log('PASS opaque wall, open door, shadow sweep, fade, visibility and eight room tables');

const tri={indices:new Uint16Array([0,1,2]),vertices:new Float32Array(39),target:new Float32Array(39)};
tri.vertices[26]=tri.target[26]=1;
tri.vertices[16]=.5;
assert.equal(drawableFaces(tri).length,0);
tri.target[13]=.1;
assert.equal(drawableFaces(tri).length,3);
tri.target[13]=0;tri.vertices[25]=1;
assert.equal(drawableFaces(tri).length,3);
let removed=0;
for(let id=20;id<40;id++)for(const mesh of levels(herb(id))){
  const keep=drawableFaces(mesh);
  assert.ok(keep.length>0&&keep.length%3===0);
  removed+=(mesh.indices.length-keep.length)/3;
}
assert.ok(removed>0);
console.log('PASS bend joints and parent shapes, removed',removed,'collapsed faces across 60 flower meshes');

function resizeTrace(gpu,fps){
  const before=quality(),after=pacedQuality();
  let a=1,b=1,oldN=0,newN=0;
  before.reset(1);after.reset(1);
  for(let i=0;i<fps*14;i++){
    const now=i*1000/fps;
    if(i%Math.ceil(fps/2)===0)for(const m of [before,after])m.sample(1000/fps,fps,gpu);
    const x=before.next(a,now,false,false),y=after.next(b,now,false,false);
    if(a!==x)oldN++;
    if(b!==y)newN++;
    assert.ok(y>=x);
    if(!gpu)assert.equal(x,y);
    a=x;b=y;
  }
  assert.equal(a,b);
  return [oldN,newN];
}
const counts=resizeTrace(true,25);
assert.ok(counts[0]>counts[1]);
assert.deepEqual(resizeTrace(true,60),[0,0]);
assert.deepEqual(resizeTrace(true,30),[0,0]);
resizeTrace(false,20);
console.log('PASS WebGL resizes on a 25 Hz trace',counts,'and unchanged software controller');

const oldDoc=globalThis.document;
let label,active=false,total=0;
try{
  globalThis.document={createElement:()=>({setAttribute(){},append(...parts){this.parts=parts}}),
    body:{append(v){label=v}}};
  const timer={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
    getExtension:()=>({TIME_ELAPSED_EXT:3,GPU_DISJOINT_EXT:4}),
    createQuery:()=>({}),deleteQuery(){},
    beginQuery(){assert.ok(!active);active=true;total++},
    endQuery(){assert.ok(active);active=false},
    getParameter:()=>false,getQueryParameter:(q,p)=>p===1?true:2e6
  };
  const display=meter(true);
  for(const mode of ['all','dry','missing','cpu']){
    display.connect(mode==='cpu'?null:mode==='missing'?{getExtension:()=>null}:timer,mode==='cpu'?'CPU':'WebGL 2');
    for(let i=0;i<100;i++){
      const now=1000+i*1000/60;
      display.begin(now,!!i);
      if(mode!=='cpu')for(let k=0;k<5;k++)if(k!==1||mode!=='dry')display.stage(k);
      display.end(now,performance.now()-4,390,760);
      assert.ok(!active);
    }
    const detail=label.parts[2].textContent;
    if(mode==='all')assert.match(detail,/Ombre 2,0 · Riflesso 2,0 · Scena 2,0 · Filtro 2,0 ms/);
    if(mode==='dry')assert.match(detail,/Riflesso –/);
    if(mode==='missing')assert.match(detail,/^Invio CPU · Ombre .*Riflesso .*Scena .*Filtro /);
    if(mode==='cpu')assert.equal(detail,'');
  }
  assert.ok(total>100);
}finally{
  if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;
}
console.log('PASS asynchronous GPU time, frame / pass alternation, missing reflection, CPU fallback');
