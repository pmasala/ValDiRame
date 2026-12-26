#pragma once
// Follow Elio's measured route, including the floor on stairs. This keeps
// the two controllable walkers and the fetch state machine independent.
namespace trail {
struct Escort {
 struct Sample{Point p;double z,s;};
 Sample trace[96]{};
 int cursor=0,count=0;
 Point xy{},last{};
 double z=0,distance=0,yaw=0,stride=0,move=0,run=0,swim=0,side=0,lane=1;
 bool joined=false;
 void reset(const rame::Ford& w,const Map& map){
  *this=Escort{};
  const auto& a=w.bodies[0];auto d=w.bodies[1].xy-a.xy;
  last=xy=a.xy;z=w.feet(0);yaw=a.yaw;
  trace[0]={xy,z,0};count=1;
  Point right=left(forward(yaw));
  lane=dot(right,d)>0?-1:1;
  if(!casa::close(xy)&&borgo::index(xy)<0){
   for(double s:{1.,-1.}){
    Point b=xy+right*(s*lane*1.04);
    if(!map.hit(xy,b,.06)&&abs(garden::walk(b)-z)<.38&&(b-w.bodies[1].xy).length()>.57){
     xy=b;z=std::max(-1.08,garden::walk(b));lane*=s;side=1.04;joined=true;break;
    }
   }
  }
 }
 void advance(const rame::Ford& w,const Map& map,double dt){
  const auto& a=w.bodies[0];double step=(a.xy-last).length();
  if(!count||step>2){reset(w,map);return;}
  distance+=step;last=a.xy;
  Sample now{a.xy,w.feet(0),distance};
  if(distance-trace[cursor].s>.042){
   cursor=(cursor+1)%96;trace[cursor]=now;count=std::min(count+1,96);
  }
  Sample target=now;
  // Leave the entry and the camera lane clear while queuing on narrow steps.
  const auto q=casa::local(a.xy);
  const double stairs=rame::ease((q.y+6.6)/3.3)*rame::ease((6.3-q.y)/2.0)*rame::ease((3.-std::abs(q.x))/1.55);
  const double lag=.97+1.69*stairs;
  for(int n=0;n<count;n++){
   Sample p=trace[(cursor+96-n)%96];
   if(p.s<=distance-lag){
    double f=(distance-lag-p.s)/std::max(.00001,target.s-p.s);
    target.p=p.p+(target.p-p.p)*f;target.z=p.z+(target.z-p.z)*f;break;
   }
   target=p;
  }
  Point back=a.xy-target.p;
  double axis=back.length()>.24?angle(back):a.yaw;
  Point normal=left(forward(axis))*lane;
  Point outer=target.p+normal*1.04;
  bool open=!casa::close(target.p)&&borgo::index(target.p)<0&&!map.hit(target.p,outer,.14)&&!map.hit(target.p,a.xy,.17)&&
       std::abs(garden::walk(outer)-target.z)<.44;
  side+=(open?1.04-side:-side)*(1-std::exp(-dt*6.8));
  if(!open&&side>.01&&map.hit(target.p,target.p+normal*side,.025))side=0;
  Point goal=target.p+normal*side;
  if(open)goal=goal+back*.67;
  if(map.hit(target.p,goal,.02))goal=target.p;
  auto dog=w.bodies[1].xy;
  if(open&&(goal-dog).length()<.62){
    Point candidate=goal-forward(axis)*.72;
    if(!map.hit(target.p,candidate,.02))goal=candidate;
  }
  Point old=xy;
  if(side<.012||!open){
   // Recorded route is already collision tested by the active floor.
   if(side<.012||!joined)xy=target.p;
   else xy=map.slide(xy,xy+(goal-xy)*(1-std::exp(-dt*12)),{1e4,1e4});
  }else{
   Point diff=goal-xy;
   xy=map.slide(xy,xy+unit(diff)*std::min(diff.length()*(1-std::exp(-dt*11)),dt*8.4),{1e4,1e4});
  }
  double travel=(xy-old).length(),speed=travel/std::max(dt,.00001);
  if((xy-a.xy).length()>.55)joined=true;
  double dir=travel>.003?angle(xy-old):axis;
  yaw+=std::atan2(std::sin(dir-yaw),std::cos(dir-yaw))*(1-std::exp(-dt*10));
  move+=(std::min(1.,speed/1.49)-move)*(1-std::exp(-dt*13));
  run+=(std::clamp((speed-2.6)/3.2,0.,1.)-run)*(1-std::exp(-dt*9));
  stride+=travel*6.28318530718/(1.46+1.97*run);
  z=side>.012&&!casa::close(xy)&&borgo::index(xy)<0?std::max(-1.08,garden::walk(xy)):target.z;
  swim+=((z<=-1.079?1.:0.)-swim)*(1-std::exp(-dt*7));
 }
};
inline Escort alba;
}
