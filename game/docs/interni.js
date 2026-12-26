import {walls} from './pareti.js?v=23';
import {worldPanel} from './occlusione.js?v=23';
import {stream,fit} from './stanze.js?v=20';
const vs=`
layout(location=0) in vec3 v;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 color;
layout(location=3) in vec2 uv;
uniform vec4 site,hinge,swivel;
uniform int kind;
out vec3 localPos,n,C,world;
out vec2 st;
vec3 transform(vec3 v){return vec3(mat2(swivel.x,swivel.y,-swivel.y,swivel.x)*vec2(v.x,-v.z),v.y);}
void main(){
 localPos=transform(v)+hinge.xyz;
 localPos.xy+=swivel.zw*clamp(hinge.w-localPos.z,0.,1.4)*(.067+.054*sin(time*2.39+v.x*3.1+v.z*2.7));
 vec3 direction=vec3(-site.w,site.w,1.);
 world=site.xyz+direction*localPos;n=transform(normal)*direction;st=uv;C=color.rgb;
 gl_Position=project(world);
}`;
const fs=`
in vec3 localPos,n,C,world;
in vec2 st;
out vec4 ink;
uniform int kind,mapped;
uniform float amount;
uniform sampler2D atlas;
uniform highp sampler3D volume;
uniform vec3 grid,inverseSize;
uniform vec4 site,fireplace,lamps[9],openings[10];
float satpow(float x,float k){return pow(clamp(x,0.,1.),k);}
void main(){
 vec3 N=normalize(n),E=normalize(eye-world);
 if(dot(N,E)<0.)N=-N;
 float d=distance(eye,world);
 vec3 a=C;
 float shine=.032;
 if(mapped>0){
  vec3 b=texture(atlas,st).rgb;
  float l=dot(b,vec3(.29,.55,.16));
  if(kind==1){a*=pow(b,vec3(1.86))*vec3(1.08,1.38,1.58);shine=.11;}
  else if(kind==11)a=pow(b,vec3(1.58));
  else if(kind==13){a=pow(b,vec3(1.8))*.72;shine=.6;}
  else a=pow(b,vec3(2.04))*1.23;
  vec3 dp1=dFdx(world),dp2=dFdy(world);
  vec3 b1=cross(dp2,N),b2=cross(N,dp1);float det=dot(dp1,b1);
  N=normalize(abs(det)*N-sign(det)*(kind==12?.015:.004)*(b1*dFdx(l)+b2*dFdy(l))+N*1e-10);
 }else if(kind==2||kind==0){
   vec2 xy=localPos.xy+vec2(.71,1.43)*localPos.z;
   a*=.74+.56*pigmentNoise(xy*19.)+.11*pigmentNoise(xy*87.);
 }
 if(kind==3||kind>=22)shine=kind==22?.69:1.04;
 vec3 q=world-fireplace.xyz;
 float flick=.94+.085*sin(time*7.7)+.043*sin(time*13.3+q.x);
 float fire=3.12*flick/(.48+dot(q,q)*1.58);
 vec3 at=(localPos-grid)*inverseSize;
 vec4 gi=texture(volume,clamp(at,vec3(.01),vec3(.99)));gi*=gi;
 float room=1.-smoothstep(.456,.51,max(abs(at.x-.5),max(abs(at.y-.5),abs(at.z-.5))));
 if(site.y==22.){
   vec3 shell=abs(localPos-vec3(0.,2.65,2.4));
   room=1.-smoothstep(-.02,.16,max(shell.x-4.1,max(shell.y-2.65,shell.z-2.46)));
   gi.a*=.72+.28*smoothstep(.04,.41,min(4.14-shell.x,2.73-shell.y));
 }
 vec3 indirect=vec3(.67,.95,1.48)*gi.r*day+vec3(1.38,.67,.23)*gi.g+gi.b*vec3(1.1,.26,.061);
 float ao=mix(.98,.19+.86*gi.a,room);
 vec3 light=mix(tint*.78,vec3(.035,.048,.083)+day*vec3(.087,.114,.174)+indirect,room)*ao;
 vec3 sunColor=mix(vec3(1.43,1.22,.93),vec3(2.9,1.68,.74),gold);
 light+=day*(1.-shadow(world+N*.013))*(1.-.86*overcast)*sunColor*max(.0,dot(N,sun));
 light+=vec3(1.38,.471,.075)*ao*fire*(.135+.865*max(0.,dot(N,normalize(-q))));
 vec3 spec=shine*vec3(.16,.18,.234)*(.44+.56*day)*ao;
 spec+=shine*fire*vec3(1.87,.69,.14)*satpow(dot(N,normalize(E-normalize(q))),31.);
 for(int i=0;i<9;i++){
  if(lamps[i].w==0.)break;
  vec3 p=lamps[i].xyz-world;
  float k=lamps[i].w/(.39+1.69*dot(p,p));
  light+=k*vec3(1.38,.669,.206)*(.165+.835*max(dot(N,normalize(p)),.0));
  spec+=k*shine*vec3(1.,.66,.25)*satpow(dot(N,normalize(E+normalize(p))),39.);
 }
 for(int i=0;i<10;i++){
  if(openings[i].w==0.)break;
  vec3 p=openings[i].xyz-world;
  float k=openings[i].w/(.43+dot(p,p))*day;
  light+=vec3(.53,.87,1.29)*k*(.21+.79*max(dot(N,normalize(p)),0.));
  spec+=shine*k*satpow(dot(N,normalize(E+normalize(p))),42.);
 }
 if(kind==24||kind==23)spec*=mix(vec3(1.),a*1.49,.62);
 vec3 c=1.-exp(-(a*light+spec));
 float alpha=amount;
 if(kind==5){
   vec3 R=reflect(-E,N);
   alpha=.15+.41*satpow(1.-abs(dot(N,E)),3.);
   c=mix(vec3(.073,.19,.24),vec3(.31,.63,.94),smoothstep(-.4,.51,R.z))*day+.42*spec;
   c+=vec3(.89,.36,.065)*satpow(dot(R,normalize(-q)),54.);
 }
 if(kind==4)c=vec3(1.,.76+.06*sin(time*12.7),.26);
 if(kind==10)c=vec3(.97,.178,.012)*flick*(.82+.19*sin(4.5*time+world.x*39.));
 vec2 A=world.xy-people.xy,B=world.xy-people.zw;
 if(abs(N.z)>.94&&world.z<centre.z-.89)c*=.63+.37*smoothstep(.02,.38,min(dot(A,A),dot(B,B)));
 ink=vec4(atmosphere(pow(max(c,vec3(0.)),vec3(.492)),world,d),alpha);
}`;
export function interni(gl,w,program,shader,io){
 const main=program(shader.common+vs,shader.common+shader.lighting+fs);
 const noise=gl.createTexture(),cloud=new Uint8Array(48**3*4);
 let seed=37;
 for(let j=0;j<cloud.length;j++){seed=Math.imul(seed,1664525)+1013904223>>>0;cloud[j]=seed>>>24}
 gl.activeTexture(gl.TEXTURE0+12);gl.bindTexture(32879,noise);
 gl.texImage3D(32879,0,gl.RGBA8,48,48,48,0,gl.RGBA,gl.UNSIGNED_BYTE,cloud);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(32879,k,gl.LINEAR);
 const target=gl.TEXTURE_2D,vol=32879;
 function material(key,{x,y,pixels}){
   const tex=gl.createTexture();
   gl.activeTexture(gl.TEXTURE0+10);gl.bindTexture(target,tex);
   gl.texImage2D(target,0,gl.RGBA8,x,y,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,p,33648);
   gl.generateMipmap(target);return tex

 }
 function release(live){
  gl.deleteBuffer(live.vbo);gl.deleteBuffer(live.ibo);gl.deleteVertexArray(live.vao);gl.deleteTexture(live.probe);
 }
 function build({id,h,d,geo,maps,world}){
  const batches=d.chunks;
  // Bound each draw in its own hinge space once. A moving shutter's centre
  // is rotated at draw time, without changing its vertex stream or order.
  const dv=new DataView(geo.buffer,geo.byteOffset,d.vertexBytes);
  const [vb,ib,saved,rects]=walls[h.id]||[];
  const valid=vb===d.vertexBytes&&ib===d.indexBytes&&saved.length===batches.length;
  const panels=valid?rects.map(p=>worldPanel(h,p)):null;
  for(let i=0;i<batches.length;i++){
    const g=batches[i];
    g.tex=maps.get(g.tex);
    if(valid){
      const [x,y,z,half,r]=saved[i];g.box={x,y,z,h:half,r};continue;
    }
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=40*g.first,end=i+40*g.n;i<end;i+=40){
      const x=dv.getFloat32(i,true),y=dv.getFloat32(i+4,true),z=dv.getFloat32(i+8,true);
      x0=Math.min(x,x0);x1=Math.max(x,x1);
      y0=Math.min(y,y0);y1=Math.max(y,y1);
      z0=Math.min(z,z0);z1=Math.max(z,z1);
    }
    const margin=g.curtain?.19:.005;
    g.box={x:(x0+x1)*.5,y:(y0+y1)*.5,z:(z0+z1)*.5,h:(y1-y0)*.5+.005,
      r:.5*(g.angle?Math.hypot(x1-x0,z1-z0):Math.max(x1-x0,z1-z0))+margin};
  }
  const va=geo.subarray(0,d.vertexBytes),ia=geo.subarray(d.vertexBytes,d.vertexBytes+d.indexBytes);
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffer=(t,v)=>{const a=gl.createBuffer();gl.bindBuffer(t,a);gl.bufferData(t,v,gl.STATIC_DRAW);return a};
  const vbo=buffer(gl.ARRAY_BUFFER,va),ibo=buffer(gl.ELEMENT_ARRAY_BUFFER,ia);
  for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,12);
  gl.vertexAttribPointer(2,4,gl.UNSIGNED_SHORT,true,40,24);gl.vertexAttribPointer(3,2,gl.FLOAT,false,40,32);
  gl.bindVertexArray(null);
  const pr=d.probes;
  const probe=gl.createTexture();gl.activeTexture(gl.TEXTURE0+11);gl.bindTexture(vol,probe);
  gl.texImage3D(vol,0,gl.RGBA8,...(pr?pr.size:[1,1,1]),0,gl.RGBA,gl.UNSIGNED_BYTE,pr?geo.subarray(d.vertexBytes+d.indexBytes):new Uint8Array([132,84,38,227]));
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(vol,k,gl.LINEAR);
  const lamps=new Float32Array(36),windows=new Float32Array(40);
  d.lights.slice(0,9).forEach((l,j)=>lamps.set([...world(l),l[3]],j*4));
  return {id,h,d,pr,panels,batches,vao,vbo,ibo,probe,lamps,windows,white:maps.values().next().value};
 }
 const rooms=stream(w,io,material,build,release);
 function mask(surface,amount){
  const live=rooms.model();
  surface.send('uniform4f','brassFire',...(live?[...live.h.fire,amount]:[0,0,0,0]))
 }
 function draw(use,live,glass=false,view){
  if(!live)return;
  const {h,pr,probe,d,batches,vao,lamps,windows}=live;
  use(main,0);
  const u=(name,...v)=>main.send('uniform'+v.length+'f',name,...v);
  const integer=(name,i)=>main.send('uniform1i',name,i);
  u('site',h.x,h.y,h.z,h.s);u('amount',live.amount);
  u('grid',...(pr?pr.origin.map(v=>v-pr.step*.5):[-5,-2,-1]));
  u('inverseSize',...(pr?pr.size.map(v=>1/(pr.step*v)):[.1,.12,.15]));
  gl.activeTexture(gl.TEXTURE0+11);gl.bindTexture(vol,probe);integer('volume',11);integer('atlas',10);
  gl.activeTexture(gl.TEXTURE0+10);
  const fireData=[...h.fire,d.fire.size];
  u('fireplace',...fireData);
  main.send('uniform4fv','lamps[0]',lamps);
  windows.fill(0);
  fit(w,d);
  const who=4+6*w.readState(2),x=w.readState(who),y=w.readState(who+1);
  d.openings.filter(o=>o.id[0]==='F'||o.t>.01).sort((a,b)=>Math.hypot(a.world[0]-x,a.world[1]-y)-Math.hypot(b.world[0]-x,b.world[1]-y)).slice(0,10).forEach((o,i)=>windows.set([...o.world,Math.min(1.7,o.width*o.height)*((o.id[0]==='F'?.7:0)+.34*o.t)],i*4));
  main.send('uniform4fv','openings[0]',windows);
  gl.bindTexture(target,live.white);gl.bindVertexArray(vao);
  if(glass){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
  let bound=live.white,lastKind=-1,mapped=-1;
  for(let i=0;i<batches.length;i++){
   const group=batches[i],o=d.openings[group.op];
   if((group.kind===5)!==glass)continue;
   const r=group.angle?o.t*group.angle:0,m=group.curtain?o.t:0,a=m?o.side*Math.PI*.5:0;
   const c=Math.cos(r),s=Math.sin(r),box=group.box,b=group.base;
   if(view&&!view.visible(h.x-h.s*(b[0]+c*box.x+s*box.z),
      h.y+h.s*(b[1]+s*box.x-c*box.z),h.z+b[2]+box.y,box.r,box.h))continue;
   u('swivel',c,s,-Math.sin(a)*m,Math.cos(a)*m);
   u('hinge',...group.base,m?o.center[2]+o.height*.5:-1);
   if(lastKind!==group.kind)integer('kind',lastKind=group.kind);
   if(mapped!==Number(!!group.tex))integer('mapped',mapped=Number(!!group.tex));
   if(group.tex&&group.tex!==bound)gl.bindTexture(target,bound=group.tex);
 
   gl.drawElements(gl.TRIANGLES,group.count,gl.UNSIGNED_INT,group.offset);
  }

  gl.bindVertexArray(null);gl.depthMask(true);gl.disable(gl.BLEND)
 }
 const addresses=new Float32Array(8*3);
 function glow(pr,amount){
  addresses.fill(0);
  let i=0;
  for(const {h,amount:coverage} of rooms.visible){
   addresses[i++]=h.x;addresses[i++]=h.y;addresses[i++]=coverage;
  }
  pr.send('uniform3fv','addresses[0]',addresses);
  const live=rooms.model();
  gl.activeTexture(gl.TEXTURE0+12);gl.bindTexture(32879,noise);
  pr.send('uniform1i','grain',12);
  pr.send('uniform1f','roomWeight',amount);
  if(!live||!amount){pr.send('uniform4f','brassFire',0,0,0,0);return}
  const {h,d}=live,a=d.fire.dir*Math.PI*.5;
  pr.send('uniform4f','brassFire',...h.fire,d.fire.size);
  pr.send('uniform3f','axisF',-h.s*Math.sin(a),-h.s*Math.cos(a),0)
 }
 return {...rooms,draw,mask,glow}
}
