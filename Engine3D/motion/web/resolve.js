// 85. Display-referred colour. Sample the colour and depth of one frame
// through the host's colourAt and depthAt. Focus / radius in forward metres.
// One render pass. No motion vectors, framebuffer or history allocation.
export const resolveGLSL=`
uniform vec4 focusMotion; // positive depth, isolated radius, daylight, quality
float instantFocus(float z){
  return step(.01,focusMotion.y)*(1.-smoothstep(.72,1.3,abs(z-focusMotion.x)/max(.01,focusMotion.y)));
}
vec3 silkEdge(vec3 c,vec2 at,vec2 px,float z){
  // Select the lower-contrast tangent. Reject crossing a silhouette.
  vec3 left=colourAt(at-vec2(px.x,0.)),rightTap=colourAt(at+vec2(px.x,0.));
  vec3 bottom=colourAt(at-vec2(0.,px.y)),top=colourAt(at+vec2(0.,px.y));
  vec3 axis=vec3(.236,.678,.086);
  vec2 slope=vec2(dot(left-rightTap,axis),dot(bottom-top,axis));
  vec2 tangent=vec2(-slope.y,slope.x)*inversesqrt(dot(slope,slope)+.0001);
  vec2 offset=px*tangent*.85;
  vec3 sum=c;float mass=1.;
  for(int i=0;i<2;++i){
    vec2 sampleAt=at+float(2*i-1)*offset;
    float dz=abs(depthAt(sampleAt)-z);
    float support=1.-smoothstep(.002+z*.002,.016+z*.004,dz);
    sum+=colourAt(sampleAt)*support;mass+=support;
  }
  float agree=smoothstep(.04,.19,length(slope));
  vec3 around=.25*(left+rightTap+top+bottom);
  vec3 fine=clamp(c-around,vec3(-.054),vec3(.054));
  // Do not sharpen an isolated pinprick in a moving lock.
  float peak=smoothstep(.04,.18,abs(dot(c-around,axis)));
  vec3 quiet=mix(c+.18*fine,around,.31*peak*(1.-agree));
  return mix(quiet,sum/mass,.59*agree);
}
vec3 paintMotion(vec3 developed,vec2 at,vec2 px,float z,float focus,float nearActor){
  float sunlight=clamp(focusMotion.z,0.,1.);
  float closeup=instantFocus(z);
  float quality=clamp(focusMotion.w,0.,1.);
  if(closeup>.001){
    // Use the surface pigment for facial planes. Screen-space bounce and
    // cavity estimates at overlapping lids and cheeks are unreliable here.
    vec3 surface=colourAt(at);
    if(quality>.45)surface=silkEdge(surface,at,px,z);
    float l=dot(surface,vec3(.241,.68,.079));
    float warm=smoothstep(.31,.83,l);
    vec3 lifted=mix(vec3(.84,.925,1.09),vec3(1.025,1.017,.978),warm)*surface;
    lifted+=vec3(.015,.016,.026)*(1.-warm);
    lifted-=.48*max(lifted-.865,vec3(0.));
    float umber=smoothstep(.06,.32,surface.r-surface.g);
    lifted*=mix(vec3(1.),vec3(.959,.98,1.025),umber*sunlight);
    // Keep fine pelt gradients under the stronger daylight lobe.
    lifted+=vec3(.034,.026,.016)*smoothstep(.15,.43,l)*(1.-smoothstep(.43,.69,l));
    developed=mix(developed,lifted,closeup);
  }
  float behind=smoothstep(.45,8.5,z-focus)*(1.-nearActor);
  float l=dot(developed,vec3(.245,.671,.084));
  float shade=1.-smoothstep(.11,.55,l);
  vec3 ink=developed*mix(vec3(.78,.932,1.09),vec3(1.038,1.01,.966),1.-shade)
          +vec3(.014,.019,.035)*shade;
  float leaf=smoothstep(.008,.165,developed.g-developed.r);
  vec3 veil=mix(vec3(.34,.50,.61),vec3(.74,.82,.79),smoothstep(.1,.82,l));
  ink=mix(ink,veil,(.18+.09*leaf)*behind);
  ink+=vec3(.039,.022,.005)*nearActor*smoothstep(.21,.59,l);
  vec3 c=mix(developed,ink,sunlight*(.88-.62*closeup));
  return clamp(c,0.,1.);
}
`
export function focusParams(distance,isolated,daylight,tier,target=new Float32Array(4)){
 if(![distance,daylight,tier].every(Number.isFinite))throw new RangeError("focus")
 target[0]=Math.max(.05,distance)
 target[1]=isolated?Math.min(.62,.42*target[0]):0
 target[2]=Math.min(1,Math.max(0,daylight))
 target[3]=Math.min(1,Math.max(0,tier))
 return target
}
