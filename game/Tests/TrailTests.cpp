#include "../Web/Companion.h"
#include <cstdlib>
#include <iostream>

namespace {
trail::Map map;
trail::Search planner;
void check(bool value,const char* name){
    if(!value){std::cerr<<"FAIL "<<name<<'\n';std::exit(1);}
    std::cout<<"PASS "<<name<<'\n';
}
}
int main(){
    using rame::Point;
    map.init();
    map.add({{0,0},2.84,2.54});
    map.add({{5,3},.68,0});
    check(!map.clear({-4,2.53},{4,2.53})&&map.clear({-4,2.55},{4,2.55}),"edge of a cottage");
    check(!map.clear({4,2.34},{6,2.34})&&map.clear({4,2.30},{6,2.30}),"edge of a trunk");
    Point from{-3,1},toward{-.5,2};
    Point slid=map.slide(from,toward,{8,8});
    check(slid.x< -2.84&&slid.x> -2.841&&slid.y==2,"slide along wall without penetration");
    Point stop=map.slide({-5,0},{9,0},{-2,0});
    check(stop.x< -2.94&&stop.x> -2.941,"nearer companion takes priority over wall");
    stop=map.slide({0,3},{12,3},{8,3});
    check(stop.x<4.32&&stop.x>4.319,"swept sprint stops at trunk before companion");
    Point home{9,0},p{-9,0};
    for(int i=0;i<20&&!map.clear(p,home);i++){
        auto next=planner.waypoint(map,p,home);
        if(!map.clear(p,next))return 1;
        p=next;
    }
    check(map.clear(p,home),"detour with conservative continuous shortcuts");

    map.init();
    for(int s:{-1,1}){
        map.add({{0.,4.*s},4.6,.6});
        map.add({{4.*s,0.},.6,4.6});
    }
    auto unreachable=planner.waypoint(map,{0,0},{9,0});
    check(unreachable.length()==0,"no teleport from enclosed space");
    map.init();
    trail::Companion dog;
    auto q=dog.steer(map,planner,{8,14},{8,-7},.016,true);
    check(q.y>-7&&rame::terrain(q)>=-rame::Ford::immersion(1),"prefer nearby shallow crossing");
    rame::Ford sim;
    sim.bodies[0].xy={-2,0};sim.bodies[1].xy={2,0};
    map.add({{0,0},1.,1.});
    for(int i=0;i<240;i++)
        dog.walk(sim,map,0,{5,0},1./60,false);
    double held=sim.bodies[0].stride;
    unsigned ring=sim.nextRing;
    for(int i=0;i<100;i++)
        dog.walk(sim,map,0,{5,0},1./60,false);
    check(held>0&&sim.bodies[0].stride==held&&sim.nextRing==ring,"blocked steps make no waves or footfalls");
}
