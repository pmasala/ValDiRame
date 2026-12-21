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
    // A rotated footprint softens the penumbra without increasing taps.
    vec2 d=mat2(.91,.42,-.42,.91)*(vec2(j&1,j>>1)-.5)*.00115;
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
uniform int material; // 0 ground, 1 ridge, 2 actors & village, 3 river stones, 4 garden
in vec3 world,pigment;
out vec4 ink;
void main(){
  ${mirror?'if(world.z<-.018)discard;':''}
  float d=distance(eye,world);
  vec3 c=pigment;
  if(material==1){
    // A broad wash follows each ridge. A second, sloping set of dry
    // strokes catches the light along ledges instead of filling the wall.
    float radius=length(world.xy);
    float h=world.z/(radius+1.);
    vec2 side=world.xy/radius;
    float viewSun=dot(side,normalize(sun.xy));
    float warm=smoothstep(.72,1.,viewSun);
    float lip=dot(world.xy,vec2(.17,1.))+.043*world.z;
    vec2 face=vec2(lip*.58+world.z,lip-.52*world.z)/234.;
    vec2 clay=texture(paperTex,face).rg-.5;
    vec2 slab=texture(paperTex,vec2(world.z+.23*lip,lip-.46*world.z)/367.+clay*.018).rg;
    float plane=.75*slab.g+.13*slab.r+.12*clay.g;
    float edge=smoothstep(.527,.566,plane+.07*clay.r);
    float ridge=smoothstep(.33,.605,plane);
    float mist=1.-smoothstep(.007,.257,h+clay.g*.079);
    float deep=smoothstep(183.,395.,radius);
    vec3 slate=mix(vec3(.237,.264,.321),vec3(.474,.396,.464),deep);
    vec3 umber=mix(vec3(.563,.423,.401),vec3(.824,.496,.284),mist);
    float vein=smoothstep(.46,.79,slab.r+.73*clay.g+.25*clay.r);
    vec3 stone=mix(slate,umber,.36*ridge+.25*edge+.23*vein);
    stone=mix(stone,vec3(.79,.454,.278),mist*(.43+.4*deep));
    stone+=vec3(.178,.092,.032)*smoothstep(.531,.594,plane+.064*clay.r)*(.24+.76*warm);
    stone+=vec3(.081,.042,.016)*smoothstep(.731,.833,slab.r+clay.r*.37);
    stone=mix(stone,vec3(.706,.561,.598),.42*deep);
    vec3 blueStone=mix(vec3(.18,.26,.34),vec3(.56,.59,.65),.37*deep+.34*ridge+.26*mist);
    c=mix(c,blueStone,.51*day);
    c=mix(c,stone*mix(vec3(.61,.74,.96),vec3(1.),warm),gold*.91);
    c*=1.+.066*clay.r+.09*clay.g;
    // The highest outcrops catch a warm veil before the floor of the valley.
    float softLight=smoothstep(.542,.727,slab.g+.13*clay.r);
    c+=vec3(.113,.049,.004)*gold*warm*softLight;
    c=mix(c,haze,.41*rain);
  }else{
    float shade=shadow(world);
    if(material==0){
      vec2 stepA=world.xy-people.xy,stepB=world.xy-people.zw;
      float contact=min(dot(stepA,stepA)*1.6,dot(stepB,stepB));
      c*=.53+.47*smoothstep(.02,.42,contact);
      vec2 wash=texture(paperTex,world.yx*vec2(.066,.14)).rg;
      vec2 brush=texture(paperTex,world.yx*vec2(.21,.52)).rg;
      float broken=wash.r*.43+wash.g*.32+brush.r*.25;
      c*=tint*(.57+.71*broken);
      c=mix(c,c*vec3(.76,.88,1.08),.77*(1.-smoothstep(.22,.485,broken)));
      c+=gold*vec3(.124,.046,.006)*smoothstep(.49,.57,wash.g+.16*brush.r)*(1.-shade);
      c+=vec3(.16,.083,.012)*smoothstep(.58,.75,broken)*day;
      c*=1.-.26*smoothstep(.48,.72,texture(paperTex,(world.yx-travel*vec2(.18,.05))*.013).g);
      c*=1.-.22*wet;
      c+=wet*day*vec3(.14,.155,.16)*smoothstep(.61,.74,wash.g+.19*brush.r);
    }
    if(day>.1)c*=mix(vec3(1.),vec3(.38,.51,.68),shade*day*(material==0?1.:.62)*(1.-.79*overcast));
    if(material==3){
      float mark=texture(paperTex,world.xy*vec2(.35,.52)).r;
      c*=tint*(.65+.54*mark)*(1.-.32*wet);
      c+=gold*vec3(.18,.065,.016)*smoothstep(.059,.19,world.z)*(1.-shade);
    }
    if(material==4)c*=tint*(.81+.35*texture(paperTex,(world.zy+world.x*vec2(.09,.34))*.51).g)*(1.-wet*.18);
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
layout(location=2) in vec3 spray;
uniform highp sampler2D bendTex;
out vec3 world;
out vec3 uvw;
out float brightness;
out vec2 strokeUV;
flat out int stem;
flat out float maple;
const vec2 corners[6]=vec2[](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){
  float h=shape.x,k=shape.w;
  vec2 v=corners[gl_VertexID%6];
  int slice=gl_VertexID/6;
  bool tree=k<3.5;
  maple=(root.x< -18.&&root.x> -59.&&abs(root.y+2.)<24.&&(k==1.||k==2.||k==5.))?
      (k==1.?1.:2.):0.;
  bool bent=!tree&&spray.z>.5;
  if(bent){
    v.x=(float(slice%16)+v.x)/16.;
    v.y=(float((slice/16)%2)+v.y)*.5;
    slice/=32;
  }
  float d=distance(root,eye);
  float heading=hash(root.xy)*6.283185;
  stem=slice>=3?1:0;
  uvw=vec3(v.x,1.-v.y,k);
  // Anchor the wash to the local bough. A projection onto a fixed world
  // axis degenerates into stripes on branches parallel to that axis.
  strokeUV=root.xy*.17+vec2(.29*float(slice),.11*float(slice))
    +h*vec2((v.x-.5)*shape.y*.19+.032*v.y,v.y*.17);
  brightness=shape.z;
  world=root;
  float depth=dot(root-eye,forward);
  bool frame=maple>0.&&length(eye-centre)>24.&&forward.x<-.8;
  float clearance=maple>0.&&shape.y>1.3?.92:(depth<9.?.62:.16);
  bool blocked=tree&&!frame&&depth<length(eye-centre)&&depth>-.1&&abs(dot(root-eye,right))<h*clearance;
  if((pass!=2 && (blocked||depth<.32)) || (k>5.5 && (d>39.||pass!=0)) ||
     (pass==2 && distance(root.xy,centre.xy)>60.) ||
     (slice>0&&d>74.&&pass!=2) || (slice==2&&!tree)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float wind=gust(root.xy,tree?2.45:.0);
  float wave=wind*(.96+.38*sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x));

  if(stem==1){
    float phi=heading+(float(slice-3)+v.x)*1.04719755;
    float radius=(.022-.016*v.y)*h;
    world.xy+=radius*vec2(cos(phi),sin(phi));
    world.z+=h*(k>2.5?.38:.562)*v.y-.24;
    brightness*=.69+.68*max(0.,cos(phi)*sun.x+sin(phi)*sun.y);
  }else{
    float phi=heading+float(slice)*(tree?1.04719755:1.57079633);
    vec2 side=vec2(cos(phi),sin(phi));
    if(!tree)side=slice==0?spray.xy:vec2(-spray.y,spray.x);
    if(d>74.&&pass!=2)side=right.xy;
    // Keep an edge-on leaf card from stretching into a dark, vertical seam.
    if(tree&&pass!=2&&abs(dot(side,right.xy))<.12&&d<74.){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    world.xy+=side*((v.x-.5)*shape.y*h);
    world.z+=h*v.y-(tree?.155:.047);
    world.xy+=vec2(.28,.96)*wave*v.y*h*(tree?.018:.39);
    if(!tree)brightness*=.92+.19*abs(wave);
    if(bent){
      ivec2 coord=ivec2(slice*17+int(v.x*16.+.5),int(spray.z)-1);
      vec3 bend=texelFetch(bendTex,coord,0).xyz;
      world+=bend*v.y*(.38+.62*v.y);
    }
    brightness*=.94+.08*cos(phi);
  }
  gl_Position=project(world);
}`;
export const plantFragment=common+lighting+`
uniform sampler2DArray botany;
in vec3 world,uvw;
in float brightness;
in vec2 strokeUV;
flat in int stem;
flat in float maple;
out vec4 ink;
void main(){
  vec4 c=stem==1?vec4(.255,.16,.118,1.):texture(botany,uvw);
  if(c.a<.39)discard;
  if(pass==1&&world.z<0.)discard;
  float d=distance(world,eye);
  float dark=shadow(world);
  // Preserve the painted silvery edges of thin grass at lower mip levels.
  vec2 brush=texture(paperTex,strokeUV).rg;
  vec3 paint=c.rgb*brightness*tint*(.79+.26*brush.r+.16*brush.g);
  if(stem==1)paint*=.64+.61*texture(paperTex,vec2(world.z*.087,world.x+world.y)).r;
  if(maple>0.&&stem==0){
    float l=smoothstep(.122,.75,c.r*.76+c.g*.24+.22*(brush.g-.5)+.18*(.52-uvw.y)+
        (maple==1.?.128:.049));
    vec3 root=maple==1.?vec3(.195,.145,.067):vec3(.214,.046,.069);
    vec3 mid=maple==1.?vec3(.985,.549,.09):vec3(.831,.075,.088);
    vec3 end=maple==1.?vec3(1.19,.953,.33):vec3(1.09,.463,.177);
    vec3 wash=mix(mix(root,mid,smoothstep(.01,.56,l)),end,smoothstep(.49,1.,l));
    float thin=1.-smoothstep(.59,.8,uvw.y);
    float leaf=smoothstep(.03,.15,c.g-c.b+.06*(.5-uvw.y));
    paint=mix(paint,wash*brightness*tint,thin*(.45+.53*leaf));
    dark*=1.-.6*thin;
  }
  paint*=1.-wet*.16;
  if(uvw.z>5.5){
    float pool=smoothstep(.26,.712,brush.g+brush.r*.23);
    paint*=1.+.28*(1.-c.a);
    paint=mix(paint,paint*vec3(1.34,.97,.57),gold*pool);
  }
  paint*=mix(vec3(1.),vec3(.47,.59,.74),dark*day*(1.-overcast*.78));
  float light=gold*(1.-dark)*smoothstep(.28,.92,1.-uvw.y)*smoothstep(.34,.95,brush.g+brush.r*.23);
  paint+=vec3(.27,.094,.009)*light;
  paint*=mix(vec3(1.),vec3(.68,.81,.94),gold*(1.-smoothstep(7.,35.,d))*.78);
  if(uvw.z<5.5){
    float bounced=gold*(1.-smoothstep(9.,48.,d))*(.36+.64*brush.g);
    paint+=bounced*vec3(.043,.024,.008);
  }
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
  sky=mix(sky,cloud,smoothstep(.45-.25*cover,.68,vapor)*smoothstep(.016,.23,altitude)*(.67-.37*gold));
  sky+=vec3(.118,.031,-.018)*gold*smoothstep(.57,.71,cloudInk.r+.097*vapor);
  float s=distance(ray,normalize(sun));
  float east=clamp(.5+.5*sun.x,0.,1.);
  sky=mix(sky,vec3(.791,.619,.654),gold*(1.-east)*.56);
  sky+=mix(vec3(.08,.095,.15),vec3(.193,.054,.002),day)*(1.-overcast)/(1.+28.*s*s);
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
  float bank=texture(bankTex,(p+125.5)/251.).r*8.-4.;
  float stream=1.-smoothstep(27.,71.,p.x);
  float shoal=1.-smoothstep(3.,21.,abs(p.x));
  float shallow=max(shoal*.78,smoothstep(-3.35,-.28,bank));
  float breeze=gust(p,1.05);
  vec2 current=vec2(p.y*.067-travel*.003,p.x*.34-time*(.007+.041*stream));
  vec2 wash=texture(paperTex,current).rg;
  vec2 stain=texture(paperTex,vec2(p.x+.44*p.y,p.y)*.083).rg;
  float ripples=0.;
  vec2 displacement=vec2(0.);
  for(int i=0;i<ringCount;i++){
    float age=rings[i].z;
    vec2 v=p-rings[i].xy;
    v.x-=.207*age*stream;
    v.y-=.088*age*breeze;
    // At 2.5 m even the oldest ring contributes less than one colour bit.
    if(dot(v,v)>6.25)continue;
    float r=length(v);
    float b=r-.12-1.22*age*(1.-.12*shallow)+.088*(wash.r-.5);
    float broken=smoothstep(.15,.83,wash.g+.29*v.y/(.1+r)+.18*wash.r);
    ripples+=exp(-b*b*561.)*(1.-age)*(.08+.89*broken);
    displacement+=v/(.02+r)*cos(28.*b)*exp(-b*b*24.)*(1.-age)*.028;
  }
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
  vec2 offset=vec2(.005*(sheen-.6),.007*wave)*(.54+.46*stream)+displacement;
  vec3 reflection=texture(mirrorTex,gl_FragCoord.xy/size+offset).rgb;
  float foam=1.-smoothstep(.005,.145,abs(bank+.067*wave+.15));
  vec3 blue=mix(vec3(.035,.107,.173),vec3(.142,.393,.441),day);
  float grazing=pow(1.-abs(ray.z),3.);
  blue=mix(blue,mix(vec3(.077,.151,.185),vec3(.233,.331,.424),smoothstep(0.,20.,d)),gold);
  float pool=smoothstep(18.,31.,-world.x)*(1.-smoothstep(52.,65.,-world.x));
  blue=mix(blue,vec3(.092,.239,.181)*tint,pool);
  vec3 c=mix(blue,reflection,.275+.45*grazing+pool*.165);
  c=mix(c,vec3(.179,.292,.355),gold*.28*(1.-shallow*.4));
  vec3 silt=mix(vec3(.107,.252,.232),vec3(.48,.384,.234),smoothstep(.22,.86,stain.g+.14*stain.r));
  c=mix(c,silt*tint,shallow*(.16+.42*(1.-grazing)));
  float flare=dot(normalize(ray.xy+offset*1.41),normalize(sun.xy));
  float sunPath=smoothstep(.994,.99996,flare)*gold;
  c=mix(c,vec3(.866,.386,.216),sunPath*(.21+.30*wash.g+.13*wave));
  c=mix(c,vec3(.146,.246,.312),gold*.34*(1.-sunPath));
  c+=vec3(.52,.312,.177)*smoothstep(.999991,1.,flare)*gold*(.28+.49*sheen);
  c+=(sheen-.72)*vec3(.083,.108,.11)*day;
  c*=1.-.37*shadow(world)*day*(1.-overcast);
  c+=smoothstep(1.24,1.46,sheen)*day*vec3(.27,.243,.19);
  c+=vec3(.27,.264,.18)*foam*(.18+day)*smoothstep(.67,1.08,sheen);
  c+=vec3(.18,.15,.115)*day*smoothstep(.72,.83,texture(paperTex,current*vec2(.46,.51)).r);
  c+=vec3(.69,.78,.785)*min(1.,ripples)*(.38+.62*day);
  ink=vec4(c,1.-shallow*(.33-.22*grazing));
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
  c=mix(c,(a+b)*.5,.166+.218*pool);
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
    float strength=day*(.021+.137*pow(facing,8.))*(.55+.67*gold)*(1.-overcast);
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
  // Backlit paper keeps a cooler pool of colour at the shadow edge.
  float scatter=gold*smoothstep(.73,.988,facing)*smoothstep(7.,54.,z);
  c+=vec3(.048,.019,.001)*scatter;
  float value=dot(c,vec3(.29,.59,.12));
  float halfTone=1.-smoothstep(.12,.59,value);
  c=mix(c,c*vec3(.744,.871,.947)+vec3(.022,.021,.024),gold*halfTone);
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
