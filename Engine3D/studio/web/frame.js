// Display-referred pipeline. Incoming distances are positive axial metres.
// Coarse tiers use the existing taps. No additional framebuffer is needed.
export const hierarchyGLSL=`
uniform vec4 studioSubject; // world anchor and enclosing radius
uniform float studioQuality;
vec3 separatePlanes(vec3 c, vec3 point, float z, float focus, vec3 adjacent, vec3 env){
  float valid=step(.01,studioSubject.w);
  float nearHero=valid*(1.-smoothstep(.6,1.08,distance(point,studioSubject.xyz)/max(.01,studioSubject.w)));
  float farLayer=smoothstep(.35,6.8,z-focus);
  float scene=1.-nearHero;
  float mute=scene*(.10+.59*farLayer);
  float l=dot(c,vec3(.25,.65,.1));
  float contrast=clamp(dot(adjacent-c,vec3(.25,.65,.10)),-.12,.12);
  c+=contrast*mute*(.46+.33*studioQuality);
  c=mix(c,vec3(l),.26*mute);
  vec3 air=clamp(env*.57+vec3(.21,.29,.34),.0,1.);
  c=mix(c,air,.235*farLayer*scene*(1.-smoothstep(41.,160.,z)));
  // A soft key on the action, with bounded highlights.
  c+=nearHero*c*(1.-c)*vec3(.31,.255,.19);
  return clamp(c,0.,1.);
}
`
// No full-screen velocity texture. Per-instance motion from the previous
// animated anchors, weighted in world space. A local field can also be
// replaced by the host with an exact motion stream for skinned meshes.
export const localMotionGLSL=`
uniform vec4 motionNow[6],motionDelta[6];
uniform int motionCount;
vec4 displacement(vec3 p){
 vec3 v=vec3(0.);
 float total=0.,face=0.;
 if(motionCount==0||distance(p,motionNow[1].xyz)>1.25)return vec4(0.);
 for(int i=0;i<6;i++){
   if(i>=motionCount)break;
   vec3 q=p-motionNow[i].xyz;
   float t=max(0.,1.-dot(q,q)*motionNow[i].w);
   float w=t*t*motionDelta[i].w;
   if(i==0)face=t;
   v+=w*motionDelta[i].xyz;total+=w;
 }
 return vec4(v/max(.04,total),face);
}
float trustDepth(float currentZ,float previousZ){
 float e=abs(currentZ-previousZ);
 return 1.-smoothstep(.009+.003*currentZ,.022+.011*currentZ,e);
}
`
export function motionField(radii=[.229,.39,.139,.139,.139,.139]){
 if(radii.length!==6||radii.some(r=>!(r>0&&Number.isFinite(r))))throw RangeError('radii')
 const now=new Float32Array(24),delta=new Float32Array(24)
 let ready=false
 return {now,delta,clear(){ready=false},update(pose,cut=false){
   if(pose.length!==18)throw RangeError('six xyz anchors required')
   let valid=ready&&!cut
   for(let i=0;i<6;i++){
     let d2=0
     for(let k=0;k<3;k++){
       const j=4*i+k,x=pose[i*3+k]
       if(!Number.isFinite(x)){ready=false;throw RangeError('non-finite anchor')}
       delta[j]=now[j]-x;now[j]=x;d2+=delta[j]**2
     }
     if(d2>.36)valid=false
     now[4*i+3]=1/radii[i]**2;delta[4*i+3]=i===1?1:3.5
   }
   if(!valid)delta.fill(0)
   ready=true
   return valid
 }}
}
export const contactGLSL=`
uniform vec4 impactPoint[4];
float groundContact(vec3 p){
 float shade=0.;
 if(distance(p,motionNow[1].xyz)>1.25)return 1.;
 for(int i=0;i<4;i++){
   vec3 d=p-impactPoint[i].xyz;
   float f=max(0.,1.-dot(d.xy,d.xy)*115.-abs(d.z)*15.);
   shade=max(shade,f*f*impactPoint[i].w);
 }
 return 1.-.33*shade;
}
`

// Host provides sceneColour(uv) and ping-pong history targets. Store
// packDistance in history alpha. A zero retention invalidates the history.
export const temporalGLSL=`
${localMotionGLSL}
uniform sampler2D historyTex;
uniform vec3 oldEye,oldForward,oldRight,oldUp;
uniform vec2 oldScale;
uniform float retention;
float packDistance(float z){return clamp(log2(z+1.)/10.,0.,1.);}
vec3 integrate(vec3 colour,vec2 at,vec3 point,vec2 pixel,float moving){
  if(retention<=0.)return colour;
  vec4 warp=displacement(point);vec3 rel=point+warp.xyz-oldEye;
  float z=dot(oldForward,rel);
  if(z<.09)return colour;
  vec2 prev=.5+.5*oldScale*vec2(dot(rel,oldRight),dot(rel,oldUp))/z;
  if(any(greaterThan(abs(prev-.5),.5-pixel)))return colour;
  vec4 old=texture(historyTex,prev);

  float reliable=trustDepth(z,exp2(old.a*10.)-1.);
  // Clamp in the current edge neighbourhood, translated by the local
  // finish, to protect small highlights and faces at disocclusions.
  vec3 centreRGB=sceneColour(at).rgb;
  vec3 lo=vec3(0.),hi=vec3(0.),residual=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 delta=vec2((i&1)*2-1,(i>>1)*2-1)*pixel*.85;
    vec3 diff=sceneColour(at+delta).rgb-centreRGB;
    lo=min(lo,diff);hi=max(hi,diff);residual+=diff;
  }
  float contrast=length(old.rgb-colour);
  float travelPx=length((prev-at)/pixel);
  // Short camera travel allows a tighter temporal estimate at stable depths.
  float steady=(1.-smoothstep(.85,3.8,travelPx))*reliable;
  // Use symmetric residuals only on low-contrast, static surfaces.
  // Never reuse a history sample to damp an emergent silhouette.
  float fineSurface=1.-smoothstep(.085,.18,max(max(hi.x-lo.x,hi.y-lo.y),hi.z-lo.z));
  float stable=fineSurface*steady*(1.-moving)*(1.-warp.w);
  float keep=mix(retention,min(.91+.052*stable,retention*1.4),steady)*reliable*(1.-.88*moving);
  colour+=.079*stable*residual;
  keep*=1.-.92*smoothstep(.14,.41,contrast);
  keep*=1.-smoothstep(15.,56.,travelPx);
  keep*=1.-.91*warp.w;
  return colour+clamp(old.rgb-colour,lo-.019-.036*stable,hi+.019+.036*stable)*keep;
}
`
