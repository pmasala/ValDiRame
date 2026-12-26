import {depthTiles} from './engine3d/occlusion.js';
export function roomDepth(cols=24,rows=24){
  const update=depthTiles(cols,rows);
  return (e,sx,sy,visible,view)=>update(e,sx,sy,paint=>{
      for(const m of visible){
        const h=m.h;
        if(m.amount!==1||!m.panels||Math.abs(e[0]-h.x)>10||Math.abs(e[1]-h.y)>12)continue;
        // Match the exact group visibility test in interni.draw(). The mirror
        // does not draw the full interiors and must never reuse this field.
        for(const p of m.panels){
          const g=m.batches[p[0]],b=g.base,box=g.box;
          if(!view.visible(h.x-h.s*(b[0]+box.x),h.y+h.s*(b[1]-box.z),h.z+b[2]+box.y,box.r,box.h))continue;
          paint(p[1],p[2],p[3],p[4],p[5],p[6]);
        }
      }
  });
}
export function worldPanel(h,p){
  const axis=p[1],u=axis?0:1,v=axis===2?1:2;
  const transform=(j,q)=>j===0?h.x-h.s*q:j===1?h.y+h.s*q:h.z+q;
  let a=transform(u,p[3]),b=transform(u,p[4]),c=transform(v,p[5]),d=transform(v,p[6]);
  return [p[0],axis,transform(axis,p[2]),Math.min(a,b),Math.max(a,b),Math.min(c,d),Math.max(c,d)];
}
