import {releaseCrowns} from './chiome.js';
import {openGL,identifyGL} from './grafica.js';
import {loadVillage} from './paese.js?v=28';
import {paintTrees} from './botany.js?v=32';
import {createRenderer} from './gpu.js?v=40';
import {mobileRuns,byVersion} from './confronto.js?v=32';
import {floraBudget,stages as fullStages,summary,gpuTimer} from './misura.js';

import {newTrace,tracePasses,reportPasses} from './tempi-prato.js?v=32';
import {showReport} from './lettura-prato.js?v=40';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),bar=document.querySelector('progress');
const mobile=new URLSearchParams(location.search).get('mobile')==='1';
const diagnose=mobile&&new URLSearchParams(location.search).get('profilo')==='1';
const stages=mobile?mobileRuns:fullStages;
const W=mobile?1113:1920,H=mobile?528:1080,warm=mobile?24:30;
if(mobile){
  if(diagnose)document.body.classList.add('diagnostic');
  canvas.width=W;canvas.height=H;
  document.body.classList.add('mobileCompare');
  document.title='Val di Rame · Confronto nel prato';
  document.querySelector('.eyebrow').textContent='Val di Rame 0.40 · 1113 × 528';
  $('notice').textContent='Tieni la pagina in primo piano. La prova confronta due modalità di calcolo dei fiori della stessa versione su quattro passaggi nel prato. Ogni passaggio esclude i primi 24 fotogrammi.';
  document.querySelector('th').textContent='Calcolo';
  document.querySelector('caption').textContent='192 fotogrammi per modalità · tempi P95 in ms';
  $('legend').textContent='Frame include le attese del browser. CPU misura la simulazione e l’invio dei comandi. GPU misura il lavoro grafico, se disponibile. L’ultima colonna conta gli intervalli oltre 25 ms.';
  document.querySelector('nav a').href='./?vista=10&fps=1&profilo=1';
  document.querySelector('nav a').textContent='Gioca nel prato';
}
let stopped=false;
function finish(title,notice){
  stopped=true;document.body.classList.remove('running');
  $('title').textContent=title;
  $('notice').textContent=notice;
  $('restart').hidden=false;
  bar.hidden=true;document.body.classList.add('done');
}
function abort(message){
  if(!stopped)finish('Prova interrotta',message);
}
$('restart').onclick=()=>location.reload();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)abort('La scheda è passata in secondo piano. Ripeti la prova tenendola visibile.');
});
canvas.addEventListener('webglcontextlost',()=>abort('Il browser ha perso il contesto WebGL 2.'));
const format=x=>x==null?'—':x.toFixed(1).replace('.',',');
function download(report,file){
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=file;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  };
}
function display(device,sets,invalid,wasmBytes){
  if(invalid)for(const set of sets)set.gpu=[];
  const profile=diagnose?reportPasses(sets,invalid):undefined;
  const total={name:'Totale'};
  for(const field of ['intervals','cpu','gpu'])total[field]=sets.flatMap(s=>s[field]);
  const rows=mobile?byVersion(sets):[...sets,total];
  for(const set of rows){
    const s=set.stats=summary(set),tr=document.createElement('tr');
    for(const text of [set.name,format(s.fps),format(s.frame.p95),format(s.cpu.p95),format(s.gpu?.p95),s.stalls]){
      const cell=document.createElement('td');cell.textContent=text;tr.append(cell);
    }
    document.querySelector('tbody').append(tr);
  }
  const note=device.software?'Il browser usa un driver software. ':!device.renderer?'Il nome del driver non è disponibile. ':'';
  if(mobile){
    const [before,after]=rows.map(r=>r.stats);
    const delta=100*(after.fps/before.fps-1);
    const change=(delta>0?'+':'')+format(delta)+'%';
    const gpu=before.gpu&&after.gpu?' GPU mediana da '+format(before.gpu.median)+' a '+format(after.gpu.median)+' ms.':' Timer GPU non disponibile.';
    finish(format(after.fps)+' FPS con il calcolo condiviso',note+'Il calcolo separato ha registrato '+format(before.fps)+' FPS. Variazione degli FPS '+change+'.'+gpu+
      ' Il 95% dei fotogrammi con il calcolo condiviso ha richiesto al massimo '+format(after.frame.p95)+' ms. Il riferimento a 60 FPS è 16,7 ms.');
    $('results').hidden=$('save').hidden=false;
    if(diagnose)showReport(profile,rows,device,invalid);
    download({version:'0.40',profile,size:[W,H],unit:'ms',device,invalidTimer:invalid,wasmBytes,warmupPerScene:warm,
      order:stages.map(s=>s.name),scenes:sets,summary:rows},'ValDiRame_Confronto_Prato.json');
    return;
  }
  const score=total.stats;
  const crossing=sets[0];
  const sections=[];
  for(let offset=0;offset<crossing.intervals.length;offset+=120){
    const sample=crossing.intervals.slice(offset,offset+120);
    const {frame,fps,stalls}=summary({intervals:sample,cpu:[],gpu:[]});
    sections.push({first:offset+1,last:offset+sample.length,frame,fps,stalls});
  }
  const slowest=sets.reduce((a,b)=>a.stats.frame.p95>b.stats.frame.p95?a:b);
  const flora=floraBudget(sets);
  const target='Vegetazione a 1080p · '+(flora.target60?'obiettivo 60 Hz raggiunto':flora.passed?'entro la soglia minima di 30 Hz':'sotto la soglia minima di 30 Hz')+
    '. Peggior 95° percentile '+format(flora.p95)+' ms, picco '+format(flora.max)+' ms. ';
  finish(format(score.fps)+' FPS medi',note+target+'La scena con il tempo più alto al 95° percentile è «'+slowest.name+'». A 60 FPS ogni fotogramma ha a disposizione 16,67 ms.');
  $('results').hidden=$('save').hidden=false;
  download({version:'0.40',flora,size:[W,H],device,wasmBytes,crossingSections:sections,
    warmupPerScene:warm,unit:'ms',invalidTimer:invalid,scenes:sets,summary:score},'ValDiRame_1080p.json');
}
async function start(){
  const gl=openGL(canvas);
  if(!gl){
    finish('WebGL 2 non disponibile','Il browser non ha fornito un contesto grafico. Verifica l’accelerazione hardware nelle impostazioni del browser e riaprilo. La prova richiede WebGL 2.');
    return;
  }
  const device=identifyGL(gl);
  $('device').textContent=device.renderer||'WebGL 2 · Nome del dispositivo non disponibile';
  if(gl.drawingBufferWidth!==W||gl.drawingBufferHeight!==H)throw Error('Il browser ha ridotto la risoluzione interna.');
  const response=await fetch('./ford.wasm?v=40');
  if(!response.ok)throw Error('Impossibile caricare la simulazione.');
  const w=(await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports;
  w._initialize();w.reset();w.prepare();await Promise.all([paintTrees(w),loadVillage(w)]);
  const render=createRenderer(gl,w,undefined,mobile),timer=gpuTimer(gl);
  releaseCrowns(w);
  const profiler=diagnose?tracePasses(timer):null;
  if(mobile){w.preset(10);await render.detail()}
  const sets=stages.map(s=>({name:s.name,intervals:[],cpu:[],gpu:[]}));
  if(profiler)for(const set of sets)set.trace=newTrace();
  let index=0,frame=-warm,last=null,completed=0,draining=0;
  bar.max=stages.reduce((n,s)=>n+s.frames,0);
  function tick(now){
    if(stopped)return;
    try{
      if(document.hidden||gl.isContextLost())throw Error('La scheda deve rimanere attiva e visibile.');
      if(gl.drawingBufferWidth!==W||gl.drawingBufferHeight!==H)throw Error('La risoluzione è cambiata.');
      if(last!==null){
        const dt=now-last;
        if(dt<=0)throw Error('L’orologio del browser non è abbastanza preciso.');
        sets[index].intervals.push(dt);
        last=null;completed++;
        if(completed%12===0)bar.value=completed;
        if(frame===stages[index].frames){index++;frame=-warm;}
      }
      const pending=timer.poll();
      if(index===stages.length){
        if(pending&&draining++<30)requestAnimationFrame(tick);
        else display(device,sets,timer.close(),w.memory.buffer.byteLength);
        return;
      }
      const stage=stages[index],set=sets[index];
      if(frame===-warm){
        $('title').textContent=stage.name;
        if(mobile){
          render.reference=stage.reference;
          document.body.classList.add('running');
        }
        w.preset(stage.view);
        if(stage.dog)w.step(0,0,2,0,1);
        if(stage.macro){w.setHour(12.2);w.lens(1)}
        if(stage.rain){
          w.weather(1);
          for(let n=0;n<420;n++)w.step(0,0,0,1/60,1);
        }
      }
      const measuring=frame>=0;
      const run=measuring&&stage.run;
      const start=performance.now();
      w.step(run ? .8 : (measuring&&stage.walk ? 1 : 0),run ? -.6 : 0,run?1:0,1/60,1);
      const [az,pitch,z]=stage.cam;
      if(measuring){
        if(profiler)profiler.begin(frame,index,set);
        else timer.begin(frame,set.gpu);
      }
      const rotation=mobile ? .09*Math.sin(Math.max(0,frame)*Math.PI/96)
        : stage.macro ? .035*Math.sin(Math.max(0,frame)*Math.PI/90) : 0;
      render(W,H,az+rotation,pitch,z,1/60,measuring?profiler?.stage:undefined);
      const elapsed=performance.now()-start;
      if(measuring){
        if(profiler)profiler.end();else timer.end();
        set.cpu.push(elapsed);last=now;
      }
      frame++;
      requestAnimationFrame(tick);
    }catch(error){timer.end();abort(error.message);}
  }
  requestAnimationFrame(tick);
}
start().catch(e=>abort(e.message));
