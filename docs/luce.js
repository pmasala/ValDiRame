// The main camera, reflected valley and shadow camera all use the same metre grid.
// GLSL ES 3.00. The world is Z-up. The projection deliberately matches Raster.h.
const common=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2D;
uniform vec3 eye,forward,right,up,sun,timeLight,tint,haze,centre;
uniform vec2 scale;
uniform vec4 people,climate;
uniform sampler2D windTex,paperTex;
uniform float travel;
#define cover climate.x
#define rain climate.y
#define wet climate.z
#define flow climate.w
#define overcast smoothstep(.14,1.,cover)
float gust(vec2 p,float delay){
  vec2 lee=textureLod(windTex,(p+125.5)/251.,0.).rg;
  float u=dot(vec2(.28,.96),p)-travel+flow*delay;
  float front=smoothstep(0.,1.,(cos(u*.143)+.14)*.91);
  return flow*(.21+.26*cover+.84*front)*(1.-(flow<0.?lee.g:lee.r));
}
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
  float mist=(1.-exp(-(.008+.018*rain)*max(d-5.,0.)))*(.66+.24*rain)*exp(-.024*max(p.z,0.));
  vec3 air=mix(haze,vec3(.56,.39,.39),.28*gold);
  return mix(c,air,mist);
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
// Opaque surfaces can use early depth rejection. Only the mirror needs
// the below-water discard. The shadow pass never samples light or pigment.
export const depthFragment=common+`
void main(){}
`;
export const leafDepthFragment=common+`
uniform sampler2DArray botany;
in vec3 uvw;
flat in int stem;
void main(){
  if(stem==0&&texture(botany,uvw).a<.39)discard;
}`;
const surfaceSource=mirror=>common+lighting+`
uniform int material; // 0 ground, 1 distant rock, 2 architecture & actors
in vec3 world,pigment;
out vec4 ink;
void main(){
  ${mirror?'if(world.z<-.018)discard;':''}
  float d=distance(eye,world);
  vec3 c=pigment;
  if(material==1){
    // Broken highlights and deep, layered washes on the rock faces.
    float radius=length(world.xy);
    float height=world.z/(radius+1.);
    // The tints follow long diagonal seams. Pigment pools at the dry edge.
    vec2 face=vec2(239.*atan(world.y,world.x)+.084*radius,world.z);
    vec2 uv=vec2(face.y*.64+face.x*.45,face.x-.49*face.y)/122.;
    vec2 clay=texture(paperTex,uv).rg-.5;
    float fold=texture(paperTex,uv*.42+clay*.009).g;
    float flank=smoothstep(.18,.75,fold+clay.r*.26+clay.g*.32);
    float low=1.-smoothstep(.012,.36,height+clay.y*.08);
    vec3 slate=mix(vec3(.233,.276,.346),vec3(.507,.399,.431),smoothstep(165.,390.,radius));
    vec3 peach=mix(vec3(.632,.432,.387),vec3(1.,.616,.347),low);
    vec3 rock=mix(slate,peach,.67*flank*flank);
    float veil=smoothstep(.32,.68,texture(paperTex,vec2(.014*face.x-.026*face.y,face.y*.01)).g);
    rock=mix(rock,vec3(.91,.515,.352),.4*low*low+.14*veil);
    rock=mix(rock,vec3(.303,.305,.382),.34*smoothstep(50.,110.,world.x)*flank*(1.-low));
    rock+=vec3(.148,.059,.009)*smoothstep(.68,.75,fold+.29*clay.r+.13*clay.g);
    float toward=dot(normalize(world.xy),normalize(sun.xy))*.5+.5;
    c=mix(c,mix(rock*vec3(.74,.82,.99),rock,toward),.88*gold);
    c*=.993+.13*clay.r+.135*clay.g;
    c=mix(c,haze,.32*rain);
    c+=gold*vec3(.115,.046,.006)*smoothstep(.68,.87,fold+.29*clay.r);
  }else{
    float shade=shadow(world);
    if(material==0){
      vec2 wash=texture(paperTex,world.yx*vec2(.066,.14)).rg;
      vec2 brush=texture(paperTex,world.yx*vec2(.21,.52)).rg;
      float broken=wash.r*.43+wash.g*.32+brush.r*.25;
      c*=tint*(.57+.71*broken);
      c+=vec3(.16,.083,.012)*smoothstep(.58,.75,broken)*day;
      c*=1.-.26*smoothstep(.48,.72,texture(paperTex,(world.yx-travel*vec2(.18,.05))*.013).g);
      c*=1.-.22*wet;
      c+=wet*day*vec3(.14,.155,.16)*smoothstep(.61,.74,wash.g+.19*brush.r);
    }
    if(day>.1)c*=mix(vec3(1.),vec3(.38,.51,.68),shade*day*(material==0?1.:.62)*(1.-.79*overcast));
    if(material==2)c*=.915+.138*texture(paperTex,(world.xy+world.z*vec2(.12,1.3))*.45).r;
    c=atmosphere(c,world,d);
  }
  ink=vec4(c,1.);
}`;

