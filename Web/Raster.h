#pragma once
#include <cstdint>
#include <cstring>
#include <cmath>
#include <algorithm>

// Right handed world in metres. Forward is +X, screen right is +Y.
namespace valley {
using namespace std;
using Pixel=uint32_t;
constexpr int MaxPixels=1920*1080;
constexpr float Pi=3.14159265f, TwoPi=2*Pi;
struct V {
    float x=0,y=0,z=0;
    V operator+(V v) const {return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v) const {return {x-v.x,y-v.y,z-v.z};}
    V operator*(float s) const {return {x*s,y*s,z*s};}
};
float dot(V a,V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.f,1.f);}
float smooth(float x){x=sat(x);return x*x*(3-2*x);}
float lerp1(float x,float y,float a){return x+(y-x)*a;}
uint32_t seed;
float rnd(){seed=seed*1664525u+1013904223u;return (seed>>8)*(1.f/16777216);}
float noise(int x,int y){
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
        return 0xff000000u|Pixel(clamp(r,0.f,255.f))|(Pixel(clamp(g,0.f,255.f))<<8)|(Pixel(clamp(b,0.f,255.f))<<16);
    }
};
Color mix(Color a,Color b,float t){return a*(1-t)+b*t;}
Color unpack(Pixel p){return {float(p&255),float((p>>8)&255),float((p>>16)&255)};}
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
    void setup(int width,int height,V eye,float yaw,float pitch,float f){
        pos=eye; w=width; h=height;
        const float a=cosf(yaw),b=sinf(yaw),c=cosf(pitch),d=sinf(pitch);
        right={-b,a,0}; forward={a*c,b*c,d};up={-a*d,-b*d,c};
        focal=f;horizon=h*.5f+f*d/c;
    }
};
Camera cam;
Pixel pixels[MaxPixels];
float depth[MaxPixels];
float t,day,gold,wind,clockHour,camDistance;
bool rocks=false;
Color haze,tint;
V sun;
S disc;
int width,height;
float fog(float d){return sat((d-6)*.005f);}
Color lit(Color c,float d=0) {return mix(c*tint,haze,fog(d)*.72f);}

// Scanline spans interpolate reciprocal depth, including across very steep banks.
inline void triangle(S a,S b,S c,Pixel col) {
    if(a.q<=0 || b.q<=0 || c.q<=0) return;
    if((a.x<0&&b.x<0&&c.x<0)||(a.x>=width&&b.x>=width&&c.x>=width))return;
    if(a.y>b.y)swap(a,b);
    if(b.y>c.y)swap(b,c);
    if(a.y>b.y)swap(a,b);
    if(a.y>=height||c.y<=0||c.y-a.y<.001f)return;
    const float inv=1.f/(c.y-a.y);
    const float dx=(c.x-a.x)*inv, dq=(c.q-a.q)*inv;
    auto half=[&](S u,S v){
        int y0=max(0,int(ceilf(u.y-.5f))),y1=min(height,int(ceilf(v.y-.5f)));
        if(y1<=y0||v.y<=u.y)return;
        float idy=1.f/(v.y-u.y),bx=(v.x-u.x)*idy,bq=(v.q-u.q)*idy;
        for(int y=y0;y<y1;++y){
            const float sy=y+.5f;
            float l=a.x+dx*(sy-a.y),r=u.x+bx*(sy-u.y);
            float q=a.q+dq*(sy-a.y),z=u.q+bq*(sy-u.y);
            if(l>r){swap(l,r);swap(q,z);}
            int x0=max(0,int(ceilf(l-.5f))),x1=min(width,int(ceilf(r-.5f)));
            if(x1<=x0||r<=l)continue;
            const float step=(z-q)/(r-l);
            q+=(x0+.5f-l)*step;
            for(int i=y*width+x0,end=y*width+x1;i<end;++i,q+=step){
                if(q>depth[i]){
                    Pixel final=col;
                    if(rocks){
                        int x=i-y*width;
                        float s=noise((x-y/3)>>4,(y+x/3)>>5);
                        float fleck=noise((x+y/3)>>2,(y-x/2)>>4);
                        final=(unpack(col)*(.89f+s*.16f+fleck*.055f)).pack();
                    }
                    pixels[i]=final;depth[i]=q;
                }
            }
        }
    };
    half(a,b);half(b,c);
}
// A shared stream of world-space triangles for the WebGL renderer.
// Position and pigment are six consecutive floats per vertex.
struct Vertex { V p; Color col; };
static_assert(sizeof(Vertex)==24);
Vertex mesh[65536];
int vertices=0, mountainEnd=0;
bool gpu=false,overflow=false;
void record(V a,V b,V c,Color col){
    if(vertices+3>int(size(mesh))){ overflow=true;return; }
    mesh[vertices++]={a,col};mesh[vertices++]={b,col};mesh[vertices++]={c,col};
}
void tri(V a,V b,V c,Color color){
    if(gpu){ record(a,b,c,color);return; }
    triangle(cam.project(a),cam.project(b),cam.project(c),color.pack());}
