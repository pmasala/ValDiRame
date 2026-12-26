#pragma once
// Included in namespace valley after valueNoise. This field holds pigment
// masks only. World bearing, radius and elevation determine the paint for
// a point on any of the four original ridges, including its reflection.
namespace pareti {
constexpr int W=1024,H=512;
struct Ink { uint8_t rock,snow,wood,needles; };
static Ink field[H][W];
static bool ready=false;
float wash(float x,float y,int periods,float height){
    float u=x*(float(periods)/W),v=y/height;
    int i=int(floorf(u)),j=int(floorf(v)),a=i&(periods-1),b=(i+1)&(periods-1);
    float s=smooth(u-i),t=smooth(v-j);
    return lerp1(lerp1(noise(a,j),noise(b,j),s),lerp1(noise(a,j+1),noise(b,j+1),s),t);
}
float ramp(float a,float b,float v){return smooth((v-a)/(b-a));}
uint8_t channel(float k){return uint8_t(255*sat(k)+.5f);}
void paint(){
    if(ready)return;
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){
        float f=wash(x,y,16,85)-.5f,smudge=wash(x,y,64,16)-.5f;
        float split=wash(x,y,256,7)-.5f,dust=noise(x,y)-.5f;
        float grit=wash(x,y,512,2)-.5f;
        // Folding changes the dip of the sediment. The dark underside
        // and warm top edge of each ledge break apart at vertical joints.
        float shear=wash(x,y,8,121)-.5f;
        float u=x-.245f*y+f*38+shear*85+smudge*9+split*2.7f+grit*.94f;
        float v=y+54*wash(x,y,4,126)+11*f+smudge*3+split+grit*.87f;
        float slab=wash(u,v,64,76),rib=wash(u,v,128,37),crack=wash(u,v,256,23);
        float plane=ramp(.31f,.68f,slab+.24f*(rib-.5f));
        float shelf=wash(u,v,16,10),band=wash(u,v,32,2.4f);
        float joint=ramp(.72f,.87f,crack-.22f*split+.08f*grit);
        float groove=ramp(.58f,.85f,rib+.2f*split);
        float ledge=ramp(.54f,.66f,shelf+.24f*(band-.5f)+.13f*grit);
        float edge=ramp(.64f,.78f,band+.18f*split);
        float tone=.31f+.38f*plane+.19f*f+.13f*smudge+.066f*ledge+
            .18f*(rib-.5f)+.074f*edge-.17f*groove-.18f*joint+.12f*grit+.065f*dust;
        // Wind-scoured ribs interrupt the snow even near a summit.
        // Narrow, sheltered gullies keep it farther down the wall.
        float height=y*.5f;
        float line=height+f*52+smudge*27+split*10+grit*6;
        float bank=ramp(86,178,line);
        float seam=wash(u+.21f*v,v,64,43);
        float pocket=.34f*slab+.19f*rib+.12f*ledge+.25f*seam+.10f*band+.16f*grit+.18f*split;
        float snow=bank*ramp(.68f,.84f,pocket+.34f*bank+.12f*groove);
        snow=max(snow,ramp(78,133,line)*edge*groove*.69f);
        snow=max(snow,ramp(151,213,line)*(.86f-.49f*joint));
        float limit=height+f*46+smudge*13+split*4;
        float wood=(1-ramp(19,41,limit))*(1-ramp(.63f,.99f,slab+.17f*smudge));
        field[y][x]={channel(tone),channel(snow),channel(wood*.81f),channel(.4f+f*.42f+smudge*.45f+grit*.13f)};
    }
    // Paint small stands from back to front. The tips are left free
    // above the edge of the wash. Nothing extends outside a triangle.
    for(int y=110;y>=0;--y)for(int x=0;x<W;x++){
        Ink base=field[y][x];
        if(noise(x+11,y-53)>.098f*base.wood/255.f)continue;
        float light=noise(x-23,y+12),size=noise(x+431,y);
        int height=5+int(size*12);
        for(int j=0;j<height;j++){
            float extent=(1-float(j)/height)*height*(.13f+.09f*noise(x,y+j))+.36f;
            for(int i=-int(extent);i<=int(extent);i++){
                Ink& p=field[y+j][(x+i)&(W-1)];
                p.wood=channel(.94f);
                p.needles=channel(.14f+.42f*light+.22f*j/height+.08f*i+.08f*noise(x+i,y+j));
            }
        }
    }
    ready=true;
}
// Reconstruct the same world point for the software rasterizer. No
// screen-space grain that slides over stationary walls as the camera pans.
Pixel shade(int x,int y,float q,Pixel base){
    V ray=cam.forward+cam.right*((x+.5f-.5f*width)/cam.focal)+cam.up*((.5f*height-y-.5f)/cam.focal);
    V p=cam.pos+ray*(1/q);
    float r=sqrtf(p.x*p.x+p.y*p.y);
    float s=atan2f(p.y,p.x)*(4.f/TwoPi)+r*.00037f;
    float h=p.z*(1.46f-.00125f*r);
    int ix=int(floorf(s*W))&(W-1),iy=clamp(int(h*2),0,H-1);
    Ink a=field[iy][ix];
    float k=a.rock/255.f,lit=ramp(.28f,.83f,k);
    Color rock=mix(mix(0x344263,0x503f55,gold),mix(0xdac6a9,0xf28d54,gold),k);
    Color cap=mix(mix(0x829bc1,0xc28683,gold),mix(0xfffdf3,0xffe6bb,gold),.28f+.72f*lit);
    Color wood=mix(0x152f39,mix(0x869451,0xbb793a,gold),a.needles/255.f);
    Color c=mix(mix(rock,cap,a.snow/255.f),wood,a.wood/255.f);
    if(r<170){
        Color chalk=mix(0x414340,0xafa08b,k);
        c=mix(chalk,0x445125,.48f*(a.wood/255.f)*(1-ramp(4,17,h)));
    }
    float mist=.07f+.21f*ramp(158,386,r)+.29f*(1-ramp(0,58,h));
    if(r<170)mist*=ramp(4,105,1/q);
    c=mix(c*mix({.28f,.37f,.59f},{1,1,1},day),haze,mist);
    return mix(c,unpack(base),.16f).pack();
}
} // namespace pareti
