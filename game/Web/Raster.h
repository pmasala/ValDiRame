#pragma once
#include "../../Engine3D/include/engine3d/Raster.h"
#include "../../Engine3D/include/engine3d/Chase.h"
namespace valley {
using namespace std;
using namespace engine3d;
constexpr int MaxPixels=1920*1080;
uint32_t seed;
float rnd(){seed=seed*1664525u+1013904223u;return (seed>>8)*(1.f/16777216);}
Camera cam;
Pixel pixels[MaxPixels];
float depth[MaxPixels];
float t,day,gold,wind,clockHour,camDistance;
namespace pareti { Pixel shade(int x,int y,float q,Pixel base); }
bool rocks=false,highland=false;
namespace strati { Color paint(V p,V n,float d,Color base); }
namespace valichi { Pixel shade(V p,float d,Pixel base,int sx,int sy); }
// Fixed per-pixel coverage for the additive detail tiers. No frame counter.
float coverage=1;
Color haze,tint;
V sun;
S disc;
int width,height;
float fog(float d){return sat((d-6)*.005f);}
Color lit(Color c,float d=0) {return mix(c*tint,haze,fog(d)*.72f);}

inline RasterTarget surface(){return {pixels,depth,width,height};}
inline void triangle(S a,S b,S c,Pixel col){
    surface().triangle(a,b,c,col,coverage,[col](int x,int y,float q,Pixel& final){
        if(rocks||highland){
            V w=cam.pos+(cam.forward+cam.right*((x+.5f-.5f*width)/cam.focal)+cam.up*((.5f*height-y-.5f)/cam.focal))*(1/q);
            if(highland)final=valichi::shade(w,1/q,col,x,y);
            else{
                if(max(abs(w.x),abs(w.y))>125)return false;
                final=pareti::shade(x,y,q,col);
                if(q>.017f){
                    float scale=-1/sqrtf(max(.001f,sq(w.x)+sq(w.y)));
                    V n{.94f*w.x*scale,.94f*w.y*scale,.341f};
                    auto stone=strati::paint(w,n,1/q,unpack(final));
                    final=mix(unpack(final),lit(stone,1/q),.78f*recede(26,58,1/q)).pack();
                }
            }
        }
        return true;
    });
}
Vertex mesh[851968];
int vertices=0, mountainEnd=0;
bool gpu=false,overflow=false;
// Only the animated tail of the frame stream is indexed. Earlier ranges
// (terrain, village and doors) retain their original byte offsets.
bool shareActor=false,validateExpanded=false;
inline bool legacyMesh(){return gpu&&!shareActor&&!validateExpanded;}
int actorFirst=0,actorCount=0;
uint32_t actorIndices[851968];
uint16_t actorShort[851968];
// Skip only shells with a complete drawable replacement this frame.
int cpuRooms=0;
bool detailed(int id){return (cpuRooms&(1<<id))!=0;}
void record(V a,V b,V c,Color col){
    if(!appendTriangle(mesh,vertices,int(size(mesh)),actorIndices,actorCount,
                       int(size(actorIndices)),shareActor&&actorCount,a,b,c,col))overflow=true;
}
void tri(V a,V b,V c,Color color){
    if(gpu){ record(a,b,c,color);return; }
    triangle(cam.project(a),cam.project(b),cam.project(c),color.pack());}
void quad(V a,V b,V c,V d,Color color){
    if(gpu){ record(a,b,c,color);record(a,c,d,color);return; }
    S A=cam.project(a),B=cam.project(b),C=cam.project(c),D=cam.project(d);
    triangle(A,B,C,color.pack());triangle(A,C,D,color.pack());
}
void speck(S s,float radius,Pixel c){surface().speck(s,radius,c);}
// Same seed-free colour field as the shader. Clumps, slope and individual
// blades see a common wet or golden patch, irrespective of camera distance.
Color meadowColour(float x,float y){
    float patchHue=sinf(.61f*x+.28f*y)+.65f*sinf(.82f*y-.12f*x)+.31f*cosf(2.5f*x+1.6f*y);
    return mix(0x569b47,0xbdaa40,smooth((patchHue+.4f)/1.7f));
}
constexpr int Tile=512;
constexpr int Layers=50;
Pixel brushes[Layers][Tile*Tile];
// Alpha-cutout botanical strokes, rendered in world space with a shared depth buffer.
void foliage(V p,float size,float ratio,int kind,float gain,float sway,bool flip=false,float left=0,float right=1,float opacity=1){
    S b=cam.project(p);
    if(b.q<=0 || b.q>1.3f)return;
    S a=cam.project(p+V{0,0,size});
    if(a.q<=0)return;
    const float h=b.y-a.y;
    if(h<1||b.y<0||a.y>=height)return;
    float w=ratio*size*b.q*cam.focal;
    if(b.x+w<0||b.x-w>=width)return;
    float f=fog(1/b.q)*(1-.47f*smooth((cam.pos.z-24)/80));
    const Color m=tint*(gain*(1-f)),add=haze*f;
    const bool grass=kind>=6&&kind<10;
    const Color meadow=grass?meadowColour(p.x,p.y):Color{};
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
            if((c>>24)<100||(opacity<1&&noise(x,y)>=opacity))continue;
            Color leaf=unpack(c);
            if(grass&&!(kind==9&&leaf.r>205&&leaf.g>146)){
                float tone=.86f-.46f*(v/Tile)+.0018f*leaf.g;
                leaf=meadow*tone;
            }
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
