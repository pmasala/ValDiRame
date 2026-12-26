#pragma once
// The four ridge strips are the survey. Draw the upper envelope of their
// triangles on the same one-metre grid used for footsteps and ray picking.
namespace valichi {
using pendici::Range;
using pendici::Size;
using pendici::alpine;
static float& at(int x,int y){return alpine[x+Range][y+Range];}
void face(V a,V b,V c){
    V u=b-a,v=c-a;
    float det=u.x*v.y-u.y*v.x;
    if(abs(det)<1.e-7f)return;
    for(int x=int(ceilf(min({a.x,b.x,c.x})));x<=max({a.x,b.x,c.x});++x)
    for(int y=int(ceilf(min({a.y,b.y,c.y})));y<=max({a.y,b.y,c.y});++y){
        float s=((x-a.x)*v.y-(y-a.y)*v.x)/det,t=((y-a.y)*u.x-(x-a.x)*u.y)/det;
        if(s>=-.00001f&&t>=-.00001f&&s+t<1.00001f)
            at(x,y)=max(at(x,y),a.z+u.z*s+v.z*t);
    }
}
void bake(){
    for(auto& row:alpine)fill_n(row,Size,-16.f);
    for(int l=0;l<4;l++)for(int i=0;i<Segments;i++){
        auto a=ridge[l][i],b=ridge[l][(i+1)%Segments];
        for(int j=0;j<3;j++){
            face(a[j],b[j],a[j+1]);face(b[j],b[j+1],a[j+1]);
        }
        // Keep narrow summits which may fall between samples.
        int x=roundf(a[3].x),y=roundf(a[3].y);
        at(x,y)=max(at(x,y),a[3].z);
    }
    // Complete the reverse faces of the ridges. A varied talus angle
    // produces separate shoulders, bowls and saddles, not concentric rings.
    for(int pass:{1,-1})for(int a=1;a<Size-1;a++)for(int b=1;b<Size-1;b++){
        int i=pass==1?a:Size-1-a,j=pass==1?b:Size-1-b;
        float grade=1.28f+.77f*valueNoise(i*.041f,j*.041f);
        float& z=alpine[i][j];
        z=max({z,alpine[i-pass][j]-grade,alpine[i][j-pass]-grade,
            alpine[i-pass][j-pass]-grade*1.41f,alpine[i-pass][j+pass]-grade*1.41f});
    }
    // Weathering is actual relief, shared with the physics. Preserve the
    // foundation elevations and the approach to the village on all sides.
    for(int x=-Range;x<=Range;x++)for(int y=-Range;y<=Range;y++){
        int a=max(abs(x),abs(y));float& z=at(x,y);
        if(a<=125){z=pendici::land[x+pendici::Extent][y+pendici::Extent];continue;}
        float r=hypotf(x,y);
        float fold=valueNoise(x*.036f,y*.036f);
        float rib=valueNoise(x*.092f+fold*2,y*.109f-fold*2);
        float chip=valueNoise(x*.391f,y*.367f)-.5f;
        float baseline=3.4f+5*fold+1.6f*rib;
        if(a<157)baseline=lerp1(pendici::land[x+pendici::Extent][y+pendici::Extent],baseline,smooth((a-125)/32.f));
        float approach=smooth((a-125)*.055f);
        float cut=abs(rib-.43f)*2;
        float stone=smooth((z-10)/20);
        z=lerp1(baseline,max(z,baseline),approach);
        float bed=(z*.44f+x*.031f+y*.012f+rib*.31f);
        float step=bed-floorf(bed);
        float shelf=smooth((step-.28f)*2.5f)-step;
        z+=approach*(.92f*(cut-.37f)+.32f*chip+stone*(.47f*shelf+.33f*chip));
        if(r>411)z=lerp1(z,-18,smooth((r-411.f)/37.f));
    }
    // Wind packs a soft cornice around the existing high points.
    // Leave the summit survey intact, rounding only its immediate shoulders.
    for(int x=-405;x<=405;++x)for(int y=-405;y<=405;++y){
        float h=at(x,y);
        if(h<86||h<at(x-1,y)||h<at(x+1,y)||h<at(x,y-1)||h<at(x,y+1))continue;
        float pack=smooth((h-86)/58);
        for(int i=-5;i<=5;i++)for(int j=-5;j<=5;j++){
            float r=i*i+j*j*.85f+i*j*.36f;
            float& z=at(x+i,y+j);
            z=lerp1(z,max(z,h-.084f*r-.09f*abs(i)),pack);
        }
    }
    // Ensure the contact surface is continuous even at a folded triangle.
    for(int d:{1,-1})for(int i=1;i<Size-1;i++)for(int j=1;j<Size-1;j++){
        int x=d==1?i:Size-1-i,y=d==1?j:Size-1-j;
        if(max(abs(x-Range),abs(y-Range))<=125)continue;
        float& z=alpine[x][y];
        float angle=1.04f+.78f*valueNoise(x*.046f,y*.046f)+.21f*valueNoise(x*.28f,y*.29f);
        z=max({z,alpine[x-d][y]-angle,alpine[x][y-d]-angle,
            alpine[x-d][y-d]-angle*1.38f,alpine[x-d][y+d]-angle*1.38f});
    }
    // Break the uniform fall line with weathered beds of alternating
    // hardness. The amplitude vanishes at the original village boundary.
    for(int x=-415;x<=415;x++)for(int y=-415;y<=415;y++){
        int r=max(abs(x),abs(y));if(r<=125)continue;
        float& z=at(x,y);
        float w=smooth((r-125)/19.f)*smooth((z-9)/33.f);
        float bend=valueNoise(.078f*x,.102f*y)-.5f;
        float line=.12f*z+.039f*x-.024f*y+.21f*bend;
        float t=line-floorf(line);
        float rib=valueNoise(x*.19f+bend,y*.16f-bend)-.5f;
        z+=w*(.8f*bend+.29f*rib+.74f*(smooth(2.4f*(t-.29f))-t));
    }
    for(int sign:{1,-1})for(int a=-410;a<=410;a++)for(int b=-410;b<=410;b++){
        if(max(abs(a),abs(b))<=125)continue;
        int x=a*sign,y=b*sign;
        float& z=at(x,y);
        float mean=.25f*(at(x-1,y)+at(x+1,y)+at(x,y-1)+at(x,y+1));
        z+=.36f*clamp(mean-z,-.6f,.6f);
    }
    pendici::baked=true;
}
// Secondary material path for browsers without WebGL2. Use world-space
// coordinates so the mineral grain stays on the rock as the camera moves.
V feet[2];
Pixel shade(V p,float d,Pixel base,int sx,int sy){
    int i=clamp(int(floorf(p.x)),-448,448),j=clamp(int(floorf(p.y)),-448,448);
    float a=p.x-i,b=p.y-j;
    float dx=lerp1(at(i,j)-at(i+1,j),at(i,j+1)-at(i+1,j+1),b);
    float dy=lerp1(at(i,j)-at(i,j+1),at(i+1,j)-at(i+1,j+1),a);
    float up=1/sqrtf(1+dx*dx+dy*dy);
    float sunward=(dx*sun.x+dy*sun.y+sun.z)*up;
    float edge=(.51f*dx-.67f*dy)*up;
    auto mineral=[](float x,float y){return dolomia::tiles[int(floorf(y))&511][int(floorf(x))&511];};
    auto plane=mineral(6*p.x+7*p.y,13*p.z-5*p.x+3*p.y);
    float bed=p.z+.079f*p.x-.21f*p.y+plane.facet*.0017f;
    float side=abs(dx)>abs(dy)?p.y+.15f*p.z:p.x-.21f*p.z;
    auto slab=mineral(26*side+plane.grain*.07f,bed*121);
    auto chip=mineral(176*p.x+68*p.z,155*p.y-97*p.z);
    float grain=(plane.bevel-127)*.0011f+(slab.slab-127)*.0013f+(chip.bevel-127)*.0016f+
        (slab.facet-127)*.00096f+(plane.facet-127)*.0014f;
    float light=sat(.30f+.31f*sunward+.18f*edge+grain+(slab.bevel-117)*.0022f);
    Color rock=mix(mix(0x243453,0x483452,gold),mix(0xf6e3c6,0xffac73,gold),light);
    rock=strati::paint(p,V{dx*up,dy*up,up},d,rock);
    float tree=(1-smooth((p.z-13+grain*21)/38))*smooth((up-.59f+grain*.42f)/.3f);
    Color turf=mix(0x163b37,0xb7bd4c,sat(.16f+.33f*sunward+grain+plane.slab*.0012f));
    Color snow=mix(0x5474ab,mix(0xfffcfa,0xffddaa,gold),sat(.38f+.25f*sunward+.35f*edge+grain*.38f+.17f*up));
    float frost=smooth((p.z+up*33+grain*32-90)/51)*smooth((up-.39f+grain*.25f)/.4f);
    Color out=mix(mix(rock,turf,tree),snow,frost);
    if(d>48)out=mix(out,unpack(pareti::shade(sx,sy,1/d,base)),.56f*smooth((d-48)/161));
    out=out*mix({.23f,.31f,.52f},{1,1,1},day)*(1-.18f*sky.cover);
    float vapor=smooth((d-14)/340)*(.34f+.21f*(1-up)+.18f*sky.cover);
    out=mix(out,mix(haze,mix(0x89b2ca,0xe68c62,gold),day*.57f),vapor);
    if(d<32){
        for(V q:feet){
            float g=sq(p.x-q.x)+sq(p.y-q.y);
            out=out*mix({.47f,.51f,.63f},{1,1,1},smooth(g*1.65f));
        }
    }
    if(p.y>125)out=conca::pigment(p,d,(-dx*p.x-dy*(p.y+260)+92-p.z)*up/(p.y+260),out);
    return out.pack();
}
void draw(const rame::Ford& world){
    dolomia::bake();
    strati::bake();
    for(int k=0;k<2;k++)feet[k]={float(world.bodies[k].xy.x),float(world.bodies[k].xy.y),0};
    highland=true;
    for(int i=-Range;i<Range;i+=25)for(int j=-Range;j<Range;j+=25){
        int u=i+12,v=j+12;
        if(max(abs(u),abs(v))<125||u*u+v*v>455*455)continue;
        float z=at(u,v);
        if(!cam.intersects({float(u),float(v),z},{14,14,48}))continue;
        V offset=V{float(u),float(v),z}-cam.pos;
        int step=dot(offset,offset)<95*95?1:5;
        for(int x=i;x<i+25;x+=step)for(int y=j;y<j+25;y+=step){
            auto point=[](int a,int b){return V{float(a),float(b),at(a,b)};};
            V a=point(x,y),b=point(x+step,y),c=point(x+step,y+step),d=point(x,y+step);
            float light=sat(.49f+.32f*(a.z-b.z)/step+.22f*valueNoise(x*.18f,y*.18f));
            Color turf=mix(0x22463f,0x939c41,light),stone=mix(0x3c465e,0xd7bda0,light);
            Color col=mix(stone,turf,versante::cover(x,y));
            col=mix(col,mix(0x7197b8,0xfffcf4,light),smooth((a.z-80)/43));
            quad(a,b,c,d,lit(col,sqrtf(dot(offset,offset))));
        }
    }
    highland=false;
}
}
