export {stats,summary,gpuTimer} from './engine3d/metrics.js';
// Each submitted frame is charged the interval until the next display callback.
// Exclude setup and warm-up. Never replace a slow interval with a simulation dt.
export const stages=[
  {name:'Guado al tramonto',view:1,frames:480,cam:[-.15,-.126,8.5],run:true},
  {name:'Pioggia nel bosco',view:2,frames:120,cam:[.04,-.11,7.2],rain:true},
  {name:'Borgo di notte',view:4,frames:120,cam:[.11,-.085,7.8]},
  {name:'Casa rossa',view:8,frames:120,cam:[Math.PI/2,-.18,7.7]},
  {name:'Al camino',view:9,frames:120,cam:[1.93,-.161,5.6]},
  {name:'Prato dei larici',view:10,frames:240,cam:[0,-.109,6.45],walk:true},
  {name:'Borgo alto',view:11,frames:120,cam:[.085,-.156,6.8]},
  {name:'Tra le aquilegie',view:10,frames:180,cam:[-.465,-.123,4.89],macro:true},
  {name:'San Bernardo sotto la pioggia',view:10,frames:180,cam:[0,-.16,4.35],walk:true,dog:true,rain:true}
];
// A 30 Hz minimum profile at native 1080p. The display interval includes
// scheduling and presentation. It is not a GPU execution time.
export function floraBudget(sets){
 const scenes=sets.filter((_,i)=>stages[i].view===10);
 const worst=Math.max(...scenes.map(s=>s.stats.frame.p95));
 const longest=Math.max(...scenes.map(s=>s.stats.frame.max));
 const valid=scenes.length===3&&Number.isFinite(worst)&&Number.isFinite(longest);
 return {p95:worst,max:longest,passed:valid&&worst<=33.4&&longest<=100,
    target60:valid&&worst<=16.7&&longest<=50};
}
