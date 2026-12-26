#pragma once
#include "Landscape.h"

namespace valley {
bool bridgeView=false;

void footbridge(){
    using namespace garden;
    const V centre{X,Y,0};
    float d=dot(centre-cam.pos,cam.forward);
    if(!gpu&&(d<-16||d>126||abs(dot(centre-cam.pos,cam.right))>max(0.f,d)*.92f+30))return;
    const bool fine=gpu||d<65;
    auto colour=[&](Color c){return gpu?c:lit(c,max(0.f,d));};
    // A horizontal section with a sloping top and a shaded face on each side.
    auto beam=[&](V a,V b,float w,float h,Color c){
        V t=b-a,q=V{t.y,-t.x,0}*(.5f*w/hypotf(t.x,t.y)),z{0,0,h};
        quad(a-q,b-q,b+q,a+q,colour(c*1.25f));
        for(float s:{-1.f,1.f}){
            V p=a+q*s,r=b+q*s;
            quad(p,r,r-z,p-z,colour(c*(.88f+s*.12f)));
        }
        if(fine)quad(a-q-z,a+q-z,b+q-z,b-q-z,colour(c*.43f));
    };
    auto post=[&](V p,float r,float h,Color c){
        V a{r,r,0},b{r,-r,0},z{0,0,h};
        quad(p-a,p-b,p-b+z,p-a+z,colour(c*.59f));
        quad(p+b,p+a,p+a+z,p+b+z,colour(c));
        quad(p+a,p-b,p-b+z,p+a+z,colour(c*.81f));
        quad(p-a,p+b,p+b+z,p-a+z,colour(c*.69f));
        quad(p+a+z,p+b+z,p-a+z,p-b+z,colour(c*1.22f));
    };
    auto rail=[](float x,float u,float z=0.f){
        return V{float(X)+x,float(Y+u*garden::Span),float(deck(u*garden::Span))+z};
    };
    int sections=fine?24:8;
    for(int i=0;i<sections;++i){
        float u=2.f*i/sections-1,v=2.f*(i+1)/sections-1;
        beam(rail(0,u),rail(0,v),3.47f,.23f,i%3?0xa35f43:0x995137);
        if(gpu||d<26)beam(rail(-1.61f,u,.007f),rail(1.61f,u,.007f),.027f,.01f,0x522f2b);
        for(float s:{-1.f,1.f}){
            float x=HalfWidth*s;
            beam(rail(x,u,-.14f),rail(x,v,-.14f),.33f,.39f,0xb63b25);
            beam(rail(x,u,.92f),rail(x,v,.92f),.19f,.17f,0xce4024);
            if(fine){
                beam(rail(x,u,.41f),rail(x,v,.41f),.145f,.14f,0xc34024);
                beam(rail(x,u,.98f),rail(x,v,.98f),.205f,.067f,0x4c2b2e);
                beam(rail(x,u,.11f),rail(x,v,.11f),.22f,.13f,0x803525);
            }
        }
    }
    for(int s:{-1,1}){
        float x=HalfWidth*s;
        for(int i=-4;i<=4;++i){
            V p=rail(x,i*.25f);
            post(p,.114f,1.08f,0xc74329);
            if(fine){
                post(p+V{0,0,.98f},.155f,.105f,0x452a2a);
                post(p+V{0,0,1.085f},.097f,.089f,0xd39850);
                post(p+V{0,0,.09f},.145f,.12f,0x5e3432);
            }
        }
        float y=float(Y)+s*3.24f;
        beam({X-1.93f,y,.98f},{X+1.93f,y,.98f},.45f,.27f,0x942e21);
        for(float a:{-1.f,1.f}){
            V p{float(X)+a*1.31f,y,-.55f};
            post(p,.206f,1.4f,0xa93520);
            post(p,.25f,.76f,0x482d29);
            post(p+V{0,0,1.1f},.29f,.19f,0xd34b29);
        }
    }

    // Pavilion above the pond. Raised eaves, overlapping roof washes and
    // exposed red brackets are modelled on all four sides.
    V o{ShrineX,ShrineY,4.73f};
    post(o-V{0,0,4},3.45f,3.98f,0x50443e);
    post(o,3.68f,.27f,0x9c4026);
    for(int s:{-1,1}){
        for(int k=0;k<2;k++){
            auto side=[&](float a,float b,float z){return o+(k?V{a,b*s,z}:V{b*s,a,z});};
            quad(side(-3,3,.27f),side(3,3,.27f),side(3,3,3.7f),side(-3,3,3.7f),colour(k?0xd69465:0xffddaa));
            for(int j=-2;j<=2;j++){
                post(side(j*1.5f,3,.27f),.12f,3.57f,0xb93822);
                if(fine&&j<2)quad(side(j*1.5f+.18f,3.02f,.92f),side(j*1.5f+1.32f,3.02f,.92f),
                    side(j*1.5f+1.32f,3.02f,2.81f),side(j*1.5f+.18f,3.02f,2.81f),colour(0x392c32));
                if(fine)post(side(j*1.5f,3.56f,.2f),.066f,1.03f,0xa83021);
            }
            beam(side(-3.65f,3.56f,1.13f),side(3.65f,3.56f,1.13f),.134f,.12f,0xd64424);
            beam(side(-3.45f,3.05f,3.63f),side(3.45f,3.05f,3.63f),.35f,.48f,0xbc391e);
            auto roof=[&](float u,float v){
                float w=4.98f-4.85f*v;
                return side(u*w,w,3.84f+v*(1.06f+1.75f*v)+.71f*(1-v)*u*u*u*u);
            };
            for(int i=-4;i<4;i++){
                float u=i*.25f,v=u+.25f;
                beam(roof(u,0),roof(v,0),.245f,.24f,0x682f26);
                for(int j=0;j<4;j++){
                    float a=j*.25f,b=a+.25f;
                    quad(roof(u,a),roof(v,a),roof(v,b),roof(u,b),colour(Color(k?0x343543:0x535863)*(.9f+.17f*noise(i,j))));
                }
            }
        }
    }
    post(o+V{0,0,6.52f},.17f,.49f,0xb68447);
    // Faceted mossy stones on the waterline and under the raised foundation.
    if(!fine)return;
    for(int i=0;i<66;i++){
        float x=-58+34*noise(i,101),s=i%3?1.f:-1.f;
        float y=rame::river(x);
        y+=s*(-edge(x,y)+.41f+1.61f*noise(i,107));
        if(abs(x-X)<2.13f)continue;
        float r=.43f+1.18f*noise(i,109);
        V p=at(x,y)-V{0,0,.68f};
        if(i<14){p=at(-47.1f+noise(i,123),8+i*.77f);p.z-=.36f;r=.52f+noise(i,32)*.49f;}
        if(casa::clear({p.x,p.y}))continue;
        V cap=p+V{.22f*r,0,r*(.77f+.56f*noise(i,114))};
        auto rim=[&](int j){float a=TwoPi*j/6;
            return p+V{r*cosf(a),.8f*r*sinf(a),r*(.39f+.32f*noise(i,j%6))};};
        for(int j=0;j<6;++j){
            V a=rim(j),b=rim(j+1),drop{0,0,r+1};
            quad(a,b,b-drop,a-drop,colour(mix(0x292731,0x756451,noise(j,i))));
            tri(a,b,cap,colour(mix(0x39402e,0x97903c,noise(i,j))));
        }
    }
}
}
