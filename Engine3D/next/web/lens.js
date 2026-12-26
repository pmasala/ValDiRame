// Inputs are display RGB, positive forward depth, UV, reciprocal target
// dimensions and focal depth. The host supplies depthAt() in linear units
// and colourAt() in the same colour space. No additional framebuffers.
export const lensGLSL=`
vec3 opticalResolve(vec3 rgb,vec2 at,vec2 px,float depth,float focus,float gain){
 float strength=clamp(gain,0.,1.);
 if(strength<=0.||focus<=0.)return rgb;
 float back=smoothstep(focus*1.38,focus*2.7+.35,depth);
 float amount=back*strength;
 float radius=min(5.,.009/px.y)*amount;
 vec3 colour=rgb;
 if(radius>.55){
   vec3 sum=rgb*.7;
   float mass=.7;
   const vec2 taps[10]=vec2[](vec2(.24,.27),vec2(-.37,.16),vec2(-.06,-.44),vec2(.59,-.15),vec2(.15,.64),vec2(-.59,.48),vec2(-.73,-.36),vec2(.03,-.87),vec2(.83,-.44),vec2(.77,.55));
   for(int i=0;i<10;i++){
     vec2 t=clamp(at+radius*px*taps[i],px,1.-px);
     float mask=smoothstep(focus*1.32,focus*1.86,depthAt(t));
     sum+=mask*colourAt(t);
     mass+=mask;
   }
   colour=mix(rgb,sum/mass,smoothstep(.55,1.3,radius));
 }
 float luminance=dot(colour,vec3(.2126,.7152,.0722));
 colour=mix(colour,vec3(luminance),.18*amount);
 colour*=mix(vec3(1.),vec3(.83,.895,.954),amount);
 // Soft contrast around 40% grey, preserving endpoints.
 colour+=colour*(1.-colour)*(.32*strength)*(colour-.4)*(1.-back);
 return clamp(colour,0.,1.);
}
`
export function focalStrength(focalPixels,height,quality=1){
 const scale=focalPixels/Math.max(1,height)
 return Math.max(0,Math.min(1,(scale-.88)*1.12))*Math.max(0,Math.min(1,quality))
}
