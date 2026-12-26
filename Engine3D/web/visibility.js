// Planes point into the frustum. Their absolute components give the support
// distance of an axis-aligned box, including every point of a bent plant.
export function frustum(){
  const planes=new Float64Array(4*6);
  let x,y,z;
  return {
    planes,
    set(camera,sx,sy,area){
      x=camera[0];y=camera[1];z=camera[2];
      for(let side=0;side<4;side++){
        const axis=side<2?6:9;
        const scale=(side%2?-1:1)*(side<2?sx:sy);
        for(let i=0;i<3;i++){
          const a=(area?area[side]*(side%2?1:-1):1)*camera[3+i]+scale*camera[axis+i];
          planes[6*side+i]=a;
          planes[6*side+3+i]=Math.abs(a);
        }
      }
    },
    visible(cx,cy,cz,radius,h){
      const dx=cx-x,dy=cy-y,dz=cz-z;
      for(let i=0;i<24;i+=6){
        const d=dx*planes[i]+dy*planes[i+1]+dz*planes[i+2];
        if(d+radius*(planes[i+3]+planes[i+4])+h*planes[i+5]<-.01)return false;
      }
      return true;
    }
  };
}

// Keep the original triangulation. Only the order of the static index buffer
// changes. Consecutive visible patches share one draw, including across rows.
export function gridPatches(land,cells,step,pitch,half){
  if(!Number.isInteger(cells)||!Number.isInteger(step)||step<1||cells<1||
      cells%step||cells>255||pitch<3||land.length<(cells+1)**2*pitch)
    throw new RangeError('Invalid grid or index capacity');
  const indices=new Uint16Array(cells*cells*6),boxes=[];
  let n=0;
  for(let x=0;x<cells;x+=step)for(let y=0;y<cells;y+=step){
    let bottom=Infinity,top=-Infinity;
    for(let i=x;i<=x+step;i++)for(let j=y;j<=y+step;j++){
      const v=i*(cells+1)+j,h=land[v*pitch+2];
      bottom=Math.min(h,bottom);top=Math.max(h,top);
      if(i===x+step||j===y+step)continue;
      indices[n++]=v;indices[n++]=v+(cells+1);indices[n++]=v+(cells+2);
      indices[n++]=v;indices[n++]=v+(cells+2);indices[n++]=v+1;
    }
    boxes.push({x:x-half+step/2,y:y-half+step/2,z:(top+bottom)/2,h:(top-bottom)/2});
  }
  const stride=step*step*6;
  return {indices,boxes,draw(gl,frustum,mirror){
    let start=-1;
    for(let i=0;i<=boxes.length;i++){
      const b=boxes[i];
      if(b&&frustum.visible(b.x,b.y,mirror?-b.z:b.z,step/2,b.h)){
        if(start===-1)start=i;
      }else if(start!==-1){
        gl.drawElements(gl.TRIANGLES,(i-start)*stride,gl.UNSIGNED_SHORT,start*stride*2);
        start=-1;
      }
    }
  }};
}
