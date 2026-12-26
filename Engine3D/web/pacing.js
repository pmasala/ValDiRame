// Lookahead follows translation only. No queue churn on a stationary pan.
// Keep the camera and local input out of the loading policy.
export function streamPace(){
 let x=0,y=0,vx=0,vy=0,ready=false,missed=0
 const state={dx:0,dy:0,heavy:false,deferrals:0}
 function update(px,py,dt){
   const mx=px-x,my=py-y,valid=ready&&dt>0&&dt<=.12&&mx*mx+my*my<(18*dt)**2
   if(valid){
     const alpha=1-Math.exp(-dt*5)
     vx+=alpha*(mx/dt-vx);vy+=alpha*(my/dt-vy)
   }else vx=vy=0
   ready=true;x=px;y=py
   const scale=Math.min(1.05,7/Math.max(.001,Math.hypot(vx,vy)))
   state.dx=scale*vx;state.dy=scale*vy;state.heavy=dt>.034
 }
 function allow(hasWork){
   if(!hasWork){missed=0;return false}
   if(state.heavy&&missed<2){state.deferrals++;missed++;return false}
   missed=0;return true
 }
 return {state,update,allow}
}
