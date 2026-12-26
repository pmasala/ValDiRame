#pragma once
// Local rest coordinates in metres. A closed-form response keeps frame
// stepping, seeking, replay and resuming independent of the display rate.
struct CoatPatch { float water, gather, band, lag; };
inline CoatPatch patch(float x,float y,float z,int part,float exposure,
                       bool river,float seconds){
 if(exposure<=0)return {};
 float height=smooth((z-.086f)/.236f);
 // Roots close to one another share the runoff channels. The phase is
 // attached to the skin, never to the eye or to a per-frame noise source.
 float s=(part>=6?x*.72f+y*.81f:x+.53f*y);
 float line=211.f*s+1.31f*sinf(47.f*z+26.f*y)+.73f*sinf(83.f*x-29.f*z);
 float band=.5f+.5f*cosf(line);
 float tip=part==7?smooth((.33f-z)/.1f):0.f;
 float soak=1.f-.49f*height;
 if(part==6)soak=.25f+.49f*smooth((.369f-z)/.1f);
 if(part==7)soak=.47f+.52f*tip;
 if(part==5)soak*=.78f;
 if(part==9)soak=.89f;
 float wet=exposure;
 if(river){
    float onset=7.48f+.18f*height+.14f*(.5f-x*2.1f)+.037f*band;
    float release=12.81f+.38f*(.5f-x*2.2f)+.085f*band+.08f*tip;
    float shed=.62f+.21f*height-.09f*tip;
    wet=smooth((seconds-onset)/(.13f+.21f*height))*
        (1.f-shed*smooth((seconds-release)/1.07f));
 }
 wet=sat(wet*soak*(.87f+.19f*band));
 float lag=0.f;
 if(river&&seconds>12.77f&&seconds<14.38f){
   float d=seconds-(.024f+.027f*tip+.012f*band);
   float swing=beat(d,12.77f,12.97f,13.69f,14.29f);
   float phase=(d-12.77f)*34.f-5.3f*sq(d-13.08f)+(x-.13f)*7.4f;
   lag=swing*sinf(phase)*(.005f+.005f*tip);
 }
 return {wet,sinf(line),band,lag};
}
