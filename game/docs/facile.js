import {ahead as predict} from './regia.js';
import {dogs as breeds} from './cani.js?v=36';
import {views} from './viste.js?v=28';
import {sign} from './segni.js?v=20';
import {groundPoint,screenPoint,entry,exitNear,navigation,pickHouse,pickHandle,stair} from './passi.js?v=45';

const $=id=>document.getElementById(id);
const toys=['Peluche','Pallina','Bastone','Disco'],pictures=['bear','ball','stick','disc'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const portraitCache=new Map();
export function controls(w,dogs,canvas,game){
 const r=w.readState,nav=navigation(w);
 const root=document.createElement('div'),page=document.createElement('dialog');
 root.id='family';page.id='album';
 page.setAttribute('aria-labelledby','albumTitle');
 page.innerHTML='<header><button id="backBook" aria-label="Indietro">'+sign('left')+'</button><h2 id="albumTitle"></h2><button id="endBook" aria-label="Riprendi il gioco">'+sign('play')+'</button></header><div id="leaves"></div>';
 root.innerHTML='<div id="topPlay"></div><div id="bottomPlay"></div><div id="contextPlay"></div><div id="targetPlay" hidden>'+sign('boots')+'</div><div id="hand" hidden></div>';
 document.body.append(root,page);
 canvas.setAttribute('aria-label','Tocca il terreno per camminare, una casa per entrare, il ponte per attraversarlo. Trascina per guardare. Tocca il cane per una carezza.');
 const leaves=$('leaves'),context=$('contextPlay'),marker=$('targetPlay'),hand=$('hand');
 let voice=false,fast=false,drag=null,stick=null,frame=[0,0],old='',aid=null;
 let motion=null,helpTimer,tapGuard=0,pinch=null;
 const synth=window.speechSynthesis;
 function tell(message){
   if(!voice||!message||!synth||!window.SpeechSynthesisUtterance)return;
   try{
     const italian=synth.getVoices().find(v=>v.localService&&/^it([-_]|$)/i.test(v.lang));
     if(!italian)return;
     const line=new SpeechSynthesisUtterance(message);line.voice=italian;line.lang='it-IT';line.rate=.93;
     synth.cancel();synth.speak(line);
   }catch{}
 }
 function portrait(i){
   if(portraitCache.has(i))return portraitCache.get(i);
   const p=document.createElement('canvas'),s=140;p.width=p.height=s;
   const addr=w.portrait(i,s,1.9,i===5?3.18:3.52,1);
   p.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(w.memory.buffer,addr,s*s*4),s,s),0,0);
   const data=p.toDataURL();portraitCache.set(i,data);return data;
 }
 function icon(b,symbol,label){
   if(b.dataset.symbol===symbol&&b.getAttribute('aria-label')===label)return;
   b.dataset.symbol=symbol;b.setAttribute('aria-label',label);
   b.replaceChildren();
   if(symbol.startsWith('/')){
     const img=document.createElement('img');img.alt='';img.src=symbol.slice(1);b.append(img);
   }else b.innerHTML=sign(symbol);
   const title=document.createElement('span');title.textContent=label;b.append(title);
 }
 function button(container,id,symbol,label,run){
   const b=document.createElement('button');b.type='button';if(id)b.id=id;
   icon(b,symbol,label);
   b.onclick=e=>{
     e.stopPropagation();
     if(performance.now()<tapGuard)return;
     hideHint();run();
   };
   container.append(b);return b;
 }
 function delayTaps(){tapGuard=performance.now()+220}
 function hideHint(){clearTimeout(helpTimer);hand.hidden=true}
 function hint(b,words){
   hideHint();if(!b||b.hidden||page.open)return;
   const rect=b.getBoundingClientRect();
   hand.classList.remove('swipe');
   hand.style.left=rect.left+rect.width*.5+'px';
   hand.style.top=rect.top+rect.height*.5+'px';
   hand.hidden=false;tell(words);helpTimer=setTimeout(hideHint,3200);
 }
 function cancel(){
   nav.cancel();aid=null;drag=stick=motion=pinch=null;
   marker.hidden=true;walk?.classList.remove('moving');hideHint();
 }
 function close(){
   if(!page.open)return;
   page.close();game.freeze(false);delayTaps();
   canvas.focus({preventScroll:true});
 }
 function doIt(fn){return ()=>{close();fn()}}
 function open(title,kind,parent=''){
   if(!page.open){game.freeze(true);page.showModal()}
   $('albumTitle').textContent=title;
   page.className=kind;
   const back=$('backBook');back.hidden=!parent;back.onclick=parent||null;
   leaves.replaceChildren();leaves.scrollTop=0;page.scrollTop=0;
   $('endBook').focus({preventScroll:true});
   tell(title);
 }
 $('endBook').onclick=close;
 page.oncancel=e=>{e.preventDefault();close()};
 page.onclick=e=>{if(e.target===page)close()};
 function card(glyph,label,fn,selected=false){
   const b=button(leaves,'',glyph,label,()=>{tell(label);fn()});
   if(selected){b.classList.add('chosen');b.setAttribute('aria-pressed','true')}
   return b;
 }
 function act(key){cancel();game.action(key)}
 function walker(){
   if(r(88))w.stopPlay();
   if(r(2))w.step(0,0,2,0,1);
 }
 function rescue(title,why,fn){
   if(game.journey?.active){game.toast(title+' · Pausa per esplorare');return}
   open(title,'choices');
   card('./luoghi/1.jpg',why,doIt(()=>{game.visit(1,true);game.align(views[0][0]);fn()}));
   card('play','Resta qui',close);
 }
 function retry(code){
   if(code===-1){
     act('KeyE');aid={task:'throw',time:8};game.toast('Arriva il tuo amico');
   }else rescue('Qui manca spazio','Gioca sulla riva',()=>game.action('Space'));
 }
 function pet(){
   cancel();walker();
   if(r(54)){game.action('KeyP');return}
   if(r(6)<0||r(12)<0){rescue('Fuori dall’acqua','Carezza sulla riva',()=>game.action('KeyP'));return}
   act('KeyE');aid={task:'pet',time:8};game.toast('Vieni qui!');
 }
 function play(){
   if(r(88)){act('Space');return}
   open('Cosa lanciamo?','toys');
   toys.forEach((name,i)=>card(pictures[i],name,doIt(()=>{game.toy=i;game.action('Space')})));
   tell('Tocca il gioco da lanciare');
 }
 function selectDog(){
   if(game.journey?.active){game.toast('Per cambiare cane, scegli Esplora in Pausa');return}
   open('Con chi giochiamo?','dogs');
   breeds.forEach(([name,breed],i)=>{
     const b=card('/'+portrait(i),name,doIt(()=>{dogs.quick(i);old='';game.toast(dogs.name)}),dogs.selected===i);
     b.setAttribute('aria-label',breed+' · '+name);
   });
   card('eye','Guarda e rinomina',doIt(()=>dogs.show())).className='wide';
 }
 function menu(){
   open('Pausa','grid');
   if(game.journey){
     const active=game.journey.active;
     card(active?'boots':'play',active?'Esplora da qui':game.journey.done?'Torna all’epilogo':'Riprendi la storia',doIt(()=>game.journey.explore()));
     card('map','Diario',()=>{open('Diario','choices',menu);const p=document.createElement('p');p.className='wide';p.textContent=game.journey.diary;leaves.append(p);card('home','Nuova partita',()=>{open('Ricominciare da casa?','choices',menu);card('play','Sì, ricomincia',doIt(()=>game.journey.enter(true)));card('left','Indietro',menu)})});
     if(!active){
       card('boots','Il primo minuto',doIt(()=>{game.visit(2,true);w.setHour(17.45);game.align(.81)}));
       card('camera','La conca',doIt(game.panorama));
       if(game.originalValley)card('map','Valle originale',doIt(game.originalValley));
       card('paw','Tutti e tre',doIt(game.together));
       card('eye','Primi piani',doIt(game.faces));
     }
   }
   card(r(2)?'person':'/'+portrait(dogs.selected),r(2)?'Guida Elio':'Guida il cane',doIt(()=>act('KeyC')));
   card('paw','Zampa',doIt(()=>act('KeyY')));
   card('paw',r(53)?'Al fianco':'Cane libero',doIt(()=>{walker();act('KeyG')}));
   card(r(3)?'boots':'sit',r(3)?'Seguimi':'Aspetta',doIt(()=>act('KeyQ')));
   card('sun','Cielo e ora',sky);
   card('camera','Guarda',camera);
   const sound=game.sound;
   card(sound?'sound':'mute',sound?'Spegni suoni':'Attiva suoni',doIt(()=>act('KeyB'))).dataset.audioControl='1';
   card('map','Mappa',doIt(()=>act('KeyM')));
   card('eye','Impostazioni',doIt(game.settings));
   card('camera','Schermo intero',doIt(()=>act('KeyF')));
   card('help','Mostrami',guide);
   if(!game.journey?.active)card('home','Torna alla riva',()=>rescue('Ripartiamo?','Torna alla riva',()=>{}));
   card('play','Riprendi',close);
   const story=w.room(r(2))>=2&&game.story();
   if(story)card('home',story.name,()=>{
     open(story.name,'choices',menu);
     const p=document.createElement('p');p.className='wide';p.textContent=story.text;leaves.append(p);
     tell(story.text);card('play','Riprendi',close);
   });
 }
 function sky(){
   open('Cielo e ora','grid',menu);
   for(const [s,t,h] of [['sun','Alba',6.45],['sun','Giorno',12.15],['sun','Tramonto',17.45],['moon','Notte',22]]){
      const b=card(s,t,doIt(()=>{fast=false;w.setHour(h);game.toast(t)}));
      b.classList.add(t.toLowerCase());
   }
   card('fast',fast?'Ora normale':'Vai veloce',doIt(()=>{fast=!fast;game.toast(fast?'Tempo veloce':'Tempo normale')}),fast);
   card('rain','Meteo',()=>{
      open('Meteo','choices',sky);
      ['Variabile','Pioggia','Nuvole','Sereno'].forEach((t,i)=>card(['wind','rain','rain','sun'][i],t,doIt(()=>{w.weather(i);game.toast(t)}),r(69)===i));
      leaves.children[2].className+=' clouds';
   });
   card('wind','Vento',()=>{
     open('Vento','grid',sky);
     ['Di valle','Inverso','Calma'].forEach((t,i)=>card(['wind','wind','flower'][i],t,doIt(()=>{w.breeze(i);game.toast(t)}),r(70)===i));
     leaves.children[1].className+=' inverse';
   });
 }
 function camera(){
   open('Guarda','grid',menu);
   card('left','Sinistra',doIt(()=>game.camera(-.72,0)));
   card('eye','Davanti',doIt(()=>game.align(r(7+6*r(2)))));
   card('right','Destra',doIt(()=>game.camera(.72,0)));
   card('plus','Più vicino',doIt(()=>game.camera(0,0,game.zoom-4)));
   card('camera','Inquadratura',()=>{
     open('Inquadratura','grid',camera);
     card('eye','Distanza',doIt(()=>act('KeyV')));
     card('full','Schermo',doIt(()=>act('KeyF')));
     card('camera','Solo valle',doIt(()=>{game.action('KeyI');tell('Tocca per tornare')}));
   });
   card('minus','Più lontano',doIt(()=>game.camera(0,0,game.zoom+4)));
   card('window','Guarda su',doIt(()=>game.camera(0,.63)));
   card('flower',game.low?'In piedi':'Tra i fiori',doIt(()=>act('KeyZ')));
   card('boots','Guarda giù',doIt(()=>game.camera(0,-.52)));

 }
 function guide(){
   open('Mostrami','grid',menu);
   for(const [target,words] of [[walk,'Tocca le impronte per camminare'],[heart,'Tocca il cuore per una carezza'],[whistle,'Tocca il fischietto per chiamare'],[ball,'Tocca qui e scegli un gioco'],[pick,'Tocca il cane per cambiarlo'],[map,'Apri la mappa per ritrovare la strada']]){
     card(target.dataset.symbol,target.ariaLabel,doIt(()=>hint(target,words)));
   }
   card('sound',voice?'Spegni voce':'Attiva voce',doIt(()=>guideVoice()));
   card('door','Entra',doIt(()=>hint(canvas,'Tocca una casa per entrare')));
   card('bridge','Attraversa',doIt(()=>hint(canvas,'Tocca il ponte per attraversarlo')));
   card('boots','Cammina qui',doIt(()=>{hint(canvas,'Tocca il terreno per arrivare qui');hand.style.top='41%'}));
   card('eye','Gira',doIt(()=>{hint(canvas,'Trascina per guardare');hand.classList.add('swipe');setTimeout(()=>hand.classList.remove('swipe'),3300)}));
 }
 function guideVoice(){
   if(voice){voice=false;synth?.cancel();game.toast('Voce spenta');return}
   if(!synth?.getVoices().some(v=>v.localService&&/^it([-_]|$)/i.test(v.lang))){
     game.toast('Voce italiana non disponibile');return;
   }
   voice=true;game.toast('Voce attiva. Tocca la mappa per vedere dove sei passato.');
 }
 const top=$('topPlay'),bottom=$('bottomPlay');
 const pick=button(top,'familyDog','/'+portrait(dogs.selected),dogs.name,selectDog);
 function reframe(){
   const k=4+6*r(2);
   game.align(predict(nav.path,r(k),r(k+1),motion?Math.atan2(motion[1],motion[0]):r(k+3),3));
 }
 button(top,'familyFocus','eye','Riquadra',reframe).title='Riquadra';
 const lens=button(top,'familyLens','camera','Visuale',()=>panel(box.hidden));
 lens.title='Visuale e distanza';lens.setAttribute('aria-controls','lensBox');
 const box=document.createElement('section');
 box.id='lensBox';box.setAttribute('aria-label','Visuale e distanza');
 box.innerHTML=`<div role="group" aria-label="Inquadratura"><button data-shot="auto">Automatica</button><button data-shot="alto">Dall’alto</button><button data-shot="cielo">Orizzonte</button></div>
 <label for="lensDistance">Distanza <output id="lensValue"></output></label>
 <input id="lensDistance" type="range" min="4.7" max="14" step="0.1" aria-label="Distanza della camera">
 <small>Trascina il paesaggio per inclinare la vista.</small>`;
 root.append(box);
 const range=$('lensDistance'),modes=[...box.querySelectorAll('button')];
 function sync(){
   const value=Number(game.zoom||6.5).toFixed(1),title=value.replace('.',',')+' m';
   range.value=value;range.setAttribute('aria-valuetext',title);
   $('lensValue').textContent=title;
   for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.shot===(game.viewMode||'auto')));
 }
 function panel(open){
   box.hidden=!open;lens.setAttribute('aria-expanded',String(open));
   if(open)sync();
 }
 panel(false);
 for(const b of modes)b.onclick=()=>{game.chooseShot(b.dataset.shot);panel(false);lens.focus({preventScroll:true})};
 range.oninput=()=>{game.camera(0,0,+range.value);sync()};
 document.addEventListener('pointerdown',e=>{
   if(!box.hidden&&!box.contains(e.target)&&!lens.contains(e.target))panel(false);
 },true);
 document.addEventListener('keydown',e=>{
   if(!box.hidden&&e.key==='Escape'){e.stopPropagation();panel(false);lens.focus({preventScroll:true})}
 },true);
 const map=button(top,'familyPlaces','map','Mappa',()=>game.action('KeyM'));
 const pause=button(top,'familyPause','pause','Pausa',menu);
 const walk=button(bottom,'familyWalk','boots','Cammina',()=>{});
 const whistle=button(bottom,'familyCall','whistle','Chiama',()=>act('KeyE'));
 const heart=button(bottom,'familyHeart','heart','Carezza',pet);
 const ball=button(bottom,'familyToy','ball','Gioca',play);
 const use=button(context,'familyDoor','door','Entra',()=>traverse());
 const cross=button(context,'familyCross','window','Apri',()=>act('KeyX'));
 const levels=button(context,'familySteps','upSteps','Sali',()=>{
   const s=stair(w);if(!s)return;
   cancel();nav.climb(s);delayTaps();
 });
 const stop=button(context,'familyStop','stop','Ferma',cancel);
 use.hidden=cross.hidden=levels.hidden=stop.hidden=true;
 function nearBridge(){
   const k=4+6*r(2);
   return Math.abs(r(k)+49)<4.4&&Math.abs(r(k+1)+2.66)<15.8;
 }
 function traverse(target){
   const out=exitNear(w),door=target||out||entry(w,game.yaw);
   cancel();
   if(out)nav.leave(out);
   else if(door)nav.enter(door);
   else if(nearBridge())nav.bridge();
   delayTaps();
 }
 // A tap walks a short way. Dragging the same button acts as a stick.
 function ahead(){
   const k=4+6*r(2),d=w.room(r(2))>=2?1.35:2.9;
   nav.go(r(k)+d*Math.cos(game.yaw),r(k+1)+d*Math.sin(game.yaw));
 }
 walk.onpointerdown=e=>{
   if(stick||drag||performance.now()<tapGuard)return;
   cancel();if(r(88))w.stopPlay();
   stick={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),yaw:game.yaw};
   walk.setPointerCapture(e.pointerId);walk.classList.add('moving');
 };
 walk.onpointermove=e=>{
   if(stick?.id!==e.pointerId)return;
   const x=e.clientX-stick.x,y=stick.y-e.clientY,l=Math.hypot(x,y);
   if(l<11){motion=null;stick.axes=null;return}
   stick.moved=true;nav.cancel();
   stick.axes=[Math.max(-1,Math.min(1,x/42)),Math.max(-1,Math.min(1,-y/42))];
   const a=stick.yaw+Math.atan2(x,y);
   motion=[Math.cos(a),Math.sin(a),l>44];
 };
 walk.onpointerup=e=>{
   if(stick?.id!==e.pointerId)return;
   const tap=!stick.moved&&!stick.held;
   cancel();if(tap)ahead();
 };
 walk.onclick=e=>{if(e.detail===0)ahead()};
 walk.onlostpointercapture=walk.onpointercancel=e=>{if(e.pointerId===stick?.id)cancel()};
 function tap(e){
   const [W,H]=frame;if(!W||!H)return;
   const x=e.clientX,y=e.clientY,u=x/innerWidth,v=y/innerHeight;
   const inside=exitNear(w);
   const dot=screenPoint(w,W,H,r(10),r(11),r(12)+.34);
   if(dot&&Math.hypot(dot[0]*innerWidth/W-x,dot[1]*innerHeight/H-y)<42&&(!inside||r(54))){
     pet();return;
   }
   if(inside){
     const hardware=pickHandle(w,W,H,u,v,innerWidth,innerHeight);
     if(hardware){nav.handle(hardware);return}
     const steps=stair(w);
     if(steps&&steps.id!==7){
       // A step can also be chosen directly, without aiming for an icon.
       const [sx,sy,sz]=steps.middle;
       const mid=screenPoint(w,W,H,sx,sy,sz);
       if(mid&&Math.hypot(mid[0]*innerWidth/W-x,mid[1]*innerHeight/H-y)<48){nav.climb(steps);return}
     }
   }else{
     const door=pickHouse(w,W,H,u,v);
     if(door){traverse(door);return}
   }
   // An open skyline is not a request to walk 36 metres.
   const point=groundPoint(w,W,H,u,v,!!game.viewMode&&game.viewMode!=='auto'&&!inside);
   if(!point)return;
   if(!inside&&Math.abs(point[0]+49)<1.86&&Math.abs(point[1]+2.66)<8.88)nav.bridge(point[1]);
   else nav.go(...point);
 }
 canvas.addEventListener('pointerdown',e=>{
   if(game.journey?.film||pinch||stick||performance.now()<tapGuard)return;
   if(drag){
     if(drag.id===e.pointerId||game.journey?.vehicle)return;
     const span=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
     pinch={a:drag,b:{id:e.pointerId,x:e.clientX,y:e.clientY},span:Math.max(12,span),start:game.zoom};
     drag.moved=true;canvas.setPointerCapture(e.pointerId);return;
   }
   if(document.body.classList.contains('quiet')){game.action('KeyI');return}
   hideHint();
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
   if(pinch){
     const {a,b,span,start}=pinch;
     const point=e.pointerId===a.id?a:e.pointerId===b.id?b:null;
     if(!point)return;
     point.x=e.clientX;point.y=e.clientY;
     game.camera(0,0,start*span/Math.max(12,Math.hypot(a.x-b.x,a.y-b.y)));return;
   }
   if(drag?.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<13)return;
   drag.vertical=(drag.vertical||0)+dy;
   if(Math.abs(drag.vertical)>12)drag.tilting=true;
   drag.moved=true;game.camera(dx*.0053,drag.tilting?-drag.vertical*.005:0);
   if(drag.tilting)drag.vertical=0;
   drag.x=e.clientX;drag.y=e.clientY;
 });
 function endPinch(e){
   if(!pinch||![pinch.a.id,pinch.b.id].includes(e.pointerId))return false;
   pinch=drag=null;return true;
 }
 canvas.addEventListener('pointerup',e=>{
   if(endPinch(e))return;
   if(drag?.id!==e.pointerId)return;
   const moving=drag.moved;drag=null;
   if(!game.journey?.vehicle&&!moving&&!r(88)){cancel();tap(e)}
 });
 canvas.addEventListener('lostpointercapture',e=>{if(!endPinch(e)&&e.pointerId===drag?.id)drag=null});
 canvas.addEventListener('pointercancel',e=>{if(!endPinch(e)&&drag?.id===e.pointerId)drag=null});
 window.addEventListener('resize',cancel);
 window.addEventListener('blur',()=>{fast=false;synth?.cancel()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){fast=false;synth?.cancel()}});
 function step(dt,intent=null){
   if(aid){
     aid.time-=dt;
     if(aid.task==='pet'&&r(54)){aid=null;game.action('KeyP')}
     else if(aid.task==='throw'&&Math.hypot(r(4)-r(10),r(5)-r(11))<3){aid=null;game.action('Space')}
     else if(aid.time<=0){
       const task=aid.task;aid=null;
       rescue('Troppo lontano','Insieme sulla riva',()=>game.action(task==='pet'?'KeyP':'Space'));
     }
   }

   if(stick&&!stick.moved&&performance.now()-stick.start>=245){
     stick.held=true;
     if(!nav.goal&&!stick.ended){
       const k=4+6*r(2),distance=exitNear(w)?1.7:8.5;
       nav.go(r(k)+distance*Math.cos(stick.yaw),r(k+1)+distance*Math.sin(stick.yaw));
     }
   }
   const move=intent||motion||nav.drive(dt);
   if(move==='blocked'){
     if(stick)stick.ended=true;
     game.toast('Il passaggio è chiuso');return null;
   }
   if(stick&&!motion&&move)move[2]=false;
   if(!game.journey?.vehicle&&!game.journey?.film&&move&&!drag&&(move[0]||move[1])){
     const indoors=w.room(r(2))>=2,forest=indoors?0:w.woodland();
     const k=4+6*r(2),angle=Math.atan2(move[1],move[0]);
     const lead=predict(nav.path,r(k),r(k+1),angle,move[2]?5.6:2.4);
     // In a narrow portrait frame look over the shoulder of a crossing
     // companion. Use canopy density, not a special case for one bend.
     const lift=r(2)===1&&!reduced.matches ? .39*forest*Math.max(0,Math.min(1,(.74-innerWidth/innerHeight)*3.7)):0;
     game.follow(lead,indoors?-.19:-.26-.19*forest-lift,indoors?5.4:(move[2]?7.1:6.5)-.85*forest,dt,reduced.matches);
   }
   return move;
 }
 // Project a short string of pebbles on the current leg. No overlay captures
 // taps. Hide the trail at the threshold to avoid drawing through furniture.
 const dots=Array.from({length:10},()=>{
   const d=document.createElement('i');d.className='pebble';d.hidden=true;root.prepend(d);return d;
 });
 function trail(W,H){
   marker.hidden=true;
   for(const d of dots)if(!d.hidden)d.hidden=true;
   if(!nav.goal||!nav.path.length||exitNear(w))return;
   const k=4+6*r(2);let x=r(k),y=r(k+1),j=0;
   // An actor hides the part of the trail immediately behind them.
   const masks=[];
   for(const base of [4,10]){
     const foot=screenPoint(w,W,H,r(base),r(base+1),r(base+2));
     const head=screenPoint(w,W,H,r(base),r(base+1),r(base+2)+(base===4?1.98:1.04));
     if(!foot||!head||foot[1]<=head[1]||foot[1]-head[1]>H*1.1)continue;
     const radius=(foot[1]-head[1])*(base===4?.31:.63);
     masks.push([foot[0],head[1],foot[1],radius]);
   }
   function show(el,a,b){
     const q=screenPoint(w,W,H,a,b,Math.max(0,w.walkHeight(a,b))+.105);
     if(!q||q[0]<8||q[0]>W-8||q[1]<8||q[1]>H-8)return;
     const pad=(el===marker?19:5)*W/innerWidth;
     if(masks.some(([x,t,b,r])=>Math.abs(q[0]-x)<r+pad&&q[1]>t-pad&&q[1]<b+pad))return;
     el.style.left=100*q[0]/W+'%';el.style.top=100*q[1]/H+'%';el.hidden=false;
   }
   for(const p of nav.path){
     const dx=p.x-x,dy=p.y-y,len=Math.hypot(dx,dy);
     for(let s=.85;s<len-.28&&j<dots.length;s+=.9)show(dots[j++],x+dx*s/len,y+dy*s/len);
     x=p.x;y=p.y;
     if(j===dots.length)break;
   }
   if(!stick&&!nav.goal.door)show(marker,nav.goal.x,nav.goal.y);
 }
 function update(W,H){
   if(!box.hidden&&(game.journey?.film||game.journey?.vehicle||page.open))panel(false);
   frame[0]=W;frame[1]=H;trail(W,H);
   const k=r(78),out=exitNear(w),door=out||entry(w,game.yaw),bridge=!door&&nearBridge();
   const s=stair(w),moving=!!(nav.goal||aid),playing=!!r(88);
   const code=[dogs.selected,dogs.name,r(2),k,r(79),door?.id,!!out,bridge,s?.down,playing,moving].join('|');
   if(code===old)return;
   old=code;
   icon(pick,'/'+portrait(dogs.selected),dogs.name);
   icon(ball,playing?'stop':'ball',playing?'Ferma':'Gioca');
   pick.classList.toggle('guided',!!r(2));
   use.hidden=moving||playing||(!door&&!bridge);
   cross.hidden=moving||playing||k<0;
   levels.hidden=moving||playing||!s;
   if(!use.hidden)icon(use,bridge?'bridge':out?'exit':'door',bridge?'Attraversa':out?'Esci':'Entra');
   if(!cross.hidden){
     const win=k>=2&&!r(85);
     icon(cross,win?'window':'door',r(79)?'Chiudi':'Apri');
     cross.setAttribute('aria-label',(r(79)?'Chiudi':'Apri')+(win?' finestra':' porta'));
   }
   if(!levels.hidden)icon(levels,s.down?'downSteps':'upSteps',s.down?'Scendi':'Sali');
   stop.hidden=!moving;
 }
 synth?.getVoices();
 if(!reduced.matches){
   helpTimer=setTimeout(()=>{
     if(game.journey?.active)return;
     if(exitNear(w))hint(use,'Tocca qui per uscire');
     else if(entry(w,game.yaw))hint(use,'Tocca la casa per entrare');
     else if(nearBridge())hint(use,'Tocca il ponte per attraversarlo');
     else hint(walk,'Tocca per camminare');
   },1100);
 }
 return {axes:()=>stick?.axes||[0,0],go:nav.go,leave:()=>{const out=exitNear(w);if(out)nav.leave(out)},update,reframe,step,tell,retry,cancel,menu,walking:()=>!!nav.goal,opened:()=>page.open,reset:()=>{cancel();fast=false;old=''},fast:()=>fast};
}
