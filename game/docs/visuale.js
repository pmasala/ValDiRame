import {orbit} from './engine3d/orbit.js';
const views={alto:[-1.515,11],cielo:[-.126,10.5]};
export function framing(){
  return orbit(views,{near:4.7,far:14,minPitch:-1.535,maxPitch:-.04});
}
