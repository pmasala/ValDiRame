#pragma once
// Reusable joint relief. The map is periodic in both axes. Coordinates are
// independent of the mesh, camera, time and the vegetation random stream.
namespace strati {
constexpr int N=512;
struct Bed {uint8_t tangent,vertical,pigment,height;};
static_assert(sizeof(Bed)==4);
static Bed map[N][N];
static bool ready=false;
// Unevenly spaced bedding. Two less persistent joint families act across it.
// The return value is signed distance to the nearest joint, in texels.
float seam(float x,int bands,int salt){
    float k=x*(bands/float(N));
    int j=int(floorf(k));
    auto line=[&](int i){return (i+.12f+.76f*noise(i&(bands-1),salt))-k;};
    float a=line(j),b=line(j+(a<0?1:-1));
    return (abs(a)<abs(b)?a:b)*(float(N)/bands);
}
void bake(){
    if(ready)return;
    using dolomia::wash;
    // Keep the bevel profile wider than the hairline joint. This allows
    // grazing light to catch its lip long after the line has become subpixel.
    for(int y=0;y<N;y++)for(int x=0;x<N;x++){
        float f=wash(x,y,4,4),m=wash(x,y,16,16);
        float grit=wash(x+19,y,64,64),dust=wash(x,y+17,256,256);
        float X=x+26*f+7*m+3.1f*grit+1.6f*dust;
        float Y=y+17*wash(x+29,y,4,8)+5*m+2.6f*grit+1.31f*dust;
        float continuity=smooth(.15f+3.1f*wash(x,y,8,4)+.79f*m+.68f*grit);
        float mass=wash(x,y,4,16);
        float d=seam(Y+11*mass,4,7);
        float crack=seam(X+.37f*seam(Y,4,55)+11*wash(x,y,8,4),8,97);
        float cut=seam(Y-X+14*wash(x,y,4,16),8,107);
        float foliation=seam(Y+3*wash(x+233,y,8,32),32,21);
        float outcrop=smooth(.27f+2.9f*wash(x,y,8,8)+m);
        float broken=smooth(.1f+2.8f*wash(x+27,y,4,8)-.68f*grit);
        float grain=noise(x,y)-.5f;
        float pits=1-smooth(abs(grit+.43f*dust+.22f*grain-.47f)*11.f);
        auto slot=[](float d,float w){return 1-smooth(abs(d)/w);};
        float depth=slot(d,6.f)*(.17f+.46f*continuity)
            +slot(crack,4.7f)*(.065f+.39f*broken)
            +slot(cut,4.1f)*outcrop*.37f+slot(foliation,2.4f)*broken*.15f;
        float line=slot(d,1.58f)*(.18f+.36f*continuity)+slot(crack,1.53f)*(.071f+.31f*broken)
            +slot(cut,1.47f)*outcrop*.35f+slot(foliation,1.2f)*broken*.16f;
        float facets=wash(X,Y,16,8)+.53f*wash(X,Y,32,32);
        float layer=wash(X,Y,4,64),vein=slot(cut+3.1f,.96f)*(1-outcrop);
        float shelf=smooth(.49f+3.8f*layer+1.82f*facets+grit*.43f)-.5f;
        float ledge=smooth(.45f+2.8f*mass+3.2f*facets+1.5f*m)-.5f;
        float h=.51f+.13f*f+.13f*facets+.091f*layer+.059f*grit+.024f*dust-.41f*depth-.11f*line
          +.22f*ledge+.169f*shelf+.17f*mass;
        float col=.49f+.12f*facets+.073f*layer+.106f*grit+.11f*dust+.088f*grain
            -.24f*depth-.54f*line+.19f*vein-.087f*pits+.11f*slot(d-5,2.9f)+.14f*ledge+.12f*shelf;
        map[y][x]={0,0,pareti::channel(col),pareti::channel(h)};
    }
    for(int y=0;y<N;y++)for(int x=0;x<N;x++){
        auto h=[&](int i,int j){return float(map[(y+j)&511][(x+i)&511].height);};
        auto slope=[&](int a,int b){
            return .0068f*(h(-a,-b)-h(a,b))+.004f*(h(-3*a,-3*b)-h(3*a,3*b));
        };
        float a=slope(1,0),b=slope(0,1),inv=.5f/sqrtf(1+a*a+b*b);
        map[y][x].tangent=pareti::channel(.5f+a*inv);
        map[y][x].vertical=pareti::channel(.5f+b*inv);
    }
    ready=true;
}
inline Bed sample(float u,float v){return map[int(floorf(v*N))&511][int(floorf(u*N))&511];}
// The same folded bedding datum is used for all three projections. Changes
// in the sediment package persist over tens of metres along a cliff.
inline float datum(V p){
    return p.z+.176f*p.x-.094f*p.y+2.6f*sinf(.042f*p.x+.019f*p.y)
           +.73f*sinf(.061f*p.y-.074f*p.x);
}
inline float facies(V p,float z){
    return sinf(.016f*p.x-.009f*p.y)+.54f*sinf(.041f*z+.013f*p.y)+.24f*cosf(.052f*p.x+.032f*p.y);
}
// Software rendering shares the colour regions, joint profiles and
// orientation of the GPU. Fade fine normals before they become subpixel.
Color paint(V p,V n,float d,Color base){
    if(d>164||p.z<1)return base;
    float h=datum(p),region=facies(p,h);
    auto chip=dolomia::tiles[int(floorf(31*p.x+26*p.z))&511][int(floorf(59*p.y-12*p.z))&511];
    float slopeNoise=(chip.facet-127)*.00048f;
    float iron=smooth((region-.15f+slopeNoise*2)/.68f);
    float shale=1-smooth((region+1.07f+slopeNoise*2)/.75f);
    float v=.124f*(h+slopeNoise);
    auto x=sample(.111f*p.y+.014f*p.z,v);
    auto y=sample(.111f*p.x-.018f*p.z,v);
    auto z=sample(.103f*p.x+.039f*p.y+.007f*p.z,-.041f*p.x+.096f*p.y+.046f*p.z);
    float a=sq(sq(n.x)),b=sq(sq(n.y)),c=sq(sq(n.z)),inv=1/(a+b+c);
    a*=inv;b*=inv;c*=inv;
    float tone=(x.pigment*a+y.pigment*b+z.pigment*c)/255.f;
    float side=a>b?p.y:p.x;
    auto fine=sample(side*.217f+.35f,(h+slopeNoise)*.249f-.11f);
    auto leaf=sample(.149f*p.x-.093f*p.y,.524f*(h+slopeNoise));
    float split=.76f*shale*(1-c);
    float vertical=fine.vertical+split*(leaf.vertical-fine.vertical);
    float pigment=fine.pigment+split*(leaf.pigment-fine.pigment);
    float micro=recede(9,43,d);
    V tilt={b*(y.tangent-128)+c*(z.tangent-128),a*(x.tangent-128)+c*(z.vertical-128),
            a*(x.vertical-128)+b*(y.vertical-128)+.37f*micro*(vertical-128)};
    V facet=n+(tilt-n*dot(n,tilt))*.0047f;
    float key=dot(sun,facet)/sqrtf(max(.0001f,dot(facet,facet)*dot(sun,sun)));
    float grain=(chip.grain-127)*.0011f+(pigment-123)*.00172f;
    float light=sat(.29f+.24f*smooth((key+.05f)/.53f)+.21f*key+.13f*n.z
                +.71f*(tone-.46f)+grain*micro+slopeNoise*.74f);
    Color bright=mix(mix(0xf8e8d0,0xffbb78,gold),mix(0xffbb94,0xff9662,gold),iron*.87f);
    bright=mix(bright,mix(0xafc7da,0xce9e94,gold),shale);
    Color out=mix(mix(0x242c47,0x3e293a,gold),bright,light);
    out=out*(.64f+.36f*smooth((tone-.17f)/.36f));
    float lichen=(1-smooth((p.z-31)/42))*smooth((chip.facet*.0023f+chip.grain*.0013f-.56f)/.17f);
    out=mix(out,mix(0x20331f,0xcbac41,light),.55f*lichen);
    return mix(out,base,.86f*smooth((d-36)/128));
}
}
