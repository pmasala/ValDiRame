#pragma once
#include "Ford.h"
#include <cstdint>

// The walking surface uses the same diagonal as the indexed terrain.
// This table is populated once from the original mesh, after the valley
// has been seeded. Indoor maps and native simulations need no table.
namespace pendici {
using rame::Point;
constexpr int Extent=158, N=2*Extent+1;
inline float land[N][N],rock[N][N];
// Grid at 1 metre intervals. Use the same triangle diagonal for contacts,
// camera and renderer, even across the four sides of the old village map.
constexpr int Rim=407, Range=450, Size=2*Range+1;
inline float alpine[Size][Size];
inline bool ready=false,baked=false;
inline bool outside(Point p){return std::max(std::abs(p.x),std::abs(p.y))>125;}
inline Point confine(Point p){
    double r=p.length();
    return r>Rim?p*(Rim/r):p;
}
inline bool near(Point p){return p.x*p.x+p.y*p.y>=86*86;}
template<int D> inline float sample(const float (&field)[D][D],Point p){
    constexpr int Extent=D/2,N=D;
    double x=std::clamp(p.x+Extent,0.,N-1.),y=std::clamp(p.y+Extent,0.,N-1.);
    int i=std::min(int(x),N-2),j=std::min(int(y),N-2);
    float u=x-i,v=y-j;
    float a=field[i][j],b=field[i+1][j],c=field[i+1][j+1],d=field[i][j+1];
    return u>=v?a+u*(b-a)+v*(c-b):a+u*(c-d)+v*(d-a);
}
inline float floorZ(Point p){
    return baked&&outside(p)?sample(alpine,p):sample(land,p);
}
inline float slope(Point p){
    float x=floorZ({p.x+.85,p.y})-floorZ({p.x-.85,p.y});
    float y=floorZ({p.x,p.y+.85})-floorZ({p.x,p.y-.85});
    return std::sqrt(x*x+y*y)/1.7f;
}
// Distance to an exposed face, in sixteenths of a metre. Mesh samples
// are dilated for the running dog's muzzle and the walker's stride.
constexpr int Q=4,Half=144*Q,D=2*Half+1;
inline uint8_t distanceField[D][D];
inline float clearance(Point p){
    if(!ready||std::abs(p.x)>=143||std::abs(p.y)>=143||p.x*p.x+p.y*p.y<92*92)return 15.f;
    double x=std::clamp(p.x*Q+Half,0.,D-1.),y=std::clamp(p.y*Q+Half,0.,D-1.);
    int i=std::min(int(x),D-2),j=std::min(int(y),D-2);
    float u=x-i,v=y-j;
    auto& a=distanceField[i];auto& b=distanceField[i+1];
    return ((1-u)*((1-v)*a[j]+v*a[j+1])+u*((1-v)*b[j]+v*b[j+1]))/16.f;
}
constexpr float Padding=1.14f;
inline Point normal(Point p){
    Point n{clearance({p.x+.18,p.y})-clearance({p.x-.18,p.y}),
            clearance({p.x,p.y+.18})-clearance({p.x,p.y-.18})};
    double l=n.length();
    return l>.001?n*(1/l):p*(-1/std::max(p.length(),1.));
}
inline bool crosses(Point a,Point b,double margin=0){
    if(!ready||(a.x*a.x+a.y*a.y<92*92&&b.x*b.x+b.y*b.y<92*92))return false;
    Point v=b-a; double length=v.length();
    // Walk the swept segment, taking long steps only in empty space.
    for(double d=0;d<length;){
        double gap=clearance(a+v*(d/length))-Padding-margin;
        if(gap<=0)return true;
        d+=std::max(.06,gap*.68);
    }
    return clearance(b)<=Padding+margin;
}
}
