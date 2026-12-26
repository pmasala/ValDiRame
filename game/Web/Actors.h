#pragma once
#include "Landscape.h"

namespace valley {
// Trigonometric samples of the unit rings are common to every joint and
// every animal. Keep separate coordinates for the face-centred normals.
struct RingAngles {
    float x[16],y[16],nx[16],ny[16];
};
RingAngles ringsBySides[17];
float latitudeZ[7],latitudeR[7];
void prepareRings(){
    for(int count=3;count<=16;count++){
        auto& table=ringsBySides[count];
        for(int i=0;i<count;i++){
            float a=TwoPi*i/count,b=(i+.5f)*TwoPi/count;
            table.x[i]=cosf(a);table.y[i]=sinf(a);
            table.nx[i]=cosf(b);table.ny[i]=sinf(b);
        }
    }
    for(int j=0;j<=6;j++){
        float a=-Pi*.5f+Pi*j/6;
        latitudeZ[j]=sinf(a);latitudeR[j]=cosf(a);
    }
}
// A local articulated frame, in metres. Forward and side rotate together.
inline bool portraitMode=false;
struct Rig : engine3d::LocalFrame {
    Rig(V p,float yaw):LocalFrame(p,yaw,cam){}
    void ball(Color pigment,V centre,V radius,float lean=0,int sides=10)const{
        V middle=pos(centre.x,centre.y,centre.z);
        S ring[16],last[16];
        V shell[16],prior[16];
        const float u=sinf(lean),v=cosf(lean);
        const V axis=F*v+V{0,0,-u},top=F*u+V{0,0,v};
        const Color base=lit(pigment,distance);
        const auto& table=ringsBySides[sides];
        for(int j=0;j<=6;j++){
            float dz=latitudeZ[j],r=latitudeR[j];
            for(int i=0;i<sides;i++){
                V h=axis*(radius.x*r*table.x[i])+L*(radius.y*r*table.y[i])+top*(radius.z*dz);
                if(gpu)shell[i]=middle+h;
                else ring[i]=cam.project(middle+h);
            }
            if(j)for(int i=0;i<sides;i++){
                int k=(i+1)%sides;
                V n=axis*(r*table.nx[i])+L*(r*table.ny[i])+top*dz;
                float edgeLight=sat(dot(n,sun))*.52f;
                Color c=base*(.73f+.22f*dz+edgeLight)+Color(255,155,60)*(sq(edgeLight)*gold*.75f);
                if(gpu){
                    if(shareActor){
                        if(vertices+4>int(size(mesh))||actorCount+6>int(size(actorIndices))){overflow=true;return;}
                        if(!actorCount)actorFirst=vertices;
                        int v=vertices;
                        mesh[vertices++]={prior[i],c};mesh[vertices++]={prior[k],c};
                        mesh[vertices++]={shell[k],c};mesh[vertices++]={shell[i],c};
                        actorIndices[actorCount++]=v;actorIndices[actorCount++]=v+1;
                        actorIndices[actorCount++]=v+2;actorIndices[actorCount++]=v;
                        actorIndices[actorCount++]=v+2;actorIndices[actorCount++]=v+3;
                    }else{
                        record(prior[i],prior[k],shell[k],c);
                        record(prior[i],shell[k],shell[i],c);
                    }
                    continue;
                }
                Pixel pix=c.pack();
                triangle(last[i],last[k],ring[k],pix);triangle(last[i],ring[k],ring[i],pix);
            }
            if(gpu)copy(shell,shell+sides,prior);
            else copy(ring,ring+sides,last);
        }
    }
    // A tapered limb assembled around its two moving joint centres.
    void link(Color color,V a,V b,float radius)const{
        V d=b-a,m=(a+b)*.5f;
        float len=sqrtf(dot(d,d));
        if(len<.002f)return;
        float yaw=atan2f(F.y,F.x)+atan2f(d.y,d.x);
        Rig bone(pos(m.x,m.y,m.z),yaw);
        bone.ball(color,{0,0,0},{radius,radius,len*.54f+radius*.31f},
                  atan2f(hypotf(d.x,d.y),d.z),8);
    }
    float floorOffset(float x,float y)const{
        if(portraitMode)return 0;
        V p=pos(x,y,0);
        if(casa::inside({anchor.x,anchor.y})&&anchor.z>casa::Floor+casa::Rise-.01f)
            return clamp(float(casa::surface({p.x,p.y},anchor.z,true))-anchor.z,-.19f,.19f);
        return clamp(float(garden::walk({p.x,p.y}))-anchor.z,-.19f,.19f);
    }
    void shadow(float r,float ry)const{
        if(portraitMode||gpu||anchor.z<0||pendici::outside({anchor.x,anchor.y}))return;
        for(int i=0;i<15;++i){
            auto pt=[&](int k){
                float a=k*TwoPi/15;
                V p=pos(-.19f+r*cosf(a),ry*sinf(a),0);
                return V{p.x,p.y,anchor.z+floorOffset(-.19f+r*cosf(a),ry*sinf(a))+.034f};
            };
            tri(anchor+V{0,0,.03f},pt(i),pt(i+1),lit(0x433927,distance));
        }
    }
};
#include "PlayPose.h"
void traveller(const Rig& base,float stride,float move,float swim){
    const float run=partner.run[0],pet=partner.stroke;
    const float step=sinf(stride)*move;
    // Alternate support from one hip to the other. The thorax counterturns
    // with the arms while the head and the pack absorb part of the bounce.
    float crouch=pet*(1-trail::dogShape().scale)+partner.game.offer()*(.73f-.6f*trail::dogShape().scale);
    float support=move*sinf(stride+.23f)*(1-swim);
    float sway=-support*(.048f-.029f*run);
    float twist=move*cosf(stride+.21f)*(1-swim);
    float bob=.009f*sinf(t*2.7f)+move*lerp1(-.023f*cosf(2*stride),
        .051f*cosf(2*stride+1.83f),run)+swim*.033f*sinf(t*5)-.071f*pet-.76f*crouch;
    base.shadow(.63f,.37f);
    Rig r=base;
    for(int i:{-1,1}){
        float phase=stride+(i>0?Pi:0);
        auto foot=humanStep(phase,run);
        float x=move*foot.reach-.04f,y=.121f*i;
        float z=.087f+move*(foot.rise+.157f*max(0.f,sinf(foot.roll)))+(1-swim)*r.floorOffset(x,y);
        V ankle{x-swim*.37f,y,z+swim*(.42f+.18f*step*i)};
        V hip{-.049f*i*twist,.112f*i+sway,.841f+bob+.021f*i*support};
        V axis=hip-ankle;
        float bend=sqrtf(max(.005f,.44f*.44f-.25f*dot(axis,axis)));
        V knee=(hip+ankle)*.5f+V{axis.z*bend*1.14f+pet*.07f,0,-axis.x*bend*1.14f};
        r.link(0x352532,hip,knee,.108f);
        r.link(0x542e25,knee,ankle,.092f);
        r.ball(0x37232a,ankle+V{.066f,0,0},{.163f,.098f,.087f},move*foot.roll);
        float swing=-cosf(phase+.19f)*move;
        V shoulder{.012f+.065f*run+.057f*twist*i,.224f*i+sway,1.255f+bob-.023f*i*support};
        float upper=-.21f+(.62f+.48f*run)*swing;
        float lower=upper+.55f+.93f*run-.14f*move*sinf(phase-.48f);
        V elbow=shoulder+V{.277f*sinf(upper),(.063f+.175f*swim)*i,-.277f*cosf(upper)};
        V hand=elbow+V{.247f*sinf(lower),-(.025f+.054f*run)*i,-.247f*cosf(lower)};
        float paddle=phase+.6f;
        V waterHand{.315f+.30f*cosf(paddle),(.33f+.28f*sinf(paddle))*i,1.064f+.138f*sinf(paddle)};
        hand=hand+(waterHand-hand)*swim;
        if(i>0){
            float k=trail::dogShape().scale;
            V pat{.53f+.105f*k+.079f*sinf(t*6.8f),.042f*cosf(t*4.25f),1.239f*k+.03f*sinf(t*6.8f)*k+.035f};
            elbow=elbow+(V{.256f,.256f,1.103f-.98f*crouch}-elbow)*pet;
            hand=hand+(pat-hand)*pet;
            throwArm(shoulder,elbow,hand,r);
        }
        r.link(0x33474e,shoulder,elbow,.092f);
        r.link(0x466365,elbow,hand,.079f);
        r.ball(0xcf8e63,hand,{.073f,.072f,.084f});
    }
    r=Rig(base.anchor+base.L*sway+base.F*(.058f*run+.24f*crouch),heading[0]-(.16f+.081f*run)*twist);
    r.ball(0x3c5456,{0,0,1.03f+bob},{.201f,.257f,.39f},swim*.38f+.06f+run*.10f+pet*.14f);
    r.ball(0x492f25,{0,0,.858f+bob},{.221f,.248f,.088f});
    // Wind bends the free edge. A wave reaches the shoulders first,
    // travelling down the folds with a delay while the collar stays fixed.
    float breeze=gust(r.anchor.x,r.anchor.y,1.15f);
    float flutter=breeze*(.86f+.33f*sinf(wind));
    auto cape=[&](float f,int i){
        float a=(i-8)*.183f;
        float pleat=.031f*sinf(i*2.35f+.48f*sinf(3*t-f*2.4f));
        float pull=breeze*(.86f+.33f*sinf(wind-2.1f*f));
        float lift=(abs(pull)+run)*sinf(i*1.41f+wind-2.1f*f);
        float radius=.215f+(.202f+.18f*run+.17f*swim)*f+f*pleat;
        return r.pos(-cosf(a)*radius+.028f*lift*f,
            (.29f+.137f*f+pleat*f)*sinf(a)+.17f*pull*f*f-.067f*f*move*sinf(stride-1.6f*f),
            1.335f+bob-f*(.77f-.105f*run-.20f*swim-.053f*lift-.119f*abs(pull)-.091f*abs(a)));
    };
    constexpr float seam[]={0,.33f,.67f,.90f,.935f,.979f,1};
    V pleats[17][7];
    for(int i=0;i<=16;i++)for(int j=0;j<=6;j++)pleats[i][j]=cape(seam[j],i);
    for(int i=0;i<16;i++)for(int j=0;j<6;j++){
        Color cloth=mix(0x762a20,0xc6582b,noise(i,5)*.81f);
        if(j==3)cloth=mix(0xcd773b,0xf2bb6a,noise(i,13));
        if(j==5)cloth=0x5c2c26;
        quad(pleats[i][j],pleats[i+1][j],pleats[i+1][j+1],pleats[i][j+1],lit(cloth,r.distance));
    }
    // A leather strap wraps over the tunic. Follow its cross-section so
    // the strap does not pass through the chest when the traveller leans.
    auto strap=[&](float u,float v){
        float z=.876f+.428f*u,y=-.195f+.384f*u+v;
        float rx=sqrtf(max(.005f,1.f-sq((z-1.03f)/.39f)-sq(y/.257f)));
        return r.pos(.021f+.202f*rx+(z-1.03f)*(.06f+run*.10f+pet*.14f),y,z+bob);
    };
    for(int i=0;i<9;i++){
        float f=i/9.f,g=(i+1)/9.f;
        quad(strap(f,-.029f),strap(f,.029f),strap(g,.029f),strap(g,-.029f),lit(i==5?0xd08939:0x623627,r.distance));
    }
    r=Rig(r.anchor+base.F*(.08f*run)+base.L*(-.38f*sway),heading[0]-.041f*twist);
    bob=bob*.72f-.21f*crouch+.009f*move*sinf(2*stride-.53f);
    r.ball(0x34201d,{-.39f,0,1.051f+bob},{.114f,.207f,.224f});
    r.ball(0x765034,{-.452f,0,1.056f+bob},{.097f,.199f,.204f});
    r.ball(0xa46d3b,{-.472f,0,1.116f+bob},{.104f,.201f,.099f});
    for(int i:{-1,1}){
        float y=.105f*i;
        auto tab=[&](float side,float z,float x){return r.pos(x,y+side*.017f,z+bob);};
        quad(tab(-1,1.194f,-.548f),tab(1,1.194f,-.548f),tab(1,.993f,-.564f),tab(-1,.993f,-.564f),lit(0x492c21,r.distance));
        r.ball(0xd19a4a,{-.569f,y,1.041f+bob},{.011f,.027f,.019f},0,6);
    }
    r.ball(0xf4b94d,{-.583f,0,1.069f+bob},{.018f,.035f,.04f});
    r.ball(0x7d8c70,{-.376f,0,1.262f+bob},{.091f,.246f,.091f});
    for(int i:{-1,1})r.ball(0x583524,{-.376f,.126f*i,1.262f+bob},{.098f,.025f,.098f});
    r.ball(0xea792b,{0,0,1.36f+bob},{.216f,.261f,.115f});
    // A loose copper scarf draws a short, delayed arc behind the shoulder.
    V knot{-.065f,-.21f,1.34f+bob};
    V tip{-.46f-.23f*run,-.28f+.142f*flutter,1.19f+bob+.112f*abs(breeze)*(.7f+sinf(wind+.4f))+.13f*run};
    V mid=(knot+tip)*.5f+V{0,-.045f,.055f*flutter*cosf(wind)};
    auto scarf=[&](V k){return r.pos(k.x,k.y,k.z);};
    V fold{0,0,.072f};
    quad(scarf(knot),scarf(mid),scarf(mid+fold),scarf(knot+fold),lit(0xe8752d));
    quad(scarf(mid),scarf(tip),scarf(tip+fold*.75f),scarf(mid+fold),lit(0xc45623));
    r.ball(0x40252a,{-.02f,0,1.53f+bob},{.191f,.194f,.21f});
    r.ball(0xe59c67,{.092f,0,1.534f+bob},{.14f,.155f,.148f});
    const float blink=smooth((abs(fmodf(t+.1f,4.2f)-.39f)-.025f)/.048f);
    for(int s:{-1,1}){
        r.ball(0x2d1f24,{.217f,.066f*s,1.542f+bob},{.016f,.018f,.006f+.021f*blink},0,8);
        if(blink>.5f)r.ball(0xfff5e1,{.231f,.068f*s,1.552f+bob},{.005f,.006f,.006f},0,6);
        r.ball(0x5d3528,{.191f,.082f*s,1.59f+bob},{.014f,.033f,.009f},0,6);
        r.ball(0x4b2b21,{.081f,.15f*s,1.535f+bob},{.052f,.041f,.111f},-.22f,8);
        r.ball(0xc66747,{.191f,.105f*s,1.511f+bob},{.015f,.024f,.013f},0,6);
    }
    r.ball(0xd48153,{.23f,0,1.51f+bob},{.024f,.022f,.021f},0,6);
    r.ball(0x874732,{.213f,0,1.467f+bob},{.012f,.026f,.007f},0,6);
    // Hand-shaped brim with a curl on one side, a shadow lip and a reed.
    auto brim=[&](int i,int edge){
        const auto &ring=ringsBySides[16];
        float x=ring.x[i],y=ring.y[i],radius=edge==0 ? .17f : .418f+noise(i,29)*.019f;
        float wave=(edge?.071f:.014f)*(y*y+.46f*y-.54f*x);
        return r.pos(radius*x,radius*y,1.663f+bob+wave-(edge==2?.017f:0));
    };
    for(int i=0;i<16;i++){
        int next=(i+1)%16;
        quad(brim(i,0),brim(next,0),brim(next,1),brim(i,1),lit(mix(0x56352a,0x854326,noise(i,2)),r.distance));
        quad(brim(i,1),brim(next,1),brim(next,2),brim(i,2),lit(0xc58a44,r.distance));
    }
    r.ball(0x93542e,{-.03f,0,1.737f+bob},{.234f,.216f,.167f},-.22f,12);
    r.ball(0x463031,{-.01f,0,1.724f+bob},{.245f,.224f,.046f},-.08f);
    V quill{-.04f,.205f,1.716f+bob};
    auto reed=[&](float f,float hem){
        V p=quill+V{-.243f*f,.052f*f+flutter*.051f*f*f,.337f*f}+V{hem,hem*.67f,.7f*hem};
        return r.pos(p.x,p.y,p.z);
    };
    for(int i=0;i<9;i++){
        float u=i/9.f,v=(i+1)/9.f;
        for(int s:{-1,1}){
            float w=.053f*s*sinf(Pi*u),tip=.045f*s*sinf(Pi*v);
            quad(reed(u,0),reed(v,0),reed(v,tip),reed(u,w),lit(s>0?0xffcc68:0xc67c2e,r.distance));
        }
    }
}
#include "Dogs.h"
#include "PassoRiva.h"
#include "Trio.h"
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
// Contiguous spans in the dynamic mesh let the GPU fade each silhouette separately.
int hutEnd[8];
float hutOpacity[8];
void village(){
    for(int i=0;i<8;i++){
        V p=cottage(i);
        const float high=3.f+(i%3)*.52f;
        Rig h(p,0);
        float lateral=fabsf(dot(p-cam.pos,cam.right));
        float visible=smooth((h.distance+2.5f)/3.f)*(1-recede(7.5f,10.5f,h.distance)*recede(2.8f,4.2f,lateral));
        hutOpacity[i]=visible;
        hutEnd[i]=vertices;
        if(visible<=0)continue;
        coverage=visible;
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
        coverage=1;
        hutEnd[i]=vertices;
    }
}
}
