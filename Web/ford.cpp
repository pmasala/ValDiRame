// The web renderer reads the same state and height field as the Unreal pawn.
#include "Ford.h"
#include "Companion.h"
static trail::Map paths;
static trail::Search planner;
static trail::Companion partner;
#include "Actors.h"

static rame::Ford world;
#define API(name) extern "C" __attribute__((export_name(#name)))

API(reset) void reset() { world = rame::Ford{}; partner={}; }
API(height) double height(double x, double y) { return rame::terrain({x,y}); }
API(bank) double bank(double x, double y) { return rame::bank({x,y}); }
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
    for(int i=0;i<valley::trees;i++){
        const auto& tree=valley::wood[i];
        paths.add({{tree.p.x,tree.p.y},tree.h*.023+.40,0});
    }
    for(int i=0;i<8;i++){
        auto c=valley::cottage(i);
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
        partner.update(world,paths,planner,input,delta);
    });
}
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
