// Four material channels per texel. Height gradients and pigment use the
// same footprint. On the bank two rotated strata suppress repeat motifs.
export const ground= `
if(material==0&&d<38.&&pass==0){
  float reach=1.-smoothstep(13.,38.,d);
  float light=day*(1.-overcast*.74);
  vec2 q=world.xy;
  vec2 uv=q*.356;
  vec4 bed=texture(reliefTex,uv);
  vec2 n=bed.rg-.5;
  float tone=bed.b;
  if(surfacePower>.0&&d<16.){
    float blend=surfacePower*(1.-smoothstep(8.,16.,d));
    mat2 rot=mat2(.8,.6,-.6,.8);
    vec4 second=texture(reliefTex,rot*q*.719);
    n+=transpose(rot)*(second.rg-.5)*blend*.55;
    tone+=(second.b-.47)*blend*.39;
  }
  float detail=clamp(tone-.47,-.39,.42);
  float path=1.-smoothstep(.07,.89,sward);
  float low=1.-smoothstep(.13,.74,world.z);
  float waterline=1.-smoothstep(.012,.29,world.z+.077*detail);
  float damp=max(wet,waterline);
  vec3 norm=normalize(vec3(n*2.35,1.));
  vec3 v=normalize(eye-world);
  vec3 l=normalize(sun);
  float direct=light*(1.-shade*.86);
  float slope=dot(norm,l)-l.z;
  // Leave patches of exposed earth along the footpath.
  float scatter=smoothstep(.22,.74,texture(paperTex,q*.26).g);
  float coverGrain=.18+.49*waterline+.24*scatter;
  float albedo=1.+(detail*1.41+slope*.62*direct)*coverGrain-.14*damp;
  vec3 grit=c*mix(vec3(1.062,.991,.878),vec3(.69,.86,.922),damp)*albedo;
  float edge=smoothstep(.15,.43,detail);
  grit+=vec3(.082,.081,.066)*edge*coverGrain*light;
  vec3 h=normalize(v+l);
  float shine=pow(max(0.,dot(norm,h)),30.);
  grit+=direct*shine*(.009+.27*damp)*vec3(1.,.88,.62);
  grit+=vec3(.048,.108,.123)*damp*day*pow(1.-max(v.z,0.),3.);
  vec3 pasture=c*(1.+detail*.18+slope*.17*direct);
  c=mix(c,mix(pasture,grit,path),reach);
}
`
export const river= `
if(d<46.){
  float lit=day*(1.-.91*overcast);
  float range=1.-smoothstep(18.,46.,d);
  vec2 warp=vec2(.16*time,-.032*time);
  vec2 v=p*vec2(.26,.39)+offset*1.72;
  vec4 wave=texture(reliefTex,v-warp*.32);
  float focus=wave.a;
  if(surfacePower>.0){
    float echo=texture(reliefTex,v.yx*vec2(-.76,1.08)+warp.yx*.37+wash.r*.137).a;
    focus=mix(focus,focus*echo*1.73+.19*echo,surfacePower);
  }
  float shallows=1.-smoothstep(.065,1.45,bedDepth);
  vec3 colour=mix(vec3(.064,.30,.335),vec3(.21,.60,.54),shallows);
  float transmitted=(1.-grazing*.82)*lit;
  vec3 currentLight=mix(c,colour*(.66+.6*stain.y),.36*transmitted);
  currentLight+=focus*transmitted*(.032+.155*shallows)*vec3(.78,1.,.89);
  float flare=smoothstep(.51,.91,focus)*smoothstep(.48,.71,wash.g+.037*wave.r);
  currentLight+=lit*flare*vec3(.82,.74,.48);
  c=mix(c,currentLight,range);
}
`
export const timber= `
if(material>=5&&material<=9&&pass==0&&d<27.){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float stained=smoothstep(.02,.13,pigment.r-pigment.g);
 float strength=(1.-smoothstep(13.,27.,d))*day;
 vec2 face=vec2(abs(n.x)>abs(n.y)?world.y:world.x,world.z);
 vec2 grain=texture(paperTex,face*vec2(.155,1.87)).rg-.5;
 float wave=face.y*19.7+.26*grain.r+.08*sin(face.x*3.3+2.*grain.g);
 float width=clamp(fwidth(wave),.01,.5);
 float line=sin(wave*6.283)*(1.-smoothstep(.14,.49,width));
 vec3 cut=c*(1.+grain.r*.55+.099*line);
 cut+=day*vec3(.072,.029,.008)*(.53+grain.g)*(1.-shade);
 c=mix(c,cut,stained*strength);
}
`
