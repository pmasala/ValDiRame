#pragma once
#include "Geometry.h"
namespace engine3d::studio {
// Extents in metres, including pose and accessories. The caller supplies
// only the required actors and optional action landmarks, in priority order.
struct Subject { V centre, half; };
struct Safe { float l=.055f,r=.055f,t=.075f,b=.12f; };
struct Shot { V eye; float yaw,pitch,lens; };
struct Frame {
    Shot pose;
    float fit;   // remaining screen budget. <1 means the set does not fit
    bool valid;
};
struct Layout {
    float x0=1e8f,x1=-1e8f,y0=1e8f,y1=-1e8f;
    bool valid=true;
    Layout(const Shot& s,const Subject* group,int count){
        Camera cam;cam.setup(2,2,s.eye,s.yaw,s.pitch,1);
        for(int i=0;i<count;++i){
            auto a=group[i];V h=a.half;
            for(int j=0;j<8;++j){
                V d=a.centre-s.eye+V{j&1?h.x:-h.x,j&2?h.y:-h.y,j&4?h.z:-h.z};
                float z=dot(d,cam.forward);
                if(z<=.11f){valid=false;continue;}
                float u=dot(d,cam.right)/z,v=dot(d,cam.up)/z;
                x0=std::min(x0,u);x1=std::max(x1,u);
                y0=std::min(y0,v);y1=std::max(y1,v);
            }
        }
    }
    float limit(float w,float h,Safe m)const{
        if(!valid)return 0;
        auto edge=[](float d,float space){return space/std::max(.00001f,d);};
        return std::min({edge(-x0,w*(.5f-m.l)),edge(x1,w*(.5f-m.r)),
                         edge(-y0,h*(.5f-m.b)),edge(y1,h*(.5f-m.t))});
    }
};
// Compose after collision resolution. An optional boom extension is accepted
// only if the host approves its complete swept volume. Never change a manual orbit.
struct Composer {
    bool ready=false;
    float dy=0,dp=0,scale=1;
    void reset(){*this=Composer{};}
    template<class Clearance>
    Frame solve(Shot in,float w,float h,const Subject* a,int n,float dt,bool manual,
                Clearance clear,Safe m={},float enlarge=1,float extra=1.2f){
        if(!a||n<=0||w<1||h<1||in.lens<=0||manual){
            reset();return {in,0,false};
        }
        Shot s=in;
        const float minimum=.48f*std::min(std::max(w,h),1.73f*std::min(w,h));
        Camera initial;initial.setup(2,2,s.eye,s.yaw,s.pitch,1);
        const float preferred=in.lens*std::clamp(enlarge,1.f,1.8f);
        for(int step=0;step<4;++step){
            float d=step*extra/3;
            V p=in.eye-initial.forward*d;
            if(step&&!clear(in.eye,p))break;
            s.eye=p;
            for(int i=0;i<6;++i){
                Layout b(s,a,n);
                if(!b.valid)break;
                float f=std::clamp(std::min(w*(1-m.l-m.r)/std::max(.001f,b.x1-b.x0),
                                            h*(1-m.t-m.b)/std::max(.001f,b.y1-b.y0)),1.f,preferred);
                float horizontal=(b.x0+b.x1)*.5f-(m.l-m.r)*w*.5f/f;
                float vertical=(b.y0+b.y1)*.5f-(m.b-m.t)*h*.5f/f;
                s.yaw=std::clamp(s.yaw+.77f*std::atan(horizontal),in.yaw-.65f,in.yaw+.65f);
                s.pitch=std::clamp(s.pitch+.77f*std::atan(vertical),-1.49f,1.49f);
            }
            s.lens=std::min(preferred,Layout(s,a,n).limit(w,h,m));
            if(s.lens>=minimum)break;
        }
        if(!(s.lens>0)){reset();return {in,0,false};}
        // Dampen the correction, not the host camera. Widen immediately if
        // damping would cut a silhouette. Recovery uses a slower time constant.
        float t=ready?1-std::exp(-std::clamp(dt,0.f,.1f)*9):1;
        dy+=t*(s.yaw-in.yaw-dy);dp+=t*(s.pitch-in.pitch-dp);
        s.yaw=in.yaw+dy;s.pitch=in.pitch+dp;
        float cap=Layout(s,a,n).limit(w,h,m);
        if(cap<=0){reset();return {in,0,false};}
        scale=std::min(cap/in.lens,scale+t*(s.lens/in.lens-scale));
        s.lens=std::max(std::min(minimum,in.lens),scale*in.lens);
        ready=true;
        return {s,cap/s.lens,true};
    }
};
}
