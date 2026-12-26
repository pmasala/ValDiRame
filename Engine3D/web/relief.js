// Planar, seamless packed detail. Set the complete mip chain once.
export function reliefMap(gl,texture,slot,data,side){
  if(data.length!==4*side*side)throw Error('invalid material plane')
  const target=gl.TEXTURE_2D,map=gl.createTexture()
  texture(slot,target,map)
  const bytes=new Uint8Array(data.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=data.charCodeAt(i)
  gl.texImage2D(target,0,gl.RGBA8,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  gl.generateMipmap(target)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  return map
}

// Suppress secondary work with hysteresis before lowering primary resolution.
// Ignore pauses, wait for a sustained recovery and ease back over half a second.
export function surfaceBudget(){
 let weight=1,target=1,late=0,early=0
 return {
  reset(){weight=target=1;late=early=0},
  sample(ms,fps){
   if(!Number.isFinite(ms+fps)||ms<=0||fps<=0)return
   const frame=Math.max(ms,1000/fps)
   // Tolerate a paced 30 Hz display and scheduler jitter. Material cost
   // may adapt below the budget. Silhouette selection is separate.
   late=frame>35.5?late+1:0;early=frame<=33.5?early+1:0
   if(late>=2){target=0;early=0}
   if(early>=5){target=1;late=0}
  },
  tick(dt){weight+=Math.min(.075,Math.max(0,dt))*Math.sign(target-weight)*Math.min(1.9,Math.abs(target-weight)*10)
   if(Math.abs(target-weight)<.004)weight=target
   return weight
  }
 }
}
