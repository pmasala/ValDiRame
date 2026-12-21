#pragma once
#include "Actors.h"
namespace valley {
void water(const rame::Ford& world){
    const int first=max(0,int(cam.horizon)+1);
    Color blue=mix(0x102336,0x457283,day);
    for(int y=first;y<height;y++){
        float q=((y-height*.5f)*cam.up.z/cam.focal-cam.forward.z)/cam.pos.z;
        if(q<.005f)continue;
        float d=1.f/q;
        float ripple=sinf(1.47f*d-t*2.7f)+.6f*cosf(5.47f*d+t*2.36f)+.21f*sinf(d*15+t*2);
        float spec=sat(1.f-abs(ripple)*.7f);
        int ry=clamp(int(2*cam.horizon-y+ripple*4),0,max(0,first-1));
        for(int x=0;x<width;x++){
            int i=y*width+x;
            if(q<=depth[i])continue;
            float lateral=(x-width*.5f)/cam.focal;
            float wx=cam.pos.x+(cam.forward.x+cam.right.x*lateral+cam.up.x*((height*.5f-y)/cam.focal))*d;
            float wy=cam.pos.y+(cam.forward.y+cam.right.y*lateral+cam.up.y*((height*.5f-y)/cam.focal))*d;
            if(abs(wx)>125||abs(wy)>48)continue;
            float grain=noise((x+int(t*4))>>4,y);
            float wave=ripple+.63f*(grain-.5f);
            int rx=clamp(x+int(5*wave),0,width-1);
            Color reflection=unpack(pixels[ry*width+rx]);
            float dist=abs(x-disc.x+wave*width*.041f)/width;
            float zenith=disc.q>0 ? sat(1-dist*5.9f):0;
            Color c=mix(blue,reflection,.28f+.24f*sat(d*.04f)+.044f*wave);
            if(depth[i]>0)c=mix(c,unpack(pixels[i]),.35f*sat(1-abs(q/depth[i]-1)*4));
            c=mix(c,0xec8862,zenith*zenith*gold*.63f);
            if(disc.q>0 && dist<.016f+.023f*(spec+.4f*grain))c=mix(c,0xffdb89,(.39f+.55f*spec)*gold);
            c=c+Color(8,10,12)*(wave*.65f*day);
            if(grain>.96f && spec>.74f)c=c+Color(42,45,36)*day;
            pixels[i]=c.pack();depth[i]=q;
        }
    }
    for(int k=0;k<23;++k){
        float x=-7.f+k*1.63f+2*sinf(t*.61f+k*.04f);
        float y=float(rame::river(x))+2.37f*sinf(k*13.f+t*.2f);
        for(auto& actor:world.bodies){
            float d=hypotf(actor.xy.x-x,actor.xy.y-y);
            y+=(actor.xy.y>y?-1:1)*1.8f*sat(1-d/3);
        }
        V p{x,y,.018f};
        float dir=cosf(t*.61f+k*.04f)>0?1:-1;
        tri(p+V{.17f*dir,0,0},p+V{-.17f*dir,.054f,0},p+V{-.14f*dir,-.054f,0},lit(0x32484b));
        tri(p+V{-.07f*dir,0,0},p+V{-.24f*dir,.064f,0},p+V{-.24f*dir,-.064f,0},lit(0x385058));
    }
    for(auto& ring:world.ripples)if(ring.age<1){
        float r=.12f+1.22f*ring.age;
        auto atRadius=[&](int i,float w){float a=TwoPi*i/36;return V{float(ring.xy.x)+w*cosf(a),float(ring.xy.y)+w*sinf(a),.024f};};
        for(int i=0;i<36;i++){
            float big=r+.056f*(1.f-ring.age);
            if((i%8)==0)continue;
            quad(atRadius(i,r),atRadius(i,big),atRadius(i+1,big),atRadius(i+1,r),lit(mix(0xffefd0,0x95afb2,ring.age)));
        }
    }
}
float moveAmount[2],heading[2],lastStride[2];
V focus;
bool firstFrame=true;
void render(const rame::Ford& sim,int w,int h,float yaw,float pitch,float distance,float dt){
    width=w;height=h;
    t=sim.seconds;clockHour=sim.hour;
    wind=t*2.4f+.42f*sinf(t*.59f);
    int current=sim.current;
    auto active=sim.bodies[current].xy;
    V target{float(active.x),float(active.y),max(.36f,float(sim.feet(current))+(current?.81f:1.04f))};
    const float easeTime=1-expf(-dt*12.5f);
    focus=firstFrame?target:focus+(target-focus)*easeTime;
    V eye=focus-V{cosf(yaw)*cosf(pitch),sinf(yaw)*cosf(pitch),sinf(pitch)}*distance;
    eye.z=max(eye.z,max(.55f,ground(eye.x,eye.y)+.65f));
    float focal=max(w*.724f,h*.99f);
    cam.setup(w,h,eye,yaw,pitch,focal);
    memset(depth,0,width*height*sizeof(float));
    atmosphere();mountains();terrain();village();forest(sim);water(sim);wildlife(sim);
    for(int i=0;i<2;++i){
        auto& body=sim.bodies[i];
        float v=sat((float(body.stride)-lastStride[i])/max(.001f,dt*7));
        lastStride[i]=body.stride;
        moveAmount[i]=lerp1(moveAmount[i],v,easeTime);
        float a=body.yaw-heading[i];
        heading[i]+=atan2f(sinf(a),cosf(a))*easeTime;
        Rig r({float(body.xy.x),float(body.xy.y),float(sim.feet(i))},heading[i]);
        if(i==0)traveller(r,body.stride,moveAmount[i],sim.swimming(i));
        else bernard(r,body.stride,moveAmount[i]);
    }
    firstFrame=false;
    for(int k=0;k<260;k++){
        float x=noise(k,9)*53-24+sinf(t*.32f+k),y=noise(k,5)*48-23+t*.16f;
        y-=48*floorf((y+23)/48);
        S p=cam.project({x,y,1.3f+noise(k,17)*4+.41f*sinf(t*1.1f+k)});
        if(p.q>0 && p.q<.4f){
            float size=(.78f+sat(14*p.q))*(.7f+.25f*cosf(k*17+t*1.7f));
            speck(p,size,Color(0xffde8a).pack());
        }
    }
}
}

API(prepare) void prepare(){valley::prepare();}
API(texture) unsigned char* texture(int n){
    if(n<0||n>=10)return nullptr;
    return reinterpret_cast<unsigned char*>(valley::brushes[n]);
}
API(frame) unsigned char* frame(int w,int h,float yaw,float pitch,float distance,float dt){
    if(w<1||h<1||w>2048||h>2048||w*h>valley::MaxPixels)return nullptr;
    valley::render(world,w,h,yaw,pitch,distance,dt);
    return reinterpret_cast<unsigned char*>(valley::pixels);
}
