// Fixed 48 byte record shared with WGSL. The three spare lanes store the
// centre. Each edge is a pure, symmetric function of its two end points.
export function packPatch(src,center){
  const dst=new Float32Array(src.length*2)
  for(let i=0,j=0;i<src.length;i+=6,j+=12){
    dst[j]=src[i];dst[j+1]=src[i+1];dst[j+2]=src[i+2];dst[j+3]=center[0]
    dst[j+4]=src[i+3];dst[j+5]=src[i+4];dst[j+6]=src[i+5];dst[j+7]=center[1]
    dst[j+11]=center[2]
  }
  return dst
}
export function splitCPU(src,depth=1){
  for(let k=0;k<depth;k++){
    const dst=new Float32Array(src.length*4)
    function mid(a,b,j){
      const x=.5*(src[a]+src[b])-src[a+3],y=.5*(src[a+1]+src[b+1])-src[a+7],z=.5*(src[a+2]+src[b+2])-src[a+11]
      const len=Math.hypot(src[a]-src[b],src[a+1]-src[b+1],src[a+2]-src[b+2])
      const scale=(k?.042:.085)*len/Math.sqrt(x*x+y*y+z*z+.0001)
      for(let d=0;d<3;d++){
        dst[j+8+d]=(d===0?x:d===1?y:z)*scale
        dst[j+d]=.5*(src[a+d]+src[b+d])+dst[j+8+d]
        dst[j+4+d]=.5*(src[a+4+d]+src[b+4+d])
        dst[j+3+4*d]=src[a+3+4*d]
      }
    }
    function corner(i,j){
      for(let d=0;d<8;d++)dst[j+d]=src[i+d]
      dst[j+11]=src[i+11]
    }
    for(let i=0,j=0;i<src.length;i+=36,j+=144){
      corner(i,j);corner(i+12,j+36);corner(i+24,j+72)
      mid(i,i+12,j+12);mid(i+12,i+24,j+48);mid(i+24,i,j+84)
      for(let d=0;d<12;d++){
        dst[j+60+d]=dst[j+108+d]=dst[j+12+d]
        dst[j+96+d]=dst[j+120+d]=dst[j+48+d]
        dst[j+24+d]=dst[j+132+d]=dst[j+84+d]
      }
    }
    src=dst
  }
  return src
}
export const subdivisionWGSL=`
struct Vertex { p:vec4f, c:vec4f, delta:vec4f }
@group(0) @binding(0) var<storage,read> src:array<Vertex>;
@group(0) @binding(1) var<storage,read_write> dst:array<Vertex>;
override gain:f32=0.085;
fn midpoint(a:Vertex,b:Vertex)->Vertex{
  let pos=(a.p.xyz+b.p.xyz)*0.5;
  let r=pos-vec3f(a.p.w,a.c.w,a.delta.w);
  let offsetV=r*(gain*distance(a.p.xyz,b.p.xyz)*inverseSqrt(dot(r,r)+0.0001));
  return Vertex(vec4f(pos+offsetV,a.p.w),(a.c+b.c)*0.5,vec4f(offsetV,a.delta.w));
}
fn old(a:Vertex)->Vertex{return Vertex(a.p,a.c,vec4f(0.,0.,0.,a.delta.w));}
fn put(j:u32,a:Vertex,b:Vertex,c:Vertex){dst[j]=a;dst[j+1]=b;dst[j+2]=c;}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3u){
  let i=id.x*3u;
  if(i>=arrayLength(&src)){return;}
  let j=i*4u;
  let a=src[i];let b=src[i+1];let c=src[i+2];
  let ab=midpoint(a,b);let bc=midpoint(b,c);let ca=midpoint(c,a);
  put(j,old(a),ab,ca);put(j+3,old(b),bc,ab);put(j+6,old(c),ca,bc);put(j+9,ab,bc,ca);
}`
// One readback per newly resident batch. The raster backend never waits on it.
export async function makeCompute(gpu,failed){
  const adapter=await gpu.requestAdapter()
  if(!adapter)throw Error('No adapter')
  const d=await adapter.requestDevice()
  d.lost.then(info=>failed(info.message))
  d.addEventListener('uncapturederror',e=>failed(e.error.message))
  try{
    const module=d.createShaderModule({code:subdivisionWGSL})
    const pipelines=await Promise.all([.085,.042].map(gain=>d.createComputePipelineAsync({
      layout:'auto',compute:{module,entryPoint:'main',constants:{gain}}})))
    const {STORAGE,COPY_SRC,COPY_DST,MAP_READ}=GPUBufferUsage
    // Keep the hierarchy bounds resident. Only four padded planes travel
    // to the GPU. The host can ignore a late answer without stalling.
    const sorter=await d.createComputePipelineAsync({layout:'auto',compute:{
      entryPoint:'screen',module:d.createShaderModule({code:`
      @group(0) @binding(0) var<storage,read> boxes:array<vec4f>;
      @group(0) @binding(1) var<storage,read> planes:array<vec4f>;
      @group(0) @binding(2) var<storage,read_write> keep:array<u32>;
      @compute @workgroup_size(64)
      fn screen(@builtin(global_invocation_id) id:vec3u){
        let i=id.x;
        if(i>=arrayLength(&keep)){return;}
        let a=boxes[i*2u]; let r=boxes[i*2u+1u];
        var visible=1u;
        for(var j=0u;j<4u;j++){
          let p=planes[j];
          if(dot(p.xyz,a.xyz)+p.w+dot(abs(p.xyz),r.xyz)< -4.0){visible=0u;}
        }
        keep[i]=visible;
      }`})}})
    let visibility=null
    return {close(){d.destroy()},async classify(bounds,planes){
      const size=bounds.length/8*4
      if(!visibility){
        const boxes=d.createBuffer({size:bounds.byteLength,usage:STORAGE|COPY_DST})
        d.queue.writeBuffer(boxes,0,bounds)
        const clip=d.createBuffer({size:64,usage:STORAGE|COPY_DST})
        const out=d.createBuffer({size,usage:STORAGE|COPY_SRC})
        const read=d.createBuffer({size,usage:MAP_READ|COPY_DST})
        const group=d.createBindGroup({layout:sorter.getBindGroupLayout(0),
          entries:[boxes,clip,out].map((buffer,binding)=>({binding,resource:{buffer}}))})
        visibility={clip,read,group,out,bounds}
      }
      const {clip,read,group,out}=visibility
      if(bounds!==visibility.bounds)throw Error('different hierarchy')
      d.queue.writeBuffer(clip,0,planes)
      const encoder=d.createCommandEncoder()
      const pass=encoder.beginComputePass()
      pass.setPipeline(sorter);pass.setBindGroup(0,group)
      pass.dispatchWorkgroups(Math.ceil(size/256));pass.end()
      encoder.copyBufferToBuffer(out,0,read,0,size)
      d.queue.submit([encoder.finish()])
      await read.mapAsync(GPUMapMode.READ)
      try{return new Uint32Array(read.getMappedRange().slice(0))}finally{read.unmap()}
    },async split(data,depth){
      const own=[]
      const alloc=(size,usage)=>{const b=d.createBuffer({size,usage});own.push(b);return b}
      try{
        let size=data.byteLength,src=alloc(size,STORAGE|COPY_DST)
        d.queue.writeBuffer(src,0,data)
        const encoder=d.createCommandEncoder()
        for(let i=0;i<depth;i++){
          const pipeline=pipelines[i],dst=alloc(size*4,STORAGE|COPY_SRC)
          const pass=encoder.beginComputePass()
          pass.setPipeline(pipeline)
          pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),
            entries:[src,dst].map((buffer,binding)=>({binding,resource:{buffer}}))}))
          pass.dispatchWorkgroups(Math.ceil(size/(48*3*64)))
          pass.end();src=dst;size*=4
        }
        const read=alloc(size,MAP_READ|COPY_DST)
        encoder.copyBufferToBuffer(src,0,read,0,size)
        d.queue.submit([encoder.finish()])
        await read.mapAsync(GPUMapMode.READ)
        return new Float32Array(read.getMappedRange().slice(0))
      }finally{own.forEach(b=>b.destroy())}
    }}
  }catch(e){d.destroy();throw e}
}
