export const dogs=[
  ['Mirtilla','Barboncina','Adulta','#e3b274'],
  ['Miele','Golden Retriever','6 mesi','#8ca5a0'],
  ['Pepe','Beagle','10 mesi','#b6ad82'],
  ['Brina','Samoiedo','2 anni','#879aaf'],
  ['Ombra','Border Collie','8 anni','#cd906a'],
  ['Orso','San Bernardo','5 anni','#8da493']
];
const $=id=>document.getElementById(id);
const normal='valdirame.cani.v1';
const storage=normal+'.facile';
const clean=s=>typeof s==='string'?s.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,18):'';
const valid=n=>Number.isInteger(n)&&n>=0&&n<dogs.length;

// Distant ridgelines, firs, grass and late sun in the character preview.
export function clearing(canvas){
  let seed=217;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const c=canvas.getContext('2d');
  const grad=(y,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  };
  function path(color,...xy){
    c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.closePath();c.fill();
  }
  function dot(color,x,y,r){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function fir(x,y,h,color){
    path(color,x-h*.012,y,x,y-h,x+h*.016,y);
    for(let i=0;i<17;i++){
      const u=(i+1)/20,l=h*u*.27;
      for(let dir of [-1,1]){
        const v=y-h+h*u,b=x+dir*l*(.58+.42*rand());
        path(color,x,v-h*.14,b,v+.07*h,x+dir*.32*l,v+.038*h,x,v+.09*h);
      }
    }
  }
  c.fillStyle=grad(0,655,'#718e91','#f1b274','#ffe094','#faab57');c.fillRect(0,0,1200,1200);
  const sun=c.createRadialGradient(320,278,17,320,278,445);
  sun.addColorStop(0,'#fffaaf');sun.addColorStop(.4,'#ffd77a9c');sun.addColorStop(1,'#ffac4900');
  c.fillStyle=sun;c.fillRect(0,0,1200,780);dot('#fff4bc',320,278,63);
  for(let i=0;i<36;i++){
    let x=rand()*1230-180,y=90+rand()*255,w=80+rand()*260;
    path('#ffedb831',x,y,x+w*.44,y-8-rand()*12,x+w,y-2,x+w*.52,y+4);
  }
  const ridge=(points,color,ice)=>{
    for(let i=2;i<points.length;i+=2){
      const [x,y,z,v]=points.slice(i-2,i+2);
      path(color,x-1,y,z,v,z,791,x-1,791);
      if(ice&&v<y-62){
        path(ice,z,v,x+(z-x)*.33,y+(v-y)*.33,z-39,v+62,z-54,v+90,z-12,v+28,z+8,v+39);
      }
    }
  };
  ridge([0,394,154,242,212,312,319,391,447,292,524,327,655,182,710,221,757,202,926,391,1050,233,1200,355],'#b08071','#ffdab1');
  ridge([0,413,183,328,274,392,321,387,552,528,716,396,857,327,950,357,1113,261,1200,295],'#886e69','#efb584');
  for(let j=0;j<3;j++){
    const color=['#77695b','#53584a','#30493f'][j];
    const y=x=>570+j*78-((x-561)**2)*.00057+34*Math.sin(x/135+j);
    for(let x=0;x<=1200;x+=6){
      path(color,x,y(x),x+7,y(x+7),x+7,840,x,840);
      if(rand()<.68)fir(x,y(x)+9,(25+j*28)*(.4+rand()),color);
    }
    c.fillStyle=grad(281,745,'#ffc98000','#ffc3737a');c.fillRect(0,281,1200,555);
  }
  for(const x of [0,72,151,226,1010,1085,1175,1232])fir(x,787,190+Math.abs(x-600)*rand()*.83,'#344236');
  c.fillStyle=grad(697,1170,'#d7ad57','#c39149','#795c34','#2f3628','#132a25');
  c.beginPath();c.ellipse(610,1150,960,445,0,0,7);c.fill();
  for(let i=0;i<6600;i++){
    let x=rand()*1200,y=728+rand()*465;
    if(y<709+(x-601)**2*.00028)continue;
    const h=(y-655)*.088*(.25+rand()),v=(rand()-.5)*h;
    path(rand()<.52?'#fff09237':'#301f193b',x,y,x+v,y-h,x+4,y);
  }
  for(let i=0;i<220;i++){
    let x=rand()*1200,y=806+rand()*310;
    if(Math.abs(x-600)<295)continue;
    let h=rand()*106+19;
    path('#5b582c',x,y,x-9,y-h,x+3,y);
    dot(['#ffe4a9','#eda441','#faf1cb','#b86230'][i%4],x-9,y-h,rand()*6+2);
  }
  for(let i=0;i<80;i++)dot('#fff5b997',1200*rand(),170+rand()*666,1+rand()*3);
  c.fillStyle=grad(950,1200,'#192a2200','#112520ed');c.fillRect(0,950,1200,250);
}
export function kennel(wasm,onOpen,onClose){
  const dialog=$('kennel'),spin=$('spin'),field=$('dogName'),list=$('litter');
  let saved;
  try{saved=JSON.parse(localStorage.getItem(storage)??localStorage.getItem(normal))}catch{}
  let active=valid(saved?.id)?saved.id:0;
  let names=dogs.map((d,i)=>clean(saved?.names?.[i])||d[0]);
  let draft,index,frame,pointer,prev,angle,last=-Infinity,initial,changed=true;
  let beginning=0,origin=0;
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const paint=(canvas,i,t,a,bust)=>{
    const s=canvas.width,ptr=wasm.portrait(i,s,t,a,+bust);
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(wasm.memory.buffer,ptr,s*s*4),s,s),0,0);
  };
  function animate(now){
    if(!dialog.open)return;
    if(changed||(!calm.matches&&now-last>42)){
      paint(spin,index,calm.matches?2.16:(now-beginning)*.001,angle,false);
      changed=false;last=now;
    }
    frame=requestAnimationFrame(animate);
  }
  function remember(){draft[index]=clean(field.value)||dogs[index][0]}
  function choose(i){
    beginning=performance.now()-1210;index=i;angle=i===5?3.67:3.98;changed=true;
    for(const [j,button] of [...list.children].entries())button.setAttribute('aria-pressed',j===i);
    field.value=draft[i];
    const [,breed,age]=dogs[i];
    $('breed').textContent=breed+' · '+age;
    spin.setAttribute('aria-label',breed+' di '+age+'. Trascina o usa le frecce per ruotare. Tocca o premi Spazio per la zampa.');
  }
  function show(first=false){
    if(dialog.open)return;
    initial=first;onOpen();draft=[...names];
    if(!list.children.length){
      clearing($('clearing'));
      dogs.forEach(([,breed,age,color],i)=>{
        const btn=document.createElement('button'),icon=document.createElement('canvas');
        icon.width=icon.height=184;icon.style.background='radial-gradient(circle at 44% 34%, #fff6db, '+color+' 78%)';
        icon.ariaHidden='true';
        paint(icon,i,1.9,3.54,true);
        const title=document.createElement('span'),sub=document.createElement('span');
        title.textContent=breed;sub.textContent=age;
        btn.append(icon,title,sub);btn.onclick=()=>{remember();choose(i)};list.append(btn);
      });
    }
    spin.width=spin.height=innerWidth<620?540:792;
    $('takeDog').textContent=initial?'Inizia il viaggio':'Conferma la scelta';
    choose(active);dialog.showModal();$('takeDog').focus({preventScroll:true});dialog.scrollTop=0;
    frame=requestAnimationFrame(animate);
  }
  function apply(){
    wasm.chooseDog(active);
  }
  function quick(id){
    if(!valid(id))return;
    active=id;apply();
    try{localStorage.setItem(storage,JSON.stringify({id:active,names}))}catch{}
  }
  $('takeDog').onclick=()=>{
    remember();active=index;names=draft;apply();
    try{localStorage.setItem(storage,JSON.stringify({id:active,names}))}catch{}
    dialog.close('choose');
  };
  $('closeDogs').onclick=()=>dialog.close('cancel');
  dialog.oncancel=()=>{dialog.returnValue='cancel'};
  dialog.onclose=()=>{cancelAnimationFrame(frame);pointer=null;onClose(dialog.returnValue==='choose',initial)};
  spin.onpointerdown=e=>{pointer=e.pointerId;origin=prev=e.clientX;spin.setPointerCapture(pointer)};
  spin.onpointermove=e=>{if(pointer===e.pointerId){angle-=(e.clientX-prev)*.015;prev=e.clientX;changed=true}};
  function wave(){beginning=performance.now()-3020;changed=true}
  spin.onpointerup=e=>{if(pointer===e.pointerId&&Math.abs(e.clientX-origin)<6)wave()};
  spin.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();wave()}};
  spin.onlostpointercapture=()=>pointer=null;
  dialog.onkeydown=e=>{
    if(e.target===field){if(e.key==='Enter'){e.preventDefault();field.blur();$('takeDog').focus()}return}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();angle+=e.key==='ArrowRight'?-.18:.18;changed=true;
    }
  };
  apply();
  return {show,quick,trio(){active=0;apply()},get name(){return names[active]},get selected(){return active},first:!valid(saved?.id)};
}
