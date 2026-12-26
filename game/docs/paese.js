import {streamPace} from './engine3d/pacing.js';
import {sizes} from './ingombri62.js';
import {depthTiles,opaquePanels} from './engine3d/occlusion.js';
import {villageStream} from './quartieri62.js';
import {compactFaces,submitRuns,pageTree,submitTree} from './engine3d/residency.js';
import {fade} from './lod.js?v=20';
import {houses as existing} from './case.js';
import {sets} from './libro.js';
const houses=existing.concat(sets);
export async function fetchVillage(){
    const r=await fetch('./paese.vdr?v=28');
    if(!r.ok)throw Error('Modelli del borgo non disponibili');
    const stream=r.body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function loadVillage(w,read=fetchVillage){
  const bytes=await read();
  if(bytes.byteLength!==w.villageSize())throw Error('Geometria del borgo incompleta');
  new Uint8Array(w.memory.buffer,w.villageData(),bytes.length).set(bytes);
  w.villageLoaded();
}

// Upload in bounded batches through the existing WASM scratch buffer. Doors
// have their own VBO. Never invalidate the static scenery to animate one leaf.
export function district(gl,w,geometry){
  const stream=villageStream(w),depth=depthTiles(32,24);
  let occluded=null,work=null,scratch=new Float32Array(0);
  const pace=streamPace();
  let assembling=false;
  const blocks=houses.map(()=>[]);
  const revisions=houses.map(()=>-1);
  const preload=[164,63,38,26,164];
  const stats={settled:false,finishes:0,pacing:pace.state,staging:0,copies:0,blocked:0,depth:depth.stats,network:stream?.stats,backlog:0,chunk:0,resident:0,expanded:0,peak:0,evictions:0,uploads:0,pages:0,visible:0,draws:0};
  function dispose(slot){
    if(!slot)return;
    if(slot.count){
      gl.deleteVertexArray(slot.vao);gl.deleteBuffer(slot.buffer);
      if(slot.element)gl.deleteBuffer(slot.element);
      stats.resident-=slot.bytes;stats.expanded-=slot.count*24;stats.evictions++;
    }
  }
  function release(i,k){
    dispose(blocks[i][k]);blocks[i][k]=null;
  }
  function upload(i,k){
    const slots=blocks[i],count=3*w.district(i,k,0);
    if(!count){release(i,k);slots[k]={count:0};return;}
    const source=new Float32Array(count*6);
    for(let n=0;n<count;){
      const size=w.district(i,k,1+n/3);
      if(!size||n+size>count)throw Error('Geometria del borgo non valida');
      source.set(new Float32Array(w.memory.buffer,w.triangles(),size*6),6*n);
      n+=size;
    }
    stats.uploads++;
    // Moving leaves retain their own fixed-size buffer and never cause a
    // rebuild of the many thousands of stationary faces around them.
    if(k===4&&slots[k]?.count===count){
      gl.bindBuffer(gl.ARRAY_BUFFER,slots[k].buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,source);
      return;
    }
    release(i,k);
    slots[k]=store(source,k);
  }
  function store(source,k){
    const count=source.length/6;
    let slot;
    if(k===4)slot={...geometry(source,24),bytes:source.byteLength,count};
    else{
      const data=compactFaces(source);
      const element=gl.createBuffer(),mesh=geometry(data.vertices,24);
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
      const unit=data.indices.BYTES_PER_ELEMENT;
      slot={...mesh,element,tree:pageTree(data.pages),panels:k===0?opaquePanels(source):null,pages:data.pages,unit,type:unit===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,
        count,bytes:data.vertices.byteLength+data.indices.byteLength};
    }

    stats.resident+=slot.bytes;stats.expanded+=count*24;
    stats.peak=Math.max(stats.peak,stats.resident);return slot;
  }
  let lens=1;
  // Prepare batches with the same eye used by the passes. Register moving
  // shutters per house, even after a camera cut from outside streaming range.
  // Split optional tiers into 8-page slices. One slice per rendered frame.
  // Never publish half a tier or extract positions from stale staging memory.
  function advance(q){
    if(!work){
      const {i,k,key}=q,total=w.district(i,k,0);
      if(!total){blocks[i][k]={count:0};return}
      const vertices=sizes[key],unit=vertices<=65535?2:4,count=total*3;
      if(!vertices)throw Error('Dimensione edificio assente');
      const slab=geometry(vertices*24,24),element=gl.createBuffer();
      gl.bindVertexArray(slab.vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,count*unit,gl.DYNAMIC_DRAW);
      const bytes=vertices*24+count*unit;
      stats.resident+=bytes;stats.expanded+=count*24;
      stats.peak=Math.max(stats.peak,stats.resident);
      work={...slab,i,k,key,total,cursor:0,raw:null,base:0,pages:[],element,count,unit,bytes,
        type:unit===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT};
    }
    const job=work;
    if(!job.raw){
      const count=w.district(job.i,job.k,1+job.cursor);
      if(!count||count%3||job.cursor+count/3>job.total)throw Error('Blocco incompleto');
      // Scratch is private until this upload finishes. Reuse its capacity
      // between tiers and buildings instead of allocating megabyte copies.
      if(scratch.length<count*6){scratch=new Float32Array(count*6);stats.copies++;stats.staging=scratch.byteLength}
      job.raw=scratch.subarray(0,count*6);
      job.raw.set(new Float32Array(w.memory.buffer,w.triangles(),count*6));
      job.offset=0;
    }
    const piece=job.raw.subarray(job.offset,job.offset+3072*18);
    const data=compactFaces(piece),at=job.cursor*3;
    const idx=job.unit===2?data.indices:new Uint32Array(data.indices.length);
    for(let i=0;i<idx.length;i++)idx[i]=job.base+data.indices[i];
    gl.bindVertexArray(job.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,job.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,job.base*24,data.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,job.element);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,job.unit*at,idx);
    for(const page of data.pages){page.from+=at;page.end+=at;job.pages.push(page)}
    job.base+=data.vertices.length/6;stats.uploads++;
    job.offset+=piece.length;stats.chunk=piece.length/18;job.cursor+=stats.chunk;
    if(job.offset===job.raw.length)job.raw=null;
    if(job.cursor===job.total){
      if(job.base!==sizes[job.key])throw Error('Dimensione edificio incoerente');
      job.tree=pageTree(job.pages);job.blend=0;
      blocks[job.i][job.k]=job;assembling=true;
      work=null;
    }
  }
  function update(eye,focal=640,dt=1/60,view){
    lens=Math.max(1,Math.min(1.38,Math.sqrt(focal/640)));
    stats.pages=stats.visible=stats.draws=stats.blocked=stats.chunk=0;
    occluded=null;
    const revision=w.readState(86),queue=[];
    let fading=false;stats.settled=false;
    if(stream)pace.update(eye[0],eye[1],dt);
    houses.forEach((h,i)=>{
      const d=Math.hypot(eye[0]-h.x,eye[1]-h.y);
      const lead=stream?Math.hypot(eye[0]+pace.state.dx-h.x,eye[1]+pace.state.dy-h.y):d;
      for(const [k,reach] of preload.entries()){
        const detail=k>0&&k<4,gate=detail?reach*lens:reach;
        const slot=blocks[i][k];
        if(slot?.blend!==undefined)slot.blend=Math.min(1,slot.blend+Math.min(.06,dt)/.32);
        if(slot?.blend<1)fading=true;
        const key=i+'-'+k;
        // A short reversal may leave the prefetch band. Keep an existing
        // request through the same hysteresis as an already resident page.
        const hold=stream&&detail&&stream.inFlight(key)&&d<gate+Math.max(7,gate*.13);
        const upcoming=stream&&detail&&lead<gate;
        if((d<gate||hold||upcoming)&&(!slot||(k===4&&revisions[i]!==revision))){
          if(stream&&detail){
            const seen=!view||view.visible(h.x,h.y,h.z+3.4,h.reach||10,13);
            queue.push({key,i,k,priority:(.3*d+.7*lead)/gate+.14*k+(seen?0:.65)+(d>=gate?.15:0)});
          }else upload(i,k);
        }
        if(d>gate+Math.max(7,gate*.13))release(i,k);
      }
      if(d<preload[4])revisions[i]=revision;
    });
    if(!stream)return;
    if(work&&!queue.some(q=>q.key===work.key)){
      if(Math.hypot(eye[0]-houses[work.i].x,eye[1]-houses[work.i].y)>preload[work.k]*lens+7){
        dispose(work);work=null;
      }
    }
    queue.sort((a,b)=>a.priority-b.priority);stats.backlog=queue.length;
    stream.schedule(queue);
    const next=work||queue.find(q=>stream.ready(q.key)&&(q.k===1||blocks[q.i][q.k-1]));
    if(pace.allow(!!next))advance(next);
    // Retire one stale accumulation only when the entire batch has
    // finished blending, never at each transfer or while moving a door.
    if(assembling&&!fading&&!work&&!queue.length){
      stats.settled=true;stats.finishes++;assembling=false;
    }
  }
  // Restrict exterior blockers to fully opaque shells that will be drawn
  // with the exact current camera. Open doors never contribute depth.
  function prepare(view,eye,sx,sy,detailed){
    const candidates=[];
    houses.forEach(({x,y,z,reach=10},i)=>{
      if((i<7&&detailed.has(i))||!view.visible(x,y,z+3.4,reach,reach+3))return;
      const shell=blocks[i][0],d=Math.hypot(x-eye[0],y-eye[1]);
      if(!shell?.panels||d>24)return;
      for(const panel of shell.panels){
        const p=shell.pages[panel.page];
        if(view.visible(p.x,p.y,p.z,p.r,p.h))candidates.push({score:panel.area/(d*d+1),panel});
      }
    });
    candidates.sort((a,b)=>b.score-a.score);
    occluded=depth(eye,sx,sy,paint=>{
      for(let j=0;j<Math.min(28,candidates.length);j++)paint(...candidates[j].panel.args);
    });
  }
  function draw(surface,view,eye,pass,included){
    houses.forEach(({x,y,z,fire,reach=10},i)=>{
      if(pass===0&&!included(i))return;
      const d=Math.hypot(x-eye[0],y-eye[1]);
      if(d>148||(pass===2?d>76:!view.visible(x,y,z+3.4,reach,reach+3)))return;
      if(pass===2&&view.casts&&!view.casts(x,y,z+3.4,reach,reach+3,eye))return;
      if(pass===1&&view.mirror&&!view.mirror.visible(x,y,-z-3.4,10,9))return;
      const shell=pass===2?fade(60,76,d):fade(118,148,d);
      const bands=[shell,fade(41,56,d/lens),fade(22,33,d/lens),pass===0?fade(15,22,d/lens):0,shell];
      if(i>=existing.length){
        const {id,a,b,s}=houses[i];
        surface.send('uniform4f','lodge',x,y,s*b,a);
        surface.send('uniform1f','stove',[9,10,13,15,18].includes(id)?1:0);
      }
      surface.send('uniform3f','hearthPosition',...fire);
      blocks[i].forEach((slot,k)=>{
        if(!slot?.count||!bands[k])return;
        surface.send('uniform1f','coverage',bands[k]*(slot.blend??1));
        surface.send('uniform1i','material',i>=existing.length?(k===2||k===3?9:8):(k===2||k===3?7:6));
        gl.bindVertexArray(slot.vao);
        if(!slot.pages){gl.drawArrays(gl.TRIANGLES,0,slot.count);return;}
        const emit=(start,count)=>{
          gl.drawElements(gl.TRIANGLES,count,slot.type,start*slot.unit);
          if(pass===0)stats.draws++;
        };
        const accepted=pass===0?submitTree(slot.tree,view,occluded,emit,stats):submitRuns(slot.pages,view,pass,eye,emit);
        if(pass===0){stats.pages+=slot.pages.length;stats.visible+=accepted;}
      });
    });
    surface.send('uniform1f','coverage',1);
  }
  const hearths=sets.filter(h=>[9,10,13,15,18].includes(h.id));
  function stove(eye){
    for(const home of hearths){
      const f=home.fire;
      const d=Math.hypot(f[0]-eye[0],f[1]-eye[1],f[2]-eye[2]);
      if(d<9)return {home,power:fade(7.7,9,d)};
    }
  }
  return {update,draw,stove,stats,prepare};
}
