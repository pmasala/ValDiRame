#pragma once
// Separate the animal's reaction time from the display cadence. Angles in radians.
namespace trail {
struct Temper {
    float tempo,curiosity,lift,earLag,weight;
};
constexpr Temper temperament[]={
    {1.19f,1.f,1.f,.098f,.62f}, {1.06f,.78f,.86f,.13f,.72f},
    {1.24f,.81f,.84f,.15f,.76f}, {.94f,.65f,.91f,.062f,.91f},
    {.84f,.93f,.73f,.071f,.82f}, {.71f,.50f,.61f,.19f,1.15f}
};
struct Reaction {
    double greeting=0;
    float sit=0,paw=0,look=0,bank=0,nod=0,ears=0,wag=0,joy=0,breath=0,load=0,prior=0;
    void update(double dt0,float speed,float turn,float orientation,float stride,float alert,
                float stroke,float run,float shake,float swim,bool wait,bool playing,bool called){
        const auto& character=temperament[chosenDog];
        float dt=dt0;
        auto move=[&](float& x,float end,float tau){x+=(end-x)*(1-std::exp(-dt/tau));};
        const bool still=speed<.18f&&swim<.1f&&!playing&&shake<=0;
        move(sit,still&&(greeting>.54||(wait&&!called&&!stroke))?1.f:0.f,
                still?.19f*character.weight+.068f:.074f);
        float greetingTime=4.2f-greeting;
        float offer=rame::ease((greetingTime-.85)/.48)*rame::ease((greeting-.86)/.34);
        move(paw,still&&greeting>0?offer:0.f,.088f);
        move(look,orientation,called?.068f:.148f);
        move(bank,std::clamp(turn*1.14f,-.41f,.41f)*std::min(speed*.42f,1.f),.13f);
        const float brake=std::clamp((speed-prior)/std::max(dt,.001f)*.006f,-.15f,.12f);
        prior=speed;
        move(load,brake,.108f);
        move(nod,load+.069f*alert+.03f*stroke-run*.092f,.125f);
        move(ears,run*(.105f*std::sin(stride-.47f)-.025f)+.125f*load+.066f*alert+.035f*std::sin(34.f*shake),character.earLag);
        move(joy,playing?.91f:greeting>0?.96f:stroke>.05f?.82f:called?.96f:wait?.17f:.24f+.35f*run,.24f);
        wag=std::fmod(wag+dt*character.tempo*(4.4f+joy*9.5f),6.2831853f);
        breath=std::fmod(breath+dt*character.tempo*(2.75f+run*4.4f+joy*1.16f),6.2831853f);
    }
};
}
