#pragma once
#include "Geometry.h"

namespace engine3d {
// Borrowed row-major surfaces. Larger reciprocal depth wins. The fragment
// callback may discard a sample before either buffer has been modified.
struct RasterTarget {
    Pixel* pixels;
    float* depth;
    int width,height;
    // Scanline spans interpolate reciprocal depth, including across very steep banks.
    template<class Shade>
    inline void triangle(S a,S b,S c,Pixel col,float coverage,Shade&& shade) const {
        using namespace std;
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
                    if(q>depth[i]&&(coverage>=1||noise(i-y*width,y)<coverage)){
                        Pixel final=col;
                        if(!shade(i-y*width,y,q,final))continue;
                        pixels[i]=final;depth[i]=q;
                    }
                }
            }
        };
        half(a,b);half(b,c);
    }
    void speck(S s,float radius,Pixel c) const {
        using namespace std;
        if(s.q<0 || radius<=0)return;
        int l=max(0,int(s.x-radius)),r=min(width,int(s.x+radius+1));
        for(int y=max(0,int(s.y-radius));y<min(height,int(s.y+radius+1));++y){
            for(int x=l;x<r;++x){
                int i=y*width+x;
                if(depth[i]<s.q && sq(x-s.x)+sq(y-s.y)<radius*radius){pixels[i]=c;depth[i]=s.q;}
            }
        }
    }
};

// The caller owns storage. A failed append leaves both streams unchanged.
template<class Index>
inline bool appendTriangle(Vertex* mesh,int& vertices,int vertexLimit,
                           Index* indices,int& count,int indexLimit,bool indexed,
                           V a,V b,V c,Color col){
    if(vertices+3>vertexLimit){ return false; }
    if(indexed){
        if(count+3>indexLimit){return false;}
        for(int i=0;i<3;i++)indices[count++]=vertices+i;
    }
    mesh[vertices++]={a,col};mesh[vertices++]={b,col};mesh[vertices++]={c,col};
    return true;
}
} // namespace engine3d
