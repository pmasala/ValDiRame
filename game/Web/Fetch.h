#pragma once
// Shared play sequence. All distances in metres, all timing in simulation seconds.
namespace trail {
struct Toy {
    double range, flight, radius, rebound, spin, play;
};
constexpr Toy toys[]={
    {6.1,.94,.068,.07,6.6,1.9},    // stuffed rabbit
    {8.4,.91,.078,.49,14.,.92},    // ball
    {7.3,1.02,.035,.15,9.,1.25},   // stick
    {9.7,1.15,.036,.10,21.,.85}    // disc
};
struct Fetch {
    enum Phase {Idle, Invite, Tug, Swing, Pursue, Bite, Carry, Chew};
    Phase phase=Idle;
    int id=0,completed=0;
    bool dropped=false;
    double age=0,elapsed=0,yaw=0,clock=0,z=0,initialZ=0,range=0;
    Point hand{},end{},pos{},ready{};
    const Toy& toy()const{return toys[id];}
    double size()const{return .72+.34*dogShape().scale;}
    double radius()const{return size()*toy().radius;}
    double reach(double down)const{
        auto& d=dogShape();
        return d.scale*((chosenDog==5?.546:d.axle+.195)+.20*down+d.head*(d.snout+.032));
    }
    void enter(Phase p){phase=p;age=0;}
    void stop(){phase=Idle;age=elapsed=0;}
    static double ramp(double t,double a,double b){return rame::ease((t-a)/(b-a));}
    double tug()const{return phase==Tug?std::sin(age*14)*ramp(age,0,.2)*(1-ramp(age,.78,1.04)):0;}
    double offer()const{
        if(phase==Invite)return ramp(age,0,.56);
        if(phase==Tug)return 1;
        return phase==Swing?1-ramp(age,0,.44):0;
    }
    double bite()const{
        if(phase==Bite)return ramp(age,.18,.34);
        if(phase==Carry)return 1;
        return phase==Chew?1-ramp(age,toy().play-.32,toy().play-.10):0;
    }
    double down()const{
        if(phase==Bite)return ramp(age,0,.23)*(1-ramp(age,.38,.76));
        if(phase!=Chew)return 0;
        double f=ramp(age,.03,.35)*(1-ramp(age,toy().play-.09,toy().play+.28));
        return f*(.92+.08*std::cos(age*16));
    }
    double wiggle()const{
        if(phase==Tug)return .23*tug();
        if(phase==Bite)return .31*ramp(age,.38,.61)*std::sin(20*(age-.38))*(1-ramp(age,.7,.95));
        if(phase==Chew)return .21*std::sin(13*age)*ramp(age,.21,.46)*(1-ramp(age,toy().play-.32,toy().play));
        return 0;
    }
    bool open(Point a,Point b,const Map& map)const{
        if(!Map::inside(b)||!map.clear(a,b))return false;
        int n=1+int((b-a).length()/.19);
        double z0=garden::walk(a);
        for(int i=0;i<=n;i++){
            Point p=a+(b-a)*(double(i)/n);
            double floor=garden::walk(p);
            if(floor<.04||std::abs(floor-z0)>.085||casa::inside(p)||borgo::index(p)>=0)return false;
            z0=floor;
        }
        return true;
    }
    int start(const rame::Ford& sim,const Map& map,int item,double az){
        if(phase||item<0||item>=int(std::size(toys))||!std::isfinite(az))return 0;
        Point origin=sim.bodies[0].xy,dog=sim.bodies[1].xy;
        if((origin-dog).length()>5.5)return -1;
        if(!open(origin,dog,map))return -2;
        const Fetch saved=*this;
        id=item;
        for(double factor:{1.,.75,.54})for(double angle:{0.,.24,-.24,.47,-.47}){
            yaw=az+angle;
            Point f=forward(yaw);
            hand=origin+f*.54+left(f)*.235;
            range=(toy().range-.54)*factor;
            end=hand+f*range;
            ready=hand+f*reach(0);
            if(!open(origin,end,map)||!open(hand,end,map)||!open(dog,ready,map))continue;
            pos=hand;z=initialZ=sim.feet(0)+1.19;
            dropped=false;elapsed=clock=0;enter(Invite);return 1;
        }
        *this=saved;return -2;
    }
    // A ballistic arc ending at the terrain. Each rebound loses a fraction of
    // vertical speed, and the final ground position is known to the pursuer.
    void flight(double dt){
        clock+=dt;
        const Toy& o=toy();
        double t=o.flight*std::sqrt(range/(o.range-.54)),u=clock/t;
        double roll=o.rebound*.37;
        double x=u<1?u*(1-roll):1-roll*std::pow(1-ramp(u,1,1+1.6*o.rebound),2);
        pos=hand+(end-hand)*x;
        double ground=garden::walk(pos)+radius();
        double impact=garden::walk(hand+(end-hand)*(1-roll))+radius();
        if(u<1)z=std::max(ground,initialZ+(impact-initialZ)*u+4.905*clock*(t-clock));
        else{
            double v=(4.905*t+(initialZ-impact)/t)*o.rebound,time=clock-t;
            z=ground;
            for(int i=0;i<3&&v>.25;i++,v*=o.rebound){
                if(time<2*v/9.81){z+=time*(v-4.905*time);break;}
                time-=2*v/9.81;
            }
        }
    }
};
}
