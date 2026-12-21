#pragma once
#include "Trail.h"

namespace trail {
enum Action { Follow, Explore, Sniff, Wait, Return, Shake, Pet, Swim };
struct Companion {
    Point speed[2]{},waypoint{},lastGoal{},outing{};
    double routeTimer=0,outingTimer=0,idle=0,pet=0,shake=0,wet=0,called=0;
    double nose=0,attention=0,swim[2]{},run[2]{},stroke=0;
    int action=Follow,trip=0,searches=0,shakes=0;
    bool free=false,soaked=false,detour=false,crossing=false;

    bool canPet(const rame::Ford& sim,const Map& map)const{
        Point a=sim.bodies[0].xy,b=sim.bodies[1].xy;
        return !sim.current && !pet && !shake && (a-b).length()<=2.15 &&
            sim.feet(0)>=0 && sim.feet(1)>=0 && map.clear(a,b);
    }

    void command(rame::Ford& sim,const Map& map,int flags){
        if(flags&(2|4|8|16)){
            free=false;called=pet=0;routeTimer=0;detour=crossing=false;idle=0;
            if(flags&2)shake=0;
        }
        if(flags&8){called=3;shake=0;}
        if((flags&16)&&!sim.current){
            free=true;sim.waiting=false;outingTimer=0;
        }
        if((flags&32)&&canPet(sim,map)){
            pet=2.35;free=false;called=0;sim.waiting=false;idle=0;
            speed[0]=speed[1]={};
        }
    }

    void chooseOuting(const rame::Ford& sim,const Map& map){
        const auto& walker=sim.bodies[0];
        // Alternate the side of the trail, never assign a sniff under water.
        double side=(trip++%2)?-1.:1.;
        for(double turn:{.53,-.42,1.08,-1.24,2.1}){
            Point p=walker.xy+forward(walker.yaw+turn*side)*(3.85+.65*(trip%3));
            if(Map::inside(p)&&rame::bank(p)>.65&&map.clear(p,p)&&map.connect(p)>=0){
                outing=p;outingTimer=5.1;return;
            }
        }
        outing=walker.xy;outingTimer=.8;
    }

    Point steer(const Map& map,Search& search,Point from,Point goal,double dt,bool shallow){
        routeTimer-=dt;
        if(crossing&&shallow&&(lastGoal-goal).length()<2.5&&(from-waypoint).length()>.36
            &&map.clear(from,waypoint))return waypoint;
        if(crossing){crossing=false;routeTimer=0;}
        if(routeTimer>0 && (lastGoal-goal).length()<1.25){
            if(!detour&&map.clear(from,goal))return goal;
            if(detour&&(from-waypoint).length()>.14&&map.clear(from,waypoint))return waypoint;
        }
        lastGoal=goal;routeTimer=.52;
        bool direct=map.clear(from,goal);
        if(direct&&shallow&&(from-goal).length()>7&&rame::bank(from)>0&&rame::bank(goal)>0){
            // Prefer a broad, gentle entry nearby, while allowing lake swims.
            double low=0;
            for(int i=1;i<8;i++)low=std::min(low,rame::terrain(from+(goal-from)*(i/8.)));
            if(low<-rame::Ford::immersion(1)){
                double best=(from-goal).length()-low*2.7;
                Point ford=goal;
                for(int x=-9;x<=9;x+=3){
                    Point q{double(x),rame::river(x)};
                    double depth=-rame::terrain(q);
                    if(depth>rame::Ford::immersion(1))continue;
                    double score=(q-from).length()+(goal-q).length()+depth*2.7;
                    if(score<best&&map.clear(from,q)&&map.clear(q,goal)){best=score;ford=q;}
                }
                if((ford-goal).length()>.01){detour=crossing=true;return waypoint=ford;}
            }
        }
        detour=!direct;
        if(direct)return goal;
        ++searches;
        waypoint=search.waypoint(map,from,goal);
        if((from-waypoint).length()<.02)routeTimer=.18;
        return waypoint;
    }

    void walk(rame::Ford& sim,const Map& map,int i,Point desired,double dt,bool autoPilot){
        Point from=sim.bodies[i].xy,delta=desired-speed[i];
        // The large dog takes a moment to transfer its weight. Brake harder at
        // a turn and discard blocked velocity instead of building up pressure.
        double limit=(autoPilot?23.:18.)*dt;
        speed[i]=speed[i]+unit(delta)*std::min(delta.length(),limit);
        double v=speed[i].length();
        double stride=sim.bodies[i].stride;
        sim.moveWith(i,unit(speed[i]),v,dt,[&](Point a,Point b){
            return map.slide(a,b,sim.bodies[1-i].xy);
        });
        // Longer running strides, still based on actual progress along the ground.
        auto& body=sim.bodies[i];
        body.stride=stride+(body.stride-stride)/(1+run[i]*(i?.49:.25));
        if(dt>0)speed[i]=(body.xy-from)*(1/dt);
    }

