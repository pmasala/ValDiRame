#pragma once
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
uint16_t occupied[6][N+1];
int cell(float x){return clamp(int((x+128)*.5f),0,Side-1);}
void clear(){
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
    for(int k=0;k<6;k++)for(int y=0;y<Tile;y+=2)for(int x=0;x<Tile;x+=2)
        if(brushes[k+4][y*Tile+x]>>24>=100)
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
            add(a*.318f+.036f+step.reach*m,.143f*side,.097f,step.rise*m,.39f);
        }
        add(-.24f,0,.23f,.337f,.49f);
        add(.16f,0,.25f,.31f,.56f);
        add(.51f+.2f*partner.nose,0,.215f,.63f-.54f*partner.nose,.46f);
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
    float wave=.39f*gust(p.p.x,p.p.y)*(.96f+.38f*sinf(time*2.4f+.42f*sinf(time*.59f)-.53f*p.p.y+.19f*p.p.x));
    V lean{.28f*wave*p.h,.96f*wave*p.h,0};
    V axis{info[id].x,info[id].y,0};
    bool grass=p.kind>=6;
    float speed=partner.speed[actor].length();
    auto travel=trail::unit(partner.speed[actor]);
    V dir{float(travel.x),float(travel.y),0};
    float force=0;
    for(int face=0;face<2;face++,axis={-axis.y,axis.x,0}){
        for(int k=0;k<=N;k++){
            uint16_t mask=occupied[p.kind-4][k];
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
                float reach=min(p.h*(grass?.62f:.32f),grass?.34f:.42f);
                push=push*(intensity*reach/max(.72f,sqrtf(dot(push,push))));
                push.z=-intensity*p.h*(grass?.63f:.15f);
                if(goal[slot][j].z>push.z)goal[slot][j]=push;
            }
        }
    }
    if(force>0){++hits[actor];rustle[actor]=max(rustle[actor],force*sat(speed*.42f));}
}
void advance(const Pose before[2],const rame::Ford& world,float dt){
    if(dt<=0)return;
    for(int i=0;i<count;i++)fill_n(goal[i],Columns,V{});
    for(int i:{0,1}){
        Pose after=pose(world,i);
        auto xy=world.bodies[i].xy;
        float x=xy.x,y=xy.y;
        hits[i]=0;rustle[i]=0;
        for(int a=cell(x-6);a<=cell(x+6);a++)for(int b=cell(y-6);b<=cell(y+6);b++)
        for(int id=first[a*Side+b];id>=0;id=link[id]){
            auto& p=patch[id];
            if(sq(x-p.p.x)+sq(y-p.p.y)>sq(1.13f+p.h*(.5f*p.w+.72f)))continue;
            press(id,i,before[i],after,world.seconds);
        }
    }
    for(int s=count-1;s>=0;--s){
        bool grass=patch[ids[s]].kind>=6,awake=false;
        for(int j=0;j<Columns;++j){
            V& v=velocity[s][j];V& x=bends[s][j].offset;
            V target=goal[s][j];
            if(!target.z&&!x.z&&!v.z)continue;
            // Exact critically damped response: yield quickly, then recover
            // more slowly under the weight of rain. Roots never translate.
            float k=target.z?(grass?62:36):(grass?10:7)*(1-.26f*sky.wet);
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
