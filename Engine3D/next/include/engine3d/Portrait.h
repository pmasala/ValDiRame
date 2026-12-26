#pragma once
#include <algorithm>
#include <cmath>

namespace engine3d::portrait {
inline float sat(float x){return std::clamp(x,0.f,1.f);}
inline float sq(float x){return x*x;}
inline float ease(float x){x=sat(x);return x*x*(3-2*x);}
struct Tint {
 float r,g,b;
 Tint operator+(Tint q)const{return {r+q.r,g+q.g,b+q.b};}
 Tint operator*(float f)const{return {f*r,f*g,f*b};}
 Tint operator*(Tint q)const{return {r*q.r,g*q.g,b*q.b};}
};
struct Light {
 float key,view,halfway,sky; // dot products with the normal, signed
};
// Bounded wrap diffuse with separate transmission colours. RGB on input
// and output is display-referred, 1 = white. Tone mapping belongs downstream.
inline Tint skin(Tint base,Light n,float cheek,float cavity,float warmth=1.f){
 const float soft=ease(.53f+.56f*n.key);
 const float edge=sq(1-sat(n.view)),up=sat(.5f+.5f*n.sky);
 const float bounce=.74f+.22f*soft+.06f*up-.102f*sat(cavity);
 const float blush=sat(cheek)*sat(warmth);
 const float oil=sq(sq(sq(sq(sat(n.halfway)))))*(.55f+.45f*up);
 Tint diffuse=base*Tint{1.f+.044f*blush,1.016f-.096f*blush,1.045f-.075f*blush};
 return diffuse*bounce+Tint{.058f,.028f,.018f}*(sat(warmth)*edge*(1-soft))+
   Tint{.050f,.045f,.036f}*oil+Tint{.017f,.022f,.034f}*(1-soft);
}
// Signed tangent/half-vector alignment, two longitudinal lobes and a
// secondary cool reflection. U and V are local surface coordinates.
inline Tint hair(Tint base,Light l,float tangentHalf,float u,float v,float density,float wet=0){
 const float bend=std::sin(v*5.2f+u*1.6f);
 const float strand=std::sin(51*u+4*bend+1.6f*std::sin(19*u+v));
 const float a=tangentHalf+.22f+.055f*bend+.03f*strand;
 const float b=tangentHalf-.28f+.04f*bend;
 const float lobe=sq(sq(sat(1.f-(3.5f+4*sat(wet))*a*a)));
 const float other=sq(sat(1.f-3.1f*b*b));
 const float key=ease(.50f+.56f*l.key),edge=sq(1-sat(l.view));
 const float shine=sat(density)*(.27f+.73f*key)*(.35f+.65f*sat(l.view));
 return base*((.66f+.48f*key+.076f*l.sky+.074f*strand*sat(density))*(1-.23f*sat(wet)))+
   Tint{.235f,.127f,.058f}*(shine*lobe*(1+.35f*strand))+
   Tint{.069f,.066f,.085f}*(shine*other)+Tint{.235f,.158f,.085f}*(edge*sat(.4f+.62f*l.sky));
}
// Local iris-space x/y. +y is up. Preserve pupil detail; the key
// reflection follows the halfway vector rather than a fixed UV decal.
inline Tint cornea(Tint base,Light n,float x,float y,float opening,float glint=1){
 const float open=ease((opening-.03f)/.48f);
 const float ring=ease((x*x+y*y-.54f)/.51f);
 const float pupil=1-ease((x*x+y*y-.12f)/.15f);
 const float high=ease(.36f+1.06f*y);
 const float caustic=(1-high)*(1-ring)*(1-pupil);
 const float env=ease(.48f+.79f*n.sky)*(.16f+.84f*sat(n.view));
 const float sparkle=sq(sq(sq(sq(sq(sat(n.halfway))))));
 return base*((1-.37f*ring)*(.95f-.29f*pupil)+.12f*caustic)+
   Tint{.17f,.083f,.028f}*caustic+Tint{.048f,.082f,.122f}*(open*env)+
   Tint{.58f,.57f,.51f}*(open*sat(glint)*sparkle*sparkle);
}
}
