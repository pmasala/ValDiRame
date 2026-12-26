// Inputs are the final opaque colour/depth pair, before UI and captions.
// Positive axial distances in metres. Only the host chooses a focal plane.
export function focusPlane(basis,point){
  const z=(point[0]-basis[0])*basis[3]+(point[1]-basis[1])*basis[4]+(point[2]-basis[2])*basis[5]
  return Number.isFinite(z)&&z>.12?z:0
}
export const opticsGLSL=`
float opticDepth(vec2 at){
  return .180016/(1.00018-(sceneDepth(at).r*2.-1.));
}
// Opposed pairs reject planar slopes. Bound the depth support in metres
// so a distant ridge cannot put an outline around a foreground figure.
float cavity(vec2 at,float z,vec2 px,float focal){
  float occ=0.;
  for(int i=0;i<5;i++){
    float angle=float(i)*1.94161;
    float r=.035+.033*float(i);
    vec2 shift=vec2(cos(angle),sin(angle))*px*clamp(r*focal/z,1.3,25.);
    float a=z-opticDepth(at+shift),b=z-opticDepth(at-shift);
    float h=max(abs(a),abs(b));
    occ+=smoothstep(.07,.82,(a+b)/r)*(1.-smoothstep(.95,2.4,h/r));
  }
  return .2*occ;
}
// Circle-of-confusion gather. Reject closer samples at silhouettes. Use
// linear-light accumulation for bright petals, then return display RGB.
vec3 lensGather(vec2 at,vec3 centreColour,float z,float focus,vec2 px,float focal){
  float coc=smoothstep(.15,.83,1.-focus/z);
  if(coc<.01)return centreColour;
  float radius=coc*clamp(.009*focal,1.8,9.);
  vec3 sum=centreColour*centreColour;
  float weight=1.;
  for(int j=0;j<16;++j){
    float angle=float(j)*2.399963;
    vec2 tap=at+vec2(cos(angle),sin(angle))*px*radius*sqrt((float(j)+.5)/16.);
    float d=opticDepth(tap);
    float w=smoothstep(.09,.37,1.-focus/d);
    vec3 light=sceneColour(tap).rgb;
    w*=1.+.26*dot(light,light);
    sum+=w*light*light;weight+=w;
  }
  return mix(centreColour,sqrt(sum/weight),coc);
}
vec3 filmResponse(vec3 rgb){
  // Luminance-preserving toe and shoulder for a bounded colour target.
  vec3 x=max(rgb,vec3(0.));
  float l=dot(x,vec3(.23,.66,.11));
  float y=l*(1.15+.28*l)/(1.+.53*l);
  return x*(y+.013)/(l+.016);
}
`
