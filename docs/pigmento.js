// Seamless atlas in four channels. Bristle marks, diluted washes, granulation
// and fibre are generated once, then sampled in each material's own space.
export function pigment(){
  const n=512,paper=new Uint8ClampedArray(n*n*4);
  let seed=14531;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<paper.length;i+=4){
    paper[i]=paper[i+1]=128;
    paper[i+2]=255*rnd();paper[i+3]=255*rnd();
  }
  function strokes(k,count,rx,ry,opacity){
    for(let i=0;i<count;i++){
      const x=n*rnd(),y=n*rnd(),slope=rnd()*.46-.23;
      const w=rx*(.47+.6*rnd()),h=ry*(.38+.75*rnd()),shade=255*rnd();
      const dry=.03+.17*rnd();
      for(let j=-Math.ceil(h);j<=h;j++){
        const edge=(1-Math.pow(Math.abs(j)/h,3));
        if(edge<0)continue;
        const span=w*(.46+.49*edge+.08*rnd()),alpha=opacity*(.55+.45*rnd());
        if(!k&&rnd()<dry)continue;
        for(let l=-Math.floor(span);l<=span;l++){
          const cell=4*(((Math.floor(y+j+slope*l)&511)<<9)+(Math.floor(x+l)&511));
          const f=k?Math.min(edge,1-Math.abs(l)/span)*1.32:Math.min(1,edge*4,(span-Math.abs(l))*.41);
          const wash=Math.min(1,alpha*f)*(.81+.001*paper[cell+2]);
          paper[cell+k]+=(shade-paper[cell+k])*wash;
        }
      }
    }
  }
  strokes(1,150,76,51,.88);strokes(1,580,27,17,.32);
  strokes(0,690,49,10,.89);strokes(0,2400,23,4,.72);strokes(0,4700,9,2,.42);
  return new Uint8Array(paper.buffer);
}
