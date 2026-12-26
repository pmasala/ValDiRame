#pragma once
// Root the mountain woods on the same relief as the player. Filter trunk
// spacing before emitting near meshes, distant crowns and collision discs.
namespace cembreta {
struct Fir {V root; float height,width,light,kind;};
static_assert(sizeof(Fir)==28);
constexpr int Capacity=19000;
static Fir grove[Capacity];
static int count=0;
// A metre-grid footprint anchors the trunks even beyond the active
// cascades. The two components describe contact and overhead cover.
struct Density {uint8_t contact,crown;};
static Density understory[512][512];
void imprint(V p,float height){
    float size=height*.32f+.4f;
    if(abs(p.x)>250||abs(p.y)>250)return;
    for(int y=int(p.y-size);y<=p.y+size;y++)for(int x=int(p.x-size);x<=p.x+size;x++){
        float f=(sq(x-p.x)+sq(y-p.y))/sq(size);
        auto& m=understory[y+256][x+256];
        m.contact=max(m.contact,pareti::channel((1-smooth(f*2.7f))*.87f));
        m.crown=max(m.crown,pareti::channel((1-smooth(f))*.88f));
    }
}
void scatter(V a,V b,V c,int layer){
    V u=b-a,v=c-a;
    float projected=abs(u.x*v.y-u.y*v.x);
    if(projected<.01f)return;
    float slope=hypotf(u.z*v.y-u.y*v.z,u.x*v.z-u.z*v.x)/projected;
    if(slope>1.92f)return;
    float possible=projected*(layer==3?.225f:.152f);
    int n=int(possible+rnd());
    for(int i=0;i<n;i++){
        float s=rnd(),t=rnd();
        if(s+t>1){s=1-s;t=1-t;}
        V p=a+u*s+v*t;
        if(p.z<1.6f||p.z>71||max(abs(p.x),abs(p.y))<127)continue;
        p.z=ground(p.x,p.y);
        if(p.z<1.2f||p.z>61||pendici::slope({p.x,p.y})>1.3f)continue;
        float g=valueNoise(p.x*.047f,p.y*.047f),j=valueNoise(p.y*.138f,p.x*.138f);
        float alpine=smooth((p.z-21+19*(g-.5f)+10*(j-.5f))/37);
        float outcrop=smooth((slope-.59f+.38f*(.5f-j))/1.27f);
        float stand=smooth((g*.73f+j*.27f-.19f)*1.95f);
        float weight=(1-alpine)*(1-.97f*outcrop)*(.086f+.85f*stand);
        if(rnd()>weight||count>=Capacity)continue;
        float h=(4.5f+6.6f*rnd())*(1-.64f*alpine)*(1-.49f*outcrop);
        if(layer==3)h*=.84f-.32f*smooth((p.z-9)/15.f);
        float k=rnd(),kind=(alpine>.58f?13:k<.49f?10:k<.84f?11:k<.93f?12:13);
        float width=valley::alpine::width[int(kind)-10]*(.91f+.33f*rnd());
        grove[count++]={p,h,width,.65f+.27f*rnd()+.21f*j,kind};
    }
}
void grow(){
    uint32_t previous=seed;seed=590313;count=0;
    for(int i=0;i<Segments;i++)for(int l=3;l>=1;l--){
        auto a=ridge[l][i],b=ridge[l][(i+1)%Segments];
        for(int j=0;j<3;j++){
            scatter(a[j],b[j],a[j+1],l);
            scatter(b[j],b[j+1],a[j+1],l);
        }
    }
    // Seed the formerly unseen reverse faces. Sparse larches and short
    // pines break up the tree line. Keep the high snowfields bare.
    for(int i=0;i<160000&&count<Capacity;i++){
        float x=rnd()*804-402,y=rnd()*804-402;
        if(max(abs(x),abs(y))<132||x*x+y*y>400*400)continue;
        float z=ground(x,y);
        if(z<3||z>47||pendici::slope({x,y})>.93f)continue;
        float wood=valueNoise(x*.047f,y*.047f),high=smooth((z-12)/38);
        if(rnd()>(1-high)*(.04f+.79f*smooth((wood-.3f)*2)))continue;
        float h=(4.8f+5.9f*rnd())*(1-.64f*high);
        int k=high>.43f?3:rnd()<.48f?0:rnd()<.72f?1:2;
        grove[count++]={{x,y,z},h,alpine::width[k],.77f+.21f*rnd(),float(k+10)};
    }
    if(conca::active){
        // Keep the original woodland outside the surveyed area. Inside it,
        // leave white scree channels open and thin the forest at altitude.
        int n=0;
        for(int i=0;i<count;i++){
            auto p=grove[i].root;
            if(conca::mask(p.x,p.y)<.5f&&!conca::reserve(p.x,p.y))grove[n++]=grove[i];
        }
        count=n;
        seed=236708;
        for(int j=0;j<17500&&count<Capacity;j++){
            float x=rnd()*620-310,y=131+rnd()*174;
            if(conca::mask(x,y)<.5f||conca::reserve(x,y))continue;
            float z=ground(x,y);
            float belt=conca::woods(x,y,z)*(1-smooth((z-76)/32));
            if(z<1||rnd()>=belt*.88f||pendici::slope({x,y})>1.17f)continue;
            int k=rnd()<.53f?0:rnd()<.56f?1:3;
            float h=(4.8f+4.4f*rnd())*(1-.69f*smooth((z-26)/72));
            grove[count++]={{x,y,z},h,alpine::width[k],.73f+.2f*rnd(),float(k+10)};
        }
    }
    // Give every tree a trunk and a near mesh. A spatial grid leaves
    // corridors between trunk centres, including at the former boundary.
    static int grid[421][421],next[MaxTrees];
    memset(grid,0,sizeof grid);int keep=0;
    for(int i=-trees;i<count;i++){
        V p=i<0?wood[-i-1].p:grove[i].root;
        int x=int((p.x+420)*.5f),y=int((p.y+420)*.5f);
        if(i>=0){
            bool clear=true;
            for(int a=x-1;a<=x+1;a++)for(int b=y-1;b<=y+1;b++)
                for(int k=grid[a][b];k;k=next[k-1]){
                    V q=wood[k-1].p;
                    if(sq(q.x-p.x)+sq(q.y-p.y)<3.5f)clear=false;
                }
            if(!clear||trees>=MaxTrees)continue;
            auto f=grove[i];grove[keep++]=f;
            wood[trees++]={p,f.height,f.width,f.light*.83f,int(f.kind)};
        }
        int k=i<0?-i:trees;next[k-1]=grid[x][y];grid[x][y]=k;
    }
    count=keep;
    memset(understory,0,sizeof understory);
    for(int i=0;i<trees;i++)if(pendici::near({wood[i].p.x,wood[i].p.y}))imprint(wood[i].p,wood[i].h);
    seed=previous;
}
}
