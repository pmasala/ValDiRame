// The main camera, reflected valley and shadow camera all use the same metre grid.
// GLSL ES 3.00. The world is Z-up. The projection deliberately matches Raster.h.
const common=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2D;
uniform vec3 eye,forward,right,up,sun,timeLight,tint,haze,centre;
uniform vec2 scale;
uniform vec4 people;
uniform int pass;
#define day timeLight.x
#define gold timeLight.y
#define time timeLight.z
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float pigmentNoise(vec2 p){
  vec2 a=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);
}
vec3 lightSpace(vec3 p){
  vec3 L=normalize(vec3(sun.xy,max(.27,sun.z)));
  vec3 X=normalize(cross(L,vec3(0.,1.,0.)));
  vec3 Y=cross(X,L);
  vec3 v=p-centre;
  return vec3(dot(v,X)/38.,dot(v,Y)/38.,-dot(v,L)/88.);
}
vec4 project(vec3 p){
  if(pass==2)return vec4(lightSpace(p),1.);
  if(pass==1)p.z=-p.z;
  vec3 v=p-eye;
  float z=dot(v,forward);
  return vec4(vec2(dot(v,right),dot(v,up))*scale,z*1.00030-.18003,z);
}
`;
const lighting=`
uniform sampler2D shadowTex;
uniform vec3 homes[8];
float shadow(vec3 p){
  vec3 c=lightSpace(p)*.5+.5;
  float edge=max(abs(c.x-.5),abs(c.y-.5));
  if(edge>=.5||c.z<=.0||c.z>=1.)return 0.;
  float dark=0.;
  for(int j=0;j<4;j++){
    vec2 d=(vec2(j&1,j>>1)-.5)*.00085;
    dark+=step(texture(shadowTex,c.xy+d).r+.00072,c.z);
  }
  return .25*dark*(1.-smoothstep(.425,.5,edge));
}
vec3 atmosphere(vec3 c,vec3 p,float d){
  if(day<.96&&p.x>24.&&p.x<69.&&p.y>4.&&p.y<40.){
    float pool=0.;
    for(int i=0;i<8;i++){
      vec3 offset=p-homes[i];
      vec3 l=vec3(max(abs(offset.xy)-vec2(2.27,2.),vec2(0.)),offset.z-1.42);
      pool+=1./(1.+.62*dot(l,l));
    }
    c+=vec3(.266,.105,.034)*pool*(1.-day);
  }
  float mist=(1.-exp(-.009*max(d-4.,0.)))*(.69+.19*gold)*exp(-.033*max(p.z,0.));
  return mix(c,haze,mist);
}
`;
export const surfaceVertex=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 color;
out vec3 world,pigment;
void main(){
  world=position;
  pigment=color/255.;
  gl_Position=project(world);
}`;
export const surfaceFragment=common+lighting+`
uniform int material; // 0 ground, 1 distant rock, 2 architecture & actors
in vec3 world,pigment;
out vec4 ink;
void main(){
  if(pass==2){ink=vec4(1.);return;}
  if(pass==1 && world.z<-.018)discard;
  float d=distance(eye,world);
  vec3 c=pigment;
  if(material==1){
    // Broken highlights and deep, layered washes on the rock faces.
    vec2 axis=vec2(world.x*.19+world.y*.31+world.z*.062,world.z*.052);
    float rock=pigmentNoise(axis)+.46*pigmentNoise(axis*2.7);
    c=mix(c,haze,.24*exp(-abs(world.z)*.032));
    c*=.897+.14*rock;
    c+=gold*vec3(.09,.041,.018)*smoothstep(.91,1.21,rock);
  }else{
    float shade=shadow(world);
    if(material==0){
      vec2 uv=world.xy*vec2(1.34,2.4);
      float wash=pigmentNoise(uv)+.38*pigmentNoise(uv*4.3);
      c*=tint*(.81+.27*wash);
      c+=vec3(.063,.044,.008)*smoothstep(.89,1.24,wash)*day;
      c*=1.-.16*smoothstep(.57,.87,pigmentNoise(world.xy*.059+time*vec2(.036,.015)));
    }
    if(day>.1)c*=mix(vec3(1.),vec3(.46,.59,.74),shade*day*(material==0?1.:.62));
    c=atmosphere(c,world,d);
  }
  ink=vec4(c,1.);
}`;

