// Adapter for the valley. Only this file knows the authored gates,
// footprints, bridge centre line and the actors currently on screen.
inline engine3d::Framing framing;
inline engine3d::Chase chase;
struct ValleySpace {
    static constexpr engine3d::ColumnProfile columns{.215f,9,.68f,.87f};
    rame::Point position;
    rame::Point local;
    bool red,inRed,narrow,dog;
    int room=-1;
    bool indoor=false;
    int collect(V anchor,float span,V* trunks,int capacity){
        int n=0;
        for(int i=0;i<trees&&n<capacity;++i){
            auto p=wood[i].p;
            if(abs(p.x-anchor.x)<span+1&&abs(p.y-anchor.y)<span+1)trunks[n++]={float(p.x),float(p.y),float(p.z)};
        }
        room=borgo::index({anchor.x,anchor.y});
        indoor=room>=0&&borgo::inside({anchor.x,anchor.y});
        return n;
    }
    float elevation(float x,float y)const{return ground(x,y);}
    bool solid(V p)const{
        rame::Point u{p.x,p.y};
        auto q=casa::local(u);
        if(abs(q.x)<4.28&&q.y>-.18&&q.y<5.48&&p.z<9.5f){
            if(abs(q.x)>3.92||q.y>5.09)return true;
            // Ground floor partition and its return, from House/Doors.h.
            if(p.z<5.97f&&q.y>2.47){
                if(abs(q.x+.97)<.25)return true;
                if(q.y<2.93&&(q.x<-2.55||(q.x<-.97&&q.x>-1.46)))return true;
            }
            if(q.y>.28&&p.z<4.64f&&q.x<-.8&&q.x>-3.1&&q.y<3.31)return true;
            if(q.x<-.27&&q.x>-.81&&q.y>-.11&&q.y<1.26&&casa::hardware.open[0]>.4)return true;
            if(q.y<.24&&(abs(q.x)>.34||casa::hardware.open[0]<.8||p.z>5.48))return true;
        }
        if(indoor){
            const auto& home=borgo::houses[room];auto t=home.local(u);
            if(abs(t.x)>home.a-.21||abs(t.y)>home.b-.21)return true;
        }
        int j=borgo::index(u);
        if(j>=0){
            const auto& home=borgo::houses[j];auto t=home.local(u);
            if(abs(t.x)<home.a+.35&&abs(t.y)<home.b+.35&&!borgo::roomFor(home,t,p.z-home.z-.15))return true;
        }
        return false;
    }
    template<class Ray> void steer(float& best,float yaw,float travel,V anchor,float span,Ray& inspect)const{
        // A narrow, central corridor through the lintel keeps the camera
        // inside the aperture while the open door is parallel to our ray.
        if(!manualLens&&narrow&&travel>.3f&&sinf(yaw)>.87f&&abs(local.x)<.45f){
            float g=smooth((local.y+1.12f)/1.02f);
            float bearing=Pi*.5f-yaw;
            best=lerp1(.605f,bearing+.43f,g);
        }
        if(!manualLens&&red&&abs(local.x)<.45f&&local.y> -3.2f&&local.y< -1.11f&&sinf(yaw)>.87f&&travel>.2f)
           best=.76f-.19f*smooth((local.y+1.6f)/.49f);
        // On the arched deck, align along the free middle lane instead
        // of crossing the maple on the approach. Fade out at the exits.
        if(!manualLens && !red && !dog){
            float deck=smooth((2.61f-abs(float(position.x-garden::X)))/.91f)
                      *smooth((float(garden::Span)+3.6f-abs(float(position.y-garden::Y)))/2.25f)
                      *smooth((abs(sinf(yaw))-.79f)/.18f);
            if(deck>.001f){
               // The far landing can be composed normally once the
               // subject is on the bridge, with room for both companions.
               deck*=smooth((-float(position.y-garden::Y)*sinf(yaw)-3.4f)/4.3f);
               float angle=atan2f(sinf(yaw)>0?1.f:-1.f,0.f)-yaw;
               float along=atan2f(sinf(angle),cosf(angle));
               V gate{};float side=along-.29f;
               inspect(side,gate);
               if(hypotf(gate.x-anchor.x,gate.y-anchor.y)>span*.88f)
                  best=lerp1(best,side,deck);
            }
        }
    }
    template<class Ray> void exit(float& best,float yaw,V anchor,float span,Ray& inspect)const{
        // Inside the hall the pursuit axis must pass through the doorway.
        if(!manualLens&&inRed&&local.y>.34f&&local.y<2.12f&&abs(local.x)<.68f&&sinf(yaw)>.8f){
            float aim=atan2f(float(local.y)+.08f,-float(local.x));
            float bend=atan2f(sinf(aim-yaw),cosf(aim-yaw));
            V gate{};inspect(bend,gate);
            if(hypotf(gate.x-anchor.x,gate.y-anchor.y)>span*.85f)
                best=lerp1(best,bend,1-smooth((local.y-1.28f)/.84f));
        }
    }
    void limit(float& boom,float yaw,float travel)const{
        if(narrow&&local.y>.12f&&sinf(yaw)>.87f&&abs(local.x)<.45f&&travel>.3f)
            boom=min(boom,.455f-.335f*smooth((local.y-.12f)/1.4f));
    }
};
inline void followCamera(const rame::Ford& sim,V anchor,V& eye,float& yaw,float& pitch,float& focal,float porch,float dt,int w,int h,bool dog,bool reset,float freedom){
    const auto& active=sim.bodies[dog];
    const auto& other=sim.bodies[!dog];
    const auto& guest=trail::alba;
    const auto local=casa::local(active.xy);
    const bool red=casa::close(active.xy),inRed=casa::inside(active.xy);
    const bool narrow=casa::hardware.open[0]>.78&&red&&abs(local.x)<1.17&&local.y<2.8;
    ValleySpace space{active.xy,local,red,inRed,narrow,dog};
    const engine3d::Occluder actors[]={
        {{float(other.xy.x),float(other.xy.y),float(sim.feet(!dog))},dog?1.86f:.46f,dog?.42f:.27f,dog?1.82f:.49f,dog?.32f:.24f},
        {{float(guest.xy.x),float(guest.xy.y),float(guest.z)},1.67f,.42f,1.68f,.32f}
    };
    engine3d::Tracking f;
    f.floor=float(sim.feet(dog));
    f.target={float(active.xy.x),float(active.xy.y),f.floor+(dog?.3f:.94f)};
    f.velocity={float(partner.speed[dog].x),float(partner.speed[dog].y),0};
    f.speed=partner.speed[dog].length();
    f.intent={float(driving.x),float(driving.y),0};
    f.inputStrength=driving.length();
    f.compact=dog;f.manual=manualLens;f.steep=pendici::outside(active.xy);
    f.nearEntrance=red;f.inside=inRed;f.narrow=narrow;
    f.framing=framing;f.companions=actors;f.count=!scene.chapter&&guest.joined?2:1;
    if(f.count==2)f.spacing=(guest.xy-active.xy).length();
    chase.solve(f,space,anchor,eye,yaw,pitch,focal,porch,dt,w,h,reset,freedom);
}
