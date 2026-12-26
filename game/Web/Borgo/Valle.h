#pragma once
// Local grading and paths for the market, mountain hut and two shores.
// Coordinates stay in the same world as the original ford and the old bridge.
namespace borgo {
struct Footprint {double x,y,w,d;};
inline constexpr Footprint streetFurniture[]={
#include "Libro/obstacles.inc"
};
inline double plot(Point p,double x,double y,double w,double d){
    return std::max(std::abs(p.x-x)-w,std::abs(p.y-y)-d);
}
inline double link(Point p,Point a,Point b,double half=1.28){
    auto l=b-a;
    Point v=p-a;
    double f=std::clamp((l.x*v.x+l.y*v.y)/(l.x*l.x+l.y*l.y),0.,1.);
    Point e=v-l*f;
    if(std::abs(e.x)>half+1||std::abs(e.y)>half+1)return 0;
    return rame::ease((half+.54-e.length())/.96);
}
inline double street(Point p){
    double f=0;
    auto join=[&](Point a,Point b,double half=1.28){f=std::max(f,link(p,a,b,half));};
    if(p.x< -38&&p.y>4){
        join({-89,52},{-40,52},2.4);
        f=std::max(f,rame::ease(1-plot(p,-69,52,15.91,7.36)));
        join({-67,52},{-67,31});join({-67,31},{-72,16});join({-72,16},{-83,16});
        join({-83,12},{-83,24});join({-47,52},{-44,29});join({-44,29},{-41,25});
    }
    if(p.y<2&&p.x>-7){
        join({0,-1},{6,-29});join({6,-29},{19,-51});join({19,-51},{48,-43});join({48,-43},{84,-45});join({84,-45},{84,-36});
    }
    if(p.x>49&&p.y>17){
        join({59,23},{70,25});join({70,25},{86,31});join({86,31},{102,26});
    }
    if((p.x<-42&&p.y>7)||(p.x>58&&p.y>19)||(p.y<-40&&p.x>0)){
        for(int i=7;i<M;i++){
            auto& h=houses[i];if(h.id>=19)break;
            auto q=h.local(p);
            if(q.y>=-h.b-11&&q.y< -h.b+.46)f=std::max(f,rame::ease(2.-std::abs(q.x)));
        }
    }
    return f;
}
inline double landscape(Point p,double z){
    if(p.x<-42&&p.y>10){
        z+=(4.65-z)*rame::ease(1-plot(p,-69,52,17.4,8.48)/6.);
        z+=(1.25-z)*rame::ease(1-plot(p,-83,21,9,6.6)/4.3);
    }
    if(p.x>0&&p.y<-33){
        z+=3.92*rame::ease(1-plot(p,19,-62,6,5)/22.);
        if(std::abs(p.x-84)<6&&p.y< -34.5)z+=(.55-z)*rame::ease(1-plot(p,84,-39,3.8,2)/2.45);
    }
    for(int i=7;i<M;i++){
        auto& h=houses[i];if(h.id>=19)break;
        double d=plot(p,h.x,h.y,h.a+1.62,h.b+2.6);
        if(d<3.19)z+=(h.z-z)*rame::ease(1-d/3.19);
    }
    return z;
}
inline double wharf(Point p,double z){
    double u=std::abs(p.x-84);
    if(u<2.11&&p.y>=-40.06&&p.y<=-27.29)return .65;
    if(p.x>86&&p.x<88.47&&p.y< -35.45&&p.y> -39.56)return .69;
    u=std::abs(p.x-86);
    if(u<7.5&&p.y>=28.704&&p.y<=32.73)return 1.025;
    if(p.y<28.704&&p.y>26.28&&u<2.19){
        int i=int((28.71-p.y)/.411);
        if(u<2.21-.088*i)return .94-.157*i;
    }
    return z;
}
inline bool commons(Point p,bool tree){
    double margin=tree?1.8:0.;
    if(street(p)>(tree?.003:.22))return true;
    if(plot(p,-69,52,15.96,7.2)<margin||plot(p,84,-35,5,7)<margin||plot(p,86,30,8,2.88)<margin)return true;
    if(tree&&(plot(p,-83,20,9,8)<1.86||plot(p,19,-49,5.6,7.8)<2.9||plot(p,-83,10,5,4)<1.94))return true;
    for(int i=7;i<M;i++){
        auto& h=houses[i];if(h.id>=19)break;
        if(plot(p,h.x,h.y,h.a+1.25,h.b+1.67)<margin)return true;
    }
    return false;
}
}
