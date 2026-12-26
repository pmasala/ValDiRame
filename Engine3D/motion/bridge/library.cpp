#include "Forecast.h"
#include "PortraitFlow.h"
#include "Kinetics.h"
using namespace engine3d;
using namespace engine3d::motion;
struct Player {Secondary spine;Attention attention;Forecast forecast;};
static Player state;
static float io[128];
static V get(int i){return {io[i],io[i+1],io[i+2]};}
static void put(int i,V p){io[i]=p.x;io[i+1]=p.y;io[i+2]=p.z;}
#define PUBLIC(name) extern "C" __attribute__((export_name(#name)))
PUBLIC(scratch) float* scratch(){return io;}
PUBLIC(reset) void reset(){state={};}
PUBLIC(swing) void swing(){
 auto s=transfer(io[0],io[1],io[2],io[3],io[4],io[5]);
 io[0]=s.forward;io[1]=s.height;io[2]=s.angle;
}
PUBLIC(settle) void settle(){
 io[0]=restBlend(io[0],io[1],io[2],io[3]);
}
PUBLIC(ground) float ground(){
 V g=get(0);
 auto sole=Sole::fit({},{1,0,0},{0,1,0},.025f,[g](V p){return dot(g,p);},io[3],io[4]);
 return sole.lift(io[5],io[6],io[7],io[8]);
}
PUBLIC(chain) void chain(){
 auto s=state.spine.solve(io[0],io[1],io[2],io[3],io[4]!=0);
 io[0]=s.front;io[1]=s.back;io[2]=s.throat;io[3]=s.drop;io[4]=s.sweep;
}
PUBLIC(attend) void attend(int event){
 auto p=state.attention.track(event,io[0],io[1],io[2],io[3]);
 io[0]=p.eye;io[1]=p.pitch;io[2]=p.turn;io[3]=p.tip;
 io[4]=p.shoulder;io[5]=p.arch;io[6]=p.lid;
}
PUBLIC(portrait) void portrait(){
 put(0,skinLight({get(0),io[3],io[4],io[5],io[6],io[7],io[8]},io[9],io[10],io[11]));
}
PUBLIC(cornea) void cornea(){put(0,irisLight(get(0),io[3],io[4],io[5],io[6],io[7]));}
PUBLIC(strand) void strand(){put(0,filament({get(0),io[3],io[4],io[5],io[6]},io[7],io[8],io[9],io[10]));}
PUBLIC(coat) void coat(){
 auto r=curl(get(0),get(3),get(6),get(9),io[12],io[13],io[14],io[15],io[16],io[17]);
 put(0,r.centre);put(3,r.span);io[6]=r.edge;io[7]=r.highlight;
}
PUBLIC(compose) int compose(int count,int manual){
 if(count<0||count>14)return 0;
 Forecast::Sample targets[14];
 for(int j=0;j<count;j++){
    int i=25+j*7;targets[j]={{get(i),get(i+3)},io[i+6]};
 }
 auto shot=state.forecast.frame({get(0),io[3],io[4],io[5]},io[6],io[7],io[8],
           {get(9),get(12)},{get(15),get(18)},targets,count,
           {io[21],io[22],io[23],io[24]},manual!=0);
 put(0,shot.eye);io[3]=shot.yaw;io[4]=shot.pitch;io[5]=shot.lens;
 return 1;
}
