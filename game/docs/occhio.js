// Optional local inspection. No network, persistence or GPU readback in normal play.
import {screenPoint} from './passi.js'
const vs=`#version 300 es
layout(location=0) in vec3 position;
uniform vec3 eye,forward,right,up;
uniform vec2 scale;
uniform bool distanceMap;
void main(){
 if(distanceMap){
  vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(v,0,1);return;
 }
 vec3 p=position-eye;
 float z=dot(p,forward);
 gl_Position=vec4(vec2(dot(p,right),dot(p,up))*scale/3.,z*1.00018-.180016,z);
}`
const fs=`#version 300 es
precision highp float;
uniform highp sampler2D surface;
uniform bool distanceMap;
out vec4 sampleColor;
void main(){
 ivec2 size=textureSize(surface,0),px=ivec2(gl_FragCoord.xy);
 if(distanceMap){
  float t=texelFetch(surface,px,0).r;
  float metres=.090008/max(0.000001,1.00009-t);
  float q=floor(min(metres,65.535)*1000.+.5);
  sampleColor=vec4(floor(q/256.),mod(q,256.),0.,255.)/255.;return;
 }
 px-=size;
 bool ok=all(greaterThanEqual(px,ivec2(0)))&&all(lessThan(px,size));
 float depth=ok?texelFetch(surface,px,0).r:0.;
 sampleColor=vec4(1.,ok&&gl_FragCoord.z<=depth+0.0000008?1.:0.,0.,1.);
}`
function compile(g){
 const p=g.createProgram()
 for (const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
  const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s)
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
  g.attachShader(p,s);g.deleteShader(s)
 }
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
 return p
}
export function rectangles(W,H){
 const list=[]
 for(const el of document.querySelectorAll('#family button,#racconto button,#racconto p,#racconto small,#toast,.pebble,#targetPlay')){
  const r=el.getBoundingClientRect()
  if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden'||parseFloat(getComputedStyle(el).opacity)<.1)continue
  list.push([r.left*W/innerWidth,r.top*H/innerHeight,r.right*W/innerWidth,r.bottom*H/innerHeight])
 }
 return list
}
export function instrument(onFrame,getUI=rectangles){
 let pg,fb,mask,dist
 return (g,w,W,H,vao,depth,n,framebuffer)=>{
  if(!pg)pg=compile(g)
  if(!fb||fb.width!==3*W||fb.height!==3*H){
   fb?.dispose();fb=framebuffer(W*3,H*3)
   mask=new Uint8Array(W*H*36);dist=new Uint8Array(W*H*4)
  }
  g.bindFramebuffer(g.FRAMEBUFFER,fb.fbo)
  g.activeTexture(g.TEXTURE0+4);g.bindTexture(g.TEXTURE_2D,depth)
  g.useProgram(pg);g.disable(g.DEPTH_TEST);g.disable(g.BLEND)
  const loc=x=>g.getUniformLocation(pg,x)
  const c=[...new Float32Array(w.memory.buffer,w.sceneData(),12)],f=w.readState(83)
  g.uniform1i(loc('surface'),4)
  ;['eye','forward','right','up'].forEach((x,j)=>g.uniform3f(loc(x),...c.slice(j*3,j*3+3)))
  g.uniform2f(loc('scale'),2*f/W,2*f/H)
  g.viewport(0,0,W,H);g.uniform1i(loc('distanceMap'),1)
  g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)
  g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,dist)
  g.uniform1i(loc('distanceMap'),0)
  const [start,end,...head]=new Float32Array(w.memory.buffer,w.figure()+20*w.readState(2),5)
  let centre=screenPoint(w,W,H,...head)
  g.viewport(0,0,3*W,3*H);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  g.enable(g.DEPTH_TEST);g.bindVertexArray(vao)
  if(end>start)g.drawElements(g.TRIANGLES,end-start,n<65535?g.UNSIGNED_SHORT:g.UNSIGNED_INT,start*(n<65535?2:4))
  g.readPixels(0,0,3*W,3*H,g.RGBA,g.UNSIGNED_BYTE,mask)
  g.disable(g.DEPTH_TEST);g.bindVertexArray(null);g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H)
  const ui=getUI(W,H)
  let full=0,visible=0,obscured=0,clipped=false,face=false
  for(let i=0;i<mask.length;i+=4){
   if(!mask[i])continue
   const x=(i/4)%(W*3)-W,y=H*2-1-Math.floor(i/(W*12))
   full++
   if(x===-W||x===2*W-1||y===-H||y===2*H-1)clipped=true
   if(!mask[i+1])continue
   if(ui.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b)){obscured++;continue}
   visible++
   if(centre&&x===Math.floor(centre[0])&&y===Math.floor(centre[1]))face=true
  }
  onFrame({W,H,c,f,full,visible,obscured,clipped,face,centre,ui,ratio:full&&!clipped?visible/full:0},dist,mask)
 }
}
export function road(frame,dist,point){
 const {W,H,c,f,ui}=frame
 const dot=j=>point.reduce((a,v,i)=>a+(v-c[i])*c[j+i],0)
 const z=dot(3),x=Math.floor(W/2+dot(6)*f/z),y=Math.floor(H/2-dot(9)*f/z)
 if(z<.09||x<2||y<2||x>=W-2||y>=H-2)return 'bordo'
 if(ui.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b))return 'ui'
 const i=4*((H-1-y)*W+x)
 return (dist[i]*256+dist[i+1])/1000+.035<z?'coperto':'ok'
}

// Voluntary lab mode. Captures stay in memory until a local download.
export function recording(renderer,w){
 const log=[],queue=[]
 let tick=0
 const dl=document.createElement('button')
 dl.textContent='CAM · 0'
 dl.style.cssText='position:fixed;top:1px;left:0;z-index:90;font:11px system-ui;color:white;background:#202927'
 document.body.append(dl)
 const save=()=>{
  const data={build:'0.51',backend:'WebGL2',source:'rettangoli DOM e profondità',log}
  const link=document.createElement('a')
  link.download='ValDiRame_CAM.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
 }
 dl.onclick=save
 const measure=instrument((f,depth)=>{
  const t=w.readState(0),who=w.readState(2),k=4+6*who
  const p=[w.readState(k),w.readState(k+1),w.readState(k+2)+.10]
  const row={...f,t,who,p,path:[],film:document.body.classList.contains('scena')}
  if(log.length&&(log.at(-1).who!==who||t<log.at(-1).t))queue.length=0
  for(const sample of queue){
   const before=sample.row
   if(t-before.t>=(before.path.length+1)*.4){
    const moving=Math.hypot(p[0]-before.p[0],p[1]-before.p[1])>.04
    before.path.push({dt:t-before.t,point:p,result:moving?road(before,sample.depth,p):'fermo'})
   }
  }
  while(queue.length&&(queue[0].row.path.length===3||queue.length>=Math.min(90,Math.max(3,Math.floor(64000000/depth.length)))))queue.shift()
  queue.push({row,depth:depth.slice()})
  log.push(row)
  if(++tick%5===0)dl.textContent='CAM · '+tick
  if(log.length>=3600){renderer.probe=null;queue.length=0;dl.textContent='Salva CAM'}
 },(W,H)=>{
  const boxes=rectangles(W,H),r=dl.getBoundingClientRect()
  boxes.push([0,0,r.right*W/innerWidth,r.bottom*H/innerHeight])
  return boxes
 })
 renderer.probe=measure
}
