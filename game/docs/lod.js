import {clamp01} from './engine3d/quality.js';
export {clamp01,ease,fade,approach,quality,pacedQuality} from './engine3d/quality.js';
// Distances in metres. Only the fireplace, story and UI need one owner.
// Every facade keeps its own weight, also halfway between two front doors.
export const homeRange=Object.freeze({full:18,start:32,prepare:40,retain:46});
export function houseWeight(distance){
  return clamp01((homeRange.start-distance)/(homeRange.start-homeRange.full));
}
export function houseLOD(buildings,x,y,current){
  let nearest=-1,first=Infinity,retained=Infinity;
  for(let i=0;i<buildings.length;i++){
    const h=buildings[i],r=Math.hypot(x-h.x,y-h.y);
    if(i===current)retained=r;
    if(r<first){first=r;nearest=i}
  }
  const owner=retained<=homeRange.retain&&retained<=first+1?current:first<homeRange.prepare?nearest:-1;
  return {owner,target:houseWeight(owner===current?retained:first)};
}
// CPU submission and GLSL must agree on every overlap, including both ends.
export const flora=Object.freeze({
  flower:[4.5,6.8], spray:[12,17], tree:[38,52], distant:[84,112],
  grass:[43,58], herbs:[40,52], shadow:[56,72], billboardVertex:1536
});
