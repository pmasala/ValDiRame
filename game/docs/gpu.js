import {coverage} from './engine3d/coverage.js';
import {reliefMap,surfaceBudget} from './engine3d/relief.js';
import {atlas as gravelData} from './selce.js';
import {horizons} from './engine3d/horizon.js';
import {virtualMesh} from './engine3d/pages.js';
import * as subdivision from './engine3d/refine.js';
import {bankPass} from './argine.js';
import {historyState,presentGLSL} from './engine3d/history.js';
import {focusPlane} from './engine3d/optics.js';
import {createDevice} from './engine3d/device.js';
import {inMeadow} from './radura.js?v=44'
import {fissurePlants} from './sassifraga.js?v=36';
import {cliffMaterial,ridgeMaterial} from './calcare.js?v=36';
import {uploadCrowns,habit} from './chiome.js';
import {highlands,scree} from './valichi.js?v=59';
import {roomDepth} from './occlusione.js?v=23';
import {riverWindow,shadowVolume} from './luce-visibile.js?v=30';
import {undergrowth,meadowLife} from './sottobosco.js?v=32';
import {flowers} from './corolle.js?v=32';
import {interni} from './interni.js?v=23';
import {district} from './paese.js?v=28';
import {residentActors} from './engine3d/strips.js';
import {clusterGround} from './engine3d/patches.js'
import {frustum,grove} from './visibilita.js?v=32';
import {riverStones} from './riva.js?v=58';
import {treeDetail} from './rami.js?v=59';
import {pigment} from './pigmento.js';
import * as shader from './luce.js?v=60';
import {uploadSurvey,belvedere} from './conca.js?v=40';

