// The web renderer reads the same state and height field as the Unreal pawn.
#include "Ford.h"
#include "Companion.h"
#include "Alba.h"
static trail::Map paths;
static trail::Search planner;
static trail::Companion partner;
#include "Weather.h"
#include "Gait.h"
namespace valley {int closeShot=0;}
#include "Regia.h"
#include "Actors.h"

static rame::Ford world;
static bool seekingAlba=false;
#define API(name) extern "C" __attribute__((export_name(#name)))

API(pairOnly) void pairOnly() { seekingAlba=true;trail::alba={}; }
API(reset) void reset() { seekingAlba=false;valley::closeShot=0;world = rame::Ford{};for(int i:{0,1}){valley::heading[i]=world.bodies[i].yaw;valley::moveAmount[i]=0;} world.boundary=pendici::Rim; world.dogDraft=trail::dogShape().draft; world.floorAt=garden::walk; world.levelAt=casa::level; casa::reset(paths); borgo::state={}; partner={};trail::alba={}; valley::sky={}; valley::contact::clear(); }
API(chooseDog) int chooseDog(int n){
    if(n>=0 && n<int(std::size(trail::breeds))){
        partner.game.stop();partner.response={};partner.turnState={};trail::chosenDog=n;
        world.dogDraft=trail::dogShape().draft;
        partner.routeTimer=0;
        partner.swim[1]=world.swimming(1);
    }
    return trail::chosenDog;
}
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
    paths.init(true);
    for(int s:{-1,1}) paths.add({{garden::X+s*garden::HalfWidth,garden::Y},.37,garden::Span});
    paths.add({{garden::ShrineX,garden::ShrineY},3.9,3.2});
    memset(valley::lee,0,sizeof(valley::lee));
    for(int i=0;i<valley::trees;i++){
        const auto& tree=valley::wood[i];
        valley::windbreak(tree.p.x,tree.p.y,.95f,tree.h*.51f,.54f);
        bool outside=pendici::outside({tree.p.x,tree.p.y});
        paths.add({{tree.p.x,tree.p.y},tree.h*.023+(outside?.32:.40),0});
    }
    for(int i=0;i<8;i++){
        auto c=valley::cottage(i);
        valley::windbreak(c.x,c.y,3.54f,13.f,.88f);
        paths.add({{c.x,c.y},2.84,2.54});
    }
    valley::windbreak(casa::X,casa::Y+2.6,5.f,14.f,.86f);
    for(auto& o:borgo::streetFurniture)paths.add({{o.x,o.y},o.w,o.d});
    for(auto& h:borgo::houses){
        if(h.id>=19)break;
        valley::windbreak(h.x,h.y,h.a,16.f,.88f);
        paths.add({{h.x,h.y},h.a+.025,h.b+.16},true);
        if(h.id==3)paths.add({h.site(0,-5.1),2.13,1.98},true);
    }
    casa::furnish(paths);casa::sync(paths);
}
API(stopPlay) void stopPlay(){partner.game.stop();}
API(throwToy) int throwToy(int item,double yaw){return partner.launch(world,paths,item,yaw);}
// Transfer the last authored stance to the simulation before the real
// throw. The off-camera follower has moved while watching the feint.
// Use this same entry point when loading the invitation from the diary.
API(offerBranch) int offerBranch(double yaw){
    auto& d=world.bodies[1];
    const auto old=d;
    d.xy=world.bodies[0].xy+rame::Point{.94,-.21};
    d.yaw=3.141592653589793;
    int result=partner.launch(world,paths,2,yaw);
    if(result!=1){d=old;return result;}
    valley::heading[1]=float(d.yaw);
    valley::moveAmount[1]=0;
    partner.turnState={};
    partner.routeTimer=0;
    return result;
}
namespace valley {inline rame::Point driving{};inline bool manualLens=false;}
API(manualLens) void manualLens(int v){valley::manualLens=v!=0;}
API(step) void step(double x, double y, int flags, double dt, double factor)
{
    valley::driving={x,y};
    rame::Input input{{x,y},bool(flags&1),bool(flags&2),bool(flags&4),bool(flags&8)};
    if((flags&16)&&!partner.free)input.call=true;
    else if(flags&16){flags=(flags&~16)|8;input.call=true;}
    bool first=true;
    world.advanceWith(input,dt,factor,[&](double delta){
        if(first){partner.command(world,paths,flags);first=false;}
        valley::sky.advance(delta);borgo::advance(delta);
        if(casa::advance(paths,delta))partner.routeTimer=0;
        valley::contact::Pose before[]={valley::contact::pose(world,0),valley::contact::pose(world,1)};
        // While posing, keep the same mark and do not initiate an idle U-turn.
        if(valley::closeShot)partner.idle=0;
        partner.update(world,paths,planner,input,delta);
        if(!seekingAlba)trail::alba.advance(world,paths,delta);
        valley::advancePose(world,delta);
        valley::contact::advance(before,world,delta);
    });
}
API(interact) int interact(){partner.routeTimer=0;return borgo::index(world.bodies[0].xy)>=0?borgo::use(world):casa::use(world,paths);}
API(fitting) double fitting(int i){if(i>=12&&i<12+borgo::N)return borgo::state.open[i-12];return i>=0&&i<casa::N?casa::hardware.open[i]:0;}
API(room) int room(int i){
    if(i<0||i>1)return 0;
    auto p=world.bodies[i].xy,q=casa::local(p);
    if(borgo::inside(p))return borgo::state.feet[i]>2?5:2;
    if(!casa::inside(p))return casa::close(p)?1:0;
    if(casa::loft[i])return 5;
    if(casa::stairs(q))return 4;
    return q.x<-.97&&q.y>2.7?3:2;
}
API(weather) void weather(int mode){valley::sky.weather=std::clamp(mode,0,3);}
API(breeze) void breeze(int mode){valley::sky.direction=std::clamp(mode,0,2);}
API(currentAt) float currentAt(float x,float y){return valley::gust(x,y);}
API(shelter) uint8_t* shelter(){return &valley::lee[0][0][0];}
API(silhouettes) void silhouettes(){valley::contact::silhouettes();}
API(organMap) valley::contact::Region* organMap(int id,int count){
    using namespace valley::contact;
    if(id<20||id>=40||count<0||count>Sections)return nullptr;
    sizes[id-20]=count;
    return shapes[id-20];
}
API(flatPlants) void flatPlants(){
    using namespace valley::contact;
    clear();std::fill_n(sizes,20,0);
}
API(plantInfo) valley::contact::Info* plantInfo(){return valley::contact::info;}
API(bendData) valley::contact::Bend* bendData(){return valley::contact::bends[0];}
API(bendCount) int bendCount(){return valley::contact::count;}
API(readState) double readState(int key)
{
    switch(key){
        case 112:return partner.signal.active;
        case 113:return partner.signal.gaze;
        case 114:return partner.signal.weight;
        case 115:return partner.signal.back;
        case 116:return partner.signal.guest;
        case 117:return partner.signal.kind;
        case 110:return partner.speed[world.current].x;
        case 111:return partner.speed[world.current].y;
        case 105:return valley::heading[1];
        case 106:return partner.turnState.lead;
        case 107:return partner.turnState.curve;
        case 108:return partner.turnState.pivot;
        case 109:return partner.turnState.brace;
        case 100:return trail::alba.xy.x;case 101:return trail::alba.xy.y;case 102:return trail::alba.z;case 103:return trail::alba.stride;case 104:return trail::alba.joined;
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
        case 78:{int k=borgo::near(world);return k<0?casa::nearby(world):12+k;}
        case 79:{int j=borgo::near(world);if(j>=0)return borgo::state.goal[j];int k=casa::nearby(world);return k>=0?casa::hardware.goal[k]:0;}
        case 80:{int j=borgo::index(world.bodies[world.current].xy);return j<0?casa::openness():borgo::openness(borgo::houses[j]);}
        case 81:return casa::hardware.sound+borgo::state.sound;
        case 82:return borgo::index(world.bodies[0].xy)>=0&&borgo::state.source>=0?(borgo::openings[borgo::state.source].door?0:2):casa::hardware.source;
        case 84:return borgo::index(world.bodies[world.current].xy);
        case 85:{int j=borgo::near(world);return j>=0&&borgo::openings[j].door;}
        case 86:return borgo::state.revision;
        case 87:return borgo::state.feet[world.current];
        case 88:return partner.game.phase;
        case 89:return partner.game.completed;
        case 90:return partner.game.pos.x;
        case 91:return partner.game.pos.y;
        case 92:return partner.game.z;
        case 93:return partner.game.clock;
        case 94:return partner.game.age;
        case 96:return partner.response.greeting;
        case 97:return partner.response.sit;
        case 98:return partner.response.paw;
        case 99:return partner.response.joy;
        case 95:return partner.game.id;
        case 83:return valley::cam.focal;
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
API(lensHeight) float lensHeight(){return valley::effectiveLens;}
#include "Borgo/Interior.h"

// Tie the close ground-cover pass to the same roads and footprints as the walker.
API(grassy) int grassy(float x,float y){return valley::grassSite(x,y);}
API(grassStamp) int grassStamp(float x,float y){
    const auto p=valley::meadow::trace(x,y);
    if(p.z<.002f)return 0;
    return (int(p.x*126+127.5f)<<16)|(int(p.y*126+127.5f)<<8)|int(p.z*255+.5f);
}
API(leafGeometry) float* leafGeometry(int kind,int n,int count){
    using namespace valley::understory;
    if(kind==20)vertexTop=indexTop=0;
    if(kind<20||kind>=40||n<=0||count<=0||count%3||n>MaxModel||n>MaxPoints-vertexTop||count>MaxIndices-indexTop)return nullptr;
    auto &g=models[kind-20];g={vertexTop,n,indexTop,count};
    vertexTop+=n;indexTop+=count;
    return reinterpret_cast<float*>(points+g.first);
}
API(leafParents) uint16_t* leafParents(int kind){
    using namespace valley::understory;
    return kind>=20&&kind<40?parent+models[kind-20].first:nullptr;
}
API(leafBake) int leafBake(int kind){return valley::understory::prepareOuter(kind);}
API(leafFaces) uint16_t* leafFaces(int kind){
    using namespace valley::understory;
    return kind>=20&&kind<40?connectivity+models[kind-20].start:nullptr;
}
// CPU portrait pass for the chooser, independent of WebGL availability.
// No simulation steps, camera jumps or changes to the chosen companion.
API(portrait) unsigned char* portrait(int id,int size,float seconds,float yaw,int bust){
    using namespace valley;
    if(id<0||id>=6||size<32||size>1024||!isfinite(seconds)||!isfinite(yaw))return nullptr;
    auto oldCam=cam;auto oldSun=sun;auto oldTint=tint;
    int oldDog=trail::chosenDog,oldW=width,oldH=valley::height;
    float oldTime=t,oldGold=gold,oldWind=wind;
    auto saved=partner;
    partner={};partner.attention=.33;
    trail::chosenDog=id;portraitMode=true;
    t=seconds;wind=t*2.4f;gold=.09f;
    sun={.30f,-.50f,.68f};tint={1.02f,.99f,.98f};
    width=valley::height=size;
    memset(pixels,0,size*size*sizeof(Pixel));memset(depth,0,size*size*sizeof(float));
    const auto& d=trail::dogShape();
    float k=d.scale,dist=k*(bust?2.99f:3.96f),pitch=bust?-.033f:-.145f;
    V pivot=bust?V{d.axle+.195f,.058f,d.height+.318f}:V{.042f,0,.624f};
    V forward{cosf(yaw)*cosf(pitch),sinf(yaw)*cosf(pitch),sinf(pitch)};
    cam.setup(size,size,pivot*k-forward*dist,yaw,pitch,size*(bust?2.46f:1.89f));
    if(!bust){
        // Ground shadows follow the projected paw positions through a turn.
        auto shadow=[&](V at,float radius,float opacity){
            auto point=cam.project(at*k);
            float rx=radius*size,ry=rx*.31f;
            for(int y=max(0,int(point.y-ry));y<min(size,int(point.y+ry+1));++y)
            for(int x=max(0,int(point.x-rx));x<min(size,int(point.x+rx+1));++x){
                int j=y*size+x;
                float alpha=opacity*sq(sat(1-sq((x-point.x)/rx)-sq((y-point.y)/ry)));
                int old=pixels[j]>>24;
                pixels[j]=0x000c1424u|(Pixel(old+(255-old)*alpha)<<24);
            }
        };
        shadow({-.03f,.025f,0},.454f,.49f);
        fur::Dog preview;
        preview.animate(0,0,0);
        for(int a:{-1,1})for(int s:{-1,1}){
            float lift=a>0&&s<0?preview.paw:0;
            shadow({a*d.axle+.036f+(a<0?.207f*preview.sit:.32f*lift),d.stance*s,0},.108f,.91f-.78f*lift);
        }
    }
    if(id==0)troupe::poodle(Rig({0,0,0},0),0,0,0);
    else dogModel(Rig({0,0,0},0),0,0,0);
    portraitMode=false;trail::chosenDog=oldDog;partner=saved;
    cam=oldCam;sun=oldSun;tint=oldTint;gold=oldGold;t=oldTime;wind=oldWind;width=oldW;valley::height=oldH;
    return reinterpret_cast<unsigned char*>(pixels);
}

#include "Routes.h"

// Chapter commands are expressed in world-space metres, never in screen pixels.
// Lighting policy is selected by the host, never by the generic lens.
API(shotRoot) float* shotRoot(){return &valley::troupe::posedRoot.x;}
API(shotLight) int shotLight(){
 const auto& s=valley::scene;
 if(s.chapter==3) return s.film||(s.beat==4&&s.progress>.5f)?2:1;
 return s.chapter==4?3:(trail::chosenDog==0?4:0);
}
API(footMarks) float* footMarks(){return valley::troupe::contacts;}
API(direct) void direct(int ch,int beat,int film,int trust,float time,float progress,float lane,float other,float alarm){
 using namespace valley;
 if(ch==3&&film){
   for(float instant:{1.16f,1.58f,7.53f,7.89f,8.19f,9.98f}){
     float prev=scene.chapter==3&&scene.film?scene.time:0;
     if(prev<instant&&time>=instant){
       auto at=valley::riva::track(instant);
       world.ripples[world.nextRing++%world.ripples.size()]={{instant<2?-6.34:double(at.x),instant<2?-.36:double(at.y)},0};
     }
   }
   if(time>=7.53f)partner.wet=max(0.52f,1.f-.43f*smooth((time-12.86f)/1.07f));
 }
 scene={ch,beat,bool(film),bool(trust),time,progress,lane,other,alarm,0};
 if(ch||beat!=1)partner.signal={};
 partner.trailLead=ch==0&&beat==1?(trust?1.38:.82):0;
 if(ch==6||ch==8){
   auto& b=world.bodies[0];
   b.xy=ch==6?rame::Point{394.-progress,35.+lane}:rame::Point{86.+lane,-25.+progress};
   b.yaw=ch==6?Pi:Pi*.5;
   world.bodies[1].xy=b.xy+rame::Point{ch==6?-3.:1.,0.};
 }
}
API(openScent) int openScent(double x,double y){
 const auto p=world.bodies[0].xy;
 const rame::Point dest{x,y};
 return (dest-p).length()<=5.2&&trail::Map::inside(dest)&&garden::bank(dest)>.01&&
        paths.clear(p,dest)&&paths.clear(world.bodies[1].xy,dest)&&!paths.hit(dest,dest,.06)&&!borgo::inside(dest)&&!casa::inside(dest);
}
API(scent) void scent(int kind,int guest,double x,double y,double mx,double my,float face,float age,int back,int reply,float answerTime,double gx,double gy,float guestTime){
 auto& s=partner.signal;
 if(!kind&&!guest){s={};return;}
 s.kind=kind;s.guest=guest;s.aim={x,y};s.mark={mx,my};s.facing=face;s.age=age;s.back=back;
 s.reply=reply;s.answerTime=answerTime;s.lookAt=kind==1?rame::Point{gx,gy}:s.mark;s.guestTime=kind==1||!kind?guestTime:age;
}
API(stageStart) void stageStart(int n){
    partner.trailLead=0;
    valley::scene={};
    if(n==42||n==43){
        rame::Point where=n==42?rame::Point{-2,3.8}:rame::Point{1,-5.7};
        world.bodies[0]={where,-1.23};world.bodies[1]={where+rame::Point{.74,-.13},2.1};
        valley::heading[0]=-1.23;valley::heading[1]=2.1;partner.wet=.45;
    }
    if(n==4||n==34){
       if(n==34){
          world.bodies[0]={{-10.08,3.30},-.78};world.bodies[1]={{-8.66,2.77},-.44};
          valley::heading[0]=-.78f;valley::heading[1]=-.44f;return;
       }
       world.bodies[0]={{-10.08,3.30},-.78};world.bodies[1]={{-7.38,3.69},.31};
       valley::heading[0]=-.78f;valley::heading[1]=.31f;partner.wet=.57;
       partner.routeTimer=0;
    }
    if(n==1||n==10){
        auto& b=world.bodies[1];
        if(b.xy.x< -52&&b.xy.y>39&&b.xy.y<43){
            b.xy={-52.25,41.28};b.yaw=2.84;
            valley::heading[1]=2.84;
        }
    }
}

API(soleMarks) float* soleMarks(){
    valley::troupe::soleProbe=true;
    return valley::troupe::soles;
}
API(soleFloor) float soleFloor(float x,float y){return float(garden::walk({x,y}));}

// Outdoor journal only. Interiors, stunts and vehicles restore their authored
// checkpoint instead. Validate both actors before changing either one.
API(resumeTrail) int resumeTrail(double x,double y,double yaw,double dx,double dy,double dyaw,int lead){
    auto safe=[](rame::Point p,double angle){
        return std::isfinite(angle)&&std::abs(angle)<10000&&trail::Map::inside(p)
          && !casa::inside(p)&&!borgo::inside(p)&&!paths.hit(p,p,-.01);
    };
    if(!safe({x,y},yaw)||!safe({dx,dy},dyaw)||(lead!=0&&lead!=1))return 0;
    world.bodies[0]={{x,y},yaw};
    world.bodies[1]={{dx,dy},dyaw};
    world.current=lead;
    for(int i:{0,1}){
        valley::heading[i]=world.bodies[i].yaw;
        partner.swim[i]=world.swimming(i);
    }
    partner.routeTimer=0;
    return 1;
}
