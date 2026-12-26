// Screen direction follows the water. Path, contact effects, lens and gaze
// use the same timed marks in metres. Only the dog initiates the jump.
namespace riva {
struct Mark {float t,x,y;};
constexpr Mark path[]={
 {0,-8.66f,2.77f},{.58f,-8.34f,2.44f},{1.59f,-6.45f,1.71f},
 {1.94f,-6.28f,1.48f},{2.31f,-6.62f,1.37f},{3.29f,-8.21f,.76f},
 {4.32f,-8.22f,.72f},{4.78f,-8.28f,.61f},{5.37f,-8.29f,.61f},
 {5.87f,-8.72f,.89f},{6.41f,-9.21f,1.73f},{6.67f,-9.04f,1.94f},
 {6.93f,-8.65f,1.70f},{7.23f,-8.33f,.98f},{7.54f,-8.14f,-.21f},
 {7.74f,-7.95f,-.56f},{7.96f,-7.71f,-.48f},{8.27f,-7.68f,.44f},
 {8.63f,-7.54f,1.26f},{9.04f,-7.29f,1.57f},{9.41f,-7.06f,1.42f},
 {9.90f,-7.27f,1.13f},{10.81f,-7.31f,1.12f},{11.33f,-7.6f,1.36f},
 {12.27f,-9.39f,2.52f},{12.58f,-9.61f,2.83f},{15.8f,-9.61f,2.83f},
 {16.32f,-9.18f,2.43f},{16.78f,-8.68f,2.38f},{17.65f,-7.51f,3.55f},
 {18,-7.38f,3.69f}
};
V track(float u){
 int last=int(size(path))-1,i=0;
 while(i<last-1&&u>path[i+1].t)++i;
 auto a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(last,i+2)];
 float len=c.t-b.t,f=sat((u-b.t)/len);
 auto axis=[&](float x,float y,float z,float w){
   auto slope=[](float x,float y){return x*y<=0?0.f:2*x*y/(x+y);};
   float m=slope((y-x)/max(.001f,b.t-a.t),(z-y)/len);
   float n=slope((z-y)/len,(w-z)/max(.001f,d.t-c.t));
   return lerp1(y,z,smooth(f))+len*f*(1-f)*(m*(1-f)-n*f);
 };
 float x=axis(a.x,b.x,c.x,d.x),y=axis(a.y,b.y,c.y,d.y);
 V p=surfaceMark(x,y);
 float flight=sat((u-7.22f)/.33f);
 // Short bound from a crouch. Feet leave at different times.
 float bottom=max(-.157f,p.z);
 float arcHeight=lerp1(.054f,-.132f,flight)+.534f*flight*(1-flight);
 p.z=lerp1(bottom,arcHeight,fur::beat(u,7.15f,7.22f,7.55f,7.66f))
     -.032f*fur::beat(u,7.55f,7.65f,7.74f,7.92f);
 p.z+=.125f*fur::beat(u,14.73f,15.14f,15.47f,15.77f);
 return p;
}
float angle(float a,float b,float w){return a+atan2f(sinf(b-a),cosf(b-a))*w;}
// Choreograph curves with a continuous angular velocity at stops.
// In particular atan2(0,0) must not send the nose east during a pause.
float bearing(float u){
 constexpr Beat keys[]={{0,-.44f},{1.35f,-.35f},{1.67f,-.54f},{1.97f,-1.92f},
 {2.35f,-2.83f},{2.91f,-2.78f},{3.47f,-1.53f},{4.32f,-1.41f},{5.22f,-1.61f},
 {5.69f,-3.02f},{6.04f,2.14f},{6.27f,1.93f},{6.60f,.48f},{7.03f,-1.19f},
 {7.56f,-1.39f},{7.72f,-.48f},{7.91f,.64f},{8.27f,1.47f},{8.87f,1.12f},
 {9.28f,-.03f},{9.89f,-1.9f},{10.67f,-1.88f},{11.36f,-3.78f},
 {11.95f,2.56f},{12.52f,2.34f},{15.50f,2.34f},{16.04f,3.98f},{16.46f,5.84f},
 {16.98f,.54f},{17.53f,.85f},{18,.31f}};
 return heading(u,keys);
}
Pose riverPose(float u){return {track(u),bearing(u)};}
Pose dashPose(V base,float u){
 float f=smooth((u-.22f)/.79f),b=smooth((u-1.11f)/1.07f);
 float curve=smooth((u-.76f)/.52f);
 V toe=base+V{.94f+2.86f*(f-b)+.175f*sinf(Pi*curve),
               -.21f-.48f*curve*(1-b)+.125f*sinf(Pi*f),0};
 constexpr Beat keys[]={{0,Pi},{.37f,.06f},{.80f,-.09f},{1.07f,-1.68f},{1.33f,-3.23f},{1.81f,2.94f},{2.16f,Pi}};
 return {surfaceMark(toe.x,toe.y),heading(u,keys)};
}
V man(){return surfaceMark(-10.08f,3.30f);}
void branch(V p,float yaw){
 Rig twig(p,yaw);twig.link(0x743c1f,{0,-.196f,0},{.017f,.199f,.017f},.018f);
 twig.link(0xc98949,{.006f,.033f,.01f},{-.069f,.142f,.063f},.011f);
 twig.ball(0xf5c886,{0,-.197f,0},{.015f,.005f,.015f});
 twig.ball(0x859550,{-.071f,.121f,.058f},{.039f,.013f,.009f},.62f);
}
void drops(V origin,float time,float power,int count,int seed){
 for(int i=0;i<count;i++){
   float w=(i*17%29)/29.f;
   float t=time-w*.17f;
   if(t<0||t>.71f)continue;
   float h=origin.z+t*power*(1.12f+1.6f*w)-4.905f*t*t;
   float l=t*power*(.52f+1.77f*(i%7)/7);
   Rig spray(origin,i*2.39996f+seed);
   V pt=spray.pos(l,0,h-origin.z);
   if(pt.z<max(0.f,float(garden::walk({pt.x,pt.y}))))continue;
   float r=(.0032f+.0064f*w)*(1-smooth(t/.65f));
   r*=.64f+.41f*sq(sinf(i*16.7f+seed));
   spray.ball(i%4?(i%3?0x9accd4:0xe5f8ee):0xffefb5,{l,0,h-origin.z},{r,r,r*(1.04f+abs(.3f-t)*4.3f)},0,6);
 }
}
void friends(float u){
 int old=trail::chosenDog;
 for(int i=0;i<2;++i){
   float v=u-i*.42f;
   float x=-6.93f+1.25f*i+.67f*sinf(v*1.76f+i);
   float y=3.55f-5.31f*smooth((v+.04f)/1.62f)+.53f*cosf(v*1.88f+i);
   V at=surfaceMark(x,y);at.z=max(-.179f,at.z);
   float a=angle(-1.6f,atan2f(-sinf(v*1.88f+i),cosf(v*1.76f+i)),smooth((v-1.21f)*2));
   trail::chosenDog=i+1;
   dogModel(Rig(at,a),t*13,.97f,sat(-at.z*4.f));
   drops({x,y,.046f},v-1.11f,.88f,22,6+i);
 }
 trail::chosenDog=old;
}
void action(float u){
 V at=track(u),p=man();float a=bearing(u);
 static Steps<2160> cycle;auto motion=cycle.solve(u,riverPose);



 troupe::watch=at;
 troupe::person(Rig(p,-.78f),false,0,0,0);
 friends(u);
 troupe::poodle(Rig(at,a),motion.phase,motion.pace,sat(-at.z*5.f),&motion);
 drops({-8.06f,-.31f,.008f},u-7.52f,1.02f,38,1);
 drops({-7.71f,.21f,.015f},u-8.22f,.78f,29,2);
 for(int j=0;j<7;j++)drops(at+V{0,0,.26f*trail::MirtillaScale},u-12.87f-j*.109f,.89f,18,j);
 // The first splash breaks into short crests and spent foam.
 for(int i=0;i<32;++i){
   float age=u-7.53f-.017f*(i%6);
   if(age>0&&age<.74f){
     float f=age/.74f,k=1-f,h=(.05f+.021f*(i%5))*sinf(Pi*min(1.f,age*2.7f));
     Rig ring({-8.06f,-.31f,.012f},i*2.3999f);
     ring.ball(0xe4f6e8,{.14f+f*.79f,0,h*.45f},{.011f*k,.024f*k,.007f+h*.27f},.47f,6);
   }
 }
 V wood=surfaceMark(-9.78f,3.33f)+V{0,0,.042f};
 float take=smooth((u-15.53f)/.31f);
 branch(wood+(toyJaw-wood)*take,angle(.29f,toyAngle,take));
}
// Cut on the glance and on the splash. A fixed side of the water axis
// keeps the return direction and Elio's position readable across cuts.
void lens(float u,V& aim,float& yaw,float& pitch,float& distance,float aspect){
 auto p=track(u);V point=p+V{0,0,.25f};
 float w=smooth((u-16)/2);
 if(u<3.22f){
   aim=point*.70f+V{-7.28f,.65f,.34f}*.30f;
   yaw=1.28f-.20f*smooth(u/3.2f);pitch=-.43f;distance=3.25f-.26f*u;
 }else if(u<5.55f){
   aim=point+V{0,-.09f,0};yaw=.98f;pitch=-.14f;distance=1.48f-.22f*smooth((u-3.23f)/2.3f);
 }else if(u<8.95f){
   aim=V{-8.32f,.53f,.12f}*.31f+point*.69f;
   yaw=-.19f;pitch=-.56f+.34f*smooth((u-5.6f)/1.5f);distance=3.12f-1.28f*smooth((u-5.8f)/1.7f);
 }else if(u<11.1f){
   aim=point+V{0,-.16f,0};yaw=.48f;pitch=-.28f;distance=1.63f+.32f*smooth((u-9.f)/2);
 }else if(u<14.56f){
   float pan=smooth((u-11.14f)/1.6f);
   aim=point*(1-.38f*pan)+(man()+V{0,0,.86f})*(.38f*pan);
   yaw=1.74f+.22f*pan;pitch=-.19f;distance=2.71f-.66f*pan;
 }else if(u<15.85f){
   aim=man()+V{.31f,-.26f,.62f};yaw=1.51f;pitch=-.12f;distance=1.95f;
 }else{
   aim=point*.56f+V{-8.53f,2.12f,.75f}*.44f;yaw=-.24f+.92f*w;pitch=-.32f-.12f*w;distance=4.1f+3.45f*w;
 }
 distance*=max(1.f,.78f/aspect);
}
}
