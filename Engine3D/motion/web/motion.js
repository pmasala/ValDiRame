// Memory belongs to one instance. Return a copy unless the caller
// explicitly supplies a persistent destination.
export async function performer(bytes){
 const mod=bytes instanceof WebAssembly.Module?bytes:await WebAssembly.compile(bytes)
 const w=(await WebAssembly.instantiate(mod)).exports
 w._initialize()
 const scratch=new Float32Array(w.memory.buffer,w.scratch(),128)
 function call(name,n,out,values,result,arg){
   if(values.length!==n||!values.every(Number.isFinite))throw RangeError('input')
   scratch.set(values)
   const status=w[name](arg)
   if(name==='ground')return status
   if(result!==undefined){
     if(result.length<out)throw RangeError('destination')
     for(let i=0;i<out;i++)result[i]=scratch[i]
     return result
   }
   return scratch.slice(0,out)
 }
 const fixed=(name,n,m)=>(v,o)=>call(name,n,m,v,o)
 return {
   reset:()=>w.reset(),swing:fixed('swing',6,3),settle:fixed('settle',4,1),ground:fixed('ground',9,1),
   chain:fixed('chain',5,5),portrait:fixed('portrait',12,3),cornea:fixed('cornea',8,3),
   strand:fixed('strand',11,3),coat:fixed('coat',18,8),
   attend(id,input,result){
     if(!Number.isInteger(id)||id<0||id>2147483647)throw RangeError('event')
     return call('attend',4,7,input,result,id)
   },
   compose(data,manual=false,out){
     const n=(data.length-25)/7
     if(!Number.isInteger(n)||n<0||n>14||!data.every(Number.isFinite)||data[8]<0)throw RangeError('forecast')
     scratch.set(data)
     if(!w.compose(n,+!!manual))throw Error('camera')
     if(out!==undefined){
       if(out.length<6)throw RangeError('destination')
       for(let i=0;i<6;i++)out[i]=scratch[i]
       return out
     }
     return scratch.slice(0,6)
   }
 }
}
