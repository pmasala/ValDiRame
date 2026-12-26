// Fixed 25 m tiles, unmodified metre seam. Bisect right triangles in
// 9 shared 8 m squares. Opposite faces of a diamond share a split bit.
// A bound propagates from both children before any cut is emitted.
export function diamondField(pitch){
 const layers=Array.from({length:7},()=>[]),roots=[]
 const key=(x,y)=>x*25+y,offset=(x,y)=>x*pitch+y
 function triangle(ax,ay,bx,by,cx,cy,level){
   const mx=(ax+bx)/2,my=(ay+by)/2
   const a=offset(ax,ay),b=offset(bx,by),c=offset(cx,cy)
   const p={a,b,c,flip:(ax-bx)*(ay-by)<0,edge:mx===0||mx===24||my===0||my===24,
     id:level?key(mx,my):0,level,bound:0,dx:null,dy:null}
   layers[level].push(p)
   if(level){
     p.mid=offset(mx,my)
     p.dx=triangle(cx,cy,ax,ay,mx,my,level-1)
     p.dy=triangle(bx,by,cx,cy,mx,my,level-1)
   }
   return p
 }
 for(let x=0;x<24;x+=8)for(let y=0;y<24;y+=8){
   roots.push(triangle(x,y,x+8,y+8,x,y+8,6),triangle(x+8,y+8,x,y,x+8,y,6))
 }
 const error=new Float64Array(625)
 let origin=0,cursor=0,worst=0,limit=0,out
 function measure(data,start){
   origin=start
   error.fill(0)
   // Unit diagonals opposite to the source lattice intersect at the
   // centre of a cell. It is the only non-vertex extremum at this level.
   for(const p of layers[0])p.bound=p.flip?
     .5*Math.abs(data[start+p.a]+data[start+p.b]-data[start+p.c]-data[start+p.a+p.b-p.c]):0
   for(let l=1;l<7;l++){
     for(const p of layers[l]){
       const diff=Math.abs(data[start+p.mid]-.5*(data[start+p.a]+data[start+p.b]))
       const hi=diff+Math.max(p.dx.bound,p.dy.bound)
       error[p.id]=p.edge?Infinity:Math.max(error[p.id],hi)
     }
     for(const p of layers[l])p.bound=error[p.id]
   }
 }
 function emit(p){
   if(p.bound>limit){
     if(p.level){emit(p.dx);emit(p.dy);return}
     // Restore the exact original diagonal when even a unit flip costs
     // too much. Both incident faces have the same residual.
     out[cursor++]=origin+p.a;out[cursor++]=origin+p.a+p.b-p.c;out[cursor++]=origin+p.c
   }else{
     worst=Math.max(worst,p.bound)
     out[cursor++]=origin+p.a;out[cursor++]=origin+p.b;out[cursor++]=origin+p.c
   }
 }
 function write(buffer,start,tolerance,base=0){
   if(origin<base||origin-base+25*pitch+25>=(buffer.BYTES_PER_ELEMENT===2?65535:4294967295))throw Error('Invalid band')
   origin-=base
   cursor=start;worst=0;limit=tolerance;out=buffer
   for(const p of roots)emit(p)
   for(let i=0;i<49;i++){
     const a=origin+(i<25?24*pitch+i:(i-25)*pitch+24)
     out[cursor++]=a;out[cursor++]=a+pitch;out[cursor++]=a+pitch+1
     out[cursor++]=a;out[cursor++]=a+pitch+1;out[cursor++]=a+1
   }
   origin+=base
   if(cursor>out.length)throw Error('Terrain index capacity')
   return {end:cursor,error:worst}
 }
 return {measure,write}
}
