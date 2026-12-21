import {frustum,groundPatches,grove} from './visibilita.js';
import {riverStones} from './riva.js';
import {pigment} from './pigmento.js';
import * as shader from './luce.js';

// The WASM scene is authoritative for terrain, clock, poses and collisions.
// Keep static terrain on the device. Refresh plant buffers only on visibility changes.
export function createRenderer(gl,w){
  const mem=w.memory.buffer;
  const floats=(ptr,n)=>new Float32Array(mem,ptr,n);
  const texture=(unit,target,object)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,object);
  };
  function program(vertex,fragment){
    const id=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,src);gl.compileShader(part);
      if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part));
      gl.attachShader(id,part);gl.deleteShader(part);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
    gl.useProgram(id);
    const slots=new Map();
    const loc=name=>{
      if(!slots.has(name))slots.set(name,gl.getUniformLocation(id,name));
      return slots.get(name);
    };
    ['shadowTex','botany','mirrorTex','canvasTex','depthTex','bankTex','windTex','paperTex'].forEach((name,unit)=>{
      if(loc(name)!==null)gl.uniform1i(loc(name),unit);
    });
    if(loc('bendTex')!==null)gl.uniform1i(loc('bendTex'),9);
    const send=(type,name,...args)=>{
      if(loc(name)!==null)gl[type](loc(name),...args);
    };
    return {id,send};
  }
  const surfaces=program(shader.surfaceVertex,shader.surfaceFragment);
  const reflected=program(shader.surfaceVertex,shader.reflectedFragment);
  const caster=program(shader.surfaceVertex,shader.depthFragment);
  const canopy=program(shader.plantVertex,shader.leafDepthFragment);
  const plants=program(shader.plantVertex,shader.plantFragment);
  const sky=program(shader.screenVertex,shader.skyFragment);
  const water=program(shader.waterVertex,shader.waterFragment);
  const drizzle=program(shader.rainVertex,shader.rainFragment);
  const wash=program(shader.screenVertex,shader.washFragment);
  function geometry(bytes,stride,instances=false){
    const vao=gl.createVertexArray(),buffer=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,bytes,typeof bytes==='number'?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i===1&&instances?4:3,gl.FLOAT,false,stride,i*12);
      if(instances)gl.vertexAttribDivisor(i,1);
    }
    if(instances&&stride===40){
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2,3,gl.FLOAT,false,stride,28);
      gl.vertexAttribDivisor(2,1);
    }
    return {vao,buffer};
  }
  const land=floats(w.groundBuffer(),251*251*9);
  const terrain=geometry(land,36);
  const view=frustum(),ground=groundPatches(land);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ground.indices,gl.STATIC_DRAW);
  const mesh=geometry(65536*24,24);
  const gardenSize=w.gardenMesh();
  const garden=geometry(floats(w.triangles(),gardenSize*6),24);
  const stones=riverStones(w);
  const shore=geometry(stones.vertices,24);
  const atlas=gl.createTexture(),array=gl.TEXTURE_2D_ARRAY;
  texture(1,array,atlas);
  gl.texImage3D(array,0,gl.RGBA8,512,512,10,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.texture(0),512*512*40));
  gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(array,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(array);

  const groups=[[],[],[]],ids=[[],[],[]];
  const info=floats(w.plantInfo(),w.plantCount(1)*3);
  for(let layer=0;layer<=1;layer++){
    const n=w.plantCount(layer),p=w.plants(layer),buf=floats(p,n*7),ints=new Int32Array(mem,p,n*7);
    for(let i=0;i<n*7;i+=7){
      const k=ints[i+6];
      const group=k<4?0:k<6?1:2;
      if(layer)ids[group].push(i/7);
      groups[group].push(...buf.subarray(i,i+6),k);
    }
  }
  const groves=groups.map((list,i)=>grove(gl,geometry,list,i,i?{info,ids:ids[i]}:null));
  const homes=new Float32Array(24);
  for(let i=0;i<8;i++){
    const x=w.house(i,0),y=w.house(i,1);
    homes.set([x,y,w.height(x,y)],3*i);
  }
  const target=gl.TEXTURE_2D;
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
  function framebuffer(width,height,depthOnly=false){
    const fbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    function make(depth){
      const t=gl.createTexture(),filter=depth?gl.NEAREST:gl.LINEAR;
      texture(8,target,t);
      gl.texImage2D(target,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,width,height,0,
        depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,target,t,0);
      return t;
    }
    const color=depthOnly?null:make(false),depth=make(true);
    if(depthOnly){
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incompleto');
    texture(8,target,null);
    return {fbo,color,depth,width,height,dispose(){
      gl.deleteTexture(color);gl.deleteTexture(depth);gl.deleteFramebuffer(fbo);
    }};
  }
  const shadow=framebuffer(1536,1536,true);
  let canvas,mirror,check=true;
  const rings=new Float32Array(36),people=new Float32Array(4),centre=new Float32Array(3);
  const read=w.readState;
  const names=['eye','forward','right','up','sun','timeLight','tint','haze'];
  const scene=floats(w.sceneData(),24);
  const triples=names.map((_,i)=>scene.subarray(3*i,3*i+3));
  return function render(width,height,yaw,pitch,distance,dt){
    const n=w.gpuFrame(width,height,yaw,pitch,distance,dt);
    if(!n)throw Error('Geometria fuori limite');
    if(canvas?.width!==width||canvas?.height!==height){
      canvas?.dispose();mirror?.dispose();
      canvas=framebuffer(width,height);mirror=framebuffer(Math.ceil(width*.5),Math.ceil(height*.5));
      check=true;
    }
    w.sceneData();
    const mountains=w.ridgeCount();
    const focal=Math.max(width*.724,height*.99);
    const rows=w.bendCount();
    if(rows){
      texture(9,target,bends);
      gl.texSubImage2D(target,0,0,0,34,rows,gl.RGBA,gl.FLOAT,floats(w.bendData(),rows*34*4));
    }
    view.set(scene,2*focal/width,2*focal/height);
    let active=0,drift=0;
    for(let i=16;i<52;i+=3){
      const age=read(i+2);
      if(age>=1)continue;
      rings[active++]=read(i);rings[active++]=read(i+1);rings[active++]=age;
      drift+=.028*(1-age);
    }
    people[0]=read(4);people[1]=read(5);people[2]=read(10);people[3]=read(11);
    const who=4+6*read(2);
    centre.set([read(who),read(who+1),read(who+2)+1]);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,floats(w.triangles(),n*6));
    const cover=read(64),rain=read(65),wet=read(66),flow=read(67),travel=read(68);
    function use({id,send},pass){
      gl.useProgram(id);
      send('uniform1i','pass',pass);
      send('uniform4f','climate',cover,rain,wet,flow);
      send('uniform1f','travel',travel);
      send('uniform2f','scale',2*focal/width,2*focal/height);
      names.forEach((name,i)=>send('uniform3fv',name,triples[i]));
      send('uniform3fv','centre',centre);send('uniform4fv','people',people);
      send('uniform3fv','homes[0]',homes);
    }
    function drawScene(out,pass){
      gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo);
      gl.viewport(0,0,out.width,out.height);
      gl.clear(pass===2?gl.DEPTH_BUFFER_BIT:gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(pass===1){
        // A ray hitting z=0 points below the horizon. Keep a conservative
        // margin for the strongest wave, ring displacements and filtering.
        const horizon=.5-focal/height*scene[5]/scene[11];
        const rows=Math.ceil((horizon+.035+drift)*out.height)+3;
        gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,out.width,Math.min(out.height,Math.max(1,rows)));
      }
      gl.enable(gl.DEPTH_TEST);
      const surface=pass===2?caster:pass===1?reflected:surfaces;
      use(surface,pass);
      if(pass!==2){
        gl.bindVertexArray(terrain.vao);
        surface.send('uniform1i','material',0);
        ground.draw(gl,view,pass===1);
        gl.bindVertexArray(mesh.vao);
        surface.send('uniform1i','material',1);
        gl.drawArrays(gl.TRIANGLES,0,mountains);
      }
      gl.bindVertexArray(mesh.vao);
      surface.send('uniform1i','material',2);
      gl.drawArrays(gl.TRIANGLES,mountains,n-mountains);
      if(pass===2 || view.visible(-42,-1,4,36,13)){
        gl.bindVertexArray(garden.vao);
        surface.send('uniform1i','material',4);
        gl.drawArrays(gl.TRIANGLES,0,gardenSize);
      }
      if(pass!==2){
        gl.bindVertexArray(shore.vao);
        surface.send('uniform1i','material',3);
        stones.draw(gl,view);
      }
      use(pass===2?canopy:plants,pass);
      for(const draw of groves)draw(view,scene,centre,pass);
      // Fill the far plane last so opaque silhouettes reject hidden sky fragments.
      if(pass!==2){
        use(sky,pass);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
        if(pass===1){
          gl.disable(gl.SCISSOR_TEST);
          gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
        }
      }
    }
    for(const unit of [2,3,4])texture(unit,target,null);
    // Keep an unrelated, complete sampler bound while drawing the depth map.
    texture(0,target,canvas.color);
    drawScene(shadow,2);texture(0,target,shadow.depth);
    drawScene(mirror,1);texture(2,target,mirror.color);
    drawScene(canvas,0);
    gl.bindVertexArray(null);use(water,0);
    water.send('uniform2f','size',width,height);
    water.send('uniform1i','ringCount',active/3);
    if(active)water.send('uniform3fv','rings[0]',rings);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES,0,6);
    if(rain>.01){
      use(drizzle,0);gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES,0,6*Math.floor(3600*rain));
      gl.depthMask(true);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    texture(3,target,canvas.color);texture(4,target,canvas.depth);
    use(wash,0);gl.drawArrays(gl.TRIANGLES,0,3);
    if(check){
      const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL '+error);
      check=false;
    }
  };
}
