export {followRig as regia,ahead} from './engine3d/follow.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
// A small swimmer is easily hidden by the near edge of a wave. Pitch down
// in proportion to immersion, keeping the same heading and lens.
export function riverTilt(read,normal=-.25){
 if(read(2)!==1)return normal
 const q=clamp((-read(12)-.018)/.164,0,1)
 return normal+(Math.min(normal,-.94)-normal)*q*q*(3-2*q)
}
