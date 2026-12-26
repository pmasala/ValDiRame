#pragma once
#include "Composition.h"
namespace engine3d::motion {
// 86. Look ahead over known motion or a host prediction in world metres.
// Never move the collision-resolved eye or alter the navigation heading.
struct Forecast {
    using Shot=studio::Shot;
    using Subject=studio::Subject;
    struct Sample { Subject target; float ahead; };
    float prevLens=0,prevYaw=0,prevPitch=0;
    bool warm=false;
    void reset(){*this=Forecast{};}
    static float delta(float to,float from){
        return std::atan2(std::sin(to-from),std::cos(to-from));
    }
    Shot frame(Shot base,float w,float h,float dt,Subject lead,Subject companion,
               const Sample* forecast,int count,studio::Safe safe,bool manual=false){
        if(manual||dt<0||dt>.16f||w<1||h<1||base.lens<=0){
            reset();return base;
        }
        Subject live[2]{lead,companion};
        Shot out=base;
        float limit=base.lens;
        // A tall viewport runs out of horizontal space first. Recover
        // earlier so a momentary separation does not miniaturise the cast.
        float tall=smooth((.94f-w/h)/.32f);
        float weight=1,dy=0,dp=0;
        for(int i=0;forecast&&i<count;i++){
            const auto& sample=forecast[i];
            if(!(sample.ahead>0&&sample.ahead<=1.5f))continue;
            Subject next[2]{lead,sample.target};
            studio::Composer solver;
            auto nextFrame=solver.solve(base,w,h,next,2,dt,false,
              [](V,V){return false;},safe,1,0);
            if(!nextFrame.valid)continue;
            float influence=std::exp(-sample.ahead*4);
            weight+=influence;
            dy+=delta(nextFrame.pose.yaw,base.yaw)*influence;
            dp+=(nextFrame.pose.pitch-base.pitch)*influence;
            limit=std::min(limit,nextFrame.pose.lens*std::exp((.41f+.31f*tall)*sample.ahead));
        }
        out.yaw+=dy/weight;out.pitch+=dp/weight;
        bool active=warm&&std::abs(delta(out.yaw,prevYaw))<.7f&&std::abs(prevPitch-out.pitch)<.52f;
        if(active){
            float rate=1-std::exp(-std::max(dt,0.f)*(11.f+5.f*tall));
            out.yaw=prevYaw+rate*delta(out.yaw,prevYaw);
            out.pitch=lerp1(prevPitch,out.pitch,rate);
            float e=std::log(std::max(.01f,limit/prevLens));
            float step=std::clamp(e*rate,-(.67f+.23f*tall)*dt,(.47f+.44f*tall)*dt);
            limit=prevLens*std::exp(step);
        }
        const float cap=studio::Layout(out,live,2).limit(w,h,safe);
        if(cap<1){reset();return base;}
        out.lens=std::min(cap,limit);
        prevLens=out.lens;prevYaw=out.yaw;prevPitch=out.pitch;warm=true;
        return out;
    }
};
}
