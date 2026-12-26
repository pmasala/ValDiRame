#pragma once
// Synthetic ridge and forest density in a 1536 by 1062 grid. Positive X points left.
namespace conca {
constexpr int W=1536,H=1062;
static bool active=false;
static float outline[W];
static uint8_t forest[H/4+1][W/4];
struct Station {float u,range,foot,ledge;};
// Distance to the crest from the valley origin, then the image rows at
// the base of the cliff and the main break in the strata.
static constexpr Station stations[]={
 {0,216,364,333},{48,219,358,325},{115,226,372,346},{252,254,380,358},
 {424,285,413,392},{530,295,364,325},{626,298,343,294},{661,301,341,216},
 {707,308,324,205},{756,314,349,224},{811,317,395,248},{863,322,421,233},
 {931,335,401,222},{996,344,373,244},{1036,342,397,229},{1116,328,375,242},
 {1170,328,329,246},{1224,323,330,247},{1321,308,322,258},{1390,285,335,277},
 {1444,269,304,258},{1536,234,303,272}};
inline float bearing(float x,float y){return 768-1260*x/(260+y);}
inline float row(float z,float y){return 358+1260*(92-z)/(260+y);}
inline float mask(float x,float y){
    if(!active||y<=125)return 0;
    float u=bearing(x,y);
    return smooth((y-125)/22)*smooth((834-abs(u-768))/66);
}
inline float woods(float x,float y,float z){
    float u=bearing(x,y),v=row(z,y);
    if(u<0||u>=W||v<0||v>=H)return 0;
    return forest[int(v/4)][int(u/4)]/255.f;
}
void sculpt(){
    if(!active)return;
    for(int y=126;y<=439;y++)for(int x=-446;x<=446;x++){
        float mix=mask(x,y);if(mix<.0001f)continue;
        float u=clamp(bearing(x,y),0.f,1534.999f);
        int k=1;while(stations[k].u<u)++k;
        auto& a=stations[k-1];auto& b=stations[k];
        float f=(u-a.u)/(b.u-a.u);f=f*(.78f+.22f*f*(3-2*f));
        float peak=lerp1(outline[int(u)],outline[int(u)+1],u-int(u));
        float front=lerp1(a.foot,b.foot,f),ledge=lerp1(a.ledge,b.ledge,f);
        float fold=valueNoise(u*.024f,10.32f)-.5f;
        float split=valueNoise(u*.067f,.59f)-.5f;
        float range=lerp1(a.range,b.range,f)+fold*12+split*3;
        float h=92+(358-peak)*(range+260)/1260;
        float level=0;
        if(y>=range){
            float delta=y-range;
            level=max(4.f,h-delta*(1.17f+.47f*valueNoise(.033f*x,.04f*y)));
        }else{
            float s=clamp((y-125)/(range-125),0.f,1.f);
            float onset=.58f+.069f*fold+.028f*split;
            float rim=.855f+.042f*fold;
            float foot=92+(358-front)*(385+onset*(range-125))/1260;
            float lip=92+(358-ledge)*(385+rim*(range-125))/1260;
            float base=valichi::at(x,125);
            float t=clamp(s/onset,0.f,1.f);
            level=lerp1(base,foot,t*(.34f+.66f*t));
            if(s>onset)level=lerp1(foot,lip,(s-onset)/(rim-onset));
            if(s>rim)level=lerp1(lip,h,(s-rim)/(1-rim));
            float F=valueNoise(.054f*x+.014f*y,.021f*y);
            float ledges=level*.126f+.028f*x+.27f*F;
            float v=ledges-floorf(ledges);
            float texture=4.4f*(F-.5f)+2.25f*(valueNoise(x*.156f,y*.087f)-.5f);
            texture+=.67f*(valueNoise(.58f*x,.52f*y)-.5f)+.69f*(smooth(2.1f*(v-.27f))-v);
            level+=texture*smooth(s*6)*smooth((1-s)*12);
            level=min(level,92+(358-peak)*(y+260)/1260);
        }
        // Keep the edge anchored on the existing village. Remove the
        // earlier peak under the replacement profile, never stack ridges.
        float& out=valichi::at(x,y);
        float r=hypotf(x,y);
        out=lerp1(out,lerp1(level,-18,smooth((r-411)/37)),mix);
    }
}
bool reserve(float x,float y){
    if(!active)return false;
    // A natural clearing frames the two summits from the footpath.
    if(y>137&&y<185&&abs(x+34+.3f*(y-143))<6+.38f*(y-137)+2*valueNoise(x*.16f,y*.21f))return true;
    for(auto p:{rame::Point{105,267},rame::Point{-110,286},rame::Point{238,193},
                rame::Point{-34,143},rame::Point{-61,228},rame::Point{-184,328},rame::Point{20,-231}})
        if(sq(p.x-x)+sq(p.y-y)<25)return true;
    return false;
}
}

