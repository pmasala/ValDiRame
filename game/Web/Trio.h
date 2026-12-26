#pragma once
// The same indexed surface feeds the CPU z-buffer and the GPU shadow,
// reflection and opaque passes. Positions are local metres, Y points right.
namespace troupe {
using namespace fur;
// Ranges in the indexed skin stream, excluding the contact shadow.
// Culling, materials and number of triangles stay identical without a probe.
struct SampleSpan {
 int i;
 static inline float data[10]{};
 SampleSpan(int slot,V pos):i(slot*5){
   data[i]=actorCount;data[i+2]=pos.x;data[i+3]=pos.y;data[i+4]=pos.z;
 }
 ~SampleSpan(){data[i+1]=actorCount;}
};
// QA reads the lowest deformed vertex of each sole in world space.
inline float soles[20]{};
inline bool soleProbe=false;
struct Sample{
 int16_t p[3];int8_t n[3];uint8_t rgb[3];int8_t smile[3],shut[3],listen[3],laugh[3];uint8_t part,mat;
};
static_assert(sizeof(Sample)==26);
extern "C" const char troupePack[];
struct Model {int count,n;const Sample* v;const uint16_t* idx;};
// Legacy triangle soup clients have a 64k vertex budget. The browser
// uses sharedFrame, with the full meshes also used by the CPU renderer.
Model models[10]{};
// Budget only the supporting faces in the fountain group. Expressions
// are available at both tiers. The player and companion stay independent.
inline int foregroundGuest=0;
Point3 cache[61000];
#include "Ricci.h"
void prepare(){
 if(models[0].count)return;
 const char* p=troupePack;
 for(auto& m:models){
  memcpy(&m.count,p,4);memcpy(&m.n,p+4,4);p+=8;
  m.v=reinterpret_cast<const Sample*>(p);p+=sizeof(Sample)*m.count;
  m.idx=reinterpret_cast<const uint16_t*>(p);p+=m.n*6+((m.count+m.n)&1)*2;
 }
}
template<class Place> void show(int id,const Rig& r,Place place,bool continuous=false){
 prepare();
 // Select the face detail from projected size, including a long lens.
 int level=legacyMesh()?2:int(!portraitMode&&cam.focal<r.distance*76&&r.distance>7.45f);
 if(scene.chapter==2&&scene.role&&scene.role!=foregroundGuest&&id<2)level=max(level,1);
 bool curls=id==2&&!legacyMesh()&&(continuous||portraitMode||r.distance<2.32f||cam.focal>r.distance*550);
 bool groom=id==2&&!legacyMesh()&&(continuous||!level||scene.chapter==3||scene.chapter==4);
 // Preserve the complete silhouette in three-actor shots. Densify a stable
 // subset of roots so the indexed and expanded streams stay in budget.
 const bool dense=groom&&(scene.chapter==3||scene.chapter==4);
 curls|=groom;
 const float dampness=groom?locks::moisture():0;
 const float reach=groom?smooth((cam.focal/max(.1f,r.distance)-32.f)/85.f):0;
 auto& m=models[curls?9:3*id+level];
 if(id<2&&!portraitMode&&!cam.intersects(r.anchor+V{0,0,id?1.38f:1.5f},{.43f,.43f,.42f}))return;
 V key=unit3(cam.forward*(-.51f)+cam.right*(-.62f)+V{0,0,.62f});
 V halfLight=unit3(key-cam.forward);

 if(m.count>int(std::size(cache)))return;
 for(int i=0;i<m.count;i++){
  const auto& a=m.v[i];
  V p{a.p[0]*.00005f,a.p[1]*.00005f,a.p[2]*.00005f};
  V n{a.n[0]/127.f,a.n[1]/127.f,a.n[2]/127.f};
  place(a,p,n);
  V world=r.pos(p.x,p.y,p.z);
  if(id==2 && soleProbe && a.part>=1 && a.part<=4){
     float *out=soles+5*(a.part-1);
     if(world.z<out[2]){
       out[0]=world.x;out[1]=world.y;out[2]=world.z;
       out[3]=i;out[4]=a.part;
     }
  }
  n=r.F*n.x+r.L*n.y+V{0,0,n.z};
  float eye=-dot(n,cam.forward),keyN=dot(n,key);
  float litSide=smooth(.47f+.82f*keyN);
  float rim=sq(1-sat(eye))*sat(.55f+.49f*n.z+.21f*dot(n,sun));
  float spec=sq(sq(sq(sat(dot(n,halfLight)))));
  Color c(a.rgb[0],a.rgb[1],a.rgb[2]);
  float light=.60f+.36f*litSide+.11f*n.z+.065f*eye;
  Color reflected=Color(39,26,12)*rim+Color(4,5,9)*sat(.55f-n.z);
  switch(a.mat){
   case 1: case 2: case 0:{
    // Soft key, warm cheeks, cool reflected light under the jaw.
    light=.741f+.211f*litSide+.044f*n.z+.04f*eye;
    float x=a.p[0]*.00005f,y=a.p[1]*.00005f,z=a.p[2]*.00005f;
    float socket=sat(1-sq((abs(y)-.036f)/.032f)-sq((z-.011f)/.023f))*sat(x*19);
    float under=sat(1-sq(y/.018f)-sq((z+.049f)/.009f))*sat((x-.070f)*40);
    c=c*Color(1.012f,.99f,.972f)*Color(1,.94f+.06f*litSide,.92f+.08f*litSide);
    light-=.086f*socket+.082f*under;
    reflected=reflected+Color(17,11,6)*sq(spec);
    break;
   }
   case 3:case 7:case 15:light=.74f;reflected={};break;
   case 4:light=.88f+.10f*litSide;break;
   case 5:light=1.05f;reflected=Color(28,16,8)*sq(spec);break;
   case 11:{
    // Environment catchlight over a dark limbal ring and amber lower iris.
    float iris=sat(eye*.9f+.17f);
    light=.72f+.47f*iris;
    reflected=Color(184,169,143)*sq(sq(sq(spec)))+Color(9,14,18)*
       (smooth((n.z-.01f)*4)*iris)+Color(41,23,9)*(sat(-n.z)*iris);
    break;
   }
   case 6:case 12:c=Color(255,251,232);light=1.12f; reflected={};break;
   case 8:{
    light=.56f+.43f*litSide+.105f*n.z;
    float gloss=sq(sat(1-abs(n.z-.44f)*3.1f))*sat(eye);
    reflected=Color(63,40,16)*rim+Color(35,17,7)*(gloss+.68f*spec);break;
   }
   case 17:{
    float x=a.p[0]*.00005f,y=a.p[1]*.00005f,z=a.p[2]*.00005f;
    float fold=cosf(166*z+19*y-45*abs(y)+3*sinf(29*x));
    light=.78f+.19f*litSide+.15f*n.z+.09f*fold;
    c=c*Color(.88f,.92f,.93f);break;
   }
   case 9:reflected=reflected+Color(88,66,33)*spec;break;
   case 13:light=.64f+.12f*litSide;reflected=Color(116,109,91)*sq(spec)
     +Color(54,48,47)*rim+Color(27,30,36)*sat(n.z);break;
   case 10:case 16:case 18:{
    light=(.77f+.46f*litSide+.18f*n.z+.064f*eye)*(1-.28f*partner.wet);
    c=c*Color(1.108f,1.103f,1.091f);
    reflected=Color(43,27,12)*rim+Color(21,14,8)*spec;
    break;
   }
  }
  if(groom&&(a.mat==10||a.mat==16||a.mat==18)){
    // Wrap the key over adjacent locks. Preserve the dark iris and nose.
    if(groom&&(a.mat==18||a.mat==10))locks::guide[i]=n;
    float nap=sat(.49f+.51f*n.z), damp=groom?locks::fibre(a,dampness).water:sat(partner.wet);
    float back=smooth(.15f+.81f*dot(n,sun));
    float edge=sq(1-sat(eye));
    light=lerp1(light,(.78f+.37f*litSide+.22f*nap)*(1-.19f*damp),.60f);
    reflected=reflected*.47f+Color(61,40,19)*(edge*(.44f+.55f*nap)*(.53f+.47f*back))
             +Color(34,24,17)*(damp*sq(spec))+Color(14,12,11)*(1-nap);
  }
  if(groom&&(a.mat==18||a.mat==10)){
    float shadeRoot=a.part<6?.84f:.88f;
    // The short pile around the eyes and muzzle has distinct roots.
    float coatX=a.p[0]*.00005f,coatY=abs(a.p[1]*.00005f),coatZ=a.p[2]*.00005f;
    float socket=sat(1.f-sq((coatY-.026f)/.034f)-sq((coatZ-.308f)/.029f))*smooth((coatX-.15f)*24.f);
    float beard=smooth((coatX-.193f)*25.f)*smooth((.301f-coatZ)*31.f);
    float crown=smooth((coatZ-.317f)*18.f);
    float ear=a.part==7?1.f:0.f;
    shadeRoot*=1.f-.25f*socket+.107f*crown-.17f*ear+.12f*beard;
    c=c*Color(1.02f,.998f,.921f)+Color(11,10,8)*beard;
    reflected=reflected+Color(77,47,19)*(rim*day*(.33f+.67f*crown));
    const auto wet=locks::fibre(a,dampness);
    c=c*Color(1.015f,1.04f,1.062f)*(shadeRoot*(1.f-(.29f-.125f*wet.band)*wet.water));
    if(wet.water>0)reflected=reflected+Color(12,19,23)*(wet.water*sat(n.z+.25f)*day);
  }
  cache[i]={world,lit(c*light+reflected,r.distance),1,-1};
 }
 for(int j=0;j<m.n;j++){
  const uint16_t* f=m.idx+j*3;
  if(groom&&m.v[f[0]].mat==18){
    // Validate the packed strip locally so a future asset revision cannot
    // cause a read beyond either buffer.
    int first=f[0],count=m.v[first].part<=5?5:6;
    bool valid=first+count*2<=m.count&&j+2*(count-1)<=m.n;
    for(int k=0;valid&&k<count-1;k++){
      auto q=f+k*6;int a=first+2*k;
      valid=q[0]==a&&q[1]==a+1&&q[2]==a+2&&q[3]==a+1&&q[4]==a+3&&q[5]==a+2;
    }
    if(valid&&(dense||noise(first,91)<.26f)){
      locks::emitLock(m.v[first],first,count,dampness,reach,r.F,r.L);
      j+=2*(count-1)-1;
      continue;
    }
  }
  face(cache[f[0]],cache[f[1]],cache[f[2]]);
 }
 if(groom)for(int i=0;i<m.count;++i){
   const auto& a=m.v[i];
   if((dense||noise(i,73)<.17f)&&!a.part&&a.mat==10&&a.p[0]<2150&&a.p[2]>2080)
     locks::undercoat(i,r.F,r.L,a,dampness,reach);
 }
}
using engine3d::Spin;
V watch{};
void person(const Rig& r,bool b,float stride,float move,float swim){
 if(!cam.intersects(r.anchor+V{0,0,.92f},{.93f,.93f,1.22f}))return;
 float run=b?trail::alba.run:partner.run[0],pet=b?0:partner.stroke;
 float crouch=b?0:pet*(1-trail::dogShape().scale)+partner.game.offer()*(.73f-.6f*trail::dogShape().scale);
 if(scene.seated())crouch=.66f;
 if(scene.chapter==1&&scene.beat>=2&&!b)crouch=.72f*scene.rise(0,.66f);
 bool bank=scene.chapter==3&&scene.film&&!b;
 float splash=bank?beat(scene.time,12.96f,13.23f,13.87f,14.61f):0.f;
 if(bank){
   float laugh=beat(scene.time,13.62f,13.92f,14.81f,15.54f);
   splash+=laugh*(.107f*sinf((scene.time-13.62f)*16.f)+.12f);
 }
 if(bank)crouch=.23f+.58f*scene.rise(10.98f,1.46f)-.74f*scene.rise(15.85f,1.78f);
 if(scene.chapter==3&&!scene.film&&scene.beat==4)crouch=.23f;
 if(scene.chapter==4){
   if(scene.film)crouch=.74f*scene.rise(.0f,.84f);
   else if(scene.beat==1)crouch=.71f*scene.progress;
   else if(scene.beat==2)crouch=.71f*(1-scene.rise(.73f,1.02f));
 }
 if(scene.chapter==7&&scene.role==2&&scene.beat>=3)crouch=.63f;
 float ph=t+(b?1.48f:0),wave=sinf(stride)*move;
 float sway=-.029f*wave,twist=.105f*cosf(stride+.21f)*move;
 float bob=.005f*sinf(ph*2.7f)+move*lerp1(-.023f*cosf(2*stride),.046f*cosf(2*stride+1.83f),run)
    +swim*.036f*sinf(t*5)-.071f*pet-.76f*crouch;
 float k=b?.925f:1;
 Color cloth=b?0x285368:0x515c36, hem=b?0x17364b:0x343b2b, goldTrim=0xd49b55;
 Color trouser=b?0x393348:0x393538, leather=b?0x763e36:0x613b29;
 if(scene.role==1){cloth=0x9f4327;hem=0x682b24;}
 if(scene.role==2){cloth=0x274655;hem=0x383142;}
 if(scene.role==4){cloth=0xba8643;hem=0x733727;}
 if(scene.role==5){cloth=0x327566;hem=0x18474b;goldTrim=0xe7cd8a;}
 r.shadow(.54f,.31f);
 detail=(legacyMesh())?-1:0;
 Skin skin({r.anchor,r.F,r.L,{0,0,1},k});
 V core{.058f*run+.24f*crouch-.097f*splash,sway+.066f*splash,bob};
 if(scene.chapter==3&&partner.game.phase==trail::Fetch::Tug)core.x+=.057f*partner.game.tug();
 Skin trunk(skin.joint(core,-twist,-.08f*run-.20f*crouch,-.022f*wave));
 SampleSpan subject((!b&&!scene.role)||(b&&scene.chapter==9&&scene.role==3)?0:1,trunk.pos({.012f,0,1.598f}));
 auto local=[&](V p){V v=trunk.pos(p)-r.anchor;return V{dot(v,r.F)/k,dot(v,r.L)/k,v.z/k};};
 // Shaped tunic, leather belt, double welt at the hem and a shoulder satchel.
 auto band=[&](float lo,float hi,float depth,float width,float flare,Color color){
  for(int j=0;j<20;j++){
   auto pt=[&](int i,float z,float f){
    float angle=TwoPi*i/20;float pleat=1+f*.025f*cosf(8*angle+ph*2);
    return trunk.pos({depth*cosf(angle)*pleat*(1+flare*f),width*sinf(angle)*(1+flare*f),
         z+f*.014f*wave*sinf(angle)});
   };
   quad(pt(j,lo,1),pt(j+1,lo,1),pt(j+1,hi,0),pt(j,hi,0),lit(color*(.89f+.13f*cosf(TwoPi*j/20)),r.distance));
  }
 };
 trunk.oval(cloth,{0,0,1.161f},{.143f,b?.198f:.216f,.329f},14,0,-.045f,.026f);
 trunk.oval(hem,{0,0,.866f},{.149f,.194f,.164f},12);
 band(b?.645f:.768f,1.04f,.144f,.177f,b?.49f:.25f,cloth);
 band(b?.645f:.768f,b?.664f:.787f,b?.216f:.182f,b?.266f:.224f,.012f,goldTrim);
 band(.979f,1.045f,.151f,.187f,.025f,leather);
 trunk.oval(goldTrim,{.155f,0,1.012f},{.012f,.048f,.031f},9);
 trunk.oval(leather,{-.039f,-.196f,.934f},{.106f,.061f,.123f},9);
 trunk.oval(goldTrim,{.019f,-.244f,.952f},{.016f,.012f,.015f},7);
 // Travel gear is fixed to the torso, with a loose scarf end in the wind.
 if(!legacyMesh()){
   // Piping follows the tunic, wrist guards and boot cuffs as they move.
   float base=b?.645f:.768f;
   float flare=b?.49f:.25f;
   for(int j=0;j<28;j++){
     auto pt=[&](int i,float z,float over){
       float a=TwoPi*i/28;
       float f=(1.04f-z)/(1.04f-base),u=(1+flare*f+over)*(1+f*.025f*cosf(8*a+ph*2));
       return trunk.pos({.144f*u*cosf(a),.177f*u*sinf(a),z+.014f*f*wave*sinf(a)});
     };
     auto edging=[&](float a,float h,Color c){
       quad(pt(j,a,.04f),pt(j+1,a,.04f),pt(j+1,a+h,.04f),pt(j,a+h,.04f),lit(c*(.88f+.10f*cosf(TwoPi*j/28)),r.distance));
     };
     edging(base+.019f,.035f,hem);edging(base+.053f,.007f,goldTrim);
     if(j%2==0){
      auto q=pt(j,base+.035f,.055f),up=V{0,0,.011f},along=(pt(j+1,base+.035f,.055f)-pt(j-1,base+.035f,.055f))*.14f;
      quad(q+up,q+along,q-up,q-along,lit(goldTrim,r.distance));
     }
   }
   trunk.oval(hem,{.171f,0,1.012f},{.008f,.032f,.018f},10);
   trunk.oval(b?0x67c7bb:0xf0af42,{.179f,0,1.012f},{.006f,.015f,.013f},10);
   for(float d:{-1.f,1.f})for(int n=0;n<3;n++){
    float y=(.061f+.028f*n)*d;
    trunk.oval(goldTrim,{.16f*sqrtf(1-sq(y/.2f)),y,1.011f},{.007f,.007f,.007f},7);
   }
 }
 Color accent=b?0xb5472b:0xbd622b;
 for(int i=0;i<15;i++){
  auto strap=[&](float f,float w){
   float z=1.029f+.258f*f,y=-.112f+.195f*f+w;
   float x=.019f+.15f*sqrtf(max(.005f,1-sq((z-1.16f)/.34f)-sq(y/.217f)));
   return trunk.pos({x,y,z});
  };
  float a=i/15.f,h=(i+1)/15.f;
  quad(strap(a,-.017f),strap(a,.017f),strap(h,.017f),strap(h,-.017f),lit(i==9?goldTrim:leather,r.distance));
  if(!legacyMesh())for(float s:{-1.f,1.f}){
    auto seam=[&](float t,float q){return strap(t,s*q)+trunk.F*.002f;};
    quad(seam(a,.012f),seam(a,.015f),seam(h,.015f),seam(h,.012f),lit(goldTrim,r.distance));
  }
 }
 trunk.oval(goldTrim,{.168f,.015f,1.207f},{.012f,.026f,.022f},9);
 trunk.oval(b?0x9b4832:0x68442d,{-.158f,0,1.204f},{.109f,.155f,.194f},12,0,-.02f,.02f);
 trunk.oval(b?0xc56340:0x8e5732,{-.213f,0,1.269f},{.078f,.16f,.108f},11);
 for(float s:{-1.f,1.f}){
  trunk.span(0x482e24,{-.25f,.082f*s,1.084f},{-.276f,.082f*s,1.297f},.018f,.018f);
  trunk.oval(goldTrim,{-.273f,.082f*s,1.19f},{.02f,.025f,.022f},8);
 }
 if(!b){
  trunk.oval(0x819795,{-.201f,0,1.393f},{.072f,.203f,.067f},12);
  for(float s:{-1.f,1.f})trunk.oval(leather,{-.2f,.115f*s,1.394f},{.076f,.019f,.072f},9);
 }
 for(int j=0;j<9;j++){
  auto silk=[&](float u,float v){
   return trunk.pos({-.049f-.24f*u-.065f*run*u,-.111f-.11f*u+v+.026f*u*sinf(4*ph-6*u),1.425f-.304f*u+.037f*u*sinf(4*ph-5*u)+.086f*run*u});
  };
  float a=j/9.f,h=(j+1)/9.f;
  quad(silk(a,-.042f),silk(a,.042f),silk(h,.042f),silk(h,-.042f),lit(j==7?goldTrim:accent,r.distance));
 }
 for(int i:{-1,1}){
  float phase=stride+(i>0?Pi:0);
  Step step=plant(phase,b?1.46f+1.97f*run:1.57f+2.18f*run,.518f/(1+1.29f*run),.136f+.18f*run);
  float x=move*step.reach/k-.04f,y=.109f*i;
  float z=.087f+move*(step.rise+.142f*max(0.f,sinf(step.roll)))+(1-swim)*r.floorOffset(x*k,y*k)/k;
  if(i==1&&scene.chapter==3)x+=.134f*partner.game.offer();
  V ankle{x-swim*.37f,y,z+swim*(.42f+.18f*wave*i)};
  if(scene.seated())ankle.x+=.59f;
  V hip=local({-.04f,.098f*i,.884f});
  V axis=hip-ankle;
  float bend=sqrtf(max(.004f,.432f*.432f-.25f*dot(axis,axis)));
  V knee=(hip+ankle)*.5f+V{axis.z*bend*1.14f+pet*.07f,0,-axis.x*bend*1.14f};
  skin.span(trouser,hip,knee,.108f,.082f,10);
  skin.oval(trouser,knee,{.083f,.076f,.084f},9);
  skin.span(trouser,knee,ankle,.079f,.053f,9);
  V boot=ankle+(knee-ankle)*.73f;
  skin.span(leather,ankle,boot,.069f,.082f,11);
  if(!legacyMesh()){
   skin.oval(0x875338,boot+(ankle-boot)*.095f,{.088f,.087f,.038f},12);
   skin.oval(goldTrim,boot+(ankle-boot)*.13f+V{.081f,0,0},{.012f,.026f,.016f},8);
  }
  skin.oval(hem,boot,{.082f,.083f,.04f},9);
  skin.oval(leather,ankle+V{.047f,0,-.001f},{.142f,.076f,.079f},11,move*step.roll);
  skin.oval(0x302429,ankle+V{.05f,0,-.052f},{.146f,.078f,.033f},10,move*step.roll);
  V shoulder=local({0,(b?.177f:.202f)*i,1.342f});
  float upper=-.25f+.04f*sinf(ph*2.1f+i)-(.59f+.38f*run)*cosf(phase+.19f)*move;
  float lower=upper+.52f+.91f*run-.14f*move*sinf(phase-.48f);
  V elbow=shoulder+V{.306f*sinf(upper),(.057f+.16f*swim)*i,-.306f*cosf(upper)};
  V hand=elbow+V{.272f*sinf(lower),-.038f*i,-.272f*cosf(lower)};
  hand=hand+(V{.315f+.30f*cosf(phase),(.33f+.28f*sinf(phase))*i,1.064f+.138f*sinf(phase)}-hand)*swim;
  if(i==1&&!b){
   hand=hand+(V{.54f+.06f*sinf(t*6.8f),0,.41f+.022f*sinf(t*6.8f)}-hand)*pet;
   elbow=elbow+(V{.26f,.25f,.62f}-elbow)*pet;
   throwArm(shoulder,elbow,hand,r);
  }
  bool bluff=!scene.chapter&&!scene.role&&partner.signal.guest==4&&partner.signal.reply==1&&partner.signal.answerTime<1.46f;
  if(i==1&&((scene.chapter==3&&scene.beat<=2&&!scene.film)||bluff)){
   float fake=scene.beat?scene.rise(0,.27f)-scene.rise(scene.beat==2?1.32f:.4f,.43f):0;
   float draw=scene.beat?beat(scene.time,0,.08f,.1f,.26f):0;
   if(bluff){
     fake=beat(partner.signal.answerTime,.16f,.48f,.64f,1.36f);
     draw=beat(partner.signal.answerTime,0,.09f,.12f,.31f);
   }
   float a=.32f+1.04f*fake-.63f*draw;
   float angle=.42f+1.38f*fake-.36f*draw;
   elbow=shoulder+V{.31f*sinf(a),.018f,-.31f*cosf(a)};
   hand=elbow+V{.28f*sinf(angle),-.068f,-.28f*cosf(angle)};
   toyHand=r.pos(hand.x,hand.y,hand.z);
  }
  if(scene.chapter==4&&scene.beat){
    float on=scene.beat==1?scene.progress:1.f;
    float level=scene.film?1-scene.rise(0,.82f):scene.beat==2?scene.rise(.73f,1.02f):0;
    float slack=scene.film?scene.rise(.50f,.78f):scene.beat==2?1-scene.rise(.11f,.61f):1.f;
    float cradle=scene.film?0:.15f*(1-level)*on;
    hand=hand+(V{.46f+cradle-.15f*slack,(.213f-.046f*slack)*i,.593f+.46f*level-.225f*slack}-hand)*on;
    elbow=elbow+((shoulder+hand)*.5f+V{-.083f,.097f*i,-.063f}-elbow)*on;
  }
  if(bank){
    float caress=beat(scene.time,14.27f,14.96f,15.59f,16.22f);
    if(i==1){
      hand=hand+(local({.25f,.035f,1.513f})-hand)*splash;
      elbow=elbow+(local({.31f,.235f,1.25f})-elbow)*splash;
    }else hand=hand+(V{.61f,-.074f,.53f+.03f*sinf(t*13)}-hand)*caress;
  }
  if(!scene.chapter&&scene.role&&partner.signal.guest){
    const auto& cue=partner.signal;
    if(i==1){
      float wave=beat(cue.guestTime,.82f,1.52f,2.1f,2.8f);
      if(cue.reply)wave+=beat(cue.answerTime,.18f,.83f,1.28f,2.32f);
      V rest=cue.guest==7?V{.27f,.32f,1.09f}:cue.guest==1?V{.33f,.21f,1.05f}:hand;
      if(cue.guest!=7&&cue.guest!=1)rest=rest+(V{.41f,.25f,1.39f}-rest)*wave;
      hand=rest;elbow=(hand+shoulder)*.5f+V{-.09f,.09f,-.09f};
    }
  }
  if(scene.chapter==7&&scene.role==2&&scene.beat>=3)hand={.48f,.08f*i,.52f};
  if(i==1&&scene.chapter==1&&scene.beat>=2&&!b)hand={.56f,.05f,.39f};
  skin.span(cloth,shoulder,elbow,.089f,.072f,10);
  skin.oval(cloth,elbow,{.079f,.073f,.078f},9);
  skin.span(hem,elbow,hand,.076f,.051f,10);
  skin.oval(leather,hand+(elbow-hand)*.235f,{.068f,.063f,.071f},10);
  skin.oval(goldTrim,hand+(elbow-hand)*.21f,{.061f,.059f,.049f},9);
  if(!legacyMesh()){
   skin.oval(goldTrim,hand+(elbow-hand)*.412f,{.077f,.073f,.018f},10);
   skin.oval(hem,shoulder+(elbow-shoulder)*.39f,{.099f,.096f,.041f},11);
   skin.oval(goldTrim,shoulder+(elbow-shoulder)*.45f,{.097f,.094f,.016f},11);
   skin.oval(0x56372a,hand+(elbow-hand)*.10f,{.061f,.063f,.026f},10);
  }
  skin.oval(0xe4a374,hand,{.055f,.044f,.078f},10,-.18f);
  skin.oval(0xda9062,hand+V{.035f,-i*.027f,.009f},{.023f,.019f,.04f},7);
 }
 // The eyes find Mirtilla before the chin follows. The brow rises on
 // recognition, and the smile takes a little longer to reach the mouth.
 V head=local({.012f,0,1.598f});
 float phase=fmodf(t+(b?0.f:.11f),9.2f);
 float still=(1-move)*(1-swim);
 auto cue=[&](float x,float a,float b,float c,float d){return beat(x,a,b,c,d);};
 float curiosity=b?cue(phase,.42f,1.12f,1.52f,2.1f):cue(phase,.06f,.61f,1.06f,1.68f);
 float laughter=b?cue(phase,1.63f,2.34f,2.76f,3.55f):cue(phase,3.26f,3.97f,4.52f,5.24f);
 float attend=cue(phase,5.22f,5.97f,6.43f,7.53f);
 float play=partner.game.phase?1.f:0.f;
 float joy=sat(float(partner.response.joy)*1.25f+.57f*pet);
 float listen=sat(.89f*curiosity+.54f*attend+.42f*play)*(1-.81f*joy)*still;
 float laugh=sat(1.f*laughter+.54f*joy+.11f*play)*(1-listen)*(1-.71f*move);
 if(bank){laugh=beat(scene.time,13.23f,13.72f,15.05f,16.44f);listen=0;}
 float smile=(.76f+.17f*sinf(ph*1.72f)+.13f*joy)*(1-listen-laugh);
 float blinkPhase=fmodf(phase+(b?1.26f:0.f),4.6f);
 float shut=cue(blinkPhase,1.52f,1.59f,1.625f,1.746f);
 auto d=watch-r.anchor;
 float alpha=atan2f(dot(d,r.L),dot(d,r.F));
 float seek=cue(phase,.45f,.97f,2.94f,3.34f)+cue(phase,5.48f,5.92f,7.53f,8.15f);
 float glance=cue(phase,.31f,.52f,2.77f,3.2f)+cue(phase,5.30f,5.57f,7.38f,8.f);
 float turn=clamp(alpha,-.64f,.64f)*(.18f+.41f*seek)*still;
 float down=(.046f+.135f*seek-.08f*laugh+.061f*listen)*still;
 if(!scene.chapter&&scene.role&&partner.signal.guest){
   down+=.18f+.036f*sinf(4*partner.signal.guestTime);
   turn=clamp(alpha,-.67f,.67f)*.74f;
 }
 if(bank){down+=.18f-.26f*splash;shut=max(shut,splash);turn+=.29f*beat(scene.time,13.18f,13.68f,14.47f,15.26f);}
 float headTilt=still*((b?-.105f:.096f)*(seek+.47f*listen)+.047f*sinf(1.55f*ph));
 Spin yaw(turn-.5f*twist+.028f*sinf(ph*1.7f)),nod(-down-.49f*crouch-.036f*run+.024f*sinf(ph*2.1f)+.040f*laugh*sinf(13*ph)),roll(headTilt-.016f*wave);
 show(b?1:0,r,[&](const Sample& a,V& p,V& n){
   bool gaze=a.mat==5||a.mat==6;
   float blink=shut*float(p.z>-.035f&&p.z<.023f);
   auto morph=[&](int j){return ((a.smile[j]*smile+a.listen[j]*listen+a.laugh[j]*laugh)*(1-blink)+a.shut[j]*blink)/4400.f;};
   p=p+V{morph(0),morph(1),morph(2)};
   if(gaze){
     float dy=(.0017f*clamp(alpha,-1.f,1.f)*glance+.00071f*sinf(ph*3.13f))*still;
     float dz=.0022f*(1-glance)*still;
     p.x-=dy*(p.y-copysignf(.036f,p.y))/.027f+dz*p.z/.022f;
     p.y+=dy;p.z+=dz;
   }
   if(a.part==1){
     if(a.mat==9||a.mat==17){
       p.x+=smooth((p.x-.006f)/.068f)*(.033f+(b?.025f:0.f));
       if(b&&a.mat==9)p.x+=.004f;
     }
     p=local(V{.012f,0,1.566f}+p*1.085f)*k;n=Spin(-twist).yaw(n);return;}
   if(a.part==2){
    float tip=smooth((.07f-p.z)/.178f);
    p.y+=tip*(.012f*sinf(4*ph+12*p.x+tip)+.008f*wave-.013f*headTilt);
    p.x+=tip*(.009f*sinf(3.1f*ph+14*p.y)-.022f*run);
   }
   p=(head+yaw.yaw(nod.pitch(roll.roll(p)))*(b?1.26f:1.19f))*k;
   n=yaw.yaw(nod.pitch(roll.roll(n)));
 });
}
inline float contacts[24]{};
inline V posedRoot{};
void poodle(const Rig& r,float stride,float move,float swim,const riva::Motion* motion=nullptr){
 posedRoot=r.anchor;
 constexpr float k=trail::MirtillaScale;
 // Deform in the original rig. Plant targets arrive in world metres.
 auto placed=[&](V v){return r.pos(k*v.x,k*v.y,k*v.z);};
 auto floorAt=[&](float x,float y){return r.floorOffset(x*k,y*k)/k;};
 if(!portraitMode&&!cam.intersects(r.anchor+V{0,0,.24f*k},V{.58f,.58f,.55f}*k))return;
 Dog d;d.animate(move,stride,swim);
 const auto& turn=partner.turnState;
 float curious=(1-turn.brace)*(1-move)*(1-swim)*(1-d.sniff)*(partner.game.phase?0.f:1.f)*(1-d.pet);
 float ask=beat(fmodf(t,9.2f),.03f,.49f,.95f,1.37f)-.86f*beat(fmodf(t,9.2f),5.31f,5.76f,6.29f,6.87f);
 d.tilt+=.145f*ask*curious;
 d.lean+=curious*(.065f+.086f*ask);
 d.turn-=.09f*ask*curious;
 if(closeShot==3&&!portraitMode){
   d.turn=.128f*sinf(t*1.72f)+.061f*sinf(4.6f*t)-.17f*ask;
   d.tilt=.215f*ask+.045f*sinf(2.4f*t);
   d.lean=.052f+.06f*ask+.038f*sinf(2.9f*t);
 }else if(!portraitMode)d.turn*=1-.32f*curious;
 d.smile+=.39f*curious*beat(fmodf(t,9.2f),1.85f,2.38f,4.36f,4.92f);

 // An ear lifts before the first step. The paws stay planted until
 // the body catches up. At the mark she offers a different invitation.
 if(!portraitMode&&!scene.chapter&&partner.signal.weight>.001){
   const auto& cue=partner.signal;
   float f=cue.weight,v=cue.age,still=f*(1-move);
   float listen=still*(1.f-.34f*cue.back);
   float cycle=fmodf(v,4.6f);
   float lift=beat(cycle,1.46f,1.83f,2.25f,2.67f);
   d.turn=lerp1(d.turn,float(cue.gaze),f);
   d.sit*=1-f;d.sniff*=1-f;
   d.tilt+=listen*(.26f*beat(cycle,0,.26f,.58f,1.1f)-.15f*beat(cycle,2.1f,2.4f,2.7f,3.2f));
   d.ears+=listen*(.26f+.17f*cosf(v*5.2f));
   d.lean+=still*(cue.back?.42f:cue.kind==2?.54f:.19f);
   if(cue.kind==2){
     if(cue.reply==2&&cue.guest==1)lift=max(lift,beat(cue.answerTime,.6f,1.14f,2.4f,3.2f));
     d.paw+=still*lift;
   }
   if(cue.kind==3){d.bow+=still*lift;d.smile+=.46f*f;d.ears+=.24f*lift;}
   if(cue.kind==4||cue.kind==6){
     float low=listen*beat(cycle,.97f,1.52f,2.19f,2.73f);
     d.sniff+=low;d.turn+=low*.19f*sinf(v*9.f);d.lean-=low*.35f;
     if(cue.kind==6)d.paw+=low*(.52f+.44f*sinf(v*17));
   }
   if(cue.kind==5){d.tilt+=listen*.22f*lift;d.lean+=.2f*listen;}
 }
 // Nose anticipates, shoulders follow, pelvis and ear tips catch up last.
 if(scene.chapter==3&&scene.beat==2){d.tilt+=.24f;d.paw=max(d.paw,.9f);}
 float u=scene.time;
 bool stream=scene.chapter==3&&scene.film;
 float leap=0,land=0,shake=0;
 if(stream){
    float sniff=beat(u,3.25f,3.79f,3.97f,4.34f)+beat(u,4.39f,4.96f,5.22f,5.62f)+beat(u,9.42f,9.91f,10.43f,10.98f);
    shake=beat(u,12.77f,12.97f,13.69f,14.12f);
    leap=beat(u,7.14f,7.28f,7.49f,7.57f);
    land=beat(u,7.48f,7.6f,7.72f,7.96f);
    d.sniff=sniff;d.bow=.71f*sniff+.7f*beat(u,7.04f,7.17f,7.2f,7.29f);
    d.paw=beat(u,3.97f,4.17f,4.43f,4.59f)+beat(u,14.61f,14.99f,15.55f,15.88f);
    d.sit=0;d.run=move*.85f;d.wriggle=shake*sinf(32*u);
    d.turn=.43f*shake*sinf(32*u+.95f)+.36f*beat(u,4.03f,4.27f,4.36f,4.64f)-.28f*beat(u,5.19f,5.39f,5.47f,5.8f);
    d.lean=.19f*leap-.21f*land+.66f*beat(u,14.17f,14.66f,15.5f,15.8f);
    d.tilt=.45f*shake*sinf(32*u+1.37f)+.21f*beat(u,10.09f,10.34f,10.63f,10.98f);
    d.ears+=.48f*shake*sinf(32*u-.64f);d.smile=.64f*(1-sniff);
    if(shake>.08f)d.blink*=.24f;
 }
 if(scene.chapter==3&&scene.beat<=2&&!stream){
   d.run=move;d.lean=.49f*(1-move);d.sit=d.sniff=0;
   if(scene.beat==2){d.tilt=.24f*beat(u,.26f,.57f,1.13f,1.93f);d.turn=.32f*beat(u,.05f,.24f,.38f,.76f);}
 }
 if(scene.chapter==4&&scene.beat==2){d.turn=-.42f;d.lean=.22f;d.tilt=.083f*sinf(u*2.7f);}

 if(scene.chapter==8&&scene.beat==1)d.tilt+=.21f;
 if(scene.chapter==10&&scene.film){d.paw=1-scene.rise(.6f,.42f);d.sit=scene.rise(4.67f,.5f);d.bow=scene.rise(1.2f,.33f);}
 float bend=motion?motion->curve:turn.curve,trailBend=motion?motion->trail:turn.swing;
 float lead=motion?motion->lead:turn.lead;
 float crouch=stream?beat(u,6.91f,7.15f,7.24f,7.40f):0;
 float rear=stream?beat(u,7.04f,7.21f,7.3f,7.43f):0;
 float kick=stream?beat(u,7.77f,7.91f,8.15f,8.41f):0;
 float settle=stream?beat(u,8.25f,8.44f,8.52f,8.85f):0;
 float muzzle=stream?beat(u,7.57f,7.70f,7.73f,7.93f)+.55f*beat(u,8.43f,8.54f,8.59f,8.77f):0;
 float shiver=shake*sinf((u-12.77f)*34.f-5.3f*sq(u-13.08f));
 float grip=stream?beat(u,15.38f,15.73f,15.86f,16.14f):0;
 if(stream){
    d.lean+=-.19f*crouch-.24f*muzzle+.33f*kick+.10f*settle-.59f*grip;
    d.tilt+=.14f*shiver+.10f*beat(u,5.08f,5.37f,5.57f,5.82f);
    d.blink*=1-.94f*beat(u,7.49f,7.55f,7.69f,7.79f);
    d.ears+=.32f*leap-.26f*muzzle-.12f*settle+.22f*shiver;
    d.smile*=1-grip;
    d.wriggle=shiver;
 }else if(motion){
    d.lean+=.2f*beat(u,.06f,.19f,.32f,.48f)-.15f*beat(u,.79f,.89f,1.08f,1.24f);
    if(scene.beat==2)d.paw=.88f*beat(u,.10f,.42f,1.2f,1.56f);
 }
 const bool mantle=scene.chapter==4&&scene.beat==2;
 const float catchFront=mantle&&scene.film?beat(u,1.255f,1.38f,1.406f,1.568f):0;
 const float catchBack=mantle&&scene.film?beat(u,1.32f,1.445f,1.489f,1.68f):0;
 const float recoil=mantle&&scene.film?beat(u,1.345f,1.461f,1.492f,1.689f)-.36f*beat(u,1.50f,1.64f,1.69f,1.88f):0;
 const float gather=mantle&&!scene.film?beat(u,.01f,.103f,.14f,.29f):0;
 if(mantle){
    d.lean-=.14f*recoil+.06f*gather;
    d.ears+=.18f*(catchFront-recoil);
    float lifted=scene.film?1-scene.rise(.17f,1.17f):scene.rise(.11f,.61f);
    d.lean+=.115f*lifted*sinf(3.2f*u)+.18f*beat(u,.82f,1.21f,1.49f,1.84f);
    d.turn+=.35f*lifted*beat(u,1.1f,1.84f,2.4f,3.39f);
    d.tilt+=.044f*lifted*sinf(4.7f*u);
 }

 float bank=bend*(.034f+.097f*move);
 d.turn=clamp(d.turn*(motion?1:1-.82f*turn.brace)+lead,-.91f,.91f);
 d.tilt-=.041f*bend;
 d.lean+=.052f*turn.brace;
 float run=d.run,wave=move*sinf(stride);
 r.shadow(.29f*k,.117f*k);
 float bob=move*lerp1(-.009f*cosf(2*stride),.036f*cosf(stride+.58f),run)+swim*.019f*sinf(t*5.7f);
 float slope=clamp(floorAt(.13f,0)-floorAt(-.13f,0),-.116f,.116f)*(1-swim);
 float load=move*(.009f*cosf(2*stride-.63f)-.02f*run*sinf(stride-.47f));
 float chest=bob+.47f*slope-load-.062f*d.sniff-.064f*d.bow-.021f*d.sit+.016f*d.paw;
 chest-=.024f*turn.brace+.044f*land-.018f*leap;
 float hips=bob-.013f*turn.brace-.47f*slope-.119f*d.sit+.015f*d.bow;
 chest-=.037f*catchFront+.026f*gather;
 hips-=.022f*catchBack+.041f*gather;
 if(stream){
   chest+=-.042f*crouch+.031f*kick-.036f*settle-.108f*grip;
   hips+=-.049f*rear+.021f*leap-.015f*settle;
 }
 if(motion){
    // The spine absorbs the diagonal contacts instead of bobbing in phase.
    chest+=.011f*move*cosf(stride*2-.45f);
    hips-=.009f*move*cosf(stride*2+.23f);
 }
 V feet[5]{};
 for(int i=1;i<=4;i++){
   bool front=i<=2;int s=i%2?1:-1;
   float phase=pawPhase(stride,front?1:-1,s);
   const auto& step=turn.paw[i-1];
   float lift=front&&s<0?d.paw:0;
   float dx=step.x/k+(front?.045f*d.sniff+.064f*d.bow+.12f*lift:.082f*d.sit);
   float dz=step.z/k+floorAt(rigX[i-1]+dx,rigY[i-1]+step.y/k)+lift*(.13f+.021f*sinf(8*t));
   if(motion){
     auto pin=motion->delta[i-1]*(1.f/k);
     float paddle=swim*sinf(u*21.f+(front?0:1.9f)+s*1.57f);
     float reach=stream?(front?.059f:-.061f)*leap:0;
     float kickback=front?.043f*kick:-.071f*kick;
     // Hold each limb in body space from launch to splash. Extend
     // forelegs first, then let the hind feet recover under the pelvis.
     float air=stream?beat(u,front?7.12f:7.19f,front?7.24f:7.29f,
                                 front?7.52f:7.59f,front?7.81f:7.90f):0.f;
     // Keep a soft flexion at full extension. Only a swinging foot may
     // change its target, a planted toe remains in its support frame.
     bool support=motion->support&(1<<(i-1));
     if(!support&&abs(pin.x)>.134f)pin.x=copysignf(.134f+.036f*tanhf((abs(pin.x)-.134f)/.036f),pin.x);
     feet[i]={pin.x*(1-.85f*air)+reach+kickback+.085f*lift+.043f*paddle,
              pin.y+.018f*swim*s,
              pin.z*(1-air)+.036f*leap+.11f*lift+.032f*paddle};
     if(stream){
        const float suspension=max(air,swim);
        const float f=beat(u,7.23f,7.34f,7.43f,7.61f);
        V stroke{reach+(front?-.011f:-.028f)*f+kickback+.055f*paddle,
                 s*.014f*swim,(front?.036f:.062f)*f+.045f*swim+.039f*paddle};
        feet[i]=feet[i]+(stroke-feet[i])*suspension;
        if(front)feet[i].x+=.031f*grip;
        // The very shallow stream has a sloping bed. A paddle stroke
        // folds back at the bed rather than extending into gravel.
        if(u>7.06f&&u<8.64f){
           V pad=placed({rigX[i-1]+feet[i].x,rigY[i-1]+feet[i].y,feet[i].z});
           float floor=float(garden::walk({pad.x,pad.y}));
           float gap=(pad.z-floor)/k;
           if(gap<.012f)feet[i].z+=.012f*expf(min(0.f,(gap-.012f)/.012f))-gap;
        }
     }
   }else{
     feet[i]=V{dx,step.y/k,dz}*(1-swim)+V{.066f*cosf(phase),.025f*s,.083f+.051f*sinf(phase)}*swim;
   }
   if(scene.chapter==4&&scene.beat==2){
      float held=scene.film?1-scene.rise(.17f,1.17f):scene.rise(.11f,.61f);
      V fold={front?.039f:-.025f,.012f*s,(front?.065f:.095f)+.009f*sinf(t*5+i)};
      if(scene.film){
        float reach=scene.rise(front?1.06f:1.16f,front?.26f:.24f);
        V onShore=r.pos(pawX[i-1],pawY[i-1],0);
        float ground=float(garden::walk({onShore.x,onShore.y}));
        float dz=max(-.023f,(ground-onShore.z)/k);
        feet[i]=fold*(1-reach)+V{0,0,dz}*reach;
      }else feet[i]=feet[i]*(1-held)+fold*held;
   }
   if(motion){
     V world=placed({rigX[i-1]+feet[i].x,rigY[i-1]+feet[i].y,feet[i].z});
     int j=4*(i-1);contacts[j]=world.x;contacts[j+1]=world.y;contacts[j+2]=world.z;
     contacts[j+3]=((motion->support>>(i-1))&1)&&!lift&&!leap&&!kick&&!swim&&!grip&&!(stream&&u>7.12f&&u<7.9f);
   }
 }
 const float size=1.145f;
 V pivot{.141f,0,.269f};
 // Alternating loads pass from the wrists into the sternum. Suppress
 // secondary sway during suspension and the actual dive.
 float shift=0,stifle=0;
 if(motion){
    float landWeight=(1-swim)*(1-leap);
    shift=.008f*landWeight*(motion->weight[0]-motion->weight[1]+.62f*d.paw);
    stifle=.006f*landWeight*(motion->weight[2]-motion->weight[3]);
    chest-=.009f*landWeight*move*(motion->weight[0]+motion->weight[1]-.65f);
    hips-=.007f*landWeight*move*(motion->weight[2]+motion->weight[3]-.65f);
 }
 float neckLag=move*(.008f*sinf(2*stride-.68f)+run*.013f*cosf(stride-.55f));
 V neck{.018f*d.sniff-.011f*turn.brace,.56f*shift+.008f*d.wriggle+.039f*bend+.016f*lead,chest+neckLag-.018f*recoil-.025f*muzzle+.011f*kick-.035f*grip-.036f*d.bow-.07f*d.sniff};
 Spin y(d.turn),pitch(d.lean-.35f*d.sniff+.095f*d.sit+neckLag*4+.08f*swim),roll(d.tilt);
 auto head=[&](V p){return pivot+neck*(1/size)+y.yaw(pitch.pitch(roll.roll(p-pivot)));};
 V skull=head({.166f,0,.309f})*size;
 SampleSpan companion(1,placed(skull));
 if(motion){
   contacts[16]=atan2f(r.F.y,r.F.x);contacts[17]=d.turn;contacts[18]=trailBend;
   contacts[19]=chest*k;contacts[20]=hips*k;contacts[21]=skull.z*k;contacts[22]=stride;contacts[23]=move;
 }
 auto mouthPoint=head({.246f,0,.26f})*size;
 holdToy(placed(mouthPoint),atan2f(r.F.y,r.F.x)+d.turn);
 // The loose ears and tips of the curls settle after the water impact.
 float lag=stream?beat(u,7.54f,7.62f,7.7f,8.29f)*sinf((u-7.54f)*23.f)
               +.62f*beat(u,8.35f,8.45f,8.49f,8.93f)*sinf((u-8.35f)*26.f):0.f;
 // Separate response envelopes. Eyes arrive first, then muzzle, then pinnae.
 // Rotate around the skull landmark so gameplay focus and paws stay invariant.
 float glance=0,rollCue=0,nod=0,earDrag=0,earLift=0;
 if(stream){
    float notice=beat(u,11.64f,11.88f,12.15f,12.60f);
    float brace=beat(u,12.28f,12.58f,12.71f,12.91f);
    float release=beat(u,13.88f,14.14f,14.48f,14.98f);
    float look=beat(u,13.87f,13.99f,14.44f,14.72f);
    float phase=(u-12.77f)*34.f-5.3f*sq(u-13.08f);
    glance=.95f*notice-.72f*look;
    nod=.23f*notice-.24f*brace+.20f*release;
    rollCue=.26f*notice-.13f*brace+.27f*release+.17f*shake*sinf(phase+.82f);
    earDrag=.059f*shake*sinf(phase-1.42f)+.014f*release*sinf((u-13.86f)*18.f);
    earLift=.025f*notice-.021f*brace+.022f*release+.039f*shake*sq(cosf(phase-.94f));
    d.blink*=1-.96f*beat(u,12.46f,12.54f,12.58f,12.72f);
    d.smile*=1-.88f*brace;
 }else if(!portraitMode){
    const float clock=fmodf(t,9.2f);
    float perk=beat(clock,.02f,.22f,.52f,.95f)-.86f*beat(clock,5.12f,5.40f,5.85f,6.53f);
    glance=curious*(perk+.41f*beat(clock,2.1f,2.23f,2.45f,2.76f));
    rollCue=curious*.12f*ask;
    nod=curious*(.08f*perk+.025f*sinf(t*3.f));
    earLift=.016f*curious*perk+.011f*move*cosf(stride*2-.92f);
    earDrag=.012f*move*sinf(stride*2-1.21f)-.012f*turn.brace;
    d.blink*=1-.93f*curious*beat(clock,1.19f,1.26f,1.29f,1.40f);
 }
 Spin follow(rollCue),nodder(nod);
 const float breath=.0035f*d.breath+.0021f*sinf(t*3.35f-.52f);
 float wag=.023f*shiver+.059f*sinf(d.wiggle)*(.55f+.4f*d.joy+.25f*move);
 if(soleProbe)for(int j=0;j<4;j++)soles[5*j+2]=1e6f;
 show(2,r,[&](const Sample& a,V& p,V& n){
   int part=a.part;
   float front=smooth((p.x+.12f)/.236f);
   float shoulder=lerp1(hips,chest,front);
   V body=p*size+V{0,.008f*wave+front*.014f*d.wriggle,shoulder};
   // Curved centreline, tangent yaw and lateral weight transfer. Feet stay
   // in the support frame instead of inheriting this rotation.
   float axial=clamp(body.x/.14f,-1.3f,1.3f);
   float twist=axial*(axial>0?.19f*bend:.14f*trailBend);
   body.y+=.5f*twist*body.x+bank*(body.z-.091f)+.005f*bend;
   body.y+=lerp1(stifle,shift,front);
   body.x-=twist*p.y*size;
   body.z-=bank*p.y*size;
   if(stream){
      float wave=shake*sinf((u-12.77f)*34.f-5.3f*sq(u-13.08f)+(p.x-.13f)*7.4f);
      body.y+=.043f*wave*smooth(p.z/.18f);
      body.z+=p.y*.23f*wave;
   }
   if(part<=5){
    float w=part>=1&&part<=4?smooth((p.z-.025f)/.167f):1.f;
    n=n+V{-twist*n.y,twist*n.x+bank*n.z,-bank*n.y}*w;
   }
   if(part==0){
    float bib=smooth((p.x-.038f)/.123f)*smooth((.25f-p.z)/.103f);
    body.z+=bib*(.004f*sinf(t*3.4f)+.6f*neckLag);
    body.x+=bib*(.005f*d.breath+.33f*load);
    float ribs=smooth((p.z-.08f)/.08f)*smooth((.284f-p.z)/.06f);
    body.y+=p.y*ribs*breath*12.f;
    body.z+=ribs*(breath+shift*p.y*5.2f);
    float collar=smooth((p.z-.172f)/.09f)*front;
    p=body+(head(p)*size-body)*(.52f*collar);
   }else if(part<=4){
    float w=1-smooth((p.z-.025f)/.167f);
    V foot=p*size+feet[part];
    if(motion){
      // Rotate the plantar patch relative to the body while the foot is
      // planted. Evaluate the foot directly at full weight: mixing from the
      // shoulder caused rounding noise across coplanar vertices.
      const float swivel=motion->swivel[part-1]*(1-swim)*(1-leap);
      const float dx=p.x*size-rigX[part-1],dy=p.y*size-rigY[part-1];
      float cr=cosf(swivel),sr=sinf(swivel);
      foot.x+=(cr-1)*dx-sr*dy;
      foot.y+=sr*dx+(cr-1)*dy;
      V normal{n.x*cr-n.y*sr,n.x*sr+n.y*cr,n.z};
      n=n+(normal-n)*w;
      float flex=4*w*(1-w);
      float bend=(part<=2?-1:1)*flex*(.19f*max(0.f,feet[part].z)+.007f*motion->weight[part-1]);
      body.x+=bend;
      p=foot+(body-foot)*(1-w);
    }else p=body+(foot-body)*w;
    p.x+=(part<=2?-1:1)*w*(1-w)*feet[part].z*.71f;
   }else if(part==5){
    float tip=smooth((p.z-.21f)/.095f);
    p=body;p.y+=(wag+.041f*trailBend)*tip;
    p.y-=.017f*cosf(d.wiggle)*tip*tip;
    p.z+=.011f*tip*sq(sinf(d.wiggle));
   }else{
    if(part==7){
       float edge=smooth((.345f-p.z)/.14f),side=p.y>=0?1.f:-1.f;
       float drag=earDrag*edge*edge;
       p.y+=drag+side*edge*earLift*.48f;
       p.x-=edge*(.47f*earLift+.24f*side*drag);
       p.z+=edge*(earLift*(1.f+.29f*side)+.47f*side*drag);
    }
    if(part==7&&mantle){
       float edge=smooth((.34f-p.z)/.119f);
       p.x+=edge*.012f*catchBack;
       p.z-=edge*.023f*recoil;
    }
    if(part==7&&motion){
       float edge=smooth((.34f-p.z)/.119f);
       p.x-=edge*(.031f*leap-.017f*land+.016f*move+.011f*settle);
       p.y+=edge*(.034f*shake*sinf(32*u-.73f)-.023f*lead);
       p.z+=edge*(.019f*(land-.65f*muzzle-.55f*rear)-.012f*lag);
    }
    if(part==7){float tip=smooth((.323f-p.z)/.107f);p.y-=tip*(.030f*bend+.033f*(lead-trailBend));p.z+=tip*(.012f*wave+.024f*d.ears);p.y+=p.y*tip*(.15f*run+.21f*d.ears+.12f*d.wriggle);}
    if(part!=8&&a.mat!=13&&p.x>.172f){
      float a=sat(1-sq((abs(p.y)-.0245f)/.019f)-sq((p.z-.308f)/.020f))*smooth((p.x-.173f)/.021f);
      p.x-=a*.013f;
      p.z+=copysignf(.0039f*a,p.z-.308f);
    }
    if(part==8){
      if(a.mat==11||a.mat==12){p.y+=.00091f*curious*ask+.00153f*glance;p.x+=.0023f;}
      p.z=.308f+(p.z-.308f)*(.10f+.90f*d.blink);
    }
    if(a.mat==12){p.x+=.0006f;p.z+=.0006f;}
    if(a.mat==16)p.z+=.0024f*ask*curious*(p.y>0?1.f:-.53f);
    if(a.mat==14){p.x+=.017f*d.smile;p.z-=.004f*d.smile;}
    if(stream&&part==9&&u>14.86f&&u<15.61f){
      float reach=smooth((p.x-.173f)/.073f)*beat(u,14.86f,14.98f,15.43f,15.61f);
      p.x+=.021f*reach;p.z+=.011f*reach*sinf(31*u);
    }
    if(part==9)p.z-=smooth((p.x-.145f)/.08f)*.021f*d.smile;
    p=head(p)*size;n=y.yaw(pitch.pitch(roll.roll(n)));
    p=skull+follow.roll(nodder.pitch(p-skull));n=follow.roll(nodder.pitch(n));
   }
   p=p*k;
 },motion!=nullptr||mantle);
}
}
