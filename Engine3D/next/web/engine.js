// Deliberately no network calls. Pass in bytes or a precompiled module.
export const layout=Object.freeze({
 rig:[0,8,12],ribbon:[1,6,5],spring:[2,6,2],
 skin:[3,10,3],hair:[4,12,3],cornea:[5,11,3]
})
for(const x of Object.values(layout))Object.freeze(x)
export function createEngine(source){
 const mod=source instanceof WebAssembly.Module?source:new WebAssembly.Module(source)
 const w=new WebAssembly.Instance(mod).exports
 w._initialize()
 const n=w.capacity(), inbox=new Float32Array(w.memory.buffer,w.inbox(),n*12)
 const outbox=new Float32Array(w.memory.buffer,w.outbox(),n*12)
 function batch(kind,rows,output){
   if(!Object.hasOwn(layout,kind)||!(rows instanceof Float32Array))throw TypeError('Unknown batch')
   const [id,ins,outs]=layout[kind]
   if(rows.length%ins)throw RangeError('Partial record')
   const count=rows.length/ins
   output??=new Float32Array(count*outs)
   if(!(output instanceof Float32Array)||output.length!==count*outs||output.buffer===rows.buffer)
     throw RangeError('Output length or alias')
   for(let i=0;i<count;i+=n){
     const size=Math.min(n,count-i)
     inbox.set(rows.subarray(ins*i,ins*(i+size)))
     if(w.run(id,size)!==outs*size)throw Error('Engine ABI')
     output.set(outbox.subarray(0,size*outs),outs*i)
   }
   return output
 }
 return {batch,capacity:n}
}
