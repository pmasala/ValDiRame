import {pigment} from './pigmento.js';
import * as shader from './luce.js';

// The WASM scene is authoritative for terrain, clock, poses and collisions.
// Only the animated triangles and the frame uniforms cross the bus each frame.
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
    const send=(type,name,...args)=>{
      if(loc(name)!==null)gl[type](loc(name),...args);
    };
    return {id,send};
  }
  const surfaces=program(shader.surfaceVertex,shader.surfaceFragment);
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
    return {vao,buffer};
  }
  const land=floats(w.groundBuffer(),251*251*9);
  const terrain=geometry(land,36);
  const indices=new Uint16Array(250*250*6);
  for(let i=0,j=0;i<250*251;i++){
    if(i%251===250)continue;
    indices.set([i,i+251,i+252,i,i+252,i+1],j);j+=6;
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const mesh=geometry(65536*24,24);
  const atlas=gl.createTexture(),array=gl.TEXTURE_2D_ARRAY;
  texture(1,array,atlas);
  gl.texImage3D(array,0,gl.RGBA8,512,512,10,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(mem,w.texture(0),512*512*40));
  gl.texParameteri(array,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(array,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(array,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(array,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(array);

  const groups=[[],[],[]];
  for(let layer=0;layer<=1;layer++){
    const n=w.plantCount(layer),p=w.plants(layer),buf=floats(p,n*7),ints=new Int32Array(mem,p,n*7);
    for(let i=0;i<n*7;i+=7){
      const k=ints[i+6];
      groups[k<4?0:k<6?1:2].push(...buf.subarray(i,i+6),k);
    }
  }
  // Scatter fine tufts on dry cells, querying the C++ terrain heights.
  let seed=67234;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<31500;i++){
    const x=(random()-.5)*(i<12500?95:247),y=(random()-.5)*(i<12500?115:247);
    if(w.bank(x,y)<.36|| (x>4&&x<70&&Math.abs(y-22-2*Math.sin(x*.16))<1.46))continue;
    groups[2].push(x,y,w.height(x,y),.16+random()*.29,2.4,.69+.38*random(),6+Math.floor(random()*3.21));
  }
  const groves=groups.map((list,i)=>({
    ...geometry(new Float32Array(list),28,true),count:list.length/7,sides:[54,12,6][i]
  }));
  // Compact the close meadow only when the camera enters the next 8 m cell.
  // The fragment of the world selected here contains the full 39 m fade range.
  const grass=groves[2],blades=new Float32Array(groups[2]),visible=new Float32Array(blades.length);
  let tileX,tileY;
  function meadow(x,y){
    x=8*Math.round(x/8);y=8*Math.round(y/8);
    if(tileX===x&&tileY===y)return;
    tileX=x;tileY=y;
    let n=0;
    for(let i=0;i<blades.length;i+=7){
      if((blades[i]-x)**2+(blades[i+1]-y)**2>46*46)continue;
      for(let j=0;j<7;j++)visible[n++]=blades[i+j];
    }
    grass.count=n/7;
    gl.bindBuffer(gl.ARRAY_BUFFER,grass.buffer);
    if(n)gl.bufferSubData(gl.ARRAY_BUFFER,0,visible.subarray(0,n));
  }
  const homes=new Float32Array(24);
  for(let i=0;i<8;i++){
    const x=w.house(i,0),y=w.house(i,1);
    homes.set([x,y,w.height(x,y)],3*i);
  }
  const target=gl.TEXTURE_2D;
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
  function framebuffer(width,height){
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
    const color=make(false),depth=make(true);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incompleto');
    texture(8,target,null);
    return {fbo,color,depth,width,height,dispose(){
      gl.deleteTexture(color);gl.deleteTexture(depth);gl.deleteFramebuffer(fbo);
    }};
  }
  const shadow=framebuffer(1536,1536);
  let canvas,mirror,check=true;
  const rings=new Float32Array(36),people=new Float32Array(4),centre=new Float32Array(3);
  const read=w.readState;
  const names=['eye','forward','right','up','sun','timeLight','tint','haze'];
  return function render(width,height,yaw,pitch,distance,dt){
    const n=w.gpuFrame(width,height,yaw,pitch,distance,dt);
    if(!n)throw Error('Geometria fuori limite');
    if(canvas?.width!==width||canvas?.height!==height){
      canvas?.dispose();mirror?.dispose();
      canvas=framebuffer(width,height);mirror=framebuffer(Math.ceil(width*.5),Math.ceil(height*.5));
      check=true;
    }
    const scene=floats(w.sceneData(),24),mountains=w.ridgeCount();
    meadow(scene[0],scene[1]);
    const focal=Math.max(width*.724,height*.99);
    for(let i=0;i<36;i++)rings[i]=read(16+i);
    people.set([read(4),read(5),read(10),read(11)]);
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
      names.forEach((name,i)=>send('uniform3fv',name,scene.subarray(3*i,3*i+3)));
      send('uniform3fv','centre',centre);send('uniform4fv','people',people);
      send('uniform3fv','homes[0]',homes);
    }
    function drawScene(out,pass){
      gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo);
      gl.viewport(0,0,out.width,out.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      use(surfaces,pass);
      if(pass!==2){
        gl.bindVertexArray(terrain.vao);
        surfaces.send('uniform1i','material',0);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
        gl.bindVertexArray(mesh.vao);
        surfaces.send('uniform1i','material',1);
        gl.drawArrays(gl.TRIANGLES,0,mountains);
      }
      gl.bindVertexArray(mesh.vao);
      surfaces.send('uniform1i','material',2);
      gl.drawArrays(gl.TRIANGLES,mountains,n-mountains);
      use(plants,pass);
      for(const group of groves){
        if(group.sides===6&&pass!==0)continue;
        gl.bindVertexArray(group.vao);
        gl.drawArraysInstanced(gl.TRIANGLES,0,group.sides,group.count);
      }
      // Fill the far plane last so opaque silhouettes reject hidden sky fragments.
      if(pass!==2){
        use(sky,pass);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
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
    water.send('uniform3fv','rings[0]',rings);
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
