const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export function flight(t){
  const u=.5-.5*Math.cos(t);
  return {slide:-21*u,advance:45*u,rise:3*u,zoom:1+.64*u,x:768+197*u,y:531-183*u};
}
export function lookout(leave){
  const root=document.createElement('section');
  root.id='belvedere';root.hidden=true;
  root.setAttribute('aria-label','Panorama della conca');
  root.innerHTML=`<div class="obiettivo">
  <button data-k="less" aria-label="Allontana">−</button>
  <button data-k="more" aria-label="Avvicina">+</button>
  <button data-k="fit">Intera</button>
  <button data-k="fly">Sorvola</button></div>
  <div class="partenze" hidden>
    <button data-k="riprendi" hidden>Riprendi il gioco</button>
    <button data-k="balcone">Belvedere sud</button>
    <button data-k="borgo">Borgo Alto</button>
    <button data-k="sentiero">Radure del bosco</button>
    <button data-k="ghiaione">Ghiaione</button>
    <button data-k="cima">In vetta</button>
    <button data-k="originale">Valle originale</button>
  </div>
  <button data-k="play" aria-expanded="false">In cammino <span>⌃</span></button>`;
  document.body.append(root);
  const el=k=>root.querySelector('[data-k="'+k+'"]'),menu=root.querySelector('.partenze');
  let cam,dirty=true,started=null,W,H;
  const fingers=new Map();
  function expand(on){
    menu.hidden=!on;el('play').setAttribute('aria-expanded',String(on));
  }
  function stop(){
    started=null;el('fly').textContent='Sorvola';dirty=true;
  }
  function reset(whole=false){
    stop();cam={x:innerWidth<innerHeight?952:768,y:531,zoom:1,whole};
    if(whole)cam.x=768;
    el('fit').textContent=whole?'Riempi':'Intera';
  }
  function scale(f){
    stop();cam.whole=false;el('fit').textContent='Intera';
    cam.zoom=clamp(cam.zoom*f,1,3.8);
  }
  function pan(dx,dy){
    scale(1);
    const fit=Math.max(innerWidth/1536,innerHeight/1062)*cam.zoom;
    cam.x-=dx/fit;cam.y-=dy/fit;
  }
  function end(place){
    stop();root.hidden=true;fingers.clear();document.body.classList.remove('inConca');
    leave(place);
  }
  root.onclick=e=>{
    const k=e.target.closest('button')?.dataset.k;
    if(k==='play')return expand(menu.hidden);
    expand(false);
    if(k==='fit')reset(!cam.whole);
    else if(k==='more'||k==='less')scale(k==='more'?1.26:1/1.26);
    else if(k==='fly'){
      if(started!==null)stop();
      else{reset();started=performance.now();el('fly').textContent='Pausa'}
    }else if(k)end(k);
  };
  root.onwheel=e=>{e.preventDefault();scale(Math.exp(-.0014*e.deltaY))};
  root.onpointerdown=e=>{
    if(e.target!==root)return;
    expand(false);root.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);
  };
  root.onpointerup=root.onpointercancel=root.onlostpointercapture=e=>fingers.delete(e.pointerId);
  root.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;
    fingers.set(e.pointerId,e);
    if(fingers.size>1){
      const other=[...fingers.values()].find(a=>a!==e);
      const dist=a=>Math.hypot(a.clientX-other.clientX,a.clientY-other.clientY);
      scale(dist(e)/Math.max(1,dist(p)));
    }else pan(e.clientX-p.clientX,e.clientY-p.clientY);
  };
  window.addEventListener('keydown',e=>{
    if(root.hidden||e.code==='Tab')return;
    e.stopImmediatePropagation();
    if(e.code==='Escape'){if(menu.hidden)end('balcone');else expand(false)}
    if(e.key==='+'||e.key==='-')scale(e.key==='+'?1.2:1/1.2);
    if(e.code.startsWith('Arrow'))pan(({ArrowLeft:48,ArrowRight:-48})[e.code]||0,({ArrowUp:48,ArrowDown:-48})[e.code]||0);
  },true);
  document.addEventListener('visibilitychange',()=>dirty=true);
  return {
    get active(){return !root.hidden},
    show(resume=false){el("riprendi").hidden=!resume;reset();expand(false);root.hidden=false;document.body.classList.add('inConca')},
    end,
    update(now,w,h,force=false){
      if(!force&&!dirty&&started===null&&w===W&&h===H)return;
      W=w;H=h;dirty=false;
      if(started!==null)cam=flight((now-started)*.00031);
      if(!cam.whole){
        const f=Math.max(w/1536,h/1062)*cam.zoom,x=w/(2*f),y=h/(2*f);
        cam.x=clamp(cam.x,x,1536-x);
        if(started!==null){
          const u=(cam.zoom-1)/.64;
          cam.y-=(1-u)*Math.max(0,471-y*cam.zoom);
          if(w<h)cam.x+=(1-u)*184;
        }else if(cam.zoom===1&&y<471)cam.y=60+y;
        cam.y=clamp(cam.y,y,1062-y);
      }
      return cam;
    }
  };
}
