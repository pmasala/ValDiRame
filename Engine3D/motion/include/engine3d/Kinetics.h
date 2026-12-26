#pragma once
#include "Geometry.h"
#include "Acting.h"
namespace engine3d::motion {
// 77. Integrate a smoothed trapezoidal speed profile. The end conditions
// on velocity AND acceleration are zero. Flight duration is in seconds.
inline float cruise(float u,float edge){
    u=sat(u);edge=std::clamp(edge,.045f,.48f);
    float x=std::min(u,1-u);
    float t=x/edge;
    float area=x<edge?x*t*t*(1-.5f*t):x-.5f*edge;
    float q=area/(1-edge);
    return u>.5f?1-q:q;
}
struct Swing {float forward,height,angle;};
inline Swing transfer(float phase,float now,float departure,float arrival,float span,float clearance){
    float duration=arrival-departure;
    float timed=duration>1e-4f?sat((now-departure)/duration):sat(phase);
    float sprint=smooth((span-.19f)/.46f)*smooth((.54f-duration)/.26f);
    float f=lerp1(sat(phase),timed,.90f*sprint);
    float y=4*f*(1-f);
    float x=cruise(f,lerp1(.40f,.115f,sprint));
    return {x,clearance*y*y*(1.17f-.34f*f),(.28f+.17f*sprint)*y*y*(2*f-1)};
}
// A slow step may still be returning to its rig rest position while the
// next world-space pin approaches. Give the pin priority before contact.
// Rest holds and end-of-clip settles have no scheduled touchdown.
inline float restBlend(float rest,float now,float departure,float arrival){
    float duration=arrival-departure;
    float window=std::min(.135f,.32f*duration);
    if(window<=.0001f||rest<=0)return sat(rest);
    float gate=smooth((duration-.32f)/.15f);
    float release=smooth((arrival-now)/window);
    return sat(rest)*(1-gate*(1-release));
}
// 78. Local ground gradient in rig space, with a bounded slope and
// independent toe rollover. Gain vanishes at the ankle seam.
struct Sole {
    V grade{};
    float pitch=0;
    template<class Floor>
    static Sole fit(V world,V forward,V side,float radius,Floor height,float pressure,float roll){
        const float h=std::max(radius,.002f);
        auto slope=[&](V a){
            float g=(height(world+a*h)-height(world-a*h))/(2*h);
            return std::clamp(g,-.54f,.54f)*sat(pressure);
        };
        return {{slope(forward),slope(side),0},std::clamp(roll,-.16f,.16f)};
    }
    float lift(float dx,float dy,float weight,float limit)const{
        return sat(weight)*std::clamp((grade.x+pitch)*dx+grade.y*dy,-limit,limit);
    }
};
// 79. Delayed vertebral and distal response. All lengths are metres.
// Seek/re-entry is explicit so a new shot never inherits stored energy.
struct Secondary {
    acting::Spring sternum,pelvis,chin,tip,lateral;
    bool warm=false;
    struct Result {float front,back,throat,drop,sweep;};
    Result solve(float front,float back,float yaw,float dt,bool cut=false){
        if(!warm||cut||dt>.16f){
            sternum.reset(front);pelvis.reset(back);chin.reset(front);
            tip.reset(front);lateral.reset(yaw);warm=true;
        }
        dt=std::clamp(dt,0.f,.1f);
        sternum.advance(front,dt,5.25f,.89f);
        pelvis.advance(back,dt,5.7f,.92f);
        chin.advance(sternum.value,dt,4.4f,.82f);
        tip.advance(chin.value,dt,3.8f,.59f);
        lateral.advance(yaw,dt,3.05f,.69f);
        auto bound=[](float x,float a){return std::clamp(x,-a,a);};
        float chest=front+bound((sternum.value-front)*.56f,.024f);
        return {chest,back+bound((pelvis.value-back)*.41f,.016f),
                bound(.48f*(chin.value-chest),.017f),
                bound(.59f*(tip.value-chest),.024f),
                bound((lateral.value-yaw)*.046f,.024f)};
    }
};
// 80. Local orientation offset. A transition starts from the evaluated pose,
// not from the previous target. Skin and intent remain separate.
struct Look {float eye=0,pitch=0,turn=0,tip=0,shoulder=0,arch=0,lid=0;};
struct Attention {
    Look start{},pose{};
    float age=0;
    int event=-1;
    Look track(int id,float azimuth,float elevation,float urgency,float dt){
        if(id!=event){event=id;age=0;start=pose;}
        age+=std::clamp(dt,0.f,.15f);
        float speed=lerp1(.79f,1.3f,sat(urgency)),t=age*speed;
        float az=std::clamp(azimuth,-1.15f,1.15f),el=std::clamp(elevation,-.68f,.65f);
        float turn=smooth((t-.085f)/.294f);
        float cue=acting::envelope(t,.031f,.18f,.31f,.68f);
        auto chase=[&](float base,float target,float delay,float duration){
            return lerp1(base,target,smooth((t-delay)/duration));
        };
        pose.eye=chase(start.eye,std::clamp(az*(1-.68f*turn),-.38f,.38f),0,.085f);
        pose.pitch=chase(start.pitch,el*(1-.7f*turn),0,.096f);
        pose.turn=chase(start.turn,az*.68f,.085f,.294f);
        pose.tip=chase(start.tip,-.15f*az,.132f,.245f);
        pose.shoulder=chase(start.shoulder,.18f*az,.208f,.325f);
        pose.arch=chase(start.arch,cue*sat(urgency),.01f,.08f);
        pose.lid=chase(start.lid,sat(-el*.33f+.12f*cue),0,.075f);
        return pose;
    }
};
}
