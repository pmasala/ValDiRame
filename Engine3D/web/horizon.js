// Orthographic horizon field for heightfields with a fixed sun path.
// Data is stored x-major. Texture coordinates are transposed throughout.
// Heights are packed linearly to preserve interpolation on RG8 devices.
export const horizonFragment=`#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D elevationMap;
uniform vec2 track;
in vec2 uv;
out vec4 field;
float heightAt(vec2 tc){
  return dot(textureLod(elevationMap,tc,0.).rg,vec2(255.*256.,255.))*(1./96.);
}
void main(){
  float h=heightAt(uv);
  vec2 texel=1./vec2(textureSize(elevationMap,0));
  vec2 u=normalize(track.yx)*texel;
  vec2 v=vec2(-u.y,u.x);
  vec4 slope=vec4(0.);
  float radius=2.7;
  for(int i=0;i<11;i++){
    vec2 a=u*radius,b=v*radius;
    vec4 around=vec4(heightAt(uv+a),heightAt(uv-a),heightAt(uv+b),heightAt(uv-b));
    slope=max(slope,(around-h-.45)/radius);
    radius*=1.53;
  }
  // Store bounded sines of elevation and the sky occlusion estimate.
  vec4 s=slope*inversesqrt(vec4(1.)+slope*slope);
  field=vec4(s.xy,dot(s,vec4(.25)),max(s.z,s.w));
}`
export function horizons(device,gl,screen,side,land,track,restore){
  const prog=device.program(screen,horizonFragment)
  return ()=>{
    const target=gl.TEXTURE_2D,source=gl.createTexture()
    const samples=new Uint8Array(2*land.length)
    for(let i=0;i<land.length;i++){
      const n=Math.max(0,Math.min(65535,Math.round((land[i]+96)*96)))
      samples[i*2]=n>>8;samples[i*2+1]=n&255
    }
    device.texture(9,target,source)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.texImage2D(target,0,gl.RG8,side,side,0,gl.RG,gl.UNSIGNED_BYTE,samples)
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,axis,gl.CLAMP_TO_EDGE)
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,filter,gl.LINEAR)
    const result=device.framebuffer(side,side,false,restore,true)
    device.begin(result)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
    gl.bindVertexArray(null);gl.useProgram(prog.id)
    prog.send('uniform2f','track',track[0],track[1])
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    device.texture(9,target,result.color)
    gl.generateMipmap(target)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.deleteTexture(source);gl.deleteFramebuffer(result.fbo)
    return result.color
  }
}
