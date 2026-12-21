// Fixed in the same metre grid as the terrain. These low stone ledges and
// gravel patches are part of the bank finish, below a walkable step.
export function riverStones(w){
  let seed=147905;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const out=[];
  function chip(x,y,span,breadth,h,slant){
    const base=w.height(x,y);
    if(base<-.17||base>.47)return;
    const edge=[],a=.32+.38*rnd(),b=.55+.23*rnd(),c=.22+.22*rnd();
    const points=[[-1,-a],[-b,-1],[.81,-.87],[1,c],[.46,1],[-.83,.77]];
    for(const [u,v] of points){
      edge.push([x+span*u,y+slant*span*u+breadth*v,base+h*(.57+.39*rnd())]);
    }
    const slate=[61,58,54],rust=[154,103,63],m=rnd();
    const color=slate.map((n,i)=>n+(rust[i]-n)*m);
    const add=(p,k)=>out.push(...p,color[0]*k,color[1]*k,color[2]*k);
    const centre=[x,y,base+h];
    for(let i=0;i<6;i++){
      const p=edge[i],q=edge[(i+1)%6],k=.92+.19*rnd();
      const f=[p[0],p[1],base-.24],g=[q[0],q[1],base-.24];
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
