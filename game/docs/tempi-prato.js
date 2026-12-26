// A pass and one of its groups are never timed with nested WebGL queries.
// Slots 0,4,8,12 still time the entire frame. Each of the other twelve
// rotates once per cycle. The same sample positions are used for both builds.
import {stats} from './misura.js';
import {mobileRuns,versions} from './confronto.js?v=32';

export const labels=['Preparazione','Ombre','Riflesso','Scena','Filtro',
  'Edifici e personaggi','Alberi e arbusti','Fiori e piante',
  'Terreno e oggetti','Alberi e arbusti','Fiori e piante','Erba, cielo e acqua'];
const schedule=[-1,0,1,2,-1,3,4,5,-1,6,7,8,-1,9,10,11];

export function newTrace(){
  return labels.map(()=>({cpu:[],gpu:[]}));
}
export function tracePasses(timer,clock=()=>performance.now()){
  let selected,trace,pass,group,passStart,groupStart;
  function open(id){
    if(id===selected&&id>=0)timer.begin(0,trace[id].gpu);
  }
  function stop(id,last,now){
    if(id<0)return;
    if(id===selected)timer.end();
    trace[id].cpu.push(now-last);
  }
  // Existing renderer milestones indicate the start of shadow, reflection,
  // main scene and filter, then the end. Reflection is optional.
  function stage(id){
    const now=clock();
    stop(group,groupStart,now);stop(pass,passStart,now);
    pass=id===4?-1:id+1;
    group=pass===1?5:pass===3?8:-1;
    passStart=groupStart=now;
    open(pass);open(group);
  }
  stage.group=offset=>{
    if(pass!==1&&pass!==3)return;
    const now=clock();
    stop(group,groupStart,now);
    group=(pass===1?5:8)+offset;
    groupStart=now;open(group);
  };
  return {
    begin(frame,index,set){
      // Invert the second traversal of each version to cover different
      // parts of the walk while retaining the four-frame total cadence.
      selected=schedule[(frame+(index>=2?8:0))%16];
      trace=set.trace;
      pass=0;group=-1;
      if(selected<0)timer.begin(frame,set.gpu);
      else open(pass);
      passStart=clock();
    },
    stage,
    end(){timer.end()}
  };
}

// A missed reflection is absent, never a zero-duration GPU sample. Disjoint
// clocks invalidate earlier results too. Keep host and device series separate.
export function reportPasses(sets,invalid){
  if(sets.length!==mobileRuns.length||sets.some((s,i)=>s.intervals.length!==mobileRuns[i].frames||
      s.trace?.length!==labels.length))throw Error('Profilo incompleto.');
  if(invalid)for(const set of sets){
    set.gpu.length=0;
    for(const part of set.trace)part.gpu.length=0;
  }
  return versions.map((version,i)=>{
    const runs=sets.filter((_,k)=>mobileRuns[k].reference===(i===0));
    const parts=labels.map((name,j)=>{
      const rows=runs.map(s=>s.trace[j]);
      const cpu=stats(rows.flatMap(r=>r.cpu)),gpu=stats(rows.flatMap(r=>r.gpu));
      const valid=rows.every(r=>r.gpu.length>=3);
      return {name,cpu,gpu,valid};
    });
    // Rank only phases actually seen in the walk, and only when both
    // traversals have enough device samples. Do not mix CPU/GPU medians.
    const rank=(a,b)=>{
      const ids=parts.map((_,j)=>j).slice(a,b).filter(j=>parts[j].cpu);
      if(!ids.length||ids.some(j=>!parts[j].valid))return null;
      return ids.reduce((best,j)=>parts[j].gpu.median>parts[best].gpu.median?j:best);
    };
    return {version,parts,peak:rank(0,5),shadowPeak:rank(5,8),scenePeak:rank(8,12)};
  });
}
