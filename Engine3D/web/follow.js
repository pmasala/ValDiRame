const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function followRig(clock=()=>performance.now()){
 let until=0,speed=0;
 function reset(){until=speed=0}
 return {reset,get held(){return clock()<until},manual(){speed=0;until=clock()+1500},
 follow(a,p,z,x,y,d,dt,reduced){
   if(clock()<until)return [a,p,z];
   const diff=Math.atan2(Math.sin(x-a),Math.cos(x-a)),limit=reduced?1.38:2.55;
   const demand=clamp(Math.sign(diff)*Math.max(0,Math.abs(diff)-.048)*4,-limit,limit);
   const acc=dt*(reduced?4:9);
   speed+=clamp(demand-speed,-acc,acc);
   const delta=speed*dt;
   if(Math.abs(delta)>Math.abs(diff)&&delta*diff>=0)speed=0;
   return [a+speed*dt,p+(y-p)*(1-Math.exp(-dt*3)),reduced?z:d];
 }};
}
// Aim along the arc, not at every little bend of the grid.
export function ahead(path,x,y,bearing,meters){
 const sx=x,sy=y;
 for(const t of path){
   const dx=t.x-x,dy=t.y-y,l=Math.hypot(dx,dy);
   const k=Math.min(1,meters/Math.max(.001,l));
   x+=dx*k;y+=dy*k;meters-=l;if(meters<=0)break;
 }
 return Math.hypot(x-sx,y-sy)<.24?bearing:Math.atan2(y-sy,x-sx);
}

