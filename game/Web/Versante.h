#pragma once
// Included by Landscape.h after the four original ridge strips.
namespace versante {
using namespace pendici;
using rame::Point;
constexpr int E=Extent;
inline float fade(float a,float b,float x){return smooth((x-a)/(b-a));}
inline float cover(float x,float y){
    Point p{x,y};
    float z=floorZ(p),s=slope(p);
    float dry=valueNoise(x*.33f,y*.33f);
    float upland=fade(125,170,max(abs(x),abs(y)));
    float altitude=fade(6+upland*11,21+upland*30,z+5*(dry-.5f));
    if(z>48)return 0;
    return (1-.84f*altitude)*(1-.89f*fade(.51f,1.08f,s+.23f*(dry-.5f)));
}
inline Color pigment(float x,float y,Color base){
    float r=sqrtf(x*x+y*y),z=sample(pendici::land,{x,y});
    float shade=valueNoise(.143f*x,.143f*y);
    float scree=valueNoise(.69f*x,.69f*y);
    float high=fade(3,17,z+6*(shade-.5f));
    Color turf=mix(0x204739,0x8caa45,shade);
    Color stone=mix(0x554f50,0xafa081,scree*.72f+shade*.28f);
    Color bracken=mix(turf,mix(0x466438,0xb6ab4e,shade),high);
    return mix(base,mix(bracken,stone,1-cover(x,y)),fade(88,124,r)*fade(0,4,z));
}
// First sample the exact triangles at all metre grid points. Then inspect
// their interiors at sub-cell spacing to catch narrow and folded faces.
template<bool collision> void face(V a,V b,V c){
    V u=b-a,v=c-a;
    if constexpr(!collision){
        float det=u.x*v.y-u.y*v.x;
        if(abs(det)<1e-7f)return;
        for(int i=max(-E,int(floorf(min({a.x,b.x,c.x}))));i<=min(float(E),max({a.x,b.x,c.x}));i++)
        for(int j=max(-E,int(floorf(min({a.y,b.y,c.y}))));j<=min(float(E),max({a.y,b.y,c.y}));j++){
            float s=((i-a.x)*v.y-(j-a.y)*v.x)/det,t=(u.x*(j-a.y)-u.y*(i-a.x))/det;
            if(s>=-.00001f&&t>=-.00001f&&s+t<1.00001f)
                rock[i+E][j+E]=max(rock[i+E][j+E],a.z+s*u.z+t*v.z);
        }
    }else{
        if(min({a.x,b.x,c.x})>126||min({a.y,b.y,c.y})>126||
           max({a.x,b.x,c.x})< -126||max({a.y,b.y,c.y})< -126)return;
        int n=1+int(5.5f*sqrtf(max({dot(u,u),dot(v,v),dot(u-v,u-v)})));
        u=u*(1.f/n);v=v*(1.f/n);
        for(int i=0;i<=n;++i)for(int j=0;j<=n-i;j++){
            V p=a+u*i+v*j;
            if(abs(p.x)>125||abs(p.y)>125||p.z< -2.1f)continue;
            if(p.z>sample(pendici::land,{p.x,p.y})+.015f)
                distanceField[int(roundf(p.x*Q))+Half][int(roundf(p.y*Q))+Half]=0;
        }
    }
}
template<bool collision> void raster(){
    // Include the second strip where it approaches the four corners.
    for(int layer=2;layer<=3;layer++)for(int i=0;i<Segments;i++){
        auto a=ridge[layer][i],b=ridge[layer][(i+1)%Segments];
        for(int j=0;j<3;j++){
            face<collision>(a[j],b[j],a[j+1]);
            face<collision>(b[j],b[j+1],a[j+1]);
        }
    }
}
void build(){
    auto& h=pendici::land;
    for(auto& row:rock)fill_n(row,N,-12.f);
    raster<false>();
    for(int i=-E;i<=E;i++)for(int j=-E;j<=E;j++){
        float x=i,y=j,base=garden::floorBed({x,y}),r=sqrtf(x*x+y*y);
        float lift=0;
        if(r>87){
            float bearing=atan2f(y,x)*(Segments/TwoPi)+Segments;
            int k=int(bearing);
            float peak=0;
            for(int t=-5;t<=5;t++)peak+=ridge[3][(k+t)%Segments][3].z*(6-abs(t))/36.f;
            float fold=valueNoise(x*.048f,y*.048f);
            float start=89+11*fold;
            float up=fade(start,149,r);
            float water=fade(.5f,14.f,edge(x,y));
            float height=clamp(.45f*peak-1.6f,1.35f,14.f);
            lift=up*water*(height*(.73f+.44f*fold)+.63f*valueNoise(x*.14f,y*.14f));
        }
        float top=rock[i+E][j+E];
        // Preserve the building foundation and walkable porch within the slope.
        if(r>87&&lift>0)for(int k=7;k<borgo::M;k++){
            const auto& home=borgo::houses[k];if(home.id>=19)break;
            float b=borgo::plot({x,y},home.x,home.y,home.a+2.,home.b+3.);
            lift*=smooth(b/5.f);
        }
        float bed=base+lift;
        // A rounded toe joins meadow and scree, with a small soil cover.
        float d=max(0.f,1.7f-abs(bed-top));
        h[i+E][j+E]=max(bed,top+.29f)+d*d/6.8f;
    }
    // Limit the grade of the walkable soil. Rock protruding through this
    // envelope remains visible and solid. No ridge vertex is displaced.
    for(int sign:{1,-1}){
        for(int a=1;a<N;a++)for(int b=1;b<N;b++){
            int i=sign==1?a:N-1-a,j=sign==1?b:N-1-b;
            if((i-E)*(i-E)+(j-E)*(j-E)<88*88)continue;
            float& z=h[i][j];
            z=min({z,h[i-sign][j]+.66f,h[i][j-sign]+.66f,h[i-sign][j-sign]+.92f});
            if(b+1<N)z=min(z,h[i-sign][j+sign]+.92f);
        }
    }
    for(int sign:{1,-1})for(int a=1;a<N-1;a++)for(int b=1;b<N-1;b++){
        int i=sign==1?a:N-1-a,j=sign==1?b:N-1-b;
        if((i-E)*(i-E)+(j-E)*(j-E)<89*89)continue;
        float z=h[i][j];
        h[i][j]=.47f*z+.1325f*(h[i+1][j]+h[i-1][j]+h[i][j-1]+h[i][j+1]);
    }
    memset(distanceField,255,sizeof distanceField);
    raster<true>();
    // Chamfer distance in two sweeps. Bilinear lookup also provides a
    // local normal to slide along the rock instead of snagging on a cell.
    for(int s:{1,-1})for(int i=1;i<D-1;i++)for(int j=1;j<D-1;j++){
        int x=s==1?i:D-1-i,y=s==1?j:D-1-j;
        auto& m=distanceField[x][y];auto& row=distanceField[x-s];
        m=uint8_t(min({int(m),row[y]+4,distanceField[x][y-s]+4,row[y-s]+6,row[y+s]+6}));
    }
    ready=true;
    for(auto& row:valley::land)for(auto& cell:row){
        V& p=cell.p;
        if(!near({p.x,p.y}))continue;
        int x=int(p.x)+125,y=int(p.y)+125;
        p.z=h[x+E-125][y+E-125];
        cell.col=pigment(p.x,p.y,cell.col);
        soil[x][y]=pigment(p.x,p.y,soil[x][y]);
    }
}
void grow(){
    // Keep roots in real soil. Diminish tree size and cover independently
    // so the tree line breaks into clumps and isolated stone pines.
    int alive=0;
    for(int i=0;i<trees;i++){
        Plant b=wood[i];float x=b.p.x,y=b.p.y;
        if(near({x,y})){
            float s=slope({x,y}),high=fade(6,19,b.p.z);
            if(clearance({x,y})<.74f||s>.65f||noise(i,833)<high*.68f)continue;
            b.h*=1-.56f*high-.19f*fade(.28f,.61f,s);
            if(b.p.z>7){b.g=.94f;alpine::setTree(b,high>.48f?3:i%3);}
        }
        wood[alive++]=b;
    }
    trees=alive;
    seed=930147;
    for(int i=0;i<3560&&trees<MaxTrees;i++){
        float a=TwoPi*rnd(),r=100+50*rnd();
        float x=r*cosf(a),y=r*sinf(a);
        Point p{x,y}; float z=ground(x,y),s=slope(p);
        if(z<1.5f||edge(x,y)<2||s>.64f||sample(rock,p)>z+.09f||clearance(p)<.98f)continue;
        float high=fade(6,19,z),patchiness=valueNoise(.078f*x,.078f*y);
        float chance=fade(97,127,r)*(.18f+.8f*fade(.28f,.75f,patchiness))*(1-.95f*high)*(1-.93f*fade(.28f,.66f,s));
        if(rnd()>chance||borgo::commons(p,true))continue;
        bool room=true;
        for(int k=0;k<trees;k++){
            V q=wood[k].p;
            if(sq(q.x-x)+sq(q.y-y)<5.5f){room=false;break;}
        }
        if(!room)continue;
        float h=(4.5f+7*rnd())*(1-.67f*high)*(1-.28f*fade(.23f,.66f,s));
        auto& b=wood[trees++];b={{x,y,z},h,1,.86f+.25f*rnd(),0};
        float k=rnd();
        alpine::setTree(b,high>.55f?3:k<.44f?0:k<.66f?1:k<.91f?2:3);
    }
    // Young larches and spruce occupy pockets on the incline. The
    // exposed upper rock and the paths through town remain clear.
    auto previous=seed;seed=69285;
    for(int i=0;i<4600&&trees<MaxTrees;i++){
        float a=rnd()*TwoPi,r=99+58*rnd(),x=r*cosf(a),y=r*sinf(a);
        Point p{x,y};
        float z=ground(x,y),s=slope(p);
        if(z<2||z>23||s>.91f||edge(x,y)<2.7f||clearance(p)<1.36f||
           sample(rock,p)>z+.08f||borgo::clear(p,true))continue;
        float grove=valueNoise(x*.081f,y*.081f),high=fade(7,23,z);
        float rate=(.05f+.73f*fade(.35f,.83f,grove))*(1-.85f*high)*fade(98,119,r);
        if(rnd()>rate)continue;
        bool room=true;
        for(int k=0;k<trees;k++){
            V q=wood[k].p;
            if(sq(q.x-x)+sq(q.y-y)<7.8f){room=false;break;}
        }
        if(!room)continue;
        float h=(4.8f+rnd()*5.9f)*(1-.63f*high)*(1-.31f*fade(.4f,.94f,s));
        auto& tree=wood[trees++];tree={{x,y,z},h,1,.97f+.19f*rnd(),0};
        float k=rnd();
        alpine::setTree(tree,high>.72f?3:k<.44f?0:k<.77f?1:k<.92f?2:3);
    }
    seed=previous;
    int keep=0,rough=0;
    for(int i=0;i<tufts;i++){
        Plant b=patch[i];float x=b.p.x,y=b.p.y;
        if(near({x,y})){
            float c=cover(x,y);
            if(clearance({x,y})<.28f||noise(i,217)>c+.06f)continue;
            b.h*=.48f+.52f*c;
        }
        if(i<coarse)++rough;
        patch[keep++]=b;
    }
    tufts=keep;coarse=rough;
    for(int i=0;i<1680&&tufts<MaxPlants;i++){
        float a=TwoPi*rnd(),r=91+55*rnd(),x=r*cosf(a),y=r*sinf(a);
        float z=ground(x,y),s=slope({x,y});
        if(abs(x)>123||abs(y)>123||z<2||s>.93f||clearance({x,y})<.65f||borgo::clear({x,y},false))continue;
        float high=fade(5,15,z+3*rnd()),k=rnd();
        int id=high<.23f?(i%2?0:4):high<.74f?(k<.42f?13:k<.72f?10:17):(i%2?11:16);
        alpine::colony(id,x,y,4+i%4,1.22f,1.05f-.21f*high);
        if(k<.51f&&tufts<MaxPlants)patch[tufts++]={{x,y,z},(.48f+rnd())*(1-.74f*high),1.69f,.85f,4+i%2};
    }
}
}
