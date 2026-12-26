#include "Composition.h"
#include "Surface.h"
#include "Seams.h"
using namespace engine3d;
using namespace engine3d::studio;
struct Context {
 Composer composer;
 Gaze eyes;
 Balance body;
 Support feet[8];
};
static Context ctx;
static float io[256];
#define EXPORT(name) extern "C" __attribute__((export_name(#name)))
EXPORT(input) float* input(){return io;}
EXPORT(clear) void clear(){ctx={};}
EXPORT(frame) int frame(int n,float w,float h,float dt,int manual){
 if(n<1||n>32)return 0;
 Subject group[32];
 for(int i=0;i<n;++i){
   const auto a=io+12+i*6;
   group[i]={{a[0],a[1],a[2]},{a[3],a[4],a[5]}};
 }
 auto f=ctx.composer.solve({{io[0],io[1],io[2]},io[3],io[4],io[5]},w,h,group,n,dt,manual!=0,
 [](V,V){return false;},{io[6],io[7],io[8],io[9]},io[10]);
 io[0]=f.pose.yaw;io[1]=f.pose.pitch;io[2]=f.pose.lens;io[3]=f.fit;
 return f.valid;
}
EXPORT(gaze) int gaze(int id,int priority,float yaw,float pitch,float hold,float dt){
 auto& g=ctx.eyes;
 int ok=g.offer({id,priority,yaw,pitch,hold});
 g.advance(dt);
 io[0]=g.eyes[0].value;io[1]=g.eyes[1].value;io[2]=g.head[0].value;io[3]=g.head[1].value;io[4]=g.chest.value;
 return ok;
}
EXPORT(limb) int limb(int index,int planted,float dt){
 if(index<0||index>=8)return 0;
 V target=ctx.feet[index].update({io[3],io[4],io[5]},planted,dt);
 auto l=reach({io[0],io[1],io[2]},target,{io[6],io[7],io[8]},io[9],io[10]);
 io[0]=l.hinge.x;io[1]=l.hinge.y;io[2]=l.hinge.z;
 io[3]=l.foot.x;io[4]=l.foot.y;io[5]=l.foot.z;io[6]=l.error;
 return 1;
}
EXPORT(material) int material(int kind){
 if(kind<0||kind>4)return 0;
 auto c=shade(Material(kind),{},{io[0],io[1],io[2]},{io[3],io[4],io[5],io[6]},io[7],io[8]);
 io[0]=c.x;io[1]=c.y;io[2]=c.z;
 return 1;
}
