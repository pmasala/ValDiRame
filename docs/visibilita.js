// Planes point into the frustum. Their absolute components give the support
// distance of an axis-aligned box, including every point of a bent plant.
export function frustum(){
  const planes=new Float64Array(4*6);
  let x,y,z;
  return {
    set(camera,sx,sy){
      x=camera[0];y=camera[1];z=camera[2];
      for(let side=0;side<4;side++){
        const axis=side<2?6:9;
        const scale=(side%2?-1:1)*(side<2?sx:sy);
        for(let i=0;i<3;i++){
          const a=camera[3+i]+scale*camera[axis+i];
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
export function groundPatches(land){
  const indices=new Uint16Array(250*250*6),boxes=[];
  let n=0;
  const step=25;
  for(let x=0;x<250;x+=step)for(let y=0;y<250;y+=step){
    let bottom=Infinity,top=-Infinity;
    for(let i=x;i<=x+step;i++)for(let j=y;j<=y+step;j++){
      const v=i*251+j,h=land[v*9+2];
      bottom=Math.min(h,bottom);top=Math.max(h,top);
      if(i===x+step||j===y+step)continue;
      indices[n++]=v;indices[n++]=v+251;indices[n++]=v+252;
      indices[n++]=v;indices[n++]=v+252;indices[n++]=v+1;
    }
    boxes.push({x:x-125+step/2,y:y-125+step/2,z:(top+bottom)/2,h:(top-bottom)/2});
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

// Per-pass compaction never changes the original visibility thresholds.
// Front and reflected views use independent Z bounds. The shadow camera
// must retain off-camera casters. Skip uploads when the member list is stable.
function plantBatch(gl,geometry,source,sides,extra,flex=false){
  const stride=extra?10:7,capacity=flex?256:source.length/7;
  const data=new Float32Array(capacity*stride);
  const ids=new Uint32Array(capacity);
  const {vao,buffer}=geometry(data.byteLength,stride*4,true);
  let count=0;
  return function submit(members){
    let used=0,dirty=false;
    for(let j=0;j<members.length;j++){
      const i=members[j];
      const index=extra?extra.ids[i/7]*3:0,base=used*stride;
      if(ids[used]!==i+1||(extra&&data[base+9]!==extra.info[index+2])){
        dirty=true;ids[used]=i+1;
        for(let k=0;k<7;k++)data[base+k]=source[i+k];
        if(extra)for(let k=0;k<3;k++)data[base+7+k]=extra.info[index+k];
      }
      used++;
    }
    if(!used)return;
    if(dirty||used>count){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,used*stride));
    }
    count=used;
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLES,0,sides,used);
  };
}

export function grove(gl,geometry,list,layer,extra=null){
  const source=new Float32Array(list);
  const sides=extra?12:[54,12,6][layer];
  const batches=Array.from({length:layer===2?1:3},(_,pass)=>({
    close:plantBatch(gl,geometry,source,sides,extra),
    live:extra?plantBatch(gl,geometry,source,6*16*2*2,extra,true):null,
    distant:pass===2||layer===2?null:plantBatch(gl,geometry,source,6,extra)
  }));
  const near=[],far=[],live=[],cells=new Map();
  // Only short grass has a distance limit. Bucket once to avoid scanning
  // the entire valley every frame. Preserve source order within a view.
  let candidates=[],cellX,cellY;
  if(layer===2){
    for(let i=0;i<source.length;i+=7){
      const x=Math.floor(source[i]/16),y=Math.floor(source[i+1]/16),key=x*64+y;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(i);
    }
  }else for(let i=0;i<source.length;i+=7)candidates.push(i);
  return function draw(view,scene,centre,pass){
    if(!batches[pass])return;
    const ex=scene[0],ey=scene[1],ez=scene[2];
    if(layer===2){
      const cx=Math.floor(ex/16),cy=Math.floor(ey/16);
      if(cellX!==cx||cellY!==cy){
        candidates.length=0;cellX=cx;cellY=cy;
        for(let x=cx-3;x<=cx+3;x++)for(let y=cy-3;y<=cy+3;y++){
          const cell=cells.get(x*64+y);
          if(cell)candidates.push(...cell);
        }
        candidates.sort((a,b)=>a-b);
      }
    }
    near.length=far.length=live.length=0;
    for(let j=0;j<candidates.length;j++){
      const i=candidates[j],x=source[i],y=source[i+1],z=source[i+2],h=source[i+3];
      const local=extra&&extra.info[extra.ids[i/7]*3+2]>0;
      if(pass===2){
        if((x-centre[0])**2+(y-centre[1])**2<=60.1**2)(local?live:near).push(i);
        continue;
      }
      const d2=(x-ex)**2+(y-ey)**2+(z-ez)**2;
      if(layer===2&&d2>39.01**2)continue;
      // Worst gust is 1.31 * 1.34. Allow for the largest bend of a contacted spray.
      const radius=h*(source[i+4]*.5+(layer===0 ? .034 : .70))+(local?.44:.25);
      if(!view.visible(x,y,(pass===1?-1:1)*(z+h*.5),radius,h*.5+.25))continue;
      if(layer!==2&&d2>74.01**2)far.push(i);
      else (local?live:near).push(i);
    }
    batches[pass].close(near);
    if(live.length)batches[pass].live(live);
    if(far.length)batches[pass].distant(far);
  };
}
