// Timeline in seconds, paths in metres. Only used for authored actions.
// A foot is placed at a WORLD mark, never at the previous rendered pose.
// Replaying at a different frame rate or jumping to a shot is deterministic.
namespace riva {
struct Pose {
 V at;
 float yaw;
};
struct Motion {
 V delta[4]{};
 float swivel[4]{},weight[4]{};
 float phase=0,lead=0,curve=0,trail=0,pace=0;
 int support=0;
};
inline float arc(float a,float b){return atan2f(sinf(b-a),cosf(b-a));}
struct Beat{float t,a;};
template<size_t N> float heading(float t,const Beat(&keys)[N]){
 for(size_t i=1;i<N;i++)if(t<=keys[i].t){
    auto l=keys[i-1],r=keys[i];
    return l.a+arc(l.a,r.a)*smooth((t-l.t)/(r.t-l.t));
 }
 return keys[N-1].a;
}
// Cumulative gait cycles include the distance of each shoulder during
// a pivot. In flight the keyframed tuck replaces supporting feet.
template<int N> struct Steps {
 float clock[N+1]{};
 bool prepared=false;
 template<class Track> Motion solve(float t,Track sample){
   if(!prepared){
     Pose last=sample(0);
     for(int i=1;i<=N;i++){
        auto cur=sample(i/120.f);
        V d=cur.at-last.at;
        float metres=sqrtf(d.x*d.x+d.y*d.y+sq(.181f*arc(last.yaw,cur.yaw)));
        float cycle=.414f+.61f*smooth((120*metres-.48f)/3.3f);
        clock[i]=clock[i-1]+metres/cycle;
        last=cur;
     }
     prepared=true;
   }
   auto when=[&](float value){
     if(value<=0)return 0.f;
     if(value>=clock[N])return N/120.f;
     int l=0,h=N;
     while(h-l>1){int m=(h+l)/2;if(clock[m]>value)h=m;else l=m;}
     return (l+sat((value-clock[l])/max(.000001f,clock[h]-clock[l])))/120;
   };
   const auto pose=sample(t),early=sample(t-.107f),late=sample(t+.086f);
   float time=clamp(t*120.f,0.f,float(N));
   int i=min(N-1,int(time));float phase=lerp1(clock[i],clock[i+1],time-i);
   V velocity=late.at-early.at;
   Motion m;
   m.pace=sat(hypotf(velocity.x,velocity.y)*3.45f);
   m.phase=phase*2*Pi;
   m.lead=clamp(arc(pose.yaw,late.yaw)*.88f,-.79f,.79f);
   m.trail=clamp(arc(pose.yaw,early.yaw),-.8f,.8f);
   m.curve=clamp(arc(early.yaw,late.yaw)*.58f,-1.f,1.f);
   float c=cosf(pose.yaw),s=sinf(pose.yaw);
   for(int j=0;j<4;j++){
      const float x=pawX[j],y=pawY[j];
      float offset=(j==1||j==2?.5f:0.f)+(j>=2?.053f:0);
      float plant=floorf(phase-offset+.5f)+offset;
      float u0=when(plant),u1=when(plant+1),u_1=when(plant-1);
      float duty=.21f-.102f*smooth((.44f-(u1-u_1)*.5f)/.22f);
      bool planted=abs(phase-plant)<=duty;
      if(!planted&&phase<plant)plant-=1;
      auto target=[&](float v){
        Pose f=sample(when(v));
        float a=cosf(f.yaw),b=sinf(f.yaw);
        V pt=f.at+V{x*a-y*b,x*b+y*a,0};
        pt.z=max(-.17f,float(garden::walk({pt.x,pt.y})));
        return pt;
      };
      V toe=target(plant);
      if(!planted){
        V to=target(plant+1);
        float f=sat((phase-plant-duty)/(1-2*duty));
        float h=4*f*(1-f);
        float reach=hypotf(to.x-toe.x,to.y-toe.y);
        float lift=min(.102f,.19f*reach);
        toe=toe+(to-toe)*smooth(f);
        toe.z+=h*h*lift*(1.17f-f*.34f);
      }else m.support|=1<<j;
      // Stop on all four paws. A distance clock can stop halfway through
      // swing. Let the individual fore and hind limbs finish their step
      // before a pause even if the body has no residual translation.
      float window=j<2?.092f:.126f;
      auto before=sample(clamp(t-window,0.f,N/120.f));
      auto after=sample(clamp(t+window,0.f,N/120.f));
      V dp=after.at-before.at;
      float activity=hypotf(dp.x,dp.y)/(window*2)+.152f*abs(arc(before.yaw,after.yaw))/(window*2);
      float entering=smooth(t/(j<2?.105f:.138f));
      float leaving=smooth((N/120.f-t)/(j<2?.150f:.123f));
      float recovery=1-entering*leaving*smooth((activity-.018f)/.46f);
      if(!planted&&recovery>0){
        V rest=pose.at+V{x*c-y*s,x*s+y*c,0};
        rest.z=max(-.17f,float(garden::walk({rest.x,rest.y})));
        toe=toe+(rest-toe)*recovery;
        if(recovery>.999f)m.support|=1<<j;
      }
      float pivot=arc(pose.yaw,sample(when(plant)).yaw);
      if(!planted){
         float blend=smooth((phase-plant-duty)/(1-2*duty));
         pivot=arc(pose.yaw,sample(when(plant+blend)).yaw)*(1-recovery);
      }
      m.swivel[j]=clamp(pivot,-.53f,.53f);
      float contact=abs(phase-offset-roundf(phase-offset));
      m.weight[j]=max(recovery,1-smooth((contact-duty+.03f)/.14f));
      V gap=toe-pose.at;
      m.delta[j]={c*gap.x+s*gap.y-x,-s*gap.x+c*gap.y-y,gap.z};
   }
   return m;
 }
};
}
