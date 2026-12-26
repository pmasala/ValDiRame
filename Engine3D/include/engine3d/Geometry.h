#pragma once
#include <cstdint>
#include <cstring>
#include <cmath>
#include <algorithm>

// Right handed world in metres. Forward is +X, screen right is +Y.
namespace engine3d {
using Pixel=uint32_t;
constexpr float Pi=3.14159265f, TwoPi=2*Pi;
struct V {
    float x=0,y=0,z=0;
    V operator+(V v) const {return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v) const {return {x-v.x,y-v.y,z-v.z};}
    V operator*(float s) const {return {x*s,y*s,z*s};}
};
inline float dot(V a,V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
inline float sq(float x){return x*x;}
inline float sat(float x){return std::clamp(x,0.f,1.f);}
inline float smooth(float x){x=sat(x);return x*x*(3-2*x);}
inline float lerp1(float x,float y,float a){return x+(y-x)*a;}
inline float noise(int x,int y){
    uint32_t n=uint32_t(x)*73856093u+uint32_t(y)*19349663u;
    n=(n^(n>>15))*2246822519u; return (n>>16)/65536.f;
}
struct Color {
    float r=0,g=0,b=0;
    Color()=default;
    Color(int c):r((c>>16)&255),g((c>>8)&255),b(c&255){}
    Color(float R,float G,float B):r(R),g(G),b(B){}
    Color operator+(Color c)const{return {r+c.r,g+c.g,b+c.b};}
    Color operator*(float t)const{return {r*t,g*t,b*t};}
    Color operator*(Color t)const{return {r*t.r,g*t.g,b*t.b};}
    Pixel pack()const{
        return 0xff000000u|Pixel(std::clamp(r,0.f,255.f))|(Pixel(std::clamp(g,0.f,255.f))<<8)|(Pixel(std::clamp(b,0.f,255.f))<<16);
    }
};
inline Color mix(Color a,Color b,float t){return a*(1-t)+b*t;}
inline Color unpack(Pixel p){return {float(p&255),float((p>>8)&255),float((p>>16)&255)};}
struct S {float x,y,q;};
struct Camera {
    V pos,right,forward,up;
    float focal,horizon;
    int w,h;
    S project(V p)const{
        const V v=p-pos;
        const float z=dot(v,forward);
        const float q=z>.08f ? 1.f/z : -1.f;
        return {w*.5f+dot(v,right)*focal*q,h*.5f-dot(v,up)*focal*q,q};
    }
    // Outward tolerance includes the half-pixel edges of clipped faces.
    bool intersects(V centre,V half)const{
        V d=centre-pos;
        float z=dot(d,forward)+std::abs(forward.x)*half.x+std::abs(forward.y)*half.y+std::abs(forward.z)*half.z;
        if(z<.078f)return false;
        if(std::abs(dot(d,right))>z*(w*.5f+2.f)/focal+std::abs(right.x)*half.x+std::abs(right.y)*half.y+.02f)return false;
        return std::abs(dot(d,up))<=z*(h*.5f+2.f)/focal+std::abs(up.x)*half.x+std::abs(up.y)*half.y+std::abs(up.z)*half.z+.02f;
    }
    void setup(int width,int height,V eye,float yaw,float pitch,float f){
        pos=eye; w=width; h=height;
        const float a=cosf(yaw),b=sinf(yaw),c=cosf(pitch),d=sinf(pitch);
        right={-b,a,0}; forward={a*c,b*c,d};up={-a*d,-b*d,c};
        focal=f;horizon=h*.5f+f*d/c;
    }
};
inline float recede(float start,float end,float d){return 1-smooth((d-start)/(end-start));}
// A shared stream of world-space triangles for the WebGL renderer.
// Position and pigment are six consecutive floats per vertex.
struct Vertex { V p; Color col; };
static_assert(sizeof(Vertex)==24);

// A local frame keeps the transform independent of skin and material.
struct LocalFrame {
    V anchor,F,L;
    float distance;
    LocalFrame(V p,float yaw,const Camera& cam):anchor(p),F{cosf(yaw),sinf(yaw),0},L{-F.y,F.x,0},distance(dot(p-cam.pos,cam.forward)){}
    V pos(float x,float y,float z)const{return anchor+F*x+L*y+V{0,0,z};}
};
struct Spin{
 float c,s;
 Spin(float a):c(cosf(a)),s(sinf(a)){}
 V yaw(V p)const{return {p.x*c-p.y*s,p.y*c+p.x*s,p.z};}
 V pitch(V p)const{return {p.x*c-p.z*s,p.y,p.z*c+p.x*s};}
 V roll(V p)const{return {p.x,p.y*c-p.z*s,p.z*c+p.y*s};}
};
} // namespace engine3d
