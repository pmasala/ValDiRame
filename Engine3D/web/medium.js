// Single-interface optical model. The incident medium is air. The caller
// provides attenuation per metre and the view's path through the medium.
export const mediumGLSL=`
vec3 transmit(vec3 bed,vec3 scatter,vec3 extinction,float distanceInMedium){
  return mix(scatter,bed,exp(-extinction*max(0.,distanceInMedium)));
}
float grazingWeight(float cosine,float f0){
  float x=1.-clamp(cosine,0.,1.);
  return f0+(1.-f0)*x*x*x*x*x;
}
float waveSpec(vec3 normal,vec3 viewDir,vec3 lightDir,float roughness){
  vec3 halfVector=normalize(viewDir+lightDir);
  float h=max(0.,dot(normal,halfVector));
  float a=roughness*roughness;
  float denom=1.+h*h*(a*a-1.);
  float ratio=a*a/max(denom,.0001);
  return ratio*ratio;
}
`