// Each plant is rooted in the terrain. Three intersecting crowns on the large
// trees, two planes per shrub, fine meadow strokes and a tapered hexagonal trunk.
export const plantVertex=common+`
layout(location=0) in vec3 root;
layout(location=1) in vec4 shape;
out vec3 world;
out vec3 uvw;
out float brightness;
flat out int stem;
const vec2 corners[6]=vec2[](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){
  float h=shape.x,k=shape.w;
  vec2 v=corners[gl_VertexID%6];
  int slice=gl_VertexID/6;
  bool tree=k<3.5;
  float d=distance(root,eye);
  float heading=hash(root.xy)*6.283185;
  stem=slice>=3?1:0;
  uvw=vec3(v.x,1.-v.y,k);
  brightness=shape.z;
  world=root;
  float depth=dot(root-eye,forward);
  bool blocked=tree&&depth<length(eye-centre)&&depth>-.1&&abs(dot(root-eye,right))<h*.15;
  if((pass!=2 && (blocked||depth<.32)) || (k>5.5 && (d>39.||pass!=0)) ||
     (pass==2 && distance(root.xy,centre.xy)>60.) ||
     (slice>0&&d>74.&&pass!=2) || (slice==2&&!tree)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float wave=sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x);
  float brush=smoothstep(.0,1.,1.-min(distance(root.xy,people.xy),distance(root.xy,people.zw)));
  if(stem==1){
    float phi=heading+(float(slice-3)+v.x)*1.04719755;
    float radius=(.022-.016*v.y)*h;
    world.xy+=radius*vec2(cos(phi),sin(phi));
    world.z+=h*(k>2.5?.38:.562)*v.y-.24;
    brightness*=.69+.68*max(0.,cos(phi)*sun.x+sin(phi)*sun.y);
  }else{
    float phi=heading+float(slice)*(tree?1.04719755:1.57079633);
    vec2 side=vec2(cos(phi),sin(phi));
    if((!tree&&k>5.5)||(d>74.&&pass!=2))side=right.xy;
    world.xy+=side*((v.x-.5)*shape.y*h);
    world.z+=h*v.y*(tree?1.:1.-.61*brush)-(tree?.155:.047);
    world.xy+=vec2(.44,1.)*wave*v.y*h*(tree?.009:.117);
    if(!tree)world.xy+=normalize(root.xy-(distance(root.xy,people.xy)<distance(root.xy,people.zw)?people.xy:people.zw)+vec2(.0001))*brush*v.y*.23;
    brightness*=.94+.08*cos(phi);
  }
  gl_Position=project(world);
}`;
export const plantFragment=common+lighting+`
uniform sampler2DArray botany;
in vec3 world,uvw;
in float brightness;
flat in int stem;
out vec4 ink;
void main(){
  vec4 c=stem==1?vec4(.255,.16,.118,1.):texture(botany,uvw);
  if(c.a<.39)discard;
  if(pass==2){ink=vec4(1.);return;}
  if(pass==1&&world.z<0.)discard;
  float d=distance(world,eye);
  float dark=shadow(world);
  // Preserve the painted silvery edges of thin grass at lower mip levels.
  vec3 paint=c.rgb*brightness*tint;
  if(uvw.z>5.5)paint*=1.+.67*(1.-c.a);
  paint*=mix(vec3(1.),vec3(.47,.59,.74),dark*day);
  float light=gold*(1.-dark)*smoothstep(.28,.92,1.-uvw.y);
  paint+=vec3(.185,.080,.016)*light;
  ink=vec4(atmosphere(paint,world,d),1.);
}`;
export const screenVertex=common+`
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
export const skyFragment=common+`
in vec2 uv;
out vec4 ink;
void main(){
  vec2 v=(uv*2.-1.)/scale;
  vec3 ray=normalize(forward+right*v.x+up*v.y);
  if(pass==1)ray.z=-ray.z;
  float altitude=max(0.,ray.z);
  vec3 top=mix(vec3(.032,.068,.17),vec3(.26,.59,.76),day);
  vec3 base=mix(vec3(.35,.34,.51),vec3(1.,.865,.68),day);
  base=mix(base,vec3(1.,.57,.32),gold);
  top=mix(top,vec3(.39,.39,.61),gold);
  vec3 sky=mix(base,top,smoothstep(0.,.59,altitude));
  vec2 co=ray.xy/(.035+altitude)*vec2(1.65,2.97)+time*vec2(.055,.016);
  float vapor=pigmentNoise(co)*.51+pigmentNoise(co*2.1)*.27+pigmentNoise(co*4.4)*.13+pigmentNoise(co*9.3)*.07;
  vec3 cloud=mix(vec3(.23,.23,.36),vec3(1.,.948,.86),day);
  cloud=mix(cloud,vec3(1.,.691,.44),gold);
  sky=mix(sky,cloud,smoothstep(.405,.68,vapor)*smoothstep(.016,.16,altitude)*.83);
  float s=distance(ray,normalize(sun));
  sky+=mix(vec3(.08,.095,.15),vec3(.349,.193,.049),day)/(1.+27.*s*s);
  sky=mix(sky,mix(vec3(.84,.9,1.),vec3(1.,.979,.812),day),1.-smoothstep(.021,.023,s));
  vec2 stars=ray.xy*243./(.56+altitude);
  if(day<.96 && hash(floor(stars))>.989)sky+=vec3(1.,.93,.77)*(1.-day)*(1.-smoothstep(.015,.16,length(fract(stars)-.5)))*(.77+.21*cos(time*2.+stars.x));
  ink=vec4(sky,1.);
}`;
export const waterVertex=common+`
out vec3 world;
const vec2 corners[6]=vec2[](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
void main(){
  world=vec3(vec2(125.,48.)*corners[gl_VertexID],0.);
  gl_Position=project(world);
}`;
export const waterFragment=common+lighting+`
uniform sampler2D mirrorTex,bankTex;
uniform vec2 size;
uniform vec3 rings[12];
in vec3 world;
out vec4 ink;
void main(){
  vec2 p=world.xy;
  vec3 ray=normalize(world-eye);
  float d=distance(world,eye);
  float ripples=0.;
  vec2 displacement=vec2(0.);
  for(int i=0;i<12;i++){
    float age=rings[i].z;
    if(age>=1.)continue;
    vec2 v=p-rings[i].xy;
    float r=length(v);
    float b=r-.12-1.22*age;
    ripples+=exp(-b*b*398.)*(1.-age);
    displacement+=v/(.02+r)*cos(28.*b)*exp(-b*b*24.)*(1.-age)*.028;
  }
  vec2 current=vec2(p.x*3.1-time*.94,p.y*1.15+time*.27);
  float sheen=pigmentNoise(current)+.57*pigmentNoise(current*2.89+vec2(.0,time*.53));
  float wave=sin(p.x*3.1-p.y+time*2.34)+.27*sin(p.y*6.2-time*1.69)+1.55*(sheen-.786);
  vec2 offset=vec2(.005*(sheen-.6),.012*wave)+displacement;
  vec3 reflection=texture(mirrorTex,gl_FragCoord.xy/size+offset).rgb;
  float bank=texture(bankTex,(p+125.5)/251.).r*8.-4.;
  float foam=1.-smoothstep(.005,.145,abs(bank+.067*wave+.15));
  vec3 blue=mix(vec3(.035,.107,.173),vec3(.142,.393,.441),day);
  float grazing=pow(1.-abs(ray.z),3.);
  vec3 c=mix(blue,reflection,.305+.59*grazing);
  float flare=dot(normalize(ray.xy+offset*2.7),normalize(sun.xy));
  float sunPath=smoothstep(.966,.9998,flare)*gold;
  c=mix(c,vec3(1.,.501,.255),sunPath*(.32+.17*wave));
  c+=vec3(.55,.41,.201)*smoothstep(.999,1.,flare)*gold*(.45+.7*sheen);
  c+=(sheen-.72)*vec3(.089,.12,.128)*day;
  c*=1.-.31*shadow(world)*day;
  c+=smoothstep(1.09,1.31,sheen)*day*vec3(.31,.304,.246);
  c+=vec3(.31,.305,.212)*foam*(.18+day)*smoothstep(.36,1.08,sheen);
  c+=vec3(.69,.78,.785)*min(1.,ripples)*(.38+.62*day);
  ink=vec4(c,.83+.17*grazing);
}`;
// Final wash. Reconstruct the camera ray and stop the light integration at
// the first visible surface. Only sunlit samples scatter golden valley mist.
export const washFragment=common+`
uniform sampler2D canvasTex,depthTex,shadowTex;
in vec2 uv;
out vec4 ink;
void main(){
  vec2 px=1./vec2(textureSize(canvasTex,0));
  vec2 paper=gl_FragCoord.xy;
  float fiber=pigmentNoise(paper*vec2(.34,.61));
  float pool=pigmentNoise(paper*vec2(.064,.12));
  vec2 v=(uv*2.-1.)/scale;
  vec3 ray=forward+right*v.x+up*v.y;
  float z=.18003/(1.00030-(texture(depthTex,uv).r*2.-1.));
  vec2 daub=(vec2(fiber,pool)-.5)*px*1.98;
  vec3 c=texture(canvasTex,uv+daub).rgb;
  vec3 a=texture(canvasTex,uv+vec2(px.x*1.6,px.y*.52)).rgb;
  vec3 b=texture(canvasTex,uv-vec2(px.x*1.6,px.y*.52)).rgb;
  c=mix(c,(a+b)*.5,.20+.25*pool);
  float boundary=length(a-b);
  c*=1.-.086*min(boundary,1.);
  c*=.976+.031*fiber+.017*pool;
  vec3 skyDir=normalize(sun);
  float facing=max(0.,dot(normalize(ray),skyDir));
  if(day>.04){
    float farT=min(39.,z),glow=0.;
    vec3 ca=lightSpace(eye)*.5+.5;
    vec3 stepV=(lightSpace(eye+ray*farT)*.5+.5-ca)/10.;
    ca+=stepV*(.33+.34*hash(paper));
    for(int i=0;i<10;i++){
      float shade=texture(shadowTex,ca.xy).r;
      glow+=step(ca.z,shade+.0006)*step(max(abs(ca.x-.5),abs(ca.y-.5)),.5);
      ca+=stepV;
    }
    float strength=day*(.040+.166*pow(facing,6.))*(.55+.67*gold);
    c+=vec3(1.,.698,.38)*glow*.1*strength*(1.-exp(-farT*.055));
  }
  if(day<.93){
    // Pool the pigment of small lanterns into the surrounding night.
    vec3 bloom=vec3(0.);
    for(int i=0;i<12;i++){
      float t=float(i)*2.39996+hash(paper)*6.283;
      vec3 s=texture(canvasTex,uv+px*vec2(cos(t),sin(t))*(3.+float(i)*1.48)).rgb;
      bloom+=s*smoothstep(.71,.95,s.r);
    }
    c+=.034*bloom*(1.-smoothstep(.0,.93,day));
  }
  ink=vec4(c,1.);
}`;
