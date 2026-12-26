#include <engine3d/Chase.h>
#include <engine3d/Raster.h>
#include <engine3d/Turn.h>
#include <cassert>
#include <cstdio>

struct Point {
    double x,y;
    double length() const { return std::hypot(x,y); }
    Point operator*(double k) const { return {x*k,y*k}; }
    Point operator+(Point b) const { return {x+b.x,y+b.y}; }
};
int main(){
    using namespace engine3d;
    Camera cam{};
    cam.setup(48,32,{},0,0,24);
    auto center=cam.project({2,0,0});
    assert(center.x==24 && center.y==16 && center.q==.5f);
    assert(cam.intersects({2,0,0},{}) && !cam.intersects({-2,0,0},{}));
    Pixel pixels[48*32]={};
    float depth[48*32]={};
    RasterTarget rt{pixels,depth,48,32};
    auto paint=[&](float q,Pixel c,bool discard){
        rt.triangle({-3,0,q},{48,0,q},{24,36,q},c,1,
          [=](int,int,float,Pixel&){return !discard;});
    };
    paint(.5f,11,false);paint(.25f,22,false);paint(1,33,true);
    assert(pixels[16*48+24]==11 && depth[16*48+24]==.5f);
    Vertex mesh[3]{};
    unsigned index[3]{};
    int n=0,m=0;
    auto put=[&](int limit){return appendTriangle(mesh,n,3,index,m,limit,true,{},{},{},{});};
    assert(!put(2) && n==0 && m==0);
    assert(put(3) && m==3 && n==3 && index[2]==2);
    assert(!put(3) && n==3 && m==3);
    Tracking input{};
    input.speed=3;input.velocity={3,0,0};input.target={0,0,1};
    OpenSpace space;
    Chase a{},b{};
    V eye{-6,0,3};
    float yaw=0,pitch=-.3f,focal=24;
    for(int i=0;i<60;++i){
        // Supply a new desired pose every tick. Only the rig retains history.
        eye={-6,0,3};yaw=0;pitch=-.3f;focal=24;
        a.solve(input,space,input.target,eye,yaw,pitch,focal,0,1.f/60,48,32,i==0,0);
    }
    assert(a.travel>0 && b.travel==0 && eye.x<0 && eye.z>0 && std::isfinite(pitch));
    double rotation=0;
    Turn<Point> motor{};
    for(int i=0;i<60;++i)motor.drive({0,1},rotation,1.,1./60,false);
    assert(std::abs(rotation-1.570796)<.01);
    puts("PASS C++17 projection raster depth discard capacity chase isolation turn");
}
