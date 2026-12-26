#pragma once
#include "Doors.h"
#include "../Raster.h"
namespace valley::rooms {
using namespace casa;
constexpr float H=Rise;
constexpr int ivory=0xffe6bd, oak=0xae6742, teal=0x34615b, umber=0x4c2923,
    bronze=0xe69d47, pine=0x714432, slate=0x534345, linen=0xffdfa0;
inline V pt(float u,float v,float h){return {float(X-u),float(Y+v),float(Floor+h)};}
V world(V p){return pt(p.x,p.y,p.z);}
// Clip the near plane for software rasterisation. A wall may surround the eye.
void face(V a,V b,V c,Color col,bool baked=false){
    if(gpu){record(a,b,c,col);return;}
    V corners[]={a,b,c,a},out[4];int n=0;
    for(int k=0;k<3;k++){
        float x=dot(corners[k]-cam.pos,cam.forward)-.091f,y=dot(corners[k+1]-cam.pos,cam.forward)-.091f;
        if(x>=0)out[n++]=corners[k];
        if((x>=0)!=(y>=0))out[n++]=corners[k]+(corners[k+1]-corners[k])*(x/(x-y));
    }
    if(n<3)return;
    V p=(a+b+c)*(1.f/3);
    float u=X-p.x,v=p.y-Y,z=p.z-Floor;
    if(!baked&&abs(u)<4.095f&&v>.005f&&v<5.29f&&z>-.02f&&z<5.32f-(v>2.65f?.47f:.56f)*abs(v-2.65f)){
        float heat=1.47f/(1+sq(u-1.28f)+sq(v-4.31f)+sq(z-.57f));
        col=col*(Color(.69f+.33f*day,.52f+.42f*day,.43f+.41f*day)+Color(1,.48f,.12f)*heat);
    }else if(!baked)col=lit(col,max(0.f,dot(p-cam.pos,cam.forward)));
    for(int j=2;j<n;j++)triangle(cam.project(out[0]),cam.project(out[j-1]),cam.project(out[j]),col.pack());
}
void panel(V a,V b,V c,V d,Color col){
    a=world(a);b=world(b);c=world(c);d=world(d);
    face(a,b,c,col);face(a,c,d,col);
}
void block(V a,V b,V d,float h,Color c){
    V z{0,0,h},e=b+d-a;
    panel(a,b,e,d,c*.54f);
    panel(a+z,b+z,e+z,d+z,c*1.12f);
    panel(a,b,b+z,a+z,c*.91f);panel(d,e,e+z,d+z,c*.81f);
    panel(a,d,d+z,a+z,c*.62f);panel(b,e,e+z,b+z,c*.77f);
}
void box(float u,float v,float z,float w,float l,float h,Color c){
    V a{u-w*.5f,v-l*.5f,z};
    block(a,a+V{w,0,0},a+V{0,l,0},h,c);
}
void board(V a,V b,float w,float h,Color c){
    auto d=b-a; V edge=V{d.y,-d.x,0}*(.5f*w/hypotf(d.x,d.y));
    block(a-edge,b-edge,a+edge,h,c);
}
void vessel(float u,float v,float z,float r,float r2,float h,Color c,int n=9){
    for(int j=0;j<n;j++){
        float a=j*TwoPi/n,b=(j+1)*TwoPi/n;
        V e{cosf(a),sinf(a),0},f{cosf(b),sinf(b),0},p{u,v,z},q{u,v,z+h};
        panel(p+e*r,p+f*r,q+f*r2,q+e*r2,c*(.78f-.23f*sinf(a)-.11f*cosf(a)));
        face(world(q),world(q+e*r2),world(q+f*r2),c*1.13f);
    }
}
void lantern(float u,float v,float z,float r){
    vessel(u,v,z,r,r,.045f,bronze);
    vessel(u,v,z+.046f,.76f*r,.76f*r,.21f,Color(392,274,113));
    vessel(u,v,z+.256f,1.12f*r,.39f*r,.09f,bronze);
    for(int i:{-1,1})box(u+i*r*.85f,v,z,.018f,.02f,.27f,umber);
}
void shell(){
    #include "Shell.inc"
    auto vertex=[](unsigned i){auto p=nodes[i];return pt(p[0]*.001f,p[1]*.001f,p[2]*.001f);};
    for(auto& q:panels)face(vertex(q[0]),vertex(q[1]),vertex(q[2]),Color(q[3]));
}
struct Plane {
    V at,along,in;
    V point(float x,float y,float z)const{return at+along*x+in*y+V{0,0,z};}
    void bar(float x,float y,float z,float w,float l,float h,Color c)const{
        V a=point(x-w*.5f,y-l*.5f,z);block(a,a+along*w,a+in*l,h,c);
    }
    void flat(float a,float b,float z,float h,float y,Color c)const{
        panel(point(a,y,z),point(b,y,z),point(b,y,h),point(a,y,h),c);
    }
};
Plane wall(int i){
    if(i==0)return {{0,0,0},{1,0,0},{0,1,0}};
    if(i==2)return {{0,5.3f,0},{1,0,0},{0,-1,0}};
    return {{4.1f*i,0,0},{0,1,0},{-float(i),0,0}};
}
void boards(Plane p,float l,float r,float bottom,float top){
    if(r-l<.002f||top-bottom<.002f)return;
    p.bar((l+r)*.5f,.033f,bottom,r-l,.116f,top-bottom,0x762824);
    int n=int(ceilf((r-l)/.179f));
    for(int j=0;j<n;j++){
        float a=lerp1(l,r,float(j)/n),b=lerp1(l,r,float(j+1)/n);
        Color red=mix(0x81201c,0xc85135,.14f+.74f*noise(int(a*84),67));
        p.flat(a,b-.008f,bottom,top,-.028f,red);
        p.flat(a+.013f,a+.021f,bottom,top,-.031f,red*1.23f);
    }
    p.flat(l,r,bottom,top,.094f,0xffdba0);
    for(int j=0;j<20;++j){
        float a=max(bottom,j*.182f),b=min(top,(j+1)*.182f-.006f);
        if(b>a)p.flat(l,r,a,b,.097f,Color(0xe4ac73)*(.91f+.19f*noise(j,49)));
    }
}
constexpr float sill=.66f,head=1.98f;
void trim(Plane p,float x,float z,float half,float h){
    for(int s:{-1,1})p.bar(x+s*(half+.037f),.03f,z-.05f,.085f,.245f,h+.1f,ivory);
    p.bar(x,.026f,z+h,2*half+.26f,.26f,.104f,ivory);
    if(z>0)p.bar(x,.019f,z-.077f,2*half+.29f,.33f,.081f,ivory);
    else p.bar(0,0,-.013f,1.76f,.33f,.036f,pine);
}
void walls(){
    for(int side:{0,2,-1,1}){
        Plane p=wall(side);
        bool lateral=abs(side)==1;
        float start=lateral?0:-4.1f,end=lateral?5.3f:4.1f,last=start;
        auto hole=[&](float x,float a,float z,float height){
            boards(p,last,x-a,-.31f,2.77f);
            if(z>.01f)boards(p,x-a,x+a,-.31f,z);
            boards(p,x-a,x+a,z+height,2.77f);
            trim(p,x,z,a,height);last=x+a;
        };
        for(int i=2;i<10;i++){
            auto f=fixtures[i];if(f.side!=side)continue;
            hole(lateral?f.v:f.u,.48f,sill,head-sill);
            if(i==2)hole(0,.855f,0,2.15f);
        }
        boards(p,last,end,-.31f,2.77f);
        if(!lateral){
            float eave=side==0?3.86f:4.09f;
            boards(p,start,end,2.77f,eave);
            p.bar(0,-.074f,eave-.15f,8.35f,.159f,.146f,ivory);
            for(float u:{-4.04f,4.04f})p.bar(u,0,2.68f,.165f,.204f,eave-2.68f,ivory);
            for(int j=-4;j<=4;j++)p.bar(float(j)*.91f,-.139f,eave-.26f,.114f,.38f,.154f,oak);
        }
        p.bar((start+end)/2,.118f,2.23f,end-start,.139f,.16f,umber);
        if(lateral){
            // Two hand-cut gables, each with a small hinged attic light.
            float a=2.28f,b=3.02f;
            auto slope=[](float v){return 5.32f-(v>2.65f?.47f:.56f)*abs(v-2.65f);};
            for(int j=0;j<32;j++){

                for(int s:{0,1}){
                    Color c=(s?Color(0xca8352):Color(0xa63626))*(.84f+.27f*noise(j,side));
                    float t=s?.10f:0;
                    float left=lerp1(0,a,float(j)/32),right=lerp1(0,a,float(j+1)/32);
                    for(int k=0;k<2;k++){
                        if(k){left+=b;right+=b;}
                        panel(p.point(left,t,2.767f),p.point(right,t,2.767f),p.point(right,t,slope(right)),p.point(left,t,slope(left)),c);
                    }
                }
            }
            boards(p,a,b,2.77f,2.91f);boards(p,a,b,3.8f,slope(a));
            face(world(p.point(b,0,slope(a))),world(p.point(b,0,slope(b))),world(p.point(2.65f,0,5.32f)),0x992d21);
            face(world(p.point(a,0,slope(a))),world(p.point(b,0,slope(a))),world(p.point(2.65f,0,5.32f)),0x992d21);
            trim(p,2.65f,2.91f,.37f,.89f);
        }
    }
    box(0,2.65f,-.21f,8.17f,5.3f,.19f,pine);
    for(int j=0;j<28;j++){
        float v=(j+.5f)*5.3f/28;
        box(0,v,-.028f,8.12f,.186f,.029f,Color(0xb1704b)*(.83f+.26f*noise(j,13)));
        float end=v>=1.13f&&v<3.6f?2.34f:4.08f;
        box((end-4.08f)*.5f,v,H-.125f,end+4.08f,.1885f,.125f,Color(0xb6744c)*(.81f+.25f*noise(j,37)));
    }
    for(int j=0;j<6;j++){
        float u=-3.76f+1.15f*j;
        box(u,2.65f,H-.244f,.15f,5.18f,.128f,pine);
    }
    // Underside of the slate-and-tile roof and exposed fir rafters.
    for(float s:{-1.f,1.f}){
        float v=2.65f+s*2.65f,eave=s>0?4.01f:3.77f;
        panel({-4.09f,v,eave},{4.09f,v,eave},{4.09f,2.65f,5.25f},{-4.09f,2.65f,5.25f},0xb17a52);
        for(int j=-3;j<=3;++j)board({j*1.24f,v,eave-.12f},{j*1.24f,2.65f,5.12f},.12f,.17f,pine);
    }
    box(0,2.65f,5.08f,8.2f,.21f,.19f,umber);
}
void stairsAndLoft(){
    for(int i=0;i<13;i++){
        float v=Bottom+i*(Top-Bottom)/13;
        float h=(i+1)*H/13;
        box(3.21f,v+.087f,h-.186f,1.58f,.176f,.182f,pine);
        box(3.21f,v+.078f,h-.046f,1.61f,.205f,.045f,oak);
    }
    board({2.35f,1.23f,.69f},{2.35f,3.49f,H+.69f},.086f,.08f,pine);
    board({2.35f,1.23f,.02f},{2.35f,3.49f,H+.02f},.108f,.08f,teal);
    for(int j=0;j<8;j++){
        float v=1.23f+2.25f*j/7;
        box(2.35f,v,tread(v),.068f,.068f,.76f,oak);
        if(j!=0&&j!=7)box(2.32f,v,H,.042f,.048f,.7f,teal);
    }
    box(2.32f,2.31f,H+.68f,.08f,2.42f,.07f,pine);
    box(3.18f,1.12f,H,1.65f,.105f,.55f,teal);
    // Attic writing desk, papers, journal and oil lamp.
    box(-3,1.53f,H+.64f,1.73f,.62f,.08f,oak);
    for(float u:{-3.68f,-2.32f})for(float v:{1.33f,1.77f})box(u,v,H,.08f,.08f,.64f,pine);
    box(-2.87f,1.55f,H+.724f,.47f,.31f,.012f,ivory);
    box(-2.51f,1.62f,H+.73f,.21f,.22f,.054f,teal);
    lantern(-3.52f,1.59f,H+.72f,.107f);
    for(int j=0;j<3;j++){
        float u=j==0?-3.36f:-.86f+(j-1)*.86f,v=j==0?4.12f:4.19f;
        box(u,v,H,.8f,.59f,.51f,j==0?pine:oak);
        box(u,v,H+.498f,.85f,.63f,.1f,teal);
        for(int s:{-1,1})box(u+s*.23f,v,H,.05f,.646f,.61f,umber);
        box(u,v-.33f,H+.39f,.102f,.035f,.124f,bronze);
    }
}
void carpet(float u,float v,float z,float w,float l,Color fabric){
    auto inset=[&](float margin,float h,Color c){
        float a=w*.5f-margin,b=l*.5f-margin;
        panel({u-a,v-b,h+z},{u+a,v-b,h+z},{u+a,v+b,h+z},{u-a,v+b,h+z},c);
    };
    inset(0,.009f,umber);inset(.024f,.012f,linen);inset(.072f,.015f,fabric);
    inset(.131f,.018f,linen);inset(.148f,.021f,fabric);
    for(int j=-1;j<=1;j++){
        float x=u+j*w*.24f,half=w*.105f;
        for(float s:{1.f,.72f,.22f}){
            float h=z+.026f+.009f*(1-s),a=half*s,b=1.36f*a;
            panel({x-a,v,h},{x,v-b,h},{x+a,v,h},{x,v+b,h},s==.72f?teal:Color(linen));
        }
    }
    for(int i=1;i<33;i++){
        float x=u-w/2+w*i/33;
        for(int s:{-1,1})panel({x,v+s*l*.5f,z+.008f},{x+.02f,v+s*l*.5f,z+.008f},
            {x+.02f,v+s*(l*.5f+.068f),z+.006f},{x,v+s*(l*.5f+.068f),z+.006f},linen);
    }
}
void furnishings(bool originalHearth=true){
    // Bedroom screen and pocket door, low bed with stitched quilt.
    box(-.97f,3.98f,0,.117f,2.59f,2.36f,0xcb8a59);
    box(-3.395f,2.7f,0,1.39f,.112f,2.36f,0xd29663);
    box(-1.138f,2.7f,0,.33f,.112f,2.36f,0xd29663);
    box(-2,2.7f,2.08f,1.5f,.14f,.27f,pine);
    for(float u:{-2.74f,-1.26f})box(u,2.7f,0,.082f,.184f,2.1f,teal);
    for(int i=0;i<15;i++)box(-.897f,2.82f+i*.17f,.03f,.012f,.02f,2.14f,0xa86a45);
    box(-3.38f,4.11f,0,1.17f,1.96f,.32f,pine);
    box(-3.38f,5.09f,0,1.22f,.086f,1.03f,teal);
    box(-3.38f,4.11f,.32f,1.13f,1.92f,.19f,ivory);
    box(-3.38f,4.77f,.51f,.86f,.41f,.125f,linen);
    box(-3.38f,3.79f,.38f,1.17f,1.34f,.19f,0x346965);
    for(int k=0;k<6;k++)box(-3.38f,3.24f+.19f*k,.566f,1.18f,.039f,.011f,0xdeb26c);
    box(-3.38f,4.31f,.565f,1.19f,.17f,.048f,0xad4030);
    carpet(-1.91f,4.14f,0,1.16f,1.67f,0x8f3c2a);
    box(-1.12f,4.55f,.81f,.23f,.93f,.07f,pine);lantern(-1.17f,4.64f,.88f,.082f);
    // Fitted kitchen, glazed crockery, a flower vase and a set table.
    box(-3.74f,1.4f,0,.61f,2.25f,.787f,teal);
    for(int i=0;i<4;i++){
        float v=.58f+.54f*i;
        box(-3.42f,v,.09f,.056f,.5f,.63f,0x598279);
        box(-3.38f,v,.28f,.052f,.39f,.35f,teal);
        box(-3.33f,v+.15f,.64f,.048f,.053f,.045f,bronze);
    }
    box(-3.71f,1.37f,.79f,.75f,2.34f,.086f,oak);
    for(int j=0;j<3;j++){
        float v=.43f+j*.225f,r=.066f+.025f*j;
        vessel(-3.76f,v,.88f,r,r*1.1f,.187f,ivory);
        vessel(-3.76f,v,1.067f,r*1.14f,.035f,.055f,teal);
    }
    vessel(-3.67f,1.94f,.875f,.104f,.195f,.15f,0xe5c593);
    for(int i=0;i<4;i++)vessel(-3.77f+.069f*i,1.96f+.046f*(i%2),1.008f,.061f,.037f,.084f,i%2?0xa63327:0xd98632,6);
    box(-3.18f,2.51f,1.57f,1.1f,.21f,.048f,pine);
    for(int i=0;i<5;i++){
        float u=-3.6f+i*.198f;
        vessel(u,2.49f,1.62f,.067f,.077f,.15f,i%2?teal:ivory,7);
    }
    box(-1.81f,.92f,.705f,1.02f,.91f,.08f,oak);
    for(float u:{-2.22f,-1.4f})for(float v:{.57f,1.27f})box(u,v,0,.074f,.074f,.72f,pine);
    box(-1.8f,.92f,.786f,.34f,.929f,.012f,0xa2392a);
    for(float u:{-2.11f,-1.49f}){
        vessel(u,.95f,.786f,.111f,.142f,.026f,ivory);
        vessel(u,1.19f,.79f,.049f,.059f,.106f,teal);
    }
    vessel(-1.8f,.72f,.80f,.06f,.11f,.13f,0x285459);
    vessel(-1.8f,.72f,.93f,.11f,.047f,.086f,0x48796e);
    for(int j=-2;j<3;j++){
        float u=-1.8f+.05f*j,h=1.16f+.065f*sin(j*2.7f);
        board({-1.8f,.72f,1.0f},{u+.002f,.72f,h},.021f,.02f,0x6a8134);
        vessel(u,.72f,h,.047f,.024f,.063f,j%2?0xf9a336:ivory,5);
    }
    box(-1.09f,.86f,.414f,.39f,.61f,.07f,teal);
    for(float v:{.63f,1.1f}){
        box(-.96f,v,.01f,.077f,.077f,.93f,teal);box(-1.25f,v,.01f,.065f,.065f,.43f,pine);
    }
    box(-.96f,.868f,.727f,.075f,.54f,.189f,teal);
    if(originalHearth){
        // Hearth with offset pointing, mantel, oak logs and enamelled fireback.
        box(1.3f,4.83f,0,1.74f,.79f,2.34f,0x59332a);
        box(1.3f,4.418f,.11f,1.17f,.066f,1.14f,0x291721);
        box(1.3f,4.46f,0,1.94f,.71f,.14f,slate);
        for(int j=0;j<7;j++){
            for(int s:{-1,1})box(1.3f+s*.693f,4.45f,.147f+.145f*j,.31f,.4f,.134f,
                mix(0x955445,0xd08a64,noise(j,s)));
        }
        for(int j=0;j<3;j++)for(int k=0;k<5;k++)box(.642f+k*.33f,4.42f,1.165f+j*.142f,.32f,.21f,.127f,
            mix(0xa65035,0xd48251,noise(k,j)));
        box(1.3f,4.45f,1.288f,1.94f,.66f,.11f,umber);
        box(1.3f,4.39f,1.396f,1.97f,.61f,.048f,oak);
        box(1.3f,4.37f,1.52f,1.71f,.16f,.79f,0xe0b888);
        box(1.3f,4.27f,1.584f,.77f,.055f,.632f,umber);
        box(1.3f,4.235f,1.64f,.67f,.024f,.525f,0x85a4a0);
        for(int i=0;i<4;i++)face(pt(1.f+i*.14f,4.215f,1.64f),pt(1.135f+i*.12f,4.215f,2.01f-.09f*(i%2)),pt(1.32f+i*.1f,4.215f,1.64f),i%2?0x365450:0x50736a);
        lantern(.65f,4.29f,1.45f,.09f);lantern(1.94f,4.29f,1.45f,.09f);
        for(int s:{-1,1})board({.87f,4.33f,.179f},{1.68f,4.32f+s*.14f,.226f},.116f,.098f,umber);
    }
    // Upholstered settle beside the fire.
    box(-.24f,4.78f,0,1.01f,.58f,.34f,umber);
    box(-.24f,4.78f,.34f,1.04f,.59f,.144f,0x56766a);
    box(-.24f,5.04f,.47f,1.04f,.15f,.392f,teal);
    box(-.54f,4.91f,.46f,.34f,.15f,.33f,0xcf6034);
    for(float u:{-.77f,.29f})box(u,4.75f,.15f,.095f,.66f,.51f,pine);
    carpet(.7f,3.04f,0,2.65f,1.9f,0xa43423);
    carpet(-.15f,2.76f,H,3.7f,1.54f,teal);
    // The flue turns towards the ridge above the hearth.
    box(1.46f,4.69f,H,.52f,.59f,1.73f,0x8c4d39);
    board({1.46f,4.69f,H+1.70f},{1.46f,2.65f,H+2.25f},.48f,.36f,0x8c4d39);
}
void structure(bool originalHearth=true){
    shell();walls();stairsAndLoft();furnishings(originalHearth);
}
void leaves(){
    if(abs(cam.pos.x-X)>124||abs(cam.pos.y-Y)>124)return;
    for(int k=0;k<N;k++){
        auto f=fixtures[k];Plane p=wall(f.side);
        float centre=abs(f.side)==1?f.v:f.u;
        float a=smooth(hardware.open[k]);
        if(k==1){
            float x=-2-a*1.49f;
            box(x,2.627f,0,1.42f,.061f,2.08f,teal);
            for(int j=-3;j<=3;j++)box(x+j*.197f,2.627f,.073f,.182f,.076f,1.95f,0x558075);
            box(x+.56f,2.62f,.94f,.054f,.191f,.18f,bronze);
            continue;
        }
        float bottom=k==0?.02f:f.upstairs?2.91f:sill;
        float h=k==0?2.116f:f.upstairs?.89f:head-sill;
        float half=k==0?.849f:f.upstairs?.37f:.48f;
        for(float s:{-1.f,1.f}){
            // Exterior casements hinge out. Both front leaves rotate into the hall.
            float angle=a*1.53f;
            V start=p.point(centre+s*half,k==0?.02f:-.062f,bottom);
            V axis=p.along*(-s*cosf(angle))+p.in*((k==0?1.f:-1.f)*sinf(angle));
            V n=p.in*cosf(angle)+p.along*(s*sinf(angle)*(k==0?1.f:-1.f));
            Plane leaf{start,axis,n};
            if(!k){
                leaf.bar(half*.5f,0,0,half,.064f,h,0x21413f);
                for(int j=0;j<5;j++)leaf.bar((j+.5f)*half/5,0,.032f,half/5-.009f,.083f,h-.064f,
                    mix(0x355755,0x54786d,noise(j,6)));
                for(float z:{.21f,1.83f})leaf.bar(.18f,-.062f,z,.35f,.036f,.061f,slate);
                leaf.bar(half-.11f,0,.94f,.084f,.235f,.119f,bronze);
                leaf.bar(half-.119f,0,.87f,.034f,.25f,.101f,umber);
            }else{
                for(float x:{.024f,half-.024f})leaf.bar(x,0,0,.047f,.072f,h,ivory);
                int divisions=f.upstairs?2:3;
                for(int i=0;i<=divisions;i++)leaf.bar(half*.5f,0,i*(h-.044f)/divisions,half,.07f,.041f,ivory);
                // Small oblique strokes of sky on the pane leave the view unobstructed.
                V r=axis*.016f;
                V q=leaf.point(.093f,0,.116f),b=leaf.point(.21f,0,.29f);
                panel(q,b,b+r,q+r,mix(0xffcb82,0xdfefea,day));
            }
        }
    }
    if(!gpu&&detailed(2))return;
    if(abs(cam.pos.x-X)>28||abs(cam.pos.y-Y)>28)return;
    for(int j=0;j<12;j++){
        float u=.911f+.071f*j,v=4.236f+.061f*sinf(j*3.1f),z=.263f;
        float h=.26f+.31f*noise(j,7)+.144f*sinf(9*t+j*2)+.113f*cosf(13*t+j*4);
        for(float s:{1.f,.56f}){
            V peak=pt(u+s*.069f*sinf(j*1.7f+7*t),v,z+h*s);
            face(pt(u-s*.086f,v+.038f*s,z),pt(u+s*.086f,v+.038f*s,z),peak,
                s==1?Color(410,90,17):Color(430,238,69));
        }
    }
}
}
