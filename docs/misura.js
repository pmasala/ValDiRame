// Each submitted frame is charged the interval until the next display callback.
// Exclude setup and warm-up. Never replace a slow interval with a simulation dt.
export const stages=[
  {name:'Guado al tramonto',view:1,frames:480,cam:[-.15,-.126,8.5],run:true},
  {name:'Pioggia nel bosco',view:2,frames:120,cam:[.04,-.11,7.2],rain:true},
  {name:'Borgo di notte',view:4,frames:120,cam:[.11,-.085,7.8]}
];
export function stats(values){
  if(!values.length)return null;
  const ordered=[...values].sort((a,b)=>a-b);
  const at=f=>ordered[Math.ceil(ordered.length*f)-1];
  return {samples:values.length,median:at(.5),p95:at(.95),max:at(1)};
}
export function summary(data){
  const total=data.intervals.reduce((s,n)=>s+n,0);
  if(!data.intervals.length||!(total>0))throw Error('Campione incompleto');
  return {
    fps:1000*data.intervals.length/total,
    frame:stats(data.intervals),cpu:stats(data.cpu),gpu:stats(data.gpu),
    stalls:data.intervals.filter(ms=>ms>25).length
  };
}

// A small pool of asynchronous queries. If unavailable, disjoint or delayed,
// report missing GPU samples rather than substituting CPU submission time.
export function gpuTimer(gl){
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending=[],free=[];
  let active=null,invalid=false;
  if(ext)for(let i=0;i<8;i++){
    const q=gl.createQuery();
    if(q)free.push(q);
  }
  return {
    begin(frame,times){
      if(!ext||invalid||frame%4!==0||!free.length)return;
      const q=free.pop();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      active={q,times};
    },
    end(){
      if(active){
        gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);active=null;
      }
    },
    poll(){
      if(!ext||invalid||!pending.length)return false;
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){invalid=true;return false;}
      while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
        const {q,times}=pending.shift();
        const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
        if(Number.isFinite(ms)&&ms>0)times.push(ms);
        free.push(q);
      }
      return pending.length>0;
    },
    close(){
      for(const q of free)gl.deleteQuery(q);
      for(const {q} of pending)gl.deleteQuery(q);
      return invalid;
    }
  };
}
