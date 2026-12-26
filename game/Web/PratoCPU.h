#pragma once
// CPU near models share the geometry and the contact joints of the WebGL renderer.
// Reserve compact static buffers. No memory growth during play.
namespace understory {
struct Point {V p,n,c;float u,v,material,joint;};
static_assert(sizeof(Point)==13*sizeof(float));
struct Mesh {int first,count,start,indices,coarse,retained;};
constexpr int MaxPoints=48000,MaxIndices=120000,MaxModel=5600;
Point points[MaxPoints];
uint16_t connectivity[MaxIndices],parent[MaxPoints],outer[MaxIndices],kept[MaxPoints];
Mesh models[20];
int vertexTop=0,indexTop=0;
S projected[MaxModel];Color pigment[MaxModel];
// Contract identical vertex IDs to those used by the GPU. Build the short
// triangle list once. A model without a valid parent map is never drawn.
struct Tissue {V c;float base,scale;};
Tissue tissues[MaxPoints];
Tissue tissueFor(const Point& src){
        float s=sat(src.p.z),edge=abs(src.u);
        float tissue=1.f,tone=.69f+.24f*src.v+.10f*s;
        V c=src.c;
        if(src.material==2){
            tone+=.08f*edge;
            float throat=1-smooth(src.v*1.72f);
            c.x*=1-.29f*throat;c.y*=1-.48f*throat;c.z*=1-.19f*throat;
            c=c+V{.11f,.092f,.081f}*((1-src.v)*recede(.01f,.09f,edge));
            c=c+V{.17f,.128f,.116f}*smooth((src.v-.56f)*2.6f);
        }else if(src.material==1||src.material==4){
            tissue=.84f+.18f*src.v;
            c=c+V{.092f,.086f,.021f}*recede(.01f,.09f,edge);
        }
        return {c,tone,tissue};
}
bool prepareOuter(int id){
    if(id<20||id>=40)return false;
    auto& g=models[id-20];
    g.coarse=g.retained=0;
    for(int i=0;i<g.count;i++){
        tissues[g.first+i]=tissueFor(points[g.first+i]);
        auto v=parent[g.first+i];
        if(v>=g.count||parent[g.first+v]!=v)return false;
        if(v==i)kept[g.first+g.retained++]=i;
    }
    for(int i=g.start;i<g.start+g.indices;i+=3){
        if(connectivity[i]>=g.count||connectivity[i+1]>=g.count||connectivity[i+2]>=g.count)return false;
        int a=parent[g.first+connectivity[i]],b=parent[g.first+connectivity[i+1]],c=parent[g.first+connectivity[i+2]];
        if(a==b||b==c||c==a)continue;
        outer[g.start+g.coarse++]=a;outer[g.start+g.coarse++]=b;outer[g.start+g.coarse++]=c;
    }
    return g.coarse>0;
}
bool nearPlant(int i,V delta){
    const Plant& b=patch[i];
    float d2=dot(delta,delta);
    if(b.kind<20||b.kind>=40)return false;
    auto& g=models[b.kind-20];
    if(!g.coarse||!contact::articulated(i))return false;
    if(d2>=40.f*40.f)return true;
    const float distance=sqrtf(d2);
    const float fade=smooth((distance-28.f)/12.f);
    const float morph=smooth((distance/clamp(.61f+.66f*b.h,.82f,1.46f)-6.f)/7.f);
    const bool simple=morph>=1.f;
    float forward=dot(delta,cam.forward);
    float span=b.h*(b.w+.5f)+.53f;
    if(abs(dot(delta,cam.right))>max(forward,0.f)*width*.5f/cam.focal+span)return true;
    if(abs(dot(delta,cam.up))>max(forward,0.f)*height*.5f/cam.focal+span)return true;
    auto inf=contact::info[i];
    float air=gust(b.p.x,b.p.y);
    float wave=air*(.96f+.38f*sinf(t*2.4f+.42f*sinf(t*.59f)-.53f*b.p.y+.19f*b.p.x));
    float wind=wave*contact::sway(b.kind)*b.h;
    float gain=b.g*(.95f+.12f*noise(i,29))*(1-.12f*sky.wet);
    auto rotate=[&](V a){return V{a.x*inf.x-a.y*inf.y,a.x*inf.y+a.y*inf.x,a.z};};
    const int size=simple?g.retained:g.count;
    for(int k=0;k<size;k++){
        int j=simple?kept[g.first+k]:k;
        auto target=simple?j:parent[g.first+j];
        auto src=points[g.first+j];
        if(morph>0&&target!=j){
            const auto& dst=points[g.first+target];
            src.p=src.p+(dst.p-src.p)*morph;src.n=src.n+(dst.n-src.n)*morph;
            src.c=src.c+(dst.c-src.c)*morph;src.u+=morph*(dst.u-src.u);src.v+=morph*(dst.v-src.v);
        }
        V q=rotate(src.p);
        q.x*=b.w;q.y*=b.w;
        float s=sat(q.z);
        V push{.28f*wind,.96f*wind,-b.h*(.033f*abs(wave)+.052f*sky.wet)};
        if(inf.row>0&&src.joint>=0&&src.joint<contact::Columns)
            push=push+contact::bends[int(inf.row)-1][int(src.joint)].offset;
        V world=b.p+q*b.h+push*(s*(.29f+.71f*s));
        world.z-=.017f;
        projected[j]=cam.project(world);
        if(projected[j].q<=0)continue;
        V n=rotate(src.n);
        const auto tone=(morph>0&&target!=j)?tissueFor(src):tissues[g.first+j];
        V c=tone.c;
        float light=tone.base+.34f*abs(dot(n,sun));
        pigment[j]=Color(c.x,c.y,c.z)*tint*(255*gain*light*tone.scale);
    }
    const uint16_t* faces=simple?outer:connectivity;
    const int end=g.start+(simple?g.coarse:g.indices);
    for(int j=g.start;j<end;j+=3){
        int a=faces[j],b=faces[j+1],c=faces[j+2];
        // prepareOuter checked all indices when the model was installed.
        auto A=projected[a],B=projected[b],C=projected[c];
        if(A.q<=0||B.q<=0||C.q<=0)continue;
        if((A.x<0&&B.x<0&&C.x<0)||(A.x>=width&&B.x>=width&&C.x>=width))continue;
        // Omit triangles containing no sample centres. Keep the same
        // half-open convention as the scanline coverage calculation.
        if(ceilf(A.y-.5f)==ceilf(B.y-.5f)&&ceilf(B.y-.5f)==ceilf(C.y-.5f))continue;
        if(ceilf(A.x-.5f)==ceilf(B.x-.5f)&&ceilf(B.x-.5f)==ceilf(C.x-.5f))continue;
        paintGround(A,B,C,pigment[a],pigment[b],pigment[c],fade);
    }
    return true;
}
// A view can span at most 31 x 31 one-metre cells. Cache immutable
// terrain samples, colours and trigonometry, but never wind or pressure.
struct Tuft {V base,dir[6];Color color;float seed,sx,sy,scale;};
struct Cell {int x=999,y=999,n=0;Tuft tufts[15];};
Cell grassCells[32*32];
const Cell& meadowCell(int i,int j){
    auto &cell=grassCells[(unsigned(i)&31)*32+(unsigned(j)&31)];
    if(cell.x==i&&cell.y==j)return cell;
    cell.x=i;cell.y=j;cell.n=0;
    auto z=[](int x,int y){return max(abs(x),abs(y))<=125?land[x+125][y+125].p.z:ground(x,y);};
    float za=z(i,j),zb=z(i+1,j),zc=z(i+1,j+1),zd=z(i,j+1);
    for(int l=0;l<15;l++){
        float u=noise(i*13+l,j*7+21),v=noise(i*15+39,j*11+l);
        float x=i+u,y=j+v;
        if(!grassSite(x,y))continue;
        auto& dst=cell.tufts[cell.n++];
        dst.sx=u>=v?zb-za:zc-zd;dst.sy=u>=v?zc-zb:zd-za;
        dst.base={x,y,za+u*dst.sx+v*dst.sy-.011f};
        dst.seed=noise(i*7+17,j*13+l);
        dst.scale=x*x+y*y>86*86?.42f+.58f*versante::cover(x,y):1;
        dst.color=meadowColour(x,y)*(.86f+.28f*noise(i+l,j));
        for(int m=0;m<6;m++){
            float az=m*2.39996f+dst.seed*TwoPi;
            dst.dir[m]={cosf(az),sinf(az),0};
        }
    }
    return cell;
}
void grass(){
    const int cx=int(floorf(cam.pos.x)),cy=int(floorf(cam.pos.y));
    for(int i=cx-15;i<=cx+15;i++)for(int j=cy-15;j<=cy+15;j++){
        V delta=V{i+.5f,j+.5f,ground(i,j)}-cam.pos;
        float z=dot(delta,cam.forward);
        if(z<-.8f||abs(dot(delta,cam.right))>z*width*.5f/cam.focal+1||delta.x*delta.x+delta.y*delta.y>225)continue;
        float breeze=gust(i+.5f,j+.5f);
        const auto& cell=meadowCell(i,j);
        for(int l=0;l<cell.n;l++){
            const auto& strip=cell.tufts[l];
            const V root=strip.base;
            float x=root.x,y=root.y,seed=strip.seed,range=hypotf(x-cam.pos.x,y-cam.pos.y);
            float primary=recede(9.1f+1.4f*seed,12.6f+1.4f*seed,range);
            if(primary<=0)continue;
            float fine=recede(5.8f+1.6f*seed,9.4f+1.6f*seed,range);
            float h=(.105f+.21f*seed)*strip.scale;
            const V v=root-cam.pos;
            const float size=max(0.f,dot(v,cam.forward))*.5f/cam.focal;
            if(abs(dot(v,cam.right))>size*width+.93f||abs(dot(v,cam.up))>size*height+.86f)continue;
            auto pressure=meadow::trace(x,y);
            float tilt=breeze*(.42f+.18f*sinf(t*3.f+x+y+seed*3.f));
            Color paint=strip.color*tint;
            for(int m=0;m<6;m++){
                float mass=m<3?primary*(2-fine):fine;
                if(mass<=0)break;
                const V dir=strip.dir[m];
                V p=root+dir*(m*.032f);
                p.z+=(p.x-x)*strip.sx+(p.y-y)*strip.sy;
                V w=cam.right*((.013f+.008f*seed)*mass);
                // Bend tall leaves about a fixed base without sliding the roots.
                V tip=p+(dir*.42f+V{.28f*tilt+pressure.x,.96f*tilt+pressure.y,1-.75f*pressure.z})*(h*(.97f-.055f*m));
                S end=cam.project(tip),A=cam.project(p-w),B=cam.project(p+w);
                if(end.q>0&&A.q>0&&B.q>0){
                    float curve=recede(5.4f,8.f,range);
                    if(m>=3||curve<=0){paintGround(A,B,end,paint*.51f,paint*.59f,paint*1.22f);continue;}
                    V fold=(p+tip)*.5f+V{-.049f*tilt*h,-.16f*tilt*h,.093f*h}*curve;
                    V middle=w*(.5f+.17f*curve);
                    S C=cam.project(fold-middle),D=cam.project(fold+middle);
                    if(C.q<=0||D.q<=0)continue;
                    const Color left=paint*(.51f-.07f*curve),right=paint*(.59f-.10f*curve);
                    const Color l=paint*(.865f+.005f*curve),r=paint*(.905f+.005f*curve);
                    paintGround(A,B,C,left,right,l);
                    paintGround(C,B,D,l,right,r);
                    paintGround(C,D,end,l,r,paint*(1.22f+.01f*curve));
                }
            }
        }
    }
}
}
