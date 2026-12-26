#pragma once
// The same trail is read by the WebGL instance stream and by the CPU rasterizer.
// Samples are tagged with integer world coordinates to prevent wrap-around marks.
namespace meadow {
constexpr int N=256;
struct Mark {int i,j;float stamp;V offset;};
Mark grid[N*N];
float now=0;
void clear(){now=0;fill_n(grid,N*N,Mark{});}
Mark& at(int i,int j){return grid[(unsigned(i)&255)*N+(unsigned(j)&255)];}
float relax(float age){
    float u=age/(1.32f+.84f*sky.wet);
    return 1-smooth(u);
}
V sample(int i,int j){
    auto& m=at(i,j);
    return m.i==i&&m.j==j&&now-m.stamp<2.17f?m.offset*relax(now-m.stamp):V{};
}
V trace(float x,float y){
    x*=8;y*=8;
    int i=int(floorf(x)),j=int(floorf(y));
    float a=x-i,b=y-j;
    return (sample(i,j)*(1-a)+sample(i+1,j)*a)*(1-b)+(sample(i,j+1)*(1-a)+sample(i+1,j+1)*a)*b;
}
void stamp(V p,V v,float r,float force){
    int i0=int(roundf(p.x*8)),j0=int(roundf(p.y*8)),n=int(ceilf(r*8));
    for(int i=i0-n;i<=i0+n;i++)for(int j=j0-n;j<=j0+n;j++){
        V d=V{i*.125f,j*.125f,0}-p;float k=dot(d,d)/(r*r);
        if(k>=1)continue;
        float pressure=force*sq(1-k);
        if(sample(i,j).z>pressure)continue;
        V push=d*(1.55f/r)+v*.73f;
        push=push*(pressure/max(.68f,sqrtf(dot(push,push))));
        at(i,j)={i,j,now,{push.x,push.y,pressure}};
    }
}
}
