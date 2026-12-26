// Orthographic light map, metres. Keep the same grid for casters and receivers.
export const stableGridGLSL=`
vec2 lockedGrid(vec2 projectedCentre, float span, float resolution){
  float stepSize=span/resolution;
  return projectedCentre-stepSize*floor(.5+projectedCentre/stepSize);
}
`
// Tent reconstruction with a continuous depth bias. Keep the umbra narrow
// close to a caster, broaden it where the occluder is high above the ground.
export const penumbraGLSL=`
float filteredSun(vec3 c){
  vec2 size=vec2(textureSize(shadowTex,0));
  vec2 coord=c.xy*size-.5;
  float dz=c.z-texture(shadowTex,c.xy).r;
  float spread=smoothstep(.002,.021,dz);
  float sum=0.,weight=0.;
  for(int j=-1;j<3;j++)for(int i=-1;i<3;i++){
    vec2 delta=vec2(i,j)-fract(coord);
    float h=texture(shadowTex,c.xy+delta/size).r;
    float r2=dot(delta,delta);
    float w=exp2(-r2*mix(1.43,.67,spread));
    float bias=.00037+.000115*r2;
    sum+=w*smoothstep(bias-.00015,bias+.00016,c.z-h);
    weight+=w;
  }
  return sum/weight;
}
`
// One diffuse bounce from the current visible surfaces. Work in approximate
// linear light, with bounded support. No feedback from previous illumination.
// Reject depth breaks when reconstructing a normal. The sky hemisphere
// also contributes when sample coverage runs out along the frame edges.
export const diffuseGLSL=`
vec3 localAxis(vec2 q,float z,vec3 ray,vec2 offset,vec3 tangent){
  float lo=opticDepth(q-offset),hi=opticDepth(q+offset);
  if(abs(hi-z)<abs(lo-z))return tangent*hi+ray*(hi-z);
  return tangent*lo+ray*(z-lo);
}
vec3 diffuseReturn(vec2 q,vec3 ray,float z,vec2 px,float focal,vec3 albedo,float strength){
  vec3 dx=localAxis(q,z,ray,vec2(px.x,0.),right/focal);
  vec3 dy=localAxis(q,z,ray,vec2(0.,px.y),up/focal);
  vec3 n=cross(dx,dy);
  n*=inversesqrt(max(1.e-18,dot(n,n)));
  if(dot(n,ray)>0.)n=-n;
  vec3 energy=vec3(0.);
  float total=0.,blocked=0.;
  for(int i=0;i<12;i++){
    float angle=float(i)*2.399963;
    vec2 off=vec2(cos(angle),sin(angle))*(.044+.062*float(i));
    vec2 tap=q+off*px*focal/z;
    if(any(lessThan(tap,vec2(0.)))||any(greaterThan(tap,vec2(1.))))continue;
    float d=opticDepth(tap);
    vec3 dp=ray*(d-z)+(right*off.x+up*off.y)*d/z;
    float r2=dot(dp,dp);
    float support=1.-smoothstep(.38,2.25,r2);
    float plane=max(0.,dot(n,dp)*inversesqrt(.0004+r2));
    float w=plane*support/(1.+r2*3.);
    vec3 light=sceneColour(tap).rgb;
    energy+=light*light*w;
    total+=w;
    blocked+=plane*support;
  }
  vec3 env=vec3(.39,.60,.92)*(.42+.43*n.z)*(1.-.065*blocked);
  vec3 irradiance=env*.14+energy*(1.9/(2.2+total));
  vec3 a=max(vec3(.0),albedo);
  return sqrt(a*a+strength*(a+.06)*irradiance);
}
`

// A small local depth pass for articulated geometry. The source is an
// elevated sky key in the solar azimuth, distinct from the distant sun.
export const localLightGLSL=`
vec3 keySpace(vec3 p,vec3 origin,vec3 direction){
  vec3 L=normalize(vec3(direction.xy,max(.68,direction.z)));
  vec3 X=normalize(cross(L,vec3(0.,1.,0.)));
  vec3 Y=cross(X,L);
  vec2 shift=lockedGrid(vec2(dot(origin,X),dot(origin,Y)),8.,768.);
  vec3 d=p-origin;
  return vec3((vec2(dot(d,X),dot(d,Y))+shift)*.25,-dot(d,L)/9.);
}
`
export const localFilterGLSL=`
uniform sampler2D keyDepth;
float keyShadow(vec3 pos,vec3 origin,vec3 direction){
  vec3 c=.5+.5*keySpace(pos,origin,direction);
  float limit=max(abs(c.x-.5),abs(c.y-.5));
  if(limit>.49||c.z<=.0||c.z>=1.)return 0.;
  float separation=max(0.,c.z-texture(keyDepth,c.xy).r)*18.;
  float radius=mix(1.48,4.35,smoothstep(.04,1.4,separation));
  float sum=0.;
  for(int i=0;i<16;++i){
    float angle=float(i)*2.399963;
    vec2 delta=vec2(cos(angle),sin(angle))*sqrt(float(i)/16.)*radius;
    float h=texture(keyDepth,c.xy+delta/768.).r;
    sum+=smoothstep(.017,.046,(c.z-h)*18.);
  }
  return (sum/16.)*(1.-smoothstep(.4,.49,limit));
}
`
