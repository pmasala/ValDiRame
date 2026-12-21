#pragma once
#include "Ford.h"

namespace garden {
using rame::Point;
constexpr double X=-49,Y=-2.66,Span=8.5,HalfWidth=1.6;
constexpr double ShrineX=-54,ShrineY=15;
inline double bank(Point p){
    double pool=rame::ease((p.x+48)/12)*rame::ease((-p.x-18)/13);
    return rame::bank(p)-10.6*pool;
}
inline double bed(Point p){
    double ground=rame::terrainAt(p,garden::bank(p));
    if(p.x<-42&&p.y>4){
        double r=std::hypot((p.x-ShrineX)*.88,p.y-ShrineY);
        ground+=3*rame::ease((11-r)/7);
    }
    // Grade the last two metres on each shore into the timber threshold.
    double s=std::abs(p.y-Y),x=std::abs(p.x-X);
    if(x<HalfWidth+1&&s>Span-1.6&&s<Span+2){
        double k=rame::ease(HalfWidth+1-x)*rame::ease((Span+2-s)*.5)*rame::ease((s-Span+1.6)/1.3);
        ground+=k*(.57-ground);
    }
    return ground;
}
inline double deck(double s){
    double u=s/Span;
    return 1.65-1.08*u*u;
}
inline double walk(Point p){
    double y=std::abs(p.y-Y),x=std::abs(p.x-X);
    if(x<=HalfWidth&&y<=Span)return deck(y);
    return bed(p);
}
inline bool clearPath(Point p){
    return (std::abs(p.x-X)<2.65&&std::abs(p.y-Y)<Span+3)||
           (std::abs(p.x-ShrineX)<4.4&&std::abs(p.y-ShrineY)<4);
}
}
