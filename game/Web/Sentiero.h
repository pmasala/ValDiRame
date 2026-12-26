#pragma once
// The same encounter geometry in software, reflection, depth and colour passes.
inline void alongTrail(){
 const auto& cue=partner.signal;
 if(!cue.guest||scene.chapter||portraitMode)return;
 V p=surfaceMark(cue.mark.x,cue.mark.y);
 if(!cam.intersects(p+V{0,0,1},{1.6f,1.6f,1.6f}))return;
 Rig r(p,cue.facing);
 float age=cue.guestTime,answer=cue.reply?smooth(cue.answerTime/.81f):0;
 if(cue.guest==1||cue.guest==7){
    visitor(p,cue.facing,4);
    if(cue.guest==7)umbrella(r,smooth((age-1.6f)/.72f));
    else{
      // The baker always has a floury thumb and a basket of warm rolls.
      r.ball(0x875026,{.35f,.21f,.865f},{.21f,.24f,.122f});
      r.ball(0xc78c44,{.35f,.21f,.92f},{.237f,.26f,.054f});
      for(int i=-1;i<=1;i++){
        r.ball(0xf5c777,{.36f,.21f+i*.119f,.972f},{.176f,.073f,.067f});
        for(int j=-1;j<=1;j++)r.ball(0xaf6b31,{.36f+j*.07f,.21f+i*.119f,1.034f},{.009f,.045f,.006f});
      }
    }
 }else if(cue.guest==2){
    visitor(p,cue.facing,5);
    // Her dog is a guest. Scope breed selection to this draw only.
    int save=trail::chosenDog;trail::chosenDog=1;
    auto b=r.pos(.11f,-.89f,0);b=surfaceMark(b.x,b.y);
    dogModel(Rig(b,cue.facing+.32f*sinf(age*2)),age*4,0,0);
    trail::chosenDog=save;
 }else if(cue.guest==3||cue.guest==5){
    // A maple clapper on the path up. The same copper thread above the snow.
    float h=cue.guest==3?1.18f:.86f;
    r.link(0x72463a,{0,0,0},{0,0,h},.046f);
    r.ball(0xc6924b,{0,0,h},{.066f,.067f,.051f});
    if(cue.guest==3){
      r.link(0xad783b,{0,0,h-.05f},{0,.49f,h-.05f},.036f);
      for(int i=1;i<=3;i++){
        float y=i*.123f,z=h-.53f+.04f*i,slide=.079f*sinf(age*6-i*.91f);
        r.link(0x492c28,{0,y,h-.05f},{0,y+slide,z+.17f},.009f);
        r.link(i==2?0xd4a15b:0xae6138,{0,y+slide,z+.17f},{0,y+slide,z-.16f},.037f);
      }
    }
    const float top=h-.16f;
    for(int i=0;i<11;++i){
      auto band=[&](int j,float dz){
        float u=j/11.f;
        if(cue.guest==5&&cue.reply==1)u*=.58f+.42f*answer;
        return r.pos(.045f+u*.16f,.72f*u,top+dz-.16f*u+.086f*u*sinf(9*u-age*6));
      };
      quad(band(i,0),band(i+1,0),band(i+1,.083f),band(i,.083f),lit(i%4?0xb53322:0xeb8235,r.distance));
    }
 }else if(cue.guest==4||cue.guest==6){
    visitor(p,cue.facing,1);
    if(cue.guest==4){
      // A loose wooden spoke rocks to a stop beside Aldo’s boot.
      auto b=r.pos(.86f-.23f*answer,.13f,0);b=surfaceMark(b.x,b.y);
      Rig spoke(b,cue.facing+1.23f+.29f*answer);
      spoke.link(0xb17b3d,{-.34f,0,.042f},{.34f,0,.042f},.034f);
      spoke.ball(0xf1ba59,{.29f,0,.042f},{.064f,.044f,.045f});
    }
 }
}
