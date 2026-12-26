import {homeRange,houseWeight,houseLOD,approach,ease,fade} from './lod.js?v=20';
import {houses} from './case.js';
const red={id:2,name:'Casa rossa del guado',x:-49,y:22,z:3.5,s:1};
export const buildings=[...houses,red];
const path=f=>new URL('soglie/'+f,import.meta.url);
async function read(id,signal){
  const r=await fetch(path(id+'.bin'),{signal});
  if(!r.ok)throw Error('Modello '+id+' · '+r.status);
  const bytes=new Uint8Array(await r.arrayBuffer());
  // Some static servers already decode the archive during transfer.
  if(bytes[0]!==31||bytes[1]!==139)return bytes.buffer;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
async function jpg(key,size){
  const r=await fetch(path(key+'.jpg'));
  if(!r.ok)throw Error('Materiale '+key+' · '+r.status);
  const b=await createImageBitmap(await r.blob()),c=document.createElement('canvas');
  c.width=size||b.width;c.height=size||b.height;
  const g=c.getContext('2d');g.drawImage(b,0,0,c.width,c.height);b.close();
  const pixels=new Uint8Array(g.getImageData(0,0,c.width,c.height).data.buffer);
  const result={x:c.width,y:c.height,pixels};c.width=c.height=1;
  return result;
}
const net={read,jpg};
export function fit(w,d){
  for(const o of d.openings){
    const t=w.fitting(o.index);
    o.t=t*t*(3-2*t);
  }
}
// Share the same layout, hinges, distances and retry rules on CPU and GPU.
// A request can only publish its model if it still owns the latest ticket.
export function stream(w,io=net,material,build,dispose,size){
  const cache=new Map();
  const slots=buildings.map((h,id)=>({h,id,dist:Infinity,model:null,blend:0,attempt:0,retry:0}));
  let wanted=-1,oldX,oldY,drawn=false;
  const visible=[];
  function texture(key){
    if(!cache.has(key)){
      const task=io.jpg(key,size).then(image=>material(key,image)).catch(e=>{cache.delete(key);throw e});
      cache.set(key,task);
    }
    return cache.get(key);
  }
  async function load(id,signal){
    const home=buildings[id],raw=await io.read(home.id,signal);
    if(signal.aborted)return;
    const size=new DataView(raw).getUint32(0,true);
    const d=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size)));
    const geo=new Uint8Array(raw,size+4);
    if(d.id!==home.id||geo.length<d.vertexBytes+d.indexBytes||d.vertexBytes%40||d.indexBytes%12)throw Error('Dati interni non validi');
    const world=([x,y,z])=>[home.x-home.s*x,home.y+home.s*y,home.z+z];
    const h={...home,fire:world(d.fire.center)};
    const maps=new Map();
    const keys=new Set(d.chunks.map(g=>g.tex).filter(Boolean));
    await Promise.all([...keys].map(async key=>maps.set(key,await texture(key))));
    if(signal.aborted)return;
    d.openings.forEach((o,j)=>{o.world=world(o.center);o.index=d.offset+j});
    const slot=slots[id];
    slot.model=build({id,h,d,geo,world,maps});
    if(!drawn)slot.blend=houseWeight(slot.dist);
    slot.attempt=slot.retry=0;
  }
  function request(slot){
    if(slot.model||slot.job||performance.now()<slot.retry)return slot.job;
    const controller=slot.controller=new AbortController(),signal=controller.signal;
    slot.job=load(slot.id,signal).catch(e=>{
      if(signal.aborted)return;
      slot.retry=performance.now()+Math.min(30000,2000*2**slot.attempt++);
      console.warn('Dettaglio casa non disponibile',e);
      if(io!==net)throw e;
    }).finally(()=>{if(!signal.aborted)slot.job=slot.controller=null});
    return slot.job;
  }
  function drop(slot){
    slot.controller?.abort();
    if(slot.model)dispose(slot.model);
    slot.controller=slot.model=slot.job=null;
    slot.blend=slot.attempt=slot.retry=0;
  }
  function update(eye){
    const who=4+6*w.readState(2),x=w.readState(who),y=w.readState(who+1);
    const jump=oldX===undefined||Math.hypot(x-oldX,y-oldY)>4;
    oldX=x;oldY=y;
    wanted=houseLOD(buildings,x,y,wanted).owner;
    if(jump)drawn=false;
    for(const slot of slots){
      const h=slot.h;
      slot.range=Math.hypot(x-h.x,y-h.y);
      // A pulled-back camera can come close to another building. It may
      // raise detail, never lower what the person at the threshold needs.
      slot.dist=eye?Math.min(slot.range,Math.hypot(eye[0]-h.x,eye[1]-h.y)+4):slot.range;
      if(jump){
        if(slot.job&&slot.id!==wanted)drop(slot);
        slot.blend=slot.model?houseWeight(slot.dist):0;
      }
      if(slot.dist>homeRange.retain&&!slot.blend&&(slot.model||slot.job||slot.retry))drop(slot);
    }
    if(wanted>=0)return request(slots[wanted]);
  }
  function step(dt,eye){
    update(eye);
    drawn=true;
    visible.length=0;
    let pending=null,busy=false;
    for(const slot of slots){
      if(slot.job)busy=true;
      if(!slot.model){
        if(!slot.job&&slot.dist<homeRange.prepare&&slot.dist<(pending?.dist??Infinity)&&slot.retry<=performance.now())pending=slot;
        continue;
      }
      slot.blend=approach(slot.blend,houseWeight(slot.dist),dt);
      slot.model.amount=ease(slot.blend);
      if(slot.blend>0)visible.push(slot.model);
    }
    // Serialize background decodes. A newly selected doorway has priority.
    if(!busy&&pending)request(pending)?.catch(()=>{});
    return slots[wanted]?.model?.amount??0;
  }
  function status(){
    const slot=slots[wanted];
    if(!slot)return 'Soglie · Si attiva vicino alle case';
    return 'Soglie · '+(slot.model?slot.h.name:slot.retry?'Dettagli ridotti, nuovo tentativo in corso':'Caricamento di '+slot.h.name+'…');
  }
  const model=()=>slots[wanted]?.model;
  // House centres are at least 19 m apart. Extinguish the effect before a handover.
  const heat=()=>model()?model().amount*fade(6,9,slots[wanted].range):0;
  const lod=()=>visible.map(({h,amount})=>({id:h.id,amount}));
  return {update:()=>update(),step,lod,status,story:()=>model()?.d.story,live:()=>model()?.id,model,visible,heat};
}
