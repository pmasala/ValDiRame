import {beginVillage,readPart} from './quartieri62.js'
import {openGL,identifyGL} from './grafica.js'
import {paintTrees} from './botany.js'
import {releaseCrowns} from './chiome.js'
import {measure} from './tempi60.js'
const q=selector=>document.querySelector(selector)
const bar=q('progress'),button=q('button'),status=q('#status'),canvas=q('canvas')
const key='rame.prova65.local',version=65
let stopped=false,active=false
const landscape=()=>innerWidth>innerHeight
const signal=()=>{
 if(!active)return
 stopped=true
 status.textContent='Prova interrotta. Riapri la pagina in primo piano e ripeti entrambi i passaggi.'
 button.hidden=false;button.textContent='Ricomincia'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)signal()})
canvas.addEventListener('webglcontextlost',signal)
button.onclick=()=>{
 if(stopped||button.textContent==='Ripeti'){location.replace('./prova65.html');return}
 begin()
}
function show(list){
 const table=document.createElement('table')
 table.innerHTML='<thead><tr><th>Versione</th><th>FPS</th><th>P95</th><th>P99</th><th>Max</th></tr></thead>'
 const num=n=>n.toFixed(1).replace('.',',')
 for(const s of list){
  const row=table.insertRow()
  for(const x of ['0.'+s.version,...[s.fps,s.p95,s.p99,s.max].map(num)])row.insertCell().textContent=x
 }
 const info=document.createElement('p')
 info.textContent='Intervalli in ms. La prova richiede 30 FPS, P95 fino a 33,4 ms e P99 fino a 50 ms. '+list.map(s=>'0.'+s.version+' · '+s.backend+' · '+s.samples+' fotogrammi').join(' / ')
 q('#results').append(table,info)
}
async function begin(){
 try{
  button.hidden=true;bar.hidden=false;active=true
  const side=landscape()
  status.textContent='Caricamento della 0.'+version+'…'
  const gl=openGL(canvas)
  if(!gl||identifyGL(gl).software)throw Error('La prova richiede WebGL 2 con accelerazione grafica.')
  const [gpu,response]=await Promise.all([import('./gpu.js?v=65'),fetch('./ford.wasm?v=65')])
  const w=(await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports
  w._initialize();w.reset();w.prepare()
  await Promise.all([readPart("base").then(raw=>beginVillage(w,raw)),paintTrees(w)])
  const render=gpu.createRenderer(gl,w)
  await render.computeReady
  releaseCrowns(w)
  if(document.hidden||side!==landscape())return signal()
  if(stopped)return
  canvas.hidden=false
  const frames=[]
  let start,prev,last=-1,cycle=-1,segment=0,total=0
  function loop(now){
   if(stopped)return
   if(landscape()!==side||document.hidden||gl.isContextLost())return signal()
   start??=now
   const elapsed=(now-start)/1000,delta=now-(prev??now)
   if(elapsed>=20&&prev!=null&&prev-start>=20000)frames.push(delta)
   if(elapsed>=110){
    active=false;bar.value=110
    const result={version,side,...measure(frames),backend:render.pages.backend,completed:Date.now()}
    sessionStorage.setItem(key+version,JSON.stringify(frames))
    render.closePages?.()
    {
     show([result])
     status.textContent=result.ok?'La 0.65 rientra nelle soglie di questa prova.':'La 0.65 supera il tempo previsto per fotogramma o scende sotto 30 FPS.'
     const town=render.resident?.buildings
     if(town?.network?.errors||town?.backlog)status.textContent='Prova con dettagli incompleti o errori di rete. Ripeti per confermare.'
     sessionStorage.removeItem(key);button.hidden=false;button.textContent='Ripeti'
    }
    return
   }
   if(Math.floor(elapsed)!==last){
    last=Math.floor(elapsed);bar.value=elapsed
    status.textContent='0.'+version+' · '+(elapsed<20?'Riscaldamento':'Misura')+' · '+Math.ceil(110-elapsed)+' s rimanenti'
   }
   const next=Math.floor((elapsed+16)/18),u=(elapsed+16)%18
   const cycleTarget=next%2;
   if(cycle!==next){
    w.reset();w.chooseDog(0);w.preset(cycleTarget===0?1:20);w.stageStart(cycleTarget===0?34:2);render.resetHistory();cycle=next
   }
   const dt=Math.min(.1,delta/1000)
   w.direct(cycleTarget===0?3:2,cycleTarget===0?4:0,1,1,u,0,0,0,0);w.step(0,0,0,dt,1)
   render(canvas.width,canvas.height,cycleTarget===0?-1.28:1.63+.65*Math.sin(u*Math.PI/9),-.255,6.25,dt)
   if(delta>0){segment++;
    total+=delta
    if(total>=500){render.cost?.sample(total/segment,1000*segment/total);segment=0;total=0}
   }
   prev=now
   requestAnimationFrame(safe)
  }
  function safe(now){try{loop(now)}catch(e){fail(e)}}
  requestAnimationFrame(safe)
 }catch(e){fail(e)}
}
function fail(e){
 stopped=true;active=false;button.hidden=false;button.textContent='Ricomincia'
 status.textContent=e.message||'Prova interrotta'
}

