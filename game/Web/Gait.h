#pragma once
#include "Raster.h"

namespace valley {
float moveAmount[2],heading[2];
// Update at simulation rate so that contact, pose and footsteps agree even
// when a display frame spans several simulation steps.
void pivotSteps(rame::Ford&,float,float);
void advancePose(rame::Ford& world,float dt){
    if(dt<=0)return;
    const float was=heading[1];
    for(int i=0;i<2;++i){
        float v=sat(float(partner.speed[i].length())/(i?1.18f:1.55f));
        moveAmount[i]=lerp1(moveAmount[i],v,1-expf(-dt*14));
        float a=world.bodies[i].yaw-heading[i];
        float da=atan2f(sinf(a),cosf(a));
        if(i&&trail::chosenDog==0)
            heading[i]+=clamp(da*(1-expf(-dt*31)),-10.f*dt,10.f*dt);
        else heading[i]+=da*(1-expf(-dt*15));
    }
    if(trail::chosenDog==0)pivotSteps(world,heading[1]-was,dt);
    const auto& dog=world.bodies[1];
    auto to=world.bodies[0].xy-dog.xy;
    float turn=dog.yaw-heading[1],look=trail::angle(to)-heading[1];
    look=atan2f(sinf(look),cosf(look));
    float v=partner.speed[1].length();
    if(partner.game.phase||partner.nose>.25||world.swimming(1))look=0;
    else look=clamp(look,-.78f,.78f)*(1-smooth((to.length()-2.5f)/4))*(1-smooth(v/2.5f));
    if(trail::chosenDog==0&&world.current&&!partner.stroke)look=0;
    partner.response.update(dt,v,atan2f(sinf(turn),cosf(turn)),look,dog.stride,partner.attention,
          partner.stroke,partner.run[1],partner.shake,partner.swim[1],world.waiting&&!world.current,
          partner.game.phase,partner.called>0);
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
    return plant(phase,partner.cycle(1),(.518f-.116f*partner.trot)/(1+run),(.117f+.147f*run)*trail::dogShape().scale);
}

// Neutral paw centres from the full-size mesh, in metres relative to the spine.
constexpr float rigX[]={.140f,.129f,-.135f,-.118f},rigY[]={.044f,-.043f,.047f,-.048f};
constexpr auto pawMarks(const float (&offset)[4]){
    std::array<float,4> marks{};
    for(int i=0;i<4;i++)marks[i]=offset[i]*trail::MirtillaScale;
    return marks;
}
constexpr auto pawX=pawMarks(rigX),pawY=pawMarks(rigY);
void pivotSteps(rame::Ford& world,float da,float dt){
    auto& a=partner.turnState;
    auto& dog=world.bodies[1];
    float v=partner.speed[1].length(),ground=1-float(partner.swim[1]);
    float omega=da/dt*ground;
    auto follow=[&](float& x,float end,float tau){x+=(end-x)*(1-expf(-dt/tau));};
    float look=clamp(float(a.intent)*.52f+omega*.049f,-.78f,.78f);
    follow(a.lead,look*ground,.054f);
    follow(a.curve,clamp(omega*.109f,-1.f,1.f),.065f);
    follow(a.swing,a.curve,.105f);
    follow(a.brace,clamp(abs(omega)*.085f+abs(look)*.36f,0.f,1.f),.062f);
    // Convert the distance swept by a paw to extra gait phase. A nearly
    // stationary half-turn needs two short exchanges of diagonal support.
    constexpr float radius=.137f*trail::MirtillaScale;
    float rotational=radius*abs(omega),path=hypotf(v,rotational);
    float extra=(path-v)*dt;
    dog.stride+=TwoPi*extra/.427f;
    float pivot=rotational/(path+.045f);
    follow(a.pivot,pivot,.048f);
    follow(a.spin,omega*radius/(path+.045f),.048f);
    auto F=trail::forward(heading[1]),L=trail::left(F);
    float stride=dog.stride,run=partner.run[1],motion=moveAmount[1];
    float gait=max(motion,a.brace);
    for(int j=0;j<4;++j){
        auto& paw=a.paw[j];
        float phase=pawPhase(stride,j<2?1:-1,j%2?-1:1);
        auto step=dogStep(phase,run);
        float reach=step.reach*gait;
        float dx=reach*((1-a.pivot)-a.spin*pawY[j]/radius);
        float dy=reach*a.spin*pawX[j]/radius;
        float cycle=phase/TwoPi;cycle-=floorf(cycle);
        float stance=(.518f-.116f*partner.trot)/(1+run);
        bool support=cycle<stance&&ground>.9f&&gait>.08f&&a.brace>.034f;
        if(support){
            if(!paw.planted)paw.anchor=dog.xy+F*(pawX[j]+dx)+L*(pawY[j]+dy);
            auto delta=paw.anchor-dog.xy;
            // Keep the planted centre fixed until lift-off or anatomical reach.
            float x=trail::dot(delta,F)-pawX[j],y=trail::dot(delta,L)-pawY[j];
            float cap=max(1.f,hypotf(x/.147f,y/.092f)/trail::MirtillaScale);
            float lock=smooth(a.brace/.18f);
            dx+=lock*(x/cap-dx);dy+=lock*(y/cap-dy);
        }else if(cycle>=stance){
            if(paw.planted)paw.release={paw.x-dx,paw.y-dy};
            float release=1-smooth((cycle-stance)/(.43f*(1-stance)));
            if(a.brace>.01f){
                dx+=float(paw.release.x)*release;dy+=float(paw.release.y)*release;
            }
        }
        if(cycle<stance)paw.release={};
        paw.planted=support;
        paw.x=dx;paw.y=dy;
        paw.z=step.rise*gait*(1-.38f*a.pivot);
    }
}
}