// The WASM scene is authoritative for terrain, clock, poses and collisions.
// Keep static terrain on the device. Refresh plant buffers only on visibility changes.
export function createRenderer(gl,w,io,comparison=false,survey=null){
  const mem=w.memory.buffer;
  const floats=(ptr,n)=>new Float32Array(mem,ptr,n);
  const device=createDevice(gl,{
    reliefTex:4,elevationMap:9,horizonMap:9,historyTex:2,shadowTex:0,botany:1,mirrorTex:2,canvasTex:3,depthTex:4,bankTex:5,
    windTex:6,paperTex:7,ridgeTex:8,bendTex:9,ridgeStone:10,forestShade:11,
    mineral:12,beddingTex:13,calciteMap:14,breezeTex:15
  },8);
  const {texture,program,geometry}=device;
  const surfaces=program(shader.surfaceVertex,shader.surfaceFragment);
  const landscape=program(shader.surfaceVertex,shader.groundFragment);
  const reflected=program(shader.surfaceVertex,shader.reflectedFragment);
  const caster=program(shader.surfaceVertex,shader.depthFragment);
  const canopy=program(shader.plantVertex,shader.leafDepthFragment);
  const plants=program(shader.plantVertex,shader.plantFragment);
  const wood=program(shader.woodVertex,shader.woodFragment);
  const woodCast=program(shader.woodVertex,shader.woodDepth);
  const boughs=treeDetail(gl,w);
  const northShader=code=>survey?code.replace('#version 300 es','#version 300 es\n#define NORTH'):code;
  const sky=program(shader.screenVertex,northShader(shader.skyFragment));
  const water=program(shader.waterVertex,shader.waterFragment);
  const drizzle=program(shader.rainVertex,shader.rainFragment);
  const present=program(shader.screenVertex,presentGLSL);
  const history=historyState();
  let kernel=0;
  const lastHead=new Float32Array(3);
  let buffers=null,write=0,keyMap=null;
  function reset(){
    history.clear();
    keyMap?.dispose();keyMap=null;
    if(buffers)for(const b of buffers)b.dispose();
    buffers=null;
  }
  render.resetHistory=reset;
  const fullWash=program(shader.screenVertex,shader.washFragment);
  const trailWash=program(shader.screenVertex,shader.trailFragment);
  const cliffCast=program(shader.mountainCaster,shader.depthFragment);
  const hills=program(shader.alpineVertex,northShader(shader.groundFragment));
  const drawHills=highlands(gl,w,!!survey);
  const land=floats(w.groundBuffer(),251*251*9);
  // The last three floats are software projection scratch. Upload a
  // separate immutable mask, interpolated on the existing terrain grid.
  const coloured=land.slice();
  for(let n=0;n<coloured.length;n+=9)coloured[n+6]=w.grassy(land[n],land[n+1]);
  const nearBank=bankPass(gl,land);
  const lowPlants=program(shader.rootVertex,shader.rootFragment);
  const lowCast=program(shader.rootVertex,shader.solidFlowerDepth);
  const terrain=geometry(coloured,36);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,36,24);
  const view=frustum(),reflection=frustum(),ground=clusterGround(gl,coloured);
  const receiver=coverage(),clip=reflection.visible;
  reflection.visible=(x,y,z,r,h)=>clip(x,y,z,r,h)&&receiver.accepts(x,y,z,r,h);
  const depthMask=roomDepth(),river=riverWindow(land,w,receiver),light=shadowVolume(view,reflection,land);
  view.casts=light.casts;
  render.bank=nearBank.stats;render.ground=ground.stats;render.inspectGround=ground.inspect;
  const mesh=geometry(262144*24,24);
  const strips=residentActors(gl,mesh.buffer);
  render.strips=strips.stats;
  const plume=program(shader.smokeVertex,shader.smokeFragment);
  const town=district(gl,w,geometry),rooms=interni(gl,w,program,shader,io);
  const gardenSize=w.gardenMesh();
  const garden=geometry(floats(w.triangles(),gardenSize*6),24);
  const count=w.cottageMesh();
  if(!count)throw Error('Geometria della casa non disponibile');
  const cottage=geometry(floats(w.triangles(),count*6),24);
  const stones=riverStones(w,true);
  const outcrops=scree(gl,w,geometry);
  const herbs=fissurePlants(gl,w,geometry);
  const rosettes=program(shader.alpineFlowerVertex,shader.alpineFlowerFragment);
  const params=new URLSearchParams(globalThis.location?.search||'');
  const shore=virtualMesh(gl,geometry,stones.vertices,54,subdivision,
    params.get('compute')==='0'?null:globalThis.navigator?.gpu,undefined,ground.inspect().pages);
  render.pages=shore.stats;
  render.resident={buildings:town.stats,trees:boughs.stats,hills:drawHills.stats};
  render.computeReady=shore.ready;
  render.closePages=shore.close;
  const atlas=gl.createTexture(),array=gl.TEXTURE_2D_ARRAY;
  texture(1,array,atlas);
  gl.texImage3D(array,0,gl.RGBA8,512,512,50,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.texture(0),512*512*50*4));
  gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(array,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  uploadCrowns(gl,w,array);
  gl.generateMipmap(array);

  const groups=[[],[],[],[]],ids=[[],[],[],[]];
  const info=floats(w.plantInfo(),w.plantCount(1)*3);
  for(let layer=0;layer<=1;layer++){
    const n=w.plantCount(layer),p=w.plants(layer),buf=floats(p,n*7),ints=new Int32Array(mem,p,n*7);
    for(let i=0;i<n*7;i+=7){
      const k=ints[i+6];
      const group=!layer?0:k>=20?3:k<6?1:2;
      if(layer)ids[group].push(i/7);
      // Exact same variant as the close mesh, also for negative coordinates.
      const packed=layer?k:k+32*habit(buf[i],buf[i+1]);
      groups[group].push(...buf.subarray(i,i+6),packed);
    }
  }
  const groves=groups.slice(0,3).map((list,i)=>grove(gl,geometry,list,i,i?{info,ids:ids[i]}:null));
  // Switch only at existing batch boundaries. No new draws or changes
  // to colour order. A fade or a river clip needs the full mask.
  function flowerPrograms(reference){
    const fixed=shader.flowerVertex(false,reference),moving=shader.flowerVertex(true,reference);
    const solid=shader.flowerFragment(true);
    return [solid,shader.herbFragment,shader.solidFlowerDepth,shader.herbDepth].map(fragment=>
      [program(fixed,fragment),program(moving,fragment)]);
  }
  const petals=flowerPrograms(false),flowersNear=flowers(gl,w,info,true);
  // Only the explicit side-by-side test allocates reference shaders or VAOs.
  const referencePetals=comparison?flowerPrograms(true):null;
  const flowerColour=new Set([...petals.slice(0,2).flat(),...(referencePetals?.slice(0,2).flat()||[])]);
  const referenceFlowers=comparison?flowers(gl,w,info):null;
  const turf=program(shader.grassVertex,shader.grassFragment),lowGrass=undergrowth(gl,w);
  const life=program(shader.pollinatorVertex,shader.pollinatorFragment),flutter=meadowLife(gl,groups[3]);
  const homes=new Float32Array(24);
  for(let i=0;i<8;i++){
    const x=w.house(i,0),y=w.house(i,1);
    homes.set([x,y,w.height(x,y)],3*i);
  }
  const target=gl.TEXTURE_2D;
  // The first 256 rows hold the original tree addresses. Each remaining
  // row contains joint records for vegetation visible in at least one pass.
  const windProgram=program(shader.breezeVertex,shader.breezeFragment);
  const organProgram=program(shader.organVertex,shader.organFragment);
  const roots=[];
  const trees=w.plantCount(0),treeRoots=floats(w.plants(0),trees*7);
  for(let i=0;i<trees;i++)roots.push(treeRoots[i*7],treeRoots[i*7+1],i+w.plantCount(1),1);
  const rootCount=roots.length/4;
  if(comparison)for(let k=0;k<ids[3].length;k++)roots.push(groups[3][k*7],groups[3][k*7+1],ids[3][k],0);
  if(w.plantCount(0)+w.plantCount(1)>65536)throw Error('Troppi punti vento');
  const windVAO=gl.createVertexArray();gl.bindVertexArray(windVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(roots),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);
  const referenceCount=roots.length/4;
  const windFBO=gl.createFramebuffer(),gusts=gl.createTexture();
  texture(15,target,gusts);
  gl.texImage2D(target,0,gl.RGBA32UI,256,256+flowersNear.rows,0,gl.RGBA_INTEGER,gl.UNSIGNED_INT,null);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,key,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,windFBO);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,gusts,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Campo vento incompleto');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.bindVertexArray(null);
  // Two sprays, 17 control points each. Only upload rows with live springs.
  const bends=gl.createTexture();
  texture(9,target,bends);
  gl.texImage2D(target,0,gl.RGBA32F,34,256,0,gl.RGBA,gl.FLOAT,null);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  // Map signed distance to the shoreline into one byte, ±4 metres.
  const bank=new Uint8ClampedArray(251*251);
  for(let y=0;y<251;y++)for(let x=0;x<251;x++)bank[y*251+x]=(w.bank(x-125,y-125)+4)*255/8;
  texture(5,target,gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(target,0,gl.R8,251,251,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(bank.buffer));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  texture(6,target,gl.createTexture());
  gl.texImage2D(target,0,gl.RG8,251,251,0,gl.RG,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.shelter(),251*251*2));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  texture(7,target,gl.createTexture());
  gl.texImage2D(target,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,pigment());
  gl.generateMipmap(target);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  // These units hold 3D textures only in the separate interior program.
  texture(11,target,gl.createTexture());
  gl.texImage2D(target,0,gl.RG8,512,512,0,gl.RG,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.shadeField(),512*512*2));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(target);
  texture(12,target,gl.createTexture());
  gl.texImage2D(target,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.dolomite(),512*512*4));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(target);
  const bedding=gl.createTexture();
  texture(13,target,bedding);
  gl.texImage2D(target,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.strata(),512*512*4));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(target);
  const ribs=ridgeMaterial(gl,texture,bedding,io?.dolomite);
  const cliff=cliffMaterial(gl,texture,bedding,io?.calcite);
  const ridgeInk=gl.createTexture();
  texture(8,target,ridgeInk);
  gl.texImage2D(target,0,gl.RGBA8,1024,512,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.ridgeInk(),1024*512*4));
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(target);
  const framebuffer=(w,h,depthOnly=false)=>device.framebuffer(w,h,depthOnly,ridgeInk);
  const ridgePhoto=survey?uploadSurvey(gl,survey):null;
  const surveyDraw=survey?belvedere(gl,w,program,ridgePhoto):null;
  const side=w.extent()*2+1;
  const bake=horizons(device,gl,shader.screenVertex,side,floats(w.relief(),side*side),[.997,-.105],ridgeInk);
  device.link();
  const terrainSky=bake();
  const grainBed=reliefMap(gl,texture,4,atob(gravelData),512);
  const relief=surfaceBudget();
  render.cost=relief;
  texture(9,target,bends);
  const shadow=framebuffer(1536,1536,true);
  let canvas,mirror,outer,check=true;
  const rings=new Float32Array(36),people=new Float32Array(4),centre=new Float32Array(3);
  const read=w.readState;
  const names=['eye','forward','right','up','sun','timeLight','tint','haze'];
  const scene=floats(w.sceneData(),24);
  const triples=names.map((_,i)=>scene.subarray(3*i,3*i+3));
  render.rock={grid:drawHills.stats,plants:herbs.stats,material:cliff.stats,ribs:ribs.stats};
  render.lod=rooms.lod;
  render.detail=rooms.update;
  render.activeRoom=rooms.live;
  render.status=rooms.status;
  render.story=rooms.story;
  let frame=0,detailFocal=0,previousAspect;
  return render;
  function render(width,height,yaw,pitch,distance,dt,stage){
    if(render.survey&&surveyDraw){
      reset();
      if(canvas?.width!==width||canvas?.height!==height){
        canvas?.dispose();mirror?.dispose();outer?.dispose();outer=null;
        canvas=framebuffer(width,height);mirror=framebuffer(Math.ceil(width*.5),Math.ceil(height*.5));
      }
      surveyDraw(canvas,render.survey);return;
    }
    const n=w.sharedFrame(width,height,yaw,pitch,distance,dt);
    const first=w.actorStart(),indices=w.actorElements();
    if(!n)throw Error('Geometria fuori limite');
    if(canvas?.width!==width||canvas?.height!==height){
      canvas?.dispose();mirror?.dispose();outer?.dispose();outer=null;
      canvas=framebuffer(width,height);mirror=framebuffer(Math.ceil(width*.5),Math.ceil(height*.5));
      check=true;
    }
    w.sceneData();
    const mountains=w.ridgeCount();
    const focal=read(83);
    // Keep lens zoom, remove framebuffer resolution changes from geometry.
    const lens=focal*(render.lodHeight||height)/height;
    const rows=w.bendCount();
    if(rows){
      texture(9,target,bends);
      gl.texSubImage2D(target,0,0,0,34,rows,gl.RGBA,gl.FLOAT,floats(w.bendData(),rows*34*4));
    }
    view.set(scene,2*focal/width,2*focal/height);
    const ribMix=ribs(drawHills.inView(view),dt);
    const calciteMix=cliff(drawHills.needsStone(view,scene),dt);
    let active=0,drift=0;
    for(let i=16;i<52;i+=3){
      const age=read(i+2);
      if(age>=1)continue;
      rings[active++]=read(i);rings[active++]=read(i+1);rings[active++]=age;
      drift+=.028*(1-age);
    }
    people[0]=read(4);people[1]=read(5);people[2]=read(10);people[3]=read(11);
    const who=4+6*read(2);
    // The posed dog is not always at the simulation root during a feint.
    const shot=w.shotLight?.()||0;
    render.surfacePower=relief.tick(dt);
    if(buffers&&(!shot||width!==buffers[0].width||height!==buffers[0].height))reset();
    if(shot&&!buffers)buffers=[0,1].map(()=>device.framebuffer(width,height,false,ridgeInk,true));
    if(shot&&!keyMap)keyMap=framebuffer(768,768,true);
    const subjects=new Float32Array(w.memory.buffer,w.figure(),10);
    const head=subjects.subarray(7,10);
    const rootPose=shot?floats(w.shotRoot(),3):null;
    const nose=(inMeadow(w)||shot===2||shot===3)&&subjects[6]>subjects[5]?head:null;
    const focusZ=shot&&subjects[6]>subjects[5]?focusPlane(scene,head):0;
    centre.set([read(who),read(who+1),read(who+2)+1]);
    // Estimate a short ribbon of walkable surface once per frame.
    // The dog's gaze and the travel direction can diverge.
    const vx=read(110),vy=read(111),pace=Math.hypot(vx,vy)
    const bearing=pace>.13?Math.atan2(vy,vx):yaw
    const ux=Math.cos(bearing),uy=Math.sin(bearing)
    const range=Math.min(8.7,Math.max(4.85,pace*1.25))
    const rise=Math.max(-.55,Math.min(.55,(w.walkHeight(centre[0]+range*ux,centre[1]+range*uy)-centre[2]+1)/range))
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,floats(w.triangles(),n*6));
    if(indices){
      gl.bindVertexArray(mesh.vao);
      const full=new (n<65535?Uint16Array:Uint32Array)(mem,w.actorData(),indices);
      const runs=w.railCount?.()||0;
      strips.update(full,runs?new Uint32Array(mem,w.railRuns(),runs*2):null,first,n);
      gl.bindVertexArray(mesh.vao);
    }
    // district() uses the same WASM staging memory as the dynamic mesh.
    // Upload that mesh first. No additional full valley pass is needed.
    town.update(scene,lens,dt,view);
    // Sub-LSB differences may persist in a stationary RGBA8 recurrence.
    if(town.stats.settled)history.clear();
    rooms.step(dt,scene);
    const stove=town.stove(scene),heat=stove?.power||rooms.heat();
    const visible=rooms.visible.filter(({h})=>view.visible(h.x,h.y,h.z+3.4,10,9));
    const detailed=new Set(visible.map(m=>m.id));
    const transitions=visible.filter(m=>m.amount<1);
    const blending=transitions.length>0;
    if(blending&&!outer){outer=framebuffer(width,height);check=true}
    if(!blending&&outer&&!visible.length){outer.dispose();outer=null}
    const cover=read(64),rain=read(65),wet=read(66),flow=read(67),travel=read(68);
    frame++;
    function use(program,pass){
      if(!device.bind(program,pass,frame))return;
      const {send}=program;
      send('uniform4f','climate',cover,rain,wet,flow);
      send('uniform1f','travel',travel);
      send('uniform1f','shortMeadow',inMeadow(w)?1:0);
      send('uniform1f','shotLight',shot);
      send('uniform1f','surfacePower',render.surfacePower);
      if(shot)send('uniform3fv','posedRoot',rootPose);
      send('uniform4f','focalPoint',head[0],head[1],head[2],focusZ);
      if(program===wood||program===plants||program===turf||flowerColour.has(program)){
        const half=who===4?.88:.245;
        send('uniform1f','pathGrade',rise);
        send('uniform3f','travelRay',Math.cos(bearing),Math.sin(bearing),range);
        if(nose)send('uniform4f','puppy',nose[0],nose[1],nose[2]-.10,shot>=2?2:1);
        else send('uniform4f','puppy',0,0,0,0);
        send('uniform4f','subjectBody',centre[0],centre[1],centre[2]-1+half,half);
      }
      send('uniform1f','calciteMix',calciteMix);
      send('uniform1f','ribMix',ribMix);
      send('uniform2f','scale',2*focal/width,2*focal/height);
      names.forEach((name,i)=>send('uniform3fv',name,triples[i]));
      send('uniform3fv','centre',centre);send('uniform4fv','people',people);
      send('uniform3fv','homes[0]',homes);
    }
    town.prepare(view,scene,2*focal/width,2*focal/height,detailed);
    view.behind=depthMask(scene,2*focal/width,2*focal/height,visible,view);
    const waterArea=river(view,scene,width,height,focal,drift);
    if(waterArea)reflection.set(scene,2*focal/width,2*focal/height,waterArea);
    view.mirror=reflection;
    light.set(scene,centre,!!waterArea);
    const reference=comparison&&render.reference===true;
    const submitPlants=reference?referenceFlowers:flowersNear;
    const flowerShaders=reference?referencePetals:petals;
    const mainView=view;
    shore.prepare(view,waterArea?reflection:null,scene,lens,dt);
    function drawScene(out,pass,view){
      device.begin(out,pass===2);
      if(pass===1){
        // A ray hitting z=0 points below the horizon. Keep a conservative
        // margin for the strongest wave, ring displacements and filtering.
        const horizon=.5-focal/height*scene[5]/scene[11];
        const rows=Math.ceil((horizon+.035+drift)*out.height)+3;
        // The reflected camera already includes ring drift and bilinear
        // margins. Rasterize that region plus two more guard texels.
        const x0=Math.max(0,Math.floor((1+waterArea[0])*out.width*.5)-2);
        const y0=Math.max(0,Math.floor((1+waterArea[2])*out.height*.5)-2);
        const x1=Math.min(out.width,Math.ceil((1+waterArea[1])*out.width*.5)+2);
        const y1=Math.min(out.height,Math.max(1,rows),Math.ceil((1+waterArea[3])*out.height*.5)+2);
        gl.enable(gl.SCISSOR_TEST);gl.scissor(x0,y0,Math.max(0,x1-x0),Math.max(0,y1-y0));
      }
      gl.enable(gl.DEPTH_TEST);
      const surface=pass===2?caster:pass===1?reflected:surfaces;
      if(pass===0)for(const m of visible)if(m.amount===1)rooms.draw(use,m,false,mainView);
      if(pass!==2){
        // Unit 13 is also used by the final colour composite.
        ribs.bind(); // unit 10 is also used by interiors
        texture(13,target,bedding);
        const base=pass===0?landscape:surface;
        use(base,pass);
        base.send('uniform1f','coverage',1);
        base.send('uniform1f','outgoing',0);
        gl.bindVertexArray(terrain.vao);
        base.send('uniform1i','material',0);
        ground.draw(view,pass===1,scene,lens,pass===0?shore.land:null);
        use(hills,pass);
        hills.send('uniform1i','material',10);
        if(ridgePhoto){
          texture(3,target,ridgePhoto);
          hills.send('uniform1i','northRock',3);
        }
        hills.send('uniform2f','soleHeight',read(6),read(12));
        hills.send('uniform1f','outgoing',0);
        texture(9,target,terrainSky);
        drawHills(pass===1?reflection:view,scene,pass,lens);
        texture(9,target,bends);
        use(base,pass);
        gl.bindVertexArray(mesh.vao);
        base.send('uniform1i','material',1);
        gl.drawArrays(gl.TRIANGLES,0,mountains);
      }
      if(pass===2&&scene[15]>.025&&centre[2]>39.0){
        use(cliffCast,pass);
        // Tree crowns already provide the local occlusion below the
        // forest limit. Bring the crag shadow in over 18 m of elevation.
        const alpha=Math.min(1,(centre[2]-39)/18);
        cliffCast.send('uniform1f','coverage',alpha*alpha*(3-2*alpha));
        drawHills.cast(centre,scene);
      }
      if(pass!==1)use(surface,pass);
      surface.send('uniform1f','coverage',1);
      surface.send('uniform1f','outgoing',0);
      gl.bindVertexArray(mesh.vao);
      surface.send('uniform1i','material',2);
      if(stove)surface.send('uniform4f','brassFire',...stove.home.fire,pass===0?heat:0);
      else rooms.mask(surface,pass===0?heat:0);
      let start=mountains,from=start;
      for(let i=0;i<8;i++){
        const stop=w.hutStop(i),alpha=w.hutAlpha(i);
        if(alpha<1&&stop>from){
          if(from>start)gl.drawArrays(gl.TRIANGLES,start,from-start);
          surface.send('uniform1f','coverage',alpha);
          gl.drawArrays(gl.TRIANGLES,from,stop-from);
          surface.send('uniform1f','coverage',1);
          start=stop;
        }
        from=stop;
      }
      if(first>start)gl.drawArrays(gl.TRIANGLES,start,first-start);
      if(indices){
        if(pass===0)surface.send('uniform1f','character',1);
        strips.draw(pass!==0);
        if(pass===0)surface.send('uniform1f','character',0);
      }
      town.draw(surface,mainView,scene,pass,i=>i>=7||!detailed.has(i));
      if(pass===2?light.casts(-49,24.65,5.9,8,7,scene):
          (pass!==0||!detailed.has(7))&&mainView.visible(-49,24.65,5.9,8,7)&&
          (pass!==1||view.visible(-49,24.65,-5.9,8,7))){
        gl.bindVertexArray(cottage.vao);
        surface.send('uniform1i','material',5);
        gl.drawArrays(gl.TRIANGLES,0,count);
      }
      if(pass===2?light.casts(-42,-1,4,36,13,scene):
          mainView.visible(-42,-1,4,36,13)&&(pass!==1||view.visible(-42,-1,-4,36,13))){
        gl.bindVertexArray(garden.vao);
        surface.send('uniform1i','material',4);
        gl.drawArrays(gl.TRIANGLES,0,gardenSize);
      }
      if(pass===2)shore.draw(2);
      if(pass!==2){
        surface.send('uniform1i','material',3);
        shore.draw(pass);
        if(!pass){
          outcrops(scene);
          if(scene[2]>0&&scene[2]<113&&Math.max(Math.abs(scene[0]),Math.abs(scene[1]))>=110){
            use(rosettes,pass);herbs(scene,mainView);
          }else herbs.stats.draws=herbs.stats.instances=0;
        }
      }
      if(comparison&&pass!==1)stage?.group?.(1);
      use(pass===2?canopy:plants,pass);
      const leafLens=lens*(pass===1?.5:pass===2?.55:1);
      (pass===2?canopy:plants).send('uniform1f','foliageFocal',leafLens);
      for(const draw of groves)draw(view,scene,centre,pass,leafLens);
      use(pass===2?woodCast:wood,pass);
      const twigs=pass===2?woodCast:wood;
      // Secondary views have much lower effective sample density.
      const twigFocal=lens*(pass===1?.49:pass===2?.57:1);
      twigs.send('uniform1f','detailFocal',twigFocal);
      boughs(view,scene,centre,pass,twigFocal);
      if(comparison&&pass!==1)stage?.group?.(2);
      let lastFlower;
      submitPlants(view,scene,pass,cover,flow,(changing,fade)=>{
        const kind=pass===2?(fade?3:2):(pass===1||fade?1:0);
        const next=flowerShaders[kind][changing?1:0];
        if(next!==lastFlower)use(lastFlower=next,pass);
      });
      if(comparison&&pass===0)stage?.group?.(3);
      if(shot&&shot<4){
        const decorative=pass===2?lowCast:lowPlants;
        use(decorative,pass);
        nearBank(shot,decorative,view,scene,pass);
      }
      if(pass!==2){use(turf,pass);lowGrass(view,scene,pass,turf)}
      if(pass===0&&rain<.32&&scene[15]>.22){use(life,pass);flutter()}
      // Fill the far plane last so opaque silhouettes reject hidden sky fragments.
      if(pass!==2){
        use(sky,pass);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
        if(pass===1){
          gl.disable(gl.SCISSOR_TEST);
          gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
        }
      }
    }
    for(const unit of [2,3])texture(unit,target,null);
    texture(4,target,grainBed);
    // Keep an unrelated, complete sampler bound while drawing the depth map.
    texture(0,target,canvas.color);
    gl.bindFramebuffer(gl.FRAMEBUFFER,windFBO);
    gl.viewport(0,0,256,256);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0]);
    gl.bindVertexArray(windVAO);use(windProgram,0);
    gl.drawArrays(gl.POINTS,0,reference?referenceCount:rootCount);
    if(!reference){
      gl.viewport(0,256,256,flowersNear.rows);
      use(organProgram,0);
      organProgram.send('uniform1f','atlasRows',flowersNear.rows);
      // Smooth downward changes only. A larger display gets full detail
      // immediately, and contact rows never influence the mesh selection.
      const aspect=width/height;
      if(!detailFocal||Math.abs(aspect-previousAspect)>.02)detailFocal=lens;
      detailFocal=lens+Math.max(0,detailFocal-lens)*Math.exp(-Math.min(.05,dt)*5);
      previousAspect=aspect;
      render.petals=flowersNear.stats;
      flowersNear.pose(scene,cover,flow,detailFocal,shadow.width/76,view,waterArea?reflection:null);
    }
    stage?.(0);
    drawScene(shadow,2,view);texture(0,target,shadow.depth);
    if(shot){
      device.begin(keyMap,true);
      gl.enable(gl.DEPTH_TEST);
      use(caster,3);
      caster.send('uniform1f','coverage',1);
      gl.bindVertexArray(mesh.vao);
      if(indices)strips.draw(shot<4);
    }
    if(waterArea){stage?.(1);drawScene(mirror,1,reflection)}
    stage?.(2);
    texture(2,target,mirror.color);
    drawScene(canvas,0,view);
    function weather(){
      if(view.visible(19,-64.91,20.33,4,4)&&Math.hypot(scene[0]-19,scene[1]+64.91)<108){
        gl.bindVertexArray(null);use(plume,0);
        plume.send('uniform3f','flue',19,-64.91,16.79);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        gl.drawArrays(gl.TRIANGLES,0,120);
        gl.depthMask(true);gl.disable(gl.BLEND);
      }
      if(!waterArea&&rain<=.01)return;
      gl.bindVertexArray(null);use(water,0);
      water.send('uniform2f','size',width,height);
      water.send('uniform1i','ringCount',active/3);
      if(active)water.send('uniform3fv','rings[0]',rings);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      if(waterArea){
        water.send('uniform1i','glassPass',0);gl.drawArrays(gl.TRIANGLES,0,6);
        if(view.visible(0,0,0,9,3)){
          gl.depthMask(false);water.send('uniform1i','glassPass',1);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);
        }
      }
      if(rain>.01){
        use(drizzle,0);gl.depthMask(false);
        gl.drawArrays(gl.TRIANGLES,0,6*Math.floor(3600*rain));
        gl.depthMask(true);
      }
      gl.disable(gl.BLEND);
    }
    if(blending){
      // Copy the world once, only while the two meshes overlap. Render
      // their independent silhouettes with the same people and occluders.
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,outer.fbo);
      gl.blitFramebuffer(0,0,width,height,0,0,width,height,
        gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,outer.fbo);
      use(surfaces,0);
      // Opaque alpha carries each facade's independent weight. Both images
      // share all other geometry and the same occluders, including the dog.
      for(const m of transitions){
        surfaces.send('uniform1f','outgoing',1-m.amount);
        if(m.id===7){
          gl.bindVertexArray(cottage.vao);
          surfaces.send('uniform1i','material',5);
          gl.drawArrays(gl.TRIANGLES,0,count);
        }else town.draw(surfaces,view,scene,0,i=>i===m.id);
      }
      surfaces.send('uniform1f','outgoing',0);
      gl.colorMask(true,true,true,false);
      weather();
      gl.colorMask(true,true,true,true);
      gl.bindFramebuffer(gl.FRAMEBUFFER,canvas.fbo);
      for(const m of transitions)rooms.draw(use,m,false,mainView);
      gl.colorMask(true,true,true,false);
    }
    weather();
    for(const m of visible)rooms.draw(use,m,true,mainView);
    if(blending)gl.colorMask(true,true,true,true);
    stage?.(3);
    gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    texture(3,target,canvas.color);texture(4,target,canvas.depth);
    const focus=w.lensHeight();
    const detailedWash=reference||rooms.visible.length>0||heat>0||focus>.01;
    const wash=detailedWash?fullWash:trailWash;
    use(wash,0);
    // Reuse mirror slot only after water has finished. The main view binds
    // its mirror again on the next frame before drawing the water.
    let motionGain=0;
    if(shot){
      wash.send('uniform1i','keyDepth',1);
      texture(1,target,keyMap.depth);
      const prev=history.advance(scene,[2*focal/width,2*focal/height],shot,dt,width,height,scene[17]*1000);
      texture(2,target,buffers[1-write].color);
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffers[write].fbo);
      wash.send('uniform1f','retention',prev?Math.min(.8,Math.exp(-dt*12)):0);
      if(!prev)kernel=0;
      if(prev){
        // Estimate projected travel at the current subject depth. Damp the
        // change of kernel over several frames, even around a change of pace.
        const b=prev.basis;
        const shift=Math.hypot(scene[0]-b[0],scene[1]-b[1],scene[2]-b[2]);
        const turn=Math.hypot(scene[3]-b[3],scene[4]-b[4],scene[5]-b[5]);
        const depth=Math.max(1,Math.hypot(scene[0]-rootPose[0],scene[1]-rootPose[1],scene[2]-rootPose[2]));
        const pixels=focal*(turn+shift/depth);
        // A paw plant or shake may occur with the camera locked. Use head
        // travel as a second cue. Cap recovery during fast camera sweeps.
        const hasHead=subjects[6]>subjects[5];
        const move=hasHead?Math.hypot(head[0]-lastHead[0],head[1]-lastHead[1],head[2]-lastHead[2]):0;
        const actor=focal*move/depth/(30*Math.max(.001,dt));
        const drive=Math.max((pixels-.48)/2.45,(actor-.04)/.52);
        const goal=Math.min(1,Math.max(0,drive));
        const targetGain=goal*goal*(3-2*goal)*(.64+.27/(1+pixels*.35));
        kernel+=(targetGain-kernel)*(1-Math.exp(-dt*(targetGain>kernel?18:5.5)));
        motionGain=kernel;
        for(const [j,key] of ['oldEye','oldForward','oldRight','oldUp'].entries())
          wash.send('uniform3fv',key,prev.basis.subarray(3*j,3*j+3));
        wash.send('uniform2f','oldScale',...prev.scale);
      }
      lastHead.set(head);
    }else{
      wash.send('uniform1i','keyDepth',0);
      wash.send('uniform1f','retention',0);
    }
    if(detailedWash){
      rooms.glow(wash,heat);
      if(stove){
        wash.send('uniform4f','brassFire',...stove.home.fire,1.08);
        wash.send('uniform3f','axisF',0,-stove.home.s,0);
      }
      wash.send('uniform1f','fieldFocus',focus);
      wash.send('uniform1f','outerWeight',+blending);
      wash.send('uniform1i','outerColour',13);wash.send('uniform1i','outerDepth',14);
      texture(13,target,blending?outer.color:canvas.color);
      texture(14,target,blending?outer.depth:canvas.depth);
    }
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(detailedWash){texture(13,target,null);texture(14,target,null)}
    if(shot){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      texture(1,target,null);
      texture(3,target,buffers[write].color);
      use(present,0);
      present.send('uniform1f','motionGain',motionGain);
      gl.drawArrays(gl.TRIANGLES,0,3);
      write=1-write;
    }
    stage?.(4);
    if(render.probe)render.probe(gl,w,width,height,mesh.vao,canvas.depth,n,framebuffer);
    if(check){
      const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL '+error);
      check=false;
    }
  };
}
