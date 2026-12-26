// A single simulation event fans out to the material-specific visual and
// audio sinks. Timestamps are from the same clock, including after pause.
export function contactBus(routes){
 const last=new Map()
 return {reset(){last.clear()},publish(event){
   const {actor,lane,serial,seconds,surface,point,normal,impulse}=event
   if(!Number.isInteger(serial)||![seconds,impulse,...point,...normal].every(Number.isFinite)
      ||point.length!==3||normal.length!==3)throw TypeError('contact')
   const key=JSON.stringify([actor,lane])
   if((last.get(key)??-1)>=serial)return false
   last.set(key,serial)
   const hit=Object.freeze({...event,point:Object.freeze([...point]),normal:Object.freeze([...normal])})
   const handlers=routes[surface]??routes.default??[]
   let error
   for(const receive of handlers)try{receive(hit)}catch(e){error??=e}
   if(error)throw error
   return true
 }}
}
// Protected channels keep native resolution. Change optional detail first,
// only at window boundaries and with hysteresis. GPU times are optional.
const levels=[
 {lod:.64,filter:0,passes:1,detail:.62},
 {lod:.76,filter:.48,passes:1,detail:.77},
 {lod:.90,filter:.8,passes:2,detail:.9},
 {lod:1,filter:1,passes:3,detail:1}
].map(s=>Object.freeze({...s,face:1,silhouette:1}))
export function frameBudget({target=60,start=3,windowSize=60,observe=()=>{}}={}){
 if(!Number.isInteger(start)||!levels[start]||!Number.isInteger(windowSize)||windowSize<8||
    !Number.isFinite(target)||target<10||target>240)throw RangeError('profile')
 const values=new Float64Array(windowSize),budget=1000/target
 let n=0,level=start,high=0,low=0
 function reset(){high=low=n=0}
 return {reset,get profile(){return levels[level]},get level(){return level},
   sample(ms,width,height,gpu=null,bytes=null){
     if(!(ms>0&&Number.isFinite(ms)&&width>0&&height>0))throw RangeError('frame')
     values[n++]=ms
     if(n!==windowSize)return levels[level]
     values.sort()
     const p95=values[Math.ceil(.95*n)-1],p99=values[Math.ceil(.99*n)-1]
     const previous=level
     high=(p95>budget*1.08||p99>budget*1.55)?high+1:0
     low=p95<budget*1.017&&p99<budget*1.1&&(gpu==null||gpu<budget*.83)?low+1:0
     if(high>=2&&level>0){level--;reset()}
     if(low>=6&&level<3){level++;reset()}
     n=0
     observe({previous,level,p95,p99,width,height,gpu,bytes})
     return levels[level]
   }}
}

// Circular GPU-ready storage. Each contact emits only the effects defined
// for the material. All surface coordinates use metres and a Z-up normal.
export function surfaceTracks(capacity,materials,sound){
 if(!Number.isSafeInteger(capacity)||capacity<1)throw RangeError('capacity')
 const buffer=new Float32Array(12*capacity)
 let count=0,next=0
 const bus=contactBus({default:[hit=>{
   const style=materials[hit.surface]
   if(!style)return
   const j=next*12
   buffer.set(hit.point,j);buffer[j+3]=hit.seconds
   buffer.set(hit.normal,j+4);buffer[j+7]=hit.impulse
   buffer[j+8]=style.displacement??0
   buffer[j+9]=style.ripple??0
   buffer[j+10]=style.bend??0
   buffer[j+11]=Math.max(.001,style.duration??1)
   next=(next+1)%capacity;count=Math.min(capacity,count+1)
 },hit=>sound?.(hit,materials[hit.surface]?.sound)]})
 return {buffer,publish:bus.publish,get count(){return count},
   reset(){next=count=0;buffer.fill(0);bus.reset()},
   sample(index,seconds,out){
    if(index<0||index>=count||!Number.isInteger(index))throw RangeError('index')
    const j=index*12, t=seconds-buffer[j+3], u=t/buffer[j+11]
    const a=buffer[j+7]*(t<0||u>=1?0:(1-u)**2)
    out[0]=-a*buffer[j+8]                    // stamp depth
    out[1]=Math.max(0,t)*buffer[j+9]         // wave radius
    out[2]=a*buffer[j+9]*Math.exp(-t*t*10)   // spray energy
    out[3]=a*buffer[j+10]*Math.cos(t*13)     // stem deflection
    return a>0
   }}
}
