#pragma once
// Each strip in the authored coat is a sequence of left/right pairs.
// Keep those roots in the animated surface. Raise a third rail through
// each strip and grow a smaller, offset curl over the sparse body regions.
namespace locks {
constexpr float coatScale=trail::MirtillaScale;
struct Row { Point3 l,m,r; };
inline V guide[61000];
#include "Imbibizione.h"
inline float moisture(){
  if(scene.chapter==3&&scene.film)return scene.time>7.48f?1.f:0.f;
  return scene.chapter==4?max(.30f,float(partner.wet)):sat(partner.wet);
}
inline CoatPatch fibre(const Sample& a,float exposure){
 return patch(a.p[0]*.00005f,a.p[1]*.00005f,a.p[2]*.00005f,a.part,
              exposure,scene.chapter==3&&scene.film,scene.time);
}
inline V runoff(V n,V forward,V side,const CoatPatch& wet,int part){
 V across=part>=6?forward*.72f+side*.81f:forward+side*.53f;
 V down=V{0,0,-1}+n*n.z;
 float length=part==7?.015f:part==6?.008f:.011f;
 V gather=(across-n*dot(n,across))*(-.0046f*wet.gather);
 V flick=side*wet.lag;
 return (down*(length*(.77f+.5f*wet.band))+gather+flick)*(wet.water*coatScale);
}
// Secondary passes retain the two edges of every lock at their exact
// animated coordinates. Omit only the raised colour rail inside the strip.
// Runs are tagged by the authoring operation, never inferred from topology.
struct RailRun { int from,to; };
inline RailRun runs[8192];
inline int runCount=0;
inline bool tooMany=false;
inline void join(const Row& a,const Row& b){
  int from=actorCount;
  face(a.l,a.m,b.l);face(a.m,b.m,b.l);
  face(a.m,a.r,b.m);face(a.r,b.r,b.m);
  if(!shareActor||actorCount!=from+12)return;
  if(runCount&&runs[runCount-1].to==from)runs[runCount-1].to=actorCount;
  else if(runCount<8192)runs[runCount++]={from,actorCount};
  else tooMany=true;
}
inline void emitLock(const Sample& sample,int first,int count,float exposure,float reach,V forward,V side){
  const CoatPatch wet=fibre(sample,exposure);
  float damp=wet.water;
  const int part=sample.part;
  const bool limb=part>=1&&part<=4, body=part<=5;
  float gain=body?1.f:part==7?.77f:part==9?.22f:.48f;
  if(limb)gain*=smooth((sample.p[2]*.00005f-.026f)/.056f);
  // Respect the opening at the eyes and the short bridge of the nose.
  if(part==6&&sample.p[0]>3260&&sample.p[2]<6720)gain*=.18f;
  float seed=noise(first,part+55),curl=noise(first,37);
  float touch=reach*gain;
  float soft=1-(.64f-.21f*wet.band)*damp;
  float jitter=.7f+.51f*seed;
  float phase=seed*TwoPi;
  float shake=scene.chapter==3&&scene.film?beat(scene.time,12.77f,12.97f,13.69f,14.12f):0;
  float swing=sin(t*3.1f+phase)*.00113f+shake*.0044f*sin(scene.time*32.f+phase);
  float pile=part==7?.72f:part==6?.86f:1.f;
  float grain=seed*.64f+.36f*curl;
  float transmission=day*sat(.5f-dot(cam.forward,sun)*.48f);
  V base=(cache[first].p+cache[first+1].p)*.5f;
  V rootN=unit3(guide[first]+guide[first+1]);
  V axis=unit3(cache[first+1].p-cache[first].p);
  V tangent=unit3(cross3(rootN,axis));
  V hang=runoff(rootN,forward,side,wet,part);
  float wetReach=touch*smooth((sample.p[2]*.00005f-.030f)/.040f);
  float sheen=sq(sat(dot(rootN,unit3(sun-cam.forward))));
  int loops=body&&gain>.02f&&part!=5&&(limb||sample.p[0]<1700)?2:1;
  for(int branch=0;branch<loops;++branch){
    Row rows[6];
    for(int k=0;k<count;k++){
      int j=first+2*k;
      const auto& l=cache[j];const auto& r=cache[j+1];
      float u=float(k)/float(count-1),arc=4*u*(1-u);
      V n=unit3(guide[j]+guide[j+1]);
      V p=(l.p+r.p)*.5f;
      V w=(r.p-l.p)*.5f;
      float radius=sqrtf(dot(w,w));
      float spiral=phase+u*(4.5f+2.9f*curl);
      float bend=sinf(spiral);
      if(branch){
        // A second asymmetric hook, rooted on the same local skin patch.
        float a=(seed>.5f?1.f:-1.f)*(.0038f+.0024f*curl);
        p=base+(p-base)*.74f+axis*(coatScale*a*(.73f+.26f*arc))+
            tangent*((.006f*arc+.003f*u)*jitter*coatScale);
        p=p+rootN*((.0072f*arc-.0027f)*soft*jitter*coatScale);
        w=(axis*(.78f-.46f*u)+tangent*(.28f+.47f*bend))*(.0037f*coatScale*(1-u*u));
        radius=.0034f*coatScale*(1-u*u);
      }
      float lift=coatScale*touch*soft*jitter*(.0034f*arc+.0016f*u);
      p=p+n*lift+axis*(coatScale*touch*(.0031f*bend*arc*soft+swing*u));
      p.z-=coatScale*touch*u*(.0011f+.0033f*damp);
      // Taper only the free end. Keep the wide roots to cover the skin.
      w=w*(1+touch*(body?.79f:.36f)-.36f*damp)*(1.f-.42f*u*u);
      p=p+tangent*(.0028f*touch*soft*bend*u*coatScale);
      float ridge=radius*(.6f+touch*.69f)*soft;
      if(damp>0.f){
        float tail=u*(.46f+.54f*u);
        p=p+hang*(tail*wetReach);
        // Keep roots broad, draw only the tips of the curl together.
        w=w*(1.f+damp*(.18f+.3f*wet.band-.76f*tail));
        ridge*=1.f+.77f*damp*wet.band;
      }
      V crest=p+n*ridge+w*(.23f*bend);
      Color pigment=mix(l.col,r.col,.43f);
      float gloss=sq(sat(dot(n,sun)*.66f+.34f));
      float strand=(.78f+.36f*grain+.047f*bend)*pile*(.87f+.21f*u);
      Color mid=pigment*(strand*(1.02f+.13f*arc-.1f*damp))+
         Color(19,14,9)*((.33f+.67f*gloss)*(.45f+arc)*day);
      float grazing=sq(1-sat(-dot(cam.forward,n)));
      mid=mid+Color(60,43,20)*((.13f+transmission)*grazing*arc*(.55f+grain)*soft);
      if(damp>0.f){
        mid=mid+Color(33,38,47)*(damp*sheen*arc);
        float ridgeLight=sq(sat(.48f+.52f*bend));
        float highlight=(.22f+.78f*wet.band)*(.24f+.76f*sheen);
        mid=mid*(1.f+.14f*damp*wet.band)+Color(68,86,103)*
          (day*damp*highlight*(.18f+.82f*ridgeLight)*arc);
      }
      rows[k]={{p-w,mix(l.col,pigment,.6f)*(.90f*strand),1,-1},
               {crest,mid,1,-1},
               {p+w,mix(r.col,pigment,.52f)*(.81f*strand),1,-1}};
      if(k)join(rows[k-1],rows[k]);
    }
  }
}

// On the flanks, guide density in the original pack drops by an order of
// magnitude. Skin vertices supply permanent roots independent of the lens.
inline void undercoat(int i,V forward,V side,const Sample& sample,float exposure,float reach){
  const CoatPatch wet=fibre(sample,exposure);
  float wetness=wet.water;
  V n=unit3(guide[i]);
  V x=unit3(cross3(n,forward+side*.37f));
  V y=cross3(n,x);
  float seed=noise(i,61),other=noise(i,83);
  float theta=seed*TwoPi;
  V a=x*cosf(theta)+y*sinf(theta),b=cross3(n,a);
  float depth=(.0068f+.0077f*other)*(1-.55f*wetness)*reach;
  V hang=runoff(n,forward,side,wet,0);
  Color base=cache[i].col;
  Row rows[5];
  for(int j=0;j<5;j++){
    float u=.25f*j,arc=4*u*(1-u),phase=4.2f*u;
    V around=a*cosf(phase)+b*sinf(phase);
    V p=cache[i].p+(around-a)*(.0054f*reach*coatScale)+n*((depth*(arc+.21f*u)-.0018f)*coatScale);
    p.z-=coatScale*.0038f*u*(.66f+wetness);
    float width=coatScale*(.0035f+.0017f*seed)*(.45f+.55f*reach)*(1-.37f*wetness)*(1-u*u);
    if(wetness>0){
      p=p+hang*(u*reach);
      width*=1+wetness*(.3f*wet.band-.64f*u);
    }
    Color shade=base*(.71f+.18f*seed+.13f*arc);
    if(wetness>0)shade=shade*(1.f+.18f*wetness*wet.band);
    rows[j]={{p-around*width,shade*.95f,1,-1},
             {p+n*(width*.52f),shade*1.17f+Color(9,6,3)*arc,1,-1},
             {p+around*width,shade*.84f,1,-1}};
    if(j)join(rows[j-1],rows[j]);
  }
}
}
