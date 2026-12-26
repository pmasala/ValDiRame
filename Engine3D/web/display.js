// Display the information locally only. WebGL by itself does not establish
// whether a physical device or a browser-provided software driver is used.
export function openGL(canvas){
  const options={alpha:false,antialias:false,depth:false};
  return canvas.getContext('webgl2',{...options,powerPreference:'high-performance'})
    ||canvas.getContext('webgl2',options);
}
export function identifyGL(gl){
  let renderer='';
  try{
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(ext)renderer=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'';
  }catch{ /* The browser may deliberately withhold the driver name. */ }
  const software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver|warp renderer|lavapipe/i.test(renderer);
  return {renderer,software};
}

export const FullHD=1920*1080;
export function resolution(w,h,dpr,gpu,ratio){
  const budget=gpu?FullHD:1160000;
  const factor=Math.min(dpr||1,Math.sqrt(budget/(w*h)),1920/w,1728/h)*ratio;
  return [Math.max(1,Math.floor(w*factor)),Math.max(1,Math.floor(h*factor))];
}
