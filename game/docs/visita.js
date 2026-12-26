import {buildings} from './stanze.js?v=20';
import {lodges} from './libro.js';
export const stops=buildings.concat(lodges).sort((a,b)=>a.id-b.id);
// Replay the same movement and entrance latch as on the path from the village.
// A preset starts a new visit just like the normal scenic views.
function enter(w,id){
  if(id>=9&&id<=18){
    w.preset(100+id);
    return [lodges[id-9].s*Math.PI/2+([.368,-.424,-.506,.55,.49,.42,.245,.21,-.37,.495][id-9]),id===16?.03:-.138];
  }
  const i=buildings.findIndex(h=>h.id===id);
  if(i<0)throw RangeError('Casa non disponibile');
  const h=buildings[i];
  if(id===2){w.preset(9);return [1.93,-.161]}
  if(id===7||id===8){w.preset(60+id);return [id===7?-1.98:1.04,-.225]}
  const move=(v,n)=>{for(let j=0;j<n;j++)w.step(0,h.s*v,0,1/60,1)};
  w.preset(12+i);
  move(1,345);move(0,40);
  if(w.interact()<=0)throw Error('Ingresso non raggiungibile');
  move(0,66);move(1,id===4?54:62);
  w.step(0,0,8,1/60,1);move(0,84);
  const [a,b]=h.spots[1].aim;
  w.setHour(16);
  return [Math.atan2(h.y+h.s*b-w.readState(5),h.x-h.s*a-w.readState(4)),-.18];
}

// A narrow lens crops the sides of the landscape composition. Balance the
// view between the workbench and the hearth only at the instant of arrival.
export function arrive(w,id,aspect=16/9){
  let [az,pitch]=enter(w,id);
  const house=stops[id-1];
  if(house.fire&&aspect<1){
    const [x,y]=house.fire;
    const target=Math.atan2(y-w.readState(5),x-w.readState(4));
    const delta=target-az;
    const t=Math.min(1,(1-aspect)*2);
    az+=Math.atan2(Math.sin(delta),Math.cos(delta))*.54*t;
    pitch-=.045*t;
  }
  return [az,pitch];
}
