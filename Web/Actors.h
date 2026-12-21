#pragma once
#include "Landscape.h"

namespace valley {
// A local articulated frame, in metres. Forward and side rotate together.
struct Rig {
    V anchor,F,L;
    float distance;
    Rig(V p,float yaw):anchor(p),F{cosf(yaw),sinf(yaw),0},L{-F.y,F.x,0},distance(dot(p-cam.pos,cam.forward)){}
    V pos(float x,float y,float z)const{return anchor+F*x+L*y+V{0,0,z};}
    void ball(Color pigment,V centre,V radius,float lean=0,int sides=10)const{
        V middle=pos(centre.x,centre.y,centre.z);
        S ring[16],last[16];
        V shell[16],prior[16];
        const float u=sinf(lean),v=cosf(lean);
        const V axis=F*v+V{0,0,-u},top=F*u+V{0,0,v};
        const Color base=lit(pigment,distance);
        for(int j=0;j<=6;j++){
            float z=-Pi*.5f+Pi*j/6,dz=sinf(z),r=cosf(z);
            for(int i=0;i<sides;i++){
                float a=i*TwoPi/sides;
                V h=axis*(radius.x*r*cosf(a))+L*(radius.y*r*sinf(a))+top*(radius.z*dz);
                if(gpu)shell[i]=middle+h;
                else ring[i]=cam.project(middle+h);
            }
            if(j)for(int i=0;i<sides;i++){
                int k=(i+1)%sides;
                float a=(i+.5f)*TwoPi/sides;
                V n=axis*(r*cosf(a))+L*(r*sinf(a))+top*dz;
                float edgeLight=sat(dot(n,sun))*.52f;
                Color c=base*(.73f+.22f*dz+edgeLight)+Color(255,155,60)*(sq(edgeLight)*gold*.75f);
                if(gpu){
                    record(prior[i],prior[k],shell[k],c);
                    record(prior[i],shell[k],shell[i],c);
                    continue;
                }
                Pixel pix=c.pack();
                triangle(last[i],last[k],ring[k],pix);triangle(last[i],ring[k],ring[i],pix);
            }
            if(gpu)copy(shell,shell+sides,prior);
            else copy(ring,ring+sides,last);
        }
    }
    void shadow(float r,float ry)const{
        if(gpu||anchor.z<0)return;
        for(int i=0;i<15;++i){
            auto pt=[&](int k){
                float a=k*TwoPi/15;
                V p=pos(-.19f+r*cosf(a),ry*sinf(a),0);
                return V{p.x,p.y,ground(p.x,p.y)+.034f};
            };
            tri(anchor+V{0,0,.03f},pt(i),pt(i+1),lit(0x433927,distance));
        }
    }
};
void traveller(const Rig& r,float stride,float move,bool swim){
    const float step=sinf(stride)*move;
    const float bob=.03f*move*fabsf(step)+.009f*sinf(t*2.7f);
    r.shadow(.63f,.37f);
    for(int i:{-1,1}){
        const float f=step*i;
        r.ball(0x352532,{.11f*f,.112f*i,.58f+bob},{.102f,.093f,.27f},-.4f*f);
        r.ball(0x4e2e25,{.22f*f-.04f,.116f*i,.245f+.05f*abs(step)},{.095f,.094f,.208f},-.22f*f);
        r.ball(0x37232a,{.22f*f,.116f*i,.09f+.078f*abs(step)},{.157f,.095f,.085f});
        r.ball(0x385053,{-.105f*f,.228f*i,1.05f+bob},{.093f,.093f,.32f},.41f*f);
        r.ball(0xc18162,{-.231f*f,.24f*i,.793f+bob},{.066f,.067f,.087f});
    }
    r.ball(0x3c5456,{0,0,1.03f+bob},{.201f,.257f,.39f},swim?.46f:.06f);
    r.ball(0x492f25,{0,0,.858f+bob},{.221f,.248f,.088f});
    // Wind and gait disturb the hem independently.
    auto cape=[&](int j,int i){
        float a=(i-6)*.238f,f=j*.5f;
        return r.pos(-cosf(a)*(.218f+.18f*f)+.046f*sinf(i*3.f+t*2)*f,
            (.29f+.12f*f)*sinf(a)+.045f*sinf(wind)*f,
            1.335f+bob-f*(.75f-.045f*sinf(i*2.f+t*2)-.08f*abs(a)));
    };
    for(int i=0;i<12;i++)for(int j=0;j<2;j++){
        Color cloth=mix(0x8c321f,0xc3572f,noise(i,5)*.81f);
        quad(cape(j,i),cape(j,i+1),cape(j+1,i+1),cape(j+1,i),lit(cloth,r.distance));
    }
    r.ball(0x34201d,{-.39f,0,1.051f+bob},{.114f,.207f,.224f});
    r.ball(0x765034,{-.452f,0,1.056f+bob},{.097f,.199f,.204f});
    r.ball(0xa46d3b,{-.472f,0,1.116f+bob},{.104f,.201f,.099f});
    r.ball(0xf4b94d,{-.583f,0,1.069f+bob},{.018f,.035f,.04f});
    r.ball(0x7d8c70,{-.376f,0,1.262f+bob},{.091f,.246f,.091f});
    for(int i:{-1,1})r.ball(0x583524,{-.376f,.126f*i,1.262f+bob},{.098f,.025f,.098f});
    r.ball(0xea792b,{0,0,1.36f+bob},{.216f,.261f,.115f});
    r.ball(0x40252a,{-.02f,0,1.53f+bob},{.191f,.194f,.21f});
    r.ball(0xf2b27a,{.092f,0,1.534f+bob},{.14f,.155f,.148f});
    for(int s:{-1,1})r.ball(0x391b19,{.217f,.066f*s,1.545f+bob},{.014f,.017f,.023f});
    r.ball(0x533529,{.005f,0,1.665f+bob},{.421f,.404f,.056f},-.079f,16);
    r.ball(0x93542e,{-.03f,0,1.737f+bob},{.234f,.216f,.167f},-.22f,12);
    r.ball(0x463031,{-.01f,0,1.724f+bob},{.245f,.224f,.046f},-.08f);
    r.ball(0xdbae67,{-.173f,.17f,1.889f+bob},{.039f,.022f,.183f},-.67f);
}
void bernard(const Rig& r,float stride,float move){
    const float bob=.023f*abs(sinf(stride))*move;
    const float nod=bob+.018f*cosf(t*2);
    r.shadow(.83f,.34f);
    for(int s:{-1,1})for(int a:{-1,1}){
        float phase=move*sinf(stride)*a*s;
        float knee=.138f*phase;
        r.ball(a>0?0xf9e6c6:0x985032,{a*.327f+knee*.47f,.142f*s,.38f+bob},{.117f,.09f,.211f},-.36f*phase);
        r.ball(0xffefd5,{a*.327f+knee,.142f*s,.206f+.025f*abs(phase)},{.075f,.076f,.177f},-.32f*phase);
        r.ball(0xffefd5,{a*.327f+knee+.05f,.142f*s,.072f+.054f*abs(phase)},{.113f,.087f,.076f});
    }
    r.ball(0xe4c6a9,{0,0,.541f+bob},{.539f,.235f,.243f});
    r.ball(0xb45829,{-.085f,0,.593f+bob},{.493f,.246f,.233f});
    r.ball(0x7c391e,{-.239f,.029f,.69f+bob},{.292f,.219f,.149f});
    r.ball(0xfff3d9,{.317f,0,.645f+nod},{.244f,.263f,.326f},.27f);
    r.ball(0xaa3019,{.425f,0,.814f+nod},{.223f,.246f,.097f},.23f);
    r.ball(0xffe6be,{.536f,0,.938f+nod},{.248f,.22f,.211f});
    for(int s:{-1,1}){
        r.ball(0x542a21,{.572f,.124f*s,.981f+nod},{.19f,.126f,.168f});
        r.ball(0x372321,{.434f,.209f*s,.91f+nod},{.104f,.079f,.194f},.3f);
        r.ball(0x151010,{.745f,.112f*s,.981f+nod},{.03f,.031f,.035f});
        r.ball(0xfff4dd,{.727f,.061f*s,.87f+nod},{.139f,.096f,.106f});
    }
    r.ball(0x201c1a,{.842f,0,.907f+nod},{.058f,.088f,.061f});
    const float wag=.28f*sinf(t*3.85f);
    for(int j=0;j<=7;++j)
        r.ball(j<5?0xc47740:0xfff1d4,{-.48f-j*.058f,j*.137f*wag,.657f+bob-.145f*sinf(j*.52f)+j*.014f},{.104f,.074f,.074f},0,7);
}
void wildlife(const rame::Ford& world){
    for(int j=0;j<10;j++){
        float x=26+2.6f*j+8*sinf(t*.14f),y=-11+2.7f*j+19*sinf(t*.11f+j*.14f),z=5.f+3.f*sinf(t*.17f+.3f*j)+j*.85f;
        V c{x,y,z};float flap=.31f*sinf(t*5.7f+j*3.2f);
        for(int i:{-1,1}){
            V q=c+V{.243f*i,0,.141f+flap*.48f};
            tri(c,q,c+V{0,-.17f,0},lit(0x322c34));
            tri(q,c+V{.592f*i,-.126f,flap},c+V{.155f*i,-.127f,.102f+flap*.42f},lit(0x382934));
        }
    }
    for(int j=0;j<4;j++){
        float x=12+j*4.9f+sin(t*.19f+j)*2.1f,y=-9.5f-(j%2)*2.52f;
        const auto& walker=world.bodies[world.current];
        float offset=sat(1-hypotf(walker.xy.x-x,walker.xy.y-y)/10);
        V feet=at(x,y-offset*6);
        Rig d(feet,-.77f+.81f*j);
        if(d.distance<.3f)continue;
        d.ball(0xab6438,{0,0,.82f},{.56f,.205f,.236f});
        for(int s:{-1,1})for(int i:{-1,1})d.ball(0x603a26,{.336f*s,.112f*i,.39f},{.04f,.04f,.396f});
        d.ball(0xab6532,{.42f,0,1.051f},{.127f,.129f,.341f},.42f);
        d.ball(0x875031,{.59f,0,1.306f},{.185f,.117f,.143f});
        for(int s:{-1,1})d.ball(0x71412c,{.51f,.106f*s,1.45f},{.042f,.039f,.111f},-.38f);
    }
}
V cottage(int i){
    float x=34+(i/2)*8.5f,y=23+2*sinf(.16f*x)+(i%2?7:-5.3f);
    while(edge(x,y)<5.f)y+=1.f;
    return at(x,y);
}
void village(){
    for(int i=0;i<8;i++){
        V p=cottage(i);
        const float high=3.f+(i%3)*.52f;
        Rig h(p,0);
        if(h.distance<0)continue;
        if(h.distance<9 && fabsf(dot(p-cam.pos,cam.right))<3.45f)continue;
        auto a=[&](float u,float v,float z){return h.pos(u,v,z);};
        for(int s:{-1,1}){
            float d=2.3f*s;
            Color wall=lit(i%2 ? 0xb47c5b:0xc4916d,h.distance);
            quad(a(d,-2,-1),a(d,2,-1),a(d,2,high),a(d,-2,high),wall);
            tri(a(d,-2,high),a(d,2,high),a(d,0,high+2.2f),wall);
            quad(a(-2.3,s*2,-1),a(2.3,s*2,-1),a(2.3,s*2,high),a(-2.3,s*2,high),lit(0xb27345,h.distance));
            quad(a(-2.75,2.52f*s,high-.48f),a(2.75,2.52f*s,high-.48f),a(2.75,0,high+2.3f),a(-2.75,0,high+2.3f),lit(i%3?0x8b3923:0x454451,h.distance));
            const Color timber=lit(0x563026,h.distance);
            auto face=[&](float v,float z){return a(2.345f*s,v,z);};
            quad(face(-2,high-.19f),face(2,high-.19f),face(2,high),face(-2,high),timber);
            quad(face(-.1f,high),face(.1f,high),face(.1f,high+2.17f),face(-.1f,high+2.17f),timber);
            quad(face(-.415f,-.5f),face(.415f,-.5f),face(.415f,1.96f),face(-.415f,1.96f),timber);
            for(float q:{-1.f,1.f}){
                quad(face(1.86f*q,-.8f),face(2*q,-.8f),face(2*q,high),face(1.86f*q,high),timber);
                quad(face(2.31f*q,high-.46f),face(2.51f*q,high-.46f),face(0,high+2.32f),face(0,high+2.12f),timber);
                quad(face(.87f*q,high+1),face(1.02f*q,high+.9f),face(.12f*q,high),face(0,high),timber);
            }
            Color light=mix(0xffd184,0x563f34,day);
            for(float q:{-1.18f,1.18f}){
                quad(a(q-.38f,2.02f*s,1),a(q+.38f,2.02f*s,1),a(q+.38f,2.02f*s,1.98f),a(q-.38f,2.02f*s,1.98f),light);
                quad(a(2.32f*s,q-.33f,1),a(2.32f*s,q+.33f,1),a(2.32f*s,q+.33f,1.94f),a(2.32f*s,q-.33f,1.94f),light);
                // Glazed panes divided by narrow oak mullions.
                auto glass=[&](float x,float z){return a(x,2.045f*s,z);};
                quad(glass(q-.39f,1.52f),glass(q+.39f,1.52f),glass(q+.39f,1.58f),glass(q-.39f,1.58f),timber);
                quad(glass(q-.03f,1),glass(q+.03f,1),glass(q+.03f,2),glass(q-.03f,2),timber);
                quad(face(q-.34f,1.52f),face(q+.34f,1.52f),face(q+.34f,1.58f),face(q-.34f,1.58f),timber);
                quad(face(q-.03f,1),face(q+.03f,1),face(q+.03f,1.94f),face(q-.03f,1.94f),timber);
            }
            // Stone chimney with a projecting cap.
            for(int j=0;j<2;j++){
                float r=j?.37f:.29f,top=high+(j?2.82f:2.61f),bottom=high+(j?2.61f:.5f);
                float x=-1.24f,y=.95f;
                Color stone=lit(j?0x513531:0x90614b,h.distance);
                quad(a(x-r,y+s*r,bottom),a(x+r,y+s*r,bottom),a(x+r,y+s*r,top),a(x-r,y+s*r,top),stone);
                quad(a(x+s*r,y-r,bottom),a(x+s*r,y+r,bottom),a(x+s*r,y+r,top),a(x+s*r,y-r,top),stone*.8f);
            }
            quad(a(-.42f,2.02f*s,-.6f),a(.42f,2.02f*s,-.6f),a(.42f,2.02f*s,2.2f),a(-.42f,2.02f*s,2.2f),lit(0x553322));
        }
    }
}
}
