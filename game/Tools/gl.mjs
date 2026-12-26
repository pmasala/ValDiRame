import koffi from 'koffi';
const egl=koffi.load('libEGL.so.1'),gles=koffi.load('libGLESv2.so.2');
export function context(w,h){
 const fn=(name,ret,...args)=>egl.func('egl'+name,ret,args);
 const p='void *',i='int',f='float',u='uint',s='str';
 const display=fn('GetPlatformDisplay',p,u,p,p)(0x31dd,null,null);
 if(!display||!fn('Initialize',i,p,p,p)(display,null,null))throw Error('EGL init');
 const conf=[null],n=new Int32Array(1);
 if(!fn('ChooseConfig',i,p,p,'_Out_ void **',i,'_Out_ int *')(display,new Int32Array([0x3033,1,0x3040,64,0x3024,8,0x3023,8,0x3022,8,0x3038]),conf,1,n))throw Error('choose');
 const surface=fn('CreatePbufferSurface',p,p,p,p)(display,conf[0],new Int32Array([0x3057,w,0x3056,h,0x3038]));
 const ctx=fn('CreateContext',p,p,p,p,p)(display,conf[0],null,new Int32Array([0x3098,3,0x3038]));
 if(!fn('MakeCurrent',i,p,p,p,p)(display,surface,surface,ctx))throw Error('egl context');
 const gl={POINTS:0,RGBA32UI:36208,RGBA_INTEGER:36249,TEXTURE0:33984,TEXTURE_2D_ARRAY:35866,TEXTURE_2D:3553,VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,COMPILE_STATUS:35713,LINK_STATUS:35714,ARRAY_BUFFER:34962,ELEMENT_ARRAY_BUFFER:34963,DYNAMIC_DRAW:35048,STATIC_DRAW:35044,FLOAT:5126,RGBA32F:34836,RGBA8:32856,RGBA:6408,UNSIGNED_BYTE:5121,UNSIGNED_INT:5125,UNSIGNED_SHORT:5123,TEXTURE_MIN_FILTER:10241,TEXTURE_MAG_FILTER:10240,LINEAR:9729,NEAREST:9728,LINEAR_MIPMAP_LINEAR:9987,TEXTURE_WRAP_S:10242,TEXTURE_WRAP_T:10243,CLAMP_TO_EDGE:33071,UNPACK_ALIGNMENT:3317,R8:33321,RED:6403,FRAMEBUFFER:36160,DRAW_FRAMEBUFFER:36009,DEPTH_COMPONENT24:33190,DEPTH_COMPONENT:6402,DEPTH_ATTACHMENT:36096,COLOR_ATTACHMENT0:36064,FRAMEBUFFER_COMPLETE:36053,DEPTH_TEST:2929,COLOR_BUFFER_BIT:16384,DEPTH_BUFFER_BIT:256,TRIANGLES:4,BLEND:3042,SRC_ALPHA:770,ONE_MINUS_SRC_ALPHA:771,NO_ERROR:0,RG8:33323,RG:33319};
 const g=(name,args='',ret='void')=>gles.func('gl'+name[0].toUpperCase()+name.slice(1),({i,u,s})[ret]??ret,[...args].map(v=>({p,i,u,s,f,l:'intptr_t',a:'const char **',b:'uint8_t'})[v]));
 for(let [name,sig] of Object.entries({blitFramebuffer:'iiiiiiiiuu',activeTexture:'u',createProgram:'=u',createShader:'u=u',compileShader:'u',attachShader:'uu',deleteShader:'u',linkProgram:'u',useProgram:'u',uniform1i:'ii',uniform1f:'if',uniform2f:'iff',uniform3f:'ifff',uniform4f:'iffff',enableVertexAttribArray:'u',vertexAttribDivisor:'uu',texImage3D:'uiiiiii uup',texSubImage3D:'uiiiiiiiuup',texSubImage2D:'uiiiiiuup',texImage2D:'uiiiiiuup',texParameteri:'uui',generateMipmap:'u',pixelStorei:'ui',framebufferTexture2D:'uuuui',checkFramebufferStatus:'u=u',viewport:'iiii',clear:'u',enable:'u',disable:'u',drawArrays:'uii',drawArraysInstanced:'uiii',blendFunc:'uu',getError:'=u',depthMask:'b',colorMask:'bbbb',finish:'',readPixels:'iiiiuup',getString:'u=s'})){
   gl[name]=g(name,...sig.replaceAll(' ','').split('='));
 }
 for(const type of ['Texture','Framebuffer','Buffer','VertexArray']){
   const gen=g('gen'+type+'s','ip'),del=g('delete'+type+'s','ip'),bind=g('bind'+type,type==='VertexArray'?'u':'uu');
   gl['create'+type]=()=>{let r=new Uint32Array(1);gen(1,r);return r[0]};
   gl['delete'+type]=v=>del(1,new Uint32Array([v]));
   gl['bind'+type]=(...a)=>bind(...a.map(v=>v??0));
 }
 for(const type of ['Shader','Program']){
   const get=g('get'+type+'iv','uup'),log=g('get'+type+'InfoLog','uipp')
   gl['get'+type+'Parameter']=(id,k)=>{let r=new Int32Array(1);get(id,k,r);return r[0]};
   gl['get'+type+'InfoLog']=id=>{let b=Buffer.alloc(4096);log(id,4096,null,b);return b.toString().split('\0')[0]};
 }
 const ss=g('shaderSource','uiap'),loc=g('getUniformLocation','us',i),bd=g('bufferData','ulpu'),bs=g('bufferSubData','ullp'),at=g('vertexAttribPointer','uiubil'),draw=g('drawElements','uiul');
 gl.shaderSource=(id,src)=>ss(id,1,[src],null);
 gl.getUniformLocation=(id,name)=>{let q=loc(id,name);return q<0?null:q};
 gl.bufferData=(t,v,d)=>bd(t,v.byteLength??v,typeof v==='number'?null:v,d);
 gl.bufferSubData=(t,d,v)=>bs(t,d,v.byteLength,v);
 gl.vertexAttribPointer=(a,b,c,d,e,l)=>at(a,b,c,+d,e,l);
 gl.drawElements=draw;gl.drawElementsInstanced=g('drawElementsInstanced','uiuli');
 for(let n of [2,3,4]){let name='uniform'+n+'fv',fn=g(name,'iip');gl[name]=(l,v)=>fn(l,v.length/n,v)}
 gl.NONE=0; gl.SCISSOR_TEST=3089; gl.scissor=g('scissor','iiii'); gl.readBuffer=g('readBuffer','u'); const db=g('drawBuffers','ip'),iv=g('invalidateFramebuffer','uip');gl.drawBuffers=v=>db(v.length,new Uint32Array(v));gl.invalidateFramebuffer=(t,v)=>iv(t,v.length,new Uint32Array(v))
 gl.POLYGON_OFFSET_FILL=32823;gl.polygonOffset=g('polygonOffset','ff');
 const cm=gl.colorMask;gl.colorMask=(r,g,b,a)=>cm(+r,+g,+b,+a);
 const dm=gl.depthMask;gl.depthMask=x=>dm(+x); console.log(gl.getString(7937));
 if(gl.getString(7939).split(' ').includes('GL_EXT_texture_filter_anisotropic')){
   const anisotropy={TEXTURE_MAX_ANISOTROPY_EXT:0x84FE,MAX_TEXTURE_MAX_ANISOTROPY_EXT:0x84FF};
   gl.getExtension=name=>name==='EXT_texture_filter_anisotropic'?anisotropy:null;
   gl.texParameterf=g('texParameterf','uuf');
   const getFloat=g('getFloatv','up');
   gl.getParameter=key=>{const out=new Float32Array(1);getFloat(key,out);return out[0]};
 }
 // Optional native equivalent for testing actual EBO submissions.
 if(process.env.MULTI59){
   if(!gl.getString(7939).split(' ').includes('GL_EXT_multi_draw_arrays'))throw Error('Missing native multi draw')
   const proc=fn('GetProcAddress',p,s)('glMultiDrawElementsEXT')
   if(!proc)throw Error('Missing glMultiDrawElementsEXT')
   const signature=koffi.proto('void multiElements(uint, const int *, uint, const intptr_t *, int)')
   const previous=gl.getExtension
   const ptrs=new BigInt64Array(1024)
   const ext={multiDrawElementsWEBGL(mode,counts,a,type,offsets,b,n){
     if(n>ptrs.length||koffi.sizeof('intptr_t')!==8)throw Error('invalid range ABI')
     for(let j=0;j<n;j++)ptrs[j]=BigInt(offsets[b+j])
     koffi.call(proc,signature,mode,counts.subarray(a),type,ptrs,n)
     gl.multiCalls++;gl.multiTriangles+=counts.subarray(a,a+n).reduce((x,y)=>x+y,0)/3
   }}
   gl.multiCalls=gl.multiTriangles=0
   gl.getExtension=name=>name==='WEBGL_multi_draw'?ext:previous?.(name)
 }
 return gl;
}
