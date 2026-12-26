#pragma once
#include "Performance.h"
namespace engine3d::studio {
// Retain the authored delta in the centre of each feature. Outside it,
// transition to the common smooth support to avoid hard lighting seams.
struct Patch {
    V centre,radii; float inner,outer;
    float weight(V local)const{
        V p=local-centre;
        float r=sq(p.x/std::max(.0001f,radii.x))+sq(p.y/std::max(.0001f,radii.y))+sq(p.z/std::max(.0001f,radii.z));
        return 1-smooth((r-inner)/std::max(.0001f,outer-inner));
    }
};
inline V supportNormal(V normal,V pos,V centre,V axes,float weight){
    V q=pos-centre;
    V n=unit({q.x/std::max(.0001f,sq(axes.x)),q.y/std::max(.0001f,sq(axes.y)),q.z/std::max(.0001f,sq(axes.z))},normal);
    return unit(normal+(n-normal)*sat(weight),normal);
}
inline float eyeTravel(float request,float margin){
    if(margin<=0)return 0;
    return margin*std::tanh(request/margin);
}
}
