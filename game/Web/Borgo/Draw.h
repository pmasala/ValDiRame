#pragma once
#include "Town.h"
#include "../House/Rooms.h"

namespace valley::town {
struct Facet {int16_t points[9]; uint16_t rgb;};
static_assert(sizeof(Facet)==20);
constexpr int OldEnd=800591;
struct Village {
    Facet faces[borgo::FaceCount];
    unsigned char occlusion[borgo::FaceCount-OldEnd][3];
};
inline Village source;
inline auto& data=source.faces;
inline bool loaded=false;
using borgo::House;
V point(const House& h,float u,float v,float z){
    return {float(h.x-h.s*u),float(h.y+h.s*v),float(h.z+z)};
}
// Group consecutive faces so that culling preserves every draw-order tie.
// Animated hinges and the GPU upload path never use the static bounds.
constexpr int Group=64;
struct Bounds {V centre,half;};
inline Bounds chunks[(borgo::FaceCount+Group-1)/Group];
inline void indexStaticFaces(){
    for(const auto& h:borgo::houses)for(int k=h.start;k<h.stop;k++){
        const auto& range=borgo::ranges[k];
        if(range.hinge>=0)continue;
        int end=range.first+range.count;
        for(int i=range.first;i+Group<=end;i+=Group){
            V lo{1e5f,1e5f,1e5f},hi{-1e5f,-1e5f,-1e5f};
            for(int j=i;j<i+Group;j++)for(int l=0;l<9;l+=3){
                const auto* v=data[j].points+l;
                V p=point(h,v[0]*.001f,v[1]*.001f,v[2]*.001f);
                lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
                hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
            }
            chunks[i/Group]={(lo+hi)*.5f,(hi-lo)*.5f+V{.005f,.005f,.005f}};
        }
    }
}
void batch(const House& h,int tier,int skip,int total){
    for(int k=h.start;k<h.stop&&total>0;k++){
        auto& range=borgo::ranges[k];
        if(range.tier!=tier)continue;
        if(skip>=range.count){skip-=range.count;continue;}
        float c=1,s=0,du=0,dv=0;
        if(range.hinge>=0){
            auto& hinge=borgo::hinges[range.hinge];
            double t=hinge.turn*rame::ease(borgo::state.open[hinge.id]);
            c=cos(t);s=sin(t);
            du=hinge.u*(1-c)+hinge.v*s;dv=hinge.v*(1-c)-hinge.u*s;
        }
        auto vertex=[&](const int16_t* v){
            float u=v[0]*.001f,y=v[1]*.001f;
            return point(h,c*u-s*y+du,s*u+c*y+dv,v[2]*.001f);
        };
        int n=min(total,range.count-skip);
        const bool fixed=!gpu&&range.hinge<0&&skip==0;
        for(int i=range.first+skip;i<range.first+skip+n;i++){
            if(fixed&&(i-range.first)%Group==0&&i+Group<=range.first+n){
                const auto& box=chunks[i/Group];
                if(!cam.intersects(box.centre,box.half)){i+=Group-1;continue;}
            }
            const auto& f=data[i];
            V a=vertex(f.points),b=vertex(f.points+3),d=vertex(f.points+6);
            Color col{(f.rgb>>11)*8.22f,((f.rgb>>5)&63)*4.046f,(f.rgb&31)*8.22f};
            if(gpu){
                int first=vertices;
                record(a,b,d,col);
                if(i>=OldEnd&&!overflow){
                    const auto* ao=source.occlusion[i-OldEnd];
                    for(int j=0;j<3;j++)mesh[first+j].col=col*(ao[j]*(1.f/255.f));
                }
                continue;
            }
            if(i>=OldEnd){
                const auto* ao=source.occlusion[i-OldEnd];
                col=col*((ao[0]+ao[1]+ao[2])*(1.f/765.f));
            }
            const bool light=h.id>=9&&((f.rgb>>11)==31)&&((f.rgb&31)==9||(f.rgb&31)==14);
            if(max({dot(a-cam.pos,cam.forward),dot(b-cam.pos,cam.forward),dot(d-cam.pos,cam.forward)})<.09f)continue;
            V p=(a+b+d)*(1.f/3);
            if(tier==2||tier==3||(abs(p.x-h.x)<h.a-.095&&abs(p.y-h.y)<h.b-.1&&p.z<h.z+4.4)){
                V fire=p-point(h,h.fx,h.fy,h.fz);
                float heat=(1.61f+.1f*sinf(t*8))/(1+dot(fire,fire));
                col=col*(Color(.62f+.34f*day,.5f+.41f*day,.37f+.49f*day)+Color(1,.51,.17)*heat);
            }else col=lit(col,max(.1f,dot(p-cam.pos,cam.forward)));
            if(light)col=Color(255,172,78);
            if(dot(a-cam.pos,cam.forward)>=.091f&&dot(b-cam.pos,cam.forward)>=.091f&&dot(d-cam.pos,cam.forward)>=.091f)
                triangle(cam.project(a),cam.project(b),cam.project(d),col.pack());
            else rooms::face(a,b,d,col,true);
        }
        skip=0;total-=n;
    }
}
void display(int only=0){
    if(!loaded)return;
    for(auto& h:borgo::houses){
        if(only?h.id!=only:(!gpu&&detailed(h.id)))continue;
        V base=point(h,0,0,2.1);
        float d=hypotf(base.x-cam.pos.x,base.y-cam.pos.y);
        if(d>148||dot(base-cam.pos,cam.forward)<(h.id>=9?-20:-10))continue;
        if(!gpu){
            const float shell=recede(118,148,d);
            const float bands[]={shell,recede(41,56,d),recede(22,33,d),recede(15,22,d),shell};
            for(int tier=0;tier<5;tier++){
                coverage=bands[tier];
                if(coverage>0)batch(h,tier,0,200000);
            }
            coverage=1;
        }
        if(d>31||h.id>=19||h.id==11||h.id==12||h.id==14||h.id==16||h.id==17)continue;
        const float glow=recede(22,31,d);
        for(int j=0;j<11;j++){
            float u=h.fx+(h.id==8?0:(j-5)*.043),v=h.fy+(h.id==8?(j-5)*.043:0);
            float z=h.fz-.18f,hh=.25f+.18f*noise(j,h.id)+.11f*sinf(t*11+j*1.7);
            for(float w:{1.f,.56f}){
                V a=point(h,u-.073*w,v-.064*w,z),b=point(h,u+.073*w,v+.064*w,z);
                V top=point(h,u+.05*sinf(t*8+j),v, z+hh*w*glow);
                rooms::face(a,b,top,w==1?Color(418,92,20):Color(429,236,63),true);
            }
        }
    }
}
}
API(villageData) void* villageData(){return &valley::town::source;}
API(villageSize) int villageSize(){return sizeof(valley::town::data)+sizeof(valley::town::source.occlusion);}
API(villageLoaded) void villageLoaded(){valley::town::indexStaticFaces();valley::town::loaded=true;}
API(district) int district(int id,int tier,int offset){
    using namespace valley;
    if(id<0||id>=borgo::M||tier<0||tier>4||offset<0)return 0;
    auto& h=borgo::houses[id];
    int n=0;
    for(int k=h.start;k<h.stop;k++)if(borgo::ranges[k].tier==tier)n+=borgo::ranges[k].count;
    if(offset==0)return n;
    vertices=0;overflow=false;gpu=true;
    town::batch(h,tier,offset-1,20000);
    gpu=false;return overflow?0:vertices;
}
