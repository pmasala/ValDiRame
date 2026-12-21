#pragma once
#include "Raster.h"

namespace valley {
float moveAmount[2],heading[2];
// Update at simulation rate so that contact, pose and footsteps agree even
// when a display frame spans several simulation steps.
void advancePose(const rame::Ford& world,float dt){
    for(int i=0;i<2;++i){
        float v=sat(float(partner.speed[i].length())/(i?1.18f:1.55f));
        moveAmount[i]=lerp1(moveAmount[i],v,1-expf(-dt*14));
        float a=world.bodies[i].yaw-heading[i];
        heading[i]+=atan2f(sinf(a),cosf(a))*(1-expf(-dt*15));
    }
}
struct Step { float reach,rise,roll; };
// Linear stance cancels forward motion. A short heel-to-toe roll joins the
// planted part of the stride to the swing, with no position discontinuity.
Step plant(float angle,float length,float stance,float lift){
    float p=angle/TwoPi;p-=floorf(p);
    float half=.5f*length*stance;
    if(p<stance)return {half-p*length,0,.27f*smooth((p/stance-.7f)/.3f)};
    float u=(p-stance)/(1-stance),arc=sinf(Pi*u);
    float reach=2*smooth(u)-1-.23f*sinf(TwoPi*u)*sq(1-2*u);
    return {half*reach,lift*arc*arc*(1.3f-.64f*u),
            .27f*(1-smooth(u))+.41f*sinf(TwoPi*u)};
}
Step humanStep(float phase,float run){
    return plant(phase,partner.cycle(0),.518f/(1+1.29f*run),.157f+.189f*run);
}
float pawPhase(float stride,int a,int s){
    // Lateral walk -> diagonal trot -> hind pair, fore pair, suspension.
    float offset=(a*s<0?Pi:0)+(a<0?1.17f*(1-partner.trot):0);
    float gallop=(a>0?-2.68f:0)+(s<0?-.81f:0);
    float gap=gallop-offset;
    return stride+offset+atan2f(sinf(gap),cosf(gap))*partner.run[1];
}
Step dogStep(float phase,float run){
    return plant(phase,partner.cycle(1),(.518f-.116f*partner.trot)/(1+run),.117f+.147f*run);
}
}
