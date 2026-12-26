// The chase rig still owns yaw and route prediction. The player chooses
// a vertical orbit and length independently, even during automatic pursuit.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function orbit(presets,{near,far,minPitch,maxPitch}){
 let kind='auto',p=-.35,d=6.5,tilt=p,meters=d,blend=0;
 function set(mode,angle,range){
   if(kind==='auto'&&blend===0){tilt=clamp(angle,minPitch,maxPitch);meters=clamp(range,near,far)}
   kind=mode;p=clamp(angle,minPitch,maxPitch);d=clamp(range,near,far);
 }
 return {
   get kind(){return kind},get distance(){return d},
   choose(mode){
     if(mode==='auto'){kind=mode;return}
     if(Object.hasOwn(presets,mode))set(mode,...presets[mode]);
   },
   adjust(dp,range,basePitch,baseDistance){
     const active=kind!=='auto';
     const initial=active?p:clamp(basePitch,-1.48,-.17);
     set(dp||!active?'libera':kind,initial+dp,range??(active?d:baseDistance));
   },
   reset(){kind='auto';blend=0},
   tick(output,dt,reduced){
     const ease=1-Math.exp(-dt*10);
     tilt+=(p-tilt)*ease;meters+=(d-meters)*ease;
     const goal=Number(kind!=='auto');
     blend+=(goal-blend)*(1-Math.exp(-dt*7));
     if(Math.abs(blend-goal)<.001)blend=goal;
     if(reduced){blend=goal;tilt=p;meters=d}
     output.composition(tilt,meters,blend);
   }
 };
}
