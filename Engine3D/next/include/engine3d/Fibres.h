#pragma once
#include <algorithm>
#include <cmath>
namespace engine3d::fibres {
struct Shape {float width,side,rise,drop,light;};
// Every offset is relative to the bind-pose arc length. u=0 remains
// attached to the skinned root even during maximum wind and saturation.
inline Shape ribbon(float u,float phase,float curl,float wet,float wind,float view){
 u=std::clamp(u,0.f,1.f);wet=std::clamp(wet,0.f,1.f);
 const float arc=4*u*(1-u),tip=u*u;
 const float wave=std::sin(phase+u*(3.2f+2.6f*curl));
 const float tuft=.5f+.5f*std::sin(phase*1.7f);
 const float side=.112f*wave*u*(1-.65f*wet)+.08f*tip*wind;
 const float width=1.f-(.43f+.26f*wet)*tip+.07f*arc*tuft;
 const float rise=.105f*arc*(.6f+tuft)*(1-.66f*wet);
 const float up=1-std::clamp(view,0.f,1.f);
 return {width,side,rise,tip*wet*(.09f+.07f*tuft),.84f+.18f*arc+.11f*tuft+.15f*up*up+.052f*wave};
}
}
