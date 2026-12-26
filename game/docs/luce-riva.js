// The valley palette and cues are authored here. All detail coordinates
// stay in world space, including through the reflection and the crossing.
export const groundLight=`
if(shotLight>.5&&material==0&&d<27.){
  vec2 p=world.xy;
  float nearby=1.-smoothstep(15.,27.,d);
  float daylight=day*(1.-.7*overcast);
  vec2 q=mat2(.81,.59,-.59,.81)*p;
  vec3 chip=vec3(pigmentNoise(q*13.),pigmentNoise(q*23.),pigmentNoise(q*32.));
  float fine=pigmentNoise(p*91.);
  float mask=1.-smoothstep(4.,8.,d);
  float m=pigmentNoise(q*2.7+.75*chip.g);
  float dapples=smoothstep(.22,.74,.58*m+.42*pigmentNoise(p*1.03));
  if(shotLight<1.5||(shotLight>3.5&&world.z>.75)){
    float lane=1.-smoothstep(.85,2.1,distance(p,vec2(clamp(p.x,-18.3,-13.7),22.42)));
    float sunspot=lane*(.52+.48*dapples);
    vec3 grass=mix(vec3(.13,.25,.19),vec3(.53,.595,.24),sunspot)*tint;
    grass*=.78+.23*chip.g+.21*m;
    float mark=texture(paperTex,q*vec2(.55,.88)).r;
    grass*=.84+.28*mark+.16*smoothstep(.45,.7,chip.r);
    c=mix(c,grass,nearby*daylight*lane*.43);
    vec2 flecks=mat2(.8,-.6,.6,.8)*q*vec2(47.,26.)+1.6*vec2(m,chip.b);
    c*=1.+mask*.22*(pigmentNoise(flecks)-.5);
    c+=daylight*mask*vec3(.093,.083,.031)*smoothstep(.72,.9,pigmentNoise(flecks));
  }else{
    float silt=(1.-smoothstep(.11,.79,world.z+.17*(m-.5)))*(1.-smoothstep(.13,.86,sward));
    float moisture=1.-smoothstep(.01,.21,world.z+.075*(m-.5));
    float pebble=pigmentNoise(p*41.7);
    vec3 gravel=mix(vec3(.365,.254,.181),vec3(.79,.70,.53),.64*m+.24*chip.g+.12*pebble);
    gravel*=.87+.23*dapples+mask*(.18*(pebble-.44)+.19*(fine-.5));
    // Irregular, embedded grains with their own bright lip and buried edge.
    vec2 grid=q*vec2(8.,10.);
    vec2 cell=floor(grid);
    float h=hash(cell);
    vec2 e=fract(grid)-.23-.54*vec2(hash(cell+17.),hash(cell-7.));
    float size=.046+.13*h;
    float aa=clamp(.004*d,.009,.08);
    float grit=(1.-smoothstep(size-aa,size+aa,length(e*vec2(.86,1.15))))*smoothstep(.39,.8,h);
    vec3 peb=mix(vec3(.20,.17,.14),vec3(.85,.76,.58),.19+.57*hash(cell+52.)-.31*e.y/size);
    gravel=mix(gravel,peb,grit*mask);
    gravel=mix(gravel,gravel*vec3(.54,.65,.76),moisture);
    gravel*=tint*mix(vec3(1.),vec3(.51,.68,.78),shade*daylight);
    gravel+=vec3(.128,.134,.112)*smoothstep(.57,.84,chip.b)*moisture*daylight;
    // Pebble shoulders and packed grit share the same world coordinates.
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 sight=normalize(eye-world);
    vec2 slope=(chip.xy-.5)*.37+e*grit*3.1;
    n=microSurface(faceforward(n,-sight,n),slope);
    float diffuse=max(0.,dot(n,sun));
    float spec=dielectric(n,sight,sun,mix(.78,.365,moisture));
    float rim=pow(1.-clamp(dot(n,sight),0.,1.),4.);
    float direct=daylight*(1.-.78*shade);
    gravel*=.91+.25*diffuse*direct;
    gravel+=direct*vec3(.71,.63,.42)*spec;
    gravel=mix(gravel,vec3(.36,.55,.61)*tint,rim*moisture*.53);
    c=mix(c,gravel,.88*silt*nearby);
    // The thin film recedes over the bank with the small capillary waves.
    float lip=1.-smoothstep(-.003,.036,abs(world.z)+.023*(m-.46));
    float foam=smoothstep(.35,.76,pigmentNoise(p*10.7+vec2(-time*.78,.12*time))+.13*chip.b);
    c=mix(c,vec3(.25,.392,.344)*tint,lip*.79);
    c+=vec3(.55,.65,.63)*lip*foam*daylight*.23;
  }
  // Body-scale penumbra fades during the leap.
  if(focalPoint.w>.0){
    vec2 gap=p-posedRoot.xy+.065*sun.xy;
    float lift=max(0.,posedRoot.z-world.z);
    float contact=exp(-dot(gap,gap)/(.039+.096*lift))*(1.-smoothstep(.05,.4,lift));
    float core=exp(-dot(gap,gap)/.010)*(1.-smoothstep(.035,.18,lift));
    float adult=exp(-dot(p-people.xy,p-people.xy)/.068);
    c*=1.-.42*contact-.21*core-.38*adult;
  }
}
`;
export const portraitLight=`
if(shotLight>.5&&character>.5){
  float proximity=1.-smoothstep(.31,.67,distance(world,focalPoint.xyz));
  float power=day*(1.-.61*overcast);
  float litKey=.56+.44*max(0.,sun.z);
  // Fill the shaded side with diffuse sky instead of crushing the
  // transmitted light of skin and fur under the foliage.
  vec3 fill=vec3(.307,.296,.26)*shade+vec3(.019,.011,.007);
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  vec3 viewDir=normalize(eye-world);
  if(dot(n,viewDir)<0.)n=-n;
  float rim=pow(max(0.,1.-abs(dot(n,viewDir))),2.)*max(.0,dot(n,sun)*.79+.21);
  float coatLight=(.15+.85*proximity)*power;
  c+=coatLight*(1.-.76*shade)*vec3(1.,.68,.29)*(.42*rim+.072*max(0.,dot(n,sun)));
  c+=power*(pigment*fill+vec3(.013,.012,.008))*(.74+.19*proximity);
  // The wool coat scatters a broad, soft highlight at grazing angles.
  float weave=smoothstep(.03,.085,pigment.g-pigment.r)*(1.-proximity);
  c+=weave*power*vec3(.15,.16,.12)*rim*(1.-.5*shade);
  c*=mix(vec3(1.),vec3(1.014,.983,.985),proximity*power*litKey);
}
`;
export const streamLight=`
if(shotLight>1.5&&shotLight<3.5&&d<42.){
  float fade=1.-smoothstep(19.,42.,d);
  vec2 channel=p+vec2(-.52*time,.09*sin(p.x*1.6-time));
  float a=pigmentNoise(channel*vec2(2.4,6.6));
  float b=pigmentNoise(channel*vec2(5.,12.)+a*.87+vec2(.28*time,.07*time));
  float ridge=sin(26.*p.y+4.*p.x+5.*a-3.1*time);
  vec3 normal=normalize(vec3(.105*(a-.5)+.047*ridge,.29*(b-.5)+.057*ridge,1.)+vec3(4.5*displacement,0.));
  float f=grazingWeight(abs(dot(normal,ray)),.023);
  float bottom=max(.045,bedDepth+.068+.048*(b-.5));
  vec2 bed=p+normal.xy*.35+.035*vec2(a,b);
  vec2 stone=mat2(.88,.47,-.47,.88)*bed;
  vec3 mineralTint=mix(vec3(.19,.28,.25),vec3(.72,.69,.52),pigmentNoise(stone*4.8+.65*a));
  vec3 under=transmit(mineralTint,vec3(.033,.318,.378),vec3(4.2,2.1,1.47),bottom/max(.3,abs(ray.z)));
  float refracted=pigmentNoise(channel*vec2(6.,19.)+1.5*b);
  float caustic=(1.-smoothstep(.01,.093,abs(.49*a+.31*b+.2*refracted-.57)))*smoothstep(.25,.68,refracted);
  under+=vec3(.125,.17,.112)*caustic*exp(-bottom*2.7);
  vec2 at=gl_FragCoord.xy/size;
  vec3 sky=texture(mirrorTex,at+normal.xy*vec2(.059,.14)+offset*.34).rgb;
  sky=mix(sky,vec3(.45,.75,.81)*day,.24);
  vec3 river=mix(under*tint,sky,.18+.66*f);
  float litWater=day*(1.-overcast)*(1.-shadow(world)*.61);
  river*=.55+.45*litWater;
  float sunPath=pow(max(0.,dot(normalize(sun.xy),normalize(-ray.xy))),12.);
  float shimmer=smoothstep(.35,.8,a+.32*ridge)*smoothstep(.27,.75,b);
  river+=sunPath*shimmer*vec3(.48,.29,.12)*litWater*(.28+f);
  float spec=waveSpec(normal,-ray,normalize(sun),.39);
  float glint=smoothstep(.85,.96,.46*a+.42*b+.12*ridge);
  float margin=1.-smoothstep(.0,.105,abs(bank+.042*ridge+.08*(b-.5)));
  float foamEdge=margin*smoothstep(.37,.79,b+.13*ridge+.36*(refracted-.5));
  float bankSoft=1.-smoothstep(.0,.13,abs(bank));
  float wake=min(1.,ripples+.37*foamEdge);
  vec2 contact=world.xy-posedRoot.xy;
  float dogShade=exp(-dot(contact,contact)/.067)*(1.-smoothstep(.0,.33,posedRoot.z));
  float personShade=exp(-dot(p-people.xy,p-people.xy)/.16);
  river*=1.-.54*dogShade-.45*personShade;
  float foot=length(p-people.xy);
  float heel=1.-smoothstep(.014,.093,abs(foot-.21+.075*(b-.5)));
  float lap=1.-smoothstep(.01,.062,abs(length(contact)-.21+.047*ridge));
  float motion=1.-smoothstep(.01,.18,posedRoot.z);
  wake=max(wake,max(heel*.78,lap*motion*.88)*smoothstep(.25,.67,refracted+.11*a));
  float sheet=smoothstep(.76,.966, .65*refracted+.35*a);
  river+=vec3(.25,.39,.39)*sheet*litWater;
  river+=litWater*vec3(.98,.86,.61)*(spec*.77+.83*glint);
  river=mix(river,vec3(.89,.99,.97)*(.55+.45*day),wake*.91);
  c=mix(c,river,fade*.93);
  alpha=mix(alpha,clamp(.865+.118*max(f,wake)-.18*bankSoft,.535,.99),fade);
}
`;
export const finishLight=`
if(shotLight>.5&&focalPoint.w>.0){
  float focus=focalPoint.w;
  float focal=.5*scale.y/px.y;
  float key=day*(1.-.59*overcast);
  vec3 pt=eye+ray*z;
  float distanceToLead=length(pt-focalPoint.xyz);
  float hero=1.-smoothstep(.39,.73,distanceToLead);
  float nearShade=z<12.?cavity(uv,z,px,focal):0.;
  float hazeLayer=smoothstep(1.,14.,z-focus);
  if(hero>.01){
    // Suppress subpixel sparks on curls, without leaking the bank across
    // the silhouette. The head moves independently of camera reprojection.
    vec3 smoothCoat=vec3(0.);
    float mass=0.;
    for(int i=0;i<4;i++){
      vec2 axis=vec2((i&1)*2-1,(i>>1)*2-1);
      vec2 uv2=uv+px*.63*axis;
      float w=1.-smoothstep(.013,.079,abs(opticDepth(uv2)-z));
      smoothCoat+=sceneColour(uv2).rgb*w;mass+=w;
    }
    c=mix(c,(smoothCoat+c)/(1.+mass),.52*hero);
  }
  if(z<16.&&surfacePower>0.){
    float bounce=(1.-smoothstep(8.,16.,z))*day*(1.-.48*overcast);
    c=diffuseReturn(uv,ray,z,px,focal,c,bounce*.57*surfacePower);
  }
  // Reserve the soft focus for staged moments. Keep distant crossings readable.
  if(shotLight<3.5&&surfacePower>.0){
    vec3 colour=lensGather(uv,c,z,focus,px,focal);
    c=mix(c,colour,(shotLight==3.?.21:.39)*surfacePower);
  }
  if(shotLight<1.5&&surfacePower>0.){
    // Integrate light through breaks between moving leaves. Samples are
    // stopped at the first visible surface so the foreground stays solid.
    float shaft=0.;
    float path=min(z,13.);
    vec3 dir=normalize(vec3(sun.xy,max(.32,sun.z)));
    for(int k=0;k<8;k++){
      vec3 pos=eye+ray*(path*(float(k)+.5)/8.);
      vec2 canopy=pos.xy+dir.xy*(5.2-pos.z)/dir.z;
      float gap=pigmentNoise(canopy*.74+vec2(.13,.25)*travel*.035);
      shaft+=smoothstep(.56,.78,gap)*exp(-.095*max(pos.z-1.,0.));
    }
    c+=vec3(.129,.085,.037)*shaft*.125*surfacePower*key*smoothstep(1.8,11.,path);
  }
  float keyOcclusion=keyShadow(pt,posedRoot,sun);
  // Cloud gaps follow world coordinates, not camera pixels.
  vec2 overhead=pt.xy+sun.xy*max(0.,4.7-pt.z)*1.23;
  float canopy=pigmentNoise(overhead*.74+vec2(.13,.25)*travel*.035);
  float poolLight=smoothstep(.23,.73,canopy);
  float soft=1.-smoothstep(8.,24.,z);

  float land=shotLight<1.5?1.:.65;
  vec3 sunPatch=mix(vec3(.71,.81,.94),vec3(1.18,1.09,.94),poolLight);
  c*=mix(vec3(1.),sunPatch,key*land*soft*(1.-.56*hero));
  c*=1.-keyOcclusion*key*soft*vec3(.48,.39,.27)*mix(.82,.43,hero);
  c*=1.-nearShade*vec3(.46,.41,.35);
  float l=dot(c,vec3(.24,.66,.10));
  // Preserve the copper coat in sunlight and keep the far trees quieter.
  c*=mix(vec3(1.),vec3(.965,.979,1.),hero*key);
  float distanceFade=smoothstep(.65,7.,z-focus);
  c=mix(c,vec3(l),.10*distanceFade);
  float veil=(.084+.05*gold)*hazeLayer*key;
  c=mix(c,mix(vec3(.59,.757,.79),vec3(1.,.774,.51),.36+.44*gold),veil);
  vec2 centred=(uv-.5)*vec2(.94,1.);
  c*=1.-.33*dot(centred,centred);
  vec3 graded=mix(c,vec3(.77,.94,1.08)*c+.012,.54*(1.-smoothstep(.075,.48,l))*(1.-hero));
  graded*=vec3(1.049,1.018,.968);
  c=mix(c,filmResponse(graded),key*.71);
  c+=key*soft*vec3(.049,.036,.023)*(smoothstep(.12,.67,l)-.42);
  c*=mix(vec3(1.),vec3(.83,.945,1.03),key*(1.-smoothstep(.08,.38,l))*(1.-hero));
}
`;
