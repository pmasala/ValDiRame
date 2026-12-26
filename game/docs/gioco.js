import {beginVillage,readPart,villageStream} from './quartieri62.js';
import {releaseCrowns} from './chiome.js';
import {pacedQuality as adaptiveQuality} from './lod.js?v=23';
import {openGL,identifyGL,resolution} from './grafica.js';
import {houses as existing} from './case.js';
import {lodges} from './libro.js';
const houses=existing.concat(lodges);
import {views} from './viste.js?v=28';
import {loadVillage,fetchVillage} from './paese.js?v=28';
import {softwarePlants} from './corolle.js?v=32';
import {paintTrees,fetchTrees} from './botany.js?v=32';
import {soundscape} from './suoni.js?v=57a';

import {software} from './interni-cpu.js?v=23';
import {stops,arrive} from './visita.js?v=28';
import {kennel} from './cani.js?v=44';
import {racconto} from './racconto.js?v=57a';
import {drawAtlas} from './atlante.js?v=57';
let dogs,story;
const $=id=>document.getElementById(id);
const canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false});
const overlay=$('gpu');
const query=new URLSearchParams(location.search);
const useSurvey=query.has('conca');
let survey=null,finder=null;
const reunion=query.get('insieme')==='1'||(!query.has('vista')&&!query.has('cani')&&!query.has('pendici')&&!query.has('zampa')&&!query.has('interno')&&!query.has('macro')&&!query.has('insieme')&&!query.has('panorama'));
import {regia,riverTilt} from './regia.js?v=44';
import {framing} from './visuale.js?v=54';
const rig=regia(), shot=framing(), calm=matchMedia('(prefers-reduced-motion: reduce)');
function adjust(y,p,d){
 if(y||p){rig.manual();wasm.manualLens(1);az+=y}
 if(!p&&d===undefined)return;
 if(wasm.room(wasm.readState(2))>=2){
   pitch=clip(pitch+p,-1.45,.74);
   return;
 }
 shot.adjust(p,d,pitch,targetZoom);
 lowView=false;
 if(landscape){zoom=targetZoom=6.5;landscape=false}
 updateClimateUI();
}
function chooseShot(mode){
 lowView=false;
 if(landscape){zoom=targetZoom=6.5;landscape=false}
 shot.choose(mode);updateClimateUI();
 if(mode!=='auto'&&wasm.room(wasm.readState(2))>=2)toast('La visuale si aprirà all’aperto');
}
function shotDistance(){return shot.kind==='auto'?clip(targetZoom,4.7,14):shot.distance}

