#pragma once
// Only used by the opt-in touch controls. Plans are hints. Movement still runs
// through the same time steps, collision tests and latches as manual input.
namespace routes {
using trail::Map;
using rame::Point;
constexpr int Side=169, Plane=Side*Side, Max=512;
static_assert(2*Plane<=Map::Count);
constexpr double Step=.125;
static Point route[Max];
static double heights[2*Plane];
static int count;
static bool add(Point p){
    if(count==Max)return false;
    route[count++]=p;return true;
}
static int unwind(int end){
    // Search has finished. Its heap is scratch until the next search.
    int n=0;
    for(int k=end;k>=0;k=planner.nodes[k].parent)planner.heap[n++]=k;
    return n;
}
static int outside(Point start,Point target){
    target=pendici::confine(target);
    // A tap on an exposed wall stops at the last accessible spot.
    if(pendici::clearance(target)<pendici::Padding+.18){
        auto v=target-start;
        double length=v.length();
        for(double d=.06;d<=length;d+=.10){
            auto p=start+v*(d/std::max(length,.001));
            if(pendici::clearance(p)<pendici::Padding+.26 &&
               (d>.65||pendici::clearance(p)<=pendici::clearance(start))){
                target=start+v*(std::max(0.,d-.23)/std::max(length,.001));break;
            }
        }
    }
    if(paths.hit(target,target,.08)){
        // A fingertip can land in a trunk. Prefer the near side of its base.
        double best=1e9;Point free{};
        for(int ring=1;ring<=20&&best==1e9;ring++)for(int j=0;j<20;j++){
            auto p=target+trail::forward(j*.314159265)*(.22*ring);
            double d=(p-start).length();
            if(d<best&&Map::inside(p)&&!paths.hit(p,p,.12)){free=p;best=d;}
        }
        if(best==1e9)return 0;
        target=free;
    }
    if(!paths.hit(start,target,.16)){add(target);return count;}
    int end=-1;
    planner.waypoint(paths,start,target,&end);
    if(end<0)return 0;
    int n=unwind(end);
    while(n&&paths.hit(start,target,.12)){
        int j=0;
        while(j<n-1&&paths.hit(start,Map::pos(planner.heap[j]),.115))++j;
        start=Map::pos(planner.heap[j]);n=j;
        if(!add(start))return 0;
    }
    return add(target)?count:0;
}
// Floor transitions must be checked along the entire shortcut. A walkable
// landing over a table is a distinct node from the same XY downstairs.
static bool step(Point from,Point p,double& z,bool red){
    if(!red)return borgo::canStep(p,z,true);
    bool loft=z>2;
    auto& m=loft?casa::upstairs:casa::unlatched;
    for(int i=loft?0:casa::firstBarrier;i<m.count;++i)
        if(m.obstacles[i].hits(from,p))return false;
    auto q=casa::local(p);
    if(q.x>casa::Stair&&q.x<casa::Side&&q.y>casa::Bottom&&q.y<4.64)
        z=q.y>=casa::Top?casa::Rise:0;
    return true;
}
static bool line(Point a,double z,Point b,double end,bool red){
    int n=1+int((b-a).length()/.058);
    Point last=a;
    for(int i=1;i<=n;++i){
        auto next=a+(b-a)*(double(i)/n);
        if(!step(last,next,z,red))return false;
        last=next;
    }
    return std::abs(z-end)<.23;
}
static int local(Point start,Point target,int id,int floor,int actor){
    bool red=id==2;
    Point center={casa::X,casa::Y+1};
    for(auto& h:borgo::houses)if(h.id==id)center={h.x,h.y};

    double initial=red?(casa::loft[actor]?casa::Rise:0.):borgo::state.feet[actor];
    const int cx=Side/2+int(std::round((start.x-center.x)/Step));
    const int cy=Side/2+int(std::round((start.y-center.y)/Step));
    if(cx<0||cy<0||cx>=Side||cy>=Side)return 0;
    auto pos=[&](int i){return start+Point{(i%Side-cx)*Step,(i%Plane/Side-cy)*Step};};
    int src=cy*Side+cx+(initial>1.92?Plane:0);
    for(int i=0;i<2*Plane;i++)planner.nodes[i].slot=-1;
    heights[src]=initial;planner.nodes[src]={0,0,-1,0};planner.used=1;planner.heap[0]=src;
    double best=1e9;int end=-1;
    while(planner.used){
        int k=planner.pop();auto a=pos(k);double z=heights[k];
        double d=(target-a).length();
        if((floor<0||int(z>1.92)==floor)&&d<best){
            end=k;best=d;if(best<.097)break;
        }
        for(int j=0;j<8;++j){
            int x=k%Side+Map::dx[j],y=k%Plane/Side+Map::dy[j];
            if(x<0||x>=Side||y<0||y>=Side)continue;
            int next=y*Side+x;auto p=pos(next);double h=z;
            if(!step(a,(a+p)*.5,h,red)||!step((a+p)*.5,p,h,red))continue;
            if(h>1.92)next+=Plane;
            auto& node=planner.nodes[next];
            float g=planner.nodes[k].g+(j<4?1.f:1.414214f)*Step;
            if(node.slot==-2||(node.slot>=0&&node.g<=g))continue;
            heights[next]=h;node.parent=k;node.g=g;node.f=g+(p-target).length();
            planner.up(node.slot<0?planner.used++:node.slot,next);
        }
    }
    if(end<0||best>2.2)return 0;
    int n=unwind(end)-1;int last=src;
    while(n>0){
        int j=0;
        while(j<n-1&&!line(pos(last),heights[last],pos(planner.heap[j]),heights[planner.heap[j]],red))++j;
        last=planner.heap[j];n=j;
        if(!add(pos(last)))return 0;
    }
    if(!count)add(start);
    return count;
}
static int guide(Point from,Point to,int id,int floor,int actor,Point* out,int capacity){
    count=0;
    int n=std::min(capacity,local(from,to,id,floor,actor));
    for(int k=0;k<n;++k)out[k]=route[k];
    return n;
}
}
API(plan) int plan(double x,double y,int id,int floor){
    routes::count=0;
    partner.guide=id?routes::guide:nullptr;
    partner.house=id;partner.refresh=partner.steps=0;
    auto from=world.bodies[world.current].xy;
    return id?routes::local(from,{x,y},id,floor,world.current):routes::outside(from,{x,y});
}
API(routeData) double* routeData(){return &routes::route[0].x;}
API(walkHeight) double walkHeight(double x,double y){return garden::walk({x,y});}
API(woodland) double woodland(){
    auto p=world.bodies[world.current].xy;double amount=0;
    for(int i=0;i<valley::trees;i++){
        auto t=valley::wood[i].p;
        double x=p.x-t.x,y=p.y-t.y;amount+=std::max(0.,1-(x*x+y*y)/81);
    }
    return std::min(amount*.32,1.);
}
// Only unlock a door being approached. Never toggle a nearby window or close
// a door as the dog walks through it.
API(openAhead) int openAhead(double x,double y){
    if(world.current)return 0;
    auto p=world.bodies[0].xy;
    auto toward=[&](rame::Point t){
        auto v=t-p;
        return v.length()<1.46&&trail::dot(v,trail::unit(rame::Point{x,y}-p))>-.18;
    };
    int j=borgo::index(p);
    if(j>=0){
        auto& h=borgo::houses[j];auto& s=borgo::state;
        for(int k=h.doors;k<h.limit;k++){
            auto& o=borgo::openings[k];
            if(!o.door||!toward(h.site(o.u,o.v))||std::abs(o.z-s.feet[0]-1.03)>1.12)continue;
            if(!s.goal[k]){s.goal[k]=1;s.source=k;++s.sound;partner.routeTimer=0;}
            if(s.open[k]<.996)return 1;
        }
    }else if(!casa::loft[0]){
        auto& s=casa::hardware;
        for(int k=0;k<2;k++){
            auto& o=casa::fixtures[k];
            if(!toward(casa::site(o.u,o.v)))continue;
            if(!s.goal[k]){s.goal[k]=1;s.source=k;++s.sound;partner.routeTimer=0;}
            if(s.open[k]<.999)return 1;
        }
    }
    return 0;
}
// Provide the projected centre of each handle and an approach on the inside.
// The final action checks the actor's room, floor and reach again.
namespace routes {
struct Handle {double key,x,y,z,standX,standY,door;};
static Handle handles[borgo::N+casa::N];
}
API(handlesData) routes::Handle* handlesData(){return routes::handles;}
API(handles) int handles(){
    int actor=world.current,n=0;
    if(room(actor)<2)return 0;
    auto p=world.bodies[actor].xy;
    int index=borgo::index(p);
    auto add=[&](int k,rame::Point a,double z,rame::Point b,bool door){
        routes::handles[n++]={double(k),a.x,a.y,z,b.x,b.y,double(door)};
    };
    if(index>=0){
        auto& h=borgo::houses[index];
        for(int i=h.doors;i<h.limit;i++){
            auto& o=borgo::openings[i];
            if(std::abs(o.z-borgo::state.feet[actor]-1.32)>1.42)continue;
            double du=o.side%2?(o.u<0?.85:-.85):0;
            double dv=o.side%2?0:(o.v<0?.85:-.85);
            add(i+12,h.site(o.u,o.v),h.z+o.z,h.site(o.u+du,o.v+dv),o.door);
        }
    }else{
        for(int i=0;i<casa::N;i++){
            auto& f=casa::fixtures[i];
            if(casa::loft[actor]!=f.upstairs)continue;
            double u=f.u-(f.side%2?f.side*.89:0);
            double v=f.v+(f.side%2?0:(f.side==2?-.89:.89));
            if(i==1)v=f.v+(casa::local(p).y>f.v?.87:-.87);
            add(i,casa::site(f.u,f.v),casa::Floor+(f.upstairs?casa::Rise:0)+1.35,casa::site(u,v),i<2);
        }
    }
    return n;
}
API(useWindow) int useWindow(int key){
    if(world.current)return 0;
    int n=handles();
    for(int i=0;i<n;++i){
        auto& h=routes::handles[i];
        if(h.key!=key||h.door||(world.bodies[0].xy-rame::Point{h.x,h.y}).length()>2.04)continue;
        if(key>=12){
            auto& s=borgo::state;
            s.goal[key-12]=1-s.goal[key-12];++s.sound;s.source=key-12;
        }else{
            auto& s=casa::hardware;
            s.goal[key]=1-s.goal[key];++s.sound;s.source=key;
        }
        return 1;
    }
    return 0;
}
// Read-only adjacency for the full terrain regression audit.
API(pathLinks) const uint8_t* pathLinks(){return paths.links;}
API(pathRadius) int pathRadius(){return trail::Map::Edge;}