namespace conca {
// Populate the full survey atlas only for software rendering.
static Pixel* atlas=nullptr;
inline Color sample(float x,float y){
    x=clamp(x-.5f,0.f,W-1.001f);
    y=clamp(y-.5f,0.f,H-1.001f);
    const Pixel* a=atlas+int(y)*W+int(x);
    return mix(mix(unpack(a[0]),unpack(a[1]),x-int(x)),
               mix(unpack(a[W]),unpack(a[W+1]),x-int(x)),y-int(y));
}
Color pigment(V p,float d,float side,Color base){
    if(!active||!atlas)return base;
    float u=bearing(p.x,p.y),v=row(p.z,p.y);
    float weight=smooth(min(u,W-u)/38)*(1-smooth((v-588)/74));
    weight*=smooth((side+.26f)/.5f)*smooth((p.y-125)/32)*(.18f+.74f*smooth((d-28)/116));
    if(weight<=0)return base;
    Color light=mix({.28f,.39f,.61f},{1.04f,1.02f,1.03f},day)*mix({1,1,1},{1.19f,.78f,.54f},gold);
    return mix(base,sample(u,v)*light*(1-.26f*sky.cover),weight);
}
// At fixed bearing, intersect each depth slice of the height field with
// a screen column. Nearest visible span wins. No WebGL or screen image.
Pixel* vista(int w,int h,float cx,float cy,float zoom,float slide,float advance,float rise,int whole){
    if(!atlas||w<1||h<1||w>MaxPixels/h)return nullptr;
    float fit=zoom*(whole?min(float(w)/W,float(h)/H):max(float(w)/W,float(h)/H));
    int low=max(0,int(ceilf(h*.5f-cy*fit-.5f))),high=min(h,int(ceilf(h*.5f+(H-cy)*fit-.5f)));
    if(whole)fill(pixels,pixels+w*h,0xff1f180e);
    for(int i=0;i<w;i++){
        float u=cx+(i+.5f-w*.5f)/fit;
        if(u<0||u>=W)continue;
        float rate=(768-u)/1260;
        int bottom=high;
        float prev=0,prevV=0,prevU=0;
        for(int y=-134;y<=398;y+=2){
            float x=slide+rate*(y+260-advance);
            if(abs(x)>446)break;
            int k=int(floorf(x));
            float z=lerp1(valichi::at(k,y),valichi::at(k+1,y),x-k);
            if(y<125)z=min(16.f,z);
            float screen=h*.5f+(358+1260*(92+rise-z)/(y+260-advance)-cy)*fit;
            float v=row(z,y),s=bearing(x,y);
            if(y>-134&&screen<prev&&screen<bottom-.5f){
                int first=max(low,int(ceilf(screen-.5f)));
                for(int j=first;j<bottom;j++){
                    float a=sat((j+.5f-screen)/(prev-screen));
                    pixels[j*w+i]=sample(lerp1(s,prevU,a),lerp1(v,prevV,a)).pack();
                }
                bottom=first;
                if(bottom==low)break;
            }
            prev=screen;prevV=v;prevU=s;
        }
        Color zenith=mix({73,129,208},{129,181,242},u/W);
        for(int j=low;j<bottom;j++){
            float v=cy+(j+.5f-h*.5f)/fit;
            pixels[j*w+i]=mix(zenith,{188,213,235},sat(v/394)).pack();
        }
    }
    return pixels;
}
}
