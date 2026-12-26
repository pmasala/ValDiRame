#include "Composition.h"
#include "Seams.h"
#include "Surface.h"
#include <cassert>
#include <cstdio>
using namespace engine3d;
using namespace engine3d::studio;
int main(){
 Subject group[]={{{0,0,.8f},{.3f,.23f,.84f}},{{-.47f,1,.20f},{.34f,.23f,.22f}},{{.32f,-1,.71f},{.26f,.34f,.72f}}};
 int shots=0;
 for(int w:{360,390,844,960,1920})for(int h:{390,540,844,1080})for(float a:{-.18f,0.f,.18f}){
    Composer c;Shot start{{-3.1f,0,1.44f},a,-.06f,std::max(.75f*w,.96f*h)};
    auto never=[](V,V){return false;};
    Frame f=c.solve(start,w,h,group,3,.016f,false,never);
    assert(f.valid&&f.pose.eye.x==start.eye.x);
    assert(f.fit>=.999f);
    f=c.solve(start,w,h,group,3,.016f,true,never);
    assert(!f.valid&&f.pose.yaw==a&&f.pose.lens==start.lens);++shots;
 }
 printf("0.67 formats and orbits %d, manual respected\n",shots);
 for(int hz:{30,60,120}){
   float minLag=10,maxLag=0;
   Gaze g;
   for(int i=0;i<60;i++){
     float d=i%2?-1:1;
     float x=g.eyes[0].value,y=g.head[0].value;
     assert(g.offer({i,2,.56f*d,.21f,1.3f}));
     assert(!g.offer({-1,0,0,0,1}));
     assert(!g.offer({1234,1,0,0,1}));
     assert(g.eyes[0].value==x&&g.head[0].value==y);
     int first=-1,second=-1;
     for(int j=0;j<hz;j++){
       g.advance(1.f/hz);
       if(first<0&&std::abs(g.eyes[0].value-x)>.01f)first=j;
       if(second<0&&std::abs(g.head[0].value-y)>.01f)second=j;
     }
     assert(second>0&&first>=0);float lag=float(second-first)/hz;
     assert(lag>=.06f&&lag<=.15f);
     minLag=std::min(minLag,lag);maxLag=std::max(maxLag,lag);
   }
   printf("0.69 %d Hz 60 transitions lag %.2f..%.2f ms\n",hz,minLag*1000,maxLag*1000);
 }
 int frames=0;
 for(float scale:{.6f,1.3f})for(int i=0;i<12;i++)for(int j=-2;j<3;j++)for(int k=0;k<3;k++){
   FaceMap fm{{0,.004f*scale,0},{0,0,.004f},{0,0,.005f},{.001f,0,.002f},{0,0,.002f}};
   auto w=acting::mix(.25f,.19f,float(i)/11,i%2,{},.6f);
   auto v=correct(fm,{0,1,0,0,0},w,j*.18f);
   if(i%2)assert(v.irisCoverage==0&&length3(v.delta)==0);
   assert(eyeTravel(.01f,.003f)<.00301f);
   auto n=supportNormal({1,0,0},{1,0,0},{},{1,1,1},.9f);
   assert(length3(n)>.999f);
   for(auto kind:{Material::wood,Material::water,Material::skin,Material::hair,Material::cloth}){
     auto rgb=shade(kind,{},{.95f,.71f,.49f},{k*.9f-1,.88f,.76f,.27f});
     assert(std::isfinite(length3(rgb))&&rgb.x>0);
   }
   frames++;
 }
 printf("0.70/73 %d numerical combinations, 5 material responses. No visual rating\n",frames);
 int cycles=0;
 for(int limbs:{2,4})for(int ground=0;ground<3;++ground){
   for(int j=0;j<120;j++){
     Support lock;V first;
     for(int i=0;i<18;i++){
       float s=i*.002f,angle=ground==2?.09f*i:0;
       V toe{s*std::cos(angle),s*std::sin(angle),ground==1?s*.5f:0};
       V anchor=lock.update(toe,i<14,.016f);
       if(!i)first=anchor;
       if(i<14)assert(length3(first-anchor)<.00001f);
       V origin{s,.07f,limbs==4?.23f:.71f};
       float len=limbs==4?.14f:.42f;
       auto leg=reach(origin,anchor,{1,0,0},len,len);
       assert(leg.error<.00001f&&std::abs(length3(leg.hinge-origin)-len)<.00001f);
     }
     ++cycles;
   }
 }
 assert(reach({},{2,0,0},{1,0,0},.2f,.2f).error>1.f);
 printf("0.71 %d support cycles in local frame. Includes reach failure handling\n",cycles);
 int count=0;
 for(int i=0;i<24;i++)for(float d:{1.f,-1.f})for(float u:{0.f,.4f,1.f}){
    V root{1,-2,3},n{0,0,1},wind{.9f,.3f,0};
    float border=i%2?.2f:1.25f;
    auto sample=[&](float x){return groom(root,{0,.005f,0},n,wind,u,x,float(i),.55f,.009f);};
    auto a=sample(border-d*.001f),b=sample(border+d*.001f);
    if(u==0)assert(length3(a.centre-root)==0);
    assert(a.rails!=b.rails&&length3(a.centre-b.centre)==0&&length3(a.span-b.span)==0);
    ++count;
 }
 printf("0.72 %d guide transitions with matching outer rails\n",count);
 int a=0,b=0;
 for(int i=0;i<4;i++){
   Contact c;
   for(int tick=0;tick<600;tick++){
      c.update(tick%6<3,i,i%3,tick/60.,{},{0,0,1},.4f,
        [&](const Impact& j){assert(j.serial==unsigned(tick/6+1));a++;},
        [&](const Impact&){b++;});
   }
 }
 assert(a==400&&b==400);printf("0.75 %d shared impacts, 2 sinks\n",a);
}
