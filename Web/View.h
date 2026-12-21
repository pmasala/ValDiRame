#pragma once
#include "Actors.h"
#include "Bridge.h"
namespace valley {
void water(const rame::Ford& world){
    const int first=max(0,int(cam.horizon)+1);
    Color blue=mix(0x102336,0x457283,day);
    for(int y=first;y<height;y++){
        float q=((y-height*.5f)*cam.up.z/cam.focal-cam.forward.z)/cam.pos.z;
        if(q<.005f)continue;
        float d=1.f/q;
        float ripple=sinf(1.47f*d-t*2.7f)+.6f*cosf(5.47f*d+t*2.36f)+.21f*sinf(d*15+t*2);
        float spec=sat(1.f-abs(ripple)*.7f);
        float pressure=gust(cam.pos.x+cam.forward.x*d,cam.pos.y+cam.forward.y*d,1.05f);
        ripple*=.31f+.46f*abs(pressure);
        int ry=clamp(int(2*cam.horizon-y+ripple*5),0,height-1);
        for(int x=0;x<width;x++){
            int i=y*width+x;
            if(q<=depth[i])continue;
            float lateral=(x-width*.5f)/cam.focal;
            float wx=cam.pos.x+(cam.forward.x+cam.right.x*lateral+cam.up.x*((height*.5f-y)/cam.focal))*d;
            float wy=cam.pos.y+(cam.forward.y+cam.right.y*lateral+cam.up.y*((height*.5f-y)/cam.focal))*d;
            if(abs(wx)>125||abs(wy)>48)continue;
            float grain=noise((x+int(sky.travel))>>4,y);
            float wave=ripple+.63f*(grain-.5f);
            int rx=clamp(x+int(5*wave),0,width-1);
            int row=clamp(ry+int((grain-.5f)*9),0,height-1);
            Color reflection=unpack(pixels[row*width+rx]);
            float dist=abs(x-disc.x+wave*width*.041f)/width;
            float zenith=disc.q>0 ? sat(1-dist*5.9f):0;
            Color c=mix(blue,reflection,.37f+.28f*sat(d*.04f)+.044f*wave);
            if(depth[i]>0)c=mix(c,unpack(pixels[i]),.35f*sat(1-abs(q/depth[i]-1)*4));
            c=mix(c,0xec8862,zenith*zenith*gold*.63f);
            if(disc.q>0 && dist<.002f+.007f*(spec+.4f*grain))c=mix(c,0xffc28e,(.29f+.32f*spec)*gold);
            if(sky.rain>.01f&&noise(x>>2,y+int(t*16))>.984f)c=mix(c,0xb5cdd1,sky.rain*.46f);
            c=c+Color(8,10,12)*(wave*.65f*day);
            if(grain>.96f && spec>.74f)c=c+Color(42,45,36)*day;
            pixels[i]=c.pack();depth[i]=q;
        }
    }
}
void fish(const rame::Ford& world){
    for(int k=0;k<23;++k){
        // A loose shoal follows the bends of the stream. Each fish reacts
        // locally, turns with the current and sweeps its tail independently.
        float phase=noise(k,6)*TwoPi,beat=t*(.44f+.35f*noise(k,1))+phase;
        float x=-7.f+40*noise(k,2)+2.4f*sinf(beat);
        float lateral=2.85f*sinf(phase*3.1f+t*.32f);
        float y=float(rame::river(x))+lateral;
        for(auto& actor:world.bodies){
            float d=hypotf(actor.xy.x-x,actor.xy.y-y);
            y+=(actor.xy.y>y?-1:1)*1.6f*sat(1-d/3);
        }
        float dir=atan2f(.51f*cosf(phase*3.1f+t*.32f)+.23f*cosf(beat),cosf(beat));
        Rig body({x,y,.013f},dir);
        auto point=[&](float a,float b){return body.pos(a,b,0);};
        float tail=.055f*sinf(phase+9*t);
        Color scale=lit(mix(0x27434a,0x457174,noise(k,7)));
        quad(point(.19f,0),point(.035f,.055f),point(-.142f,tail*.31f),point(.035f,-.055f),scale);
        tri(point(-.105f,tail*.24f),point(-.212f,tail+.046f),point(-.212f,tail-.046f),scale*.88f);
    }
    if(gpu)return;
    for(auto& ring:world.ripples)if(ring.age<1){
        float r=.12f+1.22f*ring.age;
        auto atRadius=[&](int i,float w){float a=TwoPi*i/36;return V{float(ring.xy.x)+w*cosf(a),float(ring.xy.y)+w*sinf(a),.024f};};
        for(int i=0;i<36;i++){
            float big=r+.056f*(1.f-ring.age);
            if((i%8)==0)continue;
            quad(atRadius(i,r),atRadius(i,big),atRadius(i+1,big),atRadius(i+1,r),lit(mix(0xffefd0,0x95afb2,ring.age)));
        }
    }
}
// Soft lamps for the fallback path. The depth test keeps their glow off
// foreground objects and the projected radius follows each actual window.
void lamplight(){
    if(day>.96f)return;
    for(int k=0;k<8;k++){
        V h=cottage(k);
        if(dot(h-cam.pos,cam.forward)<1.f)continue;
        auto glow=[&](V at){
            S s=cam.project(at);
            if(s.q<=0||s.q>.65f)return;
            float radius=min(145.f,s.q*cam.focal*1.52f);
            if(radius<1||s.x<-radius||s.x>width+radius||s.y<-radius||s.y>height+radius)return;
            int x0=max(0,int(s.x-radius)),x1=min(width,int(s.x+radius)+1);
            int y0=max(0,int(s.y-radius)),y1=min(height,int(s.y+radius)+1);
            for(int y=y0;y<y1;y++)for(int x=x0;x<x1;x++){
                int i=y*width+x;
                if(depth[i]>s.q*(1+1.4f*s.q))continue;
                float f=1-(sq(x-s.x)+sq(y-s.y))/sq(radius);
                if(f>0)pixels[i]=(unpack(pixels[i])+Color(85,39,12)*(sq(f)*(1-day))).pack();
            }
        };
        for(float sign:{-1.f,1.f})for(float v:{-1.18f,1.18f}){
            if((cam.pos.x-h.x)*sign>2.31f)glow(h+V{sign*2.35f,v,1.5f});
            if((cam.pos.y-h.y)*sign>2.01f)glow(h+V{v,sign*2.05f,1.5f});
        }
    }
}

V focus;
float pairDistance=0,petTurn=0,petView=0;
bool firstFrame=true;
void render(const rame::Ford& sim,int w,int h,float yaw,float pitch,float distance,float dt){
    width=w;height=h;
    t=sim.seconds;clockHour=sim.hour;
    wind=t*2.4f+.42f*sinf(t*.59f);
    int current=sim.current;
    auto active=sim.bodies[current].xy;
    V target{float(active.x),float(active.y),max(.36f,float(sim.feet(current))+(current?.81f:1.04f))};
    const float easeTime=1-expf(-dt*12.5f);
    // Bias framing towards a nearby moving companion. Never pull the camera
    // halfway across the map on a distant recall or move a saved viewpoint.
    const auto offset=sim.bodies[1-current].xy-active;
    float gap=offset.length();
    float nearby=smooth((gap-1.7f)/2.6f)*(1-smooth((gap-6.5f)/4));
    float assist=1-expf(-dt*3.6f);
    if(partner.pet>0&&petView<.01f){
        float axis=atan2f(offset.y,offset.x)-yaw;
        petTurn=atan2f(cosf(axis),abs(sinf(axis)))*(sinf(axis)>0?-1.f:1.f);
    }
    petView=lerp1(petView,partner.pet>0?1.f:0.f,assist);
    float weight=lerp1(.37f*nearby,.46f,petView);
    target=target+V{float(offset.x),float(offset.y),0}*weight;
    if(!current&&partner.shake)target.z-=.18f*sinf(Pi*partner.shake/1.05f);
    pairDistance=lerp1(pairDistance,min(4.5f,gap*.56f)*nearby,assist);
    distance+=pairDistance;
    yaw+=petTurn*petView;
    focus=firstFrame?target:focus+(target-focus)*easeTime;
    V eye=focus-V{cosf(yaw)*cosf(pitch),sinf(yaw)*cosf(pitch),sinf(pitch)}*distance;
    eye.z=max(eye.z,max(.55f,ground(eye.x,eye.y)+.65f));
    float focal=max(w*.724f,h*.99f);
    // A wide, off-centre composition transitions continuously into pursuit.
    const float wide=smooth((distance-15.f)/10.f)*smooth((float(w)/h-.64f)/.77f)*(1-petView);
    eye=eye+V{sinf(yaw),-cosf(yaw),0}*(distance*.093f*wide);
    if(bridgeView){
        // Widen the view across the pool without moving either actor.
        eye=eye-V{cosf(yaw),sinf(yaw),0}*(11.f*wide);
        eye.z=lerp1(eye.z,2.24f,wide);
        pitch-=.064f*wide;
        yaw-=.058f*wide;
    }
    camDistance=distance;
    cam.setup(w,h,eye,yaw,pitch+.224f*wide,focal);
    if(!gpu)memset(depth,0,width*height*sizeof(float));
    atmosphere();
    if(gpu){mountains();mountainEnd=vertices;}
    village();
    if(!gpu){
        footbridge();
        // Resolve foreground depth before spending time on the painted sky.
        forest(sim);terrain();mountains();paintSky();water(sim);
    }
    fish(sim);wildlife(sim);
    for(int i=0;i<2;++i){
        auto& body=sim.bodies[i];
        Rig r({float(body.xy.x),float(body.xy.y),float(sim.feet(i))},heading[i]);
        if(i==0)traveller(r,body.stride,moveAmount[i],partner.swim[i]);
        else bernard(r,body.stride,moveAmount[i],partner.swim[i]);
    }
    if(!gpu){
        lamplight();
        for(int i=0;i<int(2200*sky.rain);i++){
            auto wrap=[](float u,float v){return u-v*floorf(u/v+.5f);};
            V rel{wrap(28*noise(i,5)+.09f*sky.travel-eye.x,28),
                  wrap(28*noise(i,7)+.31f*sky.travel-eye.y,28),
                  wrap(14*noise(i,9)-(8+noise(i,5)*4)*t-eye.z,14)};
            V p=eye+rel;
            S a=cam.project(p),b=cam.project(p+V{-.034f*sky.flow,-.12f*sky.flow,.19f});
            if(a.q<0||a.q>.6f||b.q<0)continue;
            int len=max(1,int(a.y-b.y));
            for(int j=0;j<len;j++){
                float s=float(j)/len;
                int x=int(lerp1(a.x,b.x,s)),y=int(a.y-j);
                if(x<0||x>=w||y<0||y>=h)continue;
                int idx=y*w+x;
                if(depth[idx]<a.q)pixels[idx]=mix(unpack(pixels[idx]),0xacbdc4,(1-s)*(.12f+.21f*day)).pack();
            }
        }
    }
    firstFrame=false;
    for(int k=0;k<260;k++){
        if(noise(k,12)<sky.rain*.98f)continue;
        float x=noise(k,9)*53-24+sinf(t*.32f+k),y=noise(k,5)*48-23+sky.travel*.066f;
        y-=48*floorf((y+23)/48);
        V pos{x,y,1.3f+noise(k,17)*4+.41f*sinf(t*1.1f+k)};
        S p=cam.project(pos);
        if(p.q>0 && p.q<.4f){
            float size=(.78f+sat(14*p.q))*(.7f+.25f*cosf(k*17+t*1.7f));
            if(gpu){
                float extent=size/(cam.focal*p.q);
                V r=cam.right*extent,u=cam.up*(extent*.85f);
                quad(pos-r,pos+u,pos+r,pos-u,Color(0xffde8a)*(.68f+.28f*cosf(k*17+t*1.7f)));
            }else speck(p,size,Color(0xffde8a).pack());
        }
    }
}
}

