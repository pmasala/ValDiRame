#pragma once
// Periodic rock pigment. R gives a lit edge and occlusion, G a slab tone,
// B fine sediment and A irregular broken facets. Generated once on load.
namespace dolomia {
constexpr int N=512;
struct Relief {uint8_t bevel,slab,grain,facet;};
static Relief tiles[N][N];
float wash(float x,float y,int n,int m){
    float u=x*(float(n)/N),v=y*(float(m)/N);
    int i=floorf(u),j=floorf(v);float a=smooth(u-i),b=smooth(v-j);
    int l=i&(n-1),r=(i+1)&(n-1),s=j&(m-1),t=(j+1)&(m-1);
    return lerp1(lerp1(noise(l,s),noise(r,s),a),lerp1(noise(l,t),noise(r,t),a),b)-.5f;
}
void bake(){
    static bool done=false;if(done)return;done=true;
    for(int y=0;y<N;y++)for(int x=0;x<N;x++){
        float f=wash(x,y,8,8),v=wash(x,y,32,32),grit=wash(x,y,128,128);
        float dust=noise(x,y)-.5f;
        float X=x+19*f+4*v+2*grit+.78f*dust,Y=y+13*wash(x+35,y,4,8)+4*v+1.6f*grit;
        float u=X/32,w=Y/32,best=15,next=15,tone=0,light=0;
        int a=floorf(u),b=floorf(w);
        for(int i=a-1;i<=a+1;i++)for(int j=b-1;j<=b+1;j++){
            int p=i&15,q=j&15;
            float dx=u-i-.09f-.82f*noise(p+111,q),dy=w-j-.09f-.82f*noise(p,q+33);
            float d=dx*dx+dy*dy;
            if(d<best){
                next=best;best=d;tone=noise(p+47,q+13);light=dy*.65f-dx*.79f;
            }else next=min(next,d);
        }
        float gap=next-best;
        float joint=1-smooth(gap*13);
        float chip=1-smooth(gap*3.4f);
        float grain=.5f+.31f*v+.39f*grit+.23f*dust+.52f*wash(X,Y,16,128);
        float bevel=.53f-.37f*joint+light*(.24f+.51f*chip)+.12f*grit;
        float facet=wash(X+12,Y,32,8)+.53f*wash(X,Y,64,16)+.27f*grit;
        tiles[y][x]={pareti::channel(bevel),pareti::channel(.11f+.68f*tone+.21f*grain),
            pareti::channel(grain),pareti::channel(.5f+facet)};
    }
}
}
