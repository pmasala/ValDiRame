// Display intervals include submission, the device and browser scheduling.
// Never time the clamped simulation step, or count time spent in a menu.
import {summary,gpuTimer,stats as describe} from './misura.js';
export function intervals(){
  let data;
  function reset(){data={intervals:[],cpu:[],gpu:[],elapsed:0}}
  reset();
  return {
    reset,
    gpu:()=>data.gpu,
    sample(delta,work){
      if(delta>0){
        data.elapsed+=delta;
        data.intervals.push(delta);data.cpu.push(work);
      }
      if(data.elapsed<1500||data.intervals.length<3)return;
      const stats=summary(data);reset();return stats;
    }
  };
}
export function meter(profile=false){
  const label=document.createElement('aside');
  label.id='frameMeter';
  label.setAttribute('aria-label','Prestazioni del gioco');
  const top=document.createElement('strong'),bottom=document.createElement('span');
  const detail=profile?document.createElement('div'):null;
  if(detail){
    label.append(top,bottom,detail);
    label.setAttribute('style','max-width:calc(100vw - 42px);white-space:normal;width:max-content');
  }
  else label.append(top,bottom);
  top.textContent='Misuro gli FPS…';
  document.body.append(label);
  const samples=intervals();
  let stamp=0,frame=0,timer=null,mode,spent;
  const names=['Ombre','Riflesso','Scena','Filtro'];
  let selected=-1,active=false,parts,submission,previous=-1,mark;
  function resetParts(){
    parts=names.map(()=>[]);submission=names.map(()=>[]);previous=-1;
  }
  // A total query and a pass query must never overlap. Sample the total
  // every fourth frame and rotate individual passes on odd frames only.
  function stage(id){
    const now=performance.now();
    if(previous>=0)submission[previous].push(now-mark);
    previous=id<names.length?id:-1;mark=now;
    if(selected<0||!timer)return;
    if(active){timer.end();active=false}
    if(selected===id){timer.begin(0,parts[id]);active=true}
  }
  return {
    stage:profile?stage:undefined,
    connect(gl,driver){
      timer?.end();active=false;selected=-1;
      if(detail)detail.textContent='';
      timer?.close();timer=gl?gpuTimer(gl):null;
      mode=driver;stamp=0;
    },
    begin(now,continuous){
      if(!continuous||!stamp){
        samples.reset();stamp=now;
        if(profile)resetParts();
      }
      selected=profile&&frame%2===1?(frame>>1)%4:-1;
      timer?.poll();
      timer?.begin(frame++,samples.gpu());
    },
    end(now,start,w,h,pages,power,multi){
      timer?.end();active=false;
      const stats=samples.sample(now-stamp,spent||0);
      spent=performance.now()-start;stamp=now;
      if(!stats)return;
      top.textContent=stats.fps.toFixed(1).replace('.',',')+' FPS  ·  P95 '+Math.round(stats.frame.p95)+' ms';
      const gpu=stats.gpu?'  ·  GPU '+Math.round(stats.gpu.median)+' ms':'';
      const cpu=mode==='CPU'?'':'  ·  CPU '+Math.round(stats.cpu.median)+' ms';
      bottom.textContent=mode+'  ·  '+w+'×'+h+cpu+gpu;
      if(Number.isFinite(power))bottom.textContent+=' · '+(multi?'Gruppi':'Singoli')+' · Effetti '+Math.round(power*100)+'%';
      if(detail){
        const measured=parts.some(values=>values.length);
        const values=(measured?parts:submission).map(describe);
        const source=measured?'GPU':'Invio CPU';
        detail.textContent=values.some(Boolean)?source+' · '+names.map((name,i)=>
          name+' '+(values[i]?values[i].median.toFixed(1).replace('.',','):'–')
        ).join(' · ')+' ms':'';
        if(pages)detail.textContent+=' · Rocce '+pages.backend+' · '+pages.visible+'/'+pages.total+
          ' gruppi · '+pages.triangles+' triangoli · '+pages.gpu+' pagine GPU';
        resetParts();
      }
    }
  };
}
