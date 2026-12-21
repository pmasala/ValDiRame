#pragma once
#include "Raster.h"

// The same virtual air mass drives sound, motion, plant sway and surface waves.
// East and west wind shadows are baked once from the actual game geometry.
namespace valley {
struct Sky {
    float cover=.14f,rain=0,wet=0,flow=1,travel=0,clock=0;
    int weather=0,direction=0;
    void advance(float dt){
        clock+=dt;
        const float phase=fmodf(clock,300.f);
        int target=weather;
        if(!target)target=phase<80?3:phase<122?2:phase<190?1:phase<222?2:3;
        float clouds=target==1?.96f:target==2?.59f:.12f;
        cover+= (clouds-cover)*(1-expf(-dt*(weather?.41f:.085f)));
        float drops=target==1?smooth((cover-.46f)*2.65f):0.f;
        rain+=(drops-rain)*(1-expf(-dt*(weather?.85f:.26f)));
        wet+=(rain-wet)*(1-expf(-dt*(rain>wet?.32f:.032f)));
        float goal=direction==1?-1:direction==2?0:1;
        flow+=(goal-flow)*(1-expf(-dt*2.35f));
        if(abs(flow-goal)<.0001f)flow=goal;
        travel+=flow*dt*(5.2f+1.9f*cover);
    }
};
Sky sky;
constexpr int Span=251;
uint8_t lee[Span][Span][2];
void windbreak(float x,float y,float radius,float length,float shade){
    for(int k=0;k<2;k++){
        float sign=k?-1:1;
        const int range=int(length+radius+2);
        for(int i=max(0,int(y)+125-range);i<=min(250,int(y)+125+range);i++)
            for(int j=max(0,int(x)+125-range);j<=min(250,int(x)+125+range);j++){
                float dx=j-125-x,dy=i-125-y;
                float down=(dx*.28f+dy*.96f)*sign;
                if(down<0||down>length)continue;
                float side=abs(.96f*dx-.28f*dy);
                float attenuation=shade*smooth(1.7f*(1-down/length))*smooth(2.f-1.6f*side/(radius+down*.05f));
                lee[i][j][k]=max(lee[i][j][k],uint8_t(attenuation*255));
            }
    }
}
float sheltered(float x,float y){
    x=clamp(x+125,0.f,249.999f);y=clamp(y+125,0.f,249.999f);
    int i=int(x),j=int(y),k=sky.flow<0;
    auto row=[&](int n){return lerp1(lee[n][i][k],lee[n][i+1][k],x-i);};
    return lerp1(row(j),row(j+1),y-j)/255.f;
}
float gust(float x,float y,float delay=0){
    float u=.28f*x+.96f*y-sky.travel+sky.flow*delay;
    float front=smooth((cosf(u*.143f)+.14f)*.91f);
    return sky.flow*(.21f+.26f*sky.cover+front*.84f)*(1-sheltered(x,y));
}
}
