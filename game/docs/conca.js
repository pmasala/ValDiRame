const W=1536,H=1062;
export function uploadSurvey(gl,data){
  const tex=gl.createTexture(),t=gl.TEXTURE_2D;
  gl.activeTexture(gl.TEXTURE0+3);gl.bindTexture(t,tex);
  gl.texImage2D(t,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,data.pixels);
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(t);
  return tex;
}
// The relief retains only heights and an aggregate tree-density grid.
// Reconstruct colour from elevation, aspect and layered pigment noise.
export function pigment(w,data){
 if(data.length!==3072+384*266)throw Error('Profilo della conca incompleto')
 const outline=new Float32Array(w.memory.buffer,w.northProfile(),W)
 outline.set(new Uint16Array(data.buffer,data.byteOffset,W))
 const wood=new Uint8Array(w.memory.buffer,w.northForest(),384*266)
 wood.set(data.subarray(3072))
 const pixels=new Uint8Array(4*W*H)
 const sat=x=>Math.min(1,Math.max(0,x))
 const hash=(x,y)=>((Math.imul(x,17093)^Math.imul(y,21311)^Math.imul(x+y,79349))>>>0)%1024/1024
 const noise=(x,y)=>{
   let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
   return ((1-a)*hash(i,j)+a*hash(i+1,j))*(1-b)+((1-a)*hash(i,j+1)+a*hash(i+1,j+1))*b
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=4*(y*W+x),dy=Math.max(0,y-outline[x]),u=x+dy*.31+11*noise(x/93,y/118)
   const facet=noise(u/32,y/114)*.58+noise(u/8,y/39)*.26+noise(u/3,y/19)*.16
   const mist=sat((540-y)/426),rock=sat((540-y)/137+.95*facet-.48)
   const snow=sat(1.38-(y+dy*.78)/176+facet*.51)
   const green=wood[(y>>2)*384+(x>>2)]/255
   const light=noise(x/80,y/66)*.42+noise(u/17,y/9)*.3+noise(u/4,y/5)*.28
   const field=(.64+.66*light)*(1-.68*green)
   for(let j=0;j<3;j++){
     let c=(1-rock)*[152,164,92][j]*field+rock*([80,68,76][j]+[158,135,105][j]*facet)
     c+=([243,230,202][j]-c)*snow
     c+=([161,159,186][j]-c)*mist*.36
     pixels[k+j]=Math.min(255,c+9*(hash(x,y)-.5))
   }
   pixels[k+3]=255
 }
 return {outline,pixels}
}
export async function north(w){
 const res=await fetch(new URL('./conca/profilo.bin',import.meta.url))
 if(!res.ok)throw Error('Rilievo non disponibile')
 return pigment(w,new Uint8Array(await res.arrayBuffer()))
}

// Long-range mesh, in game metres. The lower valley is a cartographic
// level of detail: the reference records the town as a whole; the individual
// playable buildings and interiors are those of the original village.
export function ridgeMesh(w,detail=2){
  const nx=1536/detail+1,ny=267,n=nx*ny;
  const points=new Float32Array(n*3);
  const indices=new Uint32Array((nx-1)*(ny-1)*6);
  const land=new Float32Array(w.memory.buffer,w.relief(),901*901);
  function Z(x,y){
    const ix=Math.floor(x),k=(ix+450)*901+y+450;
    return land[k]+(land[k+901]-land[k])*(x-ix);
  }
  let k=0;
  for(let j=0;j<ny;j++){
    const y=-134+2*j;
    for(let i=0;i<nx;i++){
      const u=i*detail,x=(768-u)*(y+260)/1260;
      const a=i+nx*j;
      const z=Z(x,y);
      const h=y<125?Math.min(16,z):z;
      points[3*a]=x;points[3*a+1]=y;points[3*a+2]=h;
      if(j&&i){
        indices[k++]=a-nx-1;indices[k++]=a-nx;indices[k++]=a;
        indices[k++]=a;indices[k++]=a-1;indices[k++]=a-nx-1;
      }
    }
  }
  return {points,indices};
}

const surveyVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
uniform vec3 camera;
uniform vec4 crop;
out vec3 world;
void main(){
  world=position;
  vec3 p=position-camera;
  vec2 q=vec2(-p.x,p.z)*1260.;
  gl_Position=vec4((q+vec2(768.-crop.x,crop.y-358.)*p.y)*crop.zw,p.y*1.001-.22*10.,p.y);
}`;
const surveyFragment=`#version 300 es
precision highp float;
uniform highp sampler2D rock;
uniform float hour;
in vec3 world;
out vec4 color;
void main(){
  vec2 pixel=vec2(768.,358.)+1260.*vec2(-world.x,92.-world.z)/(world.y+260.);
  vec2 st=pixel/vec2(1536.,1062.);
  vec3 base=texture(rock,st).rgb;
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  if(n.z<0.)n=-n;
  // Washes are anchored to the rock. Restore flying detail on broad
  // exposures while retaining the distinct valley and scree tones.
  vec3 broad=texture(rock,st,1.52).rgb;
  vec3 stone=base+.132*(base-broad);
  float relief=dot(n,normalize(vec3(-.57,-.62,.76)));
  float face=smoothstep(22.,103.,world.z);
  stone*=1.+face*.116*(relief-.74);
  vec3 warm=stone*vec3(1.19,.796,.584)+vec3(.052,.012,.019);
  warm*=.86+.25*dot(n,normalize(vec3(.72,-.62,.25)));
  color=vec4(mix(stone,warm,hour),1.);
}`;
const skyVertex=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,.999999,1.);
}`;
const skyFragment=`#version 300 es
precision highp float;
uniform vec4 crop;
uniform float hour;
in vec2 uv;
out vec4 color;
void main(){
  vec2 loc=crop.xy+vec2(uv.x-.5,.5-uv.y)*2./crop.zw;
  float t=clamp(loc.y/394.,0.,1.);
  vec3 a=mix(vec3(.285,.506,.815),vec3(.505,.708,.948),loc.x/1536.);
  vec3 sky=mix(a,vec3(.736,.835,.92),t);
  float high=exp(-dot((loc-vec2(630.,96.))/9.,(loc-vec2(630.,96.))/9.));
  sky+=high*vec3(.143,.086,.049);
  sky=mix(sky,mix(vec3(.318,.436,.69),vec3(1.,.702,.421),t),hour);
  color=vec4(sky,1.);
}`;

// A lens with an off-axis optical centre. Travelling sideways changes
// parallax between houses, passes and summits. No screen-space background.
export function belvedere(gl,w,program,tex){
  const mountains=program(surveyVertex,surveyFragment),sky=program(skyVertex,skyFragment);
  let vao,count;
  function geometry(){
    const {points,indices}=ridgeMesh(w);
    count=indices.length;
    vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  }
  return function(out,{x=768,y=531,zoom=1,slide=0,advance=0,rise=0,warm=0,whole=false}){
    if(!vao)geometry();
    const r=Math.min(out.width/1536,out.height/1062);
    const W=whole?Math.round(r*1536):out.width,H=whole?Math.round(r*1062):out.height;
    const fit=Math.max(W/1536,H/1062)*zoom;
    gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo);gl.viewport((out.width-W)>>1,(out.height-H)>>1,W,H);
    if(whole){gl.clearColor(.054,.095,.122,1);gl.clear(gl.COLOR_BUFFER_BIT)}
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0+3);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const p of [mountains,sky]){
      gl.useProgram(p.id);p.send('uniform4f','crop',x,y,2*fit/W,2*fit/H);
      p.send('uniform1f','hour',warm);
      if(p===mountains){
        p.send('uniform1i','rock',3);
        p.send('uniform3f','camera',slide,-260+advance,92+rise);
        gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      }else{
        gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
      }
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,out.width,out.height,0,0,out.width,out.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  };
}
