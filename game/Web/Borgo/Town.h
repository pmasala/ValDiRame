#pragma once
#include "Ford.h"
#include <cstdint>
namespace borgo {
using rame::Point;
struct Block {double u,v,z,x,y,top;};
struct Level {double u,v,x,y,z;};
struct Hinge {double u,v,z,turn; int id;};
struct Opening {double u,v,z,width,height,seconds; int first,count,door,side;};
struct House {
    int id; double x,y,s,z,a,b,entry,fx,fy,fz;
    int first,base,doors,start,last,end,limit,stop;
    Point local(Point p)const{return {(x-p.x)*s,(p.y-y)*s};}
    Point site(double u,double v)const{return {x-u*s,y+v*s};}
};
struct Range {int tier,hinge,first,count;};
#include "Town.inc"
constexpr int N=sizeof(openings)/sizeof(*openings), M=sizeof(houses)/sizeof(*houses);
struct State {
    double open[N]{},goal[N]{},feet[2]{};
    double pitch=0;
    int sound=0,source=-1,revision=0;
};
inline State state;
}
#include "Valle.h"
namespace borgo {
inline int index(Point p){
    if(p.y< -71||p.y>74||p.x< -94||p.x>109||(p.y<10&&p.y> -50))return -1;
    for(int k=0;k<M;k++){
        auto& h=houses[k];if(h.id>=19)break;auto q=h.local(p);
        if(std::abs(q.x)<h.a+1.65&&q.y>-(h.id==3?8.:h.b+3.4)&&q.y<h.b+1.35)return k;
    }
    return -1;
}
inline bool inside(Point p){
    int i=index(p);if(i<0)return false;
    auto& h=houses[i];auto q=h.local(p);
    return (h.id==7&&q.x>1.25&&q.x<3.04&&q.y>-4.29&&q.y<-2.84)|| (std::abs(q.x)<h.a&&std::abs(q.y)<h.b&&!(h.id==8&&q.x<.9&&q.y<-1.87));
}
inline double oldRoad(Point p){
    if(p.y<14||p.y>67||p.x<-51||p.x>36)return 0;
    auto strip=[](double t,double w){return rame::ease((w+.59-std::abs(t))/.94);};
    double f=0;
    if(p.x>-42&&p.x<34)f=strip(p.y-52,2.4);
    if(p.y<53){
        if(p.y>=22)f=std::max(f,strip(p.x-4,1.66));
        if(p.y>=21)f=std::max(f,strip(p.x-26,1.51));
        f=std::max(f,strip(p.x+41,1.59));
        if(p.x<-40)f=std::max(f,strip(p.y-15,1.27));
    }
    for(auto& h:houses){
        if(h.id>=9)break;
        auto q=h.local(p);
        if(q.y>-14.1&&q.y<=-h.b+.5){
            f=std::max(f,strip(q.x-h.entry,1.2));
            if(h.id==8)f=std::max(f,strip(q.x-3.42,1.85));
            if(h.id==7)f=std::max(f,strip(q.x+3.88,1.12));
        }
    }
    return f;
}
inline double road(Point p){return std::max(oldRoad(p),street(p));}
inline double grade(Point p,double z){
    z=landscape(p,z);
    if(p.y<25||p.y>79||p.x<-44||p.x>44)return z;
    for(auto& h:houses){
        if(h.id>=9)break;
        auto q=h.local(p);
        double d=std::max(std::abs(q.x)-h.a-1.6,std::abs(q.y)-h.b-1.35);
        if(q.y<0&&std::abs(q.x)<h.a+2.1)d=std::max(std::abs(q.x)-h.a-1.62,-q.y-(h.id==3?8.:h.b+3.));
        // Recess earth slightly where cellar slabs would otherwise be coplanar.
        if(h.id>=6&&std::abs(q.x)<h.a+1.1&&std::abs(q.y)<h.b+1.1){
            z=h.z-.074;continue;
        }
        if(d<3.6)z+=(h.z-z)*rame::ease(1-d/3.6);
    }
    return z;
}
inline bool clear(Point p,bool trunk){
    if(commons(p,trunk)||oldRoad(p)>(trunk?.003:.22))return true;
    if(p.y<29||p.y>74)return false;
    for(auto& h:houses){
        if(h.id>=9)break;
        auto q=h.local(p);double margin=trunk?2.45:.63;
        if(std::abs(q.x)<h.a+margin&&q.y<h.b+margin&&q.y>-(h.id==3?7.2:h.b+1.58)-margin)return true;
    }
    return false;
}
inline double approach(Point p){
    if(p.y< -77||p.y>77)return 0;
    double f=0;
    for(auto& h:houses){
        if(h.id>=19)break;
        auto q=h.local(p);
        double d=std::max(std::abs(q.x)-h.a,std::abs(q.y)-h.b);
        if(h.id==3&&q.y<0&&std::abs(q.x)<2.1)d-=3.34;
        if(h.id==7&&q.y<0)d-=.98;
        f=std::max(f,rame::ease((4.8-d)/3.2));
    }
    return f;
}
// Collision and height queries share the original metric platforms, including risers.
inline double level(const House& h,Point q,double z){
    double best=0;
    for(int k=h.base;k<h.end;k++){
        auto& p=levels[k];
        if(p.z<=z+.256&&p.z>best&&q.x>=p.u&&q.y>=p.v&&q.x<=p.x&&q.y<=p.y)best=p.z;
    }
    return best;
}
inline bool threshold(const Opening& o,Point p,double z,double margin){
    if(z>o.z+o.height*.5-.045||z+1.64<o.z-o.height*.5)return false;
    double u=std::abs(p.x-o.u),v=std::abs(p.y-o.v);
    if(o.side%2)std::swap(u,v);
    return u<o.width*.5+.14&&v<margin;
}
inline bool roomFor(const House& h,Point q,double z,bool routing=false){
    for(int k=h.first;k<h.last;k++){
        auto& b=blocks[k];
        if(b.top<=z+.023||b.z>z+1.714)continue;
        double u=std::max({0.,b.u-q.x,q.x-b.x}),v=std::max({0.,b.v-q.y,q.y-b.y});
        if(u*u+v*v<.198*.198)return false;
    }
    if(routing)return true;
    for(int k=h.doors;k<h.limit;k++){
        auto& o=openings[k];
        if(!o.door||state.open[k]>.995)continue;
        if(threshold(o,q,z,.205))return false;
    }
    return true;
}
inline bool canStep(Point p,double& z,bool routing=false){
    int k=index(p);
    if(k<0){if(z>.29)return false;z=0;return true;}
    auto& h=houses[k];auto q=h.local(p);
    double next=level(h,q,z);
    if(std::abs(next-z)>.281||!roomFor(h,q,next,routing))return false;
    z=next;return true;
}
inline Point move(int i,Point a,Point b){
    auto& z=state.feet[i];
    if(canStep(b,z))return b;
    if(canStep({a.x,b.y},z))return {a.x,b.y};
    if(canStep({b.x,a.y},z))return {b.x,a.y};
    return a;
}
inline int near(const rame::Ford& w){
    if(w.current)return -1;
    auto p=w.bodies[0].xy;
    int id=index(p);if(id<0)return -1;
    auto& h=houses[id];auto q=h.local(p);
    int target=-1;double best=1e6;
    for(int k=h.doors;k<h.limit;k++){
        auto& o=openings[k];double dz=o.z-state.feet[0]-1.38;
        bool above=state.pitch>.26&&!o.door&&dz>.78;
        if(dz< -1.32||dz>(above?3.9:1.55))continue;
        double d=std::hypot(q.x-o.u,q.y-o.v);
        if(d>(o.door?2.16:1.88))continue;
        d+=.18*std::abs(dz)-(o.door?.28:0.)-(above?2.45:0.);
        if(d<best){best=d;target=k;}
    }
    return target;
}
inline int use(const rame::Ford& w){
    int k=near(w);if(k<0)return 0;
    auto& h=houses[index(w.bodies[0].xy)];auto& o=openings[k];
    if(o.door&&state.goal[k])for(int j:{0,1})
        if(threshold(o,h.local(w.bodies[j].xy),state.feet[j],.43))return -1;
    state.goal[k]=1-state.goal[k];
    ++state.sound;state.source=k;
    return k+13;
}
inline void advance(double dt){
    for(int k=0;k<N;k++)if(state.open[k]!=state.goal[k]){
        double t=dt/openings[k].seconds;
        state.open[k]+=std::clamp(state.goal[k]-state.open[k],-t,t);
        ++state.revision;
    }
}
inline double openness(const House& h){
    double v=.12;
    for(int k=h.doors;k<h.limit;k++)v+=(openings[k].door?.38:.18)*state.open[k];
    return std::min(v,1.);
}
}
