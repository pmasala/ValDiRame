#pragma once
#include "Geometry.h"
namespace engine3d {
// Deliberate vertical framing is independent of the temporary yaw hold.
struct Framing {float pitch=-.34f, distance=7, blend=0;};

// Positions in metres, angles in radians. read-only description of this
// step. The collision policy is supplied by the host and never retained.
struct Occluder {
    V feet{};
    float height=0,radius=0,routeHeight=0,routeRadius=0;
};
struct Tracking {
    V target{},velocity{},intent{};
    float speed=0,floor=0;
    double inputStrength=0,spacing=0;
    bool compact=false,manual=false,steep=false,nearEntrance=false,inside=false,narrow=false;
    Framing framing{};
    const Occluder* companions=nullptr;
    int count=0;
};
// Optional hooks for authored passages. An open scene needs no collision data.
struct ColumnProfile {
    float radiusSquared,height,subjectClearance,routeClearance;
};
struct OpenSpace {
    static constexpr ColumnProfile columns{};
    int collect(V,float,V*,int){return 0;}
    bool solid(V)const{return false;}
    float elevation(float,float)const{return 0;}
    template<class Ray> void steer(float&,float,float,V,float,Ray&)const{}
    template<class Ray> void exit(float&,float,V,float,Ray&)const{}
    void limit(float&,float,float)const{}
};
struct Chase {
    float shoulder=0,hold=0,travel=0,boom=0;
    float turn=0,coast=0,pace=0,crane=0,braking=0;
    template<class Space>
    void solve(const Tracking& frame,Space& space,V anchor,V& eye,float& yaw,float& pitch,float& focal,float porch,float dt,int w,int h,bool reset,float freedom){
        using namespace std;
        const bool compact=frame.compact,manualLens=frame.manual,nearEntrance=frame.nearEntrance;
        const bool inside=frame.inside,narrow=frame.narrow,group=frame.count>1;
        const auto& framing=frame.framing;
        if(reset){hold=0;shoulder=0;travel=0;boom=0;turn=coast=pace=crane=braking=0;}
        const float k=1-expf(-dt*7);
        float speed=frame.speed;
        if(speed>.8f)coast=.68f;
        else coast=max(0.f,coast-dt);
        travel+=k*(max(sat(speed/.95f),smooth(coast/.39f))-travel);
        float diff=atan2f(frame.velocity.y,frame.velocity.x)-yaw;
        const float inputAngle=frame.inputStrength>.12?atan2f(frame.intent.y,frame.intent.x)-yaw:diff;
        const float rot=smooth((.8f-min(cosf(inputAngle),cosf(diff)))*.65f)*sat(max(speed*.36f,(float)frame.inputStrength));
        turn+=(rot-turn)*(1-expf(-dt*(rot>turn?13.f:3.f)));
        V subject=frame.target;
        // Fast travel needs a longer view. Filter changes in gait independently
        // of limb oscillation. The camera must never orbit with the gaze.
        pace+=k*(sat((speed-1.6f)*.33f)-pace);
        const float elevated=compact?.63f:.57f;
        const float scope=(!nearEntrance&&porch<.1f)?pace:0.f;
        const float slender=sat((.96f-float(w)/h)*2.1f);
        // The turn request is immediate. The operator responds with a
        // slower crane, independent of the locomotion solver.
        float request=manualLens?0.f:compact?smooth(turn*3.4f):turn;
        crane+=clamp(request-crane,-dt*2.15f,dt*2.45f);
        const float action=max(travel,porch);
        if(action>.001f){
            anchor=anchor+(subject-anchor)*(.86f*action);
            anchor.z+=.22f*travel*(1-porch);
        }
        float span=hypotf(anchor.x-eye.x,anchor.y-eye.y);
        if(!freedom&&(span>14||span<.1f))return;
        // On a wooded slope keep the far ground in view even before
        // the first step. Exclude panorama and manually chosen angles.
        float hillside=(!freedom&&!manualLens&&frame.steep&&span<10.f)?1.f:0.f;
        // A low branch is more likely to cross the face if the camera
        // cranes up when a walker is blocked by a tree. Keep the shot in
        // the understory as the walker slows and the turn begins.
        float sheltered=hillside>0&&!compact?smooth((pace-.1f)/.46f)*smooth((4.8f-speed)/2.9f):0.f;
        braking=max(braking*expf(-dt*2.7f),sheltered);
        if(hillside>0)eye.z=max(eye.z,anchor.z+span*.85f);
        if(action>.001f){
            float len=hypotf(span,eye.z-anchor.z);
            float slope=lerp1(pitch,min(pitch,-elevated),travel);
            if(hillside>0)slope=min(slope,-.76f);
            if(!nearEntrance&&porch<.1f){
                slope=max(-1.26f,slope-crane*(compact?.61f:.48f));
                len+=scope*(compact?1.38f:1.04f)+slender*scope*1.25f;
                len+=crane*(compact?3.55f:2.f);
            }
            if(compact&&turn>.015f&&!nearEntrance&&!manualLens){
                // During a reversal the companion can cross the small subject in
                // projection. Let the view rise before their paths coincide.
                float cross=crane;
                slope=lerp1(slope,min(slope,-1.23f),cross);
            }
            if(hillside>0&&!compact){
                float shelter=max(braking,smooth((turn-.015f)/.14f)*travel);
                slope=lerp1(slope,-.505f,shelter);
                len=lerp1(len,min(5.6f,len),shelter);
            }
            if(nearEntrance||porch>.4f)slope=lerp1(slope,-.39f,porch);
            if(inside)len=min(len,2.4f);
            if(narrow)len=lerp1(len,2.23f,porch);
            span=max(.45f,len*cosf(slope));
            eye.z=anchor.z-len*sinf(slope);
            if(nearEntrance||porch>.7f)eye.z=min(eye.z,subject.z+(compact?1.68f:1.04f));
        }
        // Interpolate the arc, not the chord through the player. Keep
        // collision sweeps and the usual heading controller in charge.
        if(freedom>0){
            float len=hypotf(span,eye.z-anchor.z);
            float slope=atan2f(anchor.z-eye.z,span);
            len=lerp1(len,framing.distance,freedom);
            slope=lerp1(slope,framing.pitch,freedom);
            anchor=anchor+(subject-anchor)*freedom;
            span=max(.34f,len*cosf(slope));
            eye.z=anchor.z-len*sinf(slope);
            focal=lerp1(focal,max(w*.635f,h*.89f),freedom);
        }
        const auto profile=space.columns;
        V columns[48];
        const int n=clamp(space.collect(anchor,span,columns,48),0,48);
        auto solid=[&](V p){
            if(space.solid(p))return true;
            for(int i=0;i<n;++i){
                auto d=p-columns[i];
                if(d.x*d.x+d.y*d.y<profile.radiusSquared&&d.z<profile.height)return true;
            }
            return false;
        };
        hold=max(0.f,hold-dt);
        float score=-1e6f,best=0;
        const float dz=eye.z-anchor.z;
        // Preserve an off-axis sightline over the shoulder, including a stop
        // before opening a door. The neutral manual lens keeps its direction.
        float defaultSide=(!manualLens&&span>3.9f&&span<9.5f&&pitch<-.05f&&pitch>-.38f)?(compact?.27f:.235f):0;
        const float preferable=manualLens?0.f:lerp1(defaultSide,(nearEntrance?.66f:compact?.42f:.68f),travel);
        // Keep a useful lateral baseline while departing or braking.
        const float sideRoom=(!nearEntrance&&!manualLens&&!compact&&hillside==0)?slender:0;
        // Score the next steps against actual obstructions, not just
        // the eye-to-back ray. Reject a shoulder blocked by the companion.
        V lead{float(frame.velocity.x),float(frame.velocity.y),0};
        // Poodle-height view. Keep the ray to the body clear of nearby
        // trees too, because focus drifts with respect to the actual body.
        bool lowFollow=compact&&!nearEntrance&&!manualLens&&n>0;
        auto inspect=[&](float side,V& dest){
            float angle=yaw+side;
            V ray{-span*cosf(angle),-span*sinf(angle),dz};
            float length=span;
            for(float l=.18f;l<span+.14f;l+=.115f){
                V p=anchor+ray*(l/span);
                if(solid(p)){length=max(.11f,l-.24f);break;}
            }
            dest=anchor+ray*(length/span);
            if((manualLens||(freedom>.9f&&framing.pitch<-1.15f))&&side==0&&length>=span-.01f)return 1.f;
            auto obstruction=[&](V xy,float z,float tall,float radius){
                V d=dest-subject;
                V q{float(xy.x)-subject.x,float(xy.y)-subject.y,0};
                const float f=dot(q,d)/max(.001f,d.x*d.x+d.y*d.y);
                if(f<.012f||f>1.09f)return 0.f;
                const float h=subject.z+f*d.z-z;
                const float r=hypotf(q.x-d.x*f,q.y-d.y*f);
                return sat((radius+.22f-r)*4)*sat((tall+.64f-h)*3.f)*sat((h+.44f)*4);
            };
            float bodyCost=0;
            if(lowFollow||hillside>0){
                for(int j=0;j<n;j++){
                    V v=dest-subject,u=columns[j]-subject;
                    float m=(v.x*u.x+v.y*u.y)/max(.001f,sq(v.x)+sq(v.y));
                    if(m>0&&m<1)
                        bodyCost=max(bodyCost,1.9f*sat((profile.subjectClearance-hypotf(u.x-v.x*m,u.y-v.y*m))*5));
                }
            }
            float covered=0;
            for(int j=0;j<frame.count;j++){
                const auto& body=frame.companions[j];
                covered=max(covered,obstruction(body.feet,body.feet.z,body.height,body.radius));
            }
            float cost=bodyCost+2.1f*(1-length/span)+.45f*abs(abs(side)-preferable)+.096f*abs(side-shoulder)+1.62f*covered;
            if(travel>.15f){
                // Check the projected separation of the feet from the next steps.
                const float along=cosf(diff-side),dist=max(.3f,length);
                float horizontal=abs(sinf(diff-side));
                for(float h:{.4f,.8f,1.2f}){
                    float advance=min(7.f,speed*h);
                    float space=advance*horizontal*dist/max(.12f,dist+advance*along);
                    float base=compact?.215f:.31f;
                    cost+=travel*.164f*sat((base+.14f-space)*6)*sat((.65f-abs(side))*4);
                }
            }
            if(!nearEntrance&&travel>.2f){
                for(float h:{.4f,.8f,1.2f}){
                    V ground=subject+lead*h;ground.z=float(frame.floor)+.1f;
                    auto block=[&](V xy,float bottom,float top,float radius){
                        V v=dest-ground;
                        float dx=float(xy.x)-ground.x,dy=float(xy.y)-ground.y;
                        float a=(v.x*dx+v.y*dy)/max(.001f,sq(v.x)+sq(v.y));
                        if(a<0||a>1)return 0.f;
                        float z=ground.z+a*v.z;
                        return sat((top-z+.12f)*5.f)*sat((z-bottom+.12f)*5.f)*sat((radius+.11f-hypotf(dx-v.x*a,dy-v.y*a))*6);
                    };
                    float overlap=0;
                    for(int j=0;j<frame.count;j++){
                        const auto& body=frame.companions[j];
                        overlap=max(overlap,block(body.feet,body.feet.z,body.feet.z+body.routeHeight,body.routeRadius));
                    }
                    cost+=.37f*overlap;
                }
            }
            if(hold>0&&side*shoulder<0)cost+=.37f;
            if(sideRoom>0&&travel>.025f)
                cost+=sideRoom*max(0.f,.54f-abs(side))*.87f;
            // Do not orbit across the destination merely to preserve boom length.
            if(!nearEntrance)cost+=(.66f+.55f*slender)*max(0.f,abs(side)-.47f);
            if(!nearEntrance&&frame.steep&&!manualLens){
                // Include the trunk-to-route rays even when starting from rest.
                // A close but clear lateral shot beats standing in the crown.
                V ahead{cosf(yaw),sinf(yaw),0};
                if(speed>.4f)ahead=lead*(1/speed);
                float blocked=0;
                for(float h:{1.65f,3.8f,5.6f}){
                    V at=subject+ahead*h;
                    V line=dest-at;
                    float norm=1/max(.01f,sq(line.x)+sq(line.y));
                    float obstruction=0;
                    for(int j=0;j<n;++j){
                       V d=columns[j]-at;
                       float u=(d.x*line.x+d.y*line.y)*norm;
                       if(u<=0||u>=1)continue;
                       V gap=d-line*u;
                       obstruction=max(obstruction,sat((profile.routeClearance-hypotf(gap.x,gap.y))*3));
                    }
                    blocked+=obstruction;
                }
                cost+=.56f*blocked+.92f*max(0.f,abs(side)-.34f);
                cost+=.34f*max(0.f,abs(side)-.12f)*slender;
                cost+=2.6f*sat((2.35f-length)*1.5f);
            }
            if(!nearEntrance&&travel>.21f&&side*boom<0&&abs(boom)>.19f&&abs(diff)<.98f)cost+=.29f;
            if(lowFollow){
                // Lead with the open side at low height. Avoid a sudden
                // shoulder exchange as the human companion catches up.
                cost+=.39f*max(0.f,.46f-abs(side));
                if(side>0)cost+=.067f;
            }else if(side<0)cost+=.012f;
            return -cost;
        };

        for(float side:{0.f,.22f,-.22f,.39f,-.39f,.55f,-.55f,.81f,-.81f,1.22f,-1.22f,1.62f,-1.62f,2.13f,-2.13f,2.64f,-2.64f,Pi}){
            V candidate{};
            float value=inspect(side,candidate);
            if(value>score){score=value;best=side;}
            if(side==0&&score>-.001f)break;
        }
        space.steer(best,yaw,travel,anchor,span,inspect);
        if(best*shoulder<0||(!shoulder&&best))hold=1.1f;
        shoulder=best;
        if(!manualLens&&slender>.2f&&abs(best)>.8f&&span>3.f){
            V otherSide{};float alt=inspect(-best,otherSide);
            if(alt>score-.34f&&cosf(inputAngle+best)>cosf(inputAngle-best))best=-best;
        }
        space.exit(best,yaw,anchor,span,inspect);
        // A decelerating walker can mask the destination exactly at
        // a fork. Keep the shoulder on the already selected side.
        if(!manualLens&&!compact&&!nearEntrance&&!hillside&&group&&speed>1.2f&&travel>.7f&&abs(boom)>.21f){
           const float separation=atan2f(sinf(best-diff),cosf(best-diff));
           if(abs(separation)<.34f){
              float aim=best+copysignf(.34f-abs(separation),boom);
              V trial{};inspect(aim,trial);
              if(hypotf(trial.x-anchor.x,trial.y-anchor.y)>span*.93f)best=aim;
           }
        }
        // When following a straight approach at walking speed, avoid
        // crossing the subject's back at the moment the run slows down.
        if(!manualLens&&!compact&&!nearEntrance&&!hillside&&speed>1.3f&&speed<4.2f&&travel>.8f&&abs(boom)>.24f&&cosf(diff)>.96f&&boom*best<=0&&crane<.06f
           &&group&&frame.spacing>1.5){
            V trial{};float keep=copysignf(.49f,boom);
            inspect(keep,trial);
            if(hypotf(trial.x-anchor.x,trial.y-anchor.y)>.9f*span)best=keep;
        }
        // Preserve lateral separation between the guide and the ground
        // beyond a running companion on a narrow portrait screen.
        if(!manualLens&&!nearEntrance&&!compact&&!hillside&&slender>.46f&&group&&abs(best)>.16f&&abs(best)<.70f){
            float aim=best+copysignf(.17f*smooth((slender-.46f)/.50f)*scope*smooth((speed-3.1f)/2.8f)*smooth((1.68f-frame.spacing)/.23f),best);
            V trial{};inspect(aim,trial);
            if(hypotf(trial.x-anchor.x,trial.y-anchor.y)>.94f*span)best=aim;
        }
        float delta=atan2f(sinf(best-boom),cosf(best-boom));
        if(reset||dt<=0)boom=best;
        else {
            // A companion crossing a steep approach gives rapidly
            // alternating candidate sides. Dampen the boom during braking.
            float rate=3.3f-2.1f*smooth(braking/.32f);
            boom+=clamp(delta*(1-expf(-dt*10)),-rate*dt,rate*dt);
        }
        if(abs(delta)<.012f)boom=best;
        space.limit(boom,yaw,travel);
        inspect(boom,eye);
        // A trunk can enter the swept arc even with both ends clear. Steer
        // around the nearest tangent instead of collapsing into the avatar.
        if(!nearEntrance&&n&&hypotf(eye.x-anchor.x,eye.y-anchor.y)<min(2.4f,span*.67f)){
            for(float shift:{.075f,-.075f,.15f,-.15f,.23f,-.23f,.32f,-.32f}){
                V tangent{};inspect(boom+shift,tangent);
                if(hypotf(tangent.x-anchor.x,tangent.y-anchor.y)>min(3.f,span*.72f)){
                    eye=tangent;boom+=shift;break;
                }
            }
        }
        float routeYaw=yaw;
        float reach=hypotf(eye.x-anchor.x,eye.y-anchor.y);
        if(!manualLens&&nearEntrance&&inside)focal*=1-slender*.21f;
        float sideAim=clamp(boom,-.61f,.61f)*.17f*travel;
        yaw+=boom-sideAim;
        if(freedom>0||action>.001f||boom!=0||reach<span-.01f||hillside>0){
            pitch=atan2f(anchor.z-eye.z,reach);
            if(!nearEntrance){
                focal*=1-.24f*turn-.122f*scope;
                if(!manualLens)focal*=1-slender*(.14f+.064f*travel+(compact?.16f:.039f)*turn);
                // Keep the new direction on screen through the braking arc.
                if(scope>.001f&&!freedom){
                    float forward=cosf(inputAngle-boom);
                    float leadAngle=atan2f(sinf(diff-boom)*1.6f,max(2.f,reach+forward*1.6f));
                    yaw+=clamp(leadAngle,-.17f,.17f)*scope;
                    pitch+=clamp(forward*.069f,-.1f,.075f)*scope*(1-turn);
                    if(compact)pitch-=.087f*crane;
                }
            }
            float vertical=hypotf(reach,max(.01f,eye.z-anchor.z));
            focal=min(focal,h*max(.34f,vertical*(compact?.71f:.335f)));
            if(!manualLens&&!compact&&(hillside>0||inside||(!nearEntrance&&travel>.01f))){
                // Fit a forward strip in angular space. Keep the body on the
                // inside third of the frame through an off-axis corner.
                float aim=routeYaw;
                if(speed>.2f)aim+=atan2f(sinf(diff),cosf(diff))*sat(speed/1.35f);
                float step=inside?2.36f:hillside>0?4.7f:clamp(speed*.88f,1.3f,6.45f);
                V ahead=subject+V{cosf(aim)*step,sinf(aim)*step,-.84f};
                auto angleTo=[&](V target){
                    V a=target-eye;
                    float lateral=-sinf(yaw)*a.x+cosf(yaw)*a.y;
                    float depth=(cosf(yaw)*a.x+sinf(yaw)*a.y)*cosf(pitch)+sinf(pitch)*a.z;
                    return atan2f(lateral,max(.12f,depth));
                };
                float near=angleTo(subject),far=angleTo(ahead);
                float margin=atan2f(.38f*w,focal);
                float correction=copysignf(max(0.f,abs(far)-margin),far);
                float limit=clamp(margin+copysignf(1,correction)*near,0.f,.31f);
                float fill=hillside>0?1.f:inside?slender:travel;
                yaw+=fill*clamp(correction/max(.66f,cosf(pitch)),-limit,limit);
                if(hillside>0)focal*=.89f;
                else if(!nearEntrance && slender>.01f){
                    // Reserve space to the outside of an upcoming bend,
                    // retaining the current gaze on a deliberate stop.
                    focal*=1-.12f*slender*scope;
                }
                if(inside)focal*=1-.09f*slender;
            }
        }

        if(freedom>0){
            // Preserve a strip of sky without lowering the boom into
            // the ground. On an uphill bank aim back at the guide.
            float lift=0;
            V ray=eye-anchor;
            for(int j=1;j<=20;++j){
                float u=j*.05f;
                V q=anchor+ray*u;
                lift=max(lift,(space.elevation(q.x,q.y)+.54f*u-q.z)/u);
            }
            eye.z+=lift*freedom;
            float depth=hypotf(reach,eye.z-anchor.z);
            // Do not add a second horizontal lead on a narrow phone.
            // Keep the focus on the active figure even on a steep orbit.
            float axis=atan2f(anchor.y-eye.y,anchor.x-eye.x);
            yaw+=freedom*atan2f(sinf(axis-yaw),cosf(axis-yaw));
            float room=lerp1(.155f,.083f,smooth((-framing.pitch-.36f)*1.3f));
            float margin=clamp(.32f-(compact?.34f:1.04f)*focal/(h*max(.3f,depth)),0.f,room);
            pitch=lerp1(pitch,atan2f(anchor.z-eye.z,reach)+atan2f(h*margin,focal),freedom);
        }
    }
};
 } // namespace engine3d
