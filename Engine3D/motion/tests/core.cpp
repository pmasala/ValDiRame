#include "Kinetics.h"
#include "PortraitFlow.h"
#include "Forecast.h"
#include <cassert>
#include <cstdio>
using namespace engine3d;
using namespace engine3d::motion;
int main(){
 int paths=0;
 for(float duration:{.11f,.22f,.33f,.71f})for(float reach:{.03f,.25f,.53f,.8f,1.1f}){
    float last=0;
    for(int i=0;i<=1000;i++){
      float t=i*.001f;auto s=transfer(t,t*duration,0,duration,reach,.08f);
      assert(s.forward>=last-1.e-6f&&s.forward<=1.f&&s.height>=0);
      assert((s.forward-last)*1000<1.69f);
      if(!i||i==1000)assert(s.height<1.e-6f&&std::abs(s.angle)<1.e-6f);
      last=s.forward;
    }
    assert(last>.99999f);paths++;
 }
 float before=1;
 for(int k=0;k<=100;k++){
    const float r=restBlend(.93f,k*.01f,0,1);
    assert(r<=before&&r>=0);before=r;
 }
 assert(before==0&&restBlend(.93f,.25f,0,.25f)==.93f);
 printf("77 PASS %d flights at 1001 points\n",paths);
 for(int i=-100;i<=100;i++){
   float x=i*.003f;
   auto floor=[x](V a){return .2f*a.y+x*a.x;};
   auto s=Sole::fit({0,0,0},{1,0,0},{0,1,0},.028f,floor,1,0);
   assert(std::abs(s.lift(.02,.012,1,.01)-(.02*x+.0024))<1e-6);
   assert(s.lift(.02,.012,0,.01)==0);
 }
 puts("78 PASS 201 contact planes");
 for(int hz:{30,60,120}){
    Secondary s;Attention a;
    float peak=0;int eye=-1,head=-1,shoulder=-1;
    for(int i=0;i<2*hz;i++){
       float time=float(i)/hz;
       auto q=s.solve(time>.06f&&time<.19f?-.07f:0,0,.37f,1.f/hz);
       peak=std::max(peak,std::abs(q.drop));
       assert(std::abs(q.drop)<=.0241f&&std::abs(q.throat)<=.0171f);
       if(i==2*hz-1)assert(std::abs(q.drop)<.00001f);
       auto p=a.track(4,.98f,-.41f,.59f,1.f/hz);
       if(eye<0&&p.eye>.01f)eye=i;
       if(head<0&&p.turn>.01f)head=i;
       if(shoulder<0&&p.shoulder>.01f)shoulder=i;
       assert(std::abs(p.eye)<=.381f&&p.lid>=0&&p.lid<=1);
    }
    assert(peak>.005f&&eye>=0&&eye<head&&head<shoulder);
    auto interrupted=a.track(5,-.88f,0,1,.01f);assert(interrupted.turn>.55f);
    auto cut=s.solve(.06f,.16f,1,.02f,true);assert(cut.drop==0&&cut.sweep==0);
    printf("79/80 PASS %d Hz, peak %.3f mm, onset eye/head/body %d/%d/%d ticks\n",hz,1000*peak,eye,head,shoulder);
 }
 for(int i=-60;i<=60;i++){
    Complexion f{{.92,.66,.45},i/60.f,-.62,.45,0,1,0};
    auto a=skinLight(f,-.68f,.9f,.12f),b=skinLight(f,.8f,-.2f,.74f);
    assert(dot(a-b,a-b)<1.e-10f);
 }
 puts("81 PASS 121 seam normals");
 for(int i=-30;i<=30;i++){
    float u=i/34.f;V base{.12,.11,.08};
    auto a=irisLight(base,u,.31f,.8f,0,1),b=irisLight(base,u,.31f,.8f,1,1);
    auto c=irisLight(base,u,.31f,.8f,0,0);
    assert(a.x==c.x&&a.x<=b.x&&b.z>=a.z);
    if(i==-10)assert(b.x>a.x+.67f);
 }
 puts("82 PASS 61 corneal samples, occlusion and light");
 for(int i=0;i<48;i++){
    float t=.1f*i;
    auto q=pendulum(0,t,t,.92f,.2f);assert(dot(q,q)==0);
    auto a=filament({{.35f,.2f,.1f},t,.1f,.02f,0},1,1,.66f,.47f);
    auto b=filament({{.35f,.2f,.1f},t,.1f,1.5f,0},1,1,.66f,.47f);
    assert(dot(a-b,a-b)==0&&a.x>0);
 }
 puts("83 PASS 48 root and subpixel tests");
 for(int i=0;i<=100;i++)for(float px:{.08f,1.f,4.f}){
    auto strand=[&](float wet){return curl({0,0,0},{0,.004,0},{1,0,0},{0,0,1},i*.01f,1,wet,.2f,px,.003f);};
    auto a=strand(0),b=strand(1);
    if(!i)assert(dot(a.centre,a.centre)==0&&dot(b.centre,b.centre)==0);
    assert(a.span.y>=b.span.y-.00001f&&b.span.y>0);
    if(i==100)assert(b.centre.z<a.centre.z);
 }
 puts("84 PASS 303 paired moisture samples");
 for(int hz:{30,60,120})for(int width:{390,844,960}){
    int height=width==390?844:width==844?390:540;
    Forecast c;studio::Shot in{{0,0,1},0,0,700};
    studio::Subject a{{4,-.8,1},{.2,.25,.85}},b{{4,.6,.35},{.32,.2,.3}};
    Forecast::Sample targets[2]{{b,.1f},{b,.2f}};
    targets[1].target.centre.y+=.35f;
    for(int i=0;i<hz;i++){
       b.centre.y+=1.f/hz;
       auto p=c.frame(in,width,height,1.f/hz,a,b,targets,2,{});
       studio::Subject current[]{a,b};
       assert(p.lens>0&&studio::Layout(p,current,2).limit(width,height,{})>=p.lens-.0001f);
    }
    auto p=c.frame(in,width,height,1.f/hz,a,b,targets,2,{},true);
    assert(!c.warm&&p.lens==in.lens&&p.yaw==in.yaw);
 }
 puts("86 PASS 630 predictions and 9 manual resets");
}
