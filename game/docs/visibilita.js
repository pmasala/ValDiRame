import {flora} from './lod.js?v=23';
import {gridPatches} from './engine3d/visibility.js';
export {frustum} from './engine3d/visibility.js';
export function groundPatches(land){return gridPatches(land,250,25,9,125)}
// Per-pass compaction never changes the original visibility thresholds.
// Front and reflected views use independent Z bounds. The shadow camera
// must retain off-camera casters. Skip uploads when the member list is stable.
function plantBatch(gl,geometry,source,sides,extra,flex=false,first=0,sparse=false){
  const stride=extra?10:7,capacity=flex?256:source.length/7;
  const data=new Float32Array(capacity*stride);
  const ids=new Uint32Array(capacity);
  const {vao,buffer}=geometry(data.byteLength,stride*4,true);
  // Share the repeated corners of each procedural card. Keep the shader's
  // original vertex numbers for the first row and for every fold.
  const indexed=sides>=18&&gl.drawElementsInstanced;
  if(indexed){
    const ix=new Uint16Array(sides);
    for(let i=0;i<sides;i+=6){
      const k=first+i;
      ix.set([k,k+1,k+2,k,k+2,k+5],i);
      if(first===3072&&i%12){
        ix[i]=ix[i+3]=k-1;ix[i+1]=k-4;
      }else if(!first&&(sides===576||sides===384)){
        const x=i/6%16,y=Math.floor(i/96)%(sides===576?3:2);
        // All slices of one sheet use the same integer grid in the shader.
        ix[i]=ix[i+3]=x?(y?k-100:k-5):(y?k-91:k);
        ix[i+1]=y?k-94:k+1;
        ix[i+5]=x?k-4:k+5;
      }
    }
    if(sparse){
      // At the end of the morph only the third row of either sheet has
      // any area. Its indices still address the same procedural vertices.
      ix.copyWithin(0,192,288);ix.copyWithin(96,480,576);
      sides=192;
    }
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
  }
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
    if(indexed)gl.drawElementsInstanced(gl.TRIANGLES,sides,gl.UNSIGNED_SHORT,0,used);
    else gl.drawArraysInstanced(gl.TRIANGLES,first,sides,used);
  };
}

export function grove(gl,geometry,list,layer,extra=null){
  const source=new Float32Array(list);
  const sides=layer===1?6*16*3*2:extra?12:[18,12,6][layer];
  const batches=Array.from({length:layer===2?1:3},(_,pass)=>({
    close:plantBatch(gl,geometry,source,sides,extra),
    coarse:layer===1?plantBatch(gl,geometry,source,sides,extra,false,0,true):null,
    foliage:layer===1?[96,192,384].map(count=>plantBatch(gl,geometry,source,count*12,extra,false,3072)):null,
    live:layer===1?null:
      extra?plantBatch(gl,geometry,source,6*16*2*2,extra,true):null,
    distant:pass===2||layer!==0?null:plantBatch(gl,geometry,source,6,extra,false,flora.billboardVertex)
  }));
  const near=[],flat=[],far=[],live=[],sprays=[[],[],[]],cells=new Map();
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
  return function draw(view,scene,centre,pass,lens=Infinity){
    if(!batches[pass])return;
    const ex=scene[0],ey=scene[1],ez=scene[2];
    if(layer===2){
      const cx=Math.floor(ex/16),cy=Math.floor(ey/16);
      if(cellX!==cx||cellY!==cy){
        candidates.length=0;cellX=cx;cellY=cy;
        for(let x=cx-4;x<=cx+4;x++)for(let y=cy-4;y<=cy+4;y++){
          const cell=cells.get(x*64+y);
          if(cell)candidates.push(...cell);
        }
        candidates.sort((a,b)=>a-b);
      }
    }
    near.length=flat.length=far.length=live.length=0;
    for(const list of sprays)list.length=0;
    for(let j=0;j<candidates.length;j++){
      const i=candidates[j],x=source[i],y=source[i+1],z=source[i+2],h=source[i+3];
      const local=extra&&extra.info[extra.ids[i/7]*3+2]>0;
      const d2=(x-ex)**2+(y-ey)**2+(z-ez)**2;
      // Inside the detailed canopy the shader rejects the entire painted tree.
      // Keep the overlap at the boundary, including rounding at 38 metres.
      // The card shader rejects the entire instance for depths <= 0.1.
      if(pass!==2&&scene.length>=6&&
         (x-ex)*scene[3]+(y-ey)*scene[4]+(z-ez)*scene[5]<.095)continue;
      // Same exclusion as the shoreline shader, biased in favour of
      // drawing near its floating-point boundary.
      if(layer!==0&&((x+8.8)*.265)**2+((y-1.6)*.327)**2<1.039+.08*Math.sin(x*4-y*2))continue;
      if(layer===0&&d2<(flora.tree[0]-.01)**2)continue;
      if(pass===2&&view.casts&&!view.casts(x,y,z+h*.5,h*(layer===1?2.05:1.55)+.65,h*.78+.6,scene))continue;
      if(layer===1){
        // Keep the curved two-sided crown even at close range. The second
        // draw adds small blades at true depth, never a substitute mesh.
        if(pass===2){
          if((x-centre[0])**2+(y-centre[1])**2>flora.shadow[1]**2)continue;
        }else if(!view.visible(x,y,(pass===1?-1:1)*(z+h*.5),h*1.85+.51,h*.76+.36))continue;
        if(pass===0&&view.behind?.(x,y,z+h*.5,h*2.05+.65,h*.78+.6))continue;
        const px=h*lens/Math.max(.1,Math.sqrt(d2));
        if(!local&&gl.drawElementsInstanced&&px<41.95)flat.push(i);
        else near.push(i);
        if(d2<18*18){
          // Distance and size agree with the GLSL fade. Every larger
          // patch contains the exact same prefix of seed positions.
          sprays[px>77.95?2:px>43.95?1:0].push(i);
        }
        continue;
      }
      if(pass===2){
        if((x-centre[0])**2+(y-centre[1])**2<=flora.shadow[1]**2)(local?live:near).push(i);
        continue;
      }
      if(layer===2&&d2>flora.grass[1]**2)continue;
      // Worst gust is 1.31 * 1.34. Allow for the largest bend of a contacted spray.
      const radius=layer===0?h*(source[i+4]*.68+.086)+.25:h*(source[i+4]*.5+.70)+(local?.44:.25);
      const half=h*(layer===0?.68:.5)+.25;
      if(!view.visible(x,y,(pass===1?-1:1)*(z+h*.5),radius,half))continue;
      if(pass===0&&view.behind?.(x,y,z+h*.5,radius+.3,half+.32))continue;
      // Two batches overlap. Culling removes a batch only once its last
      // covered sample has disappeared in the shader.
      if(layer<2&&d2>flora.distant[0]**2)far.push(i);
      if(layer>=2||d2<flora.distant[1]**2)(local?live:near).push(i);
    }
    batches[pass].close(near);
    if(flat.length)batches[pass].coarse(flat);
    if(layer===1)for(let k=0;k<3;k++)if(sprays[k].length)batches[pass].foliage[k](sprays[k]);
    if(live.length)batches[pass].live(live);
    if(far.length)batches[pass].distant(far);
  };
}
