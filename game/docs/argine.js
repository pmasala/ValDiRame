import {instancePage} from './engine3d/residency.js'
// Region-specific instance roots. Sample the identical triangle and slope
// used by the main terrain. No flat image or camera-facing card.
export function bankRoots(land){
 let seed=18053
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function ground(x,y){
   const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
   const k=((i+125)*251+j+125)*9+2
   const a=land[k],b=land[k+2259],c=land[k+2268],d=land[k+9]
   const sx=u>=v?b-a:c-d,sy=u>=v?c-b:d-a
   return [a+sx*u+sy*v,sx,sy]
 }
 const groups=[]
 for(let region=0;region<3;region++){
   const data=[[],[],[]]
   const add=(id,x,y,h)=>{
     const [z,sx,sy]=ground(x,y)
     data[id].push(x,y,z,h,sx,sy,rand(),rand())
   }
   for(let i=0;i<(region?230:355);i++){
     const x=region===0?-20.6+9*rand():region===1?-12.3+7*rand():-4.8+9*rand()
     const y=region===0?19.9+5.7*rand():region===1?-.7+6*rand():-5.8+13*rand()
     const [z]=ground(x,y)
     if(region&&z>-.081&&z<.48){
       const scale=.014+.052*rand()**3
       for(let j=0;j<7;j++){
         const a=rand()*6.283,r=rand()*.32
         add(2,x+r*Math.cos(a),y+r*Math.sin(a),scale*(.29+rand()))
       }
     }
     if(region&&z<.045)continue
     const edge=region===0?Math.abs(y-22.43):region===1?Math.abs(x+8.76+.27*(y-1.6)):Math.max(0,z)*3
     const open=edge<.97
     if(region===1&&open&&rand()<.88)continue
     const size=(open?.029:.077+.055*rand())*(.63+.75*rand())
     for(let j=0;j<11;j++){
       const a=rand()*6.283,r=.34*rand()
       const u=x+r*Math.cos(a),v=y+r*Math.sin(a)
       if(region&&ground(u,v)[0]<.024)continue
       add(0,u,v,size*(.54+.7*rand()))
     }
     if(rand()<(open?.066:.29)&&(!region||z>.085)){
       for(let j=0;j<3;j++)add(1,x+rand()*.17,y+rand()*.17,size*(.94+.54*rand()))
     }
   }
   groups.push(data.map(a=>new Float32Array(a)))
 }
 return groups
}
// Signed receiver bounds include wind, contact and the local ground plane.
// All leaf corners of a single fold share exactly the same attributes.
export function bankIndices(kind){
 if(kind===0)return Uint16Array.from(Array.from({length:4},(_,j)=>
   [0,1,2,0,2,5,1,7,2,2,7,5].map(k=>j*12+k)).flat())
 if(kind===1)return Uint16Array.from([0,1,2,0,2,5,...Array.from({length:9},(_,j)=>
   [0,1,2,2,4,1].map(k=>j*6+6+k)).flat()])
 return Uint16Array.from({length:54},(_,i)=>i)
}
export function bankPass(gl,land){
 let meshes
 const stats={visible:[0,0,0],bytes:[0,0,0],saved:[0,0,0]}
 function create(values,kind){
   const ids=bankIndices(kind),ebo=gl.createBuffer()
   const batches=Array.from({length:3},(_,pass)=>{
     const vao=gl.createVertexArray(),page=instancePage(gl,8)
     gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,page.buffer)
     for(let i=0;i<2;i++){
       gl.enableVertexAttribArray(i)
       gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)
       gl.vertexAttribDivisor(i,1)
     }
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ebo)
     if(!pass)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW)
     return {vao,page}
   })
   const out=new Float32Array(values.length)
   return (view,scene,pass,prog)=>{
     let n=0
     for(let j=0;j<values.length;j+=8){
       const x=values[j],y=values[j+1],z=values[j+2],h=values[j+3]
       if((x-scene[0])**2+(y-scene[1])**2+(z-scene[2])**2>13.01**2)continue
       const r=(kind===2?1.01:4)*h+.005,d=h*1.14+.006+r*(Math.abs(values[j+4])+Math.abs(values[j+5]))
       if(pass===2?!view.casts(x,y,z,r,d,scene):
         (!view.visible(x,y,pass===1?-z:z,r,d)||(pass===1?z+d<0:view.behind?.(x,y,z,r,d))))continue
       for(let k=0;k<8;k++)out[n++]=values[j+k]
     }
     const {vao,page}=batches[pass]
     stats.saved[pass]+=(values.length-n)/8*ids.length/3
     if(!n)return
     gl.bindVertexArray(vao)
     stats.bytes[pass]+=page.update(out,n/8);stats.visible[pass]+=n/8
     prog.send('uniform1i','kind',kind)
     gl.drawElementsInstanced(gl.TRIANGLES,ids.length,gl.UNSIGNED_SHORT,0,n/8)
   }
 }
 function submit(shot,prog,view,scene,pass){
   if(!meshes)meshes=bankRoots(land).map(data=>data.map(create))
   stats.visible[pass]=stats.bytes[pass]=stats.saved[pass]=0
   for(const draw of meshes[shot-1])draw(view,scene,pass,prog)
 }
 submit.stats=stats
 return submit
}
export const bankVertexGLSL=`
layout(location=0) in vec4 site;
layout(location=1) in vec4 soil;
uniform int kind;
out vec3 world,paint;
out float relief;
const vec2 leaf[12]=vec2[](vec2(0,0),vec2(-1,.50),vec2(0,.41),
 vec2(0,0),vec2(0,.41),vec2(1,.50),
 vec2(-1,.50),vec2(0,1),vec2(0,.41),
 vec2(0,.41),vec2(0,1),vec2(1,.50));
void main(){
 float h=site.w,s=soil.z,k=soil.w;
 int i=gl_VertexID;
 float theta=6.2831853*s;
 vec3 p=site.xyz;
 float dist=length(eye-p);
 float fade=1.-smoothstep(8.,13.,dist);
 h*=fade;
 vec2 delta;
 if(kind==2){
   // A six-sided eroded stone. The crown and shoulders share their edges.
   int j=i%9;
   float ring=j==0?0.:(j==4||j==7||j==8?1.:.76);
   float stepAngle=float(i/9+(j==2||j==5||j==6||j==7?1:0));
   float a=stepAngle*1.04719755;
   vec2 v=vec2(cos(a),sin(a));
   vec2 axis=vec2(cos(theta),sin(theta));
   delta=(axis*v.x+vec2(-axis.y,axis.x)*v.y*(.50+.34*k))*ring*h;
   p.z+=h*(ring==0.?.56:ring<1.?.33+.066*dot(v,axis):-.22);
   relief=1.-ring*.46;
   paint=mix(vec3(.24,.25,.24),vec3(.77,.655,.46),k)*(.86+.26*s);
 }else{
   float wind=gust(site.xy,.075);
   vec2 outward=site.xy-posedRoot.xy;
   float press=max((1.-smoothstep(.06,.34,length(outward)))*(1.-smoothstep(.14,.46,abs(posedRoot.z-p.z))),
                  1.-smoothstep(.12,.38,length(site.xy-people.xy)));
   float guard=1.-smoothstep(.11,.35,length(cross(site.xyz-eye,normalize(focalPoint.xyz-eye))));
   h*=1.-.74*max(press,guard);
   float sway=wind*(.36+.19*sin(time*2.7+site.y*.91+theta));
   vec2 move=vec2(.28,.96)*sway+press*outward*2.9;
   if(kind==0){
     vec2 q=leaf[i%12];
     float a=theta+float(i/12)*2.399963;
     vec2 radial=vec2(cos(a),sin(a));
     float t=q.y,fold=abs(q.x);
     float variation=fract(k*72.+float(i/12)*.76);
     float width=.072+.144*k;
     delta=h*(radial*t*(.28+.58*t)+move*t*t+vec2(-radial.y,radial.x)*q.x*width);
     p.z+=h*(t*(1.46-.61*t)*(.48+.64*variation)-.107*fold)-.002;
     relief=.46+.49*t-.14*fold;
     vec3 low=mix(vec3(.048,.159,.079),vec3(.24,.36,.076),s);
     vec3 tip=mix(vec3(.33,.56,.165),vec3(.83,.78,.26),k);
     paint=mix(low,tip,t)*(.88+.21*variation);
   }else{
     int j=(i-6)/6;
     float a=theta+float(j)*.6981317;
     vec2 radial=vec2(cos(a),sin(a));
     if(i<6){
       float top=i==2||i==4||i==5?1.:0.;
       delta=h*(move*top+radial*(i==0||i==3||i==5?-.014:.014));
       p.z+=h*top;
       paint=vec3(.23,.41,.13);relief=.56;
     }else{
       int v=(i-6)%6;
       float t=v==0?0.:v==4?1.:.59;
       float side=v==1||v==5?-1.:v==2||v==3?1.:0.;
       delta=h*(move+.181*(radial*t+vec2(-radial.y,radial.x)*side*.28));
       p.z+=h*(1.+.046*t*t+.029*side*sin(a));
       relief=1.;
       paint=mix(vec3(.97,.54,.065),k>.32?vec3(1.,.945,.794):vec3(.94,.63,.95),smoothstep(.17,.55,t));
     }
   }
 }
 world=p+vec3(delta,dot(delta,soil.xy));
 gl_Position=project(world);
}
`
export const bankFragmentGLSL=`
uniform int kind;
in vec3 world,paint;
in float relief;
out vec4 ink;
void main(){
 if(pass==1&&world.z<0.)discard;
 vec3 v=normalize(eye-world),n=normalize(cross(dFdx(world),dFdy(world)));
 n=faceforward(n,-v,n);
 float lit=day*(1.-.7*overcast)*(1.-.78*shadow(world));
 vec3 c=paint*tint;
 if(kind==2){
   float wetness=1.-smoothstep(.016,.175,world.z);
   float grain=pigmentNoise(world.xy*82.);
   c*=relief*(.75+.27*lit+.25*grain)*(1.-wetness*.29);
   c+=vec3(.87,.75,.49)*lit*dielectric(n,v,sun,.59-.21*wetness);
   c+=vec3(.12,.16,.17)*wetness*pow(1.-clamp(dot(n,v),0.,1.),3.);
 }else{
   c*=.43+.75*relief;
   c*=.72+.35*lit*abs(dot(n,sun));
   c+=paint*vec3(.66,.53,.18)*lit*max(0.,-dot(n,sun))*relief;
   c+=vec3(.12,.142,.037)*lit*pow(max(0.,dot(-v,sun)),3.)*relief;
 }
 ink=vec4(atmosphere(c,world,distance(eye,world)),1.);
}
`