    void update(rame::Ford& sim,const Map& map,Search& search,rame::Input in,double dt){
        if(dt<=0)return;
        auto& human=sim.bodies[0];auto& dog=sim.bodies[1];
        const int lead=sim.current,other=1-lead;
        auto& leader=sim.bodies[lead];auto& pal=sim.bodies[other];
        auto decay=[&](double& value){value=std::max(0.,value-dt);};
        decay(pet);decay(called);decay(shake);decay(outingTimer);
        if(in.direction.length()>.05){pet=0;if(lead)shake=0;}
        Point input=in.direction*(1/std::max(1.,in.direction.length()));
        walk(sim,map,lead,input*(in.run?5.2:2.45),dt,false);
        Point gap=leader.xy-pal.xy;
        double distance=gap.length();
        if(distance>8.5)shake=0;
        if(sim.waiting||(!lead&&shake>0)){
            speed[other]={};pal.cooldown-=dt;
        }else{
            bool exploring=free&&!lead&&distance<8&&rame::bank(leader.xy)>0;
            if(exploring&&(outingTimer<=0||(outing-leader.xy).length()>6.5))chooseOuting(sim,map);
            Point goal=exploring?outing:leader.xy;
            // Keep the dog offset on the open trail. At a wall, target the
            // walker so a point on the wrong side of a facade cannot trap it.
            if(!lead&&!exploring&&!pet&&speed[lead].length()>.8&&distance<6){
                Point side=left(unit(speed[lead]));
                Point next=goal+side*(dot(side,gap)>0?-1.03:1.03);
                if(map.clear(goal,next)&&map.clear(pal.xy,next))goal=next;
            }
            Point next=steer(map,search,pal.xy,goal,dt,!lead&&!exploring);
            double remain=(next-pal.xy).length();
            double stop=detour?.015:exploring?.20:pet?1.12:1.36;
            double target=std::clamp((remain-stop)*(detour?6.:3.5),0.,called?6.4:exploring?3.75:5.95);
            Point aim=unit(next-pal.xy)*target;
            // Yield sideways when the player turns and walks towards the dog.
            if(distance<1.6&&!pet&&dot(gap,speed[lead])<-.05){
                Point side=left(unit(gap));
                if(!map.clear(pal.xy,pal.xy+side*.65))side=side*(-1);
                aim=side*3.1-unit(gap)*1.3;
            }
            if(exploring&&distance<1.55&&dot(aim,gap)>0)aim=left(unit(gap))*2.45;
            walk(sim,map,other,aim,dt,true);
        }
        auto turn=[&](rame::Walker& actor,Point to){
            double angleDelta=angle(to-actor.xy)-actor.yaw;
            actor.yaw+=std::clamp(std::atan2(std::sin(angleDelta),std::cos(angleDelta)),-dt*5.2,dt*5.2);
        };
        bool resting=speed[1].length()<.15;
        if(resting)idle+=dt;else idle=0;
        if(pet>0){turn(human,dog.xy);turn(dog,human.xy);}
        else if(!lead&&resting&&(called||sim.waiting||(!free&&idle>1.5)))turn(dog,human.xy);

        double feet=sim.feet(1);
        if(feet<-.12){soaked=true;wet=1;shake=0;}
        else if(soaked&&feet>.10&&rame::bank(dog.xy)>.95&&
                (!lead||resting)&&!called&&!pet&&distance<4.2){
            soaked=false;shake=1.05;++shakes;
        }
        if(feet>=0)wet=std::max(0.,wet-dt*(shake?.75:.04));
        if(!wet)soaked=false;
        bool sniff=!lead&&!sim.waiting&&!pet&&!called&&!shake&&resting&&feet>0&&
            ((free&&idle>.10)||(!free&&std::fmod(idle,7.3)>3.4&&std::fmod(idle,7.3)<5.4));
        auto blend=[&](double& value,bool on,double rate){value+=((on?1.:0.)-value)*(1-std::exp(-dt*rate));};
        blend(nose,sniff,6.8);blend(attention,called>0||pet>0,7.);
        blend(stroke,pet>.15&&pet<1.86&&(dog.xy-human.xy).length()<1.38,8.);
        for(int i=0;i<2;++i){
            blend(swim[i],sim.swimming(i),7.);
            blend(run[i],speed[i].length()>3.25,8.);
        }
        action=pet?Pet:shake?Shake:sim.waiting?Wait:sim.swimming(1)?Swim:
            called&&distance>1.65?Return:sniff?Sniff:free?Explore:Follow;
    }
};
}
