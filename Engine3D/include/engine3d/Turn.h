#pragma once
#include <algorithm>
#include <cmath>
namespace engine3d {
// Facing is a state, separate from the constrained displacement along a wall.
// At a hairpin retain the chosen side across the atan2 seam.
template<class Point> struct Turn {
    static double ease(double x){
        x=std::clamp(x,0.,1.);return x*x*(3.-2.*x);
    }
    static Point forward(double a){return {std::cos(a),std::sin(a)};}
    static Point left(Point p){return {-p.y,p.x};}
    static double angle(Point p){return std::atan2(p.y,p.x);}
    double rate=0, intent=0, side=-1;
    static double wrap(double x){return std::atan2(std::sin(x),std::cos(x));}
    Point drive(Point input,double& yaw,double speed,double dt,bool follow){
        const double demand=input.length();
        if(demand<.045){rate*=std::exp(-dt*28);return input;}
        double angleLeft=wrap(angle(input)-yaw);
        if(std::abs(angleLeft)>3.02)angleLeft=side*std::abs(angleLeft);
        else if(std::abs(angleLeft)>.18)side=std::copysign(1.,angleLeft);
        const double sharp=ease((std::abs(angleLeft)-.55)/1.45);
        // A fast approach needs room to decelerate before loading the inside pair.
        const double limit=(9.6-4.9*ease((speed-1.6)/3.7));
        const double want=std::clamp(angleLeft*15.,-limit,limit);
        rate+=std::clamp(want-rate,-dt*83,dt*83);
        double da=rate*dt;
        if(da*angleLeft>=0&&std::abs(da)>std::abs(angleLeft)){da=angleLeft;rate=0;}
        yaw=wrap(yaw+da);
        intent=angleLeft-da;
        // A tiny step around the pivot even when almost stationary.
        // Tight waypoints need a smaller turning radius than open terrain.
        double align=ease((1.79-std::abs(intent))/1.51);
        double pace=std::min(demand,.24+(demand-.24)*align);
        double arc=(follow?.29:.39)*sharp*std::min(1.,demand);
        return forward(yaw)*pace+left(forward(yaw))*(arc*side);
    }
};
}
