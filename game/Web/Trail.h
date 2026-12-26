#pragma once
#include "Garden.h"
#include <cstdint>

// A metre grid is used only for planning. Actual motion, collision tests and
// corner shortcuts operate continuously on the same trunk and facade shapes.
namespace trail {
using rame::Point;
inline double dot(Point a,Point b){return a.x*b.x+a.y*b.y;}
inline Point unit(Point a){double n=a.length();return n>1e-8?a*(1/n):Point{};}
inline Point forward(double yaw){return {std::cos(yaw),std::sin(yaw)};}
inline Point left(Point p){return {-p.y,p.x};}
inline double angle(Point a){return std::atan2(a.y,a.x);}

struct Obstacle {
    Point p;
    double x,y; // y=0 for circular trunks, otherwise padded half extents
    bool hits(Point from, Point to, double margin=0) const {
        Point a=from-p, b=to-p;
        double rx=x+margin, ry=(y?y:x)+margin;
        if(std::min(a.x,b.x)>rx||std::max(a.x,b.x)<-rx||
           std::min(a.y,b.y)>ry||std::max(a.y,b.y)<-ry)return false;
        Point d=b-a;
        if(!y){
            double n=dot(d,d);
            Point closest=a+d*(n>1e-24?std::clamp(-dot(a,d)/n,0.,1.):0);
            return dot(closest,closest)<=rx*rx;
        }
        // Segment/rectangle separating axis. Axis-aligned bounds tested above.
        return std::abs(d.y*a.x-d.x*a.y)<=rx*std::abs(d.y)+ry*std::abs(d.x);
    }
    Point normal(Point a)const{
        Point d=a-p;
        if(!y)return unit(d);
        if(std::abs(d.x)-x>std::abs(d.y)-y)return {d.x>0?1.:-1.,0};
        return {0,d.y>0?1.:-1.};
    }
};

struct Map {
    static constexpr int Edge=pendici::Rim, Side=Edge*2+1, Count=Side*Side;
    static constexpr int dx[]={1,0,-1,0,1,-1,-1,1};
    static constexpr int dy[]={0,1,0,-1,1,1,-1,-1};
    static int index(int x,int y){return (y+Edge)*Side+x+Edge;}
    static Point pos(int i){return {double(i%Side-Edge),double(i/Side-Edge)};}
    static bool inside(Point p){return p.x*p.x+p.y*p.y<=Edge*Edge+1e-7;}
    static constexpr int Buckets=104,Capacity=18000;
    Obstacle obstacles[Capacity];
    // Compact spatial index for trunks. All furniture and facade volumes
    // are tested separately, including long rectangles spanning buckets.
    int first[Buckets*Buckets],link[Capacity],fixed[256],fixedCount=0;
    static int bucket(double coord){return std::clamp(int((coord+416)*.125),0,Buckets-1);}
    bool mountain=false;
    static inline const Obstacle face{{},0,0};
    // Outside the buildings route around the footprints. Indoor motion uses
    // platform elevations and furniture instead of these coarse rectangles.
    Obstacle outline[32];
    int outlines=0;
    int count=0;
    uint8_t links[Count];
    float cost[Count];
    const Obstacle* hit(Point a,Point b,double margin=0,bool planning=true)const{
        if(mountain&&pendici::crosses(a,b,margin))return &face;
        if(planning)for(int j=0;j<outlines;j++)
            if(outline[j].hits(a,b,margin))return &outline[j];
        for(int j=0;j<fixedCount;j++){
            const auto& item=obstacles[fixed[j]];if(item.hits(a,b,margin))return &item;
        }
        double pad=2+margin;
        int right=bucket(std::max(a.x,b.x)+pad),bottom=bucket(std::max(a.y,b.y)+pad);
        for(int x=bucket(std::min(a.x,b.x)-pad);x<=right;x++)
        for(int y=bucket(std::min(a.y,b.y)-pad);y<=bottom;y++)
        for(int i=first[x*Buckets+y];i>=0;i=link[i])if(obstacles[i].hits(a,b,margin))return &obstacles[i];
        return nullptr;
    }
    bool clear(Point a,Point b)const{return inside(b)&&!hit(a,b);}
    void init(bool slopes=false){
        mountain=slopes;
        std::fill_n(first,Buckets*Buckets,-1);fixedCount=0;
        count=outlines=0;
        for(int i=0;i<Count;i++){
            Point p=pos(i);
            links[i]=0;
            if(!inside(p))continue;
            if(slopes&&std::max(std::abs(p.x),std::abs(p.y))>130){
                links[i]=255;
                if(p.x*p.x+p.y*p.y>=(Edge-2)*(Edge-2))
                    for(int j=0;j<8;j++)if(!inside({p.x+dx[j],p.y+dy[j]}))links[i]&=~(1<<j);
                cost[i]=1+pendici::slope(p)*.85f;
                continue;
            }
            for(int j=0;j<8;j++)
                if(inside({p.x+dx[j],p.y+dy[j]})&&(!slopes||!pendici::crosses(p,{p.x+dx[j],p.y+dy[j]},.14)))links[i]|=1<<j;
            // Crossing deeper, slower water is allowed but costs more.
            cost[i]=float(1+(slopes&&pendici::near(p)?pendici::slope(p)*1.8:0.)+std::clamp(-garden::walk(p)*.64,0.,1.15));
        }
    }
    void add(Obstacle o,bool planOnly=false){
        if(planOnly)outline[outlines++]=o;
        else {
            if(!o.y&&o.x<=2){
                int k=bucket(o.p.x)*Buckets+bucket(o.p.y);
                link[count]=first[k];first[k]=count;
            }else fixed[fixedCount++]=count;
            obstacles[count++]=o;
        }
        int range=int(std::max(o.x,o.y))+3;
        for(int y=int(o.p.y)-range;y<=int(o.p.y)+range;y++)
        for(int x=int(o.p.x)-range;x<=int(o.p.x)+range;x++){
            Point a{double(x),double(y)};
            if(!inside(a))continue;
            int k=index(x,y);
            for(int j=0;j<8;j++)
                if(o.hits(a,{a.x+dx[j],a.y+dy[j]},.10))links[k]&=~(1<<j);
        }
    }
    // Find the earliest contact along the swept segment, independently of
    // insertion order. Travel to that point before sliding the unused part.
    Point slide(Point from,Point to,Point other,double clearance=.94)const{
        const Obstacle peer{other,clearance,0};
        auto first=[&](Point a,Point b)->const Obstacle*{
            // A larger companion may already overlap the old clearance.
            // Let the pair separate, but never move through one another.
            if(peer.hits(a,b)&&!(dot(a-other,a-other)<=clearance*clearance&&dot(a-other,b-a)>=0))
                return &peer;
            return hit(a,b,0,false);
        };
        Point p=from;
        for(int j=0;j<3;++j){
            to=pendici::confine(to);
            auto block=first(p,to);
            if(!block)return j&&first(from,to)?p:to;
            Point d=to-p;
            if(dot(d,d)<1e-14)break;
            double lo=0,hi=1;
            for(int k=0;k<16;++k){
                double mid=(lo+hi)*.5;
                if(auto q=first(p,p+d*mid)){hi=mid;block=q;}
                else lo=mid;
            }
            p=p+d*std::max(0.,lo-1e-5);
            Point n=block==&face?pendici::normal(p):block->normal(p),rest=to-p;
            to=to-n*std::min(0.,dot(n,rest));
        }
        return p;
    }
    int connect(Point p)const{
        int node=-1;
        double best=1e9;
        for(int r=1;r<=4&&node<0;r++){
            for(int y=int(std::round(p.y))-r;y<=int(std::round(p.y))+r;y++)
            for(int x=int(std::round(p.x))-r;x<=int(std::round(p.x))+r;x++){
                Point q{double(x),double(y)};
                if(!inside(q)||!links[index(x,y)])continue;
                double d=dot(q-p,q-p);
                if(d<best&&clear(p,q)){node=index(x,y);best=d;}
            }
        }
        return node;
    }
};

// Fixed-capacity A* with decrease-key. Each cell has at most one open entry.
// Only one actor needs a path at a time, so the two roles share this scratch.
struct Search {
    struct Node {float g,f;int parent,slot;};
    Node nodes[Map::Count];
    int heap[Map::Count],used=0;
    void put(int slot,int cell){heap[slot]=cell;nodes[cell].slot=slot;}
    void up(int i,int cell){
        while(i>0){
            int p=(i-1)/2;
            if(nodes[heap[p]].f<=nodes[cell].f)break;
            put(i,heap[p]);i=p;
        }
        put(i,cell);
    }
    int pop(){
        int k=heap[0],last=heap[--used];
        nodes[k].slot=-2;
        if(!used)return k;
        int i=0;
        while(2*i+1<used){
            int j=2*i+1;
            if(j+1<used&&nodes[heap[j+1]].f<nodes[heap[j]].f)j++;
            if(nodes[heap[j]].f>=nodes[last].f)break;
            put(i,heap[j]);i=j;
        }
        put(i,last);return k;
    }
    Point waypoint(const Map& map,Point start,Point goal,int* end=nullptr){
        int src=map.connect(start),dst=map.connect(goal);
        if(src<0||dst<0)return start;
        for(auto& n:nodes)n.slot=-1;
        used=1;nodes[src]={0,0,-1,0};heap[0]=src;
        Point finish=Map::pos(dst);
        while(used){
            int k=pop();
            if(k==dst){
                if(end){*end=k;return finish;}
                // Pull the path taut, keeping a little clearance at corners.
                for(int q=k;q>=0;q=nodes[q].parent){
                    auto next=Map::pos(q);
                    if(!map.hit(start,next,.025))return next;
                }
                return Map::pos(src);
            }
            for(int j=0;j<8;j++){
                if(!(map.links[k]&(1<<j)))continue;
                int q=k+Map::dx[j]+Map::dy[j]*Map::Side;
                auto& n=nodes[q];if(n.slot==-2)continue;
                float g=nodes[k].g+(j<4?1.f:1.414214f)*.5f*(map.cost[q]+map.cost[k]);
                if(n.slot>=0&&n.g<=g)continue;
                n.g=g;n.parent=k;n.f=g+float((Map::pos(q)-finish).length());
                up(n.slot<0?used++:n.slot,q);
            }
        }
        return start;
    }
};
}
