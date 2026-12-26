#pragma once
// Closed, softly shaded patches. Identical vertex pigments for the two renderers.
namespace fur {
inline V cross3(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline V unit3(V a){return a*(1/sqrtf(max(1.e-12f,dot(a,a))));}
struct Point3 {V p; Color col; float visible; mutable int index=-1;};
inline void emit(const Point3& p){
    if(p.index<0){p.index=vertices;mesh[vertices++]={p.p,p.col};}
    actorIndices[actorCount++]=p.index;
}
void face(const Point3& a,const Point3& b,const Point3& c){
    if(max(a.visible,max(b.visible,c.visible))<-.15f)return;
    if(gpu){
        if(vertices+3>int(size(mesh))){overflow=true;return;}
        if(shareActor){
            if(actorCount+3>int(size(actorIndices))){overflow=true;return;}
            if(!actorCount)actorFirst=vertices;
            emit(a);emit(b);emit(c);
            return;
        }
        mesh[vertices++]={a.p,a.col};mesh[vertices++]={b.p,b.col};mesh[vertices++]={c.p,c.col};
        return;
    }
    S u=cam.project(a.p),v=cam.project(b.p),w=cam.project(c.p);
    if(u.q<=0||v.q<=0||w.q<=0)return;
    float x1=v.x-u.x,y1=v.y-u.y,x2=w.x-u.x,y2=w.y-u.y;
    float det=x1*y2-x2*y1;
    if(abs(det)<.001f)return;
    float f=1/det;
    int x0=max(0,int(floorf(min(u.x,min(v.x,w.x))))),xEnd=min(width,int(ceilf(max(u.x,max(v.x,w.x)))));
    int y0=max(0,int(floorf(min(u.y,min(v.y,w.y))))),yEnd=min(height,int(ceilf(max(u.y,max(v.y,w.y)))));
    for(int y=y0;y<yEnd;y++)for(int x=x0;x<xEnd;x++){
        float dx=x+.5f-u.x,dy=y+.5f-u.y;
        float i=(dx*y2-dy*x2)*f,j=(dy*x1-dx*y1)*f,k=1-i-j;
        if(min(i,min(j,k))<-.00001f)continue;
        float q=u.q*k+v.q*i+w.q*j;
        int n=y*width+x;
        if(q<=depth[n])continue;
        depth[n]=q;pixels[n]=(a.col*k+b.col*i+c.col*j).pack();
    }
}
struct Frame {
    V origin,F,L,U;
    float k;
    V dir(V p)const{return F*p.x+L*p.y+U*p.z;}
    V pos(V p)const{return origin+dir(p)*k;}
    Frame joint(V p,float yaw,float pitch,float roll,float size=1) const {
        V f=F*cosf(yaw)+L*sinf(yaw),l=L*cosf(yaw)-F*sinf(yaw);
        V up=U*cosf(pitch)-f*sinf(pitch);
        return {pos(p),f*cosf(pitch)+U*sinf(pitch),l*cosf(roll)+up*sinf(roll),up*cosf(roll)-l*sinf(roll),k*size};
    }
};
int detail=1;
float lockScale=1;

// The latitude, longitude and ridge pattern only depend on tessellation.
struct RingAngles {
    bool ready;
    float x[24],y[24],z[13],radius[13],curl[13][24];
    void prepare(int slices,int rows){
        for(int i=0;i<slices;i++){
            const float a=TwoPi*i/slices;x[i]=cosf(a);y[i]=sinf(a);
            for(int j=0;j<=rows;j++){
                const float lat=Pi*(float(j)/rows-.5f);
                z[j]=sinf(lat);radius[j]=j&&j<rows?cosf(lat):0;
                curl[j][i]=cosf(5*a+2.7f*z[j]+.7f);
            }
        }
        ready=true;
    }
};
RingAngles angles[25];
struct Skin:Frame {
    Skin(Frame a):Frame(a){}
    // Coherent colour bands under the chin, honey-coloured edges in backlight,
    // a small amount of cool reflected light under the belly.
    Point3 pigment(V p,V n,Color c,float height,int finish)const{
        V eye=unit3(cam.pos-p);
        float v=dot(eye,n),d=dot(n,sun);
        float diffuse=smooth((d+.47f)*1.01f);
        float rim=sq(1-sat(v))*sat(.5f+.45f*n.z+.4f*d);
        float shade=.68f+.30f*diffuse+.137f*n.z+.071f*height;
        float glint=finish==1?powf(sat(dot(unit3(sun+eye),n)),24.f):0.f;
        Color warm=Color(1,.79f,.54f)*(rim*(finish==1?12.f:47.f)+glint*65.f);
        Color base=c*shade+warm+Color(4,5,10)*sat(.55f-n.z);
        if(finish==2)base=c;
        return {p,lit(base,dot(p-cam.pos,cam.forward)),v};
    }
    // A profile may taper, roll on an arbitrary axis, or ripple in locks.
    void shape(Color color,V p,V rad,V f,V l,V up,int sides,float taper=0,float ripple=0,int finish=0)const{
        int slices=min(24,sides+(portraitMode?4:detail==2?2:detail<0?-5:detail==0?-2:0));
        slices=max(5,slices);
        int rows=max(4,slices/2);
        auto& table=angles[slices];
        if(!table.ready)table.prepare(slices,rows);
        Point3 prior[24],row[24];
        V world=pos(p);
        f=dir(f);l=dir(l);up=dir(up);
        for(int j=0;j<=rows;j++){
            float h=table.z[j],r=table.radius[j];
            float radius=r*(1-taper*h);
            for(int i=0;i<slices;i++){
                float x=table.x[i],y=table.y[i];
                float curl=ripple?ripple*table.curl[j][i]*r:0;
                V q=world+(f*(rad.x*x*radius*(1+curl))+l*(rad.y*y*radius*(1+curl))+up*(rad.z*h))*k;
                V n=unit3(f*(x*r/rad.x)+l*(y*r/rad.y)+up*((h+taper*r*r)/rad.z));
                row[i]=pigment(q,n,color*(1+curl*.72f),h,finish);
            }
            if(j)for(int i=0;i<slices;i++){
                int m=i+1==slices?0:i+1;
                if(j>1)face(prior[i],prior[m],row[i]);
                if(j<rows)face(prior[m],row[m],row[i]);
            }
            copy(row,row+slices,prior);
        }
    }
    void oval(Color c,V p,V rad,int sides=10,float tilt=0,float taper=0,float curl=0,int finish=0)const{
        float a=cosf(tilt),b=sinf(tilt);
        shape(c,p,rad,{a,0,-b},{0,1,0},{b,0,a},sides,taper,curl,finish);
    }
    void span(Color c,V a,V b,float r,float end,int sides=8,float width=1)const{
        V up=unit3(b-a);
        V f=unit3(cross3(abs(up.y)>.97f?V{1,0,0}:V{0,1,0},up)),l=cross3(up,f);
        float m=(r+end)*.5f;
        shape(c,(a+b)*.5f,{m*1.09f,m*width,.5f*sqrtf(dot(b-a,b-a))+.51f*m},f,l,up,sides,(r-end)/(r+end)*1.29f);
    }
    // Bent, tapered guard locks share a base with the undercoat. Three painted
    // bands across the crest keep their sweep legible without separate hairs.
    void plume(Color c,V center,V direction,V normal,float width,float curl=0)const{
        // Tiny guard locks recede continuously into the undercoat before culling.
        if(lockScale<.005f)return;
        center=center-unit3(normal)*(width*.92f*(1-lockScale));
        direction=direction*lockScale;
        width*=lockScale;
        V n=unit3(normal),side=unit3(cross3(n,direction));
        Point3 prev[5],row[5];
        int steps=detail?6:4;
        for(int j=0;j<=steps;++j){
            float u=float(j)/steps,arc=sinf(Pi*u);
            float reach=(u-.51f)*.96f;
            V mid=center+direction*reach+n*(width*(.32f*arc-.18f+.13f*u))
                 +side*(curl*width*(.48f*sinf(u*5.2f)-.15f));
            float w=width*(.74f+.3f*arc)*(1-u*u*.97f);
            for(int i=0;i<5;i++){
                float s=(i-2)*.5f;
                V q=mid+side*(s*w)+n*(w*(.47f-.61f*s*s));
                V norm=unit3(n+side*(s*.76f)+unit3(direction)*(.31f*(u-.4f)));
                Color col=c*(.83f+.16f*u+.096f*arc+.065f*(i==2));
                row[i]=pigment(pos(q),dir(norm),col,.1f,0);
                if(j&&i){face(prev[i-1],prev[i],row[i]);face(prev[i-1],row[i],row[i-1]);}
            }
            copy(row,row+5,prev);
        }
    }
    void lock(Color c,V p,V rad,float tilt=0,float taper=.14f){
        oval(c,p,rad,7,tilt,taper,.049f);
    }
};
}