export const surfaceFragment=surfaceSource(false);
export const reflectedFragment=surfaceSource(true);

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
  bool blocked=tree&&depth<length(eye-centre)&&depth>-.1&&abs(dot(root-eye,right))<h*(depth<9.?.62:.16);
  if((pass!=2 && (blocked||depth<.32)) || (k>5.5 && (d>39.||pass!=0)) ||
     (pass==2 && distance(root.xy,centre.xy)>60.) ||
     (slice>0&&d>74.&&pass!=2) || (slice==2&&!tree)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float wind=gust(root.xy,tree?2.45:.0);
  float wave=wind*(.96+.38*sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x));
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
    // Keep an edge-on leaf card from stretching into a dark, vertical seam.
    if(tree&&pass!=2&&abs(dot(side,right.xy))<.12&&d<74.){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    world.xy+=side*((v.x-.5)*shape.y*h);
    world.z+=h*v.y*(tree?1.:1.-.61*brush)-(tree?.155:.047);
    world.xy+=vec2(.28,.96)*wave*v.y*h*(tree?.018:.39);
    if(!tree)brightness*=.92+.19*abs(wave);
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
  if(pass==1&&world.z<0.)discard;
  float d=distance(world,eye);
  float dark=shadow(world);
  // Preserve the painted silvery edges of thin grass at lower mip levels.
  vec2 brush=texture(paperTex,vec2(world.x*.15+world.y*.24,world.z*.24)).rg;
  vec3 paint=c.rgb*brightness*tint*(.79+.26*brush.r+.16*brush.g);
  if(stem==1)paint*=.64+.61*texture(paperTex,vec2(world.z*.087,world.x+world.y)).r;
  paint*=1.-wet*.16;
  if(uvw.z>5.5)paint*=1.+.36*(1.-c.a);
  paint*=mix(vec3(1.),vec3(.47,.59,.74),dark*day*(1.-overcast*.78));
  float light=gold*(1.-dark)*smoothstep(.28,.92,1.-uvw.y)*smoothstep(.22,.75,brush.g+brush.r*.28);
  paint+=vec3(.23,.081,.009)*light;
  paint*=mix(vec3(1.),vec3(.68,.81,.94),gold*(1.-smoothstep(7.,35.,d))*.78);
  ink=vec4(atmosphere(paint,world,d),1.);
}`;
export const screenVertex=common+`
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,.999999,1.);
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
  base=mix(base,vec3(1.,.528,.215),gold);
  top=mix(top,vec3(.39,.39,.61),gold);
  vec3 sky=mix(base,top,smoothstep(.02,.73,altitude));
  vec2 co=ray.xy/(.16+altitude)*vec2(.29,.176)-travel*vec2(.00062,.00117);
  vec2 cloudInk=texture(paperTex,co).rg;
  float vapor=.57*cloudInk.g+.13*cloudInk.r+.30*texture(paperTex,co*2.14-travel*.00028).g;
  sky=mix(sky,mix(vec3(.03,.07,.131),vec3(.384,.479,.577),day),overcast*.83);
  vec3 cloud=mix(vec3(.23,.23,.36),vec3(1.,.948,.86),day);
  cloud=mix(cloud,vec3(1.,.691,.44),gold);
  cloud=mix(cloud,mix(vec3(.1,.14,.21),vec3(.55,.586,.615),day),overcast);
  sky=mix(sky,cloud,smoothstep(.45-.25*cover,.68,vapor)*smoothstep(.016,.23,altitude)*.67);
  sky+=vec3(.174,.035,-.028)*gold*smoothstep(.57,.71,cloudInk.r+.097*vapor);
  float s=distance(ray,normalize(sun));
  float east=clamp(.5+.5*sun.x,0.,1.);
  sky=mix(sky,vec3(.791,.619,.654),gold*(1.-east)*.56);
  sky+=mix(vec3(.08,.095,.15),vec3(.27,.095,.008),day)*(1.-overcast)/(1.+28.*s*s);
  sky=mix(sky,mix(vec3(.84,.9,1.),vec3(1.,.979,.812),day),(1.-smoothstep(.021,.024,s))*(1.-gold)*(1.-overcast));
  vec2 stars=ray.xy*243./(.56+altitude);
  if(day<.96 && vapor+cover*.46<.68 && hash(floor(stars))>.989)sky+=vec3(1.,.93,.77)*(1.-day)*(1.-smoothstep(.015,.16,length(fract(stars)-.5)))*(.77+.21*cos(time*2.+stars.x));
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
uniform int ringCount;
in vec3 world;
out vec4 ink;
void main(){
  vec2 p=world.xy;
  vec3 ray=normalize(world-eye);
  float d=distance(world,eye);
  float ripples=0.;
  vec2 displacement=vec2(0.);
  for(int i=0;i<ringCount;i++){
    float age=rings[i].z;
    vec2 v=p-rings[i].xy;
    // At 2.5 m even the oldest ring contributes less than one colour bit.
    if(dot(v,v)>6.25)continue;
    float r=length(v);
    float b=r-.12-1.22*age;
    ripples+=exp(-b*b*398.)*(1.-age);
    displacement+=v/(.02+r)*cos(28.*b)*exp(-b*b*24.)*(1.-age)*.028;
  }
  float breeze=gust(p,1.05);
  vec2 current=vec2(p.y*.067-travel*.003,p.x*.34-time*.051);
  vec2 wash=texture(paperTex,current).rg;
  float sheen=wash.x+.57*texture(paperTex,current*1.77+time*.021).r;
  float wave=(sheen-.786)*(1.12+1.66*abs(breeze))+.19*sin(p.x*2.-time*1.3);
  if(rain>.01 && d<40.){
    vec2 cell=p*1.66;
    float h=hash(floor(cell));
    float age=fract(h+time*1.74);
    float r=length(fract(cell)-.5);
    float ring=1.-smoothstep(.01,.055,abs(r-age*.44));
    ripples+=.48*rain*ring*(1.-age)*smoothstep(.32,.54,h)*(1.-smoothstep(14.,40.,d));
  }
  vec2 offset=vec2(.005*(sheen-.6),.009*wave)+displacement;
  vec3 reflection=texture(mirrorTex,gl_FragCoord.xy/size+offset).rgb;
  float bank=texture(bankTex,(p+125.5)/251.).r*8.-4.;
  float foam=1.-smoothstep(.005,.145,abs(bank+.067*wave+.15));
  vec3 blue=mix(vec3(.035,.107,.173),vec3(.142,.393,.441),day);
  float grazing=pow(1.-abs(ray.z),3.);
  blue=mix(blue,mix(vec3(.077,.151,.185),vec3(.233,.331,.424),smoothstep(0.,20.,d)),gold);
  vec3 c=mix(blue,reflection,.252+.43*grazing);
  float flare=dot(normalize(ray.xy+offset*2.7),normalize(sun.xy));
  float sunPath=smoothstep(.991,.99996,flare)*gold;
  c=mix(c,vec3(.866,.386,.216),sunPath*(.21+.30*wash.g+.13*wave));
  c=mix(c,vec3(.186,.298,.36),gold*.38*(1.-sunPath));
  c+=vec3(.48,.356,.226)*smoothstep(.99998,1.,flare)*gold*(.35+.53*sheen);
  c+=(sheen-.72)*vec3(.083,.108,.11)*day;
  c*=1.-.37*shadow(world)*day*(1.-overcast);
  c+=smoothstep(1.24,1.46,sheen)*day*vec3(.27,.243,.19);
  c+=vec3(.27,.264,.18)*foam*(.18+day)*smoothstep(.67,1.08,sheen);
  c+=vec3(.18,.15,.115)*day*smoothstep(.72,.83,texture(paperTex,current*vec2(.46,.51)).r);
  c+=vec3(.69,.78,.785)*min(1.,ripples)*(.38+.62*day);
  ink=vec4(c,.94+.06*grazing);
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
  vec4 sheet=texture(paperTex,paper/512.);
  float fiber=sheet.z,pool=sheet.r;
  vec2 v=(uv*2.-1.)/scale;
  vec3 ray=forward+right*v.x+up*v.y;
  float z=.18003/(1.00030-(texture(depthTex,uv).r*2.-1.));
  vec2 daub=(sheet.rg-.5)*px*3.31+(sheet.ba-.5)*px*1.21;
  vec3 c=texture(canvasTex,uv+daub).rgb;
  vec3 a=texture(canvasTex,uv+vec2(px.x*1.6,px.y*.52)).rgb;
  vec3 b=texture(canvasTex,uv-vec2(px.x*1.6,px.y*.52)).rgb;
  c=mix(c,(a+b)*.5,.20+.25*pool);
  float boundary=length(a-b);
  c*=1.-.154*min(boundary,1.)*(.44+sheet.g);
  c*=.976+.031*fiber+.017*pool;
  vec3 skyDir=normalize(sun);
  float facing=max(0.,dot(normalize(ray),skyDir));
  if(day>.04&&overcast<.93){
    float farT=min(39.,z),glow=0.;
    vec3 ca=lightSpace(eye)*.5+.5;
    vec3 stepV=(lightSpace(eye+ray*farT)*.5+.5-ca)/7.;
    ca+=stepV*(.33+.34*hash(paper));
    for(int i=0;i<7;i++){
      float shade=texture(shadowTex,ca.xy).r;
      glow+=step(ca.z,shade+.0006)*step(max(abs(ca.x-.5),abs(ca.y-.5)),.5);
      ca+=stepV;
    }
    float strength=day*(.024+.118*pow(facing,6.))*(.55+.67*gold)*(1.-overcast);
    c+=vec3(1.,.606,.296)*(glow/7.)*strength*(1.-exp(-farT*.055));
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
  float value=dot(c,vec3(.29,.59,.12));
  float halfTone=1.-smoothstep(.12,.59,value);
  c=mix(c,c*vec3(.74,.87,.94)+vec3(.018,.021,.029),gold*halfTone);
  c+=(sheet.a-.5)*.021;
  ink=vec4(c,1.);
}`;

// World-space rain in a moving box. The solid depth buffer occludes drops.
export const rainVertex=common+`
out float opacity;
const vec2 corners[6]=vec2[](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){
  float id=float(gl_VertexID/6);
  vec2 uv=corners[gl_VertexID%6];
  vec3 n=vec3(hash(vec2(id,3)),hash(vec2(id,7)),hash(vec2(id,19)));
  vec3 size=vec3(28.,28.,14.);
  vec3 p=eye+mod(n*size+vec3(.09*travel,.31*travel,-time*(8.+n.x*4.))-eye+size*.5,size)-size*.5;
  float d=distance(eye,p);
  p+=right*(uv.x-.5)*(.005+.0013*d)+vec3(-.052*flow,-.167*flow,1.)*uv.y*(.13+.16*n.y);
  opacity=.41*(.5+.5*day)*smoothstep(.9,3.,d)*(1.-smoothstep(9.,14.,d))*(1.-uv.y);
  gl_Position=project(p);
}`;
export const rainFragment=common+`
in float opacity;
out vec4 ink;
void main(){ink=vec4(.71,.81,.87,opacity);}
`;
