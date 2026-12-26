// Nearest guaranteed opaque surface in each screen tile. A rectangle has
// to block all four rays itself. Holes, glass and uncertain tiles stay open.
export function depthTiles(cols=24,rows=24){
  const pitch=cols+1,field=new Float64Array(cols*rows);
  const rays=Array.from({length:3},()=>new Float64Array(pitch*(rows+1)));
  const prev=new Float64Array(pitch);
  const levels=[{data:field,w:cols,h:rows}];
  for(let w=cols,h=rows;w>1||h>1;){
    w=Math.ceil(w/2);h=Math.ceil(h/2);
    levels.push({data:new Float64Array(w*h),w,h});
  }
  const stats={levels:levels.length,queries:0,coarse:0,leaves:0,hidden:0};
  function build(){
    for(let d=1;d<levels.length;d++){
      const src=levels[d-1],out=levels[d];
      for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++){
        const a=y*2*src.w+2*x,b=a+(x*2+1<src.w?1:0),c=y*2+1<src.h?src.w:0;
        out.data[y*out.w+x]=Math.max(src.data[a],src.data[b],src.data[a+c],src.data[b+c]);
      }
    }
  }
  // An uncovered sample contributes Infinity at every ancestor. A failed
  // coarse query refines only the exact footprint, never the entire screen.
  function covered(d,x,y,x0,y0,x1,y1,near){
    const l=levels[d],z=l.data[y*l.w+x];
    if(!d){stats.leaves++;return z<near}
    stats.coarse++;
    if(z<near)return true;
    const size=1<<d,left=x*size,low=y*size;
    if(x0<=left&&y0<=low&&x1>=left+size-1&&y1>=low+size-1)return false;
    const midX=left+(size>>1),midY=low+(size>>1);
    for(let j=+(y0>=midY);j<=+(y1>=midY);j++)
      for(let i=+(x0>=midX);i<=+(x1>=midX);i++)
        if(!covered(d-1,2*x+i,2*y+j,x0,y0,x1,y1,near))return false;
    return true;
  }
  let e,sx,sy,active;
  function paint(axis,p,u0,u1,v0,v1){
    const u=axis===0?1:0,v=axis===2?1:2,offset=p-e[axis];
    if(Math.abs(offset)<.12)return;
    const normal=rays[axis],a=rays[u],b=rays[v];
    u0+=.004-e[u];u1-=.004+e[u];v0+=.004-e[v];v1-=.004+e[v];
    for(let y=0,k=0;y<=rows;y++){
      let left=0,above=0;
      for(let x=0;x<=cols;x++,k++){
        const depth=offset/normal[k];
        const du=a[k]*depth,dv=b[k]*depth;
        const hit=depth>.105&&depth<32&&du>u0&&du<u1&&dv>v0&&dv<v1?depth:0;
        const up=prev[x];
        if(y&&x&&hit&&left&&up&&above){
          const j=(y-1)*cols+x-1;
          field[j]=Math.min(field[j],Math.max(hit,left,up,above)+.035);
          active=true;
        }
        prev[x]=left=hit;above=up;
      }
    }
  }
  function update(scene,scaleX,scaleY,submit){
    stats.queries=stats.coarse=stats.leaves=stats.hidden=0;active=false;e=scene;sx=scaleX;sy=scaleY;
    let prepared=false;
    submit((...args)=>{
      if(!prepared){
        field.fill(Infinity);
        for(let i=0;i<3;i++)for(let y=0,k=0;y<=rows;y++){
          const base=e[3+i]+(2*y/rows-1)*e[9+i]/sy;
          for(let x=0;x<=cols;x++)rays[i][k++]=base+(2*x/cols-1)*e[6+i]/sx;
        }
        prepared=true;
      }
      paint(...args);
    });
    if(active)build();
    return active?hidden:null;
  }
  // The convex hull of a box and its translation includes every possible
  // receiver along the shadow ray. Bound its two ends before projection.
  function hidden(x,y,z,r,h,tx=0,ty=0,tz=0){
    if(!active)return false;
    x-=e[0];y-=e[1];z-=e[2];
    let l=Infinity,b=Infinity,u=-Infinity,t=-Infinity,near=Infinity;
    for(let k=0;k<=(tx||ty||tz?1:0);k++){
      const d=x*e[3]+y*e[4]+z*e[5];
      const spread=r*(Math.abs(e[3])+Math.abs(e[4]))+h*Math.abs(e[5]);
      const n=d-spread,f=d+spread;
      if(n<.105)return false;
      near=Math.min(near,n);
      const a=x*e[6]+y*e[7]+z*e[8],c=x*e[9]+y*e[10]+z*e[11];
      const dx=r*(Math.abs(e[6])+Math.abs(e[7]))+h*Math.abs(e[8]);
      const dy=r*(Math.abs(e[9])+Math.abs(e[10]))+h*Math.abs(e[11]);
      l=Math.min(l,(a-dx)/(a<dx?n:f));u=Math.max(u,(a+dx)/(a>-dx?n:f));
      b=Math.min(b,(c-dy)/(c<dy?n:f));t=Math.max(t,(c+dy)/(c>-dy?n:f));
      x+=tx;y+=ty;z+=tz;
    }
    const x0=Math.max(0,Math.floor((l*sx+.999)*cols*.5)),x1=Math.min(cols-1,Math.floor((u*sx+1.001)*cols*.5));
    const y0=Math.max(0,Math.floor((b*sy+.999)*rows*.5)),y1=Math.min(rows-1,Math.floor((t*sy+1.001)*rows*.5));
    if(x1<x0||y1<y0)return false;
    stats.queries++;
    if(x1-x0<=1&&y1-y0<=1){
      for(let i=y0;i<=y1;i++)for(let j=x0;j<=x1;j++){
        stats.leaves++;
        if(field[cols*i+j]>=near)return false;
      }
    }else if(!covered(levels.length-1,0,0,x0,y0,x1,y1,near))return false;
    stats.hidden++;
    return true;
  }
  update.stats=stats;
  return update;
}

