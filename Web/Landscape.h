#pragma once
#include "Raster.h"

namespace valley {
float ground(float x,float y){return float(rame::terrain({x,y}));}
float edge(float x,float y){return float(rame::bank({x,y}));}
V at(float x,float y){return {x,y,ground(x,y)};}

float valueNoise(float x,float y){
    int i=int(floorf(x)),j=int(floorf(y));
    float a=smooth(x-i),b=smooth(y-j);
    return lerp1(lerp1(noise(i,j),noise(i+1,j),a),lerp1(noise(i,j+1),noise(i+1,j+1),a),b);
}
uint8_t clouds[256][512];
struct Land {V p; Color col; S s;};
Land land[251][251];
struct Plant {V p; float h,w,g; int kind;};
Plant wood[860],patch[7900]; int trees=0,tufts=0;
static_assert(sizeof(Land)==36 && sizeof(Plant)==28);
constexpr int Segments=360;
V ridge[4][Segments][4];
void prepare(){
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
        land[i][j]={p,c*(.94f+rnd()*.12f),{}};
    }
    const auto plantSeed=seed;
    for(int layer=0;layer<4;layer++){
        float r=390-76*layer;
        for(int i=0;i<Segments;i++){
            float a=TwoPi*i/Segments;
            float peak=.42f+.18f*sinf(9*a+layer*7)+.18f*cosf(5*a+layer*2)+.18f*sinf(16*a)+.11f*rnd();
            float gap=.26f+.74f*smooth(fabsf(sinf((a+.076f)*.5f))/.112f);
            float h=r*(peak*.43f+.056f)*gap*(1-.17f*layer);
            // Glacial spires frame a low notch slightly west of the setting sun.
            float theta=atan2f(sinf(a),cosf(a));
            auto spire=[&](float axis,float span){
                return powf(sat(1.f-abs(theta-axis)/span),.60f);
            };
            if(layer==1){
                h+=r*(.086f*spire(-.32f,.136f)+.115f*spire(-.44f,.039f)
                    +.174f*spire(.106f,.092f)+.134f*spire(.003f,.048f));
            }
            if(layer==2)h+=r*.145f*spire(.38f,.25f);
            if(layer==3)h*=.48f;
            // Each massif has an independent silhouette. Leave one thin
            // cleft open to the light, with warmer foothills receding into it.
            if(abs(theta+.063f)<.72f){
                float a0=theta+.063f;
                float high=0.f;
                if(layer==0)high=.24f*spire(.058f,.18f)+.46f*spire(-.156f,.138f)+.26f*spire(.29f,.19f);
                if(layer==1)high=.45f*spire(-.246f,.232f)+.14f*spire(-.35f,.078f)+.56f*spire(.09f,.116f)+.27f*spire(.263f,.16f);
                if(layer==2)high=.18f*spire(-.34f,.23f)+.37f*spire(.25f,.31f)+.21f*spire(.009f,.041f);
                if(layer==3)high=.15f*spire(-.41f,.34f)+.26f*spire(.35f,.29f);
                float notch=smooth((abs(a0)-.014f)/(.059f+.015f*layer));
                if(layer==0)notch=.061f+.939f*smooth((abs(a0)-.026f)/.081f);
                if(layer==2)high+=.315f*spire(.038f,.032f);
                if(layer==1)notch=smooth((abs(a0)-.001f)/.039f);
                float shoulder=(.031f+.032f*noise(i,layer)+high)*notch;
                h=lerp1(r*(.014f+shoulder),h,smooth((abs(a0)-.48f)/.24f));
            }
            for(int j=0;j<4;++j){
                float radius=r-(3-j)*(r*.073f)*(1.12f+.21f*rnd());
                float k=a+.012f*rnd()+.026f*(j-2)*sinf(a*6);
                if(abs(theta+.063f)<.53f)
                    k=a+.004f*rnd()+(j-2)*.012f*sinf(a*13+layer)+.018f*layer*smooth((theta+.04f)*12);
                ridge[layer][i][j]={radius*cosf(k),radius*sinf(k),j? h*(j-.2f*rnd())/3:-8};
            }
        }
    }
    // Keep established collision positions independently of ridge geometry.
    seed=plantSeed;
    constexpr int legacyRidgeDraws=4*180*13;
    for(int k=0;k<legacyRidgeDraws;k++)rnd();
    auto trunk=[](float x,float y,float h,int kind,float g){
        wood[trees++]={at(x,y),h,kind==3?.47f:1.04f,g,kind};
    };
    for(int i=0;i<920&&trees<800;i++){
        float x=rnd()*244-122,y=rnd()*244-122;
        if(edge(x,y)<3 || (x>-25 && x<38 && abs(y)<23) || (x>30&&x<70&&y>5&&y<34))continue;
        float h=4+rnd()*14;
        int kind=(abs(y)>44||x>56||rnd()<.15f)?3:int(rnd()*3);
        trunk(x,y,h,kind,.74f+rnd()*.47f);
    }
    trunk(-4,-8.6f,10,1,1);
    trunk(-8,14.4f,11.4f,0,.74f);
    trunk(-6,16.3f,14.5f,1,.75f);
    trunk(-8,-9.6f,19,0,.72f);
    trunk(-1,-12,16,2,.75f);
    trunk(8,-7,7,2,1.14f);
    trunk(3,-8,13,1,.93f);
    trunk(18,13.7f,9,2,1);
    trunk(25,-12,11,0,1.05f);
    trunk(6,17,14.5f,0,.8f);
    for(int i=0;i<trees;++i){
        auto& b=wood[i];
        if(b.p.x==-8&&b.p.y>14){b.w=.55f;b.h*=1.48f;}
        if(b.p.x==-6&&b.p.y>16){b.w=.71f;b.h*=1.39f;}
        if(b.p.x==-8&&b.p.y<0){b.w=.70f;b.h*=1.19f;}
    }
    for(int i=0;i<8000&&tufts<5300;i++){
        float x=rnd()*244-122,y=rnd()*244-122;
        if(i<1950){x=rnd()*46-24;y=rnd()*40-16;}
        float d=edge(x,y);
        if(d<.38f || (x>4 && abs(y-22-2*sinf(x*.16f))<1.28f))continue;
        bool bush=rnd()<.16f && d>2 && (x<-16||x>7||abs(y)>13);
        float h=bush ?.63f+rnd()*1.32f:.16f+rnd()*.36f;
        float size=bush?(.76f+.22f*valueNoise(x*.34f,y*.37f)):(.69f+.45f*valueNoise(x*.58f,y*.57f));
        if(bush&&x<-15&&y>2&&y<14)size*=.61f;
        patch[tufts++]={at(x,y),h*size,bush?2.08f:2.9f,.74f+.43f*rnd(),bush?4+int(rnd()*2):6+int(rnd()*4)};
    }
    // Smaller wild grass at the edge of the wood, shared by both renderers.
    for(int i=0;i<3200&&tufts<7900;i++){
        float x=-35+(rnd()-.5f)*61,y=-45+(rnd()-.5f)*50;
        if(edge(x,y)<.4f)continue;
        patch[tufts++]={at(x,y),.16f+.33f*rnd(),2.6f,.68f+.29f*rnd(),6+int(3.13f*rnd())};
    }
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
        float u=(cam.horizon-y)/cam.focal;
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
                float light=smooth((broken+.22f*sunlit-.45f)*2.8f);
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
void paintGround(S a,S b,S c,Color ca,Color cb,Color cc){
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
            Color left=mix(ca,cc,m),right=mix(cu,cv,n);
            if(l>r){swap(l,r);swap(q,z);swap(left,right);}
            int x0=max(0,int(ceilf(l-.5f))),x1=min(width,int(ceilf(r-.5f)));
            if(x1<=x0||r<=l)continue;
            const float span=1.f/(r-l),step=(z-q)*span;
            q+=(x0+.5f-l)*step;
            for(int x=x0;x<x1;x++,q+=step){
                int i=y*width+x;
                if(q<=depth[i])continue;
                Color brush=mix(left,right,(x+.5f-l)*span);
                float fleck=noise((x+y/2)>>3,(y+x/9)>>2);
                pixels[i]=(brush*(.961f+fleck*.078f)).pack();
                depth[i]=q;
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
        Color col=lit(a.col*(1-shadeMap[i][j]),1/a.s.q);
        if(a.s.q>.042f){
            float d0=1/a.s.q;
            auto shade=[&](Land& pos){
                float v=sat((24-d0)*.20f);
                return mix(col,lit(pos.col*(1-shadeMap[int(pos.p.x)+125][int(pos.p.y)+125]),d0),v);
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
void forest(const rame::Ford& world){
    // Front-to-back coarse buckets keep hidden foliage out of the hot loop.
    int first[32],link[860];
    fill_n(first,32,-1);
    for(int i=0;i<trees;i++){
        auto& b=wood[i];float d=dot(b.p-cam.pos,cam.forward);
        if(d<1.7f||abs(dot(b.p-cam.pos,cam.right))>d*.90f+b.h)continue;
        int cell=min(31,int(d*.25f));link[i]=first[cell];first[cell]=i;
    }
    for(int top:first)for(int i=top;i>=0;i=link[i]){
        auto& p=wood[i];float d=dot(p.p-cam.pos,cam.forward);
        if(d<1.7f)continue;
        if(d<max(10.f,camDistance)&&abs(dot(p.p-cam.pos,cam.right))<p.h*(d<9?.62f:.16f))continue;
        foliage(p.p+V{0,0,-.17f},p.h,p.w,p.kind,p.g,gust(p.p.x,p.p.y,1.77f)*cam.focal*.015f*p.h/d,i&1);
    }
    for(int i=0;i<tufts;i++){
        auto& b=patch[i];
        float d=dot(b.p-cam.pos,cam.forward);
        if(d<1.25f||d>(b.kind<6?80:34))continue;
        if(abs(dot(b.p-cam.pos,cam.right))>d*.85f+b.h*2)continue;
        float h=b.h,shift=0;
        for(auto& body:world.bodies){
            float dx=b.p.x-body.xy.x,dy=b.p.y-body.xy.y;
            float push=sat(1-dx*dx-dy*dy);
            h*=1-.56f*push;shift+=.24f*push*(dy>0?1:-1);
        }
        float wave=gust(b.p.x,b.p.y)*(.96f+.38f*sinf(wind-.53f*b.p.y+.19f*b.p.x))*(.96f*cam.right.y+.28f*cam.right.x);
        foliage(b.p+V{0,0,-.045f},h,b.w,b.kind,b.g,cam.focal/d*(shift+wave*h*.39f),i&1);
    }
}
}