API(prepare) void prepare(){valley::prepareRings();valley::prepare();buildPaths();}
API(texture) unsigned char* texture(int n){
    if(n<0||n>=10)return nullptr;
    return reinterpret_cast<unsigned char*>(valley::brushes[n]);
}
API(frame) unsigned char* frame(int w,int h,float yaw,float pitch,float distance,float dt){
    if(w<1||h<1||w>2048||h>2048||w*h>valley::MaxPixels)return nullptr;
    valley::render(world,w,h,yaw,pitch,distance,dt);
    return reinterpret_cast<unsigned char*>(valley::pixels);
}

// All pointers are byte offsets into the reactor's fixed linear memory.
API(groundBuffer) valley::Land* groundBuffer(){return &valley::land[0][0];}
API(plants) valley::Plant* plants(int low){return low?valley::patch:valley::wood;}
API(plantCount) int plantCount(int low){return low?valley::tufts:valley::trees;}
API(triangles) valley::Vertex* triangles(){return valley::mesh;}
API(ridgeCount) int ridgeCount(){return valley::mountainEnd;}
// Upload the static garden once, before the first dynamic frame.
API(gardenMesh) int gardenMesh(){
    using namespace valley;
    vertices=0;overflow=false;gpu=true;
    footbridge();
    gpu=false;
    return overflow?0:vertices;
}
API(sceneData) float* sceneData(){
    using namespace valley;
    const auto& c=cam;
    static float data[24];
    V values[]={c.pos,c.forward,c.right,c.up,sun,{day,gold,t},
                {tint.r,tint.g,tint.b},{haze.r/255,haze.g/255,haze.b/255}};
    memcpy(data,values,sizeof(values));
    return data;
}
API(gpuFrame) int gpuFrame(int w,int h,float yaw,float pitch,float distance,float dt){
    using namespace valley;
    if(w<1||h<1||w>4096||h>4096)return 0;
    vertices=0;overflow=false;gpu=true;
    render(world,w,h,yaw,pitch,distance,dt);
    gpu=false;
    return overflow?0:vertices;
}
API(preset) void preset(int view){
    reset();
    valley::bridgeView=false;
    switch(view){
        case 1:
            world.bodies[1].yaw=-.46;
            break;
        case 2:
            world.bodies[0]={{-34,-44},.04};
            world.bodies[1]={{-33.5,-42.6},-.21};
            world.hour=8.65;
            break;
        case 3:
            world.bodies[0]={{0,.4},-.64};
            world.bodies[1]={{1.3,1.15},-.7};
            world.ripples[0]={world.bodies[0].xy,.35};
            world.ripples[1]={world.bodies[1].xy,.18};
            world.nextRing=2;
            world.hour=15.8;
            break;
        case 5:
            valley::bridgeView=true;
            world.bodies[0]={{-48.58,-3.3},1.57};
            world.bodies[1]={{-49.61,-2.05},1.37};
            world.hour=15.45;
            break;
        case 6:
            world.bodies[0]={{-17,14.4},0};
            world.bodies[1]={{-16.5,13.1},0};
            world.hour=16.75;
            valley::sky.direction=2;
            valley::sky.flow=0;
            break;
        case 7:
            world.bodies[0]={{-48.51,-12.1},1.57};
            world.bodies[1]={{-49.62,-11.67},1.52};
            world.hour=15.45;
            break;
        case 4:
            world.bodies[0]={{30.5,21},.08};
            world.bodies[1]={{31,22.4},.25};
            world.hour=21.4;
            break;
    }
    valley::firstFrame=true;
    valley::pairDistance=valley::petTurn=valley::petView=0;
    for(int i=0;i<2;++i){
        valley::heading[i]=world.bodies[i].yaw;
        valley::moveAmount[i]=0;
    }
}
