#pragma once
#include "Ford.h"
// U increases to the right as seen from the bridge. V runs into the house.
namespace casa {
using rame::Point;
constexpr double X=-49,Y=22, Ground=2.72, Floor=Ground+.78, Rise=2.46;
constexpr double Front=0,Back=5.30,Side=4.1,Stair=2.32,Bottom=1.23,Top=3.48;
inline Point local(Point p){return {X-p.x,p.y-Y};}
inline Point site(double u,double v){return {X-u,Y+v};}
inline bool inside(Point p){auto q=local(p);return std::abs(q.x)<Side&&q.y>=0&&q.y<Back;}
inline bool close(Point p){auto q=local(p);return std::abs(q.x)<4.8&&q.y>-3.3&&q.y<5.9;}
inline bool clear(Point p){
    auto q=local(p);
    return (std::abs(q.x)<6.4&&q.y>-4.5&&q.y<7.7) ||
        (std::abs(q.x)<1.9&&p.y>4.8&&q.y<=-4.5);
}
inline double grade(Point p,double h){
    if(p.y<5.8||p.y>33||std::abs(p.x-X)>10)return h;
    auto q=local(p);
    double width=1.35+4.4*rame::ease((p.y-15)/4.);
    double w=rame::ease((width+2.6-std::abs(q.x))/2.6)*rame::ease((33-p.y)/4.5)*rame::ease((p.y-5.8)/2.2);
    return h+w*(.57+(Ground-.57)*rame::ease((p.y-5.8)/12.)-h);
}
inline bool loft[2]{};
inline bool stairs(Point q){return q.x>Stair&&q.x<Side&&q.y>Bottom&&q.y<Top;}
inline double tread(double y){return Rise*std::clamp((y-Bottom)/(Top-Bottom),0.,1.);}
inline double surface(Point p,double base,bool attic=false){
    Point q=local(p);
    if(inside(p)){
        if(stairs(q))return Floor+tread(q.y);
        return Floor+(attic?Rise:0);
    }
    if(std::abs(q.x)<1.17&&q.y>=-2.62&&q.y<0)
        return Ground+.78*std::clamp((q.y+2.62)/1.31,0.,1.);
    return base;
}

}
