#pragma once
#include "Geometry.h"
namespace engine3d::motion {
// 81. Use the same continuous light field on separately modelled surfaces.
// The masks and palette are supplied by the rig. All colours are in 0..1.
struct Complexion {
    V pigment;
    float x,y,cheek,socket,seam,detail;
};
inline V skinLight(Complexion f,float key,float up,float view){
    float cheek=sat(f.cheek),rim=sq(1-sat(view));
    float form=std::clamp(.65f-.43f*f.x+.33f*f.y-.19f*sq(f.x),-.8f,1.f);
    float w=sat(f.seam)*(1-sat(f.detail));
    float light=lerp1(key,form,w);
    float wrap=smooth(.52f+.69f*light);
    float sky=lerp1(up,f.y,w);
    float diffuse=.732f+.244f*wrap+.042f*sky-.107f*sat(f.socket);
    V colour=f.pigment*diffuse;
    colour=colour+V{.041f,-.046f,-.029f}*(cheek*(.5f+.5f*wrap));
    colour=colour+V{.045f,.021f,.017f}*(rim*(1-w));
    return colour+V{.015f,.019f,.044f}*(1-wrap);
}
// 82. Disk in corneal coordinates. Wet highlight extends over the pupil,
// attenuated near the limbus and under the lid.
inline V irisLight(V pigment,float u,float v,float incidence,float opening,float glint){
    float rr=u*u+v*v;
    float pupil=1-smooth((rr-.11f)/.14f),rim=smooth((rr-.53f)/.44f);
    float visible=smooth((opening-.10f)/.42f)*(1-rim);
    float high=smooth((v+.3f)*1.6f);
    float pool=(1-high)*(1-pupil)*visible;
    float spark=std::exp(-31.f*(sq(u+.29f)+sq(v-.32f)));
    float light=visible*(spark+.24f*std::exp(-75.f*(sq(u-.35f)+sq(v+.21f))));
    return pigment*((1-.48f*pupil)*(1-.54f*rim)*(.87f+.22f*sat(incidence)))+
           V{.31f,.164f,.044f}*pool+V{.074f,.106f,.135f}*(high*visible)+
           V{.89f,.92f,.94f}*(light*sat(glint));
}
// 83. Hair in rest-space flow coordinates. Fade the narrow lobe before
// the projected period crosses Nyquist, keep the broader lock response.
struct Filament {V albedo;float along,across,periodPx,wet;};
inline V filament(Filament f,float key,float view,float halfCos,float sky){
    float wet=sat(f.wet),detail=smooth((f.periodPx-1.6f)/2.8f);
    float curve=std::sin(f.along*3.1f+.34f*std::sin(5*f.across));
    float lane=f.across+.13f*curve;
    float strand=std::sin(27*lane+.42f*std::sin(51*lane));
    float wave=.5f+.5f*std::cos(lane*5.8f-.42f*f.along);
    float keyBand=smooth(.50f+.94f*key);
    float h=halfCos-.67f+.11f*curve+.055f*strand*detail;
    float broad=sq(sat(1.f-6.f*h*h));
    float gloss=sq(sq(sat(1.f-(19+11*wet)*h*h)));
    float rim=sq(1-sat(view))*sat(sky+.55f);
    return f.albedo*((.69f+.47f*keyBand+.08f*sky+.125f*wave+.058f*strand*detail)*(1-.23f*wet))
        +V{.123f,.078f,.043f}*(broad*(.16f+.84f*wave)*(.43f+.41f*keyBand))
        +V{.095f,.074f,.066f}*(detail*gloss*sat(view)*(.67f+.33f*strand))
        +V{.29f,.182f,.10f}*rim;
}
inline V pendulum(float tip,float t,float u,float speed,float yaw){
    float w=sq(sat(tip));
    float swing=.005f*std::sin(3.35f*t-1.63f*tip+u)+.0023f*std::sin(5.4f*t-2.6f*tip+.4f*u);
    return V{-.012f*speed+.72f*swing,swing-.015f*yaw,.0018f*std::cos(t*3.8f-tip+u)}*w;
}
// 84. Projected width drives coverage. The water channel is coherent
// across neighbouring roots. Preserve the root position in every tier.
struct Lock { V centre,span;float edge,highlight; };
inline Lock curl(V centre,V span,V tangent,V normal,float u,float phase,
                 float wet,float lane,float pixels,float amplitude){
    u=sat(u);wet=sat(wet);lane=sat(lane);
    float free=smooth(u),arc=4*u*(1-u),detail=smooth((pixels-.4f)/2.75f);
    float sweep=phase+u*5.7f;
    float clump=wet*(.66f+.34f*lane);
    float lift=amplitude*detail*free*(1-.82f*clump);
    V p=centre+tangent*(lift*std::sin(sweep))+normal*(.55f*lift*std::cos(sweep));
    p.z-=amplitude*free*clump;
    float taper=1-free*(.54f*detail+.24f*clump);
    float thickness=taper*(1+clump*(.31f*lane-.12f)*arc);
    float sheen=(.09f+.15f*clump)*detail*arc*(.55f+.45f*std::cos(sweep+.27f));
    return {p,span*thickness,.95f-.066f*detail+.022f*lane,sheen};
}
}