// Accept only two exact coplanar right triangles sharing the diagonal of
// an axis-aligned rectangle. No hulls spanning openings or separate pages.
export function opaquePanels(s,step=384){
 const result=[]
 for(let a=0;a+35<s.length;a+=18){
  const page=Math.floor(a/(step*18))
  if(Math.floor((a+18)/(step*18))!==page)continue
  for(let axis=0;axis<3;axis++){
   const p=s[a+axis],u=axis?0:1,v=axis===2?1:2
   if(s[a+6+axis]!==p||s[a+12+axis]!==p)continue
   const x0=Math.min(s[a+u],s[a+6+u],s[a+12+u]),x1=Math.max(s[a+u],s[a+6+u],s[a+12+u])
   const y0=Math.min(s[a+v],s[a+6+v],s[a+12+v]),y1=Math.max(s[a+v],s[a+6+v],s[a+12+v])
   const area=(x1-x0)*(y1-y0)
   if(area<.24)continue
   let m=0,n=0
   for(let j=0;j<36;j+=6){
    const k=a+j,x=s[k+u],y=s[k+v]
    if(s[k+axis]!==p||(x!==x0&&x!==x1)||(y!==y0&&y!==y1)){n=0;break}
    const bit=1<<((x===x1?1:0)+(y===y1?2:0))
    if(j<18)m|=bit;else n|=bit
   }
   if((m|n)!==15||![6,9].includes(m&n)||m===15||n===15||m===(m&n)||n===(m&n))continue
   result.push({area,page,args:[axis,p,x0,x1,y0,y1]})
   a+=18;break
  }
 }
 return result.sort((a,b)=>b.area-a.area).slice(0,40)
}
