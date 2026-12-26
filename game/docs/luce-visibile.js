// The river is a flat translucent surface, depth-tested against the opaque
// triangulated terrain. Only cells with a low corner can expose a water sample.
// Expand the interval for waves, the 12 active rings and bilinear filtering.
export function riverWindow(land,w,mask){
  const wet=[];
  for(let i=0;i<250;i+=2)for(let j=76;j<175;j+=2){
    let low=Infinity;
    for(let a=i;a<=i+2;a++)for(let b=j;b<=j+2;b++)
      low=Math.min(low,land[9*(a*251+b)+2]);
    if(low<.28)wet.push([i-124,j-124]);
  }
  // Refine only the boundary cells of the 2 m grid. A low corner on
  // a neighbouring triangle need not widen the reflected camera.
  const shore=new Map();
  for(const [x,y] of wet){
    const mask=[];
    for(const i of [-1,0])for(const j of [-1,0]){
      const k=9*((125+x+i)*251+125+y+j)+2;
      if(Math.min(land[k],land[k+9],land[k+2259],land[k+2268])<.28)
        mask.push(x+i+.5,y+j+.5);
    }
    if(mask.length<8)shore.set(x*256+y,mask);
  }
  // Include the lake head and spring beyond the old valley seam.
  if(w)for(const sign of [-1,1])for(let x=126;x<=138;x+=2)for(let y=-47;y<48;y+=2){
    let low=Infinity;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)low=Math.min(low,w.height(sign*x+i,y+j));
    if(low<.28)wet.push([sign*x,y]);
  }
  // An entire tile can hide behind a bank. At each cross section check the
  // minimum of ALL vertices of the overlapping cells, never just the centre.
  function blocked(x,y,z,dx,dy,radius=1,height=0){
    for(let i=3;i<16;i++){
      const t=i/16,top=z*(1-t)+height*t+.21;
      const a=125+x+t*dx,b=125+y+t*dy;
      const x0=Math.floor(a-t*radius),x1=Math.ceil(a+t*radius),y0=Math.floor(b-t*radius),y1=Math.ceil(b+t*radius);
      if(x0<0||y0<0||x1>250||y1>250)continue;
      let solid=true;
      for(let u=x0;solid&&u<=x1;u++)for(let v=y0;v<=y1;v++)
        if(land[(251*u+v)*9+2]<=top){solid=false;break}
      if(solid)return true;
    }
    return false;
  }
  const whole=[-1,1,-1,1],region=[0,0,0,0];
  return function(view,eye,W,H,focal,drift){
    const x=eye[0],y=eye[1],z=eye[2];
    const sx=2*focal/W,sy=2*focal/H;
    const mx=.017+2*drift+12/W,my=.072+2*drift+12/H;
    mask?.start(eye,sx,sy);
    view.hidden=null;
    if(Math.abs(x)>123||Math.abs(y)>123||z<.26)return whole;
    view.hidden=(a,b,h,r)=>blocked(x,y,z,a-x,b-y,r,h);
    let left=1,right=-1,bottom=1,top=-1;
    for(let i=0;i<wet.length;i++){
      const [a,b]=wet[i];
      if(!view.visible(a,b,0,1.03,.03))continue;
      if(view.behind?.(a,b,0,1.04,.04)||blocked(x,y,z,a-x,b-y))continue;
      const parts=shore.get(a*256+b);
      for(let k=0;k<(parts?parts.length:2);k+=2){
        const cx=parts?parts[k]:a,cy=parts?parts[k+1]:b,r=parts?.5:1;
        if(parts&&(!view.visible(cx,cy,0,.53,.03)||view.behind?.(cx,cy,0,.54,.04)||
           blocked(x,y,z,cx-x,cy-y,r)))continue;
        let l=Infinity,rgt=-Infinity,high=-Infinity,bt=Infinity;
        for(let j=0;j<4;j++){
          const dx=cx-x+((j&1)?r:-r),dy=cy-y+((j&2)?r:-r);
          const d=dx*eye[3]+dy*eye[4]-z*eye[5];
          if(d<=.12)return whole;
          const u=(dx*eye[6]+dy*eye[7]-z*eye[8])*sx/d;
          const v=(dx*eye[9]+dy*eye[10]-z*eye[11])*sy/d;
          l=Math.min(l,u);rgt=Math.max(rgt,u);bt=Math.min(bt,v);high=Math.max(high,v);
          left=Math.min(left,u);right=Math.max(right,u);
          bottom=Math.min(bottom,v);top=Math.max(top,v);
        }
        mask?.add(l-mx,rgt+mx,bt-my,high+my);
      }
    }
    if(left>right)return null;
    mask?.finish();
    region[0]=Math.max(-1,left-mx);region[1]=Math.min(1,right+mx);
    region[2]=Math.max(-1,bottom-my);region[3]=Math.min(1,top+my);
    return region;
  };
}

// A shadow receiver is on a ray from the caster opposite the sun. Intersect
// the swept bounding box, including wind, contact and the PCF footprint, with
// both camera frusta. An off-screen object may still shade a visible pixel.
export function shadowVolume(main,mirror,land){
  let floor=-1;
  for(let j=2;j<land.length;j+=9)floor=Math.min(floor,land[j]-1);
  let sunX,sunY;
  let mx,my,mz,xx,xz,yx,yy,yz,reflected;
  const front=new Float64Array(4),back=new Float64Array(4);
  function set(scene,centre,water){
    reflected=water;
    mx=centre[0];my=centre[1];mz=centre[2];
    const a=scene[12],b=scene[13],c=Math.max(.27,scene[14]);
    sunX=-a/c;sunY=-b/c;
    const len=Math.hypot(a,b,c),r=Math.hypot(a,c);
    xx=-c/r;xz=a/r;
    yx=-xz*b/len;yy=r/len;yz=xx*b/len;
    for(let j=0;j<4;j++){
      const n=j*6,p=main.planes,q=mirror.planes;
      front[j]=-(p[n]*a+p[n+1]*b)/c-p[n+2];
      if(water)back[j]=-(q[n]*a+q[n+1]*b)/c+q[n+2];
    }
  }
  function reaches(p,dir,x,y,z,r,h,end,cam){
    let start=0;
    for(let j=0;j<4;j++){
      const i=6*j;
      const d=x*p[i]+y*p[i+1]+z*p[i+2]+r*(p[i+3]+p[i+4])+h*p[i+5];
      const slope=dir[j];
      if(slope<0)end=Math.min(end,-d/slope);
      else if(slope>0)start=Math.max(start,-d/slope);
      else if(d<0)return false;
      if(start>end)return false;
    }
    if(dir===front&&main.behind&&main.behind(x+cam[0]+sunX*start,y+cam[1]+sunY*start,z+cam[2]-start,r,h,
       sunX*(end-start),sunY*(end-start),start-end))return false;
    return true;
  }
  function casts(x,y,z,r,h,eye){
    const dx=x-mx,dy=y-my,dz=z-mz;
    r+=.26;h+=.26;
    if(Math.abs(dx*xx+dz*xz)>38+Math.abs(xx)*r+Math.abs(xz)*h||
       Math.abs(dx*yx+dy*yy+dz*yz)>38+(Math.abs(yx)+yy)*r+Math.abs(yz)*h)return false;
    return reaches(main.planes,front,x-eye[0],y-eye[1],z-eye[2],r,h,z+h-floor,eye)||
      (reflected&&reaches(mirror.planes,back,x-eye[0],y-eye[1],-z-eye[2],r,h,z+h+.2));
  }
  return {set,casts};
}
