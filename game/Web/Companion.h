#pragma once
#include "Trail.h"
#include "DogShape.h"
#include "House/Doors.h"
#include "Fetch.h"
#include "DogMotion.h"
#include "Turn.h"

namespace trail {
enum Action { Follow, Explore, Sniff, Wait, Return, Shake, Pet, Swim };
struct Companion {
    double trailLead=0;
    // The host chooses the scent, never the pose or position of the dog.
    struct Signal {
        int kind=0,guest=0,reply=0;
        Point aim{},mark{},lookAt{};
        float facing=0,age=0,answerTime=0,guestTime=0;
        double gaze=0,weight=0;
        bool active=false,back=false;
    } signal;
    static constexpr double Sprint[2]={7.2,8.4};
    Turn turnState;
    double trot=0;
    // Ground distance per full cycle, shared with the articulated feet.
    double cycle(int i)const{
        return i ? (1.12+.48*trot+1.68*run[1])*dogShape().stride : 1.57+2.18*run[0];
    }
    Point speed[2]{},waypoint{},lastGoal{},outing{};
    double routeTimer=0,outingTimer=0,idle=0,pet=0,shake=0,wet=0,called=0;
    double nose=0,attention=0,swim[2]{},run[2]{},stroke=0;
    int action=Follow,trip=0,searches=0,shakes=0;
    bool free=false,soaked=false,detour=false,crossing=false;

    // A breadcrumb trail resolves tight turns and changes of floor that a
    // metre-spaced outdoor grid cannot represent. Recheck every shortcut
    // against current doors and stairs, including after a wait or role swap.
    struct Track { Point p; double z; };
    static constexpr int Capacity=300;
    Track tracks[Capacity]{};
    int cursor=0,samples=0,guiding=-1;
    void remember(int i,Point p){
        if(guiding!=i){guiding=i;cursor=samples=0;}
        if(samples&&(tracks[(cursor+Capacity-1)%Capacity].p-p).length()<.155)return;
        tracks[cursor]={p,borgo::state.feet[i]};
        cursor=(cursor+1)%Capacity;
        samples=std::min(Capacity,samples+1);
    }
    // Optional high-resolution guidance for the companion at stair landings.
    int (*guide)(Point,Point,int,int,int,Point*,int)=nullptr;
    int house=0,steps=0,leg=0;
    Point route[48];
    double refresh=0;
    bool trace(const Map& map,Point a,Point b,int who,Point& next,bool& partial,double dt){
        if(borgo::index(a)<0&&borgo::index(b)<0)return false;
        auto reachable=[&](Point p,double target){
            double z=borgo::state.feet[who],distance=(p-a).length();
            if(distance>12||map.hit(a,p,0,false))return false;
            int n=1+int(distance/.078);
            for(int j=1;j<=n;j++)
                if(!borgo::canStep(a+(p-a)*(double(j)/n),z))return false;
            return std::abs(target-z)<.26;
        };
        if(reachable(b,borgo::state.feet[1-who])){steps=0;refresh=0;next=b;partial=false;return true;}
        if(guide&&house&&house!=2&&(b-a).length()<11.5){
            refresh-=dt;
            if(refresh<=0){
                steps=guide(a,b,house,int(borgo::state.feet[1-who]>1.92),who,route,48);
                leg=0;refresh=.48;
            }
            while(leg<steps&&(route[leg]-a).length()<.059)++leg;
            if(leg<steps){
                next=route[leg];partial=true;return true;
            }
        }
        for(int j=1;j<=samples;j++){
            auto& step=tracks[(cursor+Capacity-j)%Capacity];
            if((step.p-a).length()<.075||!reachable(step.p,step.z))continue;
            next=step.p;partial=true;return true;
        }
        return false;
    }
    bool canPet(const rame::Ford& sim,const Map& map)const{
        Point a=sim.bodies[0].xy,b=sim.bodies[1].xy;
        return !game.phase && !sim.current && !pet && !shake && (a-b).length()<=2.15 &&
            sim.feet(0)>=0 && sim.feet(1)>=0 && casa::loft[0]==casa::loft[1] && casa::layer(map,0).clear(a,b);
    }

