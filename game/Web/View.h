#pragma once
#include "Actors.h"
#include "Bridge.h"
#include "House/Rooms.h"
#include "Borgo/Draw.h"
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
            if(abs(wx)>138||abs(wy)>48)continue;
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
float hello=0,helloAngle=0;
float playView=0,playDistance=3,playHeight=0,playBias=0;
float pairDistance=0,petTurn=0,petView=0;
bool firstFrame=true;
float fieldLens=0,effectiveLens=0;
// A stationary software camera can retain opaque scenery. Always draw
// companions, raindrops and wildlife at the current simulation time.
float roomPorch=0;
#include "Scena.h"
void actors(const rame::Ford& sim,int current,float porch,V eye){
    int w=width,h=height;
    fish(sim);wildlife(sim);
    if(!legacyMesh()&&cam.intersects({-8.5f,1.9f,.19f},{4,3,1})&&hypotf(eye.x+8.5f,eye.y-2)<24){
        for(int i=0;i<94;i++){
            float a=2.4f*i,x=-8.75f+3.1f*cosf(a)*sqrtf(i*.0104f),y=1.84f+2.55f*sinf(a)*sqrtf(i*.0105f);
            float s=.014f+.046f*noise(i,23);
            if(i%11==0)s*=2;
            V p=surfaceMark(x,y);
            if(p.z>-.035f)Rig(p,a).ball(i%4==0?0xc6b392:i%3?0x756955:0x9e8e7c,{0,0,.014f},{s,.71f*s,.48f*s},.087f,6);
        }
    }
    troupe::watch={float(sim.bodies[1].xy.x),float(sim.bodies[1].xy.y),float(sim.feet(1))+.29f*(trail::chosenDog==0?trail::MirtillaScale:1.f)};
    if(!stageActors(sim)){
    alongTrail();
    const auto& bet=trail::alba;
    if(bet.joined&&hypotf(eye.x-bet.xy.x,eye.y-bet.xy.y)>.52f)troupe::person(Rig({float(bet.xy.x),float(bet.xy.y),float(bet.z)},bet.yaw),true,bet.stride,bet.move,bet.swim);
    for(int i=0;i<2;++i){
        auto& body=sim.bodies[i];
        if(i!=current&& (hypotf(eye.x-body.xy.x,eye.y-body.xy.y)<(i?.66f:.43f)&&
            abs(eye.z-sim.feet(i))<1.96f))continue;
        Rig r({float(body.xy.x),float(body.xy.y),float(sim.feet(i))},heading[i]);
        if(i==0)troupe::person(r,false,body.stride,moveAmount[i],partner.swim[i]);
        else if(trail::chosenDog==0)troupe::poodle(r,body.stride,moveAmount[i],partner.swim[i]);
        else dogModel(r,body.stride,moveAmount[i],partner.swim[i]);
    }
    }
    drawToy();
    if(!gpu){
        lamplight();
        for(int i=0;i<int(2200*sky.rain);i++){
            auto wrap=[](float u,float v){return u-v*floorf(u/v+.5f);};
            V rel{wrap(28*noise(i,5)+.09f*sky.travel-eye.x,28),
                  wrap(28*noise(i,7)+.31f*sky.travel-eye.y,28),
                  wrap(14*noise(i,9)-(8+noise(i,5)*4)*t-eye.z,14)};
            bool snow=noise(i,37)<smooth((eye.z-56.f)/39.f);
            if(snow)rel.z=wrap(14*noise(i,9)-(1+noise(i,5)*1.23f)*t-eye.z,14);
            V p=eye+rel;
            if((casa::inside({p.x,p.y})&&p.z<8.5f)||(borgo::inside({p.x,p.y})&&p.z<11))continue;
            S a=cam.project(p),b=cam.project(p+V{-.034f*sky.flow,-.12f*sky.flow,.19f});
            if(a.q<0||a.q>.6f||b.q<0)continue;
            if(snow){
                int r=clamp(int(cam.focal*.014f*a.q),1,4);
                for(int u=-r;u<=r;u++)for(int v=-r;v<=r;v++){
                    int x=int(a.x)+u,y=int(a.y)+v;
                    if(x<0||x>=w||y<0||y>=h||u*u+v*v>r*r)continue;
                    int idx=y*w+x;
                    if(depth[idx]<a.q)pixels[idx]=mix(unpack(pixels[idx]),0xedf5ff,(.39f+.47f*day)*(1-.55f*(u*u+v*v)/(r*r))).pack();
                }
                continue;
            }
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
#include "Camera.h"
void render(const rame::Ford& sim,int w,int h,float yaw,float pitch,float distance,float dt){
    borgo::state.pitch=pitch;
    width=w;height=h;
    t=sim.seconds;clockHour=sim.hour;
    wind=t*2.4f+.42f*sinf(t*.59f);
    int current=sim.current;
    auto active=sim.bodies[current].xy;
    V target{float(active.x),float(active.y),max(.36f,float(sim.feet(current))+(current?.81f*trail::dogShape().scale:1.04f))};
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
    // A close pair can span the whole narrow frame even when its metre gap
    // falls below the usual group threshold. Bias by the transverse span,
    // before collision resolution and the authored invitation blend.
    if(scene.chapter==4&&!scene.film&&!manualLens&&!closeShot&&fieldLens<.01f){
        float lateral=abs(float(offset.x)*sinf(yaw)-float(offset.y)*cosf(yaw));
        float tall=smooth((1.05f-float(w)/h)/.41f);
        float pair=tall*smooth((lateral-.55f)/.87f)*(1-smooth((gap-3.7f)/1.8f))*(1-petView);
        weight=lerp1(weight,.50f,pair);
        distance+=pair*clamp((lateral+.63f)*h/w*1.35f-distance,0.f,1.92f);
    }
    auto q=casa::local(active);
    float porch=smooth((q.y+5.25f)/3.62f)*smooth((4.92f-abs(float(q.x)))/.89f)*smooth((6.4f-q.y)/1.1f);
    if(!casa::inside(active)&&!(abs(q.x)<1.07&&q.y<=0))porch=0;
    porch=max(porch,float(borgo::approach(active)));
    float nearHouse=smooth((q.y+9.f)/5.f)*smooth((7.5f-abs(float(q.x)))/2.f)*smooth((9.f-q.y)/2.f);
    nearHouse=max(nearHouse,porch);
    target=target+V{float(offset.x),float(offset.y),0}*(weight*(1-nearHouse));
    target.z+=porch*(current?.045f:-.115f);
    if(!current)target.z-=petView*.60f*(1-trail::dogShape().scale);
    if(current)distance*=1-.56f*(1-trail::dogShape().scale)*(1-smooth((distance-9)/6));
    if(!current&&partner.shake)target.z-=.18f*sinf(Pi*partner.shake/1.05f);
    pairDistance=lerp1(pairDistance,min(4.5f,gap*.56f)*nearby,assist);
    distance+=pairDistance;
    yaw+=petTurn*petView*(1-porch);
    distance=lerp1(distance,current?2.16f:3.18f,porch);
    pitch=lerp1(pitch,clamp(pitch,-.245f,.09f),porch);
    // Keep the roof line visible from the path, without cropping low figures.
    // Fade back into the usual framing on approaching a doorway.
    float townWeight=0.f;
    for(int id=7;id<borgo::M;id++){
        const auto& home=borgo::houses[id];
        float extent=max(abs(float(active.x-home.x)),abs(float(active.y-home.y)));
        townWeight=max(townWeight,smooth((24.f-extent)*.1f));
    }
    target.z+=townWeight*(1-porch)*smooth((distance-4.f)/4.f)*(1-fieldLens)*(1-petView)*1.12f;
    auto& game=partner.game;
    using F=trail::Fetch;
    float blend=1-expf(-dt*5.2f);
    playView=lerp1(playView,game.phase?1.f:0.f,blend);
    if(playView>.001f){
        float k=trail::dogShape().scale;
        float show=game.phase==F::Pursue?1.f-smooth((game.clock-.47f)/.62f):0.f;
        if(game.phase==F::Swing)show=smooth(game.age/.47f);
        float running=game.phase==F::Carry?1.f:0.f;
        bool start=game.phase<=F::Swing;
        float close=start?1.83f+1.23f*k:1.04f+1.94f*k;
        float side=game.phase==F::Pursue?.69f*show:running?-.29f:start?-.43f:game.phase==F::Chew?-.39f:.24f;
        playBias=lerp1(playBias,side,blend);
        playDistance=lerp1(playDistance,close+3.26f*show+running*.87f,blend);
        playHeight=lerp1(playHeight,(start?.85f:.62f)*k+show*.95f+(start?.36f:0.f),blend);
        auto dog=sim.bodies[1].xy+trail::forward(game.yaw)*playBias+partner.speed[1]*.082;
        V aim{float(dog.x),float(dog.y),float(sim.feet(1))+playHeight};
        target=target+(aim-target)*playView;
        distance=lerp1(distance,playDistance*clamp(h*1.12f/w,1.f,1.79f),playView);
        yaw-=1.29f*playView;
        pitch=lerp1(pitch,-.216f,playView);
    }
    // Approach the dog's eye line in a single arc. The camera looks past the
    // traveller's shoulder, using the same occlusion guards as walking.
    float hi=partner.response.greeting;
    bool allowed=porch<.03f&&!casa::inside(active)&&!borgo::inside(active)&&gap<5.5;
    float amount=allowed&&hi>0?smooth((4.2f-hi)/.86f)*smooth(hi/.77f):0;
    if(hi>0&&hello==0){
        auto v=sim.bodies[0].xy-sim.bodies[1].xy;
        float a=atan2f(v.y,v.x)+Pi+.51f-yaw;
        helloAngle=atan2f(sinf(a),cosf(a));
    }
    // Ease back when the player starts walking during a greeting.
    hello=amount>0?amount:hello*expf(-dt*8.f);
    if(hello<.0005f)hello=0;
    if(hello>0){
        float k=trail::dogShape().scale;
        auto dog=sim.bodies[1].xy;
        auto aim=dog+trail::forward(sim.bodies[1].yaw)*(.135f*k);
        float poseHeight=sim.feet(1)+(.635f+.034f*partner.response.paw)*k;
        target=target+(V{float(aim.x),float(aim.y),poseHeight}-target)*hello;
        float lens=max(max(1.f,float(w)/h*.5625f),.63f*h/w);
        distance=lerp1(distance,(2.78f-.17f*partner.response.paw)*lens*k,hello);
        yaw+=hello*helloAngle;
        pitch=lerp1(pitch,-.178f,hello);
    }
    if(petView>.001f&&!current&&porch<.03f){
        auto p=sim.bodies[1].xy;
        float k=trail::dogShape().scale;
        auto aim=p+trail::forward(sim.bodies[1].yaw)*(.47f*k);
        target=target+(V{float(aim.x),float(aim.y),float(sim.feet(1))+.93f*k}-target)*petView;
        distance=lerp1(distance,(1.18f+1.24f*k)*clamp(float(h)/w,1.f,1.45f),petView);
    }
    if(trail::alba.joined&&!current){
        // Keep the small dog’s paws in shot on the camera side of the group.
        float toward=-float(offset.x)*cosf(yaw)-float(offset.y)*sinf(yaw);
        float f=smooth((toward+.1f)/.72f)*smooth((5.5f-distance)/1.5f)*(1-nearHouse);
        target.z-=.16f*f*(1-hello)*(1-playView)*(1-petView);
    }
    if(scene.seated()){
        target={float(sim.bodies[0].xy.x),float(sim.bodies[0].xy.y),scene.chapter==6?float(sim.feet(0))+.52f:1.26f};
        if(scene.chapter==6){pitch=-1.10f;yaw=Pi-.085f*(scene.other-scene.lane);distance=7.6f;}
        else {pitch=-.26f;distance=7.6f;}
    }
    bool closeAction=false;
    const float aspect=float(w)/h;
    if(scene.chapter==3&&(scene.film||(scene.beat==4&&scene.progress>.5f))){
        riva::lens(scene.film?scene.time:0,target,yaw,pitch,distance,aspect);
        closeAction=true;
    }else if(scene.chapter==3&&scene.beat<=2){
        float dash=scene.beat==1?scene.rise(.06f,.78f)-scene.rise(1.03f,1.06f):0;
        target={float(sim.bodies[0].xy.x)+.64f+1.95f*dash,float(sim.bodies[0].xy.y),float(sim.feet(0))+.796f-.32f*dash};
        yaw=-1.24f; pitch=-.145f;distance=(3.47f+1.58f*dash)*max(1.f,.84f/aspect);
        closeAction=true;
    }else if(scene.chapter==3&&scene.beat==3&&partner.game.phase){
        // Keep the side of the feint for the real hand-off. A view from
        // behind Elio would hide her entire first step and the grip.
        const auto& g=partner.game;
        const auto& b=sim.bodies[0];
        auto dir=trail::forward(g.yaw);
        float forward=float(trail::dot(sim.bodies[1].xy-b.xy,dir));
        float race=smooth((forward-1.23f)/4.3f);
        float lead=.64f+max(0.f,forward-1.17f)*.84f;
        float tilt=smooth(float(g.elapsed)*1.5f);
        V on{float(b.xy.x+dir.x*lead),float(b.xy.y+dir.y*lead),float(sim.feet(0))+.796f-.32f*race};
        float follow=g.phase==trail::Fetch::Chew?1-smooth(float(g.age)/(float(g.toy().play)+.12f)):1;
        target=target+(on-target)*follow;
        yaw=riva::angle(yaw,-1.24f+(float(g.yaw)+.19f*race)*tilt,follow);
        pitch=lerp1(pitch,-.145f-.12f*race,follow);
        distance=lerp1(distance,(3.47f+1.15f*race)*max(1.f,.84f/aspect),follow);
        closeAction=follow>.001f;
    }
    if(scene.chapter==4&&scene.beat){
        float on=scene.beat==1?scene.progress:1.f;
        float go=scene.film?1-scene.rise(.15f,1.31f):scene.beat==2?scene.rise(.72f,1.7f):0.f;
        if(scene.film)on=1-scene.rise(3.2f,2.4f);
        auto& hero=sim.bodies[0];V point{float(hero.xy.x),float(hero.xy.y),float(sim.feet(0))};
        V framed=point+V{.19f,-.27f,.67f+.48f*go};
        if(scene.beat==1){
            // Start the camera move during the approach, using distance
            // to the landing. Leave room on the side the dog comes from.
            float arrival=smooth((7.35f-hypotf(point.x+2.f,point.y-3.8f))/6.f);
            float waiting=1-smooth(on);
            float prepare=arrival;
            framed.x-=1.17f*waiting;
            framed.z-=.12f*waiting;
            distance=lerp1(distance,5.6f*max(1.f,.9f/aspect),prepare);
            yaw=riva::angle(yaw,-3.50f,prepare)-.94f*prepare;
            pitch=lerp1(pitch,-.55f,prepare);
            target=target+(framed-target)*prepare;
            closeAction=prepare>.01f;
        }
        target=target+(framed-target)*on;
        float lift=scene.film?0.f:1-go;
        yaw=riva::angle(yaw,-3.98f+.48f*go+.48f*lift,on);
        pitch=lerp1(pitch,-.34f-.091f*go-.16f*lift,on);
        distance=lerp1(distance,(2.86f+.95f*go)*max(1.f,.83f/aspect),on);
        closeAction=closeAction||on>.001f;
    }
    if(scene.chapter==10&&!scene.film&&scene.beat){
        target=target+(V{-49.f,-1.56f,1.22f}-target)*.41f;
    }
    if(scene.film&&scene.chapter!=3&&scene.chapter!=4&&!scene.seated()&&scene.chapter!=10){
        const float k=scene.rise(0,.92f)*(1-scene.rise(4.55f,1.2f));
        yaw+=k*.34f;pitch-=k*.101f;
        distance=lerp1(distance,3.8f,k);
        target.z-=k*.44f;
    }
    if(!scene.chapter&&partner.signal.guest&&!current&&!manualLens&&!closeAction){
        auto m=partner.signal.mark-sim.bodies[0].xy;
        float w=.26f*smooth((5.f-m.length())/2.f)*smooth(partner.signal.guestTime/.75f);
        target=target+V{float(m.x),float(m.y),-.43f}*w;
    }
    // Reacquire the subject after a discontinuity in presentation.
    if(!scene.chapter&&dot(target-focus,target-focus)>64.f)firstFrame=true;
    focus=(firstFrame||closeAction)?target:focus+(target-focus)*easeTime;
    focus=focus+(target-focus)*porch;
    if(!scene.seated()&&pendici::outside(active)&&playView<.01f){
        float rise=ground(active.x+cosf(yaw)*5,active.y+sinf(yaw)*5)-sim.feet(current);
        float blend=smooth((max(abs(float(active.x)),abs(float(active.y)))-125.f)/7.f);
        pitch+=blend*smooth((rise-.3f)/6.f)*(.61f-.54f*pitch);
    }
    V eye=focus-V{cosf(yaw)*cosf(pitch),sinf(yaw)*cosf(pitch),sinf(pitch)}*distance;
    eye.z=max(eye.z,max(.36f,ground(eye.x,eye.y)+.65f-hello*.27f));
    if(hello>0)pitch=lerp1(pitch,atan2f(focus.z-eye.z,hypotf(focus.x-eye.x,focus.y-eye.y)),hello);
    float focal=max(w*.724f,h*.99f);
    // A wide, off-centre composition transitions continuously into pursuit.
    float wide=smooth((distance-15.f)/10.f)*smooth((float(w)/h-.64f)/.77f)*(1-petView);
    eye=eye+V{sinf(yaw),-cosf(yaw),0}*(distance*.093f*wide);
    if(bridgeView){
        // Widen the view across the pool without moving either actor.
        eye=eye-V{cosf(yaw),sinf(yaw),0}*(11.f*wide);
        eye.z=lerp1(eye.z,2.24f,wide);
        pitch-=.064f*wide;
        yaw-=.058f*wide;
    }
    float approach=smooth((q.y+17.f)/9.f)*smooth((-q.y-3.f)/3.f)*smooth((6.f-abs(q.x))/3.f);
    focal=lerp1(focal,max(w*.594f,h*.782f),approach);
    pitch+=.073f*approach;
    focal=lerp1(focal,max(w*.512f,h*.693f),porch);
    // A low, slightly offset lens keeps the actors in the shot while
    // allowing inspection of the stems beside their feet.
    if(!closeAction&&!scene.seated()&&!closeShot&&fieldLens<.01f&&hello<.01f&&petView<.01f&&playView<.01f){
        V anchor=focus;
        if(porch<.01f&&distance<=14.f)anchor.z+=clamp(distance*.052f,.10f,.42f);
        eye.z+=anchor.z-focus.z;
        float custom=scene.film||casa::inside(active)||borgo::inside(active)?0.f:framing.blend*(1-smooth(porch*1.6f));
        followCamera(sim,anchor,eye,yaw,pitch,focal,porch,dt,w,h,current,firstFrame,custom);
        wide*=1-custom;
    }
    effectiveLens=0;
    if(fieldLens>0&&playView<.001f&&porch<.03f&&!casa::inside(active)&&!sim.swimming(current)){
        effectiveLens=fieldLens;
        float pull=clamp(distance*.42f,.93f,2.95f);
        V macro=target+V{-cosf(yaw)*pull-sinf(yaw)*.59f,-sinf(yaw)*pull+cosf(yaw)*.59f,0};
        macro.z=max(.25f,ground(macro.x,macro.y)+.54f);
        eye=eye+(macro-eye)*fieldLens;
        focal*=1+.09f*fieldLens;
        pitch=lerp1(pitch,pitch*.68f-.029f,fieldLens);
        wide*=1-fieldLens;
    }
    // Raise the boom when a reverse slope hides the walker. Keep the
    // original aim even when the terrain behind the walker climbs sharply.
    if(!scene.seated()&&pendici::outside(active)){
        V ray=eye-target;
        float lift=0;
        for(int i=1;i<=32;i++){
            float u=i/32.f;V p=target+ray*u;
            float clear=lerp1(current?.16f:.79f,.54f,u);
            lift=max(lift,(ground(p.x,p.y)+clear-p.z)/u);
        }
        eye.z+=lift;
        pitch=atan2f(target.z-eye.z,max(.1f,hypotf(ray.x,ray.y)));
    }
    // Keep the eye on the valley side even when turning downhill.
    if(!scene.seated()&&(pendici::near({eye.x,eye.y})||pendici::near(active))){
        V ray=eye-target;
        int n=1+int(sqrtf(dot(ray,ray))/.16f);
        for(int i=1;i<=n;i++){
            V s=target+ray*(float(i)/n);
            rame::Point p{s.x,s.y};
            if(s.z<(pendici::outside(p)?pendici::floorZ(p):max(pendici::sample(pendici::rock,p),pendici::sample(pendici::land,p)))+.32f){
                eye=target+ray*(max(0,i-2)/float(n));break;
            }
        }
    }
    // Short, in-world reaction shots. No changes to player position or the chase camera.
    if(closeShot){
        bool pup=closeShot==3,bet=closeShot==2;
        auto at=bet?trail::alba.xy:sim.bodies[pup].xy;
        float z=bet?trail::alba.z:sim.feet(pup);
        float drift=.054f*sinf(.93f*t+.63f*closeShot);
        yaw=Pi+(pup?.27f:bet?.10f:.025f)+drift;
        pitch=pup?-.137f:-.062f;
        V aim{float(at.x)+(pup?.179f:.036f),float(at.y)+(pup?.032f:0),z+(pup?.328f:bet?1.445f:1.57f)};
        distance=pup?.687f:.96f;
        eye=aim-V{cosf(yaw)*cosf(pitch),sinf(yaw)*cosf(pitch),sinf(pitch)}*distance;
        focal=min(w,h)*(pup?1.97f:1.88f);
        wide=0;
    }
    if(closeAction){
        // Ground clearance can lift a low lens. Retain the intended eyeline.
        pitch=atan2f(target.z-eye.z,max(.1f,hypotf(eye.x-target.x,eye.y-target.y)));
        focal=min(focal,1.24f*h);
    }
    camDistance=distance;
    cam.setup(w,h,eye,yaw,pitch+.224f*wide,focal);
    if(!gpu)memset(depth,0,width*height*sizeof(float));
    atmosphere();
    if(gpu){mountains();mountainEnd=vertices;}
    village();
    if(!gpu&&!detailed(2)&&abs(eye.x-casa::X)<124&&abs(eye.y-casa::Y)<124&&
       cam.intersects({-49,23,6},{7,7,7}))rooms::structure();
    rooms::leaves();town::display();
    if(!gpu){
        footbridge();
        // Resolve foreground depth before spending time on the painted sky.
        forest(sim);terrain();valichi::draw(sim);mountains();paintSky();water(sim);
    }
    if(!gpu&&cpuRooms){
        roomPorch=porch;firstFrame=false;
    }else actors(sim,current,porch,eye);

}
}

API(closeUp) void closeUp(int who){valley::closeShot=who>=1&&who<=3?who:0;}
API(composition) void composition(float tilt,float distance,float amount){
    valley::framing={std::clamp(tilt,-1.535f,-.04f),std::clamp(distance,4.7f,14.f),std::clamp(amount,0.f,1.f)};
}
API(lens) void lens(float amount){valley::fieldLens=valley::sat(amount);}
API(northProfile) float* northProfile(){ valley::conca::active=true;return valley::conca::outline; }
API(northForest) void* northForest(){return valley::conca::forest;}
API(northAtlas) void* northAtlas(){
    using namespace valley::conca;
    static valley::Pixel buffer[W*H];atlas=buffer;
    return atlas;
}
API(northView) void* northView(int w,int h,float x,float y,float zoom,float slide,float advance,float rise,int whole){
    return valley::conca::vista(w,h,x,y,zoom,slide,advance,rise,whole);
}
API(prepare) void prepare(){valley::prepareRings();valley::prepare();buildPaths();}
API(texture) unsigned char* texture(int n){
    if(n<0||n>=valley::Layers)return nullptr;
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
API(hutStop) int hutStop(unsigned i){return i<8?valley::hutEnd[i]:0;}
API(hutAlpha) float hutAlpha(unsigned i){return i<8?valley::hutOpacity[i]:0;}
API(shadeField) const void* shadeField(){return valley::cembreta::understory;}
API(crowns) const void* crowns(){return valley::cembreta::grove;}
API(crownCount) int crownCount(){return valley::cembreta::count;}
API(dolomite) const void* dolomite(){valley::dolomia::bake();return valley::dolomia::tiles;}
API(strata) const void* strata(){valley::strati::bake();return valley::strati::map;}
API(relief) const void* relief(){return pendici::alpine;}
API(extent) int extent(){return pendici::Range;}
API(outerLimit) int outerLimit(){return pendici::Rim;}
API(coverAt) float coverAt(float x,float y){return valley::versante::cover(x,y);}
API(rockDistance) float rockDistance(double x,double y){return pendici::clearance({x,y});}
API(ridgeInk) const void* ridgeInk(){return valley::pareti::field;}
API(ridgeCount) int ridgeCount(){return valley::mountainEnd;}
// Upload the static garden once, before the first dynamic frame.
API(gardenMesh) int gardenMesh(){
    using namespace valley;
    vertices=0;overflow=false;gpu=true;
    footbridge();
    gpu=false;
    return overflow?0:vertices;
}
API(cottageMesh) int cottageMesh(){
    using namespace valley;
    vertices=0;overflow=false;gpu=true;
    rooms::structure();
    gpu=false;return overflow?0:vertices;
}
// Source mesh for the textured river cottage. Keep its actual loft and stairs.
API(cottageShell) int cottageShell(){
    using namespace valley;
    vertices=0;overflow=false;gpu=true;
    rooms::structure(false);
    gpu=false;return overflow?0:vertices;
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
// Test path for a bit-for-bit comparison with the actual indexed stream.
API(expandedFrame) int expandedFrame(int w,int h,float yaw,float pitch,float distance,float dt){
    valley::validateExpanded=true;
    int n=gpuFrame(w,h,yaw,pitch,distance,dt);
    valley::validateExpanded=false;
    return n;
}
API(figure) float* figure(){return valley::troupe::SampleSpan::data;}
API(actorStart) int actorStart(){return valley::actorCount?valley::actorFirst:valley::vertices;}
API(actorElements) int actorElements(){return valley::actorCount;}
API(actorData) void* actorData(){
    using namespace valley;
    if(vertices>=65535)return actorIndices;
    for(int i=0;i<actorCount;i++)actorShort[i]=uint16_t(actorIndices[i]);
    return actorShort;
}
// Build only after the full cut has been uploaded. Keep the primary
// stream intact for repeated draws, capture, contact probes and software.
API(railCount) int railCount(){
    using namespace valley::troupe::locks;
    return tooMany?0:runCount;
}
API(railRuns) void* railRuns(){return valley::troupe::locks::runs;}
API(sharedFrame) int sharedFrame(int w,int h,float yaw,float pitch,float distance,float dt){
    valley::shareActor=true;valley::actorCount=0;
    valley::troupe::locks::runCount=0;
    valley::troupe::locks::tooMany=false;
    for(float& x:valley::troupe::SampleSpan::data)x=0;
    int n=gpuFrame(w,h,yaw,pitch,distance,dt);
    valley::shareActor=false;
    return n;
}
API(preset) void preset(int view){
    closeUp(0);
    reset();
    valley::bridgeView=false;valley::fieldLens=0;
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
        // Optional approach views on the existing map.
        case 69:case 70:case 71:case 72:case 73:case 74:case 75:case 76:case 77:{
            // Arrive on clear ground, with the forester's house behind
            // the lens and enough room for both companions to turn.
            int k=view-69;
            constexpr rame::Point place[]={{13,118},{111,47},{100,23},{105,267},{-221,83},{397,35},{238,193},{-110,286},{126,-295}};
            constexpr double heading[]={-.42,-.28,-.52,1.2,-.95,3.54,3.361,4.908,.063};
            double a=heading[k];
            world.bodies[0]={place[k],a};
            world.bodies[1]={place[k]+rame::Point{-1.4*sin(a),1.4*cos(a)},a};
            constexpr double hours[]={16.8,16.54,14.5,16.5,16.5,14.4,14.75,14.75,14.75};world.hour=hours[k];
            break;
        }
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
        case 11:
            world.bodies[0]={{-39.2,52},.085};
            world.bodies[1]={{-39.55,53.05},.09};
            world.hour=15.8;
            break;
        // Interior bookmarks use the playable upper floor and kitchen.
        // The normal road bookmarks still lead to the outdoor stairs and cellar.
        case 67:case 68:{
            const bool loft=view==67;
            auto& h=borgo::houses[loft?5:6];
            double yaw=loft?-1.98:1.04,z=loft?2.442:.398;
            world.bodies[0]={loft?h.site(1.92,-1.92):h.site(-2.09,-1.13),yaw};
            world.bodies[1]={loft?h.site(.71,-2.14):h.site(-3.23,-1.26),yaw};
            for(int j=0;j<2;j++)borgo::state.feet[j]=borgo::level(h,h.local(world.bodies[j].xy),z);
            world.hour=16;
            break;
        }
        case 20:
            world.bodies[0]={{-68,49.94},1.63};world.bodies[1]={{-66.99,49.63},1.9};world.hour=15.74;break;
        case 27:
            world.bodies[0]={{84,-38.81},1.57};world.bodies[1]={{83,-39.35},1.46};world.hour=17.85;break;
        case 28:
            world.bodies[0]={{84,-29.4},1.54};world.bodies[1]={{84.95,-29.95},1.54};world.hour=18.41;break;
        case 19:case 21:case 22:case 23:case 24:case 25:case 26:case 29:case 30:case 31:
        case 109:case 110:case 111:case 112:case 113:case 114:case 115:case 116:case 117:case 118:{
            int id=view>=109?view-100:view==19?9:view<27?view-11:view-13;
            auto& h=borgo::houses[id-2];
            bool in=view>=109;double az=h.s*1.570796327;
            double v=in?-h.b+.85:-h.b-(id>=16?3.96:6.7);
            world.bodies[0]={h.site(0,v),az};world.bodies[1]={h.site(-.96,v+(in?.48:-.54)),az};
            if(in){
                borgo::state.feet[0]=borgo::state.feet[1]=.474;
                borgo::state.open[h.doors+1]=borgo::state.goal[h.doors+1]=1;
            }
            world.hour=in?15.6:id==16?17.87:id==15?16.8:15.74;
            break;
        }
        case 12:case 13:case 14:case 15:case 16:case 17:case 18:{
            auto& h=borgo::houses[view-12];
            double az=h.s*1.570796327,depth=h.id==3?10.4:h.b+7.6;
            world.bodies[0]={h.site(h.entry,-depth),az};
            world.bodies[1]={h.site(h.entry-1.11,-depth-.47),az};
            world.hour=15.85;
            break;
        }
        case 79:case 80:case 81:case 82:{
            constexpr rame::Point stops[]={{-34,143},{-61,228},{-184,328},{20,-231}};
            double a=view==81?4.25:view==82?1.77:1.75;
            world.bodies[0]={stops[view-79],a};
            world.bodies[1]={stops[view-79]+rame::Point{-1.44*sin(a),1.44*cos(a)},a};
            world.hour=12.4;
            break;
        }
        case 78:
            world.bodies[0]={{-39.2,52},-.13};
            world.bodies[1]={{-38.50,52.74},.18};
            world.hour=14.85;break;
        case 10:
            world.bodies[0]={{-18.2,22.5},0};
            world.bodies[1]={{-17.85,21.36},.14};
            world.hour=14.2;
            break;
        case 8:
            world.bodies[0]={casa::site(0,-6.8),1.57079633};
            world.bodies[1]={casa::site(-1.04,-7.42),1.55};
            world.hour=17.25;
            break;
        case 9:
            world.bodies[0]={casa::site(-.03,.86),1.93};
            world.bodies[1]={casa::site(-.16,2.67),1.47};
            world.hour=20.85;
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
    trail::alba.reset(world,paths);
    valley::driving={};valley::manualLens=false;valley::firstFrame=true;
    valley::hello=0;valley::playView=valley::playBias=valley::playHeight=0;valley::playDistance=3;
    valley::pairDistance=valley::petTurn=valley::petView=0;
    for(int i=0;i<2;++i){
        valley::heading[i]=world.bodies[i].yaw;
        valley::moveAmount[i]=0;
    }
}
