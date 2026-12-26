// Two colour-only targets. Alpha stores logarithmic axial depth for rejection.
// No drawing to a texture being sampled. Owned and released by a single view.
export function historyState(){
  let last=null
  return {
    clear(){last=null},
    advance(scene,scale,tag,dt,width,height,clock){
      const prev=last
      last={basis:scene.slice(0,12),sun:scene.slice(12,17),scale,tag,width,height,clock,stamp:scene[17]}
      if(!prev||tag!==prev.tag||width!==prev.width||height!==prev.height||
          !(dt>0&&dt<.095)||clock-prev.clock>350||clock<prev.clock||
          Math.abs(scene[17]-prev.stamp)>.15||scene[17]<prev.stamp||
          Math.abs(prev.scale[1]/scale[1]-1)>.075)return null
      const b=prev.basis
      if(Math.hypot(scene[0]-b[0],scene[1]-b[1],scene[2]-b[2])>.44||
          scene[3]*b[3]+scene[4]*b[4]+scene[5]*b[5]<.983||
          scene[9]*b[9]+scene[10]*b[10]+scene[11]*b[11]<.983||
          prev.sun.some((v,i)=>Math.abs(scene[i+12]-v)>.08))return null
      return prev
    }
  }
}
export const historyGLSL=`
uniform sampler2D historyTex;
uniform vec3 oldEye,oldForward,oldRight,oldUp;
uniform vec2 oldScale;
uniform float retention;
float packDistance(float z){return clamp(log2(z+1.)/10.,0.,1.);}
vec3 integrate(vec3 colour,vec2 at,vec3 point,vec2 pixel,float moving){
  if(retention<=0.)return colour;
  vec3 rel=point-oldEye;
  float z=dot(oldForward,rel);
  if(z<.09)return colour;
  vec2 prev=.5+.5*oldScale*vec2(dot(rel,oldRight),dot(rel,oldUp))/z;
  if(any(greaterThan(abs(prev-.5),.5-pixel)))return colour;
  vec4 old=texture(historyTex,prev);
  float mismatch=abs(packDistance(z)-old.a);
  float reliable=1.-smoothstep(.002,.005,mismatch);
  // Clamp in the current edge neighbourhood, translated by the local
  // finish, to protect small highlights and faces at disocclusions.
  vec3 centreRGB=sceneColour(at).rgb;
  vec3 lo=vec3(0.),hi=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 delta=vec2((i&1)*2-1,(i>>1)*2-1)*pixel*.85;
    vec3 diff=sceneColour(at+delta).rgb-centreRGB;
    lo=min(lo,diff);hi=max(hi,diff);
  }
  float contrast=length(old.rgb-colour);
  float travelPx=length((prev-at)/pixel);
  // Short camera travel allows a tighter temporal estimate at stable depths.
  float steady=(1.-smoothstep(.85,3.8,travelPx))*reliable;
  float keep=mix(retention,min(.90,retention*1.33),steady)*reliable*(1.-.88*moving);
  keep*=1.-.92*smoothstep(.14,.41,contrast);
  keep*=1.-smoothstep(15.,56.,travelPx);
  return colour+clamp(old.rgb-colour,lo-.019,hi+.019)*keep;
}
`
export const presentGLSL=`#version 300 es
precision highp float;
uniform highp sampler2D canvasTex;
uniform float motionGain;
out vec4 ink;

// Separate a coherent edge from an unresolved local extremum.
// The bounded contrast adjustment never enters the reprojection buffers.
void main(){
  vec2 du=1./vec2(textureSize(canvasTex,0));
  vec2 uv=gl_FragCoord.xy*du;
  vec2 x=vec2(du.x,0.), y=vec2(0.,du.y);
  vec3 c=texture(canvasTex,uv).rgb;
  vec3 l=texture(canvasTex,uv-x).rgb,r=texture(canvasTex,uv+x).rgb;
  vec3 a=texture(canvasTex,uv-y).rgb,b=texture(canvasTex,uv+y).rgb;
  vec3 nearAvg=(a+b+l+r)*.25;
  vec3 lo=min(min(a,b),min(l,r)),hi=max(max(a,b),max(l,r));
  vec3 lum=vec3(.27,.64,.09);
  float grad=abs(dot(a-b,lum))+abs(dot(l-r,lum));
  float peak=abs(dot(c-nearAvg,lum));
  float stillEdge=1.-smoothstep(.026,.12,grad-peak);
  float alias=smoothstep(.011,.09,peak)*stillEdge;
  vec3 diag=.25*(texture(canvasTex,uv+du).rgb+texture(canvasTex,uv-du).rgb+
       texture(canvasTex,uv+vec2(du.x,-du.y)).rgb+texture(canvasTex,uv+vec2(-du.x,du.y)).rgb);
  vec3 quiet=mix(c,mix(nearAvg,diag,.49),mix(.465,.26,motionGain)+.29*alias);
  vec3 wide=(texture(canvasTex,uv+2.35*du).rgb+texture(canvasTex,uv-2.35*du).rgb+
       texture(canvasTex,uv+2.35*vec2(du.x,-du.y)).rgb+texture(canvasTex,uv+2.35*vec2(-du.x,du.y)).rgb)*.25;
  float detail=dot(quiet-wide,lum);
  float recover=clamp(detail,-.068,.068)*mix(.26,.46,motionGain)*(1.-alias);
  ink=vec4(clamp(quiet+recover,min(c,lo),max(c,hi)),1.);
}
`;
