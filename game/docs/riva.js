// Fixed in the same metre grid as the terrain. These low stone ledges and
// gravel patches are part of the bank finish, below a walkable step.
export function riverStones(w,alluvium=false){
  let seed=147905;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const out=[];
  function chip(x,y,span,breadth,h,slant,scree=false,gravel=false){
    const base=w.height(x,y);
    if(!scree&&(base<-.17||base>.47))return;
    const edge=[],a=.32+.38*rnd(),b=.55+.23*rnd(),c=.22+.22*rnd();
    const points=[[-1,-a],[-b,-1],[.81,-.87],[1,c],[.46,1],[-.83,.77]];
    for(const [u,v] of points){
      const xx=x+span*u,yy=y+slant*span*u+breadth*v;
      edge.push([xx,yy,(scree||gravel?w.height(xx,yy):base)+h*(.57+.39*rnd())]);
    }
    const slate=scree?[74,71,66]:[61,58,54],rust=scree?[194,178,154]:[154,103,63],m=rnd();
    const color=slate.map((n,i)=>n+(rust[i]-n)*m);
    const add=(p,k)=>out.push(...p,color[0]*k,color[1]*k,color[2]*k);
    const centre=[x,y,base+h];
    for(let i=0;i<6;i++){
      const p=edge[i],q=edge[(i+1)%6],k=.92+.19*rnd();
      const foot=gravel?Math.min(base,p[2],q[2])-.035:base-.24;
      const f=[p[0],p[1],foot],g=[q[0],q[1],foot];
      add(centre,k);add(p,k);add(q,k);
      const side=.36+.24*rnd();
      add(p,side);add(q,side);add(g,side);
      add(g,side);add(f,side);add(p,side);
    }
  }
  const spans=[];
  const channel=(x,s)=>{
    const y=w.river(x);
    return y-s*w.bank(x,y);
  };
  for(const s of [-1,1]){
    for(let n=0;n<36;n++){
      const x=-118+6.6*n+3.1*rnd();
      const slope=(channel(x+1,s)-channel(x-1,s))*.5;
      const len=.21+1.07*rnd();
      const count=2+Math.floor(rnd()*4),start=out.length/6;
      for(let j=0;j<count;j++){
        const u=x+(rnd()-.5)*len*4.6;
        const r=len*(.36+.64*rnd())*(j===0?1:.64);
        chip(u,channel(u,s)+(rnd()-.52)*1.32,r,r*(.31+.52*rnd()),.04+.132*r,slope);
      }
      // Bounds enclose the exact triangles, including their submerged edges.
      let radius=0,h=0;
      const y=channel(x,s);
      for(let i=start*6;i<out.length;i+=6){
        radius=Math.max(radius,Math.abs(out[i]-x),Math.abs(out[i+1]-y));
        h=Math.max(h,Math.abs(out[i+2]));
      }
      if(radius)spans.push({x,y,h,radius,start});
    }
  }
  // Low fragments of limestone, grouped by sector for view culling.
  // Their upper faces follow the actual soil, including on an incline.
  for(let sector=0;sector<48;sector++){
    const a=sector*Math.PI/24,x=129*Math.cos(a),y=129*Math.sin(a),start=out.length/6;
    let top=0;
    for(let n=0;n<65;n++){
      const angle=a+.124*(rnd()-.5),r=106+45*rnd();
      const xx=r*Math.cos(angle),yy=r*Math.sin(angle);
      const z=w.height(xx,yy);
      if(z<4.2||w.coverAt(xx,yy)>.87*rnd()||z>28)continue;
      top=Math.max(top,z+3);
      for(let j=0;j<7;j++){
        const s=(j?.034:.086)+rnd()*(j?.111:.225),u=xx+(rnd()-.5)*2.1,v=yy+(rnd()-.5)*2.1;
        chip(u,v,s,s*(.42+.45*rnd()),.025+.29*s,.45*rnd(),true);
      }
    }
    if(out.length>6*start)spans.push({x,y,h:top,radius:36,start});
  }
  // Sorted by the current into a broken seam, with two bare lanes for
  // the landing and the knee. Keep all protrusions below a normal step.
  if(alluvium){
    const deposits=[],start=out.length/6;
    for(let i=0;i<94;i++){
      const centre=-17.5+16*rnd(),span=.16+.72*rnd(),rim=-.19+1.79*rnd();
      for(let j=0;j<9;j++){
        const x=centre+(rnd()-.5)*span*2;
        const y=channel(x,1)+rim+.34*(rnd()-.5)+.28*Math.sin(2.6*x);
        const size=(j===0?.092+.17*rnd():.026+.085*rnd())*(rim>1.05?.72:1);
        if(Math.hypot((x+9.04)*.84,y-2.31)<.91||Math.abs(x+10.14)<.36)continue;
        if(w.height(x,y)<-.052||w.height(x,y)>.29)continue;
        if(deposits.some(a=>(a.x-x)**2+1.9*(a.y-y)**2<.77*(a.size+size)**2))continue;
        deposits.push({x,y,size});
        chip(x,y,size,size*(.44+.36*rnd()),.011+.285*size,.19+.26*(rnd()-.5),false,true);
      }
    }
    spans.push({start,x:-10,y:1,h:1,radius:12});
  }
  const vertices=new Float32Array(out);
  return {vertices,draw(gl,frustum){
    // The symmetric Z range includes both the direct and reflected stones.
    let first=-1;
    for(let i=0;i<=spans.length;i++){
      const g=spans[i];
      if(g&&frustum.visible(g.x,g.y,0,g.radius,g.h)){
        if(first<0)first=g.start;
      }else if(first>=0){
        gl.drawArrays(gl.TRIANGLES,first,(g?g.start:vertices.length/6)-first);
        first=-1;
      }
    }
  }};
}
