// Dramatic marks for the current chapter. The ordinary rigs and their
// deformations still run during inserts, on both render paths.
inline V surfaceMark(float x,float y){return {x,y,float(garden::walk({x,y}))};}
#include "Riva.h"
inline void visitor(V base,float heading,int who,float movement=0){
    Rig r(base,heading);scene.role=who;
    troupe::person(r,who>=3,t*7,movement,0);
    if(who==1||who==2){
        float z=scene.seated()?1.25f:1.75f;
        r.ball(who==1?0xae3224:0x274960,{0,0,z},{.17f,.168f,.132f});
        r.ball(who==1?0x812d27:0x203849,{0,0,z-.045f},{.179f,.167f,.054f});
        if(who==1)r.ball(0xebc291,{-.076f,0,z+.126f},{.055f,.055f,.056f});
    }
    scene.role=0;
}
inline void umbrella(const Rig& r,float f){
    V peak{.27f,.32f,1.93f};
    r.link(0x86522d,{.27f,.32f,.68f},peak,.022f);
    r.ball(0xd89340,peak,{.041f,.041f,.082f});
    for(int i=0;i<16;i++){
        auto tip=[&](int j,float a){
            float phi=j*TwoPi/16,rad=a*(.065f+.73f*f);
            return peak+V{rad*cosf(phi),rad*sinf(phi),-a*(.83f-f*(.79f-.23f*a))};
        };
        r.link(0xc1894b,peak,tip(i,1),.012f);
        V rib=tip(i,.58f);
        if(i%2==0)r.link(0xe3ad60,peak+V{0,0,-.74f+.3f*f},rib,.012f);
        auto wp=[&](int j,float a){V p=tip(j,a);return r.pos(p.x,p.y,p.z);};
        for(int j=0;j<3;j++){
            float a=j/3.f,b=(j+1)/3.f;
            quad(wp(i,a),wp(i,b),wp(i+1,b),wp(i+1,a),lit(i%2?0xa35d2c:0xdb934c,r.distance));
        }
    }
}
inline void sled(V v,float yaw,bool first){
    Rig r(v,yaw);
    for(float side:{-.28f,.28f}){
        r.link(0x62382b,{-.86f,side,.06f},{.74f,side,.06f},.047f);
        r.link(0xb6753d,{.69f,side,.07f},{.96f,side,.29f},.046f);
        for(float x:{-.58f,.45f})r.link(0x88442b,{x,side,.07f},{x,side,.26f},.042f);
    }
    for(int j=-3;j<=3;j++)r.ball(j%2?0x925332:0xc4864b,{0,.085f*j,.26f},{.78f,.062f,.042f});
    visitor(r.pos(-.26f,0,.24f),yaw,first?1:0);
    if(first)troupe::poodle(Rig(r.pos(.48f,0,.31f),yaw),0,0,0);
}
inline void craft(V v){
    Rig r(v,Pi*.5f);
    r.ball(0x603223,{0,0,-.11f},{2.54f,.94f,.43f},0,16);
    r.ball(0xa06239,{0,0,.018f},{2.37f,.855f,.314f},0,16);
    for(float i:{-1.f,1.f}){
        r.ball(0xd98b41,{0,i*.73f,.21f},{1.52f,.079f,.085f});
        float stroke=scene.beat==0?sinf(t*3.f):0.f;
        V end{.54f+stroke*.8f,i*2.15f,-.04f+.18f*cosf(t*3)};
        r.link(0xe3b272,{.72f-stroke*.28f,.11f*i,.77f},end,.045f);
        r.ball(0x946041,end,{.14f,.38f,.06f});
    }
    visitor(r.pos(.64f,0,.3f),-Pi*.5f,2);
    visitor(r.pos(-.94f,0,.3f),Pi*.5f,0);
    troupe::poodle(Rig(r.pos(1.48f,0,.31f),Pi*.5f+.31f*sinf(t*2)),0,0,0);
}
#include "Sentiero.h"
inline bool stageActors(const rame::Ford& sim){
    int n=scene.chapter;
    if(!n)return false;
    auto b=sim.bodies[0];float a=b.yaw;
    V p{float(b.xy.x),float(b.xy.y),float(sim.feet(0))};
    V pet{float(sim.bodies[1].xy.x),float(sim.bodies[1].xy.y),float(sim.feet(1))};
    float u=scene.time;
    bool film=scene.film;
    if(n==6&&film){
        V mark=surfaceMark(354,35);
        visitor(mark,1.62f,1);
        Rig tea(mark,1.62f);
        tea.ball(0xc8b183,{.3f,.33f,1.07f},{.078f,.077f,.094f});
        V Elio=surfaceMark(355.2f+1.6f*(1-scene.rise(0,1.58f)),36.47f);
        visitor(Elio,-2.36f,0,1-scene.rise(0,1.58f));
        Rig coat(Elio,-2.36f);
        for(int i=0;i<3;i++)coat.link(0x51331d,{.03f,0,1.63f},{.14f*i,.34f-.32f*i,1.9f},.018f);
        troupe::poodle(Rig(surfaceMark(354.3f,35.87f),.31f),0,0,0);
        return true;
    }
    if(n==6){
        float x=p.x-4.1f;
        V lead=surfaceMark(x,35+scene.other);
        sled(surfaceMark(p.x,p.y),Pi,false);sled(lead,Pi,true);
        if(scene.alarm>0)for(int j=0;j<5;++j){
            auto m=surfaceMark(p.x-1-.55f*j,p.y+(scene.other-scene.lane)*.18f*j);
            Rig(m,Pi).ball(0xeeab40,{0,0,.12f},{.14f,.075f,.058f});
        }
        return true;
    }
    if(n==8){craft({p.x,p.y,.07f+.039f*sinf(t*2)});return true;}
    if(n==9){visitor(p,heading[0],3,moveAmount[0]);visitor({84.64f,34.45f,p.z},-1.96f,4);return true;}
    if(n==5||n==7){
        V mark=n==5?surfaceMark(20,-53.6f):V{84.86f,-37.72f,.65f};
        visitor(mark,n==5?1.98f:-2.3f,n==5?1:2);
        if(n==5&&scene.beat>=2)umbrella(Rig(mark,1.98f),film?1-scene.rise(2.6f,.63f):scene.rise(.15f,.6f));
        if(n==7&&film){
            Rig hand(mark,-2.3f);
            for(int j=0;j<8;j++){
                float h=.12f*j;
                hand.ball(0xffbe55,{.47f+.06f*cosf(7*h+u),.05f*sinf(j*3),.52f+fmodf(u+h,1.f)*.72f},{.018f,.018f,.025f});
            }
        }
        if((n==7&&scene.beat>=3)||(n==5&&scene.beat==1)){
            V dest=mark+V{n==7?-.34f:-.44f,n==7?-.39f:.26f,0};
            pet=pet+(dest-pet)*scene.rise(0,1.35f);
            if(n==5)pet.z+=.29f*abs(sinf(u*6));
        }
    }
    if(n==2){
        V lady=surfaceMark(-69.6f,52.4f),boatman=surfaceMark(-66.45f,52.87f);
        // Keep a full-detail portrait for the nearest visible neighbour.
        // Tightening the lens must not allocate every background mesh.
        auto priority=[](V origin){
            V head=origin+V{0,0,1.52f},d=head-cam.pos;
            return cam.intersects(head,{.43f,.43f,.42f})?dot(d,d):1e8f;
        };
        troupe::foregroundGuest=priority(lady)<priority(boatman)?4:2;
        visitor(lady,-1.f,4);
        visitor(boatman,-2.f,2);
        troupe::foregroundGuest=0;
    }
    if(n==1&&!scene.beat&&!film)visitor({-54.38f,40.92f,p.z},2.f,3);
    if(n==3&&!film&&scene.beat<=2){
        float t=scene.beat==1?u:0;
        static riva::Steps<264> steps;
        auto sample=[&](float v){return riva::dashPose(p,v);};
        auto motion=steps.solve(t,sample);
        auto pose=sample(t);V mark=pose.at;
        float yaw=pose.yaw;
        troupe::watch=mark;
        troupe::person(Rig(p,0),false,0,0,0);
        troupe::poodle(Rig(mark,yaw),motion.phase,motion.pace,0,&motion);
        riva::branch(toyHand,.14f);return true;
    }
    if(n==3&&scene.beat==4&&!film&&scene.progress>.5f){
        troupe::person(Rig(riva::man(),-.78f),false,0,0,0);
        troupe::poodle(Rig(riva::track(0),-.44f),0,0,0);
        riva::friends(0);
        riva::branch(surfaceMark(-9.78f,3.33f)+V{0,0,.042f},.29f);return true;
    }
    if(n==3&&film){riva::action(u);return true;}
    if(n==4){
        bool carry=scene.beat==2&&!film;
        float approaching=scene.beat==1?scene.progress:0.f;
        float ride=carry?1.f:film?1-scene.rise(.17f,1.17f):0.f;
        float stand=carry?scene.rise(.73f,1.02f):film?1-scene.rise(0,.82f):0;
        // Turn towards the crossing before offering the knee. The same
        // basis drives the open hands, lap, coat and muzzle on pickup.
        float offer=carry?1-scene.rise(1.87f,.56f):approaching;
        float bearing=riva::angle(heading[0],-1.23f,offer);
        Rig h(p,bearing);
        float mount=carry?scene.rise(.11f,.61f):film?ride:0.f;
        V near=h.pos(.72f,-.08f,0);
        near.z=max(-.12f,surfaceMark(near.x,near.y).z);
        float runIn=0,stepsIn=0,pathFace=heading[1];
        if(scene.beat==1){
            // A continuous curve around the offered knee. Interpolating
            // azimuth at the antipode used to reverse sides in one frame.
            float remaining=hypotf(p.x+2.f,p.y-3.8f);
            float leadIn=smooth((4.12f-remaining)/2.72f);
            float s=.60f*leadIn+.40f*smooth(approaching);
            V start=pet,end=p+V{.165f,-.705f,0};
            V control=p+V{-1.97f,-1.47f,0};
            V left=start+(control-start)*s,right=control+(end-control)*s;
            pet=left+(right-left)*s;
            pet.z=lerp1(start.z,surfaceMark(pet.x,pet.y).z,smooth(s*6));
            float arc=hypotf(right.x-left.x,right.y-left.y);
            runIn=smooth(s*6)*smooth((1-s)*6);
            stepsIn=s*(5.2f+.36f*arc);
            pathFace=riva::angle(pathFace,atan2f(right.y-left.y,right.x-left.x),smooth(s*5));
            pathFace=riva::angle(pathFace,-1.23f+Pi,smooth((s-.78f)/.22f));
        }
        if(carry)pet=near;
        float reach=carry?.173f*(1-stand):0;
        V lap=h.pos(.395f+reach,-.042f,.586f+.458f*stand+.014f*sinf(b.stride));
        if(film){
            pet=h.pos(.78f,-.25f,0);
            pet.z=surfaceMark(pet.x,pet.y).z;
        }
        pet=pet+(lap-pet)*mount;
        pet.z+=(carry?.104f:.156f)*sinf(Pi*mount);
        troupe::watch=pet;
        troupe::person(h,false,b.stride,moveAmount[0],partner.swim[0]);
        if(carry||film){
           // Mantle, gold binding and a stitched hem around the dog.
           auto fold=[&](float a,float v){
             // Let the hem follow the hands. The outer corners settle
             // behind the centre when the poodle releases the fabric.
             const float slack=film?scene.rise(.42f+.10f*abs(a),.78f):1-mount;
             const float crease=.012f*sinf(9*a+2*v+t*3);
             const float drop=slack*(.085f+.172f*v+.035f*abs(a));
             const float ripple=.014f*a*a*sinf(t*5+4*v);
             return h.pos(.185f+(.326f+reach-.178f*slack)*v+crease,
                 (.275f+.020f*cosf(v*Pi)-.064f*slack)*a,
                 .620f+.46f*stand-.073f*sinf(v*Pi)+.048f*a*a+ripple-drop);
           };
           for(int i=0;i<16;++i)for(int j=0;j<5;++j){
             float a=i*.125f-1,v=j*.2f;
             quad(fold(a,v),fold(a+.125f,v),fold(a+.125f,v+.2f),fold(a,v+.2f),lit(j==4?0xd4a365:i%2?0x325148:0x426256,h.distance));
           }
        }
        float face=heading[1];
        if(scene.beat==1)face=pathFace;
        if(carry||film)face=bearing+Pi*(1-.55f*mount);
        troupe::poodle(Rig(pet,face),sim.bodies[1].stride+stepsIn*TwoPi,max(runIn,moveAmount[1])*(1-mount),0);
        if(!film)riva::branch(toyJaw,toyAngle);
        else {
            float release=scene.rise(1.53f,.33f);
            V rest=h.pos(.56f,.31f,0);rest.z=surfaceMark(rest.x,rest.y).z+.046f;
            V stem=toyJaw+(rest-toyJaw)*release;
            stem.z+=.044f*sinf(Pi*release)+.021f*sinf(Pi*scene.rise(1.86f,.19f));
            riva::branch(stem,riva::angle(toyAngle,.7f,release));
        }
        return true;
    }
    if(n==10){
        V end{-49.28f,-1.56f,.76f};end.z=max(.54f,float(garden::walk({end.x,end.y})));
        if(film){
            end={-54.23f,40.81f,p.z};visitor(end,2.4f,3);
            Rig rug({-53.05f,40.92f,p.z},0);
            rug.ball(0x9e4632,{0,0,.019f},{.76f,.47f,.055f});
            float a=TwoPi*scene.rise(3.06f,1.65f),dig=scene.rise(1.2f,.4f)*(1-scene.rise(2.83f,.33f));
            pet=rug.pos(.085f*cosf(a),.085f*sinf(a),.062f-.078f*scene.rise(4.7f,.8f));
            troupe::person(Rig(p,-1.53f),false,0,0,0);troupe::poodle(Rig(pet,a),u*14,dig,0);
            return true;
        }
        visitor(end,-1.25f,3);
        if(scene.beat){
            V hide=end+V{.17f,.42f,0};
            float k=scene.rise(0,1.18f);
            pet=pet+(hide-pet)*k;
            pet=pet+(p+V{-.27f,.5f,0}-pet)*scene.progress;
            troupe::person(Rig(p,heading[0]),false,b.stride,moveAmount[0],0);
            troupe::poodle(Rig(pet,1.57f+Pi*scene.rise(.77f,.58f)),u*12,scene.progress>.01f?.81f:1-k,0);
            return true;
        }
    }
    troupe::watch=pet;
    troupe::person(Rig(p,heading[0]),false,b.stride,moveAmount[0],partner.swim[0]);
    troupe::poodle(Rig(pet,heading[1]),sim.bodies[1].stride,moveAmount[1],partner.swim[1]);
    return true;
}
