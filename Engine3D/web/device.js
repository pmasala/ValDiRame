// Resources and uniform caches belong to one WebGL2 context.
// Texture slots and shader sources are supplied by the scene.
export function createDevice(gl,samplers={},scratch=0){
  const target=gl.TEXTURE_2D;
  const texture=(unit,target,object)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,object);
  };
  // Let the driver queue the complete shader set. Reading the compile/link
  // status after each shader forces separate GPU process round trips.
  const programs=[];
  function program(vertex,fragment){
    const id=gl.createProgram(),parts=[];
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,src);gl.compileShader(part);
      gl.attachShader(id,part);parts.push(part);
    }
    gl.linkProgram(id);

    const slots=new Map();
    const loc=name=>{
      if(!slots.has(name))slots.set(name,gl.getUniformLocation(id,name));
      return slots.get(name);
    };
    programs.push(()=>{
      if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
        const log=parts.filter(p=>!gl.getShaderParameter(p,gl.COMPILE_STATUS)).map(p=>gl.getShaderInfoLog(p));
        throw Error(log.join(' ')||gl.getProgramInfoLog(id));
      }
      parts.forEach(p=>gl.deleteShader(p));
      gl.useProgram(id);
      for(const [name,unit] of Object.entries(samplers)){
        const location=loc(name);
        if(location!==null)gl.uniform1i(location,unit);
      }
    });
    // Uniform state is owned by a linked program, even when switching passes.
    // The typed arrays below are mutable views. Only cache numeric arguments.
    const values=new Map();
    const send=(type,name,...args)=>{
      const location=loc(name);
      if(location===null)return;
      if(typeof args[0]==='number'){
        let prev=values.get(name);
        if(prev){
          let i=0;while(i<args.length&&args[i]===prev[i])i++;
          if(i===args.length&&args.length===prev.length)return;
          prev.length=args.length;
          for(;i<args.length;i++)prev[i]=args[i];
        }else values.set(name,args);
      }
      gl[type](location,...args);
    };
    return {id,send};
  }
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
  function framebuffer(width,height,depthOnly=false,restore=null,colourOnly=false){
    const fbo=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    function make(depth){
      const t=gl.createTexture(),filter=depth?gl.NEAREST:gl.LINEAR;
      texture(scratch,target,t);
      gl.texImage2D(target,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,width,height,0,
        depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,target,t,0);
      return t;
    }
    const color=depthOnly?null:make(false),depth=colourOnly?null:make(true);
    if(depthOnly){
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incompleto');
    texture(scratch,target,restore);
    return {fbo,color,depth,width,height,dispose(){
      gl.deleteTexture(color);gl.deleteTexture(depth);gl.deleteFramebuffer(fbo);
    }};
  }

  function link(){
    for(const prepare of programs)prepare();
    programs.length=0;
  }
  function bind(program,pass,frame){
    gl.useProgram(program.id);
    if(program.pass!==pass){
      program.pass=pass;
      program.send('uniform1i','pass',pass);
    }
    if(program.frame===frame)return false;
    program.frame=frame;
    return true;
  }
  function begin(out,depthOnly=false){
    gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo);
    gl.viewport(0,0,out.width,out.height);
    gl.clear(depthOnly?gl.DEPTH_BUFFER_BIT:gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  return {texture,program,geometry,framebuffer,link,bind,begin};
}