let monitorLOD;
let touch,diagnostics,toy=0;
let padMask=0,bearing=null;
function readPad(){try{return navigator.getGamepads?.()?.[0]}catch{return null}}
let renderCPU=null,renderGPU=null,fps=0,lastBatch=0,workMs=0;
function fallback(reason){
  if(wasm&&villageStream(wasm)){
    villageStream(wasm).stop();
    loadVillage(wasm).catch(()=>console.warn('Il borgo resta in dettaglio base'));
  }
  renderGPU?.closePages?.();
  if(wasm&&survey){
    const ptr=wasm.northAtlas();
    new Uint8Array(wasm.memory.buffer,ptr,survey.pixels.length).set(survey.pixels);
  }
  if(wasm){wasm.flatPlants();softwarePlants(wasm);renderCPU??=software(wasm)}
  if(reason)console.warn('Val di Rame · modalità software',reason);
  diagnostics?.connect(null,'CPU');
  overlay.hidden=true;renderGPU=null;frameImage=null;
  $('renderer').textContent='CPU · WebAssembly';
  $('device').textContent=typeof reason==='string'?reason:'Errore del renderer WebGL 2. Dettagli nella console.';
}
overlay.addEventListener('webglcontextlost',()=>{
  fallback('Contesto WebGL 2 perso. Ricarica la pagina per riprovare.');pendingResize=true;
});
function describeGL(gl){
  const {renderer,software}=identifyGL(gl);
  diagnostics?.connect(gl,software?'WebGL software':'WebGL 2');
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
let lowView=false,lensBlend=0;
let targetZoom=zoom,landscape=false;
let delayed,prevTime=0,closeUp=0;
let width,height,ratio=1,counter=0,work=0,first=true,pendingResize=false;
// Full native resolution within the renderer's pixel budget is an explicit
// choice. Do not silently drop it on a slow frame or persist a URL override.
let quality=query.get('qualita');
if(!quality)try{quality=localStorage.getItem('rame.risoluzione')}catch{}
let fixed=quality==='alta';
const qualityButton=$('quality');
function qualityLabel(){
  qualityButton.setAttribute('aria-pressed',String(fixed));
  qualityButton.querySelector('strong').textContent=fixed?'Alta fissa':'Automatica';
}
qualityLabel();
qualityButton.onclick=()=>{
  fixed=!fixed;ratio=1;adaptive.reset(1);pendingResize=true;work=counter=0;qualityLabel();
  const next=resolution(innerWidth,innerHeight,devicePixelRatio,!!renderGPU,1);
  $('performance').textContent=(fixed?'Alta · ':'Fino a ')+next.join(' × ');
  try{localStorage.setItem('rame.risoluzione',fixed?'alta':'auto')}catch{}
};
const positions=[{},{}];
function toast(text){
  touch?.tell(text);
  $('message').textContent=text;$('message').className='active';clearTimeout(delayed);
  delayed=setTimeout(()=>$('message').className='',2100);
}
function sample(){
  positions.forEach((p,i)=>{
    const j=4+6*i;
    p.x=wasm.readState(j);p.y=wasm.readState(j+1);p.z=wasm.readState(j+2);
    p.yaw=wasm.readState(j+3);p.stride=wasm.readState(j+4);
  });
}
const climbs=[
  [72,1.2,.22,8.5,'Prato dei cirmoli',105,267],
  [73,-.95,-.15,8.5,'Forcella',-221,83],
  [74,3.54,-.407,8.5,'Cima innevata',397,35],
  [75,3.361,-.043,6.7,'Croda rosa',238,193],
  [76,4.908,-.043,6.7,'Cengia bianca',-110,286],
  [77,.063,-.043,6.7,'Gola azzurra',126,-295]
];
let whole=true;
function drawMap(){
  story.flush();
  drawAtlas($('plan'),wasm,story.atlas,az,whole);
  $('mapScale').textContent=whole?'Qui intorno':'Tutto il viaggio';
  $('mapMode').textContent=story.active?'Esplora da qui':story.done?'Torna all’epilogo':'Riprendi la storia';
  $('mapNote').textContent=story.atlas.names.length<=1?'Camminando, lasci una traccia color rame. I luoghi prendono nome quando li raggiungi.':'La freccia sei tu. La traccia color rame ricorda la strada che hai fatto.';
}
$('mapScale').onclick=()=>{whole=!whole;drawMap()};
$('mapMode').onclick=()=>{panel.close();story.explore()};
function updateRoomStatus(){
  const engine=renderGPU||renderCPU;
  const here=houses[wasm.readState(84)];
  $('roomState').textContent=here?.id>=9?here.name:engine?.status()||'';
  const story=wasm.room(wasm.readState(2))>=2&&engine?.story();
  const box=$('roomStory');
  box.hidden=!story;
  if(story){
    box.querySelector('strong').textContent=story.name;
    box.querySelector('p').textContent=story.text;
  }
}
function pause(map=false,settings=false){
  if(touch&&!map&&!paused&&!settings){touch.menu();return}
  if(paused){panel.close();return;}
  paused=true;renderGPU?.resetHistory?.();release();audio.pause(true);
  $('instructions').hidden=map;$('atlas').hidden=!map;
  $('resume').textContent=map?'Chiudi la mappa':'Riprendi';
  $('heading').textContent=map?'La nostra strada':'Pausa';
  for(const id of ['viste','soglie','flowerView','reset'])$(id).hidden=!story?.done||story.active;
  $('wait').textContent=wasm.readState(3)?'Fatti seguire':'Fai aspettare il compagno';
  if(map)drawMap();
  $('performance').textContent=width+' × '+height+(fps?' · '+fps+' fps':'');
  $('performance').title=workMs?'Tempo medio CPU per aggiornamento ≈ '+workMs+' ms':'';
  updateRoomStatus();
  panel.showModal();
}
panel.addEventListener('close',()=>{prevTime=0;paused=false;audio.pause(document.hidden||!!story?.silence);canvas.focus({preventScroll:true})});
panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
function full(){
  const op=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
  if(!op)toast('Usa il menu del browser per lo schermo intero');
  op?.catch(()=>toast('Schermo intero non disponibile in questa finestra'));
}
function climbTo(i,silent=false){
  story?.leave();
  const [id,yaw,elevation,distance,name]=climbs[i];
  touch?.reset();release();flags=prevTime=0;
  lowView=landscape=false;closeUp=lensBlend=0;
  const narrow=id>=75&&innerWidth<innerHeight;
  wasm.preset(id);az=yaw;pitch=elevation-(narrow?.065:0);zoom=targetZoom=narrow?8.85:distance;
  updateClimateUI();if(!silent)toast(name);
}
function together(){
  story?.leave();
  touch?.reset();release();flags=0;prevTime=0;
  dogs.trio();wasm.preset(78);
  lowView=landscape=false;closeUp=lensBlend=0;wasm.lens(0);
  az=3.24;pitch=-.105;zoom=targetZoom=innerWidth<innerHeight?4.7:Math.max(3.43,innerWidth/innerHeight*1.94);
  updateClimateUI();
}
// The actors stay in the village. Each shot uses the active 3D world,
 // weather and animation clock, and exits to the same group pose.
const portraits=document.createElement('nav');
portraits.id='portraits';portraits.hidden=true;
portraits.setAttribute('aria-label','Primi piani al Borgo Alto');
document.body.append(portraits);
let subject=0;
function selectSubject(id){
  subject=id;
  wasm.closeUp(id);
  portraits.hidden=!id;
  document.body.classList.toggle('quiet',!!id);
  Array.from(portraits.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===id-1)));
  if(!id)release();
}
function faces(){
  together();selectSubject(3);
}
['Elio','Alba','Mirtilla','Gioca'].forEach((name,i)=>{
  const button=document.createElement('button');
  button.textContent=name;button.onclick=()=>selectSubject((i+1)%4);
  portraits.append(button);
});
window.addEventListener('keydown',e=>{
  if(!subject||e.code==='Tab')return;
  if(e.target.closest?.('#portraits')&&['Enter','Space'].includes(e.code))return;
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
    selectSubject((subject+(e.code==='ArrowRight'?0:1))%3+1);
  }else selectSubject(0);
  e.preventDefault();e.stopImmediatePropagation();
},true);
canvas.addEventListener('pointerdown',e=>{
  if(subject){selectSubject(0);e.preventDefault();e.stopImmediatePropagation()}
},true);
const northStops={
  balcone:[82,1.77,.04,7.8],
  sentiero:[79,1.98,.32,9],
  ghiaione:[80,1.97,.24,8],
  cima:[81,4.25,-.28,7],
  borgo:[78,1.75,.091,6.6]
};
function valley(north){
  const u=new URL(location.href);
  u.search='?insieme=1';
  if(north)u.searchParams.set('conca','1');
  location.assign(u.href);
}
function depart(place){
  if(renderGPU)renderGPU.survey=null;
  if(place==='originale')return valley(false);
  if(place!=='riprendi'){
    const [id,yaw,elevation,distance]=northStops[place]||northStops.balcone;
    together();wasm.preset(id);wasm.setHour(12.4);
    az=yaw;pitch=elevation;zoom=targetZoom=distance;
    updateClimateUI();
  }
  release();flags=prevTime=0;paused=false;pendingResize=true;
  audio.pause(document.hidden||!!story?.silence);canvas.focus({preventScroll:true});
}
function panorama(){
  story?.leave();
  if(!useSurvey)return valley(true);
  if(!finder)return;
  if(subject)selectSubject(0);
  release();flags=prevTime=0;audio.pause(true);
  finder.show(!first);pendingResize=true;
}
const homeNorth=document.createElement('button');
homeNorth.textContent='La conca · Panorama';
homeNorth.onclick=()=>{panel.close();panorama()};
$('viste').append(homeNorth);
if(useSurvey){
  const originalValley=document.createElement('button');
  originalValley.textContent='Valle originale';
  originalValley.onclick=()=>valley(false);
  $('viste').append(originalValley);
}
const homeTrio=document.createElement('button');
homeTrio.textContent='Elio, Alba e Mirtilla';
homeTrio.onclick=()=>{together();panel.close()};
const homeFaces=document.createElement('button');
homeFaces.textContent='Primi piani al Borgo Alto';
homeFaces.onclick=()=>{panel.close();faces()};
$('viste').append(homeTrio,homeFaces);
function visit(id,silent=false){
  story?.leave();
  if(!wasm||!views[id-1])return;
  touch?.reset();
  const [yaw,elevation,distance,name]=views[id-1];
  release();flags=0;prevTime=0;
  lowView=false;lensBlend=0;
  wasm.preset(id);az=yaw;pitch=elevation;zoom=distance;closeUp=0;
  if((id===2||id===10)){pitch=-.35;zoom=6.9}
  targetZoom=zoom;landscape=id===1||id===5;
  updateClimateUI();
  if(!silent)toast(name);
}
for(const [i,view] of views.entries()){
  const button=document.createElement('button');
  const digit=document.createElement('kbd');digit.textContent=i<10?(i+1)%10:i===10?'J':i>=18?String(i+1):String(houses[i-11].id).padStart(2,'0');
  if(i===10){const label=document.createElement('h3');label.textContent='Borgo alto · Le sette case';$('viste').append(label);}
  if(i===18){const label=document.createElement('h3');label.textContent='In cerca di Alba · I luoghi';$('viste').append(label)}
  button.append(digit,view[3]);
  button.onclick=()=>{visit(i+1);panel.close()};
  $('viste').append(button);
}
const summitLabel=document.createElement('h3');summitLabel.textContent='I valichi';
$('viste').append(summitLabel);
for(const [i,view] of climbs.entries()){
  const b=document.createElement('button');b.textContent=view[4];
  b.onclick=()=>{climbTo(i);panel.close()};$('viste').append(b);
}
function inside(id,silent=false){
  story?.leave();
  const h=stops[id-1];
  if(!wasm||!h)return;
  touch?.reset();release();flags=prevTime=0;
  lowView=landscape=false;closeUp=lensBlend=0;
  [az,pitch]=arrive(wasm,id,innerWidth/innerHeight);zoom=targetZoom=5.6;
  updateClimateUI();
  if(!silent)toast(h.name);
  return Promise.resolve((renderGPU||renderCPU).detail()).then(()=>{
    if(panel.open)updateRoomStatus();
  });
}
for(const {id,name} of stops){
  const button=document.createElement('button'),photo=new Image(),label=document.createElement('span');
  photo.loading='lazy';photo.src='./luoghi/casa'+id+'.jpg';photo.alt='';
  label.textContent=name;button.append(photo,label);
  button.onclick=()=>{inside(id);panel.close()};
  $('interni').append(button);
}
function updateClimateUI(){
  $('weather').querySelector('strong').textContent=weatherNames[wasm.readState(69)];
  $('lens').querySelector('strong').textContent=lowView?'Tra gli steli':'Normale';
  $('wind').querySelector('strong').textContent=windNames[wasm.readState(70)];
  $('view').querySelector('strong').textContent=targetZoom>18&&shot.kind==='auto'?'Panorama':shotDistance()<9?'Vicina':'Ampia';
}
function corollas(silent=false){
  visit(10,true);
  wasm.setHour(12.2);az=-.465;pitch=-.123;
  zoom=targetZoom=4.89;
  lowView=true;lensBlend=1;wasm.lens(1);updateClimateUI();
  if(!silent)toast('Tra le aquilegie');
}
$('flowerView').onclick=()=>{corollas();panel.close()};
function action(key){
  if(story?.active&&['KeyC','KeyG','KeyP','KeyE','KeyY','KeyQ','Space'].includes(key)&&(story.film||story.vehicle||story.chapter===9||story.silence))return;
  if(story?.active&&key==='Enter'&&!paused){story.primary();return}
  if(story?.active&&(['KeyK','KeyJ','KeyR','KeyO'].includes(key)||/^Digit/.test(key))){toast('Pausa · Esplora da qui');return}
  if(!dogs||$('kennel').open||touch?.opened())return;
  if(/^Digit[0-9]$/.test(key)){visit(Number(key.at(-1))||10);if(paused)panel.close();return;}
  if(key==='KeyO'){corollas();if(paused)panel.close();return;}
  if(key==='KeyJ'){visit(11);if(paused)panel.close();return;}
  if(key==='KeyM'||key==='Escape'){document.body.classList.remove('quiet');pause(key==='KeyM');return;}
  if(paused&&!['KeyR','KeyQ','KeyN','KeyL','KeyV','KeyZ'].includes(key))return;
  switch(key){
    case 'PageUp':chooseShot('alto');break;
    case 'PageDown':chooseShot('cielo');break;
    case 'Home':touch.reframe();break;
    case 'KeyK':dogs.show();break;
    case 'KeyY':
      if(wasm.readState(88)||wasm.readState(52)===6||wasm.readState(52)===5){toast('Un momento, sta ancora giocando');break}
      if(wasm.readState(12)<=.01){toast('Prova sulla riva');break}
      if(wasm.readState(96)>0)break;
      release();flags=64;lowView=false;landscape=false;targetZoom=wasm.readState(2)?5.6:6.5;updateClimateUI();
      break;
    case 'KeyU':{
      if(!wasm.readState(88))toy=(toy+1)%4;
      break;
    }
    case 'Space':{
      if(wasm.readState(88)){wasm.stopPlay();break}
      const ok=wasm.throwToy(toy,az);
      if(ok<0&&touch){touch.retry(ok);break}
      if(ok<0){toast(ok===-1?'Avvicinatevi per giocare':'Cerca un prato libero e asciutto');break}
      if(ok===1){
        release();flags=0;lowView=false;landscape=false;targetZoom=wasm.readState(2)?5.6:6.5;
        updateClimateUI();
      }
      break;
    }
    case 'KeyX':{
      const k=wasm.interact();
      if(k<0)toast('Libera la soglia per chiudere');
      if(!k)toast(wasm.readState(2)?'Passa a Elio con C':'Avvicinati a una porta o finestra');
      break;
    }
    case 'KeyC':flags|=2;toast(wasm.readState(2)?'Elio':dogs.name);break;
    case 'KeyE':flags|=8;audio.whistle();toast('Richiamo');break;
    case 'KeyQ':flags|=4;toast(wasm.readState(3)?'Ti segue':'Ti aspetta qui');break;
    case 'KeyG':
      if(wasm.readState(2)){toast('Torna a Elio per dare il via libera');break}
      flags|=16;toast(wasm.readState(53)?'Torna al fianco':'Esplorazione libera');break;
    case 'KeyP':
      if(wasm.readState(54)){flags|=32}
      else if(wasm.readState(2))toast('Torna a Elio per la carezza');
      else if(wasm.readState(6)<0||wasm.readState(12)<0)toast('Raggiungete la riva insieme');
      else toast('Avvicinati a '+dogs.name);
      break;
    case 'KeyZ':
      lowView=!lowView;updateClimateUI();toast(lowView?'Tra gli steli':'Visuale normale');break;
    case 'KeyV':
      lowView=false;
      adjust(0,0,shotDistance()<9?10:shotDistance()<13?14:6.5);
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
    case 'KeyB':audio.toggle();break;
    case 'KeyF':full();break;
  }
}
for(const [id,key] of [['weather','KeyN'],['wind','KeyL'],['view','KeyV'],['lens','KeyZ']]){
  $(id).onclick=()=>{panel.close();action(key)};
}
$('reset').onclick=()=>{action('KeyR');panel.close()};
$('wait').onclick=()=>{action('KeyQ');panel.close()};
$('resume').onclick=$('dismiss').onclick=()=>panel.close();
window.addEventListener('keydown',e=>{
  if(e.target.type==='range'||e.ctrlKey||e.altKey||e.metaKey||!dogs||$('kennel').open||touch?.opened())return;
  if(paused){if(e.code==='KeyM')panel.close();else if(!e.repeat&&(/^Digit[0-9]$/.test(e.code)||e.code==='KeyJ'||e.code==='KeyO'))action(e.code);return}
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.id!=='launch')return;
  if(e.code==='PageUp'||e.code==='PageDown'||e.code.startsWith('Arrow')||e.code==='Escape'||e.code==='Space')e.preventDefault();
  if(e.code==='Enter'&&e.target.tagName==='BUTTON')return;
  if(!e.repeat)action(e.code);keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function release(){
  touch?.cancel();
  keys.clear();bearing=null;padMask=0;
}
window.addEventListener('blur',release);
window.addEventListener('pagehide',()=>story?.flush());
document.addEventListener('visibilitychange',()=>{if(document.hidden)story?.flush();renderGPU?.resetHistory?.();release();prevTime=0;audio.pause(paused||document.hidden||!!story?.silence)});
canvas.onwheel=e=>{
  if(paused)return;
  e.preventDefault();if(!story?.film&&!story?.vehicle)adjust(0,0,shotDistance()+e.deltaY*(e.deltaMode===1?.26:.009))
};
const adaptive=adaptiveQuality();
let holdUntil=0,previousAngle,previousTilt,stillSince=0;
function resize(){
  [width,height]=resolution(innerWidth,innerHeight,devicePixelRatio,!!renderGPU,ratio);
  // Keep the input canvas lightweight when WebGL owns the image.
  if(renderGPU){
    renderGPU.lodHeight=resolution(innerWidth,innerHeight,devicePixelRatio,true,1)[1];
    if(overlay.width!==width)overlay.width=width;
    if(overlay.height!==height)overlay.height=height;
  }else{
    canvas.width=width;canvas.height=height;
  }
  frameImage=null;
}
window.addEventListener('resize',()=>{pendingResize=true});
function tick(now){
  if(finder?.active&&!document.hidden){
    const force=pendingResize;
    if(force){resize();pendingResize=false}
    const cam=finder.update(now,width,height,force);
    if(cam){
      try{
        if(renderGPU){
          renderGPU.survey=cam;
          renderGPU(width,height,az,pitch,zoom,0);
        }else{
          const ptr=wasm.northView(width,height,cam.x,cam.y,cam.zoom,cam.slide||0,cam.advance||0,cam.rise||0,+!!cam.whole);
          if(!ptr)throw Error('Dimensione panorama');
          if(!frameImage||frameImage.data.buffer!==wasm.memory.buffer)frameImage=new ImageData(new Uint8ClampedArray(wasm.memory.buffer,ptr,width*height*4),width,height);
          ctx.putImageData(frameImage,0,0);
        }
        first=false;$('loading').className='ready';$('loading').setAttribute('aria-hidden','true');
      }catch(e){
        if(renderGPU){fallback(e);pendingResize=true}
        else{console.warn(e);finder.end('balcone')}
      }
    }
    requestAnimationFrame(tick);return;
  }
  if(!paused&&!document.hidden){
    const start=performance.now();
    if(pendingResize){resize();pendingResize=false;}
    diagnostics?.begin(now,!!prevTime);
    const dt=prevTime?clip((now-prevTime)/1000,0,.25):0;
    if(!prevTime){lastBatch=now;work=counter=0;}
    prevTime=now;
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const pad=readPad(),stick=i=>Math.abs(pad?.axes[i]||0)>.19?pad.axes[i]:0;
    const mask=pad?.buttons.reduce((m,b,i)=>m|(b.pressed?1<<i:0),0)||0;
    for(const [i,key] of ['KeyX','KeyE','KeyC','KeyP','KeyQ','KeyG','Space','', 'KeyM','Escape','KeyR','Home'].entries())
      if(key&&(mask&~padMask)&(1<<i)){if(!i&&story.active)story.primary();else action(key)}
    padMask=mask;if(paused){requestAnimationFrame(tick);return}
    const dx=axis('ArrowRight','ArrowLeft')+stick(2),dy=axis('ArrowUp','ArrowDown')-stick(3);
    if(dx||dy)adjust(dt*1.77*dx,dt*.96*dy);
    let fwd=axis('KeyW','KeyS')-stick(1),side=axis('KeyD','KeyA')+stick(0);
    const sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight')||!!(mask&128);
    let intent=null;
    if(fwd||side){
      bearing??=az;touch.cancel();
      let yaw=bearing+Math.atan2(side,fwd);
      intent=[Math.cos(yaw),Math.sin(yaw),sprinting];
    }else bearing=null;
    if(flags&~8)touch.cancel();
    let left=dt;
    while(!story.posing&&!story.vehicle&&!story.film&&left>.055){
      const v=touch.step(.05,intent)||[0,0,false];
      wasm.step(v[0],v[1],flags|Number(v[2]),.05,touch.fast()?180:1);flags=0;left-=.05;
    }
    let [x,y,sprint]=touch.step(left,intent)||[0,0,false];
    const [lateral,brake]=touch.axes();
    if(story.posing||story.vehicle||story.film&&story.chapter!==1){x=y=0;sprint=false;flags=0}

    const [sx,sy]=[side||lateral,-fwd||brake];
    story.step(dt,x,y,sx,sy);
    fwd=Math.hypot(x,y);
    wasm.step(x,y,flags|Number(sprint),left,keys.has('KeyT')||touch?.fast()?180:1);flags=0;
    sample();audio.pause(document.hidden||story.silence);audio.update(wasm,positions,wasm.readState(2),az);
    if(landscape&&(Math.hypot(fwd,side)>.045||wasm.readState(52)===6)){
      targetZoom=8.5;landscape=false;updateClimateUI();
    }
    zoom+=(targetZoom-zoom)*(1-Math.exp(-dt*2.7));
    const framing=innerWidth<innerHeight?Math.min(1.37,Math.sqrt(.83*innerHeight/innerWidth)):1;
    const pet=wasm.readState(52)===6;
    closeUp+=((pet?1:0)-closeUp)*(1-Math.exp(-dt*3.1));
    // The portrait pull-back would push a ground-level lens through the next flower bed.
    // Avoid pulling the portrait lens behind the slope or under the pier.
    // Fade back into the regular distance on the way home.
    const leader=positions[wasm.readState(2)];
    const valley=clip((101-Math.hypot(leader.x,leader.y))/12,0,1);
    const extra=(Math.max(1,framing)-1)*(1-lensBlend)*valley*valley*(3-2*valley);
    const distance=Math.min(25,(zoom+(Math.min(zoom,4.35)-zoom)*closeUp)*(1+extra));
    const tilt=pitch+(-.235-pitch)*closeUp;
    lensBlend+=((lowView?1:0)-lensBlend)*(1-Math.exp(-dt*5.2));
    wasm.lens(lensBlend);shot.tick(wasm,dt,calm.matches);
    const indoors=!renderGPU&&wasm.room(wasm.readState(2))>=2;
    if(!renderGPU&&(fwd||side||Math.abs(az-previousAngle)>.001||Math.abs(tilt-previousTilt)>.001||Math.abs(targetZoom-zoom)>.025))holdUntil=now+420;
    previousAngle=az;previousTilt=tilt;
    const moving=!renderGPU&&now<holdUntil;
    if(moving||!indoors)stillSince=now;
    const next=(fixed||subject)?1:adaptive.next(ratio,now,moving,indoors&&!moving&&now-stillSince>550);
    if(next!==ratio){ratio=next;resize()}
    if(renderGPU){
      try{renderGPU(width,height,az,tilt,distance,dt,diagnostics?.stage)}
      catch(e){fallback(e);resize()}
    }
    if(!renderGPU){
      const ptr=renderCPU.frame(width,height,az,tilt,distance,dt);
      if(!ptr)throw Error('Dimensione non valida');
      if(!frameImage||frameImage.data.buffer!==wasm.memory.buffer)frameImage=new ImageData(new Uint8ClampedArray(wasm.memory.buffer,ptr,width*height*4),width,height);
      ctx.putImageData(frameImage,0,0);
    }
    touch.update(width,height);
    if(first){first=false;$('loading').className='ready';$('loading').setAttribute('aria-hidden','true');}
    if(!counter)lastBatch=now;
    monitorLOD?.(now,renderGPU,fps);
    diagnostics?.end(now,start,width,height,renderGPU?.pages,renderGPU?.surfacePower,renderGPU?.resident?.hills?.multi);
    work+=performance.now()-start;
    counter++;
    if(counter>=25||(counter>=4&&now-lastBatch>=500)){
      fps=Math.round(1000*(counter-1)/Math.max(1,now-lastBatch));
      workMs=Math.round(work/counter);
      if(!fixed){
        adaptive.sample(workMs,fps,!!renderGPU);
        renderGPU?.cost?.sample(workMs,fps);
      }else renderGPU?.cost?.reset();
      work=counter=0;
    }
  }
  requestAnimationFrame(tick);
}
async function engine(){
  const file=await fetch('./ford.wasm?v=65');
  if(!file.ok)throw Error('Modulo non disponibile');
  const streaming=WebAssembly.instantiateStreaming&&/^application\/wasm/i.test(file.headers.get('Content-Type')||'');
  const {instance}=streaming?await WebAssembly.instantiateStreaming(file):await WebAssembly.instantiate(await file.arrayBuffer());
  const w=instance.exports;
  w._initialize();w.reset();
  if(useSurvey)survey=await (await import('./conca.js?v=44')).north(w);
  w.prepare();
  return w;
}
async function start(){
  if(query.get('fps')==='1'){
    try{diagnostics=(await import('./fluidita.js?v=65')).meter(query.get('profilo')==='1')}
    catch(e){console.warn('Contatore FPS non disponibile',e)}
  }
  if(query.get('lod')==='1')try{monitorLOD=(await import('./controllo62.js')).monitor()}catch(e){console.warn(e)}
  const cpu=query.get('renderer')==='cpu';
  // Decode the same images and geometry while the engine is compiling.
  // Keep the software fallback usable if the optional GPU bundle fails.
  const [core,village,trees,gpuModule,inputs]=await Promise.all([
    engine(),cpu?fetchVillage():readPart('base').catch(()=>fetchVillage()),fetchTrees(),
    cpu?null:import('./gpu.js?v=65').catch(error=>({error})),
    import('./facile.js?v=57a')
  ]);
  wasm=core;
  if(village.length===wasm.villageSize())await loadVillage(wasm,()=>village);
  else beginVillage(wasm,village);
  await paintTrees(wasm,undefined,trees);
  trees.length=0;
  try{
    if(gpuModule?.error)throw gpuModule.error;
    const gl=cpu?null:openGL(overlay);
    if(gl){
      renderGPU=gpuModule.createRenderer(gl,wasm,undefined,false,survey);
      if(query.get('misuraCamera')==='1')(await import('./occhio.js?v=54')).recording(renderGPU,wasm);
      overlay.hidden=false;
      describeGL(gl);
    }else fallback(cpu?'Modalità CPU richiesta dal parametro renderer=cpu.':'Il browser non ha fornito un contesto WebGL 2.');
  }catch(e){fallback(e)}
  releaseCrowns(wasm);
  dogs=kennel(wasm,()=>{
    paused=true;renderGPU?.resetHistory?.();release();flags=0;audio.pause(true);
  },(ok,initial)=>{
    paused=false;prevTime=0;audio.pause(document.hidden||!!story?.silence);canvas.focus({preventScroll:true});
    if(ok){
      if(initial&&!wasm.readState(2))wasm.step(0,0,2,0,1);
      if(wasm.readState(2)&&landscape){targetZoom=5.6;landscape=false;updateClimateUI()}
      toast(initial?'Giochi con '+dogs.name:dogs.name+' · '+(wasm.readState(2)?'In cammino':'Al tuo fianco'));
    }
  });
  {
    const {controls}=inputs;
    touch=controls(wasm,dogs,canvas,{
      get journey(){return story},get sound(){return audio.active},set toy(i){toy=i},settings:()=>pause(false,true),
      action,toast,visit,together,faces,panorama,originalValley:useSurvey?()=>valley(false):null,climbTo,climbs,inside,corollas,story:()=>(renderGPU||renderCPU).story(),
      get yaw(){return az},
      get zoom(){return shotDistance()},get viewMode(){return shot.kind},chooseShot,
      get low(){return lowView},
      camera:adjust,
      follow(angle,tilt,range,dt,reduced){
        if(!rig.held)wasm.manualLens(0);
        [az,pitch,targetZoom]=rig.follow(az,pitch,targetZoom,angle,riverTilt(wasm.readState,tilt),range,dt,reduced);
        if(!lowView)landscape=false;
      },
      align(angle){shot.reset();rig.reset();wasm.manualLens(1);az=angle;pitch=riverTilt(wasm.readState);lowView=false;landscape=false;zoom=targetZoom=6.5;updateClimateUI()},
      freeze(v){
        if(v){release();flags=0}
        paused=v;renderGPU?.resetHistory?.();prevTime=0;audio.pause(v||document.hidden||!!story?.silence);
      }
    });
  }
  audio.bind(toast);
  story=racconto(wasm,touch,{prato:query.get('prato')==='1',
    place(id,angle){
      dogs.trio();release();flags=prevTime=0;rig.reset();selectSubject(0);
      wasm.preset(id);az=angle;pitch=-.255;lowView=landscape=false;closeUp=lensBlend=0;
      zoom=targetZoom=id>=100?4.7:6.25;updateClimateUI()
    },angle:()=>az,face(angle){az=angle;updateClimateUI()},sound:audio,toast,free:together
  });
  const startRoom=Number(query.get('interno'));
  const direct=Number.isInteger(startRoom)&&startRoom>=1&&startRoom<=stops.length;
  const view=direct?9:Number(query.get('vista'));
  if(direct){
    if(!renderGPU&&!fixed)ratio=.69;
    $('loading').querySelector('p').textContent=stops[startRoom-1].name;
    await inside(startRoom,true);
  }
  else if(view===10&&query.get('macro')==='1')corollas(true);
  else visit(Number.isInteger(view)&&views[view-1]?view:1,true);
  if((!view||view===1)){
    if(query.get('panorama')==='1')pitch=innerHeight>innerWidth?.052:-.018;
    else{landscape=false;zoom=targetZoom=6.5;pitch=-.2}
    updateClimateUI();
  }
  const slope=Number(query.get('pendici'));
  if(!view&&!direct&&Number.isInteger(slope)&&slope>=1&&slope<=10){
    if(slope>=5)climbTo(slope-5,true);
    else if(slope===4){
      wasm.preset(1);wasm.setHour(17.4);
      const vertical=innerWidth<innerHeight;
      az=vertical?.207:.285;pitch=vertical?.18:.205;
      zoom=targetZoom=vertical?8/Math.min(1.37,Math.max(1,Math.sqrt(.83*innerHeight/innerWidth))):10;
    }else{
      wasm.preset(68+slope);az=[-.42,-.28,-.46][slope-1];
      zoom=targetZoom=slope===3?6.32:8.5;pitch=[.222,.227,.236][slope-1];
    }
    landscape=false;updateClimateUI();
  }
  const paper=document.createElement('canvas');paper.width=paper.height=196;
  const p=paper.getContext('2d'),image=p.createImageData(196,196);
  for(let i=0;i<image.data.length;i+=4){
    image.data[i]=image.data[i+1]=image.data[i+2]=Math.random()*255;image.data[i+3]=255;
  }
  p.putImageData(image,0,0);$('grain').style.backgroundImage='url('+paper.toDataURL()+')';
  const greet=query.get('zampa')==='1'&&!view&&!query.has('cani');
  if(greet){
    landscape=false;zoom=targetZoom=4.8;pitch=-.17;
    wasm.setHour(14.8);updateClimateUI();flags=64;
  }
  if(reunion&&!view&&!direct&&!slope&&!greet){
    together();
    if(query.get('sguardi')==='1')selectSubject(3);
    else if(query.get('curve')==='1'){
      // Start on Mirtilla with the path crossing the frame. The regular touch
      // controls keep their normal behaviour, including tap-to-walk.
      wasm.step(0,0,2,0,1);
      az=1.51;pitch=-.39;zoom=targetZoom=2.65;
      updateClimateUI();
    }
  }
  if(query.has('minuto')&&!useSurvey){
    dogs.trio();visit(2,true);wasm.setHour(17.45);az=.81;pitch=-.25
  }
  if(useSurvey){
    finder=(await import('./belvedere.js?v=44')).lookout(depart);
    const stop=query.get('conca');
    if(Object.hasOwn(northStops,stop))depart(stop);
    else panorama();
  }
  if(!useSurvey&&!view&&!greet&&!slope&&!direct&&!['minuto','insieme','cani','panorama','sguardi','curve','zampa','macro'].some(k=>query.has(k))){
    story.enter(query.get('nuova')==='1',true);
  }
  const framingLink=query.get('visuale');
  if(['alto','cielo'].includes(framingLink)){chooseShot(framingLink);shot.tick(wasm,0,true)}
  adaptive.reset(ratio);resize();tick(performance.now());
  if(!useSurvey&&query.has('cani'))dogs.show(false);
}
start().catch(e=>{
  console.error(e);
  $('loading').querySelector('p').textContent='Non riesco a caricare la valle. Riapri il link in un browser con WebAssembly attivo.';
});
