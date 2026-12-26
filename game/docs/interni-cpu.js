import {frustum} from './visibilita.js?v=23';
import {stream,fit} from './stanze.js?v=20';
// Draw after the valley on the very same reciprocal depth and colour buffers.
// Characters, moving doors, plants and the exterior remain visible through gaps.
export function software(w,io){
  let base=0,args,cacheKey,pose,when;
  function material(key,{x,y,pixels}){
    if(!base){
      base=w.roomStorage();
      if(!base)throw Error('Memoria per la stanza esaurita');
      args=new Float32Array(w.memory.buffer,w.roomUniforms(),96);
    }
    const index=Number(key[0])*4+Number(key[2]);
    if(x!==512||y!==512||index>=12)throw Error('Materiale non valido '+key);
    new Uint8Array(w.memory.buffer,w.roomTile(index),512*512*4).set(pixels);
    return index;
  }
  function build({id,h,d,geo,maps}){
    if(!base||geo.length>16*1024*1024)throw Error('Modello non valido');
    for(const g of d.chunks)g.tile=maps.get(g.tex)??-1;
    return {id,h,d,geo};
  }
  let resident,previousEye;
  const rooms=stream(w,io,material,build,m=>{
    if(resident===m)resident=null;
    pose=null;
  },512);
  const view=frustum();
  function frame(...params){
    const read=w.readState,who=read(2),actor=4+6*who,now=read(0);
    // Software computes the actual eye inside frame(). Use its last position
    // as a preload hint only when still following the same character.
    const continuous=previousEye&&Math.hypot(previousEye.x-read(actor),previousEye.y-read(actor+1))<4;
    rooms.step(params[5],continuous?previousEye.point:null);
    const model=rooms.model(),list=rooms.visible;
    if(!list.length){
      pose=null;w.roomMask(0);
      const ptr=w.frame(...params);
      if(ptr)previousEye={point:new Float32Array(w.memory.buffer,w.sceneData(),2).slice(),x:read(actor),y:read(actor+1)};
      return ptr;
    }
    const valid=model?.amount===1&&w.room(who)>=2&&params[0]*params[1]<=1160000&&read(52)!==6&&!read(88);
    const keyFrame=valid?[...params.slice(0,5),who,read(actor),read(actor+1),read(actor+2),
      read(69),read(70),Math.floor(read(1)*30),read(86),
      ...Array.from({length:12},(_,i)=>w.fitting(i)),...list.map(m=>m.id+'@'+m.amount)].join('|'):null;
    let hearth=true;
    const finish=save=>{
      w.roomActors(+save);
      if(hearth&&model?.amount&&resident===model){
        const {fire}=model.d,angle=fire.dir*Math.PI*.5;
        w.roomFinish(fire.size,Math.sin(angle),-Math.cos(angle));
      }
    };
    if(valid&&pose===keyFrame&&now>=when){
      const refresh=model.d.openings.some(o=>o.t>0&&o.id[0]==='F')?.16:1.2;
      if(now-when<refresh){
        const ptr=w.roomRestore();
        if(ptr){finish(false);return ptr}
      }
    }
    pose=keyFrame;when=now;
    w.roomMask(list.reduce((mask,m)=>mask|(1<<m.h.id),0));
    const ptr=w.frame(...params);
    if(!ptr){w.roomMask(0);return ptr}
    const scene=new Float32Array(w.memory.buffer,w.sceneData(),24);
    previousEye={point:scene.slice(0,2),x:read(actor),y:read(actor+1)};
    const f=2*read(83);view.set(scene,f/params[0],f/params[1]);
    // Composite the more distant facades first. All share the same scratch
    // buffer and a single final character pass. Leave the local hearth last.
    const range=m=>m===model?-1:Math.hypot(m.h.x-scene[0],m.h.y-scene[1]);
    list.sort((a,b)=>range(b)-range(a));
    hearth=false;
    for(const m of list){
      if(!view.visible(m.h.x,m.h.y,m.h.z+3.4,10,9))continue;
      draw(m,scene);hearth=m===model;
    }
    finish(valid);
    return ptr;
  }
  function draw(model,scene){
    const {d,h,geo,amount}=model;
    if(resident!==model){
      new Uint8Array(w.memory.buffer,base,geo.length).set(geo);
      resident=model;cacheKey=null;
    }
    fit(w,d);
    const hinges=d.openings.map(o=>o.t);
    if(h.id===2)hinges.push(w.fitting(0),w.fitting(1));
    const time=scene[17],day=scene[15];
    args.fill(0);
    for(let i=0;i<12;i+=3){
      args[i]=-h.s*(scene[i]-(i?0:h.x));
      args[i+1]=h.s*(scene[i+1]-(i?0:h.y));
      args[i+2]=scene[i+2]-(i?0:h.z);
    }
    args.set([...d.fire.center,day,time,1,1,0,0,0,Math.sin(time*7.7)],12);
    args.set(d.lights.slice(0,9).flat(),24);
    let i=60;
    for(const o of d.openings){
      const k=(o.id[0]==='F'?.673:0)+o.t*.35;
      if(k>0&&i<96){args.set([...o.center,Math.min(1.7,o.width*o.height)*k],i);i+=4}
    }
    const key=Math.floor(day*64)+'/'+hinges.join('/');
    const reuse=key===cacheKey;
    cacheKey=key;
    w.roomBegin();
    const blending=amount<1&&w.roomDistant(h.id);
    for(const g of d.chunks){
      const o=d.openings[g.op],r=g.angle?o.t*g.angle:0;
      args[23]=+(reuse&&!g.curtain&&!g.angle);
      args[21]=g.curtain?o.center[2]+o.height*.5:0;
      const wind=g.curtain?o.t*.067*Math.sin(time*3.1+o.center[1]):0;
      w.roomPart(g.first*40,g.n,d.vertexBytes+g.offset,g.count,g.kind,g.tile,...g.base,Math.cos(r),Math.sin(r),0,wind);
    }
    if(blending)w.roomBlend(amount);
  }
  return {frame,lod:rooms.lod,detail:rooms.update,activeRoom:rooms.live,status:rooms.status,story:rooms.story};
}
