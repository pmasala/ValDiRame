#pragma once
#include "../Trail.h"
namespace casa {
struct Fitting {double u,v; int side; bool upstairs;};
constexpr Fitting fixtures[]={
    {0,0,0,false}, {-2,2.7,0,false},
    {-2.57,0,0,false},{2.57,0,0,false},
    {-Side,1.36,-1,false},{-Side,4.0,-1,false},
    {Side,1.36,1,false},{Side,4.05,1,false},
    {-1.85,Back,2,false},{.04,Back,2,false},
    {-Side,2.65,-1,true},{Side,2.65,1,true}
};
constexpr int N=sizeof fixtures/sizeof(Fitting);
struct Hardware{
    double open[N]{},goal[N]{};
    int sound=0,source=0;
};
inline Hardware hardware;
inline trail::Map upstairs,unlatched;
inline bool ready=false;
inline int firstBarrier=0;
inline void barrier(trail::Map& m,double u0,double v0,double u1,double v1,double pad=.34){
    m.add({site(.5*(u0+u1),.5*(v0+v1)),.5*(u1-u0)+pad,.5*(v1-v0)+pad});
}
inline void furnish(trail::Map& m){
    firstBarrier=m.count;
    // Leave a clear centre line every metre through each door and stair landing.
    barrier(m,-4.1,0,-.86,0);barrier(m,.86,0,4.1,0);
    for(double s:{-1.,1.}){
        barrier(m,s*Side,0,s*Side,Back);
        barrier(m,s*1.04,-2.62,s*1.04,0,.32);
    }
    barrier(m,-4.1,Back,4.1,Back);
    barrier(m,-4.1,2.7,-2.71,2.7,.32);barrier(m,-1.29,2.7,-.97,2.7,.32);
    barrier(m,-.97,2.7,-.97,Back,.32);
    barrier(m,-3.93,3.12,-2.81,5.1,.29);
    barrier(m,-4,.25,-3.36,2.51,.3);
    barrier(m,-2.28,.48,-1.33,1.34,.29);
    barrier(m,-1.25,.5,-1.07,1.22,.28);
    barrier(m,.42,4.36,2.16,5.26,.34);
    barrier(m,-.76,4.43,.25,5.18,.32);
    barrier(m,Stair,Bottom+.21,Stair,Back,.26);
    barrier(m,Stair,4.74,4.1,4.74,.22);
    upstairs.init();
    auto& a=upstairs;
    barrier(a,-Side,0,-Side,Back);barrier(a,Side,0,Side,Back);
    barrier(a,-4.1,1.04,4.1,1.04,.29);
    barrier(a,-4.1,4.56,4.1,4.56,.31);
    barrier(a,Stair,1.05,Stair,3.45,.24);
    barrier(a,-3.88,1.26,-2.23,1.82,.3);
    barrier(a,-3.92,3.59,-2.82,4.51,.29);
    barrier(a,-1.38,3.89,.38,4.47,.29);
    unlatched=m;
    ready=true;
}
inline void sync(trail::Map& m){
    if(!ready)return;
    m=unlatched;
    if(hardware.open[0]<.999)barrier(m,-.86,0,.86,0,.34);
    if(hardware.open[1]<.999)barrier(m,-2.71,2.7,-1.29,2.7,.32);
}
inline void reset(trail::Map& m){
    hardware={};loft[0]=loft[1]=false;
    hardware.open[1]=hardware.goal[1]=1;
    sync(m);
}
inline int nearby(const rame::Ford& w){
    if(w.current)return -1;
    auto q=local(w.bodies[0].xy);
    int id=-1; double best=1e3;
    for(int k=0;k<N;++k){
        auto f=fixtures[k];
        if(loft[0]!=f.upstairs)continue;
        if(k==1&&(!inside(w.bodies[0].xy)||q.x>-.98))continue;
        if(k==0&&std::abs(q.x)>1.05)continue;
        if(k>1 && std::abs(w.feet(0)-Floor-(loft[0]?Rise:0))>1.06)continue;
        double d=std::hypot(q.x-f.u,q.y-f.v);
        if(d> (k==0?2.45:k==1?1.48:1.55))continue;
        if(d<best){best=d;id=k;}
    }
    return id;
}
inline int use(rame::Ford& w,trail::Map& m){
    int i=nearby(w);
    if(i<0)return 0;
    auto f=fixtures[i];
    if(i<2&&hardware.goal[i]){
        for(int j:{0,1}){
            auto a=local(w.bodies[j].xy);
            if(!loft[j]&&std::abs(a.x-f.u)<(i?1.06:1.23)&&std::abs(a.y-f.v)<.48)return -1;
        }
    }
    hardware.goal[i]=1-hardware.goal[i];
    if(i<2 && !hardware.goal[i]){
        // Close the graph immediately so neither actor walks into a moving leaf.
        hardware.open[i]=std::min(.998,hardware.open[i]);sync(m);
    }
    ++hardware.sound;hardware.source=i;
    return i+1;
}
inline bool advance(trail::Map& m,double dt){
    bool update=false;
    for(int i=0;i<N;i++){
        double& o=hardware.open[i];
        if(o==hardware.goal[i])continue;
        double step=dt*(i==0?1.62:2.08);
        o+=std::clamp(hardware.goal[i]-o,-step,step);
        if(i<2&&o==1)update=true;
    }
    if(update)sync(m);
    return update;
}
inline double openness(){
    double s=.15+.47*hardware.open[0];
    for(int i=2;i<N;i++)s+=.22*hardware.open[i];
    return std::min(s,1.);
}
inline const trail::Map& layer(const trail::Map& m,int i){return loft[i]?upstairs:m;}
inline void arrive(int i,Point p){
    auto q=local(p);
    if(q.x>Stair&&q.x<Side&&q.y>Bottom&&q.y<4.64)loft[i]=q.y>=Top;
}
}
