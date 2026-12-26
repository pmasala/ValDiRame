export {hierarchyGLSL,contactGLSL,localMotionGLSL,temporalGLSL,motionField} from './frame.js'
export {contactBus,frameBudget,surfaceTracks} from './runtime.js'
export function createStudio(source){
 const mod=source instanceof WebAssembly.Module?source:new WebAssembly.Module(source)
 const api=new WebAssembly.Instance(mod).exports
 api._initialize()
 const v=new Float32Array(api.memory.buffer,api.input(),256)
 function set(a,n,at=0){
  if(a.length!==n||!a.every(Number.isFinite))throw TypeError('invalid record')
  v.set(a,at)
 }
 return {
  reset:api.clear,
  frame(camera,subjects,w,h,dt,{manual=false,margin=[.055,.055,.075,.12],zoom=1}={}){
    const count=subjects.length/6
    if(!Number.isInteger(count)||count<1||count>32||!(w>0&&h>0&&dt>=0&&zoom>0))throw RangeError('view')
    set(camera,6);set(margin,4,6);v[10]=zoom;set(subjects,subjects.length,12)
    if(margin.some(m=>m<0||m>=.5)||v[5]<=0)throw RangeError('camera')
    const valid=!!api.frame(count,w,h,dt,+manual)
    return {valid,yaw:v[0],pitch:v[1],lens:v[2],fit:v[3]}
  },
  gaze(id,priority,yaw,pitch,hold,dt){
    if(![id,priority,yaw,pitch,hold,dt].every(Number.isFinite)||dt<0)throw RangeError('stimulus')
    const accepted=!!api.gaze(id,priority,yaw,pitch,hold,dt)
    return {accepted,eye:v.slice(0,2),head:v.slice(2,4),torso:v[4]}
  },
  limb(index,down,dt,record){
    set(record,11)
    if(!Number.isInteger(index)||!(dt>=0)||!api.limb(index,+down,dt))throw RangeError('limb')
    return v.slice(0,7)
  },
  material(kind,record){
    set(record,9)
    if(!Number.isInteger(kind)||!api.material(kind))throw RangeError('material')
    return v.slice(0,3)
  }
 }
}
