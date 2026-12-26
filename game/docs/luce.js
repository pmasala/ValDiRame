import * as patina from './patina.js';
import {bankVertexGLSL,bankFragmentGLSL} from './argine.js';
import {surfaceGLSL} from './engine3d/surface.js';
import {stableGridGLSL,penumbraGLSL,diffuseGLSL,localLightGLSL,localFilterGLSL} from './engine3d/radiance.js';
import {historyGLSL} from './engine3d/history.js';
import {opticsGLSL} from './engine3d/optics.js';
import {mediumGLSL} from './engine3d/medium.js';
import {groundLight,streamLight,portraitLight,finishLight} from './luce-riva.js?v=60';
import {flora} from './lod.js?v=23';
import {houses as existing} from './case.js';
import {lodges} from './libro.js';
const houses=existing.concat(lodges);
const roofs=houses.map(({x,y,a,b})=>
  `  if(all(lessThan(abs(p.xy-vec2(${x.toFixed(2)},${y.toFixed(2)})),vec2(${a.toFixed(2)},${b.toFixed(2)}))))opacity=0.;`
).join('\n');
// The main camera, reflected valley and shadow camera all use the same metre grid.
// GLSL ES 3.00. The world is Z-up. The projection deliberately matches Raster.h.
export const common=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2D;
uniform vec3 eye,forward,right,up,sun,timeLight,tint,haze,centre;
uniform vec2 scale;
uniform vec4 people,climate;
uniform sampler2D windTex,paperTex,reliefTex;
uniform float surfacePower;
uniform float travel,shotLight;
uniform vec4 focalPoint;
uniform vec3 posedRoot;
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
// The colour field belongs to the meadow, never to the eye or LOD.
// Soil, tuft cutouts and individual blades all sample the same pigment.
float hay(vec2 p){
  float patchHue=sin(.61*p.x+.28*p.y)+.65*sin(.82*p.y-.12*p.x)+.31*cos(2.5*p.x+1.6*p.y);
  return smoothstep(-.4,1.3,patchHue);
}
vec3 bladePaint(float dry,float tip){
  vec3 low=mix(vec3(.046,.213,.162),vec3(.135,.262,.111),dry);
  vec3 high=mix(vec3(.464,.747,.288),vec3(.881,.758,.277),dry);
  return mix(low,high,tip*(.78+.22*tip));
}
vec3 fieldLight(vec3 paint,float tip,float shade){
  float lit=day*(1.-shade)*(1.-overcast);
  vec3 c=paint*tint*(.83+.18*tip+.14*lit)*(1.-.17*wet);
  c*=mix(vec3(1.),vec3(.585,.771,.923),shade*day*(1.-overcast*.74));
  c+=vec3(.026,.039,.034)*shade*day+.4*paint*vec3(.51,.32,.113)*lit*tip*tip;
  return c+vec3(.204,.121,.015)*lit*tip*tip*(.4+gold);
}
${stableGridGLSL}
${localLightGLSL}
vec3 lightSpace(vec3 p){
  vec3 L=normalize(vec3(sun.xy,max(.27,sun.z)));
  vec3 X=normalize(cross(L,vec3(0.,1.,0.)));
  vec3 Y=cross(X,L);
  vec3 v=p-centre;
  if(shotLight>.5){
    vec2 shift=lockedGrid(vec2(dot(centre,X),dot(centre,Y)),76.,1536.);
    return vec3((vec2(dot(v,X),dot(v,Y))+shift)/38.,-dot(v,L)/88.);
  }
  return vec3(dot(v,X)/38.,dot(v,Y)/38.,-dot(v,L)/88.);
}
vec4 project(vec3 p){
  if(pass==3)return vec4(keySpace(p,posedRoot,sun),1.);
  if(pass==2)return vec4(lightSpace(p),1.);
  if(pass==1)p.z=-p.z;
  vec3 v=p-eye;
  float z=dot(v,forward);
  return vec4(vec2(dot(v,right),dot(v,up))*scale,z*1.00018-.180016,z);
}
`;
export const lighting=`
uniform sampler2D shadowTex;
uniform vec3 homes[8];
${penumbraGLSL}
float shadow(vec3 p){
  vec3 c=lightSpace(p)*.5+.5;
  float edge=max(abs(c.x-.5),abs(c.y-.5));
  if(edge>=.5||c.z<=.0||c.z>=1.)return 0.;
  if(shotLight>.5&&distance(p,eye)<35.)return filteredSun(c)*(1.-smoothstep(.425,.5,edge));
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
// Static height field in the existing sun pass. A small inward normal
// bias prevents self-shadowing on sun-facing slopes at grazing incidence.
export const mountainCaster=common+`
layout(location=0) in float altitude;
layout(location=1) in vec4 relief;
void main(){
  vec3 p=vec3(float(gl_VertexID/901-450),float(gl_VertexID%901-450),altitude);
  vec3 n=relief.xyz*2.-1.;
  vec3 c=lightSpace(p-.118*n);
  gl_Position=vec4(c+vec3(0.,0.,.0016),1.);
}`;
export const alpineVertex=common+`
layout(location=0) in float altitude;
layout(location=1) in vec4 relief;
layout(location=2) in vec3 cell;
layout(location=3) in vec4 heights;
layout(location=4) in vec4 corner0;
layout(location=5) in vec4 corner1;
layout(location=6) in vec4 corner2;
layout(location=7) in vec4 corner3;
layout(location=8) in vec4 levels;
uniform sampler2D calciteMap;
uniform float calciteMix;
uniform sampler2D beddingTex;
uniform vec2 soleHeight;
out float sward;
out vec3 scarp;
out vec3 world,pigment;
float gradient(float a,float b,float x){
  float t=clamp((x-a)/(b-a),0.,1.);
  return 6.*t*(1.-t)/(b-a);
}
void main(){
  world=vec3(float(gl_VertexID/901-450),float(gl_VertexID%901-450),altitude);
  scarp=vec3(0.);
  pigment=relief.xyz*2.-1.;sward=relief.w;
  if(cell.z>.5){
    // At a shared edge both squares use the same two endpoint demands.
    // Extra vertices of the finer square collapse onto the coarser one.
    int row=int(cell.z)+1;
    vec2 grid=vec2(gl_VertexID/row,gl_VertexID%row)/cell.z;
    float lod=max(max(levels.x,levels.y),max(levels.z,levels.w));
    if(grid.x==0.)lod=max(levels.x,levels.w);
    if(grid.x==1.)lod=max(levels.y,levels.z);
    if(grid.y==0.)lod=max(levels.x,levels.y);
    if(grid.y==1.)lod=max(levels.w,levels.z);
    float baseSteps=float(1<<int(floor(lod)));
    vec2 parent=floor(grid*baseSteps+.0001)/baseSteps;
    vec2 child=floor(grid*baseSteps*2.+.0001)*.5/baseSteps;
    vec2 uv=mix(parent,child,smoothstep(.0,1.,fract(lod)));
    vec4 weight=vec4(1.-max(uv.x,uv.y),max(uv.x-uv.y,0.),min(uv.x,uv.y),max(uv.y-uv.x,0.));
    world=vec3(cell.xy+uv,dot(weight,heights));
    vec4 normalAO=corner0*weight.x+corner1*weight.y+corner2*weight.z+corner3*weight.w;
    pigment=normalAO.xyz*2.-1.;sward=normalAO.w;
    vec3 n=normalize(pigment);
    float density=dot(weight,levels);
    if(density<.001){gl_Position=project(world);return;}
    // Beds have unequal thickness, hard caps and weaker eroded bases.
    // Always use the undeformed rock as the reference for the next layer.
    float eyeGap=distance(world,eye);
    float falloff=(1.-smoothstep(8.,13.4,eyeGap))*smoothstep(.2,.82,eyeGap);
    // Only the volume occupied by an actor is protected. A high lip above
    // the path should stay fixed while either companion walks below it.
    vec2 gaps=world.zz-soleHeight;
    gaps-=clamp(gaps,vec2(0.),vec2(1.86,1.14));
    float foot=min(length(vec3(world.xy-people.xy,gaps.x)),length(vec3(world.xy-people.zw,gaps.y)));
    float amount=falloff*smoothstep(.48,1.25,foot)*smoothstep(.0,1.4,density);
    // Avoid a lip crossing the tracking ray when looking back downhill.
    vec3 ray=centre-eye;
    vec3 closest=eye+ray*sat(dot(world-eye,ray)/max(.001,dot(ray,ray)));
    amount*=smoothstep(.15,.64,distance(world,closest));
    amount*=(1.-smoothstep(.57,.846,n.z))*smoothstep(6.,29.,world.z);
    amount*=1.-smoothstep(89.,133.,world.z);
    amount*=smoothstep(125.,130.,max(abs(world.x),abs(world.y)));
    float h=world.z+.176*world.x-.094*world.y+2.6*sin(.042*world.x+.019*world.y)+.73*sin(.061*world.y-.074*world.x);
    vec2 q=vec2(.111*world.y+.014*world.z,.111*world.x-.018*world.z);
    vec2 axes=n.xy*n.xy;
    vec4 u=textureLod(beddingTex,vec2(q.x,h*.124),2.);
    vec4 v=textureLod(beddingTex,vec2(q.y,h*.124),2.);
    vec4 crust=mix(v,u,axes.x/max(.001,axes.x+axes.y));
    float region=sin(.016*world.x-.009*world.y)+.54*sin(.041*h+.013*world.y)+.24*cos(.052*world.x+.032*world.y);
    float shale=1.-smoothstep(-1.07,-.32,region);
    vec2 plane=mat2(.81,.59,-.59,.81)*world.xy;
    float fold=textureLod(beddingTex,plane*.057,3.).a-.5;
    float bend=h*1.39+.034*world.x+.085*world.y;
    float split=textureLod(beddingTex,plane*.125+vec2(.21,.02)*h,3.).a-.5;
    float bed=(h+.49*fold+.144*(crust.a-.5)+.19*split)*.604+.178*sin(bend);
    float id=floor(bed),t=fract(bed);
    float seed=hash(vec2(id,3.54));
    vec2 joint=plane*vec2(.59,.43)+vec2(.13,-.084)*h+id*vec2(.32,1.17);
    float breach=pigmentNoise(joint);
    float side=pigmentNoise(joint*2.15+.87);
    float jointCut=smoothstep(.255,.718,breach+.49*(side-.5)+.62*(crust.a-.5)+.25*split);
    float footStart=.055+.035*seed;
    float capEnd=.45+.21*seed;
    float face=smoothstep(footStart,.282,t)*(1.-smoothstep(capEnd,.99,t));
    float base=smoothstep(.0,.118,t)*(1.-smoothstep(.131,.345,t));
    float bevel=smoothstep(.46+.21*seed,.81+.1*seed,t)*(1.-smoothstep(.86,1.,t));
    float patchiness=pigmentNoise(.35*joint+vec2(2.61,8.5));
    float worn=mix(.08,1.,jointCut)*(.76+.24*seed)*smoothstep(.061,.59,patchiness+.16);
    float seam=(smoothstep(.31,.67,crust.a)-.46);
    float slip=fract(2.*bed);
    float leaf=smoothstep(.11,.35,slip)*(1.-smoothstep(.57,.96,slip));
    float ledge=mix(face,.56*face+.31*leaf,shale);
    float extent=amount*(worn*(.358*ledge-.041*base)+.119*seam);
    // Offset along the wall normal. This permits an actual undercut
    // without attaching a second floating shell to the mountainside.
    if(density>2.&&calciteMix>.0){
      float lod=clamp(7.7-density,2.4,5.);
      vec2 uvX=vec2(world.y*.213,.214*h+.035*world.z);
      vec2 uvY=vec2(world.x*.213+.31,uvX.y);
      float layer=mix(textureLod(calciteMap,uvY,lod).a,textureLod(calciteMap,uvX,lod).a,
        axes.x/max(.001,axes.x+axes.y));
      extent+=amount*calciteMix*smoothstep(2.,4.7,density)*.14*(layer-.5);
    }
    world+=n*extent;
    // Differentiate the bedding profile, then interpolate this slope over
    // the surface. Facet normals alone show the triangulation in backlight.
    float ds=gradient(footStart,.282,t)-gradient(capEnd,.99,t);
    ds=mix(ds,.56*ds+.62*(gradient(.11,.35,slip)-gradient(.57,.96,slip)),shale);
    float slope=(.604+.247*cos(bend))*(.358*ds-.041*(gradient(.0,.118,t)-gradient(.131,.345,t)));
    scarp=amount*vec3(worn*.77*base+.07*(1.-face)+.34*max(0.,-seam),worn*bevel,.79*worn*slope);
  }
  gl_Position=project(world);
}`;
export const surfaceVertex=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 color;
layout(location=2) in float grassy;
out float sward;
out vec3 scarp;
out vec3 world,pigment;
void main(){
  world=position;
  scarp=vec3(0.);
  pigment=color/255.;sward=grassy;
  gl_Position=project(world);
}`;
// Same stationary pixel test in the solid, shadow and reflected passes.
const pattern=`
float threshold(){
  // An integer mix removes diagonal bands at grazed silhouettes. No time
  // component, so the two LODs stay complementary even in a still image.
  uvec2 p=uvec2(gl_FragCoord.xy);
  uint n=p.x*1597334677u+p.y*3812015801u;
  n=(n^(n>>16u))*2246822519u;
  return float(n>>8u)*(1./16777216.);
}
`;
const stipple=pattern+`flat in float level;`;
const solidMask=pattern+`
uniform float coverage;
void clipTier(){if(coverage<1.&&threshold()>=coverage)discard;}
`;
export const depthFragment=common+solidMask+`
void main(){clipTier();}
`;
export const leafDepthFragment=common+stipple+`
flat in float upper;
uniform sampler2DArray botany;
in vec3 uvw;
void main(){
  if(texture(botany,uvw).a<.39)discard;
  float test=threshold();
  if(test<level||test>=upper)discard;
}`;
const surfaceSource=(mirror,opaque=false)=>common+lighting+surfaceGLSL+(opaque?pattern:solidMask)+`
uniform vec3 hearthPosition;
uniform vec4 lodge;
uniform float stove;
uniform float outgoing;
uniform vec4 brassFire;
uniform sampler2D ridgeTex,mineral,forestShade,beddingTex,calciteMap,horizonMap;
uniform float calciteMix;
uniform sampler2D ridgeStone;
#ifdef NORTH
uniform sampler2D northRock;
#endif
uniform float ribMix;
// The three scales stay attached to the same bedrock even as the lens or
// tessellation changes. The vertical projection is shared by adjacent faces.
struct Cliff {vec3 slope; float light; float stain;};
Cliff dolomia(vec3 q,vec3 weights){
  vec4 a=texture(ridgeStone,q.yz+vec2(.41,.0),-.68);
  vec4 b=texture(ridgeStone,q.xz,-.68);
  vec4 c=texture(ridgeStone,q.xy+vec2(.57,.21),-.68);
  vec3 slope=vec3(weights.y*(b.r-.5)+weights.z*(c.r-.5),
      weights.x*(a.r-.5)+weights.z*(c.g-.5),
      weights.x*(a.g-.5)+weights.y*(b.g-.5));
  vec2 mineral=a.ba*weights.x+b.ba*weights.y+c.ba*weights.z;
  return Cliff(slope,mineral.x,mineral.y);
}
vec3 chiselled(vec3 n,vec3 delta){
  return normalize(n+delta-n*dot(n,delta));
}
// Folded bedding and two cross-joint systems. The foreground and horizon
// share the formation boundaries, so a change of distance cannot recolour
// the rock. Interpreted in world space, including the lake reflection.
float datum(vec3 p){
  return p.z+.176*p.x-.094*p.y+2.6*sin(.042*p.x+.019*p.y)+.73*sin(.061*p.y-.074*p.x);
}
float facies(vec3 p,float z){
  return sin(.016*p.x-.009*p.y)+.54*sin(.041*z+.013*p.y)+.24*cos(.052*p.x+.032*p.y);
}
float rockHeight(vec3 f,vec3 sx,vec3 sy,vec3 w){
  return w.x*textureGrad(calciteMap,f.yz,sx.yz,sy.yz).a
        +w.y*textureGrad(calciteMap,f.xz+vec2(.31,0.),sx.xz,sy.xz).a
        +w.z*textureGrad(calciteMap,f.xy+vec2(.43,.21),sx.xy,sy.xy).a;
}
vec3 geology(vec3 p,vec3 n,vec3 surface,float d,float glow,vec4 chip,vec4 gravel,vec2 warp){
  float bed=datum(p);
  float unit=facies(p,bed);
  float strata=bed+.23*warp.y+.066*(chip.a-.5);
  float iron=smoothstep(.15,.83,unit+.35*warp.x);
  float shale=1.-smoothstep(-1.07,-.32,unit+.3*warp.y);
  vec3 axis=n*n;axis*=axis*axis;axis/=max(.001,axis.x+axis.y+axis.z);
  // One coarse joint is shared by several finer layers. Thin laminae
  // follow the long axis of the slate instead of stretching the same mark.
  float v=strata*.124;
  vec2 U=vec2(p.y*.111+.014*p.z,v);
  vec2 V=vec2(p.x*.111-.018*p.z,v);
  vec2 T=mat2(.103,-.041,.039,.096)*p.xy+vec2(.007,.046)*p.z;
  vec4 a=texture(beddingTex,U),b=texture(beddingTex,V),c=texture(beddingTex,T);
  vec4 rock=a*axis.x+b*axis.y+c*axis.z;
  vec3 viewDir=normalize(eye-p);
  vec3 travelDir=viewDir-n*dot(n,viewDir);
  vec3 parallax=.079*(rock.a-.51)*travelDir*(1.-smoothstep(8.,27.,d));
  vec2 fine=vec2(.217,.249);
  vec4 ax=texture(beddingTex,(vec2(p.y,strata)+parallax.yz)*fine+vec2(.35,-.11)+warp*.053);
  vec4 ay=texture(beddingTex,(vec2(p.x,strata)+parallax.xz)*fine+vec2(.63,.08)+warp*.053);
  vec4 az=texture(beddingTex,(T+parallax.xy*.138)*vec2(2.07,2.77)+vec2(.23,.41));
  vec4 detail=axis.x*ax+axis.y*ay+axis.z*az;
  // Crossfade two fixed frequencies. Multiplying the absolute altitude
  // by a position-dependent frequency would shear the strata on contact.
  vec4 leaf=texture(beddingTex,vec2(.149*p.x-.093*p.y,.524*strata)+warp*.021);
  float split=shale*(1.-axis.z)*.76;
  detail.ba=mix(detail.ba,leaf.ba,split);
  ax.g=mix(ax.g,leaf.g,split);ay.g=mix(ay.g,leaf.g,split);
  // Tangent normals from the eroded joint profile, projected back onto
  // each exposed plane. Use the actual sun vector for raking light.
  vec3 normalDelta=vec3(axis.y*(b.r-.5),axis.x*(a.r-.5),axis.x*(a.g-.5)+axis.y*(b.g-.5))
    +axis.z*vec3(c.rg-.5,0.);
  normalDelta+=.58*vec3(axis.y*(ay.r-.5),axis.x*(ax.r-.5),axis.x*(ax.g-.5)+axis.y*(ay.g-.5))
    +axis.z*.58*vec3(az.rg-.5,0.);
  vec3 facet=normalize(surface+1.24*(normalDelta-n*dot(n,normalDelta)));
  float key=dot(facet,normalize(sun));
  float direct=smoothstep(-.05,.48,key);
  float bevel=smoothstep(.19,.62,facet.z-n.z+.15*gravel.a);
  float wash=texture(paperTex,vec2(.014*(p.x+p.y),strata*.056)).g;
  float sediment=texture(mineral,vec2(.017*(p.x-.51*p.y),strata*.069)+warp*.016).a;
  float band=smoothstep(.28,.62,.65*wash+.35*sediment+.13*(detail.b-.5));
  float ore=iron*(.27+.73*band);
  float exposure=clamp(.247+.24*direct+.21*key+.12*bevel+.13*facet.z
    +.73*(rock.b-.46)+.45*(detail.b-.49)+.23*(gravel.b-.49)+.23*warp.r+.136*band,.0,1.);
  vec3 shadow=mix(vec3(.139,.176,.282),vec3(.243,.163,.224),glow);
  vec3 chalk=mix(vec3(.98,.921,.806),vec3(1.13,.685,.417),glow);
  vec3 bright=mix(chalk,mix(vec3(.982,.735,.573),vec3(1.125,.587,.321),glow),ore);
  bright=mix(bright,mix(vec3(.687,.781,.845),vec3(.825,.619,.571),glow),shale);
  vec3 stone=mix(shadow,bright,exposure);
  // Plate-sized fissures run out at a bedding change. Oxide accumulates
  // on the lower shoulder while worn faces expose a warm limestone core.
  vec3 ledgeQ=vec3(p.x-.074*p.z,p.y+.077*p.z,bed);
  ledgeQ.xy+=warp*.19;
  Cliff slab=dolomia(ledgeQ*vec3(.058,.058,.043),axis);
  Cliff plates=dolomia(ledgeQ*vec3(.243,.243,.185)+vec3(.263,.71,.313),axis);
  float exposed=smoothstep(.15,.83,slab.stain+.39*warp.y+.18*gravel.a);
  float damp=1.-smoothstep(.15,.47,slab.stain+.18*warp.x);
  float closePlate=1.-smoothstep(8.,34.,d);
  float carved=mix(slab.light,plates.light,.65*closePlate);
  // A minor iron horizon interrupts the more continuous beds. Calcite
  // fills just some of the eroded seams on the sun-facing lip.
  float stain=smoothstep(.41,.669,.51*plates.stain+.3*slab.stain+.26*chip.a);
  vec3 bump=slab.slope*(1.9-.76*closePlate)+plates.slope*2.03*closePlate;
  vec3 rockN=chiselled(surface,bump);
  float facing=dot(rockN,normalize(sun));
  float sunlight=smoothstep(-.16,.52,facing);
  float keyLight=sat(.237+.16*rockN.z+.31*sunlight+.19*facing+.152*band
    +1.42*(carved-.49)+.214*(rock.b-.45)+.23*(detail.b-.49)+.091*warp.y);
  vec3 shade=mix(vec3(.145,.195,.276),vec3(.254,.175,.235),glow);
  vec3 bleached=mix(vec3(1.02,.953,.844),vec3(1.18,.704,.426),glow);
  vec3 red=mix(vec3(1.01,.618,.402),vec3(1.19,.526,.283),glow);
  vec3 strataTint=mix(bleached,red,iron*(.2+.42*exposed+.38*stain));
  strataTint=mix(strataTint,mix(vec3(.591,.731,.871),vec3(.876,.661,.526),glow),shale);
  vec3 planes=mix(shade,strataTint,keyLight);
  float recessed=1.-smoothstep(.185,.454,carved);
  planes*=1.-.4*recessed;
  float stream=damp*smoothstep(.16,.71,.66*sediment+.27*chip.a+.2*rock.a);
  planes=mix(planes,planes*vec3(.59,.7,.76),stream*.78);
  float faceBlend=ribMix*(.67+.16*smoothstep(12.,64.,d));
  stone=mix(stone,planes,faceBlend);
  stone+=ribMix*smoothstep(.66,.83,carved)*mix(vec3(.077,.086,.093),vec3(.17,.13,.084),sunlight);
  float joint=smoothstep(.17,.53,rock.b+.07*(detail.r-.5))*smoothstep(.07,.38,detail.b);
  stone*=mix(vec3(.61,.676,.747),vec3(1.),joint);
  float calcite=smoothstep(.704,.821,detail.b+.16*warp.r+.067*gravel.a)*smoothstep(.2,.6,sediment);
  stone+=vec3(.23,.216,.19)*calcite*(.48+.52*direct);
  // Broken mineral flecks in the nearest few metres. All coordinates
  // are stable when the lens moves or the underlying mesh changes.
  vec2 grainUV=vec2(dot(p.xy,vec2(.71,-.53)),.67*strata+.23*p.y+.19*p.x);
  vec4 flint=texture(beddingTex,grainUV+warp*.13);
  float nearRock=1.-smoothstep(5.,21.,d);
  float flake=smoothstep(.57,.74,flint.b+.14*(detail.a-.5));
  float pore=1.-smoothstep(.19,.38,flint.b+.09*(rock.b-.5));
  stone+=nearRock*(vec3(.113,.097,.083)*flake*(.39+.61*direct)-stone*.195*pore);
  // Linear world-space derivatives. Avoid parallax or coordinate noise
  // in the mip footprint, including when a second grid takes over.
  vec3 du=dFdx(p),dv=dFdy(p);
  float footprint=max(length(du),length(dv));
  float local=calciteMix*(1.-smoothstep(8.,18.,d))*(1.-smoothstep(.044,.144,footprint));
  vec3 f=p*.213;
  f.z=.214*bed+.035*p.z;
  vec3 sx=.89*dFdx(f),sy=.89*dFdy(f);
  if(local>.001){
    // Use the same coordinates as the vertex relief. Surface normals for
    // projection have no dependency on the view direction or tessellation.
    vec3 weights=n*n;weights*=weights;
    weights/=dot(weights,vec3(1.));
    float ndv=max(.0,dot(n,viewDir));
    float resolved=(1.-smoothstep(.012,.036,footprint))*(1.-smoothstep(7.,12.,d));
    vec3 L=normalize(sun);
    float incidence=dot(n,L);
    // Residual relief between mesh samples. Fade the ray length at a
    // grazing angle, where unconstrained offsets would smear the chips.
    if(resolved>.0){
      float topHeight=rockHeight(f,sx,sy,weights);
      float depth=(topHeight-.5)*.048*resolved/(.42+ndv);
      f+=vec3(.213,.213,.249)*travelDir*depth;
    }
    vec4 left=textureGrad(calciteMap,f.yz,sx.yz,sy.yz);
    vec4 front=textureGrad(calciteMap,f.xz+vec2(.31,0.),sx.xz,sy.xz);
    vec4 top=textureGrad(calciteMap,f.xy+vec2(.43,.21),sx.xy,sy.xy);
    vec4 mineralSample=left*weights.x+front*weights.y+top*weights.z;
    vec3 rough=vec3(weights.y*(front.r-.5)+weights.z*(top.r-.5),
      weights.x*(left.r-.5)+weights.z*(top.g-.5),weights.x*(left.g-.5)+weights.y*(front.g-.5));
    // Local visibility of the sun behind the lip of a split.
    float occluded=0.;
    if(resolved>.0&&incidence>-.12){
      vec3 sunStep=(L-n*incidence)*vec3(.213,.213,.249)*.041;
      float blocker=rockHeight(f+sunStep,sx,sy,weights);
      occluded=resolved*smoothstep(.03,.24,blocker-mineralSample.a-.27*max(.0,incidence));
    }
    // A second grain at 1.24 m breaks up polished faces. Rotate the
    // projection at this scale to avoid tracing the parent fissure.
    // Tilt all three axes. A nearly horizontal ledge normal can otherwise
    // flatten both scales onto XY even where a chipped face is vertical.
    mat3 rot=mat3(.8,.48,.36,-.6,.64,.48,0.,-.6,.8);
    vec3 chipUV=rot*f*3.74+vec3(.241,.731,.193);
    vec3 chipDx=rot*sx*3.49,chipDy=rot*sy*3.49;
    vec3 chipAxis=rot*n;
    chipAxis*=chipAxis;
    vec3 pixelPlane=cross(du,dv);
    pixelPlane*=inversesqrt(max(1.e-23,dot(pixelPlane,pixelPlane)));
    vec3 faceAxis=rot*pixelPlane;
    chipAxis=mix(chipAxis,faceAxis*faceAxis,.62);
    vec4 ix=textureGrad(calciteMap,chipUV.yz,chipDx.yz,chipDy.yz);
    vec4 iy=textureGrad(calciteMap,chipUV.xz,chipDx.xz,chipDy.xz);
    vec4 iz=textureGrad(calciteMap,chipUV.xy,chipDx.xy,chipDy.xy);
    vec4 fines=ix*chipAxis.x+iy*chipAxis.y+iz*chipAxis.z;
    vec3 mica=vec3(chipAxis.y*(iy.r-.5)+chipAxis.z*(iz.r-.5),
      chipAxis.x*(ix.r-.5)+chipAxis.z*(iz.g-.5),chipAxis.x*(ix.g-.5)+chipAxis.y*(iy.g-.5));
    rough+=transpose(rot)*mica*.69;
    vec3 carvedN=chiselled(surface,rough*2.42+.79*bump+.53*normalDelta);
    float nl=dot(carvedN,L);
    float keyShade=smoothstep(-.19,.47,nl)*(1.-.86*occluded);
    float bounce=sat(.49+.43*carvedN.z-.12*nl);
    float occlusion=smoothstep(.18,.535,mineralSample.b);
    float oxideMask=sat(.51*stain+.28*slab.stain+.47*(mineralSample.a-.43)+.19*band);
    vec3 pale=mix(bleached,red,iron*(.27+.73*oxideMask));
    pale=mix(pale,mix(vec3(.625,.768,.876),vec3(.823,.652,.575),glow),shale);
    vec3 sky=mix(vec3(.128,.159,.247),vec3(.256,.312,.408),bounce);
    vec3 lit=mix(sky,pale,sat(.137+.49*keyShade+.234*nl+.121*bounce+.12*band));
    lit*=mix(vec3(.52,.572,.687),vec3(1.),occlusion);
    lit*=1.+1.32*(mineralSample.b-.53)+.36*(mineralSample.a-.51);
    lit*=mix(vec3(1.),vec3(.59,.68,.78),stream*.83);
    lit+=vec3(.173,.15,.096)*smoothstep(.66,.83,mineralSample.b)*(.45+.55*keyShade);
    // Let the larger lighting planes continue through joints and weathering.
    float shelf=smoothstep(.21,.56,carvedN.z-n.z+.16*(fines.b-.47));
    float diff=sat(.51+.39*nl+.35*(mineralSample.b-.5)+.28*(carved-.5));
    vec3 closeStone=mix(stone,lit,.44);
    closeStone+=vec3(.22,.186,.157)*shelf*(.45+.55*diff);
    closeStone*=mix(vec3(.823,.87,.976),vec3(1.089,1.04,.98),diff);
    // A broad sheen follows rain-darkened plates. Exposed dry chips
    // scatter light over a wider angle than the wet rock.
    float sheen=max(.0,dot(carvedN,normalize(L+viewDir)));
    float shine=mix(.064*pow(sheen,13.),.33*pow(sheen,39.),wet);
    closeStone+=vec3(.91,.935,1.)*shine*keyShade*day*(1.-.68*overcast);
    closeStone*=1.-.36*occluded-.22*(1.-occlusion);
    closeStone+=vec3(.091,.087,.081)*smoothstep(.718,.91,mineralSample.b);
    float grit=.88*(fines.b-.521)+.27*(fines.a-.48);
    closeStone+=grit*(closeStone*.78+vec3(.44,.401,.358));
    closeStone*=1.-.24*(1.-smoothstep(.19,.429,fines.b));
    closeStone+=vec3(.18,.16,.13)*smoothstep(.625,.786,fines.b+.21*(mineralSample.b-.47));
    // Sparse lichen in damp pockets. Small lobes sit in larger colonies;
    // a narrow dry rim follows the margin of each patch.
    float colony=slab.stain*.31+plates.stain*.24+.19*chip.a+.27*sediment;
    float edge=colony+.33*(fines.a-.5)+.37*(fines.b-.52)+.23*(mineralSample.a-.5)+.39*(gravel.a-.5)+.27*(mineralSample.b-.53);
    float alive=(1.-smoothstep(63.,94.,p.z))*(.21+.79*smoothstep(.1,.77,n.z));
    float moss=alive*smoothstep(.691,.762,edge);
    vec3 crust=mix(vec3(.156,.214,.114),vec3(.82,.697,.234),sat(.23+.53*keyShade+.41*(chip.b-.5)));
    crust+=vec3(.25,.234,.136)*(1.-smoothstep(.752,.817,edge));
    closeStone=mix(closeStone,crust*(.32+.42*mineralSample.b+.76*fines.b),moss*.61);
    // Sub-millimetre mineral grain only at the closest distance. Three
    // oblique sections cross the wall regardless of its projection axis.
    float pores=(1.-smoothstep(.002,.006,footprint))*(1.-smoothstep(3.,6.,d));
    if(pores>.001){
      mat3 cut=mat3(.64,-.6,-.48,.48,.8,-.36,.6,0.,.8);
      vec3 u=cut*p*2.39;
      vec3 ax=cut*du*2.39,ay=cut*dv*2.39;
      vec4 scuff=textureGrad(calciteMap,u.xy,ax.xy,ay.xy);
      vec4 sand=textureGrad(calciteMap,u.yz+vec2(.81,.17),ax.yz,ay.yz);
      vec4 micaCut=textureGrad(calciteMap,u.xz+vec2(.35,.68),ax.xz,ay.xz);
      vec3 wa=cut*pixelPlane;
      wa*=wa;wa*=wa;wa/=max(.001,wa.x+wa.y+wa.z);
      vec4 inclusion=sand*wa.x+micaCut*wa.y+scuff*wa.z;
      float aggregate=.69*(inclusion.b-.525)+.35*(inclusion.a-.485);
      float edgeLight=dot(cut*L,vec3(wa.z*(scuff.r-.5)+wa.y*(micaCut.r-.5),
        wa.z*(scuff.g-.5)+wa.x*(sand.r-.5),wa.x*(sand.g-.5)+wa.y*(micaCut.g-.5)));
      float gravelLight=aggregate+.27*edgeLight;
      closeStone+=pores*(closeStone*.58+vec3(.385,.336,.282))*gravelLight;
    }
    stone=mix(stone,closeStone,local);
  }
  return stone;
}

float woodland(vec3 p){
  vec2 root=(p.xy+256.5)/512.;
  float contact=texture(forestShade,root).r;
  float canopy=texture(forestShade,root+sun.xy*.0042).g;
  return (1.-smoothstep(235.,252.,max(abs(p.x),abs(p.y))))*max(.55*contact,canopy*(1.-.78*overcast)*day);
}
uniform float character;
uniform int material; // 0 ground, 1 ridge, 2 actors & village, 3 river stones, 4 garden, 5 cottage
in vec3 world,pigment;
in float sward;
in vec3 scarp;
out vec4 ink;
void main(){
  ${opaque?'':'clipTier();'}
  ${mirror?'if(world.z<-.018)discard;':''}
  float d=distance(eye,world);
  vec3 c=pigment;
  ${opaque?'':'if(material==2&&brassFire.w>.0&&c.r>1.45&&c.b<.34&&distance(world,brassFire.xyz)<1.17&&threshold()<brassFire.w)discard;'}
  if(material==1||material==10){
    if(material==1&&max(abs(world.x),abs(world.y))>125.)discard;
    // Same cylindrical coordinates for the direct view, the reflection
    // and the software rasterizer. Correct the bearing wrap before LOD.
    float radius=length(world.xy);
    float h=world.z*(1.46-.00125*radius);
    vec2 uv=vec2(atan(world.y,world.x)*.63661977237+radius*.00037,h/256.);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=round(dx.x);
    dy.x-=round(dy.x);
    vec4 mask=textureGrad(ridgeTex,uv,dx,dy);
    // A second pass of smaller, tilted fissures. The cross strokes fade
    // into the same pigment at long range via the mip chain.
    mat2 joints=mat2(3.,0.,-.072,1.31);
    float cut=textureGrad(ridgeTex,joints*uv+vec2(.623,-.327),joints*dx,joints*dy).r-.5;
    float deep=smoothstep(158.,386.,radius);
    float warm=smoothstep(.52,1.,dot(world.xy/radius,sun.xy));
    vec2 brush=texture(paperTex,vec2(world.y+.26*world.x-.085*world.z,world.z)/154.).rg-.5;
    float k=mask.r+.145*brush.r+.12*brush.g+.34*cut;
    // Keep the low shoulders in the valley's shadow.
    k-=.19*(1.-smoothstep(8.,95.,h));
    float glow=gold*(.58+.42*warm);
    // Strata follow the foot of the mountain. UVs are projected onto the
    // tangent of the ridge. Normalise derivatives across the bearing seam.
    vec2 polar=vec2(uv.x*9.,world.z*.035+radius*.009);
    vec2 ax=vec2(dx.x*9.,dFdx(polar.y)),ay=vec2(dy.x*9.,dFdy(polar.y));
    vec4 fault=textureGrad(mineral,polar,ax,ay)-.5;
    mat2 dip=mat2(4.,.25,-.52,1.56);
    // The Y shear uses a whole number of periods around the ridge.
    vec4 grain=textureGrad(mineral,dip*polar+vec2(.1,.34),dip*ax,dip*ay)-.5;
    vec4 fleck=textureGrad(mineral,polar*vec2(19.,9.),ax*vec2(19.,9.),ay*vec2(19.,9.))-.5;
    float joint=.48*fault.r+.32*grain.r+.23*grain.a+.23*fault.g+.21*fleck.r;
    float planes=smoothstep(.22,.74,k+.31*fault.a+.23*grain.g);
    float ridgeLight=sat(.09+.65*planes+.23*k+joint+.19*fleck.b);
    vec3 slate=mix(vec3(.157,.221,.329),vec3(.269,.178,.277),glow);
    vec3 chalk=mix(vec3(.995,.906,.74),vec3(1.13,.572,.302),glow);
    vec3 rock=mix(slate,chalk,ridgeLight);
    // Wind tears the snow into persistent shelves and trails of loose scree.
    float vein=mask.g+.21*grain.a+.19*fault.b+.22*fault.r+.23*cut;
    float snow=smoothstep(.23,.64,vein)*smoothstep(42.,104.,h);
    snow=max(snow,smoothstep(119.,208.,h)*smoothstep(-.3,.16,vein));
    vec3 ice=mix(mix(vec3(.463,.613,.812),vec3(.79,.456,.47),glow),
            mix(vec3(1.07,1.045,.97),vec3(1.14,.905,.64),glow),sat(.23+.75*ridgeLight+.26*grain.r));
    // Broad ribbons of cool shade below the tree line. Wind-scoured
    // shoulders keep an exposed rock face between the stands.
    vec3 surface=cross(dFdx(world),dFdy(world));
    vec3 normal=surface*inversesqrt(max(1.e-16,dot(surface,surface)));
    if(normal.z<0.)normal=-normal;
    float bench=smoothstep(.35,.91,normal.z);
    vec3 flank=normalize(vec3(-world.xy/radius,.46));
    float exposure=dot(normalize(mix(normal,flank,.57)),normalize(sun));
    float lightCut=smoothstep(-.46,.48,exposure+.56*fault.a+.22*grain.g);
    float woods=1.-smoothstep(8.,49.,world.z+9.*fault.a+6.*grain.a);
    float closeStone=1.-smoothstep(161.,228.,radius);
    vec2 side=vec2(dot(world.xy,vec2(.371,.928))-.253*world.z,world.z);
    // Resolve centimetre-scale limestone chips on nearby ledges.
    vec4 flake=texture(mineral,side*vec2(.068,.123)+.005*fault.ra)-.5;
    float strata=grain.a*.37+.46*grain.r+.49*fault.r+.28*fault.g+.23*fleck.g;
    float split=smoothstep(-.27,.14,strata+.23*flake.a);
    float facet=.24+.29*ridgeLight+.23*split+.42*strata+.36*flake.r+.19*fleck.b;
    vec3 outcrop=mix(vec3(.141,.182,.238),vec3(.93,.824,.696),sat(facet));
    rock=mix(rock,outcrop,closeStone);
    rock*=mix(vec3(.67,.768,.945),vec3(1.11,1.046,.956),lightCut);
    if(material==1||d>54.){
      // From across the valley, clusters of vertical ribs read as planes.
      // Avoid polar stretching at the far end of the range.
      vec3 hillN=material==10?normalize(pigment):normalize(mix(normal,flank,.37));
      vec3 weight=hillN*hillN;weight*=weight;
      weight/=max(.001,weight.x+weight.y+weight.z);
      float rockLevel=datum(world);
      vec3 large=vec3(world.x-.042*world.z,world.y+.084*world.z,rockLevel);
      large.xy+=vec2(.71*brush.x+.46*fault.r,.64*brush.y+.37*fault.a);
      Cliff pillar=dolomia(large*vec3(.0064,.0064,.0042),weight);
      Cliff slab=dolomia(large*vec3(.022,.022,.017),weight);
      vec3 cliffNormal=chiselled(hillN,3.15*pillar.slope+1.79*slab.slope);
      float key=dot(cliffNormal,normalize(sun));
      float high=smoothstep(8.,61.,world.z);
      float cavity=.64*pillar.light+.36*slab.light;
      float planeLight=sat(.25+.23*cliffNormal.z+.29*smoothstep(-.16,.47,key)
        +.22*key+1.31*(cavity-.49)+.184*(mask.r-.42)+.154*grain.g+.063*fleck.a);
      vec3 cliffs=mix(slate,mix(vec3(1.05,.974,.845),vec3(1.15,.608,.302),glow),planeLight);
      cliffs*=1.-.52*(1.-smoothstep(.19,.475,cavity));
      float trace=1.-smoothstep(.14,.46,pillar.stain+.17*brush.y+.24*grain.g);
      cliffs*=mix(vec3(1.),vec3(.521,.629,.772),trace);
      float litRim=smoothstep(.58,.8,cavity-.24*grain.r);
      cliffs+=vec3(.17,.142,.096)*litRim*smoothstep(-.2,.65,key);
      rock=mix(rock,cliffs,ribMix*(.32+.638*high));
      float hold=smoothstep(.12,.78,cliffNormal.z+.59*(slab.light-.48)+.22*grain.a);
      float iceLine=world.z+12.*brush.g+10.*fault.a+19.*(pillar.stain-.5);
      float bank=smoothstep(79.,145.,iceLine);
      float shelf=smoothstep(.53,.87,.82*hold+.42*bank+.23*(slab.stain-.5));
      float mantle=smoothstep(101.,168.,iceLine)*smoothstep(.2,.8,hold+.29*bank);
      snow=mix(snow,max(.32*snow,max(bank*shelf,mantle)),ribMix);
      ice=mix(ice,mix(vec3(.412,.546,.742),mix(vec3(1.06,1.049,.994),
         vec3(1.154,.852,.655),glow),sat(.22+.89*planeLight+.26*grain.r)),.86*ribMix);
    }
    float turf=woods*smoothstep(.19,.9,.75*bench+.29*woods+.66*fault.a+.26*grain.r-.21*split);
    float grass=sat(.3+.23*lightCut+.44*grain.a+.51*fault.g+.33*fleck.r+.33*flake.a);
    vec3 thicket=mix(vec3(.031,.119,.135),mix(vec3(.471,.509,.175),vec3(.633,.384,.119),glow),grass);
    vec3 wash=mix(mix(rock,ice,snow),thicket,turf);
    if(material==1&&d<132.){
      vec2 warp=texture(paperTex,world.xy*.041+vec2(.014,-.023)*world.z).rg-.5;
      vec4 cell=texture(mineral,side*.12);
      vec3 face=geology(world,normal,normal,d,glow,cell,flake+.5,warp);
      wash=mix(wash,face,(1.-smoothstep(56.,131.,d))*(1.-snow)*(1.-.55*turf));
    }
    if(material==10){
      float province=facies(world,datum(world));
      vec3 stain=mix(vec3(.71,.875,1.08),vec3(1.),smoothstep(-1.,-.28,province));
      stain*=mix(vec3(1.),vec3(1.16,.78,.586),smoothstep(.18,1.,province));
      wash*=mix(stain,vec3(1.),max(turf,snow));
    }
    float packedSnow=0.;
    if(material==10&&d<168.){
      // High-resolution triplanar bedrock. Use absolute world coordinates
      // for both the reflected and regular view, including near the poles.
      vec3 n=normalize(pigment);
      float rimLight=(1.-smoothstep(10.,19.,d))*(1.-smoothstep(.56,.88,n.z));
      // Keep projections on interpolated normals. A triangle's geometric
      // normal influences light only, never the location of a fracture.
      vec3 faceNormal=dot(normal,n)<0.?-normal:normal;
      vec3 dip=vec3(.176,-.094,1.);
      vec3 slopeNormal=normalize(n-scarp.z*(dip-n*dot(n,dip)));
      vec3 surface=normalize(mix(slopeNormal,faceNormal,.059*rimLight));
      vec3 axis=n*n;axis*=axis;axis/=max(.001,axis.x+axis.y+axis.z);
      vec3 p=world;
      float dipLine=.097*p.x-.074*p.y+.89*p.z;
      float bedding=dipLine+.36*fault.a+.21*grain.b;
      vec2 warp=texture(paperTex,p.xy*.037+vec2(.014,-.023)*p.z).rg-.5;
      bedding+=.51*warp.r;
      vec2 uvA=vec2(p.y+.17*p.z,bedding);
      vec2 uvB=vec2(p.x-.15*p.z,bedding);
      vec4 chips=axis.x*texture(mineral,uvA*vec2(.044,.27)+warp*.054)
                +axis.y*texture(mineral,uvB*vec2(.044,.27)+warp*.054)
                +axis.z*texture(mineral,mat2(.046,.032,-.019,.15)*p.xy+vec2(.012,-.043)*p.z+warp*.095);
      vec4 gravel=axis.x*texture(mineral,uvA*.46)+axis.y*texture(mineral,uvB*.46)
                 +axis.z*texture(mineral,p.xy*.54);
      vec2 band=texture(paperTex,vec2(bedding*.175,(p.x+p.y)*.019)).rg;
      float relief=(chips.r-.5)*.49+(gravel.r-.5)*.36+.28*warp.r;
      float sunlit=smoothstep(-.23,.38,dot(n,normalize(sun))+relief*.63);
      float occlusion=1.-.43*smoothstep(.54,.94,sward);
      vec3 dolomite=geology(p,n,surface,d,glow,chips,gravel,warp);
      float pocket=sat(scarp.x+.27*rimLight*smoothstep(.03,.78,n.z-slopeNormal.z));
      dolomite*=mix(vec3(1.),vec3(.39,.46,.58),pocket);
      // Patchy crust catches the light along worn rims. Use the same
      // grains as the parent stone to break up long unweathered bands.
      float rim=scarp.y*smoothstep(.14,.66,.45*chips.a+.36*gravel.a+.29*chips.b);
      dolomite+=vec3(.163,.138,.093)*rim*(.36+.64*sunlit);
      float cleft=pocket*smoothstep(.41,.71,.64*gravel.a+.35*chips.r+.14*warp.x);
      dolomite*=1.-.19*cleft;
      float scree=smoothstep(.57,.98,n.z)*smoothstep(.21,.63,grain.a+.51*chips.b+.28);
      vec3 rubble=mix(vec3(.177,.196,.231),vec3(.834,.746,.604),sat(.9*gravel.r+.32*gravel.g-.12));
      dolomite=mix(dolomite,rubble,.27*scree);
      float moist=smoothstep(.19,.62,gravel.a*.37+.31*chips.a+.32*band.g);
      float belt=1.-smoothstep(15.,52.,p.z+fault.a*11.+grain.a*5.);
      float moss=smoothstep(.58,.96,n.z+.21*grain.a+.13*moist)*belt;
      vec3 turf=mix(vec3(.054,.172,.124),vec3(.709,.754,.246),sat(.54*moist+.39*chips.b+.28*relief+.14*grain.a));
      turf*=.64+.42*sunlit;
      float powder=smoothstep(83.,142.,p.z+19.*n.z+11.*sward+20.*fault.a+10.*grain.a);
      powder*=smoothstep(.31,.87,n.z+.24*chips.a+.21*powder);
      vec2 drift=texture(paperTex,mat2(.065,-.14,.051,.37)*p.xy+warp*.15).rg;
      float driftLight=dot(n,normalize(vec3(.82,-.4,.46)));
      float frost=sat(.27+.34*driftLight+.27*sunlit+.15*(gravel.b-.5)+.28*(drift.g-.5)-.27*(sward-.5));
      powder*=smoothstep(.34,.71,n.z+.21*drift.r+.13*grain.a);
      vec3 cap=mix(vec3(.238,.386,.632),mix(vec3(1.018,1.026,1.034),vec3(1.1,.794,.601),glow),frost);
      if(p.z>39.){
        // Wind-packed snow has a different grain and light response from
        // rock. Its ripples favour the lee side of each small ridge.
        vec2 snowUV=mat2(.41,-.912,.912,.41)*p.xy+vec2(.047,-.173)*p.z;
        vec4 ripple=texture(ridgeStone,snowUV*vec2(.056,.013)+.069*warp);
        vec4 frostGrain=texture(ridgeStone,snowUV*vec2(.29,.194)+vec2(.27,.16));
        float rippleHeight=ripple.a-.5;
        float grainLight=frostGrain.b-.5;
        vec3 snowNormal=chiselled(normalize(mix(n,vec3(0.,0.,1.),.6)),vec3((ripple.r-.5)*.24,(ripple.g-.5)*.15,0.));
        float facing=dot(snowNormal,normalize(sun));
        float line=p.z+13.*fault.a+6.*grain.a+18.*rippleHeight;
        float lay=smoothstep(.25,.79,n.z+.21*rippleHeight+.18*(gravel.b-.45));
        float dust=smoothstep(83.,143.,line+20.*n.z+7.*rippleHeight);
        float driftMask=smoothstep(.38,.72,lay*.57+.52*dust+.54*rippleHeight+.18*grainLight);
        powder=mix(powder,max(dust*lay*driftMask,smoothstep(134.,159.,line)*lay),ribMix);
        float windLight=sat(.335+.259*facing+.17*smoothstep(.0,.63,facing)
          +.49*rippleHeight+.21*grainLight+.29*(ripple.b-.51)+.24*(drift.g-.5));
        vec3 powderLight=mix(vec3(.292,.466,.755),mix(vec3(1.046,1.035,.989),vec3(1.13,.834,.589),glow),windLight);
        powderLight+=smoothstep(.74,.97,frostGrain.a)*vec3(.125,.134,.107)*day;
        cap=mix(cap,powderLight,ribMix);
      }
      vec3 ground=mix(mix(dolomite,turf,moss),cap,powder);
      ground*=mix(occlusion,1.,(.61+.39*ribMix)*powder)*(1.-.22*wet);
      float contact=min(dot(p.xy-people.xy,p.xy-people.xy),dot(p.xy-people.zw,p.xy-people.zw));
      float treeShadow=shadow(p)*day*(1.-.75*overcast);
      // Keep sunlit limestone below the snow highlights. Retain the
      // relief in open shade with cool sky light and warm ground bounce.
      float chalk=smoothstep(.57,.84,dot(ground,vec3(.27,.58,.15)));
      ground*=1.-.071*chalk*(1.-powder);
      ground-=.72*max(ground-.863,vec3(0.));
      ground+=vec3(.058,.052,.054)*treeShadow*(.28+.72*n.z);
      ground*=mix(vec3(1.),vec3(.805,.838,.908),treeShadow)*(.51+.49*smoothstep(.016,.36,contact));
      packedSnow=powder*ribMix*(1.-smoothstep(62.,167.,d));
      wash=mix(wash,ground,1.-smoothstep(62.,167.,d));
    }
    // Horizon shadows follow the current sun without rebuilding geometry.
    // Sky fill is cooler on sheltered walls. Warmth collects on open ledges.
    if(material==10){
      vec4 horizon=texture(horizonMap,(world.yx+450.5)/901.);
      vec3 solar=normalize(sun);
      float ridge=mix(horizon.g,horizon.r,smoothstep(-.04,.04,sun.x));
      float shadeLine=smoothstep(-.062,.089,ridge-solar.z);
      float open=smoothstep(.04,.65,solar.z-ridge);
      float light=day*(1.-.84*overcast);
      float slope=sat(dot(normalize(pigment),solar));
      float recess=smoothstep(.07,.55,horizon.b);
      vec3 cool=mix(vec3(.69,.78,.96),vec3(.45,.575,.797),recess);
      wash*=mix(vec3(1.),cool,light*shadeLine*.85);
      wash*=1.-recess*.118*day;
      wash+=vec3(.018,.034,.064)*recess*light;
      vec3 crest=mix(vec3(1.,.86,.68),vec3(1.,.54,.21),glow);
      wash+=light*open*(.025+.086*slope)*crest*(1.-packedSnow*.67);
      wash+=light*mix(vec3(.033,.023,.011),vec3(.018,.037,.060),horizon.a)*shadeLine;
    }
    float forestAO=woodland(world)*(1.-smoothstep(38.,80.,world.z));
    wash*=mix(vec3(1.),vec3(.39,.553,.67),forestAO);
    float cloudShade=smoothstep(.35,.68,texture(paperTex,world.xy*.008-travel*vec2(.00067,.0023)).g);
    wash*=1.-day*(1.-overcast)*.22*cloudShade;
    // Raking light catches pale upper ledges but leaves blue fissures.
    float ledge=smoothstep(.15,.43,grain.b+.48*fault.r-.28*grain.a);
    wash+=day*(1.-overcast)*lightCut*ledge*(1.-turf)*(1.-packedSnow)*vec3(.112,.084,.049);
    wash*=1.-.19*(1.-packedSnow)*(1.-smoothstep(-.47,-.235,grain.r+.35*grain.g));
    wash*=mix(vec3(.24,.345,.574),vec3(1.),day)*(1.-.21*overcast);
    // Cool recession separates consecutive ridgelines even where their
    // bases overlap. Low drifting veils sit in hollows below the summits.
    float veil=(1.-smoothstep(4.,47.,world.z+fault.b*7.))*smoothstep(22.,144.,d);
    float mist=.025+.155*deep+.166*veil+.076*smoothstep(52.,261.,d);
    mist=mix(mist,.91,.65*rain+.21*overcast);
    vec3 air=mix(vec3(.477,.706,.793),vec3(.917,.557,.392),glow);
    vec3 fog=mix(haze,air,day*(1.-overcast)*.55);
    fog+=day*veil*vec3(.085,.102,.069);
    mist*=smoothstep(3.,99.,d);
    mist+=.19*smoothstep(231.,710.,d)*(1.-mist);
    mist=mix(mist,1.,smoothstep(411.,446.,radius));
    c=mix(wash,fog,mist);
#ifdef NORTH
    if(world.y>125.){
      // Project from the surveyed station, independent of the active eye.
      // Keep the walkable material at arm's length and on reverse slopes.
      vec2 px=vec2(768.,358.)+1260.*vec2(-world.x,92.-world.z)/(world.y+260.);
      vec3 survey=texture(northRock,px/vec2(1536.,1062.),-.51).rgb;
      float frame=smoothstep(0.,38.,min(px.x,1536.-px.x))*(1.-smoothstep(588.,662.,px.y));
      float side=dot(normalize(pigment),normalize(vec3(0.,-260.,92.)-world));
      float onFace=smoothstep(-.26,.24,side)*smoothstep(125.,157.,world.y);
      float wood=1.-smoothstep(.26,.64,survey.r);
      vec3 light=mix(vec3(.281,.39,.61),vec3(1.04,1.02,1.03),day);
      light*=mix(vec3(1.),vec3(1.19,.781,.537),gold);
      vec3 sampled=survey*light*(1.-.26*overcast);
      sampled*=.84+.16*lightCut+.17*(grain.g+.43*fault.r);
      sampled=mix(sampled,fog,.48*rain+.17*overcast);
      float distanceFade=smoothstep(28.,144.,d);
      float amount=frame*onFace*(.18+.74*distanceFade);
      c=mix(c,sampled,amount);
    }
#endif
    if(material==1)c=mix(c,pigment,.067);
  }else{
    float shade=shadow(world);
    if(material==2)shade*=1.-.49*smoothstep(18.,58.,world.z);
    if(material==0){
      if(dot(world.xy,world.xy)>90.*90.)
        shade=max(shade,.68*woodland(world)*smoothstep(90.,122.,length(world.xy)));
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
    if(material==0)c+=day*shade*vec3(.014,.049,.043)*(1.-wet*.68);
    if(material==0&&sward>.001){
      // A low-frequency weave stays behind when the last thin blades
      // project to less than a pixel. Leave paths and bare banks alone.
      vec2 p=world.xy;
      float grain=texture(paperTex,p.yx*vec2(.107,.278)).g;
      float mottling=.87+.23*grain+.082*sin(dot(p,vec2(2.2,-1.7)));
      vec3 base=bladePaint(hay(p),.463)*mottling;
      vec3 turf=fieldLight(base,.463,shade);
      vec2 u=p-people.xy,v=p-people.zw;
      turf*=.58+.42*smoothstep(.02,.42,min(dot(u,u)*1.6,dot(v,v)));
      float rise=smoothstep(85.,135.,length(p))*smoothstep(2.,14.,world.z);
      c=mix(c,turf,.86*smoothstep(.12,.95,sward)*(1.-.63*rise));
    }
    if(material==0&&world.x> -13.&&world.x< -4.&&world.y<5.5&&world.y>-.6){
      vec2 bank=(world.xy+vec2(8.8,-1.6))*vec2(.265,.327);
      vec3 fleck=texture(paperTex,world.xy*vec2(.26,.65)).rgb;
      float area=1.-smoothstep(.76,1.14,dot(bank,bank)+.29*(fleck.r-.5)-.08*sin(world.x*4.-world.y*2.));
      vec3 mud=mix(vec3(.44,.33,.23),vec3(.87,.75,.53),fleck.g);
      mud*=.64+.29*smoothstep(-.05,.26,world.z)+.22*fleck.b;
      c=mix(c,mud*tint*(.94-.32*shade),.89*area);
    }
    if(material==0&&world.z>3.){
      // Pebbles and dry moss break up the grass at the foot of the crag.
      float rockiness=smoothstep(89.,122.,length(world.xy))*smoothstep(3.,11.,world.z);
      vec2 slopeUV=world.xy+vec2(.32,.43)*world.z;
      vec4 slab=texture(mineral,slopeUV*.114);
      vec4 chips=texture(mineral,mat2(.31,-.27,.27,.31)*slopeUV);
      float ledge=.56*slab.r+.44*chips.r;
      float fleck=.47*slab.g+.28*slab.b+.25*chips.g;
      float patina=smoothstep(.24,.75,slab.a*.52+.48*chips.b);
      vec3 dry=mix(vec3(.127,.146,.148),vec3(.829,.74,.548),sat(ledge+.64*fleck-.31));
      vec3 moss=mix(vec3(.087,.191,.132),vec3(.735,.706,.217),sat(.55*patina+.89*ledge-.24));
      dry=mix(dry,moss,smoothstep(.26,.65,patina+sward*.55-.28));
      dry*=tint*(1.-.51*shade*day)*(1.-.24*wet);
      c=mix(c,dry,rockiness*(1.-sward*.72)*(.32+.61*smoothstep(.18,.73,slab.g)));
    }
    ${groundLight}
    ${patina.ground}
    if(material==3){
      float mark=texture(paperTex,world.xy*vec2(.35,.52)).r;
      c*=tint*(.65+.54*mark)*(1.-.32*wet);
      if(shotLight>.5){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 v=normalize(eye-world);
        vec2 pore=texture(paperTex,world.xy*1.7+world.z*.41).rg-.5;
        n=microSurface(faceforward(n,-v,n),pore*.36);
        float wetStone=1.-smoothstep(.013,.18,world.z);
        // Strata and lichen stay registered across page transitions.
        vec2 plane=vec2(dot(world.xy,vec2(.8,.6)),world.z+.17*world.y-.09*world.x);
        vec2 strata=texture(mineral,plane*vec2(.67,1.52)).rg;
        float vein=plane.y*12.+.59*strata.x+.18*pore.x;
        float fw=clamp(fwidth(vein),.015,.5);
        float mica=(1.-smoothstep(.014,.056+fw,abs(fract(vein)-.5)))*(1.-smoothstep(.12,.49,fw));
        float patchiness=smoothstep(.50,.75,strata.y*.5+mark*.32+.18*(pore.y+.5));
        float lichen=patchiness*smoothstep(.16,.71,n.z)*(1.-wetStone);
        c=mix(c,c*vec3(.85,1.10,.69)+vec3(.08,.095,.026)*day,lichen);
        c*=.81+.24*strata.x+.16*max(0.,dot(n,sun))*day;
        c*=mix(vec3(1.),vec3(.69,.79,.86),wetStone)*(.92+.19*mark+.33*mica);
        float spec=dielectric(n,v,sun,.71-.34*wetStone);
        c+=day*(1.-shade)*vec3(.88,.81,.56)*spec;
      }
      c+=gold*vec3(.18,.065,.016)*smoothstep(.059,.19,world.z)*(1.-shade);
    }
    if(material==4)c*=tint*(.81+.35*texture(paperTex,(world.zy+world.x*vec2(.09,.34))*.51).g)*(1.-wet*.18);
    vec3 local=vec3(-49.-world.x,world.y-22.,world.z-3.5);
    bool indoors=abs(local.x)<4.09&&local.y>.005&&local.y<5.295&&local.z>-.04&&local.z<5.325-(local.y>2.65?.47:.56)*abs(local.y-2.65);
    if(material==8||material==9){
      vec3 v=world-hearthPosition;
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      vec3 axis=abs(n);
      vec2 uv=axis.z>.71?world.xy:vec2(axis.x>axis.y?world.y:world.x,world.z);
      bool wood=pigment.r>pigment.g*1.28&&pigment.r>pigment.b*1.45;
      vec2 grain=texture(paperTex,uv*(wood?vec2(.34,2.13):vec2(.806,1.04))).rg;
      vec2 wash=texture(paperTex,uv*.227).rg;
      float sunlit=1.-shade;
      float fibre=sin(uv.y*123.+4.*sin(uv.x*2.7)+14.*wash.y+grain.g*4.);
      float fine=(wood?.062*fibre:0.)*(1.-smoothstep(5.,14.,d));
      float ripple=.071*sin(time*6.4)+.036*sin(time*15.);
      vec3 inside=vec3(world.xy-lodge.xy,world.z-hearthPosition.z+.583);
      vec3 panel=vec3(abs(inside.x)-1.178,inside.y+lodge.z-sign(lodge.z)*.398,inside.z-1.6);
      float lantern=1./(1.+dot(panel,panel)*5.);
      float warmth=stove*(2.08+ripple)/(1.+dot(v,v)*.81)+step(.1,lodge.w)*lantern*(.26+2.2*(1.-day));
      vec2 ends=vec2(lodge.w,abs(lodge.z))-abs(inside.xy);
      float insideMask=smoothstep(.03,.24,min(ends.x,ends.y));
      float sideLight=exp(-abs(abs(inside.x)-lodge.w*.57)*1.2-abs(ends.y)*.71);
      float border=smoothstep(0.,.68,min(ends.x,ends.y));
      float floorShade=mix(1.,.51+border*.47,insideMask*(1.-smoothstep(.0,.8,inside.z)));
      c*=floorShade;
      c+=insideMask*(sideLight*(.53*day+.24)+.08)*vec3(.69,.45,.21);
      if(lodge.w<.01){
        warmth=0.;
        // The quay and jetty receive no grid or masonry illumination.
        if(lodge.x>80.){
          vec2 fixture=vec2(abs(inside.x)-2.04,mod(inside.y+.253,2.52)-1.26);
          warmth=.34/(1.+2.*dot(fixture,fixture))*(1.-day);
        }
      }
      float lamplight=(1.-day)*.22;
      vec3 amb=vec3(.69,.585,.515)+vec3(.42,.54,.595)*day;
      vec3 lit=tint*(.85+.22*max(0.,dot(n,sun))*sunlit);
      c*=.661+.328*wash.x+.261*grain.x+.138*grain.g+fine;
      c*=mix(lit,amb,material==9?1.:insideMask*(1.-smoothstep(3.,4.7,inside.z)))+vec3(.94,.412,.101)*(warmth+lamplight);
      if(pigment.r>.991&&pigment.g>.68&&pigment.b<.54){
        float yellow=step(.803,pigment.g);
        c=mix(vec3(.44,.55,.603),vec3(1.43,.731,.259),.417+.573*(1.-day)+yellow*.36);
        c*=.96+.17*wash.g+.087*grain.r+.134*yellow+ripple*.27;
      }
    }
    if(material==6||material==7){
      vec3 r=world-hearthPosition;
      float heat=(1.74+.11*sin(time*8.)+.068*cos(time*13.))/(1.+1.28*dot(r,r));
      vec2 uv=world.xy+world.z*vec2(.31,1.27);
      float grain=texture(paperTex,uv*vec2(.36,.89)).r;
      c*=.81+.41*grain;
      if(material==7){
        c*=vec3(.69,.53,.42)+vec3(.4,.51,.63)*day+vec3(1.,.51,.18)*heat;
      }else{
        float lamp=exp(-max(0.,length(r)-2.4)*.69);
        c*=tint+vec3(.67,.37,.11)*(lamp*(1.-day)+heat);
      }
    }
    if(material>=6&&material<=9&&d<44.){
      // Grain, recessed joints and split ends in metres. Only painted
      // timber receives planking. Plaster and window panes keep their paint.
      vec3 face=normalize(cross(dFdx(world),dFdy(world)));
      vec2 wall=vec2(abs(face.x)>abs(face.y)?world.y:world.x,world.z);
      float timber=smoothstep(.035,.145,pigment.r-pigment.g)*smoothstep(.0,.058,pigment.g-pigment.b);
      float boards=(1.-smoothstep(.50,.91,abs(face.z)))*timber*(1.-smoothstep(.72,.93,pigment.r));
      vec2 strokes=texture(paperTex,wall*vec2(.115,.47)).rg-.5;
      float course=wall.y*4.74+.038*strokes.x;
      float fibre=wall.y*22.+strokes.y*1.14+.09*sin(wall.x*6.+course);
      float edge=fract(course);
      float aa=clamp(fwidth(course),.015,.42);
      float groove=(1.-smoothstep(.005,.038+aa,min(edge,1.-edge)))*(1.-smoothstep(.16,.42,aa));
      float lip=1.-smoothstep(.0,.058+aa,abs(edge-.073));
      float pore=sin(fibre*6.283)*(1.-smoothstep(.11,.49,fwidth(fibre)));
      float cutoff=1.-smoothstep(20.,44.,d);
      float stain=hash(vec2(floor(course),floor((wall.x+.2*strokes.x)/4.3)));
      c*=1.+boards*cutoff*(.049*pore+.128*(stain-.52)-.33*groove+.115*lip+.13*strokes.x);
      float sky=sat(dot(face,sun)*.73+.27);
      float fillLight=day*(1.-overcast)*cutoff;
      c*=mix(vec3(1.),mix(vec3(.823,.89,1.04),vec3(1.13,1.061,.958),sky*(1.-shade)),fillLight*.82);
      c+=fillLight*boards*(1.-shade)*vec3(.075,.043,.017)*(.46+lip)*sky;
    }
    if(material==5){
      vec2 uv=vec2(local.x+.7*local.y,local.z+.37*local.y);
      vec2 fibre=texture(paperTex,uv*vec2(.127,.63)).rg;
      c*=.81+.28*fibre.g+.11*fibre.r;
      if(!indoors)c*=tint;
    }
    if(indoors&&(material==5||material==2)){
      vec3 fire=local-vec3(1.28,4.19,.58);
      float flicker=1.+.069*sin(time*6.4)+.037*sin(time*17.27);
      float hearth=1.53*flicker/(1.+1.44*dot(fire,fire));
      vec3 lamp=local-(local.z>2.42?vec3(-3.52,1.59,3.36):vec3(-1.18,4.64,1.08));
      float oil=.82/(1.+dot(lamp,lamp)*1.3);
      float sunbeam=day*(1.-.86*overcast)*(1.-shade);
      float sill=exp(-abs(local.y-.2)*.76)*exp(-abs(abs(local.x)-2.57));
      vec3 light=vec3(.61,.47,.39)+vec3(.37,.45,.48)*day+
                 vec3(1.,.51,.145)*(hearth+oil)+sunbeam*vec3(.47,.32,.14)+sill*day*vec3(.3,.27,.25);
      if(material==5){
        vec2 uv=vec2(local.x+.47*local.y,local.z*1.89+local.y);
        float fibre=texture(paperTex,uv*vec2(.52,1.93)).g;
        float grain=pigmentNoise(uv*vec2(4.,62.)+fibre*2.);
        c=c*light*(.712+.227*grain+.196*fibre);
        if(local.z>.002&&local.z<.055)c*=.9+.105*sin(local.x*245.)*cos(local.y*211.);
      }
      else c=c*mix(vec3(1.49,1.1,.95),vec3(1.),day)+hearth*vec3(.25,.095,.03);
      if(material==5&&local.z<.035){
        vec2 a=world.xy-people.xy,b=world.xy-people.zw;
        c*=.51+.49*smoothstep(.03,.44,min(dot(a,a),dot(b,b)));
      }
    }
    if(material==2)c*=.915+.138*texture(paperTex,(world.xy+world.z*vec2(.12,1.3))*.45).r;
    ${patina.timber}
    ${portraitLight}
    c=atmosphere(c,world,d);
  }
  ink=vec4(c,1.-outgoing);
}`;

export const surfaceFragment=surfaceSource(false);
export const reflectedFragment=surfaceSource(true);
// Ground and mountains never use coverage or the hearth cutout. Omitting
// discard lets the depth buffer reject hidden ground before brush shading.
export const groundFragment=surfaceSource(false,true);

// A crown uses three projections of its own growth habit including
// the trunk. Shrubs keep articulated surfaces and independent leaf tips.
const band=pair=>pair.map(v=>v.toFixed(2)).join(',');
const treeFade=`
float hiddenTree(vec3 p,float h,bool legacy){
  if(pass==2)return smoothstep(${band(flora.shadow)},distance(p.xy,centre.xy));
  float range=length(eye-centre),depth=dot(p-eye,forward);
  float occlusion=abs(dot(p-eye,right));
  float radius=legacy?h*mix(.76,.27,smoothstep(7.,11.,depth)):h*.029+.46;
  if(legacy){
    float wide=smoothstep(17.,21.,range)*smoothstep(.48,.72,forward.x);
    radius=mix(radius,h*mix(1.1,.25,smoothstep(9.,13.,depth)),wide);
  }
  radius+=.64*(1.-smoothstep(7.,11.,range));
  float along=smoothstep(-1.1,.15,depth)*(1.-smoothstep(range-1.1,range+.56,depth));
  // A low branch can hide the entire dog on a steep descent. Include
  // the crown in the sight line when the lens enters the upper forest.
  float hills=smoothstep(82.,99.,length(centre.xy));
  radius=max(radius,hills*(.235*h+.53));
  along=mix(along,smoothstep(-.4*h,-.16*h,depth)*(1.-smoothstep(range-.55,range+.55,depth)),hills);
  float hidden=along*(1.-smoothstep(radius-.39,radius+.53,occlusion));
  return mix(hidden,smoothstep(.22,.62,hidden),hills);
}
`;
export const plantVertex=common+treeFade+`
layout(location=0) in vec3 root;
layout(location=1) in vec4 shape;
layout(location=2) in vec3 spray;
uniform float foliageFocal;
uniform highp sampler2D bendTex;
out vec3 world;
out vec3 uvw;
out float brightness;
out vec2 strokeUV;
out float dryGrass;
flat out int taxon;
flat out float maple,upper;
flat out float level;
const vec2 corners[6]=vec2[](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){
  float variant=floor(shape.w/32.);
  float h=shape.x,k=shape.w-32.*variant;
  vec2 v=corners[gl_VertexID%6];
  bool billboard=gl_VertexID>=${flora.billboardVertex}&&gl_VertexID<3072;
  int slice=billboard?0:gl_VertexID/6;
  bool tree=k<3.5||(k>9.5&&k<19.5);
  bool shrub=k==4.||k==5.;
  bool leaf=shrub&&gl_VertexID>=3072;
  float leafSeed=0.;
  maple=(root.x< -18.&&root.x> -59.&&abs(root.y+2.)<24.&&(k==1.||k==2.||k==5.))?
      (k==1.?1.:2.):0.;
  bool bent=!tree&&spray.z>.5;
  if(leaf){
    int i=(gl_VertexID-3072)/12;
    slice=i%2;
    leafSeed=hash(root.xy+vec2(float(i),.251));
    // Draw folded leaves anchored to actual brush marks. Both faces
    // use their original colours, including the red maples at the ford.
    v=vec2(.04+.92*hash(vec2(float(i),7.1)),.16+.68*hash(vec2(8.7,float(i))));
  }else if(shrub){
    v.x=(float(slice%16)+v.x)/16.;
    v.y=(float((slice/16)%3)+v.y)/3.;
    if(!bent&&v.y<.99)v.y*=smoothstep(42.,78.,h*foliageFocal/max(.1,distance(root,eye)));
    slice/=48;
  }else if(bent){
    v.x=(float(slice%16)+v.x)/16.;
    v.y=(float((slice/16)%2)+v.y)*.5;
    slice/=32;
  }
  vec2 sand=(root.xy+vec2(8.8,-1.6))*vec2(.265,.327);
  if(!tree&&dot(sand,sand)<1.04+.08*sin(root.x*4.-root.y*2.)){gl_Position=vec4(3,3,3,1);return;}
  float d=distance(root,eye);
  upper=1.;
  // The original painted crown remains visible all the way to its roots.
  level=tree?1.-smoothstep(${band(flora.tree)},d):shrub?0.:smoothstep(${band(flora.grass)},d);
  if(pass!=2&&tree){
    float farT=smoothstep(${band(flora.distant)},d);
    if(billboard)upper=farT;
    else level=max(level,farT);
  }
  if(tree)level=max(level,hiddenTree(root,h,k<3.5));
  else if(pass==2)level=max(level,smoothstep(${band(flora.shadow)},distance(root.xy,centre.xy)));
  float heading=hash(root.xy)*6.283185;
  uvw=vec3(v.x,1.-v.y,k);
  if(tree){
    if(k<3.5){
      const float family[4]=float[4](19.,16.,17.,11.);
      uvw.z=family[int(k)];
    }
    // Projected silhouette and trunk are one object. UVs include
    // a border on each projection to limit bleed in distant views.
    uvw.xy=(1.+170.*(uvw.xy+vec2(float(slice),variant)))/512.;
    maple=0.;
  }
  // Classification has to be flat. Perspective interpolation of
  // a constant 12.0 can land on either side of 12.0 on adjacent rows.
  taxon=int(uvw.z);
  // Anchor the wash to the local bough. A projection onto a fixed world
  // axis degenerates into stripes on branches parallel to that axis.
  strokeUV=root.xy*.17+vec2(.29*float(slice),.11*float(slice))
    +h*vec2((v.x-.5)*shape.y*.19+.032*v.y,v.y*.17);
  brightness=shape.z;
  dryGrass=k>5.5&&k<9.5?hay(root.xy):0.;
  world=root;
  float depth=dot(root-eye,forward);
  if(pass!=2)level=max(level,1.-smoothstep(.1,.76,depth));
  if(level>=upper||(k>5.5&&k<9.5&&pass!=0)||(slice==2&&!tree)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float wind=gust(root.xy,tree?2.45:.0);
  float wave=wind*(.96+.38*sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x));

  {
    float phi=heading+float(slice)*(tree?1.04719755:1.57079633);
    vec2 side=vec2(cos(phi),sin(phi));
    if(!tree)side=slice==0?spray.xy:vec2(-spray.y,spray.x);
    if(billboard)side=right.xy;
    // Taper edge-on cards instead of cutting an entire crown at once.
    if(tree&&pass!=2&&!billboard)
      level=max(level,1.-smoothstep(.035,.18,abs(dot(side,right.xy))));
    if(tree){
      float z=1.23*v.y-.052;
      float width=k<3.5?min(.94,shape.y):shape.y;
      // The stem is independent of aspect in the near model as well.
      float radius=abs(v.x-.5)*1.36;
      float scaleX=mix(1.,width,smoothstep(.03,.17,radius));
      world.xy+=side*((v.x-.5)*1.36*h*scaleX);
      world.z+=h*z;
      float phase=time*1.72+root.x*.27-root.y*.46+heading;
      world.xy+=vec2(.28,.96)*h*(.018*wind*z*z*(.86+.44*sin(phase)));
      brightness*=k<3.5?.79:1.;
    }else{
      world.xy+=side*((v.x-.5)*shape.y*h);
      world.z+=h*v.y-.047;
      world.xy+=vec2(.28,.96)*wave*v.y*h*.39;
    }
    if(shrub){
      vec2 front=vec2(-side.y,side.x);
      float bow=sin(v.x*12.566+heading+float(slice)*2.);
      world.xy+=front*h*v.y*(.108*bow+.036*sin(heading+v.x*25.13));
      if(leaf){
        vec2 st=corners[gl_VertexID%6];
        float f=(float(((gl_VertexID-3072)/6)%2)+st.y)*.5;
        float turn=leafSeed*6.283185;
        float tilt=sin(turn*5.2+time*3.1)*wind;
        float px=h*foliageFocal/max(.1,d);
        float extent=gl_VertexID<4224?1.:gl_VertexID<5376?smoothstep(44.,74.,px):smoothstep(78.,128.,px);
        float lengthScale=extent*h*(.048+.073*leafSeed)*(1.-smoothstep(6.+leafSeed*4.,18.,d));
        float w=(st.x-.5)*(.015+.72*sin(3.141593*f));
        float tip=f*(.66+.48*cos(turn*2.)+.15*tilt)-.43*f*f;
        world.xy+=lengthScale*(side*(w*cos(turn)-f*sin(turn))+front*(w*sin(turn)+f*cos(turn)));
        world.z+=lengthScale*(tip+.15*abs(w));
        brightness*=.85+.29*f+.19*w+.065*tilt;
      }
    }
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
// Soften only foreground foliage against the projected active body.
// Trunks, buildings, reflected trees and cast shadows remain solid.
const visibility=`
uniform vec4 subjectBody,puppy;
uniform vec3 travelRay;
uniform float pathGrade;
float clearance(vec3 p){
 if(pass!=0||subjectBody.w<=0.)return 0.;
 float meadow=0.;
 if(puppy.w>.5){
   vec3 sight=puppy.xyz-eye;
   float t0=clamp(dot(p-eye,sight)/max(.001,dot(sight,sight)),0.,1.04);
   vec3 q0=(p-eye)-sight*t0;
   meadow=(1.-smoothstep(.42,.85,length(q0*vec3(.76,.76,1.))))*(1.-smoothstep(1.,1.04,t0));
   // Short grass at the launch point and a clear foreground for the hand.
   vec2 base=subjectBody.xy+vec2(clamp(p.x-subjectBody.x,0.,4.18),-.16);
   float margin=length(p.xy-base);
   float lane=(1.-smoothstep(.72,1.26,margin))*smoothstep(-.86,-.76,p.z-subjectBody.z);
   if(puppy.w<1.5)meadow=max(meadow,lane);
 }
 vec3 ray=subjectBody.xyz-eye;
 float t=dot(p-eye,ray)/max(.001,dot(ray,ray));
 if(t<0.)return meadow;
 vec3 q=p-(eye+t*ray);
 // Only clear foreground blades which stand across the walkable strip.
 float strip=0.;
 if(travelRay.z>.03){
    vec2 v=p.xy-subjectBody.xy;
    // Project onto the triangle between the eye and the next strip of ground.
    // Nearest distance in plan alone misses overhanging leaves.
    vec3 start=vec3(subjectBody.xy,subjectBody.z-subjectBody.w+.12)-eye;
    vec3 stepDir=normalize(vec3(travelRay.xy,pathGrade));
    vec3 lateral=start-dot(start,stepDir)*stepDir;
    float depth=clamp(dot(p-eye,lateral)/max(.001,dot(lateral,lateral)),.04,1.);
    float l=clamp(dot((p-eye)/depth-start,stepDir),0.,travelRay.z);
    vec3 destination=eye+start+stepDir*l;
    vec3 sight=destination-eye;
    vec3 local=p-eye;
    float a=clamp(dot(local,sight)/max(.001,dot(sight,sight)),0.,1.);
    float gap=length(local-a*sight);
    strip=(1.-smoothstep(.51,1.04,gap))*smoothstep(.05,.42,travelRay.z);
 }
 float under=subjectBody.w;
 float r=length(vec2(length(q.xy),max(0.,abs(q.z)-under*t)));
 return max(max(strip,meadow),(1.-smoothstep(.26,.65,r))*(1.-smoothstep(.97,1.,t)));
}
`;
export const plantFragment=common+lighting+stipple+visibility+`
uniform sampler2DArray botany;
in vec3 world,uvw;
in float brightness;
in vec2 strokeUV;
in float dryGrass;
flat in int taxon;
flat in float maple,upper;
out vec4 ink;
void main(){
  vec4 c=texture(botany,uvw);
  if(c.a<.39)discard;
  float test=threshold();
  if(test<level||test>=upper)discard;
  if(pass==1&&world.z<0.)discard;
  float d=distance(world,eye);
  float dark=shadow(world);
  // Preserve the painted silvery edges of thin grass at lower mip levels.
  vec2 brush=texture(paperTex,strokeUV).rg;
  vec3 paint=c.rgb*brightness*tint*(.79+.26*brush.r+.16*brush.g);

  if(test<clearance(world))discard;
  if(maple>0.){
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
  if(uvw.z>3.5&&uvw.z<5.5){
    float crown=smoothstep(.14,.66,1.-uvw.y);
    // Warm faces, cool boughs and bounced light under the canopy.
    float leafLight=.5+.5*dot(sun.xy,vec2(cos(strokeUV.x*31.),sin(strokeUV.x*31.)));
    paint*=.86+(.14+.24*leafLight)*crown;
    paint+=c.rgb*day*vec3(.11,.072,.025)*(1.-dark)*(1.-overcast)*crown;
    paint*=mix(vec3(.71,.91,1.),vec3(1.),smoothstep(.02,.61,1.-uvw.y));
    paint+=tint*day*crown*(uvw.z<4.5?vec3(.027,.047,.009):vec3(.056,.026,.008));
  }
  paint*=1.-wet*.16;
  if(uvw.z>5.5&&uvw.z<9.5){
    // Mip filtering premultiplies cutout edges against transparent
    // texels. Recover the painted value before using it as a stroke.
    vec3 dye=c.rgb/max(.42,c.a);
    float value=dot(dye,vec3(.26,.65,.09));
    float t=clamp(.17+.49*(1.-uvw.y)+.57*(value-.29),.08,.94);
    vec3 blade=bladePaint(dryGrass,t)*(.86+.24*brush.g)*(.75+.25*brightness);
    if(uvw.z>8.5&&dye.r>.82&&dye.g>.55)blade=mix(blade,dye,.72);
    ink=vec4(atmosphere(fieldLight(blade,t,dark),world,d),1.);
    return;
  }
  paint*=mix(vec3(1.),vec3(.47,.59,.74),dark*day*(1.-overcast*.78));
  float tip=taxon>=10?1.-fract((uvw.y*512.-1.)/170.):1.-uvw.y;
  float light=gold*(1.-dark)*smoothstep(.28,.92,tip)*smoothstep(.34,.95,brush.g+brush.r*.23);
  paint+=vec3(.27,.094,.009)*light;
  paint*=mix(vec3(1.),vec3(.68,.81,.94),gold*(1.-smoothstep(7.,35.,d))*.78);
  if(uvw.z<5.5){
    float bounced=gold*(1.-smoothstep(9.,48.,d))*(.36+.64*brush.g);
    paint+=bounced*vec3(.043,.024,.008);
  }
  if(taxon>=10&&taxon<=19){
    float sunward=day*(1.-overcast)*(1.-dark);
    paint*=1.+.18*(1.-c.a);
    paint+=tint*sunward*(paint*vec3(.13,.11,.08)+vec3(.063,.048,.009))*tip;
  }
  if(taxon>=10&&taxon<=13){
    float slope=smoothstep(86.,145.,length(world.xy))*smoothstep(42.,86.,d);
    vec3 canopy=taxon==12?vec3(.706,.453,.143):vec3(.185,.335,.245);
    paint=mix(paint,canopy*tint*(.48+.92*dot(c.rgb,vec3(.3,.55,.15))+.13*brush.g),slope*.61);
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
  float altitude=max(0.,ray.z+.37*smoothstep(36.,205.,eye.z));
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
#ifdef NORTH
  vec3 blue=mix(vec3(.751,.84,.945),vec3(.24,.514,.869),smoothstep(.0,.44,altitude));
  sky=mix(sky,blue,.945*day*(1.-gold)*(1.-overcast));
#endif
  vec2 stars=ray.xy*243./(.56+altitude);
  if(day<.96 && vapor+cover*.46<.68 && hash(floor(stars))>.989)sky+=vec3(1.,.93,.77)*(1.-day)*(1.-smoothstep(.015,.16,length(fract(stars)-.5)))*(.77+.21*cos(time*2.+stars.x));
  ink=vec4(sky,1.);
}`;
export const waterVertex=common+`
out vec3 world;
const vec2 corners[6]=vec2[](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
void main(){
  world=vec3(vec2(138.,48.)*corners[gl_VertexID],0.);
  gl_Position=project(world);
}`;
export const waterFragment=common+lighting+mediumGLSL+`
uniform sampler2D mirrorTex,bankTex;
uniform vec2 size;
uniform vec3 rings[12];
uniform int ringCount,glassPass;
in vec3 world;
out vec4 ink;
void main(){
  vec2 p=world.xy;
  if(glassPass==1&&any(greaterThan(abs(p),vec2(5.3,6.1))))discard;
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
  // Shallow crossing. More of the actual bed is visible at steep angles.
  // A pale, broken seam of submerged stones follows the route across the ford.
  // bank is signed distance to the shore. Derive depth as in terrainAt.
  float ford=(1.-smoothstep(3.8,5.3,abs(p.x)))*(1.-smoothstep(4.5,6.1,abs(p.y)));
  float bedDepth=(.32+1.65*smoothstep(4.,22.,abs(p.x)))*smoothstep(0.,4.,-bank);
  float clear=ford*(1.-smoothstep(.34,.62,bedDepth))*(1.-grazing);
  if(clear>0.){
    vec2 bed=p+offset*1.35;
    float across=bed.x+.312*bed.y+.59-.19*sin(1.6*bed.y);
    vec2 uv=vec2(across*2.15,bed.y*2.7);
    uv.x+=.26*sin(floor(uv.y)*11.);
    vec2 cell=floor(uv);
    float h=hash(cell);
    vec2 grain=fract(uv)-.5+vec2(.13*h-.05,.06*sin(64.*h));
    float glow=(1.-smoothstep(.19,.42,length(grain)*(.81+.57*h)))*
      (1.-smoothstep(.23,1.12,abs(across)))*(.64+.36*stain.y);
    c=mix(c,vec3(.69,.61,.43)*tint,clear*glow*.68);
  }
  // Clear water composites against the lit bed, with contact foam.
  // Reserve opaque depth for solid geometry and deep, reflective water.
  float fordLight=ford*(1.-smoothstep(.35,.68,bedDepth))*(1.-smoothstep(.31,.78,grazing));
  float alpha=mix(1.-shallow*(.33-.22*grazing)-clear*.29,.28+.16*min(1.,ripples+foam),fordLight);
  ${streamLight}
  ${patina.river}
  if((alpha<.5)!=(glassPass==1))discard;
  ink=vec4(c,alpha);
}`;
// Final wash. Reconstruct the camera ray and stop the light integration at
// the first visible surface. Only sunlit samples scatter golden valley mist.
// Compile away indoor blending, the fireplace and close focus when
// all three are inactive. Brush samples, bloom and light shafts stay intact.
const washSource=trail=>common+(trail?'#define OPEN_TRAIL\n':'')+`
#ifndef OPEN_TRAIL
uniform float fieldFocus;uniform highp sampler3D grain;uniform vec3 axisF;uniform vec4 brassFire;const float power=1.,quality=1.;
vec4 rnd3(vec3 p){return textureLod(grain,p/48.,0.);}
vec3 local(vec3 p){return vec3(dot(p,vec3(-axisF.y,axisF.x,0.)),dot(p,axisF),p.z)/brassFire.w;}
// Integration of radiance and extinction along the viewing ray, clipped by the opaque depth buffer.
vec3 flame(vec3 c,vec3 ray,float depth,float seed){
 if(brassFire.w<.01)return c;
 vec3 origin=local(eye-brassFire.xyz),dr=local(ray);
 vec3 a=(vec3(-.442,-.244,-.346)-origin)/(dr+.0000001),b=(vec3(.442,.198,.508)-origin)/(dr+.0000001);
 vec3 h=min(a,b),g=max(a,b);
 float enter=max(.0,max(h.x,max(h.y,h.z))),exitZ=min(depth,min(g.x,min(g.y,g.z)));
 if(enter>=exitZ||power<=.001)return c;
 float travel=(exitZ-enter)*length(dr);
 int count=int(clamp(ceil(travel*(quality>.5?63.:34.)),5.,quality>.5?38.:19.));
 float inv=1./float(count),delta=travel*inv;
 vec3 light=vec3(0.);
 float trans=1.,phase=time*1.35;
 vec3 stepP=dr*(exitZ-enter)*inv;
 vec3 p=origin+dr*enter+stepP*(.35+.3*seed);
 for(int j=0;j<38;j++){
  if(j>=count||trans<.025)break;
  float u=clamp((p.z+.279)/(.599*(.234+power*.77)*(.981+.077*sin(4.26*time)+.075*sin(7.7*time+sin(3.5*time)))),0.,1.45);
  vec3 q=p;
  q.x+=.048*sin(8.7*q.z-phase*3.46+q.x*6.)*u;
  q.y+=.029*sin(9.4*q.z-phase*4.78-q.x*12.)*u;
  vec3 wind=vec3(.127*phase,.053*phase,-phase);
  vec4 n=rnd3(q*vec3(5.8,7.4,2.4)+wind*1.74+1.33);
  q.xy+=(n.rg-.5)*vec2(.176,.12)*(.53+.81*u);
  vec4 lap=rnd3(q*vec3(11.9,14.7,4.7)+wind*3.41+n.grb*.92);
  vec4 whorl=rnd3(q*vec3(27.,26.,9.2)+wind*7.65+lap.rgb*1.4);
  float heat=(.421*n.b+.355*lap.r+.224*whorl.b);
  float base=1.-smoothstep(.0,.188,abs(q.y-.011));
  float width=1.-smoothstep(.016,.417,abs(q.x));
  float core=.321*base+.306*width+.132*cos(48.*q.x+5.*lap.g+5.*u+.851*phase);
  float shape=1.125*(heat-.45)+core-.252-u*.579;
  float density=smoothstep(-.047,.043,shape)*smoothstep(-.326,-.229,p.z)*(1.-smoothstep(.79,1.076,u));
  float temp=clamp(shape*2.79+.218-u*.195,0.,1.);
  vec3 tint=mix(vec3(1.,.058,.002),vec3(1.,.34,.012),smoothstep(.02,.38,temp));
  tint=mix(tint,vec3(1.,.94,.309),smoothstep(.39,.89,temp));
  tint=mix(tint,vec3(1.,.978,.771),smoothstep(.88,1.,temp)*.58);
  float alpha=1.-exp(-density*delta*21.6*min(1.,power*2.1));
  light+=trans*alpha*tint*vec3(1.524,1.124,.934);
  trans*=1.-alpha;
  p+=stepP;
 }
 return c*trans+light;
}

#endif
uniform sampler2D canvasTex,depthTex,shadowTex;
#ifdef OPEN_TRAIL
vec4 sceneColour(vec2 p){return texture(canvasTex,p);}
vec4 sceneDepth(vec2 p){return texture(depthTex,p);}
#else
uniform sampler2D outerColour,outerDepth;
uniform float roomWeight,outerWeight;
uniform vec3 addresses[8];
// Resolve two current-frame surfaces before the common painterly filter.
// Depth follows coverage too, so glow, fog and brush width never snap.
vec4 sceneColour(vec2 p){
  vec4 c=texture(canvasTex,p);
  if(outerWeight>0.){
    vec4 old=texture(outerColour,p);
    c=mix(old,c,min(c.a,old.a));
  }
  return c;
}
vec4 sceneDepth(vec2 p){
  vec4 d=texture(depthTex,p);
  if(outerWeight>0.){
    float amount=min(texture(canvasTex,p).a,texture(outerColour,p).a);
    d=mix(texture(outerDepth,p),d,amount);
  }
  return d;
}
#endif
${opticsGLSL}
${diffuseGLSL}
${localFilterGLSL}
${historyGLSL}
in vec2 uv;
out vec4 ink;
void main(){
  vec2 px=1./vec2(textureSize(canvasTex,0));
  vec2 paper=gl_FragCoord.xy;
  vec4 sheet=texture(paperTex,paper/512.);
  float fiber=sheet.z,pool=sheet.r;
  vec2 v=(uv*2.-1.)/scale;
  vec3 ray=forward+right*v.x+up*v.y;
  float z=.180016/(1.00018-(sceneDepth(uv).r*2.-1.));
  vec2 daub=(sheet.rg-.5)*px*3.31+(sheet.ba-.5)*px*1.21;
  // Anchor the brush and contact shade to each building, not to the
  // selected hearth. Looking out a window leaves the meadow unchanged.
  vec2 spot=eye.xy+ray.xy*z;
  float paintBlend=0.;
#ifndef OPEN_TRAIL
  for(int i=0;i<8;i++){
    vec3 address=addresses[i];
    if(address.z<=0.)break;
    vec2 delta=spot-address.xy;
    paintBlend=max(paintBlend,address.z*(1.-smoothstep(36.,121.,dot(delta,delta))));
  }
#endif
  float alpineDetail=smoothstep(82.,148.,length(spot))*(1.-smoothstep(459.,555.,z));
  daub*=1.-.52*alpineDetail;
  // Keep bract edges and bark legible at arm's length.
  daub*=(.31+.69*smoothstep(3.,16.,z))*mix(.34,1.,paintBlend);
#ifndef OPEN_TRAIL
  // Refraction is limited to sightlines through hot air, never a foreground object.
  if(brassFire.w>.0){
    vec3 diff=brassFire.xyz-eye;
    float t=dot(ray,diff)/dot(ray,ray);
    if(t>0.&&z>t-.09&&t<9.){
      vec3 p=local(ray*t-diff);
      if(dot(p,p)<1.){
        float mask=(1.-smoothstep(.21,.56,length(p.xy)))*smoothstep(.02,.31,p.z)*(1.-smoothstep(.32,.731,p.z));
        daub+=(rnd3(p*vec3(19.,9.,14.)-vec3(.0,.0,time*5.1)).rg-.5)*px*2.7*mask*roomWeight;
      }
    }
  }
#endif
  vec3 c=sceneColour(uv+daub).rgb;
  vec3 a=sceneColour(uv+vec2(px.x*1.6,px.y*.52)).rgb;
  vec3 b=sceneColour(uv-vec2(px.x*1.6,px.y*.52)).rgb;
  c=mix(c,(a+b)*.5,(1.-.51*alpineDetail)*(.166+.218*pool)*(.48+.52*smoothstep(1.,12.,z)));
  float boundary=length(a-b);
  vec3 roomPaint=c*(1.-.154*min(boundary,1.)*(.44+sheet.g));
  if(paintBlend<1.){
    // Resolve subpixel stems at their own edges. Optical defocus is only
    // active in the deliberately lowered lens, with a near-depth rejection.
    vec3 n=sceneColour(uv+vec2(.0,px.y)).rgb;
    vec3 s=sceneColour(uv-vec2(.0,px.y)).rgb;
    float edge=smoothstep(.094,.66,max(boundary,length(n-s)));
    vec3 surround=(a+b+n+s)*.25;
    // Reconstruct mid frequencies inside the local range. Leave silhouettes
    // and very narrow bright edges to the existing temporal filter.
    float inside=(1.-smoothstep(12.,32.,z))*(1.-smoothstep(.32,.68,boundary));
    c=mix(c,surround,.16*edge);
    c+=clamp(c-surround,vec3(-.085),vec3(.085))*.38*inside;
    c*=1.-.043*min(boundary,1.)*(.44+sheet.g);
#ifndef OPEN_TRAIL
    float radius=0.;
    if(fieldFocus>.01){
      float aim=.180016/(1.00018-(sceneDepth(vec2(.5,.5)).r*2.-1.));
      float lens=clamp(aim,.48,4.);
      radius=fieldFocus*fieldFocus*smoothstep(lens*1.25,lens*1.25+2.35,z);
    }
    if(radius>.01){
      vec3 sum=c;float samples=1.;
      for(int i=0;i<16;i++){
        float theta=2.399963*float(i);
        vec2 tap=uv+vec2(cos(theta),sin(theta))*sqrt(float(i)+.35)*radius*vec2(px.x/px.y,1.)*.0025;
        float d=.180016/(1.00018-(sceneDepth(tap).r*2.-1.));
        float w=smoothstep(.42,.93,d);
        vec3 light=sceneColour(tap).rgb;
        w*=1.+.35*dot(light,light);sum+=light*w;samples+=w;
      }
      c=mix(c,sum/samples,smoothstep(.0,.21,radius));
    }
#endif
    c+=day*vec3(.025,.056,.073)*(1.-smoothstep(.085,.42,dot(c,vec3(.25,.58,.17))));
  }
  // Distant canopy, water and valley buildings share the same layer
  // of humid air when seen from above the tree line.
  float highView=smoothstep(31.,139.,eye.z);
  if(highView>0. && z<990.){
    vec3 loc=eye+ray*z;
    float valley=(1.-smoothstep(20.,134.,loc.z))*smoothstep(45.,386.,z);
    float vapor=texture(paperTex,loc.xy*.005+travel*.00056).g;
    vec3 blue=mix(vec3(.44,.67,.79),vec3(.92,.63,.413),gold);
    c=mix(c,mix(haze,blue,.83*day),highView*valley*(.245+.28*vapor));
  }
  c=mix(c,roomPaint,paintBlend);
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
      vec3 s=sceneColour(uv+px*vec2(cos(t),sin(t))*(3.+float(i)*1.48)).rgb;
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
  c+=(sheet.a-.5)*.017;
  // Chromatic separation in the lower mid tones with a soft shoulder.
  float lum=dot(c,vec3(.25,.65,.1));
  float mid=smoothstep(.12,.75,lum);
  vec3 hue=mix(vec3(.91,.982,1.065),vec3(1.066,1.022,.95),mid);
  vec3 developed=(c-.345)*1.097+.345;
  developed=developed*hue+vec3(.002,.012,.021)*(1.-mid);
  developed-=.38*max(developed-.843,vec3(0.));
  c=mix(c,developed,day*.88);
#ifndef OPEN_TRAIL
  if(paintBlend>0.&&z<13.){
    float occ=0.;
    for(int j=0;j<8;j++){
      float a=float(j)*2.39996;vec2 k=px*clamp(41./z,3.,48.)*(.09+.113*float(j))*vec2(cos(a),sin(a));
      float u=z-.180016/(1.00018-(sceneDepth(uv+k).r*2.-1.));
      float v=z-.180016/(1.00018-(sceneDepth(uv-k).r*2.-1.));
      occ+=smoothstep(.012,.099,u+v)*(1.-smoothstep(.11,.54,max(abs(u),abs(v))));
    }
    c*=1.-paintBlend*occ*.063*(1.-smoothstep(6.,13.,z));
  }
  if(brassFire.w>.0){
    vec3 plain=c;
    float d=clamp(dot(brassFire.xyz-eye,ray)/dot(ray,ray),0.,z);
    float r=distance(eye+ray*d,brassFire.xyz);
    c+=vec3(.29,.103,.015)*exp(-r*3.86);
    if(r<brassFire.w*.96){
      c=sqrt(max(vec3(.0),flame(c*c,ray,z,hash(paper))));
      // Sparks rise, drift sideways and fade. Occlude against tools, logs and grate.
      for(int j=0;j<10;j++){
        float f=float(j),age=fract(time*(.61+.028*f)+f*.61803);
        float cycle=floor(time*(.61+.028*f)+f*.61803);
        vec2 rand=vec2(hash(vec2(cycle,f)),hash(vec2(f,cycle+31.7)));
        vec3 drift=vec3(-axisF.y,axisF.x,0.)*((rand.x-.5)*.51+.067*sin(5.4*age+f));
        vec3 ember=brassFire.xyz-eye+brassFire.w*(drift+axisF*.052+vec3(0.,0.,-.18+(.51+.27*rand.y)*age));
        float t=dot(ember,ray)/dot(ray,ray);
        if(t<=0.||t>z)continue;
        vec3 miss=ember-t*ray;miss.z*=.54;
        float radius=.004+.0019*t;
        float k=1.-smoothstep(.0,radius,length(miss));
        c+=vec3(1.,.51,.086)*k*(1.-age)*smoothstep(.08,.27,age);
      }
    }
    c=mix(plain,c,roomWeight);
  }
#endif
  ${finishLight}
  if(shotLight>.5){
    vec3 surface=eye+ray*z;
    float dog=1.-smoothstep(.36,.61,length(surface-posedRoot));
    float walker=1.-smoothstep(.39,.66,length(surface.xy-people.xy));
    float river=shotLight>1.5&&shotLight<3.5?.71*(1.-smoothstep(.01,.12,abs(surface.z))):0.;
    c=integrate(c,uv,surface,px,max(max(dog,walker),river));
    ink=vec4(c,packDistance(z));
  }else ink=vec4(c,1.);
}`;
export const washFragment=washSource(false);
export const trailFragment=washSource(true);

// World-space rain in a moving box. The solid depth buffer occludes drops.
export const rainVertex=common+`
out float opacity;
out vec2 snowUV;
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
  if(p.y>32.&&p.y<74.&&abs(p.x)<38.&&p.z<11.){
${roofs}
    if(p.x>13.25&&p.x<15.04&&p.y>42.84&&p.y<44.29)opacity=0.;
  }
  if(abs(p.x+49.)<4.2&&p.y>21.91&&p.y<27.4&&p.z<8.5)opacity=0.;
  snowUV=vec2(0.);
  if(eye.z>56.){
    float snow=smoothstep(56.,95.,eye.z);
    if(n.y<snow){
      vec3 drift=vec3(.039*travel+.67*sin(time*.78+n.x*18.),.089*travel,-time*(.8+1.35*n.z));
      p=eye+mod(n*size+drift-eye+size*.5,size)-size*.5;
      d=distance(eye,p);
      snowUV=uv*2.-1.;
      p+=(right*snowUV.x+up*snowUV.y)*(.013+.025*n.x);
      opacity=.91*smoothstep(.43,1.8,d)*(1.-smoothstep(8.,14.,d));
    }
  }
  gl_Position=project(p);
}`;
export const rainFragment=common+`
in float opacity;
in vec2 snowUV;
out vec4 ink;
void main(){
  float ice=step(.00001,dot(snowUV,snowUV));
  ink=vec4(mix(vec3(.71,.81,.87),vec3(.946,.97,1.),ice),opacity*(1.-smoothstep(.19,1.,dot(snowUV,snowUV))));
}
`;

// Tapered stems, asymmetric forks, roots and sprays for the nearest stand.
// One sample per rooted plant. Preserve float32 bits across lighting,
// projected shadows and the reflection without any texture filtering.
export const breezeVertex=common+`
layout(location=0) in vec4 base;
flat out vec4 payload;
void main(){
 vec2 root=base.xy;
 int index=int(base.z);
 vec2 texel=vec2(index&255,index>>8)+.5;
 gl_Position=vec4(texel/128.-1.,0.,1.);gl_PointSize=1.;
 if(base.w>0.){
   float a=hash(root)*6.283185;
   payload=vec4(cos(a),sin(a),gust(root,2.45),time*1.72+root.x*.27-root.y*.46+a);
 }else{
   float air=gust(root,0.);
   float wave=air*(.96+.38*sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x));
   payload=vec4(air,wave,-.033*abs(wave)-wet*.052,.921+.185*hash(root.yx));
 }
}`;
// Joint position, touch and phase are identical for the three cameras.
// Keep IEEE float components in the same integer atlas as the tree wind.
export const organVertex=common+`
layout(location=0) in vec4 rootForm;
layout(location=1) in vec2 row;
layout(location=2) in float number;
uniform highp sampler2D bendTex;
uniform float atlasRows;
flat out uvec4 recordBits;
void main(){
 int index=int(row.x)-65536+int(number);
 vec2 texel=vec2(index&255,index>>8)+.5;
 gl_Position=vec4(texel*vec2(2./256.,2./atlasRows)-1.,0.,1.);gl_PointSize=1.;
 vec2 root=rootForm.xy;
 float air=gust(root,0.);
 if(number==0.){
   recordBits=floatBitsToUint(vec4(air,0.,0.,.921+.185*hash(root.yx)));
   return;
 }
 int joint=int(number)-1;
 float wave=air*(.96+.38*sin(time*2.4+.42*sin(time*.59)-.53*root.y+.19*root.x));
 float phase=hash(root+float(joint))*6.283;
 vec3 push=vec3(vec2(.28,.96)*wave*rootForm.w,-.033*abs(wave)-wet*.052);
 if(row.y>.5)push+=texelFetch(bendTex,ivec2(joint,int(row.y)-1),0).xyz/rootForm.z;
 // Center the height interval so the residual angle is at most 0.28 rad.
 // The two periodic coefficients share a word. Translation remains float32.
 float angle=time*4.68+phase-root.y*.77+.28;
 vec2 swing=air*vec2(sin(angle),cos(angle));
 recordBits=uvec4(floatBitsToUint(push),packHalf2x16(swing));
}`;
export const organFragment=`#version 300 es
precision highp int;
flat in uvec4 recordBits;
out uvec4 bits;
void main(){bits=recordBits;}`;
export const breezeFragment=`#version 300 es
precision highp float;
precision highp int;
flat in vec4 payload;
out uvec4 bits;
void main(){bits=floatBitsToUint(payload);}`;
const breeze=`
uniform highp usampler2D breezeTex;
layout(location=12) in float plantID;
vec4 windAtRoot(){
 int id=int(plantID);
 return uintBitsToFloat(texelFetch(breezeTex,ivec2(id&255,id>>8),0));
}
`;
export const woodVertex=common+treeFade+breeze+`
uniform float detailFocal;
layout(location=0) in vec3 offset;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 param;
layout(location=3) in vec3 root;
layout(location=4) in vec4 form;
out vec3 world,nor;
out vec4 tex;
out vec2 leaf;
flat out float kind;
flat out float level;
void main(){
  float h=form.x;
  bool old=form.w>20.;
  kind=old?form.w-20.:form.w;
  level=(1.-smoothstep(${band(flora.tree)},distance(root,eye)))*(1.-hiddenTree(root,h,old));
  if(param.z>2.||param.z< -1.5){
    float px=h*detailFocal/max(.1,distance(root,eye));
    level*=smoothstep(106.,179.,px);
  }
  vec4 motion=windAtRoot();
  mat2 rot=mat2(motion.x,motion.y,-motion.y,motion.x);
  vec3 p=offset;
  if(level<=0.){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float z=max(0.,p.z);
  float side=mix(1.,form.y,smoothstep(.03,.17,length(p.xy)));
  p.xy=rot*p.xy*side;
  nor=vec3(rot*norm.xy,norm.z);
  world=root+p*h;
  float wind=motion.z,phase=motion.w;
  float flex=.018*wind*z*z*(.86+.44*sin(phase));
  world.xy+=vec2(.28,.96)*h*flex;
  leaf=param.xy;
  tex=vec4(param.xy,param.z,form.z*param.w);
  if(param.z>0.){
    float twig=(.18+.86*(1.-param.y))*min(param.z,1.42);
    float flutter=sin(phase*1.79+7.*p.x+19.*z+2.55*param.x);
    float gustTip=wind*twig*(.56+.31*flutter+.16*sin(time*6.2+param.x*4.+p.y*9.));
    world+=h*vec3(.003*gustTip,.013*gustTip,.0055*gustTip*flutter);
  }
  gl_Position=project(world);
}`;
const woodUV=stipple+`
uniform sampler2DArray botany;
in vec3 world,nor;
in vec4 tex;
in vec2 leaf;
flat in float kind;
vec4 leafPaint(){
  vec4 c=texture(botany,vec3(leaf,kind+30.));
  return c;
}
`;
export const woodDepth=common+woodUV+`
void main(){
 if(tex.z>0.&&tex.z<2.&&leafPaint().a<.39)discard;
 if(level<1.&&threshold()>=level)discard;
}`;
export const woodFragment=common+lighting+woodUV+visibility+`
out vec4 ink;
void main(){
  if(pass==1&&world.z<0.)discard;
  float d=distance(world,eye);
  float dim=shadow(world);
  vec3 c;
  if(tex.z>0.){
    const vec3 hues[10]=vec3[10](vec3(.245,.39,.148),vec3(.315,.474,.38),vec3(.89,.589,.112),vec3(.31,.417,.193),vec3(.55,.53,.2),vec3(.69,.76,.213),vec3(.825,.437,.149),vec3(.897,.208,.087),vec3(.578,.612,.192),vec3(.27,.53,.26));
    vec4 leafColor=tex.z>2.?vec4(hues[int(kind)-10]*(.78+.44*(1.-leaf.y)+.18*(1.-smoothstep(.04,.15,abs(leaf.x)))),1.):leafPaint();
    if(leafColor.a<.39||threshold()<clearance(world))discard;
    float tip=1.-leaf.y;
    float light=dot(normalize(nor),sun);
    float under=.74+.25*tip+.166*abs(light);
    // Mip filtering against transparent neighbours must not print
    // a dark outline on the outermost needles.
    leafColor.rgb*=1.+.38*(1.-leafColor.a);
    float scatter=pow(sat(dot(normalize(world-eye),normalize(sun))),3.);
    vec2 fleck=texture(paperTex,leaf*vec2(1.34,.83)).rg;
    c=leafColor.rgb*under*(.74+.28*fleck.x+.21*fleck.y);
    c+=day*tip*vec3(1.,.79,.43)*(.075+.52*scatter)*(1.-.86*overcast)*c;
    c*=mix(vec3(1.),vec3(.57,.696,.826),dim*day*(1.-.72*overcast));
    c+=gold*vec3(.13,.05,.01)*tip*max(0.,1.-dim);
    float edge=pow(1.-abs(dot(normalize(nor),normalize(eye-world))),3.);
    c+=day*(1.-overcast)*tip*vec3(1.,.817,.33)*(.038+.124*edge)*(1.-dim*.77);
    c+=day*dim*vec3(.019,.051,.056)*(.5+.5*tip);
    // Warm transmitted light at the rim, cooler light under the canopy.
    float amber=day*(1.-.77*overcast)*(.35+.65*max(0.,-light));
    float thin=tex.z>2.?1.:1.-smoothstep(.47,1.,leafColor.a);
    c+=vec3(1.,.658,.185)*amber*(1.-dim*.77)*(.035+.20*thin+.22*scatter)*(.35+.65*tip);
    c*=mix(vec3(1.),vec3(.78,.93,1.07),dim*day*.55);
    if(tex.z>2.){
      float vein=1.-smoothstep(.024,.11+fwidth(leaf.x),abs(leaf.x));
      c+=vec3(.10,.091,.022)*vein*day*(1.-.67*dim);
    }
    float rim=(1.-smoothstep(.42,.89,leafColor.a))+.64*edge;
    float through=(.2+.8*scatter)*(1.-dim*.77)*day*(1.-overcast);
    c+=through*vec3(.46,.29,.052)*rim*(.48+.52*tip);
    // Keep detail in copper and yellow foliage under a low sun.
    vec3 excess=max(vec3(0.),c-.88);
    c-=excess*excess/(excess+.29);
  }else{
    vec2 b=tex.xy*vec2(6.,4.);
    float curl=texture(paperTex,b*vec2(.32,.54)).r;
    float grain=texture(paperTex,b*vec2(1.8,.26)+vec2(.21*curl,0.)).g;
    float meander=texture(paperTex,b*vec2(.73,.194)).g;
    float split=abs(fract(b.x*2.7+1.45*curl+2.42*grain+meander)-.5);
    float ridge=smoothstep(.029,.132,split);
    c=mix(vec3(.171,.104,.094),vec3(.55,.348,.204),grain*.69+curl*.41);
    c*=.67+.26*ridge+.11*meander;
    c+=vec3(.09,.06,.02)*smoothstep(.59,.78,meander+.19*curl);
    if(kind==15.){
      float scar=texture(paperTex,vec2(b.x*.32,b.y*4.11)).g;
      c=mix(vec3(.135,.078,.062),vec3(.93,.862,.71),smoothstep(.27,.4,scar))*(.78+.35*grain);
    }
    float moss=(1.-smoothstep(.06,.68,tex.y)) * smoothstep(.49,.74,.56*grain+.62*curl);
    c=mix(c,vec3(.177,.237,.095)*(.67+.42*ridge),moss*.71);
    if(kind==14.)c*=vec3(1.37,1.04,.89);
    vec2 knot=vec2(tex.x*6.,tex.y*11.);
    vec2 inset=fract(knot)-.5;
    float eyelet=length(inset*vec2(1.3,1.01));
    float whorl=(1.-smoothstep(.06,.224,eyelet))*step(.817,hash(floor(knot)));
    c*=1.-whorl*(.38+.23*cos(eyelet*83.));
    float lichen=smoothstep(.35,.68,curl+.11*grain)*smoothstep(.67,.83,meander+.16*grain);
    c=mix(c,vec3(.46,.51,.288)*(.71+.34*ridge),lichen*.61);
    float lit=dot(normalize(nor),sun);
    c*=.84+.19*lit+.35*max(0.,lit);
    c*=mix(vec3(1.),vec3(.51,.58,.72),dim*day*.79);
    c+=day*(1.-dim)*vec3(.21,.105,.034)*smoothstep(.19,.81,lit)*ridge;
  }
  if(level<1.&&threshold()>=level)discard;
  c*=tint*tex.w*(1.-wet*.16);
  ink=vec4(atmosphere(c,world,d),1.);
}`;

// Full 3D leaves, bells, tepals and stamens. All three passes share root,
// organ, wind, wetness and contact displacement, including their phase.
// Parent attributes are completely absent from the settled variant.
// Preserve the exact expression and float precision on every transition.
export const flowerVertex=(changing,reference=false)=>common+breeze+
  (reference?'#define REFERENCE_23\n':'')+`
layout(location=0) in vec4 childPos;
layout(location=1) in vec3 childAxis;
layout(location=2) in vec3 childColor;
layout(location=3) in vec3 childUV;
${changing?`layout(location=7) in vec4 parentPos;
layout(location=8) in vec3 parentAxis;
layout(location=9) in vec3 parentColor;
layout(location=10) in vec3 parentUV;`:''}
layout(location=11) in vec2 refinement;
layout(location=4) in vec3 root;
uniform float shortMeadow;
layout(location=5) in vec4 form;
layout(location=6) in vec3 along;
uniform highp sampler2D bendTex;
out vec3 world,normal,paint;
out vec2 uv;
flat out float level;
flat out float role,species;
out float height;
void main(){
 float h=form.x,k=form.w;
 // Contract within one plant before wind and touch. Coarse triangles
 // then start with the same positions, veins, normals and spring phase.
 ${changing?`float morph=refinement.x;
 vec3 localPos=mix(childPos.xyz,parentPos.xyz,morph);
 vec3 axis=mix(childAxis,parentAxis,morph);
 vec3 pigment=mix(childColor,parentColor,morph);
 vec4 params=mix(vec4(childUV,childPos.w),vec4(parentUV,parentPos.w),morph);
`:`vec3 localPos=childPos.xyz;
 vec3 axis=childAxis;
 vec3 pigment=childColor;
 vec4 params=vec4(childUV,childPos.w);`}
 level=refinement.y;
 vec2 dir=along.xy;
 mat2 turn=mat2(dir,vec2(-dir.y,dir.x));
 vec3 p=vec3(turn*localPos.xy*form.y,localPos.z);
 float s=sat(p.z);
#ifdef REFERENCE_23
 float phase=hash(root.xy+params.ww)*6.283;
 vec4 motion=windAtRoot();
 float air=motion.x,wave=motion.y;
 float strength=k<6.?.39:k==33.?.1:k<30.?.19:.265;
 float flex=s*(.29+.71*s);
 vec2 move=vec2(.28,.96)*wave*strength;
 float flick=sin(time*4.68+phase-root.y*.77+s*.56)*air;
 move+=vec2(.035,-.01)*flick;
 vec3 bend=vec3(0.);
 if(along.z>.5)bend=texelFetch(bendTex,ivec2(int(params.w+.5),int(along.z)-1),0).xyz;
 vec3 push=vec3(move,motion.z)+bend/h;
#else
 int joint=int(plantID)+1+int(childPos.w);
 uvec4 pose=texelFetch(breezeTex,ivec2(joint&255,joint>>8),0);
 float flex=s*(.29+.71*s);
 vec2 swing=unpackHalf2x16(pose.w);
 float a=(s-.5)*.56,a2=a*a;
 vec2 offset=vec2(1.+a2*(-.5+a2/24.),a*(1.+a2*(-1./6.+a2/120.)));
 vec3 push=uintBitsToFloat(pose.xyz);
 push.xy+=vec2(.035,-.01)*dot(swing,offset);
#endif
 // Short meadow flowers on the worn fetch lane. Apply at the root
 // to all LODs, shadows and reflections. Leave free play untouched.
 vec2 verge=root.xy-vec2(-16.9,23.58);
 vec2 rim=max(abs(verge)-vec2(2.46,2.1),vec2(0.));
 float bloom=shortMeadow*(1.-smoothstep(.0,1.04,length(rim)));
 // Lower the two tall clusters on the landing patch. The same root
 // deformation is applied in the shadow map and mirrored scene.
 if(shotLight>=1.5){
   float clearing=length((root.xy-vec2(-8.97,2.77))*vec2(.84,1.));
   bloom=max(bloom,1.-smoothstep(.86,1.76,clearing));
 }
 float growth=mix(1.,min(1.,.092/max(.001,h)),bloom);
 world=root+(p*h+push*(flex*h))*growth;
 world.z-=.017;
 normal=vec3(turn*axis.xy,axis.z);
 normal.z-=dot(normal.xy,push.xy)*(.29+1.42*s);
#ifdef REFERENCE_23
 paint=pigment*form.z*motion.w;
#else
 paint=pigment*form.z*windAtRoot().w;
#endif
 uv=params.xy;
 height=p.z;
 role=params.z;
 species=k;
 gl_Position=project(world);
}`;
export const herbVertex=flowerVertex(true);
// No threshold or discard for fully covered depth-only geometry.
export const solidFlowerDepth=common+'void main(){}';
export const herbDepth=common+stipple+`
void main(){
 if(level<1.&&threshold()>=level)discard;
}`;
export const flowerFragment=solid=>common+lighting+stipple+visibility+`
in vec3 world,normal,paint;
in vec2 uv;
in float height;
flat in float role,species;
out vec4 ink;
void main(){
 if(threshold()<clearance(world))discard;
 ${solid?'':`if(pass==1&&world.z<0.)discard;
 if(level<1.&&threshold()>=level)discard;`}
 float d=distance(world,eye);
 vec3 n=normalize(normal),look=normalize(eye-world);
 if(dot(n,look)<0.)n=-n;
 float shade=shadow(world),direct=(1.-shade*.84)*(1.-overcast*.74);
 float side=dot(n,sun);
 float toward=pow(max(0.,dot(-look,sun)),3.);
 float ao=smoothstep(.02,.66,height);
 vec3 c=paint;
 vec2 brush=texture(paperTex,uv*.48+vec2(.134*species,.1*role)).rg-.5;
 float t=uv.y,u=abs(uv.x);
 float edge=smoothstep(.71,.99,u);
 if(role==1.||role==4.){
   float vein=1.-smoothstep(.014,.075,u);
   float thread=abs(fract(7.7*t-1.42*u+brush.g*.28)-.5);
   float crossVein=1.-smoothstep(.01,.088,thread);
   c=mix(c*vec3(.69,.84,1.08),c*vec3(1.09,1.01,.76),t);
   c+=vec3(.125,.127,.041)*(vein+.34*crossVein)*(1.-t*.49);
   c+=vec3(.123,.115,.041)*edge*(.5+.7*brush.x);
   c*=.98+.26*brush.g+.18*brush.r;
 }else if(role==2.){
   float ray=uv.x*(1.-t*.32+.09*sin(t*4.3+species))+.053*brush.r;
   float fiber=sin(ray*49.+1.78*t+brush.g*4.2);
   float thread=pow(.5+.5*cos(ray*21.+brush.r*4.4),5.);
   c*=1.-thread*(.15+.09*sin(45.*t+brush.g*8.))*(1.-smoothstep(.3,.87,t));
   c+=vec3(.128,.098,.091)*(1.-smoothstep(.03,.092,abs(ray)))*smoothstep(.12,.48,t);
   float heart=1.-smoothstep(.07,.59,t+brush.g*.11);
   c=mix(c,c*vec3(.69,.46,.74),heart*.85);
   c+=vec3(.115,.087,.113)*(1.-smoothstep(.024,.162,u))*(1.-t);
   if(species==34.){
     c+=vec3(.145,.118,.098)*smoothstep(.76,.97,t+.27*brush.r);
     c+=vec3(.063,.041,.087)*smoothstep(.91,1.,fiber);
     float vein=ray*(1.12-.35*t)+.042*sin(8.*t+.47*ray);
     float split=abs(fract(vein*6.+.22*sin(14.*t))-.5);
     float threads=(1.-smoothstep(.024,.098,split))*(1.-smoothstep(.45,.94,t));
     c+=vec3(.11,.082,.14)*threads;
     c=mix(c,c*vec3(.74,.69,1.04),.68*(1.-smoothstep(.09,.74,t)));
   }
   c*=1.+.048*fiber+.24*brush.g+.14*brush.r;
   if(species==34.){
     float nectar=1.-smoothstep(.028,.092,abs(u-.29+.06*sin(t*9.)));
     c+=vec3(.23,.18,.091)*nectar*(1.-smoothstep(.11,.46,t));
     c=mix(c,c*vec3(.66,.57,.97),.88*(1.-smoothstep(.16,.66,t)));
   }
   c+=vec3(.13,.116,.094)*smoothstep(.67,.99,t+.19*brush.r);
   c+=vec3(.109,.084,.093)*edge;
   if(species==35.||species==30.){
     vec2 grid=uv*vec2(4.,8.);
     grid.x+=.6*floor(grid.y);
     float dotmark=1.-smoothstep(.069,.17,length(fract(grid)-.5));
     c*=1.-.56*dotmark*(1.-smoothstep(.35,.76,t));
   }
 }
 if(role==3.&&species>=30.){
   float pollen=texture(paperTex,uv*vec2(4.,2.)).r;
   c*=.77+.34*pollen+.118*cos(12.566*uv.x);
   if(species==34.){
     float dust=texture(paperTex,uv*vec2(2.9,1.47)).g;
     c+=vec3(.38,.303,.12)*smoothstep(.57,.74,dust)*(.48+.52*direct);
   }
   c+=vec3(.24,.145,.016)*smoothstep(.55,.706,pollen)*(.5+.5*direct);
 }
 float tissue=role==2.?1.:.54;
 c*=mix(vec3(.48,.62,.75),vec3(.82,.94,1.),.29+.71*ao);
 c*=.82+.14*n.z+direct*(.20+.22*max(side,0.)+.21*max(-side,0.));
 c+=paint*direct*(.12+.34*toward)*tissue*vec3(1.,.88,.53);
 c*=mix(vec3(1.),vec3(.57,.69,.83),shade*day*(1.-overcast*.61));
 c+=gold*direct*ao*vec3(.21,.089,.012);
 c*=tint*(1.-.126*wet);
 if(species==32.&&role>1.5)c*=vec3(.87,.75,.73);
 if(species<27.&&species>=20.)c*=vec3(1.17,1.01,.92);
 // Compress highlights smoothly to preserve brushwork on white petals.
 vec3 shine=max(vec3(0.),c-.77);
 c=min(c,vec3(.77))+.23*(1.-exp(-shine/.24));
 if(wet>.01){
   float glint=pow(max(0.,dot(n,normalize(sun+look))),28.);
   float bead=1.-smoothstep(.046,.124,length(fract(uv*vec2(2.4,6.)+1.4*brush)-.5));
   c+=vec3(.72,.85,.96)*day*wet*(.21*glint+.23*bead)*(.38+.62*direct);
 }
 ink=vec4(atmosphere(c,world,d),1.);
}`;

export const herbFragment=flowerFragment(false);

// Individually bent blades, dry leaves and wind-borne foliage. Surface slope
// follows the same terrain triangles used by the colour pass.
export const grassVertex=common+`
layout(location=0) in vec4 ground;
layout(location=1) in vec4 sizeSeed;
layout(location=2) in vec3 footprint;
uniform int leafPass;
out vec3 world,paint;
out float detail;
const vec2 corner[6]=vec2[](vec2(-1,0),vec2(1,0),vec2(1,1),vec2(-1,0),vec2(1,1),vec2(-1,1));
vec3 response(vec2 base,vec2 at,float radius){
  vec2 d=base-at;
  float pressure=1.-smoothstep(.06,radius,length(d));
  return vec3(d*4.,-.76)*pressure;
}
void main(){
 vec3 root=ground.xyz;
 float distanceXY=length(root.xy-eye.xy),s=sizeSeed.z,h=sizeSeed.y;
 float air=gust(root.xy,0.);
 vec2 slope=vec2(ground.w,sizeSeed.x);
 vec2 uv=corner[gl_VertexID%6];
 float d=distanceXY;
 if(leafPass==0){
   bool shortBlade=gl_VertexID<21;
   float b=shortBlade?float(gl_VertexID/3):7.+float((gl_VertexID-21)/12);
   float a=b*2.39996+s*6.28;
   vec2 radial=vec2(cos(a),sin(a));
   vec2 offset=radial*sqrt(b+.39)*.071;
   vec2 lateral=vec2(-radial.y,radial.x);
   float t=shortBlade?(gl_VertexID%3==2?1.:0.):(float(((gl_VertexID-21)/6)%2)+corner[(gl_VertexID-21)%6].y)*.5;
   float u=shortBlade?(gl_VertexID%3==0?-1.:1.):corner[(gl_VertexID-21)%6].x;
   float scatter=hash(vec2(s,b));
   float dry=sat(hay(root.xy)+.16*(s-.5));
   // Avoid a moving ring of short yellow tips. Transfer the area of
   // subpixel blades to neighbouring persistent blades at full height.
   float jitter=(s-.5)*3.+(scatter-.5)*2.;
   float groundRange=pass==1?2.*d:d;
   float fine=1.-smoothstep(5.2+jitter*.42,9.95+jitter*.42,groundRange);
   float middle=1.-smoothstep(14.+jitter,25.5+jitter,groundRange);
   float primary=1.-smoothstep(29.+jitter,45.5+jitter,d);
   float mass=!shortBlade?fine:b<4.?primary:middle;
   h*=mix(.67,1.4,scatter);
   vec3 anchor=root+vec3(offset,dot(offset,slope)-.007);
   // Coherent wave crests and small turbulent eddies share the world's
   // wind, including downhill shelter, complete calm and reversal.
   float phase=dot(anchor.xy,vec2(.43,1.21))-travel*.95+.82*sin(anchor.x*.72+anchor.y*.29);
   float wave=.5+.5*sin(phase);
   float ripple=sin(time*4.12+anchor.x+2.7*s+b*.45);
   vec2 wind=vec2(.28,.96)*air*(.29+.48*wave+.105*ripple);
   vec3 local=response(anchor.xy,people.xy,.32)+response(anchor.xy,people.zw,.38);
   float pressed=max(footprint.z,-local.z);
   vec2 tilt=radial*(.16+.31*scatter)+wind+local.xy*.8+footprint.xy*.9;
   float bend=shortBlade?t:t*(.22+.78*t);
   tilt+=vec2(.12,-.042)*sin(phase*.51+scatter*1.17);
   if(!shortBlade){
     tilt+=lateral*(.36+.19*ripple)*t*(scatter-.42);
     tilt+=radial*(.19+.13*abs(air))*(1.-t)*t;
   }
   // 14 -> 7 -> 4 blades. Preserve total width until the final weave.
   float spanWidth=.017+.015*(1.-fine)+(b<4.?.022*(1.-middle):0.);
   float w=(shortBlade?spanWidth:.014)*(.75+.53*s)*(1.-t*t)*mass;
   // Projected width stays continuous as a blade turns edge-on.
   vec2 span=mix(lateral,tanh(6.*dot(lateral,right.xy))*right.xy,.19);
   float arc=(.066*abs(air)*wave+.74*pressed+.061*wet)*bend;
   world=anchor+vec3(tilt*h*bend+u*span*w,h*(t-min(.92,arc)));
   detail=t;
   paint=bladePaint(dry,t);
   paint*=mix(vec3(1.),vec3(.82,.74,.83),smoothstep(5.,15.,anchor.z));
   paint*=.86+.25*scatter+.13*(s-.5);
   paint*=(1.-pressed*.27)*(.91+.14*wave*abs(air));
   // Broad bands of light travel with the wind, leaving the roots dark.
   float crest=smoothstep(.63,.98,wave)*min(1.,abs(air));
   float sparkle=pow(max(0.,dot(normalize(anchor-eye),sun)),3.);
   paint+=vec3(.164,.13,.06)*t*crest;
   paint+=vec3(.28,.183,.043)*sparkle*t*day*(1.-overcast);
   paint*=mix(vec3(.84,.99,1.08),vec3(1.09,1.01,.92),.5+.5*dot(lateral,sun.xy));
   paint*=1.-.088*(1.-t);
 }else if(leafPass==2){
   // A five-segment culm and seven paired glumes. Every pair starts
   // at a point on the very same bent centreline, even under a paw.
   float seed=sizeSeed.w;
   // Fade stems resting immediately against the lens by width only.
   // Preserve the stem height until the final subpixel sample.
   float clearLens=smoothstep(.35,1.08,dot(root-eye,forward));
   float fade=clearLens*(1.-smoothstep(8.7+2.*s,16.+2.5*s,pass==1?2.*d:d));
   float lengthM=min(.73,.095+.71*h+.32*seed);
   float turn=6.283185*s;
   vec2 radial=vec2(cos(turn),sin(turn));
   float phase=dot(root.xy,vec2(.43,1.21))-travel*.95+.82*sin(root.x*.72+root.y*.29);
   float wave=.5+.5*sin(phase);
   float pulse=sin(time*3.46+2.7*turn+root.x+root.y);
   vec3 touch=response(root.xy,people.xy,.32)+response(root.xy,people.zw,.38);
   float pressed=max(footprint.z,-touch.z);
   vec2 lean=radial*(.118+.137*s)+vec2(.28,.96)*air*(.24+.43*wave+.105*pulse);
   lean+=touch.xy*.84+footprint.xy*.96;
   float sink=min(.93,.103*abs(air)*wave+.84*pressed+.122*wet+.04*s);
   int quad=gl_VertexID/6;
   bool stalk=quad<5;
   float j=float(quad-5);
   float t=stalk?(float(quad)+uv.y)*.2:.748+.0175*j;
   // Interpolate on the physical segment. No gap where an awn joins.
   float t0=floor(t*5.)*.2;
   float arc=mix(t0*t0,(t0+.2)*(t0+.2),fract(5.*t));
   float bend=.23*t+.77*arc;
   world=root+vec3(lean*lengthM*bend,lengthM*(t-sink*arc)-.004);
   float dry=hay(root.xy);
   if(stalk){
     world.xy+=right.xy*uv.x*fade*(.0038-.0025*t);
     detail=.23+.35*t;
     paint=mix(bladePaint(dry,.22),vec3(.75,.609,.224),t);
   }else{
     float phi=2.399963*j+turn;
     vec2 branch=vec2(cos(phi),sin(phi));
     float l=(.13-.0045*j)*lengthM*(.76+.4*s);
     float p=uv.y;
     vec2 rib=branch*(.23+.07*pulse)*(1.-.037*j)+lean*1.24;
     vec2 across=vec2(-branch.y,branch.x);
     // A tapered kernel attached to a fine awn. Keep the point in
     // place while width contracts at distance.
     vec2 width=across*((.0098+.004*seed)*(1.-.957*p)*fade);
     world+=vec3(rib*l*p+uv.x*width,l*p*(.88-1.42*sink));
     detail=.58+.24*p;
     float grain=.84+.165*cos(phi)+.115*p;
     paint=mix(vec3(.63,.532,.253),vec3(1.,.823,.447),.36+.51*seed+.13*dry)*grain;
     paint+=vec3(.195,.146,.069)*day*(1.-overcast)*p;
   }
   paint*=1.-.31*pressed;
 }else{
   float a=6.28*s;
   float t=(float(gl_VertexID/6)+uv.y)/6.;
   float drop=sizeSeed.w;
   float u=(t-.5)*2.;
   float width=sqrt(max(0.,1.-u*u))*(.48+.24*sin(t*24.));
   float cycle=fract(s*103.7+time*(.14+.047*s));
   vec3 delta=vec3(0.);
   float roll=.07;
   if(drop>0.){
     float f=cycle*cycle*(2.-cycle);
     float airborne=1.-smoothstep(.78,.97,f);
     float phase=cycle*27.3+s*108.;
     delta.xy=airborne*(vec2(.28,.96)*air*(-1.32+f)+vec2(sin(phase*.49),cos(phase*.61))*.26);
     delta.z=(1.-f)*drop+.07*airborne*sin(phase);
     roll+=airborne*sin(phase)*1.38;
     a+=cycle*7.+sin(phase);
     h*=smoothstep(0.,.04,cycle)*(1.-smoothstep(.9,1.,cycle))*(1.-smoothstep(12.,16.,d));
   }else {
     h*=1.-smoothstep(10.,14.,d);
     float impulse=footprint.z;
     delta.xy=footprint.xy*.17;
     delta.z=.095*impulse*(1.8-impulse)+.037*impulse*sin(time*13.+a);
     roll+=impulse*2.3;
     a+=impulse*3.1;
   }
   vec2 axis=vec2(cos(a),sin(a));
   vec2 plane=h*(axis*u+vec2(-axis.y,axis.x)*uv.x*width*cos(roll));
   world=root+delta+vec3(plane,.013+dot(plane,slope)+h*(sin(roll)*width*uv.x+.24*u*u));
   paint=mix(vec3(.48,.131,.034),vec3(.96,.61,.112),s)*(.71+.34*t);
   if(drop>0.)paint*=1.24;
   detail=.8-.13*uv.x;
 }
 gl_Position=project(world);
}`;
export const grassFragment=common+lighting+stipple+visibility+`
in vec3 world,paint;
in float detail;
out vec4 ink;
void main(){
 if(pass==1&&world.z<0.)discard;
 if(threshold()<clearance(world))discard;
 float shade=shadow(world);
 vec3 c=fieldLight(paint,detail,shade);
 float tip=smoothstep(.26,.98,detail);
 float lit=day*(1.-.88*overcast);
 vec3 v=normalize(world-eye);
 float back=pow(max(0.,dot(v,normalize(sun))),3.);
 c*=mix(vec3(.77,.89,.93),vec3(1.18,1.13,.97),tip);
 c+=vec3(.205,.172,.037)*tip*lit*(.24+back)*(1.-.78*shade);
 ink=vec4(atmosphere(c,world,distance(eye,world)),1.);
}`;

// A pair of independently beating wing fans with a narrow thorax. Tiny
// airborne seeds share the same light, depth and wind as their parent plant.
export const pollinatorVertex=common+`
layout(location=0) in vec4 flower;
out vec3 world,paint;
out float lace;
const vec2 contour[10]=vec2[](vec2(0.,-.19),vec2(.48,-.64),vec2(.71,-.54),
 vec2(.76,-.28),vec2(.58,-.1),vec2(.89,.11),vec2(1.,.72),vec2(.74,.67),
 vec2(.12,.27),vec2(0.,-.19));
const vec2 stem[6]=vec2[](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));
void main(){
 float s=hash(flower.xy),d=distance(eye,flower.xyz);
 float season=smoothstep(.22,.74,day)*(1.-smoothstep(.0,.32,rain))*(1.-smoothstep(11.,19.,d));
 float h=flower.w;
 float wind=gust(flower.xy,0.);
 float nearest=min(distance(people.xy,flower.xy),distance(people.zw,flower.xy));
 float alarm=1.-smoothstep(.42,1.52,nearest);
 lace=0.;
 if(gl_VertexID<60){
   float t=time*(1.12+.4*s)+s*57.;
   float beat=t+sin(1.63*t)*.26;
   vec2 path=vec2(.34*sin(beat),.221*sin(2.*beat+.35));
   vec2 dir=normalize(vec2(.34*cos(beat),.442*cos(2.*beat+.35)));
   vec3 mid=flower.xyz+vec3(path+vec2(.05,.178)*wind,h*.92+.25+.17*sin(2.33*t)+.06*sin(4.3*t)+alarm*.8);
   float swing=.44+.88*sin(time*(38.+s*9.)+15.*s+sin(t)*1.3);
   float side=gl_VertexID<27?-1.:1.;
   int face=(gl_VertexID/3)%9,corner=gl_VertexID%3;
   vec2 p=corner==0?vec2(0.):contour[face+corner-1];
   vec3 q=vec3(side*p.x*cos(swing),p.y,p.x*sin(swing)+.21*side*p.x*sin(beat*2.35));
   vec3 hue=s<.36?vec3(.322,.735,.994):s<.72?vec3(1.,.598,.091):vec3(1.,.954,.644);
   paint=mix(hue,vec3(.161,.096,.065),smoothstep(.64,.99,p.x))*(corner==0?.79:1.28);
   if(gl_VertexID>=54){
     q=vec3(stem[gl_VertexID-54]*vec2(.064,.41),.02);
     paint=vec3(.13,.079,.047);
   }
   world=mid+vec3(vec2(dir.y,-dir.x)*q.x+dir*q.y,q.z)*season*(.041+.015*s);
 }else{
   float k=float((gl_VertexID-60)/6)+1.;
   float u=fract(time*.127+s*23.+k*.4321);
   float size=season*.006*smoothstep(0.,.21,u)*(1.-smoothstep(.63,1.,u));
   vec2 xy=stem[gl_VertexID%6]*size;
   vec2 drift=vec2(sin(k*31.+s*65.+u*3.),cos(k*72.+u*3.1))*.68;
   world=flower.xyz+vec3(drift+vec2(.28,.96)*wind*(u-.5)*1.8,h+u*1.52)+right*xy.x+up*xy.y;
   paint=vec3(1.,.927,.601);lace=1.;
 }
 gl_Position=project(world);
}`;
export const pollinatorFragment=common+lighting+`
in vec3 world,paint;
in float lace;
out vec4 ink;
void main(){
 float shade=shadow(world);
 if(lace>.5&&shade>.25)discard;
 ink=vec4(atmosphere(paint*tint*(1.18-.6*shade),world,distance(eye,world)),1.);
}`;

// The wisp above Aldo's hut is visible from the path across the ford.
// Each parcel rises in world space with the same wind and depth as the valley.
export const smokeVertex=common+`
uniform vec3 flue;
out vec2 cell;out float trans;
void main(){
  int i=gl_VertexID%6;
  cell=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);
  float age=fract(float(gl_VertexID/6)*.05+time*.181);
  float phase=time*.92-age*5.2+flue.x;
  vec3 p=flue+vec3((.46*sin(phase)+1.08*flow)*age,(.64*cos(phase*1.32)+1.77*flow)*age,age*5.91);
  float width=.221+.919*age;
  gl_Position=project(p+width*(right*cell.x+up*cell.y));
  trans=.225*smoothstep(.0,.13,age)*(1.-smoothstep(.24,1.,age))*(1.-smoothstep(68.,108.,distance(eye,flue)));
}`;
export const smokeFragment=common+`
in vec2 cell;in float trans;out vec4 ink;
void main(){
  float n=pigmentNoise(cell*2.7+vec2(time*.31,-time*.865));
  float mist=(1.-smoothstep(.14,1.,dot(cell,cell)+n*.372));
  ink=vec4(mix(vec3(.402,.369,.426),vec3(.866,.799,.746),day),mist*trans);
}`;

// Roots stay attached as the fine foliage tapers out beyond the ledge.
export const alpineFlowerVertex=common+`
layout(location=0) in vec3 point;
layout(location=1) in vec3 color;
layout(location=2) in vec3 root;
layout(location=3) in vec3 turn;
out vec3 world,paint;
void main(){
  float scalePlant=turn.z*(1.-smoothstep(10.,16.,distance(root,eye)));
  vec2 footA=root.xy-people.xy,footB=root.xy-people.zw;
  scalePlant*=.31+.69*smoothstep(.03,.25,min(dot(footA,footA),dot(footB,footB)));
  vec2 tilt=mat2(turn.x,turn.y,-turn.y,turn.x)*point.xy;
  float sway=sin(dot(root.xy,vec2(.71,.34))+travel*2.7);
  tilt.x+=.56*max(point.z,0.)*max(point.z,0.)*sway*flow;
  world=root+vec3(tilt,point.z)*scalePlant;
  paint=color*(.48+.52*smoothstep(-.012,.116,point.z));
  gl_Position=project(world);
}`;
export const alpineFlowerFragment=common+lighting+`
in vec3 world,paint;
out vec4 ink;
void main(){
  float shade=shadow(world);
  vec3 c=paint*tint*mix(vec3(1.11,1.04,.98),vec3(.69,.78,.96),shade*day);
  ink=vec4(c*(1.-.19*wet),1.);
}`;

export const rootVertex=common+bankVertexGLSL;
export const rootFragment=common+lighting+surfaceGLSL+bankFragmentGLSL;
