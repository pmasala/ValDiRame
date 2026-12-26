#pragma once
#include "Performance.h"
namespace engine3d::studio {
// Strand / ribbon / sheet in a common tangent frame. The outer rails
// share the guide at all levels. Only internal coverage and relief vary.
struct Guide {
    V centre,span,ridge;
    float detail,opacity;
    int rails;
};
inline Guide groom(V point,V halfWidth,V normal,V flow,float t,float widthPixels,
                   float phase,float moisture,float amplitude){
    float u=sat(t),wet=sat(moisture);
    float strand=smooth((widthPixels-1.25f)/2.5f);
    float ribbon=smooth((widthPixels-.20f)/1.05f);
    float curl=std::sin(phase+u*5.8f)*u*(1-wet*.84f);
    float flex=u*u*(3-2*u);
    V c=point+(normal*curl+flow*flex-V{0,0,wet*flex*1.35f})*amplitude;
    V half=halfWidth*(1-.27f*flex*wet);
    V peak=c+normal*(length3(half)*(.18f+.43f*strand)*ribbon);
    return {c,half,peak,strand,std::min(1.f,std::max(.0f,widthPixels)*1.5f),
            widthPixels<.2f?1:widthPixels<1.25f?2:3};
}
enum class Material{skin,cloth,wood,water,hair};
struct Environment{
    V zenith{.42f,.54f,.72f},ground{.45f,.28f,.16f},sun{1,.85f,.67f};
};
inline V mul(V a,V b){return {a.x*b.x,a.y*b.y,a.z*b.z};}
inline V irradiance(Environment e,float up){
    float h=sat(.5f+.5f*up);
    return e.ground*(1-h)+e.zenith*h;
}
inline V shade(Material kind,Environment e,V base,portrait::Light l,float ao=1,float wet=0){
    float scatter=0,rough=.55f,spec=.13f;
    switch(kind){
      case Material::skin:scatter=.38f;rough=.5f;spec=.056f;break;
      case Material::cloth:scatter=.11f;rough=.85f;spec=.038f;break;
      case Material::wood:rough=.57f;spec=.11f;break;
      case Material::water:rough=.12f;spec=.6f;break;
      case Material::hair:scatter=.18f;rough=.44f;spec=.19f;break;
    }
    float damp=sat(wet);
    rough*=1-.56f*damp;spec+=.17f*damp;
    float wrap=sat((l.key+scatter)/(1+scatter));
    float edge=sq(1-sat(l.view));
    float h2=sq(sat(l.halfway)),r2=sq(rough);
    float gloss=sq(r2/(1-h2+r2));
    V bounce=irradiance(e,l.sky);
    V light=bounce*(.72f*sat(ao))+e.sun*(.10f+.73f*wrap);
    V c=mul(base,light)*(1-.19f*damp);
    c=c+e.sun*(gloss*spec*wrap)+bounce*(edge*(.1f+.12f*rough));
    if(kind==Material::skin)c=c+V{.11f,.039f,.022f}*((1-wrap)*edge);
    if(kind==Material::water)c=c*(1-.64f*edge)+e.zenith*(.14f+.61f*edge);
    return c;
}
struct Impact {
    unsigned lane,serial,surface;double seconds;
    V position,normal;
    float strength;
};
// Invoke from the simulation, not the draw passes. Feed the same immutable
// event to all sinks. One state per independent limb and simulation instance.
struct Contact {
    bool down=false;
    unsigned serial=0;
    template<class... Sinks>
    bool update(bool support,unsigned limb,unsigned material,double seconds,
                V point,V normal,float impulse,Sinks&&... sinks){
        bool start=!down&&support;
        down=support;
        if(!start)return false;
        const Impact hit{limb,++serial,material,seconds,point,unit(normal),std::max(.0f,impulse)};
        (sinks(hit),...);
        return true;
    }
};
}
