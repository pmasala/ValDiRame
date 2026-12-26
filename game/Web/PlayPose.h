#pragma once
// Included in valley after Rig. Joint sockets are recomputed by the renderer
// even when steps and display frames run at different frequencies.
V toyHand{},toyJaw{};
float toyAngle=0;
void holdToy(V grip,float yaw){
    toyJaw=grip;toyAngle=yaw;
}
void throwArm(V shoulder,V& elbow,V& hand,const Rig& r){
    using F=trail::Fetch;
    auto& g=partner.game;
    if(!g.phase||g.phase>F::Pursue)return;
    const float k=trail::dogShape().scale;
    float pull=g.tug(),u=g.offer();
    float swing=g.phase==F::Swing?g.age:g.phase==F::Pursue?.59f+g.clock:0;
    float back=F::ramp(swing,0,.33),cast=F::ramp(swing,.33,.60),rest=F::ramp(swing,.62,1.06);
    float a=lerp1(-.21f,-1.34f,back)+2.58f*cast;
    float b=lerp1(.34f,-.79f,back)+2.50f*cast;
    V E=shoulder+V{.277f*sinf(a),.045f,-.277f*cosf(a)};
    V H=E+V{.247f*sinf(b),-.034f,-.247f*cosf(b)};
    float z=.75f*k+.028f+.031f*pull;
    E=E+(V{.216f+.052f*pull,.31f,(shoulder.z+z)*.5f-.048f}-E)*u;
    H=H+(V{.443f+.045f*pull,.235f+.038f*pull,z}-H)*u;
    elbow=E+(elbow-E)*rest;
    hand=H+(hand-H)*rest;
    toyHand=r.pos(hand.x+.071f,hand.y,hand.z-.021f);
}
void drawToy(){
    using F=trail::Fetch;
    auto& g=partner.game;
    if(!g.phase&&!g.dropped)return;
    float k=g.size(),rot=g.yaw,spin=0;
    V p{float(g.pos.x),float(g.pos.y),float(g.z)};
    if(g.phase&&g.phase<=F::Swing)p=toyHand;
    else if(g.phase==F::Chew||g.dropped){
        p={float(g.hand.x),float(g.hand.y),float(garden::walk(g.hand)+g.radius())};
    }else if(g.phase==F::Pursue){
        float sec=min(float(g.clock),float(g.toy().flight));
        spin=sec*g.toy().spin;
        if(g.id==3||g.id==2)rot+=spin;
        if(g.id==0)rot+=.38f*sinf(spin);
    }
    // The stick lies across the teeth. A disc is held by its rim.
    if(g.id==2)rot+=Pi*.5f;
    float attached=g.bite();
    if(attached>0){
        V mouth=toyJaw;
        if(g.id==3)mouth=mouth+V{cosf(toyAngle),sinf(toyAngle),0}*(.129f*k);
        p=p+(mouth-p)*attached;
        rot+=attached*atan2f(sinf(toyAngle-rot+(g.id==2?Pi*.5f:0)),cosf(toyAngle-rot+(g.id==2?Pi*.5f:0)));
    }
    p.z=max(p.z,float(garden::walk({p.x,p.y})+g.radius()));
    Rig m(p,rot-Pi*.5f);
    auto lump=[&](int c,V v,V radii,float lean=0){m.ball(c,v*k,radii*k,lean,10);};
    auto rod=[&](int c,V a,V b,float radius){m.link(c,a*k,b*k,radius*k);};
    switch(g.id){
    case 0:{
        // A little cream rabbit. Ears lag behind during the tug and the gallop.
        float flap=.043f*sinf(17*t)*(g.phase==F::Carry?1.f:abs(float(g.tug())))+.02f*sinf(spin);
        lump(0xe4c498,{0,0,0},{.072f,.128f,.071f});
        lump(0x418592,{0,.063f,0},{.083f,.028f,.076f});
        lump(0xffe6bc,{0,.119f,.012f},{.087f,.086f,.084f});
        for(int s:{-1,1}){
            V e{.044f*s,.218f,.047f+flap*s};
            lump(0xffe4bb,e,{.037f,.086f,.035f});
            lump(0xd68874,e+V{0,.008f,.026f},{.022f,.066f,.011f});
            lump(0x341e20,{.079f*s,.135f,.035f},{.012f,.014f,.014f});
            lump(0xf6d8ad,{.046f*s,-.117f,.001f},{.041f,.062f,.044f});
            lump(0xfdf1d1,{.083f*s,.112f,.002f},{.021f,.031f,.022f});
        }
        break;
    }
    case 1:
        lump(0xf45122,{},{.078f,.078f,.078f});
        lump(0xffef99,{},{.081f,.081f,.024f},spin);
        break;
    case 2:
        rod(0x99512c,{0,-.247f,0},{0,.241f,0},.034f);
        rod(0xb8753b,{0,.081f,0},{.088f,.191f,.036f},.018f);
        for(int s:{-1,1})lump(0xf5bd6a,{0,.27f*s,0},{.026f,.009f,.026f});
        break;
    case 3:
        lump(0xff6725,{},{.172f,.172f,.033f});
        lump(0xffd24b,{0,0,.016f},{.133f,.133f,.023f});
        lump(0x257482,{0,0,.024f},{.098f,.098f,.021f});
        break;
    }
}
