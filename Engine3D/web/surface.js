// Display-referred approximation of a dielectric highlight. Roughness is
// clamped to keep subpixel highlights bounded in the 8-bit output buffer.
export const surfaceGLSL=`
float dielectric(vec3 n,vec3 v,vec3 l,float roughness){
  float nl=max(0.,dot(n,l)),nv=max(.04,dot(n,v));
  vec3 h=(l+v)*inversesqrt(max(.00001,dot(l+v,l+v)));
  float nh=max(0.,dot(n,h));
  float a=max(.112,roughness*roughness),a2=a*a;
  float k=(1.+a)*(1.+a)*.125;
  float den=1.-nh*nh*(1.-a2);
  float fresnel=.035+.965*pow(max(0.,1.-dot(v,h)),5.);
  float visibility=.25/(mix(nl,1.,k)*mix(nv,1.,k));
  return min(.48,nl*a2*fresnel*visibility/(3.14159*den*den));
}
vec3 microSurface(vec3 n,vec2 slope){
  vec3 t=normalize(cross(abs(n.z)<.88?vec3(0,0,1):vec3(0,1,0),n));
  return normalize(n+t*slope.x+cross(n,t)*slope.y);
}
`
