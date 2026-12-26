#include <engine3d/Acting.h>
#include <engine3d/Portrait.h>
#include <engine3d/Fibres.h>
namespace a=engine3d::acting;
namespace p=engine3d::portrait;
// A reusable staging area per instance. Records are tightly packed float32.
constexpr unsigned capacity=2048;
alignas(16) static float input[capacity*12], output[capacity*12];
extern "C" {
__attribute__((export_name("inbox"))) float* inbox(){return input;}
__attribute__((export_name("outbox"))) float* outbox(){return output;}
__attribute__((export_name("capacity"))) unsigned room(){return capacity;}
__attribute__((export_name("run"))) int run(unsigned mode,unsigned count){
 constexpr unsigned widths[]={8,6,6,10,12,11};
 if(mode>=6||count>capacity)return -1;
 const float* t=input;
 float* v=output;
 for(unsigned i=0;i<count;++i,t+=widths[mode]){
   if(mode==0){
     auto r=a::orient(t[0],t[1],t[2]);
     auto m=a::mix(t[3],t[4],t[5],t[6],r,t[7]);
     for(float y:{r.eyes,r.head,r.tilt,r.blink,r.alert,r.relax,
                 m.smile,m.listen,m.laugh,m.closure,m.brow,m.cheek})*v++=y;
   }else if(mode==1){
     auto s=engine3d::fibres::ribbon(t[0],t[1],t[2],t[3],t[4],t[5]);
     for(float y:{s.width,s.side,s.rise,s.drop,s.light})*v++=y;
   }else if(mode==2){
     a::Spring s{t[0],t[1]};s.advance(t[2],t[3],t[4],t[5]);
     *v++=s.value;*v++=s.velocity;
   }else{
     p::Tint rgb{t[0],t[1],t[2]};
     p::Light light{t[3],t[4],t[5],t[6]};
     auto colour=mode==3?p::skin(rgb,light,t[7],t[8],t[9]):
                 mode==4?p::hair(rgb,light,t[7],t[8],t[9],t[10],t[11]):
                         p::cornea(rgb,light,t[7],t[8],t[9],t[10]);
     *v++=colour.r;*v++=colour.g;*v++=colour.b;
   }
 }
 return int(v-output);
}
}