void quad(V a,V b,V c,V d,Color color){
    if(gpu){ record(a,b,c,color);record(a,c,d,color);return; }
    S A=cam.project(a),B=cam.project(b),C=cam.project(c),D=cam.project(d);
    triangle(A,B,C,color.pack());triangle(A,C,D,color.pack());
}
void speck(S s,float radius,Pixel c){
    if(s.q<0 || radius<=0)return;
    int l=max(0,int(s.x-radius)),r=min(width,int(s.x+radius+1));
    for(int y=max(0,int(s.y-radius));y<min(height,int(s.y+radius+1));++y){
        for(int x=l;x<r;++x){
            int i=y*width+x;
            if(depth[i]<s.q && sq(x-s.x)+sq(y-s.y)<radius*radius){pixels[i]=c;depth[i]=s.q;}
        }
    }
}
constexpr int Tile=512;
Pixel brushes[10][Tile*Tile];
// Alpha-cutout botanical strokes, rendered in world space with a shared depth buffer.
void foliage(V p,float size,float ratio,int kind,float gain,float sway,bool flip=false,float left=0,float right=1){
    S b=cam.project(p);
    if(b.q<=0 || b.q>1.3f)return;
    S a=cam.project(p+V{0,0,size});
    if(a.q<=0)return;
    const float h=b.y-a.y;
    if(h<1||b.y<0||a.y>=height)return;
    float w=ratio*size*b.q*cam.focal;
    if(b.x+w<0||b.x-w>=width)return;
    float f=fog(1/b.q);
    const Color m=tint*(gain*(1-f)),add=haze*f;
    float inv=Tile/h;
    for(int y=max(0,int(a.y));y<min(height,int(b.y));++y){
        float v=clamp((y+.5f-a.y)*inv,0.f,float(Tile-1));
        float bend=sway*(1-v/Tile);
        float start=b.x+(a.x-b.x)*(1-v/Tile)-w*.5f+bend;
        float trim=(kind<3 && v>350.f) ? .26f:0.f;
        int x0=max(0,int(ceilf(start+w*max(left,trim)))),x1=min(width,int(ceilf(start+w*min(right,1-trim))));
        const int row=int(v)*Tile;
        const float step=Tile/w;
        float u=(x0-start)*step;
        for(int x=x0;x<x1;++x,u+=step){
            int i=y*width+x;
            if(depth[i]>=b.q)continue;
            int k=clamp(int(u),0,Tile-1);
            Pixel c=brushes[kind][row+(flip ? Tile-1-k : k)];
            if((c>>24)<100)continue;
            Color leaf=unpack(c);
            if(p.x<-18&&p.x>-59&&abs(p.y+2)<24&&(kind==1||kind==2||kind==5)&&v<350){
                float light=sat((leaf.r-38)/156);
                leaf=kind==1?mix(0x463018,0xffd24b,light*1.3f):mix(0x471327,0xff4b26,light);
            }
            pixels[i]=(leaf*m+add).pack();
            depth[i]=b.q;
        }
    }
}
}
