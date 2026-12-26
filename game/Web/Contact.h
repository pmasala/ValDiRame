#pragma once
#include "Meadow.h"
// Included in valley, after Plant. Two fixed crossed sprays per clump, never
// billboarded towards the camera. Only live bends have spring state.
namespace contact {
constexpr int N=16, Columns=2*(N+1), Capacity=256, Side=128;
struct Info {float x,y,row;};
Info info[MaxPlants];
int first[Side*Side],link[MaxPlants],ids[Capacity],count;
struct Bend {V offset;float weight;};
static_assert(sizeof(Bend)==16&&sizeof(Info)==12);
Bend bends[Capacity][Columns];
V velocity[Capacity][Columns],goal[Capacity][Columns];
float rustle[2];
int hits[2];
uint16_t occupied[Layers][N+1];
float sway(int k){return k<20?.39f:k==33?.10f:k<30?.19f:.265f;}
float reachScale(int k){return k<6?.32f:k<20?.62f:k==33?.26f:k<30?.52f:.61f;}
float dropScale(int k){return k<6?.15f:k<20?.63f:k==33?.13f:k<30?.38f:.46f;}
float returnRate(int k){return k<6?7:k<20?10:k==33?6.5f:k<30?8.f:10.8f;}
int cell(float x){return clamp(int((x+128)*.5f),0,Side-1);}
void clear(){
    meadow::clear();
    while(count)info[ids[--count]].row=0;
    for(int i:{0,1}){rustle[i]=0;hits[i]=0;}
}
void indexPlants(){
    clear();
    fill_n(first,Side*Side,-1);
    memset(occupied,255,sizeof occupied);
    for(int i=0;i<tufts;i++){
        const V p=patch[i].p;
        int k=Side*cell(p.x)+cell(p.y);
        link[i]=first[k];first[k]=i;
        float a=TwoPi*noise(i,73);
        info[i]={cosf(a),sinf(a),0};
    }
}
// Discard holes in the original painted silhouettes, even under a paw.
void silhouettes(){
    memset(occupied,0,sizeof occupied);
    for(int k=4;k<Layers;k++)for(int y=0;y<Tile;y+=2)for(int x=0;x<Tile;x+=2)
        if(brushes[k][y*Tile+x]>>24>=100)
            occupied[k][(x+16)/32]|=1<<((511-y)/32);
}

struct Part {V centre;float radius,bottom,top;};
struct Pose {Part parts[7];int n=0;};
Pose pose(const rame::Ford& world,int i){
    Pose p;
    auto b=world.bodies[i];
    float c=cosf(heading[i]),s=sinf(heading[i]),m=moveAmount[i];
    auto add=[&](float x,float y,float r,float z,float h){
        V a{float(b.xy.x)+c*x-s*y,float(b.xy.y)+s*x+c*y,0};
        float bottom=float(world.feet(i))+z;
        if(z<.4f)bottom+=clamp(float(garden::walk({a.x,a.y})-world.feet(i)),-.19f,.19f);
        p.parts[p.n++]={a,r,bottom,bottom+h};
    };
    if(!i){
        for(int side:{-1,1}){
            auto step=humanStep(float(b.stride)+(side>0?Pi:0),partner.run[0]);
            add(m*step.reach+.026f,.121f*side,.117f,step.rise*m,.22f);
            add(m*step.reach*.5f+.09f,.116f*side,.101f,.20f+step.rise*m,.53f);
        }
        add(0,0,.26f,.71f,.72f);
    }else{
        for(int side:{-1,1})for(int a:{-1,1}){
            auto step=dogStep(pawPhase(b.stride,a,side),partner.run[1]);
            const auto& d=trail::dogShape();
            float k=d.scale;
            // The greeting shifts the hind feet forward and lifts just the
            // offered paw. Follow the same joint centres used by Dogs.h.
            float sit=partner.response.sit;
            float up=a>0&&side<0?partner.response.paw:0.f;
            float sniff=partner.game.phase?partner.game.down():partner.nose;
            float shift=a>0?.119f*sniff+.32f*up:.207f*sit;
            float spread=1+(a>0?.07f:.47f)*sit;
            float phase=float(world.seconds)*trail::temperament[trail::chosenDog].tempo+trail::chosenDog*.47f;
            float lift=step.rise*m+k*(m*.074f*max(0.f,sinf(step.roll))+up*(.334f+.052f*sinf(phase*8)));
            if(trail::chosenDog==0){
                int j=(a>0?0:2)+(side<0);
                auto& foot=partner.turnState.paw[j];
                add(pawX[j]+foot.x+shift*k,pawY[j]+foot.y,.097f*k,foot.z+.13f*up*trail::MirtillaScale,.39f*k);
            }else add((a*d.axle+.036f+shift)*k+step.reach*m,d.stance*side*k*spread,.097f*k,lift,.39f*k);
        }
        float k=trail::dogShape().scale;
        add(-.24f*k,0,.23f*k,.337f*k,.49f*k);
        add(.16f*k,0,.25f*k,.31f*k,.56f*k);
        add((.51f+.2f*partner.nose)*k,0,.215f*k,(.63f-.54f*partner.nose)*k,.46f*k);
    }
    return p;
}
int acquire(int id){
    if(info[id].row>0)return int(info[id].row)-1;
    if(count==Capacity)return -1;
    ids[count]=id;info[id].row=count+1;
    for(int j=0;j<Columns;++j){bends[count][j]={};velocity[count][j]={};goal[count][j]={};}
    return count++;
}
void press(int id,int actor,const Pose& a,const Pose& b,float time){
    auto& p=patch[id];
    float half=p.w*p.h*.5f;
    float wave=sway(p.kind)*gust(p.p.x,p.p.y)*(.96f+.38f*sinf(time*2.4f+.42f*sinf(time*.59f)-.53f*p.p.y+.19f*p.p.x));
    V lean{.28f*wave*p.h,.96f*wave*p.h,0};
    V axis{info[id].x,info[id].y,0};
    bool grass=p.kind>=6;
    float speed=partner.speed[actor].length();
    auto travel=trail::unit(partner.speed[actor]);
    V dir{float(travel.x),float(travel.y),0};
    float force=0;
    for(int face=0;face<2;face++,axis={-axis.y,axis.x,0}){
        for(int k=0;k<=N;k++){
            uint16_t mask=occupied[p.kind][k];
            if(!mask)continue;
            V root=p.p+axis*(half*(2.f*k/N-1));
            int j=face*(N+1)+k;
            for(int part=0;part<a.n;++part){
                const auto& u=a.parts[part];const auto& v=b.parts[part];
                V sweep=v.centre-u.centre;
                float norm=dot(sweep,sweep);
                float low=max(0.f,(min(u.bottom,v.bottom)-root.z+.047f)/p.h);
                float high=min(1.f,(max(u.top,v.top)-root.z+.047f)/p.h);
                if(low>=high)continue;
                // Nearest point on the wind-inclined spray to this swept
                // limb, limited to the occupied height of the painted strip.
                V delta=u.centre-root;delta.z=0;
                float height=clamp(dot(delta,lean)/max(1e-8f,dot(lean,lean)),low,high);
                int start=int(low*16),end=min(15,int(high*16));
                unsigned maskHere=mask&(((2u<<end)-1u)&~((1u<<start)-1u));
                if(!maskHere)continue;
                int bin=min(15,int(height*16));
                if(!(maskHere&(1u<<bin))){
                    int l=31-__builtin_clz(maskHere),r=__builtin_ctz(maskHere);
                    height=clamp((abs(l-bin)<abs(r-bin)?l:r)/16.f+.03125f,low,high);
                }
                V away=lean*height-delta;
                away=away-sweep*sat(dot(away,sweep)/max(norm,1e-10f));
                float d2=dot(away,away);
                if(d2>=sq(v.radius))continue;
                int slot=acquire(id);
                if(slot<0)return;
                float d=sqrtf(d2),pressure=smooth((1-d/v.radius)*1.58f);
                float intensity=pressure*(.74f+.26f*sat(speed*.18f));
                force=max(force,intensity);
                V push=away*(1/max(.015f,d))+dir*(.78f*sat(speed*.42f));
                float reach=min(p.h*reachScale(p.kind),grass?.34f:.42f);
                push=push*(intensity*reach/max(.72f,sqrtf(dot(push,push))));
                push.z=-intensity*p.h*dropScale(p.kind);
                if(goal[slot][j].z>push.z)goal[slot][j]=push;
            }
        }
    }
    if(force>0){++hits[actor];rustle[actor]=max(rustle[actor],force*sat(speed*.42f));}
}
// Occupied cross-sections derived once from the indexed high-detail meshes.
// Six bands per joint, never sampled from the view or distance LOD.
struct Region {float x,y,z,r,half,branch;};
constexpr int Sections=6*Columns;
static_assert(sizeof(Region)==24);
Region shapes[20][Sections];
int sizes[20];
bool articulated(int id){
    int k=patch[id].kind-20;
    return k>=0&&k<20&&sizes[k]>0;
}
void touch(int id,int actor,const Pose& a,const Pose& b,float time){
    auto &p=patch[id];int kind=p.kind-20;
    V x{info[id].x,info[id].y,0},y{-x.y,x.x,0};
    float size=p.h*p.w;
    float wave=sway(p.kind)*gust(p.p.x,p.p.y)*(.96f+.38f*sinf(time*2.4f+.42f*sinf(time*.59f)-.53f*p.p.y+.19f*p.p.x));
    V wind{.28f*wave*p.h,.96f*wave*p.h,0};
    float speed=partner.speed[actor].length(),force=0;
    auto facing=trail::unit(partner.speed[actor]);
    V dir{float(facing.x),float(facing.y),0};
    for(int q=0;q<sizes[kind];q++){
        auto &l=shapes[kind][q];
        int branch=int(l.branch);
        if(unsigned(branch)>=Columns)continue;
        float u=sat(l.z),z=p.p.z+l.z*p.h-.017f;
        V anchor=p.p+(x*l.x+y*l.y)*size+wind*(u*(.29f+.71f*u));
        float half=l.half*p.h+.012f;
        for(int part=0;part<a.n;part++){
            auto &va=a.parts[part],&vb=b.parts[part];
            if(min(va.bottom,vb.bottom)>z+half||max(va.top,vb.top)<z-half)continue;
            V seek=anchor-va.centre;seek.z=0;
            V step=vb.centre-va.centre;
            V away=seek-step*sat(dot(seek,step)/max(dot(step,step),1e-10f));
            float radius=va.radius+size*l.r,d2=dot(away,away);
            if(d2>=sq(radius))continue;
            int index=acquire(id);
            if(index<0)return;
            float d=sqrtf(d2),pressure=smooth((1-d/radius)*1.89f)*(.77f+.23f*sat(speed*.18f));
            force=max(force,pressure);
            V push=away*(1/max(.014f,d))+dir*(.79f*sat(speed*.46f));
            push=push*(pressure*min(.43f,reachScale(p.kind)*p.h)/max(.72f,sqrtf(dot(push,push))));
            push.z=-pressure*dropScale(p.kind)*p.h;
            if(goal[index][branch].z>push.z)goal[index][branch]=push;
        }
    }
    if(force>0){++hits[actor];rustle[actor]=max(rustle[actor],force*sat(speed*.42f));}
}
void advance(const Pose before[2],const rame::Ford& world,float dt){
    if(dt<=0)return;
    meadow::now+=dt;
    for(int i=0;i<count;i++)fill_n(goal[i],Columns,V{});
    for(int i:{0,1}){
        Pose after=pose(world,i);
        auto xy=world.bodies[i].xy;
        float x=xy.x,y=xy.y;
        // Stamp actual feet rather than the space between them. The elapsed
        // time is simulation time and is independent of the refresh rate.
        if(!world.swimming(i)&&abs(world.feet(i)-ground(x,y))<.32){
            auto v=trail::unit(partner.speed[i]);
            float gain=sat(.64f+.14f*float(partner.speed[i].length()));
            for(int j=0;j<4;j+=(i?1:2)){
                if(i&&j==1&&partner.response.paw>.08f)continue;
                const auto& pad=after.parts[j];
                float lift=sat(1.f-(pad.bottom-float(world.feet(i)))*3.1f);
                if(lift>.1f)meadow::stamp(pad.centre,{float(v.x),float(v.y),0},.133f+pad.radius*1.32f,gain*lift);
            }
        }
        hits[i]=0;rustle[i]=0;
        for(int a=cell(x-6);a<=cell(x+6);a++)for(int b=cell(y-6);b<=cell(y+6);b++)
        for(int id=first[a*Side+b];id>=0;id=link[id]){
            auto& p=patch[id];
            if(sq(x-p.p.x)+sq(y-p.p.y)>sq(1.13f+p.h*(.5f*p.w+.72f)))continue;
            if(articulated(id))touch(id,i,before[i],after,world.seconds);
            else press(id,i,before[i],after,world.seconds);
        }
    }
    // Transfer part of a local push to adjacent ribs on the same frond.
    // The two orthogonal fans are independent. Never propagate between plants.
    for(int s=count-1;s>=0;--s){
        if(patch[ids[s]].kind>=20&&!articulated(ids[s])){
            V local[Columns];copy_n(goal[s],Columns,local);
            for(int j=0;j<Columns;j++){
                int k=j%(N+1);
                V a=local[j-(k>0)],b=local[j+(k<N)];
                goal[s][j]=local[j]*.64f+(a+b)*.18f;
            }
        }
        bool grass=patch[ids[s]].kind>=6,awake=false;
        for(int j=0;j<Columns;++j){
            V& v=velocity[s][j];V& x=bends[s][j].offset;
            V target=goal[s][j];
            if(!target.z&&!x.z&&!v.z)continue;
            // Exact critically damped response: yield quickly, then recover
            // more slowly under the weight of rain. Roots never translate.
            float k=target.z?(grass?62:36):returnRate(patch[ids[s]].kind)*(1-.26f*sky.wet);
            float e=expf(-dt*k);
            V q=x-target,w=v+q*k;
            x=target+(q+w*dt)*e;v=(v-w*(dt*k))*e;
            if(!target.z&&dot(x,x)<.00000025f&&dot(v,v)<.000036f){x={};v={};}
            else awake=true;
        }
        if(awake)continue;
        info[ids[s]].row=0;
        if(s!=--count){
            ids[s]=ids[count];info[ids[s]].row=s+1;
            memcpy(bends[s],bends[count],sizeof bends[s]);
            memcpy(velocity[s],velocity[count],sizeof velocity[s]);
        }
    }
}
}
