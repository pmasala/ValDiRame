import {openGL,identifyGL} from './grafica.js';
import {paintTrees} from './botany.js';
import {createRenderer} from './gpu.js';
import {stages,summary,gpuTimer} from './misura.js';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),bar=document.querySelector('progress');
const W=1920,H=1080,warm=30;
let stopped=false;
function finish(title,notice){
  stopped=true;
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
function display(device,sets,invalid,wasmBytes){
  if(invalid)for(const set of sets)set.gpu=[];
  const total={name:'Totale'};
  for(const field of ['intervals','cpu','gpu'])total[field]=sets.flatMap(s=>s[field]);
  for(const set of [...sets,total]){
    const s=set.stats=summary(set),tr=document.createElement('tr');
    for(const text of [set.name,format(s.fps),format(s.frame.p95),format(s.cpu.p95),format(s.gpu?.p95),s.stalls]){
      const cell=document.createElement('td');cell.textContent=text;tr.append(cell);
    }
    document.querySelector('tbody').append(tr);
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
  const note=device.software?'Il browser usa un driver software. ':!device.renderer?'Il nome del driver non è disponibile. ':'';
  finish(format(score.fps)+' FPS medi',note+'La scena con il tempo più alto al 95° percentile è «'+slowest.name+'». A 60 FPS ogni fotogramma ha a disposizione 16,67 ms.');
  $('results').hidden=$('save').hidden=false;
  $('save').onclick=()=>{
    const report={version:'0.6',size:[W,H],device,wasmBytes,crossingSections:sections,warmupPerScene:warm,unit:'ms',invalidTimer:invalid,scenes:sets,summary:score};
    const url=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='ValDiRame_1080p.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  };
}
async function start(){
  const gl=openGL(canvas);
  if(!gl){
    finish('WebGL 2 non disponibile','Il browser non ha fornito un contesto grafico. Verifica l’accelerazione hardware nelle impostazioni del browser e riaprilo. La prova a 1080p richiede WebGL 2.');
    return;
  }
  const device=identifyGL(gl);
  $('device').textContent=device.renderer||'WebGL 2 · Nome del dispositivo non disponibile';
  if(gl.drawingBufferWidth!==W||gl.drawingBufferHeight!==H)throw Error('Il browser ha ridotto la risoluzione interna.');
  const response=await fetch('./ford.wasm');
  if(!response.ok)throw Error('Impossibile caricare la simulazione.');
  const w=(await WebAssembly.instantiate(await response.arrayBuffer())).instance.exports;
  w._initialize();w.reset();w.prepare();paintTrees(w);
  const render=createRenderer(gl,w),timer=gpuTimer(gl);
  const sets=stages.map(s=>({name:s.name,intervals:[],cpu:[],gpu:[]}));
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
        w.preset(stage.view);
        if(stage.rain){
          w.weather(1);
          for(let n=0;n<420;n++)w.step(0,0,0,1/60,1);
        }
      }
      const measuring=frame>=0;
      const run=measuring&&stage.run;
      const start=performance.now();
      w.step(run ? .8 : 0,run ? -.6 : 0,run?1:0,1/60,1);
      const [az,pitch,z]=stage.cam;
      if(measuring)timer.begin(frame,set.gpu);
      render(W,H,az,pitch,z,1/60);
      const elapsed=performance.now()-start;
      if(measuring){timer.end();set.cpu.push(elapsed);last=now;}
      frame++;
      requestAnimationFrame(tick);
    }catch(error){abort(error.message);}
  }
  requestAnimationFrame(tick);
}
start().catch(e=>abort(e.message));
