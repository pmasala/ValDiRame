import {directory} from './indice62.js'
const pending=new WeakMap()
export async function readPart(key,signal){
 const res=await fetch('./quartieri/'+key+'.vdr',{signal})
 if(!res.ok)throw Error('Edificio non disponibile')
 const data=new Uint8Array(await res.arrayBuffer())
 if(data[0]!==31||data[1]!==139)return data
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
function place(w,key,bytes){
 const ranges=directory[key][1]
 if(bytes.length!==ranges.reduce((a,r)=>a+r[1],0))throw Error('Geometria parziale')
 const mem=new Uint8Array(w.memory.buffer,w.villageData(),w.villageSize())
 let p=0
 for(const [to,length] of ranges){mem.set(bytes.subarray(p,p+length),to);p+=length}
}
// Each tier owns disjoint, fixed offsets. Decoded geometry lives in the
// existing WASM allocation. Re-entry only needs to recreate GPU buffers.
export function beginVillage(w,base,read=readPart){
 place(w,'base',base)
 w.villageLoaded()
 const known=new Set(['base']),jobs=new Map(),retry=new Map()
 const stats={bytes:directory.base[0],parts:1,cancelled:0,pending:0,errors:0,peakJobs:0}
 let alive=true
 function request(key){
   const controller=new AbortController()
   jobs.set(key,controller);stats.pending=jobs.size;stats.peakJobs=Math.max(stats.peakJobs,jobs.size)
   Promise.resolve().then(()=>read(key,controller.signal)).then(bytes=>{
    if(!alive||controller.signal.aborted)return
    place(w,key,bytes);known.add(key);retry.delete(key)
    stats.parts++;stats.bytes+=directory[key][0]
   }).catch(()=>{
    if(controller.signal.aborted)return
    stats.errors++
    retry.set(key,performance.now()+1500)
   }).finally(()=>{
    if(jobs.get(key)===controller)jobs.delete(key)
    stats.pending=jobs.size
   })
 }
 const stream={stats,inFlight:key=>jobs.has(key),ready:key=>known.has(key)||!directory[key],
  schedule(queue){
   if(!alive)return
   for(const [key,c] of jobs)if(!c.signal.aborted&&!queue.some(q=>q.key===key)){c.abort();stats.cancelled++}
   if(jobs.size===2)return
   for(const {key} of queue){
    if(jobs.size>=2)break
    if(!stream.ready(key)&&!jobs.has(key)&&!(retry.get(key)>performance.now()))request(key)
   }
  },
  stop(){alive=false;for(const c of jobs.values())c.abort();pending.delete(w)}
 }
 pending.set(w,stream)
 return stream
}
export const villageStream=w=>pending.get(w)
