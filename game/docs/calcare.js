// Independent material layers at skyline and close range. Loading is
// independent of the frame loop. Only the render thread touches GL state.
export const fetchCalcite=signal=>samples('./calcite.bin?v=36',signal);
export const fetchDolomite=signal=>samples('./dolomia.bin?v=35',signal);
async function samples(url,signal){
  const res=await fetch(url,{signal});
  if(!res.ok)throw Error('Roccia '+res.status);
  const bytes=res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(bytes).arrayBuffer());
}
export function cliffMaterial(gl,bind,fallback,reader=fetchCalcite){
  return layer(gl,bind,fallback,reader,1024,14);
}
export function ridgeMaterial(gl,bind,fallback,reader=fetchDolomite){
  return layer(gl,bind,fallback,reader,512,10);
}
function layer(gl,bind,fallback,reader,side,unit){
  // Only the close layer needs anisotropic filtering at glancing angles.
  // Limit cost on mobile and retain the original trilinear fallback.
  const ext=unit===14&&gl.getExtension?.('EXT_texture_filter_anisotropic');
  const taps=ext?Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  let pending=null,buffer=null,tile=null,retire=0,retry=0,fade=0;
  const stats={requests:0,uploads:0,resident:false,mix:0};
  function consume(bytes,token){
    if(token!==pending)return;
    if(bytes?.length!==side*side*4)throw Error('Campioni di roccia incompleti');
    buffer=bytes;pending=null;
  }
  function failed(token){
    if(token!==pending)return;
    retry=6;pending=null;
  }
  function update(visible,dt){
    const step=Math.min(.2,Math.max(0,dt||0));
    retry=Math.max(0,retry-step);
    retire=visible?0:retire+step;
    if(visible&&!tile&&!pending&&!buffer&&!retry){
      const token=pending=new AbortController();
      stats.requests++;
      try{
        const result=reader(token.signal);
        if(result?.then)result.then(bytes=>consume(bytes,token)).catch(()=>failed(token));
        else consume(result,token);
      }catch{failed(token)}
    }
    if(visible&&buffer){
      tile=gl.createTexture();
      bind(unit,gl.TEXTURE_2D,tile);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(taps>1)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,taps);
      buffer=null;stats.uploads++;
    }
    if(retire>15){
      if(tile)gl.deleteTexture(tile);
      pending?.abort();tile=pending=buffer=null;fade=0;
    }
    if(tile)fade=(reader===fetchCalcite||reader===fetchDolomite)?Math.min(1,fade+step*2.7):1;
    stats.resident=!!tile;
    stats.mix=fade*fade*(3-2*fade);
    bind(unit,gl.TEXTURE_2D,tile||fallback);
    return stats.mix;
  }
  update.bind=()=>bind(unit,gl.TEXTURE_2D,tile||fallback);
  update.stats=stats;
  return update;
}