    void command(rame::Ford& sim,const Map& map,int flags){
        if(flags&(2|4|8|16|32))response.greeting=0;
        if(flags&64 && !game.phase && !pet && !shake && sim.feet(1)>.01){
            response.greeting=4.2;
            speed[0]=speed[1]={};called=0;idle=0;
        }
        if(flags&(2|4|8|16))game.stop();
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
            if(Map::inside(p)&&garden::bank(p)>.65&&map.clear(p,p)&&map.connect(p)>=0){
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
        if(direct&&shallow&&(from-goal).length()>7&&garden::bank(from)>0&&garden::bank(goal)>0){
            // Prefer a broad, gentle entry nearby, while allowing lake swims.
            double low=0;
            for(int i=1;i<8;i++)low=std::min(low,garden::walk(from+(goal-from)*(i/8.)));
            if(low<-dogShape().draft){
                double best=(from-goal).length()-low*2.7;
                Point ford=goal;
                for(int x=-9;x<=9;x+=3){
                    Point q{double(x),rame::river(x)};
                    double depth=-garden::walk(q);
                    if(depth>dogShape().draft)continue;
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
        Point from=sim.bodies[i].xy;
        if(borgo::index(from)>=0&&desired.length()>2.04)desired=unit(desired)*2.04;
        if(casa::close(from)){
            double cap=casa::inside(from)?2.22:3.35;
            if(casa::stairs(casa::local(from)))cap=1.66;
            if(desired.length()>cap)desired=unit(desired)*cap;
        }
        if(pendici::outside(from)&&desired.length()>.02){
            // Preserve a physical pace along the surface, even on a rib.
            Point dir=unit(desired);
            double rise=(garden::walk(from+dir*.37)-garden::walk(from-dir*.37))/.74;
            desired=desired*(1/std::sqrt(1+rise*rise));
        }
        double facing=sim.bodies[i].yaw;
        bool groundTurn=i==1&&chosenDog==0&&!sim.swimming(1);
        if(groundTurn){
            // Preserve the planner's clearance around rock faces, trees and
            // stairs. Direct steering and fetch have room for a physical arc.
            auto arc=turnState.drive(desired,facing,speed[i].length(),dt,autoPilot);
            if(!autoPilot||game.phase)desired=arc;
        }
        Point delta=desired-speed[i];
        // The large dog takes a moment to transfer its weight. Brake harder at
        // a turn and discard blocked velocity instead of building up pressure.
        bool braking=dot(delta,speed[i])<0;
        double limit=(braking?32.:autoPilot?24.:18.)*dt;
        speed[i]=speed[i]+unit(delta)*std::min(delta.length(),limit);
        double v=speed[i].length();
        double stride=sim.bodies[i].stride;
        sim.moveWith(i,unit(speed[i]),v,dt,[&](Point a,Point b){
            auto peer=sim.bodies[1-i].xy;
            if(std::abs(sim.feet(i)-sim.feet(1-i))>1.6)peer={500,500};
            return borgo::move(i,a,map.slide(a,b,peer,.48+.46*dogShape().scale));
        });
        // Longer running strides, still based on actual progress along the ground.
        auto& body=sim.bodies[i];
        if(groundTurn)body.yaw=facing;
        casa::arrive(i,body.xy);
        double advance=(body.xy-from).length();
        if(pendici::outside(from))advance=std::hypot(advance,garden::walk(from)-garden::walk(body.xy));
        body.stride=stride+advance*6.28318530718/cycle(i);
        if(dt>0)speed[i]=(body.xy-from)*(1/dt);
    }

    Fetch game;
    Reaction response;
    int launch(rame::Ford& sim,const Map& map,int item,double yaw){
        int result=game.start(sim,map,item,yaw);
        if(result==1){
            response.greeting=0;
            sim.waiting=false;free=detour=crossing=false;
            pet=called=routeTimer=shake=idle=0;
            speed[0]=speed[1]={};
        }
        return result;
    }
    void play(rame::Ford& sim,const Map& map,double dt){
        auto& g=game;
        auto& h=sim.bodies[0];auto& d=sim.bodies[1];
        g.age+=dt;g.elapsed+=dt;
        auto face=[&](rame::Walker& actor,double yaw){
            double delta=yaw-actor.yaw;
            actor.yaw+=std::clamp(std::atan2(std::sin(delta),std::cos(delta)),-dt*8,dt*8);
        };
        face(h,g.yaw);
        auto go=[&](Point goal,double maxV,double stop){
            Point v=goal-d.xy;
            double remaining=v.length()-stop;
            double speedTarget=std::min(maxV,std::max(0.,std::min(remaining*11.,std::sqrt(std::max(0.,49*remaining)))));
            walk(sim,map,1,unit(v)*speedTarget,dt,true);
            return remaining<.022&&speed[1].length()<.32;
        };
        switch(g.phase){
        case Fetch::Invite:{
            Point from=d.xy-h.xy,to=g.ready-h.xy;
            // Walk around the thrower instead of cutting through their legs.
            double diff=angle(to)-angle(from);
            diff=std::atan2(std::sin(diff),std::cos(diff));
            bool around=std::abs(diff)>.72;
            Point goal=around?h.xy+forward(angle(from)+std::copysign(.64,diff))*to.length():g.ready;
            if(go(goal,3.8,0)&&!around){
                face(d,g.yaw+3.14159265);
                if(g.age>.69&&dot(forward(d.yaw),forward(g.yaw))<-.98)g.enter(Fetch::Tug);
            }
            break;
        }
        case Fetch::Tug:
            speed[1]={};face(d,g.yaw+3.14159265);
            if(g.age>1.04)g.enter(Fetch::Swing);
            break;
        case Fetch::Swing:
            if(g.age>.23)face(d,g.yaw);
            if(g.age>.59)g.enter(Fetch::Pursue);
            break;
        case Fetch::Pursue:{
            g.flight(dt);
            double pace=dogShape().pace*(chosenDog==5?.72:.94);
            if(go(g.end,pace,g.reach(1))){
                face(d,angle(g.end-d.xy));
                if(g.clock>g.toy().flight*(1+1.65*g.toy().rebound))g.enter(Fetch::Bite);
            }
            break;
        }
        case Fetch::Bite:
            speed[1]={};
            if(g.age>.78)face(d,angle(g.hand-d.xy));
            if(g.age>1.17)g.enter(Fetch::Carry);
            break;
        case Fetch::Carry:
            if(go(g.hand,dogShape().pace*.71,g.reach(1))){
                face(d,angle(g.hand-d.xy));g.enter(Fetch::Chew);
            }
            break;
        case Fetch::Chew:
            speed[1]={};face(d,angle(g.hand-d.xy));
            if(g.age>g.toy().play+.46){g.completed++;g.dropped=true;g.stop();}
            break;
        default:break;
        }
        if(g.age>7||g.elapsed>19)g.stop();
    }

    void update(rame::Ford& sim,const Map& base,Search& search,rame::Input in,double dt){
        if(dt<=0)return;
        signal.active=false;
        turnState.intent=0;
        turnState.rate=std::clamp(turnState.rate,-9.6,9.6);
        if(sim.swimming(1)||response.greeting>0||(!sim.current&&sim.waiting)||(game.phase&&game.phase!=Fetch::Invite&&game.phase!=Fetch::Pursue&&game.phase!=Fetch::Carry))turnState.rate=0;
        auto& human=sim.bodies[0];auto& dog=sim.bodies[1];
        const int lead=sim.current,other=1-lead;
        auto& leader=sim.bodies[lead];auto& pal=sim.bodies[other];
        auto decay=[&](double& value){value=std::max(0.,value-dt);};
        decay(pet);decay(called);decay(shake);decay(outingTimer);
        if(in.direction.length()>.05){pet=0;if(lead)shake=0;}
        Point input=in.direction*(1/std::max(1.,in.direction.length()));
        if(input.length()>.05){game.stop();response.greeting=0;}
        decay(response.greeting);
        if(response.greeting>0){
            auto face=[&](rame::Walker& actor,Point to){
                double a=angle(to-actor.xy)-actor.yaw;
                actor.yaw+=std::clamp(std::atan2(std::sin(a),std::cos(a)),-dt*6,dt*6);
            };
            face(dog,human.xy);face(human,dog.xy);
        }else if(game.phase){
            play(sim,base,dt);
        }else{
        remember(lead,leader.xy);
        walk(sim,casa::layer(base,lead),lead,input*(in.run?(lead?dogShape().pace:Sprint[0]):lead?2.45*std::sqrt(dogShape().stride):2.45),dt,false);
        const Map& map=casa::layer(base,other);
        bool changing=casa::loft[lead]!=casa::loft[other];
        Point gap=leader.xy-pal.xy;
        double distance=gap.length();
        if(distance>8.5)shake=0;
        if(sim.waiting||(!lead&&shake>0)){
            speed[other]={};pal.cooldown-=dt;
        }else{
            bool exploring=!changing&&!casa::close(leader.xy)&&borgo::index(leader.xy)<0&&free&&!lead&&distance<8&&garden::bank(leader.xy)>0;
            if(exploring&&(outingTimer<=0||(outing-leader.xy).length()>6.5))chooseOuting(sim,map);
            Point goal=exploring?outing:leader.xy;
            auto place=casa::local(pal.xy);
            if(changing){
                // Lead the follower through the same stairwell from either floor.
                if(casa::loft[other])goal=casa::site(3,place.x>2.65?2.9:4.);
                else goal=casa::site(3,place.x>2.65&&place.y>0?4.:1.);
            }
            // Maintain a parallel track when there is room on both sides.
            // Predict the next footfall so the follower need not stop and
            // sprint to make up the gap on every turn or change of pace.
            bool alongside=false;
            Point ahead=unit(speed[lead]),across=left(ahead);
            if(!changing&&!casa::close(leader.xy)&&borgo::index(leader.xy)<0&&!exploring&&!pet&&speed[lead].length()>.2&&distance<5){
                Point lane=goal+across*(dot(across,gap)>0?-1.15:1.15);
                if(lead&&chosenDog==0){
                    // Elio runs half a stride behind the poodle and gives
                    // her room to cut back across his path.
                    Point back=lane-ahead*std::min(.89,speed[lead].length()*.155);
                    if(map.clear(lane,back)&&map.clear(pal.xy,back))lane=back;
                }
                if(!lead&&chosenDog==0&&trailLead>0){
                    Point nose=lane+ahead*std::min(trailLead,speed[lead].length()*.54);
                    if(map.clear(lane,nose)&&map.clear(pal.xy,nose)&&garden::bank(nose)>0)lane=nose;
                }
                Point look=lane+ahead*std::min(.9,speed[lead].length()*.16);
                if(map.clear(goal,lane)&&map.clear(pal.xy,look)&&map.clear(pal.xy,lane)){
                    goal=lane;alongside=true;
                }
            }
            // A short trip from Elio to the clue. Never steer through a
            // solid, override a recall, or remove control from the player.
            auto& cue=signal;
            if(cue.kind&&!lead&&!changing&&!exploring&&!free&&!called&&!pet&&!shake&&
               input.length()<.05&&speed[0].length()<.24&&distance<5.4&&
               (cue.aim-human.xy).length()<4.25&&garden::bank(cue.aim)>.01&&
               !sim.swimming(1)&&map.clear(pal.xy,cue.aim)&&map.clear(leader.xy,cue.aim)){
                cue.active=true;
                goal=cue.age<.52?pal.xy:cue.aim;
                alongside=false;detour=crossing=false;routeTimer=0;
            }
            Point next;
            if(cue.active){
                next=goal;
                // When Elio is between the dog and the scent, skim his
                // shoulder instead of pushing straight through his feet.
                Point along=unit(goal-pal.xy),side=left(along);
                double ahead=dot(gap,along),cross=dot(gap,side);
                if(ahead>0&&ahead<(goal-pal.xy).length()&&std::abs(cross)<.88){
                    for(double k:{1.,-1.}){
                        Point bypass=leader.xy+side*((cross<0?1.:-1.)*k*1.14);
                        if(map.clear(pal.xy,bypass)&&map.clear(bypass,goal)){
                            next=bypass;break;
                        }
                    }
                }
            }
            else if(!changing&&!exploring&&trace(map,pal.xy,leader.xy,other,next,detour,dt)){
                routeTimer=0;crossing=false;alongside=false;
            }else next=steer(map,search,pal.xy,goal,dt,!lead&&!exploring);
            double remain=(next-pal.xy).length();
            double stop=(detour||changing)?.015:exploring?.20:pet?.53+.59*dogShape().scale:1.36;
            double target=std::clamp((remain-stop)*(detour?6.:3.5),0.,called?8.85:exploring?3.75:8.65);
            if(cue.active)target=std::clamp((remain-.065)*4.2,0.,cue.kind==3?4.65:2.86);
            Point aim=unit(next-pal.xy)*target;
            if(alongside&&!detour&&!crossing){
                aim=speed[lead]+(goal-pal.xy-speed[lead]*dt)*3.2;
                aim=aim*(8.65/std::max(8.65,aim.length()));
            }
            // Yield only inside the player's path. A companion already in
            // the other lane must not step across the leader on the bridge.
            if(!changing&&distance<1.6&&!pet&&dot(gap,speed[lead])<-.05&&std::abs(dot(across,gap))<.88){
                Point side=across*(dot(across,gap)>0?-1.:1.);
                if(!map.clear(pal.xy,pal.xy+side*.65))side=side*(-1);
                aim=side*3.1-unit(gap)*1.3;
            }
            // Back out of a narrow passage even when collision has already
            // brought the leader to rest. A side step alone can hit a jamb.
            if((casa::close(pal.xy)||borgo::index(pal.xy)>=0)&&!changing&&input.length()>.1&&distance<1.8){
                Point d=unit(input),side=left(d),away=pal.xy-leader.xy;
                if(dot(away,d)>.01&&std::abs(dot(away,side))<.96){
                    double best=-1e6;
                    auto p=casa::local(pal.xy);
                    bool narrow=borgo::index(pal.xy)>=0||(std::abs(p.x)<.8&&p.y<.55)||
                         (std::abs(p.x+2)<.68&&p.y>2.3)||casa::stairs(p);
                    for(double theta:{0.,.50,-.50,1.,-1.,1.47,-1.47,1.98,-1.98}){
                        Point opt=d*std::cos(theta)+side*std::sin(theta);
                        if(dot(opt,away)<-.01)continue;
                        double reach=0;
                        double foot=borgo::state.feet[other];
                        for(int sample=1;sample<=12;sample++){
                            double r=sample*.094;
                            auto trial=pal.xy+opt*r;
                            if(map.hit(pal.xy,trial,0,false)||!borgo::canStep(trial,foot))break;
                            reach=r;
                        }
                        double score=reach+.4*dot(opt,away)+(narrow?1.35*dot(d,opt):
                            1.48*std::abs(dot(opt,side))+.65*std::abs(dot(away,side)+dot(opt,side)));
                        if(reach>0&&score>best){best=score;aim=opt*2.9;}
                    }
                }
            }
            if(exploring&&distance<1.55&&dot(aim,gap)>0)aim=left(unit(gap))*2.45;
            walk(sim,map,other,aim,dt,true);
        }
        }
        double distance=(human.xy-dog.xy).length();
        auto turn=[&](rame::Walker& actor,Point to){
            double angleDelta=angle(to-actor.xy)-actor.yaw;
            actor.yaw+=std::clamp(std::atan2(std::sin(angleDelta),std::cos(angleDelta)),-dt*5.2,dt*5.2);
        };
        bool resting=speed[1].length()<.15;
        if(resting&&!game.phase&&!response.greeting)idle+=dt;else idle=0;
        if(pet>0){turn(human,dog.xy);turn(dog,human.xy);}
        else if(signal.active&&resting&&signal.age>.52)
            turn(dog,signal.back?human.xy:signal.lookAt);
        else if(!game.phase&&!lead&&resting&&(called||sim.waiting||(!free&&idle>1.5)))turn(dog,human.xy);

        auto look=(signal.back?human.xy:signal.lookAt)-dog.xy;
        double offset=angle(look)-dog.yaw;
        signal.gaze+=(std::clamp(std::atan2(std::sin(offset),std::cos(offset)),-.8,.8)-signal.gaze)*(1-std::exp(-dt*12.));
        signal.weight+=((signal.active?1.:0.)-signal.weight)*(1-std::exp(-dt*8.));
        double feet=sim.feet(1);
        if(feet<-.12){soaked=true;wet=1;shake=0;}
        else if(soaked&&feet>.10&&garden::bank(dog.xy)>.95&&
                (!lead||resting)&&!called&&!pet&&distance<4.2){
            soaked=false;shake=1.05;++shakes;
        }
        if(feet>=0)wet=std::max(0.,wet-dt*(shake?.75:.04));
        if(!wet)soaked=false;
        bool sniff=!response.greeting&&!game.phase&&!lead&&!sim.waiting&&!pet&&!called&&!shake&&resting&&feet>0&&
            ((free&&idle>.10)||(!free&&std::fmod(idle,7.3)>3.4&&std::fmod(idle,7.3)<5.4));
        auto blend=[&](double& value,bool on,double rate){value+=((on?1.:0.)-value)*(1-std::exp(-dt*rate));};
        blend(nose,sniff,6.8);blend(attention,response.greeting>0||called>0||pet>0||game.phase==Fetch::Invite||game.phase==Fetch::Swing||game.phase==Fetch::Tug,7.);
        blend(stroke,pet>.15&&pet<1.86&&(dog.xy-human.xy).length()<1.38,8.);
        for(int i=0;i<2;++i){
            blend(swim[i],sim.swimming(i),7.);
            double v=speed[i].length();
            auto approach=[&](double& amount,double a,double b){
                amount+=(rame::ease((v-a)/(b-a))-amount)*(1-std::exp(-dt*12.));
            };
            if(i)v/=std::sqrt(dogShape().stride);
            if(i)approach(trot,1.1,2.8);
            approach(run[i],i?3.6:2.65,i?6.8:5.7);
        }
        action=pet?Pet:shake?Shake:sim.waiting?Wait:sim.swimming(1)?Swim:
            called&&distance>1.65?Return:sniff?Sniff:free?Explore:Follow;
    }
};
}
