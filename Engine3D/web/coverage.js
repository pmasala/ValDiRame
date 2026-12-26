// Occupied screen tiles for a planar receiver. Keep one 32-bit row mask
// per scanline and a second level for groups of four. NDC rectangles are
// expanded before quantisation, including near the edge of the screen.
export function coverage(){
 const rows=new Uint32Array(24),groups=new Uint32Array(6)
 let active=false,eye,sx,sy
 const col=u=>Math.max(0,Math.min(31,Math.floor((u+1)*16)))
 const row=v=>Math.max(0,Math.min(23,Math.floor((v+1)*12)))
 const bits=(a,b)=>(-1<<col(a))&(-1>>>(31-col(b)))
 function start(camera,x,y){
   rows.fill(0);groups.fill(0);eye=camera;sx=x;sy=y;active=false
 }
 function add(l,r,b,t){
   const mask=bits(l,r)
   for(let j=row(b),last=row(t);j<=last;j++){
     rows[j]|=mask;groups[j>>2]|=mask
   }
 }
 function hit(l,r,b,t){
   const mask=bits(l,r),a=row(b),z=row(t)
   for(let i=a>>2;i<=(z>>2);i++)if(groups[i]&mask){
     for(let j=Math.max(a,i*4);j<=Math.min(z,i*4+3);j++)if(rows[j]&mask)return true
   }
   return false
 }
 function accepts(x,y,z,r,h){
   if(!active)return true
   const e=eye,dx=x-e[0],dy=y-e[1],dz=z-e[2]
   const d=dx*e[3]+dy*e[4]+dz*e[5]
   const g=r*(Math.abs(e[3])+Math.abs(e[4]))+h*Math.abs(e[5])+.003
   if(d<=g+.12)return true
   const a=dx*e[6]+dy*e[7]+dz*e[8],b=dx*e[9]+dy*e[10]+dz*e[11]
   const ra=r*(Math.abs(e[6])+Math.abs(e[7]))+h*Math.abs(e[8])+.003
   const rb=r*(Math.abs(e[9])+Math.abs(e[10]))+h*Math.abs(e[11])+.003
   const l=(a-ra)*sx/(a-ra<0?d-g:d+g),u=(a+ra)*sx/(a+ra>0?d-g:d+g)
   const bot=(b-rb)*sy/(b-rb<0?d-g:d+g),top=(b+rb)*sy/(b+rb>0?d-g:d+g)
   return hit(l,u,bot,top)
 }
 return {start,add,hit,accepts,finish(){active=true}}
}
