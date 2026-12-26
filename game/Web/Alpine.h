#pragma once
// Included inside valley. All sizes in metres. Stable atlas IDs, see Flora.tsv.
V cottage(int i);
namespace alpine {
struct Form {float h,w,light;};
constexpr Form herbs[20]={
  {.88,1.22,.91},{.92,1.08,.88},{.53,1.17,.92},{.32,1.57,.96},{.47,1.11,.88},
  {.51,1.26,.91},{.49,1.09,.92},{.76,.81,.95},{.87,.6,.87},{.26,1.53,.85},
  {.27,1.09,1.10},{.26,.74,1.08},{.57,.65,1.07},{.76,1.24,.92},{.61,.71,1.04},
  {.91,.64,1.02},{.30,.82,1.05},{.52,.68,1.05},{.55,.71,1.12},{.45,.81,1.02}
};
constexpr float width[10]={.445,.59,.56,.64,.74,.66,.94,1.02,.76,.72};
constexpr float value[10]={.79,.65,.79,.77,.82,.75,.80,.85,.82,.78};
void setTree(Plant& p,int id){
    p.kind=10+id;
    p.w=width[id]*(.88f+.22f*noise(int(10*p.p.x),int(10*p.p.y)));
    p.g*=value[id];
}
void tuft(int k,float x,float y,float s){
    if(tufts>=MaxPlants||abs(x)>123||abs(y)>123||edge(x,y)<.36f||garden::clearPath({x,y}))return;
    if(x>4&&x<70&&abs(y-22-2*sinf(x*.16f))<1.46f)return;
    for(int i=0;i<8;i++){auto h=cottage(i);if(abs(h.x-x)<3.05&&abs(h.y-y)<2.78)return;}
    auto f=herbs[k];
    patch[tufts++]={at(x,y),f.h*s,f.w*(.94f+.12f*rnd()),f.light*(.86f+.23f*rnd()),k+20};
}
void colony(int k,float x,float y,int n,float r,float s){
    for(int j=0;j<n;j++){
        float a=rnd()*TwoPi,b=j==0?0:r*sqrtf(rnd());
        tuft(k,x+cosf(a)*b,y+sinf(a)*b*.72f,s*(.74f+.43f*rnd()));
    }
}
void grow(){
    seed=317901;
    // Leave the bridge maples and the old silhouette framing the gorge.
    for(int i=0;i<trees;++i){
        auto& p=wood[i];float x=p.p.x,y=p.p.y;
        if(x==-8&&y>14&&y<15){setTree(p,0);continue;}
        if(x==-6&&y>16&&y<17){setTree(p,2);continue;}
        if((x>-64&&x<-18&&abs(y+3)<25)||(abs(y)<22&&x>-18&&x<29))continue;
        float a=noise(i,427),s=noise(i,283);
        if(s<.17f)continue;
        int id=edge(x,y)<8?(a<.62f?9:5):
            abs(y)>53||p.p.z>5?(a<.31f?0:a<.56f?1:a<.72f?2:a<.88f?3:4):
            (a<.16f?5:a<.29f?6:a<.38f?7:a<.53f?8:a<.60f?9:a<.82f?0:4);
        setTree(p,id);
    }
    // A broad glade north of the ford. The first larch is a reproducible stop.
    auto tree=[](int id,float x,float y,float h,float gain){
        if(trees>=860)return;
        auto& p=wood[trees++];p={at(x,y),h,1,gain,0};setTree(p,id);
    };
    tree(2,-9.6f,22.5f,10.8f,1.04f);
    tree(1,-13.1f,28.2f,14.f,.94f);
    tree(0,-17.5f,29.3f,16.3f,.93f);
    tree(7,-14.5f,17.9f,7.9f,.99f);
    tree(8,-18.7f,25.9f,6.8f,1.03f);
    tree(5,-11.f,19.1f,9.3f,.96f);
    tree(4,-4.2f,26.f,12.2f,.94f);
    tree(3,-21.5f,18.3f,13.3f,1.f);
    tree(6,-6.8f,31.8f,12.1f,.98f);
    tree(9,1.4f,18.3f,8.2f,.94f);
    // Woodland shade, water margin and meadow colonies. No random calls in the render loop.
    for(int i=0;i<trees;i+=2){
        auto &p=wood[i];
        if(p.kind<10)continue;
        float a=rnd()*TwoPi,b=.6f+rnd()*1.84f;
        int k=int(7*rnd());
        colony(k,p.p.x+b*cosf(a),p.p.y+b*sinf(a),3,.86f,1);
    }
    for(int i=0;i<212;++i){
        float x=rnd()*216-117,y=rame::river(x),dir=i%2?1.f:-1.f;
        for(int j=0;j<90&&edge(x,y)<.44f;j++)y+=dir*.38f;
        colony(i%4==0?6:7+i%2,x,y+dir*rnd(),4,.69f,1);
    }
    for(int i=0;i<420;i++){
        float x=rnd()*166-91,y=rnd()*114-62;
        if(edge(x,y)<1.6f||abs(y)>42&&rnd()<.7f)continue;
        int k=10+int(10*rnd());
        if(abs(y)>33)k=i%3?9:13;
        colony(k,x,y,4+i%4,1.16f,.99f);
    }
    for(int j=0;j<34;j++){
        float x=-22+15*rnd(),y=22.3f+(j%2?1:-1)*(.93f+2.55f*rnd());
        int k=j%4==1?j%7:10+(j*7)%10;
        colony(k,x,y,4+j%4,.87f,1.14f);
    }
    // Softer islands inside the two walking lines instead of a solid carpet.
    for(int k=0;k<20;k++){
        float x=-17.32f+(k%10)*.756f;
        float y=k<10?22.39f:21.30f;
        tuft(k,x,y,1);
        tuft((k+10)%20,x+.37f,y+.17f,1.08f);
    }
    for(float side:{-1.f,1.f}){
        float y=22.5f+side*2.08f;
        colony(0,-19.81f,y,5,.96f,1.31f);
        colony(13,-19.5f,y+.32f,3,.65f,1.1f);
        colony(side>0?14:15,-19.88f,y-side*.54f,5,.7f,1.16f);
        colony(10,-19.42f,y-side*.89f,8,.74f,1.19f);
        colony(12,-18.39f,y-side*.69f,6,.87f,1.02f);
        colony(17,-17.09f,y,7,1.2f,1.15f);
    }
    // Stepping through flowers on the riverbank, outside the bridge and house footprints.
    for(int j=0;j<46;j++){
        float x=-18+rnd()*21,y=1.3f+rnd()*6.15f;
        colony(j%4==1?j%10:10+j%10,x,y,3,.66f,1.05f);
    }
    for(int j=0;j<26;++j)
        colony(j%4==2?j%7:10+(j*7)%10,-49+(j%2?-1:1)*(2.2f+1.55f*rnd()),8+j*.336f,4,.78f,1.1f);
}
}
