// The web renderer reads the same state and height field as the Unreal pawn.
#include "Ford.h"
#include "Companion.h"
static trail::Map paths;
static trail::Search planner;
static trail::Companion partner;
#include "Weather.h"
#include "Gait.h"
#include "Actors.h"

static rame::Ford world;
#define API(name) extern "C" __attribute__((export_name(#name)))

API(reset) void reset() { world = rame::Ford{}; world.floorAt=garden::walk; partner={}; valley::sky={}; valley::contact::clear(); }
API(height) double height(double x, double y) { return garden::bed({x,y}); }
API(bank) double bank(double x, double y) { return garden::bank({x,y}); }
API(river) double river(double x) { return rame::river(x); }
API(setHour) void setHour(double h) { world.hour = std::clamp(h,0.,23.999); }
API(house) double house(int id,int axis)
{
    const auto p=valley::cottage(std::clamp(id,0,7));
    return axis==0 ? p.x : p.y;
}

// Navigation is built from the same trees and cottages as both renderers.
static void buildPaths(){
    paths.init();
    for(int s:{-1,1}) paths.add({{garden::X+s*garden::HalfWidth,garden::Y},.37,garden::Span});
    paths.add({{garden::ShrineX,garden::ShrineY},3.9,3.2});
    memset(valley::lee,0,sizeof(valley::lee));
    for(int i=0;i<valley::trees;i++){
        const auto& tree=valley::wood[i];
        valley::windbreak(tree.p.x,tree.p.y,.95f,tree.h*.51f,.54f);
        paths.add({{tree.p.x,tree.p.y},tree.h*.023+.40,0});
    }
    for(int i=0;i<8;i++){
        auto c=valley::cottage(i);
        valley::windbreak(c.x,c.y,3.54f,13.f,.88f);
        paths.add({{c.x,c.y},2.84,2.54});
    }
}
API(step) void step(double x, double y, int flags, double dt, double factor)
{
    rame::Input input{{x,y},bool(flags&1),bool(flags&2),bool(flags&4),bool(flags&8)};
    if((flags&16)&&!partner.free)input.call=true;
    else if(flags&16){flags=(flags&~16)|8;input.call=true;}
    bool first=true;
    world.advanceWith(input,dt,factor,[&](double delta){
        if(first){partner.command(world,paths,flags);first=false;}
        valley::sky.advance(delta);
        valley::contact::Pose before[]={valley::contact::pose(world,0),valley::contact::pose(world,1)};
        partner.update(world,paths,planner,input,delta);
        valley::advancePose(world,delta);
        valley::contact::advance(before,world,delta);
    });
}
API(weather) void weather(int mode){valley::sky.weather=std::clamp(mode,0,3);}
API(breeze) void breeze(int mode){valley::sky.direction=std::clamp(mode,0,2);}
API(currentAt) float currentAt(float x,float y){return valley::gust(x,y);}
API(shelter) uint8_t* shelter(){return &valley::lee[0][0][0];}
API(silhouettes) void silhouettes(){valley::contact::silhouettes();}
API(plantInfo) valley::contact::Info* plantInfo(){return valley::contact::info;}
API(bendData) valley::contact::Bend* bendData(){return valley::contact::bends[0];}
API(bendCount) int bendCount(){return valley::contact::count;}
API(readState) double readState(int key)
{
    switch(key){
        case 52:return partner.action;
        case 53:return partner.free;
        case 54:return partner.canPet(world,paths);
        case 55:return partner.shakes;
        case 56:return partner.searches;
        case 57:return partner.nose;
        case 58:return partner.stroke;
        case 59:return partner.wet;
        case 60:return partner.swim[0];
        case 61:return partner.swim[1];
        case 62:return partner.speed[0].length();
        case 63:return partner.speed[1].length();
        case 64:return valley::sky.cover;
        case 65:return valley::sky.rain;
        case 66:return valley::sky.wet;
        case 67:return valley::sky.flow;
        case 68:return valley::sky.travel;
        case 69:return valley::sky.weather;
        case 70:return valley::sky.direction;
        case 71:case 72:return valley::contact::rustle[key-71];
        case 73:case 74:return valley::contact::hits[key-73];
        case 75:case 76:return partner.run[key-75];
        case 77:return partner.trot;
    }
    if (key == 0) return world.seconds;
    if (key == 1) return world.hour;
    if (key == 2) return world.current;
    if (key == 3) return world.waiting;
    if (key >= 4 && key < 16)
    {
        const int i = (key-4)/6;
        const auto& b = world.bodies[i];
        switch ((key-4)%6)
        {
            case 0: return b.xy.x;
            case 1: return b.xy.y;
            case 2: return world.feet(i);
            case 3: return b.yaw;
            case 4: return b.stride;
            case 5: return world.swimming(i);
        }
    }
    if (key >= 16 && key < 52)
    {
        const auto& r = world.ripples[(key-16)/3];
        switch ((key-16)%3)
        {
            case 0: return r.xy.x;
            case 1: return r.xy.y;
            case 2: return r.age;
        }
    }
    return 0;
}

#include "View.h"
