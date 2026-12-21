import {views} from './viste.js';
import {paintTrees} from './botany.js';
import {soundscape} from './suoni.js';

const $=id=>document.getElementById(id);
const canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false});
const overlay=$('gpu');
const query=new URLSearchParams(location.search);
let renderGPU=null,fps=0,lastBatch=0,workMs=0;
function fallback(reason){
  if(reason)console.warn('Val di Rame · modalità software',reason);
  overlay.hidden=true;renderGPU=null;frameImage=null;
  $('renderer').textContent='CPU · WebAssembly';
  $('device').textContent=typeof reason==='string'?reason:'Errore del renderer WebGL 2. Dettagli nella console.';
}
overlay.addEventListener('webglcontextlost',()=>{
  fallback('Contesto WebGL 2 perso. Ricarica la pagina per riprovare.');pendingResize=true;
});
function describeGL(gl){
  let renderer='';
  try{
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(ext)renderer=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'';
  }catch{ /* The browser may deliberately withhold the driver name. */ }
  const software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver|warp renderer|lavapipe/i.test(renderer);
  $('renderer').textContent=software?'WebGL 2 · software':'WebGL 2';
  $('device').textContent=renderer||'Il browser non espone il nome del dispositivo grafico.';
}
const audio=soundscape(),panel=$('panel'),keys=new Set();
const TAU=Math.PI*2;
const clip=(v,l,h)=>Math.max(l,Math.min(v,h));
const [yaw0,pitch0]=views[0];
let wasm,frameImage,flags=0,paused=false,az=yaw0,pitch=pitch0,zoom=8.5;
const weatherNames=['Variabile','Pioggia','Nuvoloso','Sereno'];
const windNames=['Di valle','Inverso','Calma'];
let targetZoom=zoom,landscape=false;
let analog={x:0,y:0},delayed,prevTime=0,closeUp=0;
let width,height,ratio=1,counter=0,work=0,first=true,pendingResize=false;
const positions=[{},{}];
function toast(text){
  $('message').textContent=text;$('message').className='active';clearTimeout(delayed);
  delayed=setTimeout(()=>$('message').className='',2100);
}
function icon(id,name){$(id).querySelector('use').setAttribute('href','#'+name)}
function sample(){
  positions.forEach((p,i)=>{
    const j=4+6*i;
    p.x=wasm.readState(j);p.y=wasm.readState(j+1);p.z=wasm.readState(j+2);
    p.yaw=wasm.readState(j+3);p.stride=wasm.readState(j+4);
  });
}
function drawMap(){
  const el=$('plan'),g=el.getContext('2d');
  const coord=p=>[320+p.y*2.52,320-p.x*2.52];
  for(let x=-128;x<128;x++)for(let y=-128;y<128;y++){
    const d=wasm.bank(x,y);
    g.fillStyle=d<0?'#477576':d<2?'#e4be84':d>24?'#728058':'#adb273';
    g.fillRect(320+y*2.52,320-x*2.52,3.2,3.2);
  }
  g.fillStyle='#854023';
  for(let j=0;j<8;j++)g.fillRect(314+2.52*wasm.house(j,1),314-2.52*wasm.house(j,0),12,12);
  g.textAlign='center';g.fillStyle='#ffefd2';g.font='600 25px Georgia, serif';
  g.shadowColor='#20281e';g.shadowBlur=6;g.shadowOffsetY=2;
  for(let [x,y,text] of [[320,101,'Lago'],[475,190,'Borgo'],[247,320,'Guado'],[137,474,'Bosco'],[317,29,'N']])g.fillText(text,x,y);
  g.shadowBlur=0;g.shadowOffsetY=0;
  let id=wasm.readState(2);
  const gold=coord(positions[1-id]),self=coord(positions[id]);
  const angle=Math.atan2(gold[1]-self[1],gold[0]-self[0]);
  if(Math.hypot(gold[0]-self[0],gold[1]-self[1])<28){
    gold[0]=self[0]+28*Math.cos(angle);gold[1]=self[1]+28*Math.sin(angle);
  }
  g.beginPath();g.arc(...gold,10,0,TAU);g.fillStyle='#a54b24';g.strokeStyle='#ffedbd';g.lineWidth=3;g.fill();g.stroke();
  g.save();g.translate(...self);g.rotate(az);g.beginPath();g.moveTo(0,-20);g.lineTo(13,13);g.lineTo(0,7);g.lineTo(-13,13);g.closePath();g.strokeStyle='#26352d';g.lineWidth=4;g.fillStyle='#fff5d5';g.fill();g.stroke();g.restore();
}
function pause(map=false){
  if(paused){panel.close();return;}
  paused=true;release();audio.pause(true);
  $('instructions').hidden=map;$('atlas').hidden=!map;
  $('heading').textContent=map?'La valle':'Pausa';
  $('wait').textContent=wasm.readState(3)?'Fatti seguire':'Fai aspettare il compagno';
  if(map)drawMap();
  $('performance').textContent=width+' × '+height+(fps?' · '+fps+' fps':'');
  $('performance').title=workMs?'Tempo medio CPU per aggiornamento ≈ '+workMs+' ms':'';
  panel.showModal();
}
panel.addEventListener('close',()=>{prevTime=0;paused=false;audio.pause(document.hidden);canvas.focus({preventScroll:true})});
panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
function full(){
  const op=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
  if(!op)toast('Usa il menu del browser per lo schermo intero');
  op?.catch(()=>toast('Schermo intero non disponibile in questa finestra'));
}
document.addEventListener('fullscreenchange',()=>icon('expand',document.fullscreenElement?'shrink':'full'));
function visit(id,silent=false){
  if(!wasm||!views[id-1])return;
  const [yaw,elevation,distance,name]=views[id-1];
  release();flags=0;prevTime=0;
  wasm.preset(id);az=yaw;pitch=elevation;zoom=distance;closeUp=0;
  targetZoom=zoom;landscape=id===1;
  updateClimateUI();
  if(!silent)toast(name);
}
for(const [i,view] of views.entries()){
  const button=document.createElement('button');
  const digit=document.createElement('kbd');digit.textContent=i+1;
  button.append(digit,view[3]);
  button.onclick=()=>{visit(i+1);panel.close()};
  $('viste').append(button);
}
function updateClimateUI(){
  $('weather').querySelector('strong').textContent=weatherNames[wasm.readState(69)];
  $('wind').querySelector('strong').textContent=windNames[wasm.readState(70)];
  $('view').querySelector('strong').textContent=targetZoom>18?'Panorama':targetZoom<10?'Vicina':'Ampia';
}
function action(key){
  if(!wasm)return;
  if(/^Digit[1-4]$/.test(key)){visit(Number(key.at(-1)));if(paused)panel.close();return;}
  if(key==='KeyM'||key==='Escape'){document.body.classList.remove('quiet');pause(key==='KeyM');return;}
  if(paused&&!['KeyR','KeyQ','KeyN','KeyL','KeyV'].includes(key))return;
  switch(key){
    case 'KeyC':flags|=2;toast(wasm.readState(2)?'Viandante':'San Bernardo');break;
    case 'KeyE':flags|=8;audio.whistle();toast('Richiamo');break;
    case 'KeyQ':flags|=4;toast(wasm.readState(3)?'Ti segue':'Ti aspetta qui');break;
    case 'KeyG':
      if(wasm.readState(2)){toast('Torna al viandante per dare il via libera');break}
      flags|=16;toast(wasm.readState(53)?'Torna al fianco':'Esplorazione libera');break;
    case 'KeyP':
      if(wasm.readState(54)){flags|=32}
      else if(wasm.readState(2))toast('Torna al viandante per la carezza');
      else if(wasm.readState(6)<0||wasm.readState(12)<0)toast('Raggiungete la riva insieme');
      else toast('Avvicinati al San Bernardo');
      break;
    case 'KeyV':
      targetZoom=targetZoom<10?15:targetZoom<18?25:8.5;
      landscape=false;updateClimateUI();break;
    case 'KeyN':
      wasm.weather((wasm.readState(69)+1)%weatherNames.length);
      updateClimateUI();toast('Meteo · '+weatherNames[wasm.readState(69)]);break;
    case 'KeyL':
      wasm.breeze((wasm.readState(70)+1)%windNames.length);
      updateClimateUI();toast('Vento · '+windNames[wasm.readState(70)]);break;
    case 'KeyI':document.body.classList.toggle('quiet');break;
    case 'KeyR':visit(1);break;
    case 'KeyH':{
      const hour=wasm.readState(1);
      const options=[[6.45,'Alba'],[12.15,'Mezzogiorno'],[17.45,'Tramonto'],[22,'Notte']];
      const [h,label]=options.find(o=>o[0]>hour+.06)??options[0];
      wasm.setHour(h);toast(label);break;
    }
    case 'KeyB':{
      const on=audio.toggle();icon('audio',on?'sound':'mute');
      const label=on?'Disattiva audio':'Attiva audio';
      $('audio').title=label+' (B)';$('audio').setAttribute('aria-label',label);
      toast(on?'Suoni della valle attivi':'Audio disattivato');break;
    }
    case 'KeyF':full();break;
  }
}
const bindings={roam:'KeyG',roamTouch:'KeyG',pat:'KeyP',patTouch:'KeyP',audio:'KeyB',expand:'KeyF',carto:'KeyM',menu:'Escape',swap:'KeyC',call:'KeyE',hour:'KeyH',whistleBtn:'KeyE',pawBtn:'KeyC'};
for(const [id,key] of Object.entries(bindings))$(id).onclick=()=>action(key);
for(const [id,key] of [['weather','KeyN'],['wind','KeyL'],['view','KeyV']]){
  $(id).onclick=()=>{panel.close();action(key)};
}
$('reset').onclick=()=>{action('KeyR');panel.close()};
$('wait').onclick=()=>{action('KeyQ');panel.close()};
$('resume').onclick=$('dismiss').onclick=()=>panel.close();
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!wasm)return;
  if(paused){if(e.code==='KeyM')panel.close();else if(!e.repeat&&/^Digit[1-4]$/.test(e.code))action(e.code);return}
  if(e.code.startsWith('Arrow')||e.code==='Escape')e.preventDefault();
  if(!e.repeat)action(e.code);keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function release(){
  keys.clear();analog.x=analog.y=0;$('pad').firstElementChild.style.transform='';
  drag=null;stick=null;
}
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{release();prevTime=0;audio.pause(paused||document.hidden)});
let drag=null,stick=null;
canvas.addEventListener('pointerdown',e=>{
  if(drag||paused)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  az+=(e.clientX-drag.x)*.0053;
  pitch=clip(pitch-(e.clientY-drag.y)*.004,-.64,.06);
  drag.x=e.clientX;drag.y=e.clientY;
});
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();landscape=false;targetZoom=clip(targetZoom+e.deltaY*.008,4.7,25);updateClimateUI()};
canvas.oncontextmenu=e=>e.preventDefault();
const pad=$('pad');
function joy(e){
  if(stick!==e.pointerId)return;
  const r=pad.getBoundingClientRect();
  let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const m=Math.max(1,Math.hypot(x,y)/38);x/=m;y/=m;
  analog.x=x/38;analog.y=-y/38;
  pad.firstElementChild.style.transform='translate('+x+'px,'+y+'px)';
}
pad.onpointerdown=e=>{stick=e.pointerId;pad.setPointerCapture(stick);joy(e)};
pad.onpointermove=joy;
pad.onlostpointercapture=()=>{stick=null;analog.x=analog.y=0;pad.firstElementChild.style.transform=''};
function resize(){
  const area=innerWidth*innerHeight;
  const factor=Math.min(devicePixelRatio||1,Math.sqrt((renderGPU?1980000:1160000)/area),1920/innerWidth,1728/innerHeight)*ratio;
  width=canvas.width=Math.max(1,Math.floor(innerWidth*factor));
  height=canvas.height=Math.max(1,Math.floor(innerHeight*factor));
  if(renderGPU){overlay.width=width;overlay.height=height}
  frameImage=null;
}
window.addEventListener('resize',()=>{pendingResize=true});
const actions=['','Esplora','Annusa','Aspetta','Torna al richiamo','Si scrolla','Carezza','Nuota'];
let lastDogUI='';
function dogHud(){
  const dogControl=wasm.readState(2),mode=wasm.readState(52);
  const free=wasm.readState(53),canPet=wasm.readState(54);
  const dist=Math.hypot(positions[1].x-positions[0].x,positions[1].y-positions[0].y);
  const metres=dist>5?Math.round(dist):0;
  const code=[dogControl,mode,free,canPet,metres].join('/');
  if(code===lastDogUI)return;
  lastDogUI=code;
  const other=dogControl?'Viandante':'San Bernardo';
  let status=actions[mode];
  if(dogControl&&(mode===3||mode===4))status=other+' · '+status;
  else if(dogControl&&!status)status='San Bernardo';
  if(metres)status=(status||other)+' · '+metres+' m';
  $('companion').hidden=!status;
  $('companion').querySelector('span').textContent=status;
  $('roam').hidden=$('roamTouch').hidden=!!dogControl;
  $('roam').title=free?'Fai tornare il cane al tuo fianco':'Lascia esplorare il cane';
  $('roam').querySelector('span').textContent=$('roamTouch').textContent=free?'Al fianco':'Esplora';
  $('pat').hidden=$('patTouch').hidden=!canPet;
}
function hud(){
  dogHud();
  const h=wasm.readState(1),p=positions[wasm.readState(2)];
  const label=p.x>30&&p.x<74&&p.y>13&&p.y<38?'Borgo di rame':p.x>58&&Math.abs(p.y)<40?'Lago di luce':Math.abs(p.y)>32?'Il bosco':wasm.bank(p.x,p.y)<1?'Il fiume':Math.hypot(p.x,p.y)<24?'Il guado':'La radura';
  if($('place').textContent!==label)$('place').textContent=label;
  const stamp=String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h*60+1e-5)%60).padStart(2,'0');
  if($('hour').querySelector('time').textContent!==stamp){
    $('hour').querySelector('time').textContent=stamp;icon('hour',h>=6&&h<18.4?'sun':'night');
  }
}
function tick(now){
  if(!paused&&!document.hidden){
    const start=performance.now();
    if(pendingResize){resize();pendingResize=false;}
    const dt=prevTime?clip((now-prevTime)/1000,0,.25):0;
    if(!prevTime){lastBatch=now;work=counter=0;}
    prevTime=now;
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    az+=dt*1.77*axis('ArrowRight','ArrowLeft');pitch=clip(pitch+dt*.75*axis('ArrowUp','ArrowDown'),-.64,.06);
    const fwd=axis('KeyW','KeyS')+analog.y,side=axis('KeyD','KeyA')+analog.x;
    const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(analog.x,analog.y)>.87;
    const x=Math.cos(az)*fwd-Math.sin(az)*side,y=Math.sin(az)*fwd+Math.cos(az)*side;
    wasm.step(x,y,flags|Number(sprint),dt,keys.has('KeyT')?180:1);flags=0;
    sample();audio.update(wasm,positions,wasm.readState(2),az);
    if(landscape&&(Math.hypot(fwd,side)>.045||wasm.readState(52)===6)){
      targetZoom=8.5;landscape=false;updateClimateUI();
    }
    zoom+=(targetZoom-zoom)*(1-Math.exp(-dt*2.7));
    const framing=innerWidth<innerHeight?Math.min(1.37,Math.sqrt(.83*innerHeight/innerWidth)):1;
    const pet=wasm.readState(52)===6;
    closeUp+=((pet?1:0)-closeUp)*(1-Math.exp(-dt*3.1));
    const distance=Math.min(25,(zoom+(Math.min(zoom,4.35)-zoom)*closeUp)*Math.max(1,framing));
    const tilt=pitch+(-.235-pitch)*closeUp;
    if(renderGPU){
      try{renderGPU(width,height,az,tilt,distance,dt)}
      catch(e){fallback(e);resize()}
    }
    if(!renderGPU){
      const ptr=wasm.frame(width,height,az,tilt,distance,dt);
      if(!ptr)throw Error('Dimensione non valida');
      if(!frameImage)frameImage=new ImageData(new Uint8ClampedArray(wasm.memory.buffer,ptr,width*height*4),width,height);
      ctx.putImageData(frameImage,0,0);
    }
    hud();
    if(first){first=false;$('loading').className='ready';$('loading').setAttribute('aria-hidden','true');}
    if(!counter)lastBatch=now;
    work+=performance.now()-start;
    counter++;
    if(counter>=25||(counter>=4&&now-lastBatch>=500)){
      fps=Math.round(1000*(counter-1)/Math.max(1,now-lastBatch));
      workMs=Math.round(work/counter);
      if((workMs>(renderGPU?36:29)||(renderGPU&&fps<26))&&ratio>.58){ratio*=.86;pendingResize=true}
      else if(work/counter<14&&fps>49&&ratio<.99){ratio=Math.min(1,ratio*1.08);pendingResize=true}
      work=counter=0;
    }
  }
  requestAnimationFrame(tick);
}
async function start(){
  const file=await fetch('./ford.wasm');
  if(!file.ok)throw Error('Modulo non disponibile');
  wasm=(await WebAssembly.instantiate(await file.arrayBuffer())).instance.exports;
  wasm._initialize();wasm.reset();wasm.prepare();
  paintTrees(wasm);
  try{
    const cpu=query.get('renderer')==='cpu';
    const options={alpha:false,antialias:false,depth:false};
    const gl=cpu?null:(overlay.getContext('webgl2',{...options,powerPreference:'high-performance'})
      ||overlay.getContext('webgl2',options));
    if(gl){
      const {createRenderer}=await import('./gpu.js');
      renderGPU=createRenderer(gl,wasm);
      overlay.hidden=false;
      describeGL(gl);
    }else fallback(cpu?'Modalità CPU richiesta dal parametro renderer=cpu.':'Il browser non ha fornito un contesto WebGL 2.');
  }catch(e){fallback(e)}
  const view=Number(query.get('vista'));
  visit(Number.isInteger(view)&&views[view-1]?view:1,true);
  const paper=document.createElement('canvas');paper.width=paper.height=196;
  const p=paper.getContext('2d'),image=p.createImageData(196,196);
  for(let i=0;i<image.data.length;i+=4){
    image.data[i]=image.data[i+1]=image.data[i+2]=Math.random()*255;image.data[i+3]=255;
  }
  p.putImageData(image,0,0);$('grain').style.backgroundImage='url('+paper.toDataURL()+')';
  resize();tick(performance.now());
}
start().catch(e=>{
  console.error(e);
  $('loading').querySelector('p').textContent='Non riesco a caricare la valle. Riapri il link in un browser con WebAssembly attivo.';
});
