#pragma once
#include "Acting.h"
#include "Portrait.h"
#include "Geometry.h"
namespace engine3d::studio {
struct Stimulus {int id,priority; float yaw,pitch,hold;};
struct Gaze {
    int id=-1,priority=-1;
    float time=0,remaining=0,az=0,el=0;
    acting::Spring eyes[2],head[2],chest;
    bool offer(Stimulus s){
        if(s.id<0||(s.priority<priority&&remaining>0))return false;
        if(s.id!=id)time=0;
        id=s.id;priority=s.priority;remaining=std::max(.001f,s.hold);
        az=std::clamp(s.yaw,-1.45f,1.45f);el=std::clamp(s.pitch,-.85f,.85f);
        return true;
    }
    void advance(float dt){
        if(!(dt>0))return;
        if(dt>=remaining&&id!=-1){
            float tail=dt-remaining;
            run(remaining);id=priority=-1;remaining=time=az=el=0;
            run(tail);
        }else {remaining=std::max(0.f,remaining-dt);run(dt);}
    }
    void run(float dt){
        auto late=[=](float start){return std::clamp(time+dt-start,0.f,dt);};
        for(int i=0;i<2;++i){
            float angle=i?el:az;
            head[i].advance(angle*.72f,late(.102f),3.35f,.92f);
            eyes[i].advance(std::clamp(angle-head[i].value,-.46f,.46f),dt,10,.94f);
        }
        chest.advance(az*.22f,late(.22f),2.18f,.98f);
        time+=dt;
    }
};
// Mask values are local to the rig. The host chooses the basis axes and
// which vertices share a lid, brow, or muscle attachment.
struct Zones {float lid,iris,brow,cheek,lip;};
struct FaceMap {V ocular,lid,arch,cheek,lip;};
struct Corrective {V delta;float irisCoverage;};
inline Corrective correct(FaceMap m,Zones z,acting::Weights w,float sight){
    float open=1-sat(w.closure);
    float cover=smooth((open-.06f)/.34f);
    V d=m.ocular*(z.iris*open*sight)+m.lid*(z.lid*w.closure)+m.arch*(z.brow*w.brow)
       +m.cheek*(z.cheek*w.cheek)+m.lip*(z.lip*(w.smile+.6f*w.laugh));
    return {d,1-sat(z.iris)*(1-cover)};
}
enum class Inspect{albedo,normal,weights};
inline V diagnostic(Inspect pass,V base,V n,Zones z){
    if(pass==Inspect::normal)return n*.5f+V{.5f,.5f,.5f};
    if(pass==Inspect::weights)return {sat(z.lip+z.iris),sat(z.cheek+z.lid),sat(z.brow+z.iris)};
    return base;
}
inline float length3(V v){return std::sqrt(dot(v,v));}
inline V unit(V v,V fallback={0,0,1}){float d=length3(v);return d>.00001f?v*(1/d):fallback;}
struct Limb {V hinge,foot;float error;};
// Two rigid segments with a pole vector. Report the unreachable remainder.
inline Limb reach(V hip,V toe,V pole,float a,float b){
    a=std::max(.0001f,a);b=std::max(.0001f,b);
    V dir=unit(toe-hip,{0,0,-1});
    float d=std::clamp(length3(toe-hip),std::abs(a-b)+.00001f,a+b-.00001f);
    V x=std::abs(dir.x)<.8f?V{1,0,0}:V{0,1,0};
    V up=unit(pole-dir*dot(pole,dir),unit(x-dir*dot(x,dir)));
    float q=.5f*(d+(a*a-b*b)/d);
    return {hip+dir*q+up*std::sqrt(std::max(0.f,a*a-q*q)),hip+dir*d,length3(toe-(hip+dir*d))};
}
struct Support {
    bool locked=false;V anchor{},release{};
    // Coordinates in the local support frame, so platforms can move.
    V update(V target,bool down,float dt){
        if(down&&!locked)anchor=target;
        if(!down&&locked)release=anchor-target;
        locked=down;
        if(down)return anchor;
        release=release*std::exp(-std::max(dt,0.f)*32);
        return target+release;
    }
};
struct Balance {
    acting::Spring response;
    V offsets(float front,float rear,float dt){
        response.advance(std::clamp(front-rear,-.15f,.15f),dt,3.8f,.86f);
        float q=response.value;
        return {-.32f*q,.55f*q,.66f*q-.009f*response.velocity};
    }
};
}
