#pragma once
#include "CanineMesh.h"
namespace fur {
inline float beat(float x,float a,float b,float c,float d){
    return smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)));
}
struct Dog {
    int id=trail::chosenDog;
    bool clo=id==0,honey=id==1,pepe=id==2,snow=id==3,collie=id==4,orso=id==5;
    const trail::DogShape& d=trail::dogShape();
    const trail::Temper& nature=trail::temperament[id];
    const trail::Reaction& mood=partner.response;
    const trail::Fetch& play=partner.game;
    float k=d.scale,wet=partner.wet,pet=partner.stroke,run=partner.run[1],alert=partner.attention;
    float sniff=play.phase?play.down():partner.nose;
    float shake=sinf(Pi*partner.shake/1.05f),wriggle=shake*sinf(t*35);
    float sit=mood.sit,paw=mood.paw,joy=mood.joy;
    float tempo=nature.tempo,clock=t*tempo+id*.47f;
    float blink=1,lean=0,turn=0,tilt=0,smile=0,breath=0,ears=0,bow=0,wiggle=0;
    float hs=d.head*(clo?1.06f:honey?1.07f:1.04f);
    Color body=Color(d.coat)*(1-.23f*wet),light=Color(d.trim)*(1-.20f*wet);
    Color ear=Color(d.ear)*(1-.19f*wet),sock=Color(d.sock)*(1-.22f*wet);
    Color mask=pepe?Color(0xbd672f):orso?Color(0x5b332b):body;
    Color bib=clo?mix(body,light,.17f):light;
    float torso=orso?.266f:snow?.242f:clo?.207f:honey?.22f:.186f;
    void animate(float move,float stride,float swim){
        using F=trail::Fetch;
        float phase=fmodf(clock+1.4f,8.35f),live=1-move;
        float listen=beat(phase,1.3f,1.68f,2.4f,2.84f)-.8f*beat(phase,5.08f,5.5f,6.04f,6.57f);
        float greeting=mood.greeting>0?beat(4.2f-mood.greeting,.24f,.69f,2.52f,3.54f):0;
        if(portraitMode){
            float preview=fmodf(t,9.3f);
            sit=beat(preview,3.24f,4.07f,7.35f,8.04f);
            paw=sit*beat(preview,4.36f,4.89f,5.92f,6.4f);
            joy=.57f+paw*.36f;greeting=.37f+.53f*paw;
        }
        float rest=live*(1-swim)*(1-shake)*(1-sniff)*(1-pet);
        float focus=play.phase?0.f:rest;
        float curiosity=nature.curiosity*(listen*.25f*(1-greeting)+greeting*.32f);
        float settle=beat(float(mood.greeting),.99f,1.25f,1.75f,1.98f);
        tilt=(curiosity*focus+.16f*pet*sinf(6.7f*t)-mood.bank*.69f+.33f*wriggle
               +.075f*play.tug()+.045f*move*sinf(stride))*(1-swim);
        turn=(portraitMode?.46f:mood.look)+focus*(.122f*sinf(clock*1.72f)+.10f*listen)
             +.34f*wriggle+.14f*sniff*cosf(t*5.7f)+play.wiggle()+.20f*mood.bank;
        if(play.phase)turn=.037f*move*sinf(stride)+play.wiggle();
        if(mood.greeting>0){
            turn=turn*(1-.89f*greeting)+.43f*greeting;
            tilt+=.10f*beat(float(mood.greeting),1.85f,2.1f,2.25f,2.49f);
        }
        float blinkTime=fmodf(clock+1.96f,5.43f);
        float shut=max(beat(blinkTime,.3f,.39f,.434f,.55f),beat(blinkTime,3.59f,3.66f,3.70f,3.81f));
        shut=max(shut,max(.98f*shake,pet*(.81f+.19f*cosf(t*6.8f))));
        blink=1-sat(shut+.26f*settle);
        float pants=.048f*sinf(clock*13.8f)+.057f*sinf(clock*7.2f);
        smile=sat((.06f+joy*.55f+move*.39f+pet*.28f+pants)*(1-sniff)*(1-play.bite()));
        if(play.phase==F::Tug)smile=.16f;
        lean=mood.nod+.05f*listen*focus+.16f*pet+.057f*live-.039f*move+.062f*greeting
             -.39f*sniff+.033f*move*sinf(stride-.36f)+.061f*play.tug();
        lean-=.062f*greeting;
        if(play.phase)lean=-.36f*sniff+.052f*move*sinf(stride)+.052f*play.tug();
        if(play.phase==F::Swing)lean+=.31f*sinf(Pi*play.age/.59f);
        breath=.012f*sinf(portraitMode?clock*3.2f:mood.breath);
        ears=mood.ears+.056f*move*sinf(stride-.81f)+.026f*greeting;
        wiggle=portraitMode?clock*8:mood.wag;
        if(play.phase==F::Swing)bow=beat(play.age,-.02f,.16f,.31f,.58f);
        if(play.phase==F::Tug)bow=.23f+.19f*play.tug();
        if(!play.phase)bow=.38f*beat(phase,6.4f,6.8f,7.11f,7.58f)*focus*(1-sit)*(clo||pepe||honey);
    }
    void eye(Skin& h,int s){
        float size=clo?.052f:honey?.050f:orso?.041f:.045f;
        float side=.117f*s;
        Skin e(h.joint({.19f,side,.044f},s*.34f,.03f,0,size));
        float openness=.042f+.958f*blink;
        float shift=.13f*sinf(clock*1.75f)+.054f*sinf(clock*4.3f)-.055f*s;
        if(play.phase)shift=-.044f*s;
        float gaze=(.063f*alert+.049f*pet-.097f*sniff)*blink;
        Color brow=clo?mix(light,body,.38f):collie?Color(0xc89361):orso?Color(0xc99157):mask*.75f;
        float lift=.14f*alert+.16f*s*tilt+.12f*sinf(clock*1.27f+s);
        if(blink>.14f){
            e.oval(0x281b23,{.09f,0,.026f},{.48f,1.067f,1.17f*openness},13);
            e.oval(0x784128,{.247f,shift*.5f,-.044f*blink},{.42f,.912f,.978f*openness},12,0,0,0,1);
            e.oval(0x16121c,{.39f,shift,.1f*blink+gaze},{.391f,.79f,.84f*openness},14,0,0,0,1);
            if(blink>.56f){
                e.oval(0xfffcf4,{.721f,shift-.263f,.437f*blink+gaze},{.119f,.235f,.236f*blink},9,0,0,0,2);
                e.oval(0xfaf0d2,{.702f,shift+.375f,-.256f*blink+gaze},{.088f,.10f,.096f},7,0,0,0,2);
                e.oval(0xfcba65,{.524f,shift*.5f,-.706f*blink},{.064f,.25f,.094f},7,0,0,0,2);
            }
        }
        if(blink<.6f){
            for(int j:{-1,1})e.span(0x24171d,{.49f,0,.12f},{.21f,.95f*j,-.19f},.116f,.055f,7);
        }
        if(detail||clo||collie)e.span(brow,{-.10f,-.72f*s,1.44f+lift},{-.31f,.57f*s,1.31f+lift},.24f,.114f,8);
    }
    void earShape(Skin& h,int s,float move,float stride){
        float lag=.017f*s*cosf(clock*2.35f)+ears+.088f*wriggle*s+.016f*sinf(stride)*move*s;
        if(snow||collie){
            Skin flap(h.joint({-.051f,.153f*s,.116f},s*.25f,-.11f+run*.45f+lag,-s*(.24f+lag)));
            flap.oval(ear,{0,0,.101f},{.081f,.112f,.171f},13,0,.59f);
            flap.oval(snow?0xd39481:0x78483c,{.06f,0,.109f},{.029f,.068f,.114f},10,-.18f,.54f);
            if(collie)flap.oval(ear,{.045f,0,.211f},{.082f,.069f,.038f},10,.64f);
            else flap.lock(light,{.06f,-s*.014f,.04f},{.06f,.081f,.06f},.1f);
            return;
        }
        float len=clo?.211f:pepe?.253f:orso?.228f:.204f;
        Skin flap(h.joint({-.036f,.186f*s,.103f},s*.12f,.09f+run*.53f+lag*1.63f,
                     s*(.20f+.26f*shake+lag-tilt*s*.53f)));
        flap.oval(ear,{0,0,-len*.76f},{clo?.138f:.119f,clo?.108f:.077f,len},14,0,.11f,clo?.05f:0.f);
        if(clo||honey){
            for(int j=0;j<(clo?21:12);j++){
                float a=j*2.4f,v=j/(clo?20.f:11.f);
                flap.plume(mix(ear,mask,.29f+.60f*noise(j,11)),
                  {.088f*cosf(a),s*(.064f+.036f*sinf(a)),-len*(.09f+1.52f*v)},
                  {-.028f+.05f*sinf(a),.014f*s,-.134f},{cosf(a),s*(.49f+sinf(a)*.5f),-.27f},
                  .039f,clo?.76f:.29f);
            }
            for(int j=0;j<(clo?9:5);j++){
                float a=j*2.4f,v=j/(clo?8.f:4.f);
                flap.lock(mix(ear,mask,.17f+.29f*noise(j,32)),{.086f*cosf(a),s*(.053f+.027f*sinf(a)),-len*(.07f+1.37f*v)},
                    {clo?.072f:.056f,.053f,clo?.088f:.115f},.22f*sinf(a),clo?.08f:-.17f);
            }
        }
    }
    void faceModel(Skin& h,float move,float stride){
        float sn=d.snout,cheek=clo?.124f:orso?.128f:.104f;
        Color beard=clo?mix(body,light,.48f):light;
        h.oval(mask,{-.007f,0,.006f},{.237f,.241f,.227f},18,0,.039f,clo?.018f:0);
        if(snow||collie||honey||clo){
            h.oval(clo?mix(body,light,.17f):mask,{-.017f,0,.128f},{.222f,.21f,clo?.138f:.104f},16,-.02f,.06f,clo?.065f:.01f);
            for(int j=0;j<(clo?16:6);j++){
                float u=2.4f*j,r=.18f*sqrtf((j+.5f)/(clo?16.f:6.f));
                float a=cosf(u)*r,b=sinf(u)*r;
                h.lock(clo?mix(body,light,.19f+.24f*noise(j,5)):mask*(.95f+.086f*noise(j,7)),
                     {a-.024f,b,.221f-r*r*1.95f+.009f*cosf(u+clock*2)*move},
                     {clo?.098f:.075f,clo?.088f:.062f,clo?.085f:.05f},.5f*sinf(u),.04f);
            }
        }
        if(clo)for(int j=0;j<11;j++){
            float a=(j-5)*.242f;
            V p={.202f*cosf(a),.21f*sinf(a),.163f+.023f*sinf(9*a)};
            h.lock(mix(body,light,.17f+.25f*noise(j,11)),p,{.056f,.062f,.054f},.31f,-.11f);
            h.plume(mix(body,light,.38f+.25f*noise(j,11)),p+V{.046f*cosf(a),.05f*sinf(a),.018f},
                    {.035f,.055f,-.09f},{cosf(a),sinf(a),.38f},.028f,1.25f);
        }
        if(clo||snow||honey||collie)for(int j=0;j<(clo?28:12);j++){
            float u=2.4f*j,r=.197f*sqrtf((j+.5f)/(clo?28.f:12.f));
            float a=cosf(u)*r,b=sinf(u)*r;
            h.plume(clo?mix(body,light,.23f+.31f*noise(j,21)):mask*(1.015f+.10f*noise(j,10)),
               {a-.024f,b, (clo?.294f:.251f)-r*r*1.94f},
               {.102f,.034f+b*.44f,-a*.59f-.014f},{a,b,.174f},clo?.048f:.038f,clo?1.13f:.45f);
        }
        if(collie||pepe||orso)h.oval(light,{.183f,0,.079f},{.063f,orso?.061f:collie?.046f:.032f,.141f},14,-.39f,.34f);
        float open=smile*.071f;
        h.oval(0x3a1c24,{sn-.105f,0,-.138f-open*.39f},{.115f,.113f,.027f+open*.62f},13,.09f);
        h.oval(beard,{sn-.112f,0,-.146f-open},{.105f,.109f,.049f},12,.052f);
        if(smile>.23f){
            float tip=-.142f-1.05f*open+.009f*sinf(clock*12);
            float tongue=smooth((smile-.23f)/.22f);
            h.oval(0xef8283,{sn-.038f-.044f*(1-tongue),0,tip},{.083f*tongue+.001f,.062f*tongue+.001f,.031f*tongue+.001f},12,.55f+.11f*sinf(clock*8));
            if(tongue>.91f)h.span(0xca6567,{sn-.005f,0,tip+.014f},{sn+.028f,0,tip-.017f},.004f,.003f,6);
        }
        h.oval(beard,{sn-.126f,0,-.054f},{.134f,.119f,.111f},14,.23f);
        for(int s:{-1,1}){
            earShape(h,s,move,stride);
            if(clo||snow||collie)for(int j=0;j<7;j++){
                float u=float(j)/7;
                h.plume(clo?mix(body,light,.34f+.19f*noise(j,42)):j>3?beard:mask,
                    {.155f-.107f*u,(.193f+.042f*u)*s,-.06f-.109f*u},
                    {-.117f,.065f*s,-.096f},{.62f,float(s),-.32f},.035f,.81f);
            }
            h.oval(clo?mix(body,light,.21f):mask,{.098f,.117f*s,-.074f},{.112f,.118f,.116f},12);
            if(snow||collie||clo)for(int j=0;j<3;j++)
                h.lock(clo?mix(body,light,.22f+.081f*j):j==2?beard:mask,
                    {.11f-.056f*j,(.164f+.018f*j)*s,-.074f-.026f*j},{.086f,.073f,.09f},.48f,-.25f);
            h.oval(beard,{sn-.084f,.061f*s,-.073f},{cheek,.091f,.091f},14,.21f);
            if(clo){
                h.lock(beard*.94f,{sn-.128f,.127f*s,-.102f},{.059f,.049f,.073f},-.4f);
                h.lock(beard*1.02f,{sn-.081f,.09f*s,-.118f},{.066f,.047f,.051f},-.3f);
            }
            if(clo)for(int j=0;j<6;j++){
                float u=float(j)/6;
                h.plume(mix(body,light,.57f+.14f*noise(j,18)),
                    {sn-.061f-.076f*u,(.121f+.041f*u)*s,-.085f-.049f*u},
                    {-.065f,.054f*s,-.072f},{.5f,float(s),-.15f},.027f,.67f);
            }
            if(detail)for(int j=0;j<3;j++)
                h.oval(beard*.56f,{sn-.048f+j*.018f,(.151f-.007f*j)*s,-.084f+.016f*(j%2)},{.006f,.006f,.006f},5);
            V lip{sn-.029f,.113f*s,-.146f};
            h.span(0x392020,lip,{sn-.076f,.141f*s,-.119f},.011f,.006f,7);
            h.span(0x392020,lip,{sn-.018f,.068f*s,-.149f},.009f,.009f,7);
            eye(h,s);
        }
        V nose{sn+.023f,0,-.022f};
        h.oval(0x211c25,nose,{.061f,.081f,.053f},15,-.09f,-.21f,0,1);
        for(int s:{-1,1})h.oval(0x0d0b12,nose+V{.052f,.041f*s,.003f},{.014f,.019f,.014f},8);
        h.oval(0x827578,nose+V{.042f,-.018f,.041f},{.008f,.031f,.007f},9);
        holdToy(h.pos({sn+.033f,0,-.179f}),atan2f(h.F.y,h.F.x));
    }
    void tail(Skin& b,float top,float roll,float move,float stride,float swim){
        V last{-.89f*d.axle,roll,top+.085f};
        Point3 edge[10],old[10];
        int count=10;
        for(int i=1;i<=count;i++){
            float u=i/float(count),a=wiggle-1.42f*u;
            float wave=(.068f+joy*.256f)*sinf(a)+.045f*move*cosf(stride-u);
            float curl=snow?4.21f:clo?2.54f:pepe?1.32f:.87f;
            float len=snow?.318f:clo?.237f:pepe?.405f:.66f;
            V next{-d.axle-.09f-len*sinf(u*curl),roll*(1-u)+wave*u,top+.08f};
            next.z+=snow?.236f*(1-cosf(curl*u)):clo?.35f*sinf(u*1.6f):pepe?.45f*u:
                (.11f+joy*.31f-run*.13f)*u-.106f*sinf(Pi*u)+.053f*cosf(a)*u;
            next.z+=sit*.068f*u-.097f*swim*u;
            float r=snow?.135f:pepe?.058f:clo?.054f:orso?.084f:.094f;
            Color base=(pepe&&i>=7)||(collie&&i>=8)?light:pepe?mask:body;
            float thickness=r*(1-.54f*u+.28f*sinf(Pi*u));
            V tangent=unit3(next-last);
            V across=unit3(cross3({0,1,0},tangent));
            V lateral=cross3(tangent,across);
            for(int j=0;j<10;j++){
                float angle=TwoPi*j/10;
                V n=across*cosf(angle)+lateral*sinf(angle);
                edge[j]=b.pigment(b.pos(next+n*(i==count?.005f:thickness)),b.dir(n),base,n.z,0);
            }
            if(i>1)for(int j=0;j<10;j++){
                int nextJ=(j+1)%10;
                face(old[j],old[nextJ],edge[j]);face(old[nextJ],edge[j],edge[nextJ]);
            }else b.span(base,last,next,r,r,8);
            copy(edge,edge+10,old);
            if(!pepe&&!clo&&i>1&&i<count)for(int j=0;j<(orso?2:4);j++){
                float angle=(orso?Pi:1.57f)*j+.21f*i;
                V n=across*cosf(angle)+lateral*sinf(angle);
                b.plume(base*1.08f,next+n*thickness,tangent*(clo?.065f:.124f)+n*.036f,n,clo?.023f:.044f,.53f);
            }
            if(!pepe&&!clo){
                b.lock(base,next,{thickness*1.22f,thickness*1.06f,thickness*1.49f},snow?-.1f:.52f,-.2f);
            }else if(clo&&i>6)b.lock(mix(body,light,.12f*noise(i,5)),next,{.084f,.082f,.08f},.33f);
            last=next;
        }
    }
    void render(const Rig& r,float stride,float move,float swim){
        animate(move,stride,swim);
        float range=r.distance/k;
        lockScale=portraitMode?1.f:recede(13,36,range);
        detail=portraitMode||range<(orso?5.15f:6.4f)?2:range<24?1:0;
        if(legacyMesh()&&!portraitMode)detail=min(detail,1);
        Skin b({r.anchor,r.F,r.L,{0,0,1},k});
        r.shadow(.79f*k,.32f*k);
        float slope=clamp((r.floorOffset(d.axle*k,0)-r.floorOffset(-d.axle*k,0))/k,-.24f,.24f);
        float pitch=slope*(1-swim)+move*run*.146f*sinf(stride-.69f)+mood.load;
        float bob=move*lerp1(-.023f*cosf(2*stride),.081f*cosf(stride+.58f),run)+swim*.043f*sinf(t*5.7f);
        float roll=.024f*move*sinf(stride)+.053f*wriggle+mood.bank*.142f+.053f*paw;
        float height=d.height+bob-.042f*sniff;
        V rump{-d.axle,roll*.72f,height-.50f*pitch-.319f*sit+.032f*bow};
        V chest{d.axle-.032f*sit,roll,height+.50f*pitch-.14f*sniff-.172f*bow-.045f*sit+.033f*paw};
        float thick=clo?.096f:orso?.112f:snow?.101f:honey?.085f:.076f;
        for(int s:{-1,1})for(int a:{-1,1}){
            bool front=a>0;
            float phase=pawPhase(stride,a,s);
            auto step=dogStep(phase,run);
            float up=front&&s<0?paw:0;
            float x=a*d.axle+.036f+step.reach*move/k+(front?(.119f*sniff+.173f*bow+.32f*up):(.207f*sit));
            float y=d.stance*s*(1+(front?.07f:.47f)*sit);
            float z=.056f+move*(step.rise/k+.074f*max(0.f,sinf(step.roll)))+(1-swim)*r.floorOffset(x*k,y*k)/k;
            z+=up*(.334f+.052f*sinf(clock*8));
            V foot{x,y,z};
            V paddle{a*d.axle+.153f*cosf(phase),.168f*s,.238f+.153f*sinf(phase)};
            foot=foot+(paddle-foot)*swim;
            V hip=(front?chest:rump)+V{.031f*run*cosf(stride)*a,y*.8f,.011f*s*wriggle};
            V ankle=foot+V{front?-.043f-.06f*up:-.116f,0,front?.067f-.045f*up:.119f-.054f*sit};
            V joint=hip+(ankle-hip)*.48f+V{-a*(.063f+.35f*step.rise*move/k+.057f*up),0,front?0.f:.076f+.044f*sit};
            if(!front)joint.x+=.051f*sit;
            Color upper=pepe?mask:front&&collie?light:body;
            float radius=thick*(front?1.f:1.26f);
            b.span(upper,hip,joint,radius*1.49f,radius*.98f,10);
            b.oval(upper,(hip+joint)*.5f,{radius*1.18f,radius*1.06f,.176f},9,front?.36f:-.46f);
            b.span(sock,joint,ankle,thick,thick*.8f,9);
            b.oval(front&&!pepe?upper:sock,joint,{thick*.99f,thick*.87f,thick*1.03f},orso?6:8);
            b.span(sock,ankle,foot,thick*.93f,thick*.73f,8);
            b.oval(sock,ankle,{thick*.88f,thick*.92f,thick*.88f},8);
            if(clo||snow){
                b.lock(sock,(ankle+joint)*.5f,{.1f,.094f,.126f},.03f);
                b.lock(sock,ankle+V{-.021f,.043f*s,.039f},{.082f,.068f,.087f});
            }
            Skin pad(b.joint(foot,0,-move*step.roll-.61f*up,.11f*up));
            if(up>.15f){
                pad.oval(0x4b302d,{.024f,0,-.055f},{.046f,.059f,.016f},8);
                for(int j:{-1,0,1})pad.oval(0x593534,{.091f-.01f*abs(j),.043f*j,-.054f},{.021f,.017f,.012f},6);
            }
            pad.oval(sock,{0,0,0},{.119f,.088f,.063f},10);
            if(detail==2||(!orso&&detail)||up>.02f)for(int j:{-1,0,1})
                pad.oval(sock*(j?.96f:1.05f),{.068f-.014f*abs(j),.046f*j,-.012f},{.061f,.037f,.047f},7);
        }
        // Curved back and raised haunches. The two shoulder girdles take turns carrying weight.
        float spine=-atan2f(chest.z-rump.z,chest.x-rump.x);
        V mid=(rump+chest)*.5f;
        b.oval(pepe?mask:body,mid,{d.axle+.192f,torso,.214f+breath},15,spine,0,clo?.04f:.014f);
        b.oval(body,mid+V{-.027f,0,.086f},{d.axle+.18f,torso*.99f,.165f+breath},14,spine);
        if(orso||pepe)b.oval(orso?Color(0x743c26):body,mid+V{-.09f,0,.104f},{.359f,torso*1.03f,.152f},12,spine);
        b.oval(body,rump,{.212f,torso,.218f},11);
        b.oval(bib,chest,{.219f,torso*1.07f,.241f},12,-.18f);
        tail(b,rump.z,roll,move,stride,swim);
        if(clo||snow||honey||collie)for(int i=0;i<34;i++){
            float f=noise(i,37),a=i*2.39996f;
            V p=rump+(chest-rump)*f+V{-.038f,torso*.83f*sinf(a),.045f+.171f*cosf(a)};
            float l=clo?.106f:.146f;
            b.lock(clo?mix(body,light,.14f*noise(i,6)):body*(.93f+.13f*noise(i,33)),p,
                {l,clo?.081f:.071f,l*(1-.16f*wet)},clo?.32f:.68f,-.19f);
        }
        float budget=portraitMode?45:12+15*recede(28,38,range)+18*recede(13,22,range);
        if(clo)for(int i=0;i<ceilf(budget);i++){
            float f=noise(i,29),a=i*2.39996f;
            V p=rump+(chest-rump)*f+V{-.075f,.192f*sinf(a),.059f+.191f*cosf(a)};
            float growth=.003f+.997f*smooth((budget-i)/3);
            b.lock(mix(body,light,.13f+.095f*noise(i,5)),p,V{.082f,.069f,.073f}*growth,.3f,-.14f);
        }
        if(!pepe&&!orso)for(int i=0;i<(clo?85:55);i++){
            float f=noise(i,37),a=i*2.39996f;
            V p=rump+(chest-rump)*f+V{-.048f,torso*1.076f*sinf(a),.038f+.223f*cosf(a)};
            V slope={-.143f,.019f*sinf(a),-.104f+.048f*cosf(a)+.023f*sinf(clock+i)*move};
            b.plume(clo?mix(body,light,.15f+.15f*noise(i,8)):body*(.93f+.13f*noise(i,33)),p,
                     slope,{0,sinf(a),cosf(a)},.043f,clo?1.12f:.52f);
        }
        V skull=chest+V{(orso?.228f:.195f)+.21f*sniff-.118f*sit+.057f*bow-.05f*float(play.tug()),
            .176f*turn,.383f+breath+.042f*alert+.03f*pet*sinf(8.6f*t)+.06f*paw+.025f*move*sinf(stride+.3f)};
        float jawOffset=hs*(.179f*cosf(lean)-(d.snout+.033f)*sinf(lean));
        float biteZ=r.floorOffset(play.reach(1),0)/k+jawOffset+(play.phase?play.radius()/k:.013f);
        skull.z=lerp1(skull.z,biteZ,sniff);
        b.span(bib,chest,skull,torso*1.05f,torso*.89f,12);
        V neck=chest+(skull-chest)*.41f;
        if(!pepe)for(int j=0;j<7;j++){
            float a=(j-3)*.51f;
            V p=chest+V{.161f*cosf(a),torso*.79f*sinf(a),.066f+.04f*abs(a)};
            b.lock(bib*(.956f+.086f*noise(j,11)),p,{.089f,.091f,clo?.105f:.138f},-.24f,-.21f);
        }
        if(clo)for(int j=0;j<12;j++){
            float a=(j-6)*.28f;
            b.lock(mix(body,light,.17f+.12f*noise(j,28)),chest+V{.202f*cosf(a),.196f*sinf(a),-.055f+.03f*cosf(5*a)},
                {.061f,.073f,.083f},-.22f,-.18f);
        }
        if(!pepe)for(int j=0;j<(detail?15:7);j++){
            float a=detail?(j-7)*.207f:(j-3)*.412f;
            b.plume(bib*(.96f+.11f*noise(j,41)),chest+V{.207f*cosf(a),torso*1.03f*sinf(a),.044f+.057f*abs(a)},
                {-.056f,.048f*sinf(a),-.207f},{cosf(a),sinf(a),.1f},.043f,clo?.97f:.58f);
        }
        float collar=torso+.032f;
        b.oval(d.collar,neck,{collar,collar+.014f,.081f},16,.4f+.58f*sniff);
        V tag=neck+V{collar+.008f,.035f*move*sinf(stride-.8f)+.019f*sinf(clock)*joy,-.154f+.089f*sniff+.024f*move*cosf(stride)};
        b.span(0xd0ad73,tag+V{-.03f,0,.08f},tag,.016f,.012f,6);
        b.oval(clo?0x889cae:0xbd782b,tag,{.029f,.065f,.069f},12,-.11f,0,0,1);
        b.oval(clo?0xdbe8ee:0xffcb62,tag+V{.015f,0,.005f},{.019f,.055f,.056f},12,-.11f,0,0,1);
        if(detail==2||(!orso&&detail)){
            b.oval(clo?0x6a7281:0xb47737,tag+V{.035f,0,-.007f},{.004f,.02f,.017f},7);
            for(int i:{-1,0,1})b.oval(clo?0x6a7281:0xb47737,tag+V{.033f,i*.019f,.014f+.01f*(1-abs(i))},{.004f,.007f,.009f},6);
        }
        Skin head(b.joint(skull,turn,lean,tilt,hs));
        faceModel(head,move,stride);
        if(shake>.01f||swim>.15f)for(int i=0;i<32;i++){
            float age=fmodf(t*2.85f+noise(i,14),1.f),power=shake>.01f?shake:swim*move*.42f;
            V p=b.pos({noise(i,5)-.36f,(i%2?1.f:-1.f)*(.26f+age*power*.88f),.61f+power*age*(2.45f-2.8f*age)});
            V side=cam.right*(.02f*power*(1-age)*k);
            tri(p-side,p+side,p+cam.up*(.031f*power*(1-age)*k),lit(0xd0e7e5));
        }
    }
};
}
void dogModel(const Rig& r,float stride,float move,float swim){
    fur::Dog{}.render(r,stride,move,swim);
}
