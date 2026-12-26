#include <engine3d/Portrait.h>
#include <engine3d/Acting.h>
#include <engine3d/Fibres.h>
#include <cassert>
#include <cstdio>
namespace p=engine3d::portrait;
namespace a=engine3d::acting;
static void check(p::Tint t){
 for(float value:{t.r,t.g,t.b})assert(std::isfinite(value)&&value>=0&&value<=2.f);
}
static float pose(int rate, int ticks,float damping){
 a::Spring strand;
 for(int i=0;i<ticks;i++)strand.advance(i<rate/2?.23f:-.11f,1.f/rate,3.8f,damping);
 return strand.value;
}
// Two different neutral rigs, with mirrored head axes and different
// sample rates. No renderer, file, model, or named character.
int main(){
 int steps=0;
 float worst=0;
 for(int sign:{-1,1}){
   auto eye=a::orient(.07f,float(sign));assert(eye.eyes*sign>0&&eye.head==0);
   auto head=a::orient(.49f,float(sign));assert(head.head*sign>.99f);
   auto closed=a::orient(1.12f,float(sign));assert(closed.blink>.99f);
   for(int i=0;i<=120;i++){
    const auto t=i/30.f;
    for(int rate:{30,60,120}){
     const int n=i*rate/30;
     auto l=a::orient(n/float(rate),float(sign));
     auto m=a::mix(.27,.75,.66,.1,l,-1),other=a::mix(.27,.75,.66,.1,l,1);
     assert(m.smile+m.listen+m.laugh<=1.00001f);
     assert(m.brow>=0&&m.brow<=1&&m.closure<=1&&m.closure>=.0999f);
     if(std::abs(l.tilt)>.5f)assert(std::abs(other.brow-m.brow)>.05f);
     for(float r:{.12f,.73f,1.f}){
      worst=std::max(worst,std::abs(pose(rate,n,r)-pose(120,4*i,r)));
      assert(a::follow(t,3.8f,5.1f,.57f,0)==0);
     }
     assert(l.head==a::orient(t,float(sign)).head);steps++;
    }
   }
 }
 assert(worst<.00001f);
 std::printf("PASS 06 07 08 %d rig samples, mirrored, peak spring drift %.9g\n",steps,worst);
 p::Tint pigment{.74f,.51f,.37f};
 int samples=0;float wetDrop=0;
 for(int i=-100;i<=100;i++)for(int j=-100;j<=100;j++){
   float x=i*.01f,y=j*.01f;
   p::Light light{x,y,.75f+.25f*x,y};
   check(p::skin(pigment,light,y,x));check(p::hair(pigment,light,x,x,y,1,1));
   check(p::cornea(pigment,light,x,y,1));
   assert(p::cornea(pigment,light,x,y,0,1).r==p::cornea(pigment,light,x,y,0,0).r);
   auto root=engine3d::fibres::ribbon(0,x,y,1,x,y);
   assert(root.side==0&&root.rise==0&&root.drop==0&&root.width==1);
   auto tip=engine3d::fibres::ribbon(1,x,y,1,x,y);
   assert(tip.width>.2f&&tip.width<.4f);
   wetDrop=std::max(wetDrop,tip.drop);samples++;
 }
 std::printf("PASS 03 04 05 09 %d light and fibre samples, max wet drop %.4f\n",samples,wetDrop);
}
