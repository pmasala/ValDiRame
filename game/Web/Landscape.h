#pragma once
#include "Raster.h"

namespace valley {
float ground(float x,float y){return float(garden::bed({x,y}));}
float edge(float x,float y){return float(garden::bank({x,y}));}
V at(float x,float y){return {x,y,ground(x,y)};}

float valueNoise(float x,float y){
    int i=int(floorf(x)),j=int(floorf(y));
    float a=smooth(x-i),b=smooth(y-j);
    return lerp1(lerp1(noise(i,j),noise(i+1,j),a),lerp1(noise(i,j+1),noise(i+1,j+1),a),b);
}
#include "Pareti.h"
#include "Dolomia.h"
#include "Strati.h"
uint8_t clouds[256][512];
struct Land {V p; Color col; S s;};
Land land[251][251];
bool grassSite(float x,float y);
Color soil[251][251];
struct Plant {V p; float h,w,g; int kind;};
constexpr int MaxPlants=45500,MaxTrees=17000;
Plant wood[MaxTrees],patch[MaxPlants]; int trees=0,tufts=0,coarse=0;
#include "Contact.h"
#include "Alpine.h"
static_assert(sizeof(Land)==36 && sizeof(Plant)==28);
constexpr int Segments=360;
V ridge[4][Segments][4];
// Four overlapping ridges. Heights are ratios of the local radius, sampled
// along the valley's bearing. Each shoulder belongs to an actual ridge.
struct Crest { float angle,height; };
template<size_t N> float skyline(const Crest (&points)[N],float a){
    for(size_t i=1;i<N;i++)if(a<=points[i].angle){
        float u=sat((a-points[i-1].angle)/(points[i].angle-points[i-1].angle));
        return lerp1(points[i-1].height,points[i].height,.68f*u+.32f*smooth(u));
    }
    return points[N-1].height;
}
float divide(int layer,float u){
    static constexpr Crest far[]={
        {-.76f,.31f},{-.39f,.48f},{-.29f,.30f},{-.23f,.51f},{-.143f,.35f},
        {-.095f,.261f},{-.071f,.143f},{-.048f,.088f},{-.013f,.017f},
        {.022f,.021f},{.071f,.53f},{.12f,.64f},{.245f,.39f},{.52f,.51f},{.76f,.21f}};
    static constexpr Crest towers[]={
        {-.76f,.27f},{-.5f,.35f},{-.395f,.22f},{-.36f,.345f},{-.32f,.368f},
        {-.29f,.26f},{-.235f,.35f},{-.195f,.453f},{-.163f,.515f},{-.137f,.467f},
        {-.113f,.46f},{-.071f,.367f},{-.052f,.248f},{-.026f,.202f},{-.008f,.018f},
        {.004f,.02f},{.023f,.295f},{.038f,.385f},{.054f,.343f},{.074f,.238f},
        {.102f,.481f},{.112f,.641f},{.195f,.60f},{.239f,.31f},{.46f,.36f},{.76f,.18f}};
    static constexpr Crest spur[]={
        {-.76f,.26f},{-.39f,.17f},{-.355f,.31f},{-.32f,.246f},{-.25f,.235f},
        {-.219f,.278f},{-.15f,.249f},{-.099f,.163f},{-.064f,.17f},{-.018f,.06f},
        {.006f,.014f},{.029f,.085f},{.046f,.182f},{.072f,.208f},{.145f,.226f},
        {.194f,.34f},{.23f,.304f},{.30f,.39f},{.42f,.218f},{.76f,.22f}};
    static constexpr Crest foot[]={
        {-.76f,.19f},{-.44f,.13f},{-.322f,.175f},{-.22f,.13f},{-.148f,.111f},
        {-.097f,.064f},{-.02f,.014f},{.03f,.012f},{.117f,.062f},{.182f,.13f},
        {.244f,.16f},{.285f,.22f},{.397f,.33f},{.54f,.115f},{.76f,.14f}};
    return layer==0?skyline(far,u):layer==1?skyline(towers,u):layer==2?skyline(spur,u):skyline(foot,u);
}
#include "Versante.h"
namespace conca { Color pigment(V p,float d,float side,Color base); }
#include "Valichi.h"
#include "Conca.h"
#include "Cembreta.h"
void prepare(){
    pendici::ready=false;pendici::baked=false;
    pareti::paint();
    trees=tufts=0;
    seed=4067;
    for(int y=0;y<256;y++)for(int x=0;x<512;x++){
        float f=0,amp=.55f;
        for(int n=1;n<32;n*=2,amp*=.52f)
            f+=amp*valueNoise(x*.017f*n,y*.067f*n);
        clouds[y][x]=uint8_t(255*sat(f));
    }
    for(int i=0;i<251;++i)for(int j=0;j<251;++j){
        float x=i-125,y=j-125;
        V p=at(x,y);
        float d=edge(x,y),und=valueNoise(x*.12f,y*.18f);
        float light=sat(.56f+.25f*cosf(.22f*x+.48f*y)+.24f*sin(.48f*x-.16f*y)+.28f*(und-.5f));
        float dry=sat(.5f+.48f*sinf(.4f*y+.15f*x)+.23f*sinf(.72f*x-.31f*y));
        Color c=mix(0x243b30,0x747f3f,light);
        c=mix(c,0xd3a34c,dry*light*.82f);
        if(d>8)c=c*(1-.44f*smooth((d-8)/18)*(1-und*.65f));
        c=c*(.6f+.4f*smooth((x+15)/14)+.13f*und);
        if(d<1.6f)c=mix(0x997054,c,smooth(d/1.6f));
        if(d<0)c=mix(0xab8256,0x254244,sat(-d*.36f));
        if(fabsf(y-(22+2*sinf(x*.16f)))<1.25f&&x>3&&x<70)c=mix(c,0xc8a16b,.65f);
        if(y>5.6f&&y<20.f&&abs(x+49)<1.8f)c=mix(c,0xd5a363,.82f*smooth(1.9f-abs(x+49)+.23f*und));
        c=mix(c,mix(0x94684a,0xd4ad76,und),float(borgo::road({x,y}))*(.82f+.15f*und));
        land[i][j]={p,c*(.94f+rnd()*.12f),{}};
        soil[i][j]=grassSite(x,y)?mix(land[i][j].col,meadowColour(x,y)*.84f,.81f):land[i][j].col;
    }
    const auto plantSeed=seed;
    for(int layer=0;layer<4;layer++){
        float r=390-76*layer;
        for(int i=0;i<Segments;i++){
            float a=TwoPi*i/Segments;
            float peak=.42f+.18f*sinf(9*a+layer*7)+.18f*cosf(5*a+layer*2)+.18f*sinf(16*a)+.11f*rnd();
            float gap=.26f+.74f*smooth(fabsf(sinf((a+.076f)*.5f))/.112f);
            float h=r*(peak*.43f+.056f)*gap*(1-.17f*layer);
            const float theta=atan2f(sinf(a),cosf(a)),u=theta+.063f;
            float passage=1-smooth((abs(u)-.48f)/.22f);
            float crag=(noise(i,layer)-.5f)*.013f*smooth(abs(u)*20);
            h=lerp1(h,r*(divide(layer,u)+crag),passage);
            if(layer==3)h*=.61f+.39f*passage;
            for(int j=0;j<4;++j){
                float radius=r-(3-j)*(r*.069f)*(1.12f+.21f*rnd());
                float k=a+.012f*rnd()+.026f*(j-2)*sinf(a*6);
                // Lean the buttresses downhill, keeping the notch open.
                float fold=sinf(15*a+layer*.8f)*smooth(abs(u)*14);
                k=lerp1(k,a+.004f*rnd()+(j-2)*.018f*fold,passage);
                radius+=r*.026f*fold;
                ridge[layer][i][j]={radius*cosf(k),radius*sinf(k),j? h*(j-.11f*rnd())/3:-8};
            }
        }
    }
    // Keep established collision positions independently of ridge geometry.
    versante::build();valichi::bake();conca::sculpt();
    seed=plantSeed;
    constexpr int legacyRidgeDraws=4*180*13;
    for(int k=0;k<legacyRidgeDraws;k++)rnd();
    auto trunk=[](float x,float y,float h,int kind,float g){
        wood[trees++]={at(x,y),h,kind==3?.47f:1.04f,g,kind};
    };
    for(int i=0;i<920&&trees<800;i++){
        float x=rnd()*244-122,y=rnd()*244-122;
        if(rame::bank({x,y})<3 || (x>-25 && x<38 && abs(y)<23) || (x>30&&x<70&&y>5&&y<34))continue;
        float h=4+rnd()*14;
        int kind=(abs(y)>44||x>56||rnd()<.15f)?3:int(rnd()*3);
        trunk(x,y,h,kind,.74f+rnd()*.47f);
    }
    trunk(-4,-8.6f,7.15f,1,.91f);
    trunk(-8,14.4f,11.4f,0,.74f);
    trunk(-6,16.3f,14.5f,1,.75f);
    trunk(-8,-9.6f,20.8f,0,.78f);
    trunk(-1,-12,16,2,.75f);
    trunk(8,-7,4.9f,2,1.16f);
    trunk(3,-8,9.3f,1,.85f);
    trunk(18,13.7f,6.9f,2,.87f);
    trunk(25,-12,11,0,1.05f);
    trunk(6,17,14.5f,0,.8f);
    for(int i=0;i<trees;++i){
        auto& b=wood[i];
        if(b.p.x==-8&&b.p.y>14){b.w=.72f;b.h*=1.52f;}
        if(b.p.x==-6&&b.p.y>16){b.w=.78f;b.h*=1.46f;}
        if(b.p.x==-8&&b.p.y<0){b.w=.87f;b.h*=1.04f;}
    }
    for(int i=0;i<8000&&tufts<5300;i++){
        float x=rnd()*244-122,y=rnd()*244-122;
        if(i<1950){x=rnd()*46-24;y=rnd()*40-16;}
        float d=rame::bank({x,y});
        if(d<.38f || (x>4 && abs(y-22-2*sinf(x*.16f))<1.28f))continue;
        bool bush=rnd()<.16f && d>2 && (x<-16||x>7||abs(y)>13);
        float h=bush ?.63f+rnd()*1.32f:.16f+rnd()*.36f;
        float size=bush?(.76f+.22f*valueNoise(x*.34f,y*.37f)):(.69f+.45f*valueNoise(x*.58f,y*.57f));
        float meadow=valueNoise(.169f*x+.67f,.23f*y);
        if(bush){
            size*=.58f+.49f*smooth((meadow-.18f)*1.48f);
            if(x<-15&&y>2&&y<14)size*=.43f;
        }else size*=.19f+1.04f*smooth((meadow-.27f)*1.85f);
        patch[tufts++]={at(x,y),h*size,bush?2.08f:2.9f,.74f+.43f*rnd(),bush?4+int(rnd()*2):6+int(rnd()*4)};
    }
    // Smaller wild grass at the edge of the wood, shared by both renderers.
    for(int i=0;i<3200&&tufts<7900;i++){
        float x=-35+(rnd()-.5f)*61,y=-45+(rnd()-.5f)*50;
        if(rame::bank({x,y})<.4f)continue;
        patch[tufts++]={at(x,y),.16f+.33f*rnd(),2.6f,.68f+.29f*rnd(),6+int(3.13f*rnd())};
    }
    // Thin the inlet after seeding, so the forest elsewhere keeps its original layout.
    int n=0;
    for(int i=0;i<trees;++i){
        auto p=wood[i].p;
        if(garden::clearPath({p.x,p.y})||edge(p.x,p.y)<1.1f)continue;
        if(p.x<-20&&p.x>-63&&abs(p.y+3)<24)continue;
        wood[n++]=wood[i];
    }
    trees=n;
    n=0;
    for(int i=0;i<tufts;++i){
        auto p=patch[i].p;
        if(!garden::clearPath({p.x,p.y})&&edge(p.x,p.y)>.37f)patch[n++]=patch[i];
    }
    tufts=n;
    // Overlapping tiers: shaded evergreens behind the rail, amber on the hill,
    // a low cascade of scarlet crowns on the opposite bank.
    for(int i=0;i<38;++i){
        float x=-63+7*rnd(),y=-24+48*rnd();
        if(edge(x,y)>1.3f&&!garden::clearPath({x,y}))
            trunk(x,y,10+11*rnd(),i%3?0:3,.62f+.34f*rnd());
    }
    trunk(-53,7.3f,6.3f,2,1.08f);
    trunk(-43.6f,9.5f,6,1,1.24f);
    trunk(-56.7f,25,16,0,.91f);
    trunk(-40.5f,18,10,1,1.02f);
    trunk(-45,6.8f,4.6f,1,1.21f);
    trunk(-51,-14.5f,14,2,1.18f);
    trunk(-47,-11.2f,8.2f,2,1.1f);
    trunk(-44,-11.9f,5.1f,2,1.31f);wood[trees-1].w=1.43f;
    trunk(-45,-13,6.9f,2,1.22f);
    trunk(-54,5.7f,5,1,1.21f);
    trunk(-43,-14.1f,14,2,1.15f);
    trunk(-42,-17,18,0,.83f);
    trunk(-30,11.8f,15,1,1.04f);
    trunk(-25,8.6f,9,0,.71f);
    trunk(-24,-13.7f,10,2,1.04f);
    trunk(-20,2.3f,9.5f,1,1.41f);wood[trees-1].w=1.75f;
    trunk(-22,-11.24f,8.9f,2,1.36f);wood[trees-1].w=1.87f;
    trunk(-26,-16,10.8f,2,1.23f);wood[trees-1].w=1.45f;
    trunk(-59,4.4f,12,0,.7f);
    trunk(-62,4,18,3,.77f);
    trunk(-62,6,13,0,.7f);
    trunk(-57,6,8.9f,2,1.21f);
    for(int i=0;i<124;++i){
        float x=-58+35*rnd(),y=rame::river(x)+(i%2?1:-1)*(2+16*rnd());
        if(edge(x,y)<.25f||garden::clearPath({x,y}))continue;
        patch[tufts++]={at(x,y),.6f+1.6f*rnd(),1.89f,.91f+.19f*rnd(),4+i%2};
    }
    // A dense verge along the trunk approach. Leave both starting marks clear.
    for(int i=0;i<245;i++){
        float x=-16.1f+7.13f*rnd(),y=11.6f+4.8f*rnd();
        patch[tufts++]={at(x,y),.46f+.47f*rnd(),1.42f,.93f+.27f*rnd(),6+i%4};
    }
    // A shadowed fringe of leaves at the water's edge frames the view.
    for(int i=0;i<8;i++){
        float x=-19.2f+.31f*i,y=2.35f+.48f*sinf(i);
        patch[tufts++]={at(x,y),1.45f+.83f*noise(i,69),1.85f,.85f+.37f*noise(i,19),4};
    }
    // Keep the old border bushes clear of the two footpaths.
    for(int i=0;i<tufts;i++){
        auto &b=patch[i];
        if(b.kind<=5&&b.p.x< -18&&b.p.x> -25&&abs(b.p.y-22.35f)<1.17f)
           b.h*=.24f+.19f*abs(b.p.y-22.35f);
    }
    alpine::grow();
    coarse=tufts;
    // The finer GPU strokes now live in the same spatial index.
    seed=67234;
    for(int i=0;i<31500&&tufts<MaxPlants;i++){
        float x=(rnd()-.5f)*(i<12500?95:247),y=(rnd()-.5f)*(i<12500?115:247);
        if(edge(x,y)<.36f||garden::clearPath({x,y})||
            (x>4&&x<70&&abs(y-22-2*sinf(x*.16f))<1.46f))continue;
        patch[tufts++]={at(x,y),.16f+rnd()*.29f,2.4f,.69f+.38f*rnd(),6+int(rnd()*3.21f)};
    }
    // Keep the 0.9 seed stable outside the new paths. Plant alpine borders after thinning.
    int alive=0;
    for(int i=0;i<trees;i++)if(!borgo::clear({wood[i].p.x,wood[i].p.y},true))wood[alive++]=wood[i];
    trees=alive;
    seed=14877;
    for(auto& h:borgo::houses){
        if(h.id>=19)break;
        for(int side:{-1,1}){
            auto a=h.site(side*(h.a+2.83),-2.14);
            if(trees<860&&!borgo::clear(a,true)){
                auto& p=wood[trees++];p={at(a.x,a.y),8.f+rnd()*3,1,.97f,0};
                alpine::setTree(p,side>0?2:(h.id%2?8:7));
            }
            for(int j=0;j<7;j++){
                auto q=h.site(h.entry+side*(2.37+rnd()*.67),-h.b-2.35-j*.86);
                alpine::colony(10+(j+3*h.id)%10,q.x,q.y,7,.65f,.91f);
            }
        }
    }
    alive=0;
    int newCoarse=0;
    for(int i=0;i<tufts;i++)if(!borgo::clear({patch[i].p.x,patch[i].p.y},false)){
        const auto& plant=patch[i];
        if(plant.kind==28&&sq(plant.p.x+7.86f)+sq(plant.p.y-1.42f)<3.24f)continue;
        if(i<coarse)++newCoarse;
        patch[alive++]=patch[i];
    }
    coarse=newCoarse;tufts=alive;
    versante::grow();
    cembreta::grow();
    contact::indexPlants();
}
void atmosphere(){
    float phase=(clockHour-6)*TwoPi/24;
    float elevation=sinf(phase);
    day=smooth((elevation+.24f)/.36f);
    gold=day*(1-smooth((elevation-.14f)/.54f));
    tint=mix({.28f,.37f,.59f},{1.07f,1.04f,1.01f},day)+Color(.15f,.01f,-.09f)*gold;
    float over=smooth((sky.cover-.14f)/.86f);
    gold*=1-.88f*over;
    tint=mix(tint,mix({.28f,.36f,.56f},{.76f,.86f,.91f},day),over);
    haze=mix(0x363a5c,0xadc2c7,day);
    haze=mix(haze,0xe29d78,gold*.82f);
    haze=mix(haze,mix(0x35384c,0x9ca7ab,day),over);
    sun={-cosf(phase)*.997f,cosf(phase)*.105f,abs(elevation)*.68f};
    disc=cam.project(cam.pos+sun*100);
}
void paintSky(){
    float over=smooth((sky.cover-.14f)/.86f);
    Color horizon=mix(mix(0x525678,0xffddb4,day),0xffb375,gold);
    Color zenith=mix(mix(0x0c142e,0x649fc4,day),0x696b92,gold);
    horizon=mix(horizon,mix(0x3c4363,0xaab3b4,day),over);
    zenith=mix(zenith,mix(0x101934,0x4d6378,day),over);
    horizon=mix(horizon,0xff913c,gold*.86f);
    zenith=mix(zenith,0xac7776,gold*.74f);
    float angular=atan2f(cam.forward.y,cam.forward.x);
    for(int y=0;y<height;y++){
        float u=(cam.horizon-y)/cam.focal+.33f*smooth((cam.pos.z-32)/172);
        float v=sat(u*1.95f);
        Color base=mix(horizon,zenith,smooth(v)*.77f+v*.23f);
        float py=(y-disc.y)/cam.focal;
        if(u<=0){
            const Pixel color=horizon.pack();
            for(int i=y*width;i<(y+1)*width;i++)if(!depth[i])pixels[i]=color;
            continue;
        }
        const int cy=int(360-u*423)&255;
        const float envelope=smooth(min(cy,255-cy)/32.f);
        float xShift=angular*233-sky.travel*.34f+y*.27f;
        for(int x=0;x<width;x++){
            if(depth[y*width+x])continue;
            float dx=(x-disc.x)/cam.focal,dist=dx*dx+py*py;
            float halo=disc.q>0 ? (1-over)/(1+dist*24) : 0;
            int cx=int(xShift+(x-width*.5f)*(240/cam.focal))&511;
            float cloud=clouds[(cy+int(.052f*cx))&255][cx]*(1/255.f)*envelope*sat(min(cx,511-cx)/32.f);
            Color c=mix(base,mix(0x303454,0xffdfae,day),smooth((cloud-.46f+over*.21f)*4.8f)*(.18f+.53f*v)*(1-.68f*over));
            c=c+Color(43,26,6)*(halo*day)+Color(24,16,11)*(halo*halo);
            if(disc.q>0 && dist<.00049f&&gold<.7f&&over<.45f)c=mix(0xe4eff7,0xfff6cf,day);
            if(day<.72f && noise(x+int(angular*cam.focal),y-int(cam.horizon))>.99952f)
                c=mix(c,0xfff2d5,(1-day)*(.75f+.23f*sinf(x+t)));
            pixels[y*width+x]=c.pack();
        }
    }
}
// Both the main and mirrored views see the ridge. Reject a strip only
// when all eight corners, including their reflections, miss the same side.
bool outsideRidge(const V* a,const V* b,float sign){
    V normal=cam.forward+cam.right*(sign*2*cam.focal/width);
    float threshold=dot(normal,cam.pos)-.10f;
    for(const V* col:{a,b})for(int j=0;j<4;j++){
        const V& p=col[j];
        if(p.x*normal.x+p.y*normal.y+abs(p.z*normal.z)>=threshold)return false;
    }
    return true;
}
void mountains(){
    rocks=!gpu;
    for(int layer=3;layer>=0;--layer){
        for(int i=0;i<Segments;++i){
            auto& a=ridge[layer][i];
            auto& b=ridge[layer][(i+1)%Segments];
            if(dot(a[0]-cam.pos,cam.forward)<-10)continue;
            if(gpu&&(outsideRidge(a,b,-1)||outsideRidge(a,b,1)))continue;
            float sunlit=sat(.55f+4.0f*(a[3].z-b[3].z)/(a[3].z+4));
            for(int j=0;j<3;j++){
                float broken=valueNoise(i*.088f+j*.52f,layer+6.6f);
                float light=smooth((broken+.32f*sunlit-.45f)*2.4f);
                Color shadow=mix(0x554966,0x395359,layer*.255f);
                Color face=mix(shadow,mix(0xbbafa0,0xec985f,gold),light*(.34f+.12f*j));
                Color veil=mix(haze,0xffaf7b,gold*(.42f-.20f*j));
                float mist=clamp(.58f-.157f*layer+.119f*(2-j)+sky.rain*.31f,.10f,.94f);
                Color paint=mix(face*tint,veil,mist);
                tri(a[j],b[j],a[j+1],paint);
                tri(b[j],b[j+1],a[j+1],paint*(.978f+.045f*noise(i,j+layer)));
            }
        }
    }
    rocks=false;
}
// Shade nearby slopes at their vertices, with irregular strokes between samples.
void paintGround(S a,S b,S c,Color ca,Color cb,Color cc,float card=0){
    if(a.q<=0 || b.q<=0 || c.q<=0)return;
    if(a.y>b.y){swap(a,b);swap(ca,cb);}
    if(b.y>c.y){swap(b,c);swap(cb,cc);}
    if(a.y>b.y){swap(a,b);swap(ca,cb);}
    if(a.y>=height||c.y<=0||c.y-a.y<.001f)return;
    const float inv=1.f/(c.y-a.y);
    auto half=[&](S u,S v,Color cu,Color cv){
        int y0=max(0,int(ceilf(u.y-.5f))),y1=min(height,int(ceilf(v.y-.5f)));
        if(y1<=y0||v.y<=u.y)return;
        float idy=1.f/(v.y-u.y);
        for(int y=y0;y<y1;++y){
            const float m=(y+.5f-a.y)*inv,n=(y+.5f-u.y)*idy;
            float l=lerp1(a.x,c.x,m),r=lerp1(u.x,v.x,n);
            float q=lerp1(a.q,c.q,m),z=lerp1(u.q,v.q,n);
            const bool reverse=l>r;
            if(reverse){swap(l,r);swap(q,z);}
            int x0=max(0,int(ceilf(l-.5f))),x1=min(width,int(ceilf(r-.5f)));
            if(x1<=x0||r<=l)continue;
            const float span=1.f/(r-l),step=(z-q)*span;
            q+=(x0+.5f-l)*step;
            // Defer all colour interpolation until at least one sample
            // passes the depth and stipple tests. Preserve depth increments.
            int x=x0,i=y*width+x0;
            while(x<x1&&(q<=depth[i]||(card>0&&noise(x,y)<card))){++x;++i;q+=step;}
            if(x==x1)continue;
            Color left=mix(ca,cc,m),right=mix(cu,cv,n);
            if(reverse)swap(left,right);
            for(;;){
                Color brush=mix(left,right,(x+.5f-l)*span);
                float fleck=noise((x+y/2)>>3,(y+x/9)>>2);
                pixels[i]=(brush*(.961f+fleck*.078f)).pack();
                depth[i]=q;
                do{++x;++i;q+=step;}while(x<x1&&(q<=depth[i]||(card>0&&noise(x,y)<card)));
                if(x==x1)break;
            }
        }
    };
    half(a,b,ca,cb);half(b,c,cb,cc);
}
void terrain(){
    for(auto& row:land)for(auto& cell:row)cell.s=cam.project(cell.p);
    // Project the tree crowns onto the software terrain as the sun moves.
    static float shadeMap[251][251];
    memset(shadeMap,0,sizeof(shadeMap));
    for(int k=0;k<trees;k++){
        auto& b=wood[k];
        if(dot(b.p-cam.pos,b.p-cam.pos)>4900)continue;
        float offset=b.h*.54f/max(.32f,sun.z);
        float x=b.p.x-sun.x*offset+125,y=b.p.y-sun.y*offset+125;
        float r=1+b.w*b.h*.32f;
        for(int i=max(0,int(x-r));i<=min(250,int(x+r));i++)
            for(int j=max(0,int(y-r));j<=min(250,int(y+r));j++){
                float f=1-(sq(i-x)+sq(j-y))/sq(r);
                shadeMap[i][j]=max(shadeMap[i][j],sat(f*1.6f)*day*(.34f+.16f*noise(i,j)));
            }
    }
    for(int i=0;i<250;i++)for(int j=0;j<250;j++){
        auto& a=land[i][j];auto& b=land[i+1][j];
        auto& c=land[i+1][j+1];auto& d=land[i][j+1];
        if(a.s.q<0 || (a.s.q<.06f && (a.s.x<-.2f*width || a.s.x>1.2f*width)))continue;
        if(a.s.y>height && b.s.y>height && c.s.y>height && d.s.y>height)continue;
        Color col=lit(soil[i][j]*(1-shadeMap[i][j]),1/a.s.q);
        if(a.s.q>.042f){
            float d0=1/a.s.q;
            auto shade=[&](Land& pos){
                float v=sat((24-d0)*.20f);
                const int x=int(pos.p.x)+125,y=int(pos.p.y)+125;
                return mix(col,lit(soil[x][y]*(1-shadeMap[x][y]),d0),v);
            };
            Color B=shade(b),C=shade(c),D=shade(d);
            paintGround(a.s,b.s,c.s,col,B,C);
            paintGround(a.s,c.s,d.s,col,C,D);
            continue;
        }
        triangle(a.s,b.s,c.s,col.pack());
        triangle(a.s,c.s,d.s,(col*.985f).pack());
    }
}
bool grassSite(float x,float y){
    // Worn river access at the dog lodge and a second landing upstream.
    if(y>-.6f&&y<5.3f&&x>-12.5f&&x<-4.7f&&
       sq((x+8.8f)*.265f)+sq((y-1.6f)*.327f)<1.07f+.11f*sinf(4*x-2*y))return false;
    if(x>-.4f&&x<2.6f&&y>-7.3f&&y<-4.1f)return false;
    if(pendici::ready&&x*x+y*y>86*86&&versante::cover(x,y)<noise(int(floorf(x*5)),int(floorf(y*5))))return false;
    if(pendici::baked&&max(abs(x),abs(y))>124)return ground(x,y)>.4&&ground(x,y)<48;
    if(std::abs(x)>124||std::abs(y)>124||garden::bank({x,y})<.47||garden::clearPath({x,y})||borgo::clear({x,y},false))return 0;
    if(x>3&&x<70&&std::abs(y-22-2*sinf(x*.16f))<1.46f)return 0;
    if(std::abs(x+49)<1.9f&&y>5.6f&&y<20)return 0;
    for(int i=0;i<8;i++){
        auto site=cottage(i);
        if(std::abs(x-site.x)<3.05&&std::abs(y-site.y)<2.78)return 0;
    }
    return 1;
}

#include "PratoCPU.h"
void forest(const rame::Ford& world){
    understory::grass();

    // Front-to-back coarse buckets keep hidden foliage out of the hot loop.
    int first[32],link[MaxTrees];
    fill_n(first,32,-1);
    for(int i=0;i<trees;i++){
        auto& b=wood[i];float d=dot(b.p-cam.pos,cam.forward);
        if(d<1.7f||abs(dot(b.p-cam.pos,cam.right))>d*.90f+b.h)continue;
        int cell=min(31,int(d*.25f));link[i]=first[cell];first[cell]=i;
    }
    for(int top:first)for(int i=top;i>=0;i=link[i]){
        auto& p=wood[i];float d=dot(p.p-cam.pos,cam.forward);
        if(d<1.7f)continue;
        float side=abs(dot(p.p-cam.pos,cam.right)),reach=max(10.f,camDistance);
        float radius=p.h*lerp1(.16f,.62f,recede(7,11,d));
        float opacity=smooth((d-1.7f)/1.4f)*(1-recede(reach-1,reach+1,d)*recede(radius-.5f,radius+.6f,side));
        if(opacity<=0)continue;
        foliage(p.p+V{0,0,-.17f},p.h,p.w,p.kind,p.g,gust(p.p.x,p.p.y,1.77f)*cam.focal*.015f*p.h/d,i&1,0,1,opacity);
    }
    for(int i=0;i<tufts;i++){
        auto& b=patch[i];
        float d=dot(b.p-cam.pos,cam.forward);
        if(d<-.9f||d>(b.kind<6?110:52))continue;
        if(b.kind>=20&&understory::nearPlant(i,b.p-cam.pos))continue;
        if(d<1.25f)continue;
        if(abs(dot(b.p-cam.pos,cam.right))>d*.85f+b.h*2)continue;
        if(i>=coarse&&d>17)continue;
        float opacity=smooth((d-1.25f)/.72f)*(i>=coarse?recede(12,17,d):b.kind<6?recede(82,110,d):recede(38,52,d));
        float wave=gust(b.p.x,b.p.y)*(.96f+.38f*sinf(wind-.53f*b.p.y+.19f*b.p.x))*(.96f*cam.right.y+.28f*cam.right.x);
        auto info=contact::info[i];
        for(int face=0;face<2;face++){
            float side=face?(-info.y*cam.right.x+info.x*cam.right.y):(info.x*cam.right.x+info.y*cam.right.y);
            float alpha=opacity*smooth((abs(side)-.06f)/.19f);
            if(alpha<=0)continue;
            int n=info.row?contact::N:1;
            for(int k=0;k<n;k++){
                V bend{};
                if(info.row){
                    auto col=&contact::bends[int(info.row)-1][face*(n+1)];
                    bend=(col[k].offset+col[k+1].offset)*.5f;
                }
                float shift=dot(bend,cam.right)+wave*b.h*contact::sway(b.kind),h=b.h+bend.z;
                int part=side<0?n-1-k:k;
                foliage(b.p+V{0,0,-.047f},h,b.w*abs(side)*b.h/h,b.kind,b.g,cam.focal/d*shift,
                        side<0,float(part)/n,float(part+1)/n,alpha);
            }
        }
    }
}
}
