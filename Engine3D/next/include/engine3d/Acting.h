#pragma once
#include <cmath>
#include <algorithm>
namespace engine3d::acting {
inline float bound(float x){return std::clamp(x,0.f,1.f);}
inline float s(float t){t=bound(t);return t*t*(3-2*t);}
inline float envelope(float time,float a,float b,float c,float d){
 return s((time-a)/std::max(.0001f,b-a))*(1-s((time-c)/std::max(.0001f,d-c)));
}
// Time since a semantic event in seconds. No camera, absolute world time,
// or sampling cadence is assumed. The host chooses the target direction.
struct Attention {float eyes,head,tilt,blink,alert,relax;};
inline Attention orient(float time,float direction,float strength=1.f){
 const float a=bound(strength),f=std::clamp(direction,-1.f,1.f)*a;
 const float eyes=envelope(time,.00f,.092f,1.03f,1.32f);
 const float head=envelope(time,.11f,.48f,1.21f,1.76f);
 const float ear=envelope(time,.064f,.203f,.34f,.78f);
 const float blink=envelope(time,1.035f,1.11f,1.133f,1.255f);
 return {f*(eyes-.39f*head),f*head,f*envelope(time,.23f,.65f,.91f,1.55f),
         a*blink,a*ear,a*envelope(time,.42f,.93f,1.47f,2.13f)};
}
// The lower face remains independent from the lid closure. Existing
// shape deltas retain their units and are never applied twice.
struct Weights {float smile,listen,laugh,closure,brow,cheek;};
inline Weights mix(float smile,float listen,float laugh,float blink,Attention cue,float side){
 const float interest=bound(listen+.31f*cue.alert);
 const float delight=bound(laugh+.16f*cue.relax);
 const float grin=bound(smile+.27f*cue.relax);
 const float scale=1.f/std::max(1.f,interest+delight+grin);
 const float lift=bound(.51f*interest+.38f*cue.alert+.13f*grin+.21f*delight);
 const float asym=std::clamp(side,-1.f,1.f)*cue.tilt;
 return {grin*scale,interest*scale,delight*scale,
         1-(1-bound(blink))*(1-bound(cue.blink)),
         bound(lift*(1+.29f*asym)),bound(grin*.27f+delight*.68f+cue.relax*.14f)};
}
struct Spring {
 float value=0,velocity=0;
 void reset(float x=0){value=x;velocity=0;}
 // Exact underdamped or critical solution over a held target.
 void advance(float target,float dt,float hz,float damping){
   if(!(dt>0&&hz>0))return;
   const float omega=6.283185307f*hz;
   const float r=std::clamp(damping,.05f,1.f)*omega;
   const float q=std::sqrt(std::max(0.f,omega*omega-r*r));
   const float fade=std::exp(-r*dt),cs=std::cos(q*dt);
   const float sn=q<.0001f?dt:std::sin(q*dt)/q;
   const float x=value-target,initial=velocity;
   value=target+fade*(x*cs+(initial+r*x)*sn);
   velocity=fade*(initial*cs-(r*initial+omega*omega*x)*sn);
 }
};
// Analytic response to a finite impulse. Stateless for scrubbing a clip.
inline float follow(float time,float hz,float decay,float velocity,float rootWeight){
 if(time<=0||hz<=0)return 0;
 const float w=6.283185307f*hz;
 return bound(rootWeight)*std::exp(-std::max(.0f,decay)*time)*velocity*std::sin(w*time)/w;
}
}
