// The web renderer reads the same state and height field as the Unreal pawn.
#include "Ford.h"
#include "Actors.h"

static rame::Ford world;
#define API(name) extern "C" __attribute__((export_name(#name)))

API(reset) void reset() { world = rame::Ford{}; }
API(height) double height(double x, double y) { return rame::terrain({x,y}); }
API(bank) double bank(double x, double y) { return rame::bank({x,y}); }
API(river) double river(double x) { return rame::river(x); }
API(setHour) void setHour(double h) { world.hour = std::clamp(h,0.,23.999); }
API(house) double house(int id,int axis)
{
    const auto p=valley::cottage(std::clamp(id,0,7));
    return axis==0 ? p.x : p.y;
}

// The village and painted trees only exist on the web map. Slide along
// facades and repel the controlled walker from tree trunks.
static void avoidScenery(rame::Point previous)
{
    auto& p=world.bodies[world.current].xy;
    if(p.x>30 && p.x<65 && p.y>8){
        for(int i=0;i<8;++i){
            const auto c=valley::cottage(i);
            if(std::abs(p.x-c.x)>=2.8 || std::abs(p.y-c.y)>=2.5)continue;
            if(std::abs(previous.x-c.x)>=2.8)p.x=previous.x;
            else p.y=previous.y;
        }
    }
    for(int i=0;i<valley::trees;++i){
        const auto& tree=valley::wood[i];
        if(std::abs(tree.p.x-p.x)>1.1 || std::abs(tree.p.y-p.y)>1.1)continue;
        rame::Point diff=p-rame::Point{tree.p.x,tree.p.y};
        double length=diff.length(),gap=tree.h*.023+.32;
        if(length<gap && length>0.0001)p=p+diff*((gap-length)/length);
    }
    p.x=std::clamp(p.x,1-rame::Limit,rame::Limit-1);
    p.y=std::clamp(p.y,1-rame::Limit,rame::Limit-1);
}
API(step) void step(double x, double y, int flags, double dt, double factor)
{
    const int steps=std::max(1,int(std::ceil(std::clamp(dt,0.,.25)*30)));
    for(int k=0;k<steps;k++){
        const auto before=world.bodies[world.current^int(bool(flags&2))].xy;
        world.advance({{x,y},bool(flags&1),bool(flags&2),bool(flags&4),bool(flags&8)},dt/steps,factor);
        if(x!=0||y!=0)avoidScenery(before);
        flags&=1;
    }
}
API(readState) double readState(int key)
{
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
