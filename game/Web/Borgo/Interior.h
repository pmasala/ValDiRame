#pragma once
namespace interiors {
// Rasterizzatore CPU per browser senza WebGL 2. Un solo buffer glTF riusato.
typedef unsigned int U;
typedef unsigned char B;
typedef struct {float x,y,z;} V;
typedef struct {float x,y,z,r,g,b,u,v;} Q;
typedef struct {float x,y,z,X,Y,Z;unsigned short r,g,b,a;float u,v;} Vertex;
static float args[96];
using valley::pixels;
using valley::depth;
// Allocate the near-house scratch space only when software rendering needs
// it. The game has no allocator. Retain the same capacity on later visits.
struct RoomStorage {
    alignas(4) B data[16*1024*1024];
    B tiles[12][512*512*4];
    V radiance[420000];
    Q clip[49152];
    static constexpr int capacity=1160000;
    U colour[capacity];
    float distance[capacity];
};
static RoomStorage* storage=nullptr;
API(roomStorage) B* roomStorage(){
    if(!storage){
        size_t base=__builtin_wasm_memory_grow(0,(sizeof(RoomStorage)+65535)/65536);
        if(base==size_t(-1))return nullptr;
        storage=reinterpret_cast<RoomStorage*>(base*65536);
    }
    return storage->data;
}
API(roomTile) B* roomTile(int k){return storage&&k>=0&&k<12?storage->tiles[k]:nullptr;}
API(roomUniforms) float* roomUniforms(){return args;}
API(roomMask) void roomMask(int mask){valley::cpuRooms=storage?mask&0x1fe:0;}
API(roomSelect) void roomSelect(int id){roomMask(id>0&&id<=8?1<<id:0);}
static int W,H;
static float focal,day,t,fire,lamp;
static V eye,F,R,A,ember;
static V vec(float* x){return (V){x[0],x[1],x[2]};}
static V sub(V x,V y){return (V){x.x-y.x,x.y-y.y,x.z-y.z};}
static float dot(V x,V y){return x.x*y.x+x.y*y.y+x.z*y.z;}
static float absf(float x){return __builtin_fabsf(x);}
static float mn(float x,float y){return x<y?x:y;}
static float mx(float x,float y){return x>y?x:y;}
static float sat(float x){return mn(1,mx(0,x));}
static float sq(float x){return __builtin_sqrtf(mx(0,x));}
static int roundDown(float x){return (int)__builtin_floorf(x);}
static int byte(float x){return (int)mn(255,mx(x,0));}
static U rgb(float r,float g,float b){return 0xff000000u|byte(r)|(byte(g)<<8)|(byte(b)<<16);}
static float hash(int x,int y){
 U k=(U)x*2654435761u+(U)y*192942233u;k^=k>>15;k*=89217313;k^=k>>13;return (k&65535)/65535.f;
}
static float noise(float x,float y){
 int i=roundDown(x),j=roundDown(y);float a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
 return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1));
}
static int mirror(float x){
 int k=roundDown(x*512)%1024;k=k<0?k+1024:k;return k>511?1023-k:k;
}
API(roomBegin) void roomBegin(){
 W=valley::width; H=valley::height; eye=vec(args); F=vec(args+3); R=vec(args+6);
 A=vec(args+9); ember=vec(args+12); day=args[15]; t=args[16]; fire=args[17]; lamp=args[18]; focal=valley::cam.focal;
}
static float mix(float a,float b,float x){return a+(b-a)*x;}
static Q interp(Q a,Q b){
 float k=(.045f-a.z)/(b.z-a.z);
 return (Q){mix(a.x,b.x,k),mix(a.y,b.y,k),.045f,mix(a.r,b.r,k),mix(a.g,b.g,k),mix(a.b,b.b,k),mix(a.u,b.u,k),mix(a.v,b.v,k)};
}
static Q project(Q a){
 float iz=1/a.z;
 return (Q){W*.5f+focal*a.x*iz,H*.5f-focal*a.y*iz,iz,a.r*iz,a.g*iz,a.b*iz,a.u*iz,a.v*iz};
}
static void triangle(Q a,Q b,Q c,int tex,int mat){
 a=project(a);b=project(b);c=project(c);
 int x0=mx(mn(a.x,mn(b.x,c.x)),0),x1=mn(mx(a.x,mx(b.x,c.x)),W-1);
 int y0=mx(mn(a.y,mn(b.y,c.y)),0),y1=mn(mx(a.y,mx(b.y,c.y)),H-1);
 if(x0>x1||y0>y1)return;
 float bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y;
 float det=bx*cy-cx*by;
 if(absf(det)<.42f)return;
 float dx=cy/det,dy=-cx/det,ex=-by/det,ey=bx/det;
 for(int y=y0;y<=y1;y++){
  float i=(x0+.5f-a.x)*dx+(y+.5f-a.y)*dy,j=(x0+.5f-a.x)*ex+(y+.5f-a.y)*ey;
  int first=x0,last=x1;
  if(x1-x0>18){
   // Restrict each scan line to the intersection of its three half planes.
   float left=0,right=x1-x0;
   if(dx>.0000001f)left=mx(left,-i/dx);else if(dx<-.0000001f)right=mn(right,-i/dx);
   if(ex>.0000001f)left=mx(left,-j/ex);else if(ex<-.0000001f)right=mn(right,-j/ex);
   float p=1-i-j,s=-dx-ex;
   if(s>.0000001f)left=mx(left,-p/s);else if(s<-.0000001f)right=mn(right,-p/s);
   if(right<left)continue;
   first=x0+(int)left;last=x0+(int)right;
   i+=dx*(first-x0);j+=ex*(first-x0);
  }
  for(int x=first;x<=last;x++,i+=dx,j+=ex){
   float k=1-i-j;if(i<-.00001f||j<-.00001f||k<-.00001f)continue;
   int n=y*W+x;float q=k*a.z+i*b.z+j*c.z;
   if(depth[n]>=q)continue;
   float z=1/q;
   float r=(k*a.r+i*b.r+j*c.r)*z,g=(k*a.g+i*b.g+j*c.g)*z,l=(k*a.b+i*b.b+j*c.b)*z;
   if(tex>=0){
    float u=(k*a.u+i*b.u+j*c.u)*z,v=(k*a.v+i*b.v+j*c.v)*z;
    int o=(mirror(v)*512+mirror(u))*4;B* p=storage->tiles[tex]+o;
    r*=p[0]*.0042f;g*=p[1]*(mat==1?.0048f:.0042f);l*=p[2]*(mat==1?.0051f:.0042f);
   }
   if(mat==5){
    U a=pixels[n];pixels[n]=rgb((a&255)*.89f+13,((a>>8)&255)*.89f+19,((a>>16)&255)*.89f+25);continue;
   }
   depth[n]=q;pixels[n]=rgb(r,g,l);
  }
 }
}
API(roomPart) void roomPart(int off,int size,int indices,int count,int mat,int tex,float x,float y,float z,float c,float s,float selected,float sway){
 if(!storage||size<1||size>49152||count<3||count%3||count>4194304||tex>=12||
    off<0||indices<0||unsigned(off)>sizeof(storage->data)-40*size||unsigned(indices)>sizeof(storage->data)-count*4)return;
 auto data=storage->data;auto clip=storage->clip;auto radiance=storage->radiance;
 Vertex* v=(Vertex*)(data+off);U* ix=(U*)(data+indices);
 float out=mx(args[20],0);
 for(int i=0;i<size;i++,v++){
  V p={x+v->x*c+v->z*s+sway*(v->y-args[21]),y+v->x*s-v->z*c,z+v->y};
  V d=sub(p,eye),e=sub(p,ember);
  float iz=dot(d,F);
  Q q={dot(d,R),dot(d,A),iz,0,0,0,v->u,v->v};
  int cacheKey=(off/40)+i;
  if(args[23]==1.f){
   V rgb=radiance[cacheKey];
   q.r=rgb.x;q.g=rgb.y;q.b=rgb.z;
   clip[i]=q;continue;
  }
  V normal={v->X*c+v->Z*s,v->X*s-v->Z*c,v->Y};
  float av=.105f+.42f*day+out*.43f;
  float sun=mx(0,normal.z*.45f-.42f*normal.x-.70f*normal.y);
  float sky=av*(.615f+.17f*normal.z+sun*.49f);
  float oil=0,air=0;
  for(int j=24;j<60&&args[j+3]>.0f;j+=4){
   V e=sub(p,vec(args+j));oil+=args[j+3]/(.47f+dot(e,e)*1.69f);
  }
  for(int j=60;j<96&&args[j+3]>.0f;j+=4){
   V e=sub(p,vec(args+j));air+=args[j+3]/(.41f+dot(e,e)*1.58f);
  }
  float k=fire*(1.9f+.2f*args[22])/(.36f+dot(e,e)*1.62f)*(.66f+.34f*sat(-dot(e,normal)*2.1f));
  float warm=oil*lamp*.84f;
  q.r=sq(v->r*(sky+k+warm+.65f*air*day))+.12f*selected*255;
  q.g=sq(v->g*(sky+k*.38f+.52f*warm+.876f*air*day))+.074f*selected*255;
  q.b=sq(v->b*(sky*1.14f+k*.094f+.25f*warm+1.27f*air*day))+.04f*selected*255;
  if(mat==4){q.r=28+227*lamp;q.g=17+199*lamp;q.b=9+103*lamp;}
  if(mat==10){q.r=42+209*fire;q.g=21+68*fire;q.b=6;}
  radiance[cacheKey]=(V){q.r,q.g,q.b};
  clip[i]=q;
 }
 for(int id=0;id<count;id+=3){
  const unsigned base=off/40,u=ix[id]-base,v=ix[id+1]-base,w=ix[id+2]-base;
  if(u>=unsigned(size)||v>=unsigned(size)||w>=unsigned(size))continue;
  Q a=clip[u],b=clip[v],c=clip[w];
  if(mx(a.z,mx(b.z,c.z))<.045f)continue;
  const float X=W*.51f/focal,Y=H*.51f/focal;
  if((a.x>a.z*X&&b.x>b.z*X&&c.x>c.z*X)||(a.x<-a.z*X&&b.x<-b.z*X&&c.x<-c.z*X)||(a.y>a.z*Y&&b.y>b.z*Y&&c.y>c.z*Y)||(a.y<-a.z*Y&&b.y<-b.z*Y&&c.y<-c.z*Y))continue;
  if(a.z>=.045f&&b.z>=.045f&&c.z>=.045f){triangle(a,b,c,tex,mat);continue;}
  if(mx(a.z,mx(b.z,c.z))<.045f)continue;
  Q p[]={a,b,c,a},r[4];int k=0;
  for(int i=0;i<3;i++){
   Q f=p[i],g=p[i+1];if(f.z>=.045f)r[k++]=f;
   if((f.z>=.045f)!=(g.z>=.045f))r[k++]=interp(f,g);
  }
  for(int i=2;i<k;i++)triangle(r[0],r[i-1],r[i],tex,mat);
 }
}
// Reuse the still-camera cache for the outgoing view during a transition.
// Both images use the current camera, sky and depth. No frame history trails.
API(roomDistant) int roomDistant(int id){
 const int count=W*H;
 if(!storage||id<1||id>8||!valley::detailed(id)||count<=0||count>RoomStorage::capacity)return 0;
 memcpy(storage->colour,pixels,count*4);
 memcpy(storage->distance,depth,count*4);
 if(id==2){
    valley::rooms::structure();
    valley::cpuRooms^=1<<id;valley::rooms::leaves();valley::cpuRooms^=1<<id;
 }else valley::town::display(id);
 for(int i=0;i<count;i++)std::swap(storage->colour[i],pixels[i]);
 memcpy(depth,storage->distance,count*4);
 return 1;
}
API(roomBlend) void roomBlend(float amount){
 if(!storage||W*H>RoomStorage::capacity)return;
 unsigned t=unsigned(valley::sat(amount)*256+.5f);
 for(int i=0;i<W*H;i++){
   const U p=storage->colour[i],q=pixels[i];
   if(p==q)continue;
   const U rb=((p&0xff00ff)*(256-t)+(q&0xff00ff)*t+0x800080)>>8;
   const U g=((p&0xff00)*(256-t)+(q&0xff00)*t+0x8000)>>8;
   pixels[i]=0xff000000|(rb&0xff00ff)|(g&0xff00);
 }
}
API(roomActors) void roomActors(int save){
 const int count=W*H;
 if(save&&count<=RoomStorage::capacity){
    memcpy(storage->colour,pixels,count*4);
    memcpy(storage->distance,depth,count*4);
 }
 valley::actors(world,world.current,valley::roomPorch,valley::cam.pos);
 valley::cpuRooms=0;
}
API(roomRestore) U* roomRestore(){
 const int count=W*H;
 if(!storage||count>RoomStorage::capacity||W!=valley::width||H!=valley::height)return nullptr;
 memcpy(pixels,storage->colour,count*4);
 memcpy(depth,storage->distance,count*4);
 t=valley::t=world.seconds;
 return pixels;
}
API(roomFinish) void roomFinish(float size,float X,float Y){
 V d=sub(ember,eye);float Z=dot(F,d);
 if(Z<.01f||fire<.005f)return;
 float x0=W*.5f+focal*dot(R,d)/Z,y0=H*.5f-focal*dot(A,d)/Z,r=focal*size/Z;
 float angle=mx(.31f,absf(X*F.x+Y*F.y));
 for(int y=mx(0,y0-.63f*r);y<=mn(H-1,y0+.39f*r);y++){
  for(int x=mx(0,x0-.62f*r);x<=mn(W-1,x0+.62f*r);x++){
   int i=y*W+x;
   float u=(x-x0)/r/angle,v=(y0-y)/r;
   if(u*u>.39f)continue;
   if(depth[i]>0&&1/depth[i]<Z-.46f)continue;
   float w=noise(u*7,v*3-3.1f*t);float k=noise(u*16+w,v*7-7.9f*t);
   float h=(v+.28f)/(.69f*fire+.01f);
   float shape=.946f-absf(u+(w-.5f)*.18f*h)*2.76f-h*.91f+(w-.53f)*.57f+(k-.52f)*.65f+.23f*(noise(39*u+3*w,4*v-7.3f*t)-.5f);
   float a=sat(shape*9)*sat((v+.32f)*15)*sat((1.13f-h)*9)*fire;
   float near=depth[i]>0?1/depth[i]:9999;
   if(near<Z-.17f*size)a=0;
   float halo=sat(1.f-(u*u+v*v)*3)*fire*(near>Z-.46f?1:0);
   U old=pixels[i];
   pixels[i]=rgb(mix(old&255,255,a)+41*halo,mix((old>>8)&255,66+205*sat(2.1f*shape),a)+13*halo,mix((old>>16)&255,9+138*sat(1.59f*shape-.36f),a));
  }
 }
}

}
