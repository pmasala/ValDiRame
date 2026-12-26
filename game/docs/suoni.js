// Local synthesis. The sound stage follows the same positions as the camera.
import {houses as existing} from './case.js';
import {lodges} from './libro.js';
const houses=existing.concat(lodges);
export function soundscape(){
  let ctx,volume,river,air,shower,leaves,buffer,enabled=false;
  const nextBrush=[0,0];
  let fire,crackle=0,latch=0,localBell=0;
  let drip=0,chirp=0,bell=0,steps=[0,0],paused=false,shakeCount=0,nextSniff=0;
  function channel(level,pan=0){
    const gain=ctx.createGain();
    if(!ctx.createStereoPanner){
      gain.connect(volume);
      return {gain,panner:{pan:{setTargetAtTime(){}}}};
    }
    const panner=ctx.createStereoPanner();
    panner.pan.value=Math.min(1,Math.max(-1,pan));
    gain.gain.value=level; gain.connect(panner).connect(volume); return {gain,panner};
  }
  function noise(freq,level,loop=true,pan=0){
    const bus=channel(level,pan),sound=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    sound.buffer=buffer;sound.loop=loop;filter.type='lowpass';filter.frequency.value=freq;
    sound.connect(filter).connect(bus.gain);sound.start(0,Math.random()*1.5);
    return {...bus,sound,filter};
  }
  function fade(){
    if(ctx)volume.gain.setTargetAtTime(enabled&&!paused?.76:0,ctx.currentTime,.045);
  }
  function tone(hz,pan,level,duration,delay=0,end=hz){
    if(!enabled||!ctx||paused)return;
    const start=ctx.currentTime+delay;
    const o=ctx.createOscillator(),bus=channel(.0001,pan);
    o.frequency.setValueAtTime(hz,start); o.frequency.exponentialRampToValueAtTime(end,start+duration);
    bus.gain.gain.exponentialRampToValueAtTime(level,start+.018);
    bus.gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    o.connect(bus.gain);o.start(start);o.stop(start+duration+.01);
  }
  // The host binds one controller for the lifetime of the page. Offline
  // recordings may still call toggle directly without DOM events.
  const key='rame.suoni';
  let wanted=false,notice=()=>{},pending=false,confirm=false,initial=false;
  const running=()=>!!ctx&&ctx.state==='running';
  function ready(){
    if(!enabled||!running())return;
    if(confirm&&!paused){
      confirm=false;
      // The collar moves as Mirtilla raises her head.
      rustle(1700,.17,.08,.05,.22);
      tone(1760,.09,.082,.39,.09,1740);
      tone(2730,.09,.035,.28,.14,2680);
    }
    if(pending){pending=false;notice('Suoni della valle attivi')}
  }
  function failed(){
    if(!enabled||running())return;
    pending=false;
    notice('Audio in attesa. Tocca di nuovo il gioco.');
  }
  function start(manual=false){
    if(!wanted)return;
    try{
      if(!ctx||ctx.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio){wanted=false;notice('Audio non disponibile in questo browser');return}
        ctx=new Audio();
        volume=ctx.createGain();volume.gain.value=0;volume.connect(ctx.destination);
        buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
        const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        fire=noise(590,0);river=noise(3350,.01);air=noise(410,.04);
        shower=noise(7200,0,true,.21);leaves=noise(1540,0,true,-.33);
        ctx.addEventListener?.('statechange',ready);
        enabled=false;
      }
      if(!enabled){
        enabled=true;confirm=initial;pending=manual&&initial;fade();
      }
      // Never wait for a fetch or a timer before calling resume on touch.
      if(!running())Promise.resolve(ctx.resume()).then(ready,failed);
      ready();
    }catch{
      enabled=false;pending=false;
      try{ctx?.close?.()?.catch(()=>{})}catch{}
      ctx=volume=null;
      notice('Audio non disponibile. Riprova da Pausa.');
    }
  }
  function toggle(){
    wanted=!enabled||!running();
    try{window.localStorage.setItem(key,wanted?'1':'0')}catch{}
    if(wanted)start(true);
    else{enabled=pending=confirm=false;fade();notice('Audio disattivato')}
    return enabled;
  }
  function bind(report){
    if(initial)return;
    initial=true;notice=report;wanted=true;
    try{wanted=window.localStorage.getItem(key)!=='0'}catch{}
    function unlock(e){
      if(!wanted||document.hidden||e.code==='KeyB'||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.target?.closest?.('#audio,[data-audio-control]'))return;
      if(!enabled||!running())start();
    }
    for(const ev of ['pointerdown','pointerup','touchend','click','keydown'])
      document.addEventListener(ev,unlock,{capture:true,passive:true});
    function restore(){
      if(wanted&&enabled&&!document.hidden&&!running())start();
    }
    document.addEventListener('visibilitychange',restore);
    window.addEventListener('pageshow',restore);
  }
  function rustle(freq,level,pan,delay,duration){
    const bus=channel(.0001,pan),sound=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    const at=ctx.currentTime+delay;
    sound.buffer=buffer;filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=.78;
    sound.connect(filter).connect(bus.gain);
    bus.gain.gain.setValueAtTime(.0001,at);
    bus.gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level),at+.029);
    bus.gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    sound.start(at,Math.random()*1.5,duration);
  }
  let play=0,pawUp=false,rush=1
  // Real-time event crossings use simulation time. A skipped scene cannot
  // leave a queue of future splashes playing over the next objective.
  function riverScene(ch,film,old,t){
    rush=ch===4?(film?Math.max(.15,1.44-1.6*t):1.66):ch===3?(.52+.28*Math.min(1,t/7)):1
    if(!ctx||!enabled||paused||!film)return
    const cross=mark=>old<mark&&t>=mark
    if(ch===4){
      if(cross(.41)||cross(1.43))rustle(740,.12,.17,0,.62)
      if(cross(3.85)||cross(4.21)||cross(4.64)){
        tone(395,.57,.12,.21,0,213);rustle(820,.095,.57,0,.13)
      }
      return
    }
    if(ch!==3)return
    for(const [stamp,pan,level] of [[1.16,-.6,.24],[1.58,-.34,.19],[7.53,.1,.56],[7.89,-.06,.29],[8.19,.18,.38]]){
      if(!cross(stamp))continue
      rustle(480,level,pan,0,.4)
      for(let j=0;j<7;j++){
        rustle(1550+470*j,level*(.65-.063*j),pan+.21*Math.sin(j*4),.021*j,.24+.018*j)
        tone(304+j*54,pan,.077*level,.122,.043*j,513+j*92)
      }
    }
    if(cross(3.68)||cross(4.84))rustle(1340,.11,.07,0,.13)
    for(const stamp of [8.52,8.69,8.88,11.44,11.63,11.82,12.01,12.2,12.43]){
      if(cross(stamp))rustle(925,.114,.21,0,.11)
    }
    for(let i=0;i<13;i++)if(cross(12.88+i*.077)){
      const pan=.42*Math.sin(2.46*i)
      rustle(2140+i*129,.22-i*.009,pan,0,.173)
      tone(810+18*i,pan,.016,.083,.012,1380)
    }
    if(cross(15.91)){tone(355,.12,.13,.106,0,619);tone(595,.12,.086,.092,.057,219);rustle(1070,.208,.12,0,.174)}
  }
  function update(sim,actors,active,yaw){
    if(!ctx||!enabled||paused)return;
    const a=actors[active],now=ctx.currentTime;
    const t=sim.readState(0),phase=sim.readState(1);
    const nearWater=Math.exp(-Math.max(0,sim.bank(a.x,a.y))*.12);
    const room=sim.room(active),indoor=room>=2,volumeOut=indoor?sim.readState(80):1;
    const rain=sim.readState(65)*volumeOut,wind=sim.currentAt(a.x,a.y)*volumeOut,strength=Math.abs(wind);
    const hut=houses[sim.readState(84)];
    const [fx,fy,fz]=hut?.fire??[-50.3,26.52,4.065];
    const fireDistance=Math.hypot(a.x-fx,a.y-fy,a.z-fz);
    const warmth=(indoor?(room===2?1:.52):.22*sim.readState(80))*Math.exp(-.32*fireDistance);
    const direction=(x,y)=>Math.tanh(((y-a.y)*Math.cos(yaw)-(x-a.x)*Math.sin(yaw))*.65);
    const paw=sim.readState(98)>.52;
    if(paw&&!pawUp){
      const pan=direction(actors[1].x,actors[1].y);
      // A tiny collar chime and soft movement of fur as the paw comes up.
      rustle(1430,.089,pan,0,.24);
      tone(1756,pan,.029,.31,.05,1739);
      tone(2730,pan,.011,.26,.092,2697);
    }
    pawUp=paw;
    const action=sim.readState(88);
    if(action!==play){
      const pan=direction(actors[1].x,actors[1].y);
      if(action===4)rustle(740,.19,pan,0,.24);
      if(action===5||action===7)rustle(1090,.15,pan,0,.19);
      if((action===2||action===7)&&sim.readState(95)===0){
        tone(845,pan,.042,.12,.17,1210);
        tone(1210,pan,.034,.14,.26,713);
      }
      play=action;
    }
    const stove=direction(fx,fy);
    fire.gain.gain.setTargetAtTime(.43*warmth,now,.17);
    fire.panner.pan.setTargetAtTime(stove,now,.18);
    if(warmth>.04&&now>crackle){
      rustle(1250+Math.random()*2400,.32*warmth,stove,0,.103);
      rustle(860,.14*warmth,stove,.072,.16);
      crackle=now+.073+Math.random()*.38;
    }
    const event=sim.readState(81);
    if(event!==latch){
      latch=event;
      if(event){
        const big=sim.readState(82)<2;
        tone(big?168:367,0,.09,.16,0,96);
        rustle(big?570:1840,.164,0,.012,.162);
        tone(big?286:562,.1,.049,.4,.094,big?152:372);
        rustle(big?375:1100,.29,0,big?.54:.39,.19);
      }
    }
    // A small bell at the left eave. Wind is sampled outside the wind shadow.
    const bx=hut?hut.x+hut.s*1.27:-44.58,by=hut?hut.y-hut.s*3.4:21.66;
    const distance=Math.hypot(a.x-bx,a.y-by);
    if(distance<24&&now>localBell&&Math.abs(sim.currentAt(bx,by-2))>.18){
      const pan=direction(bx,by),gain=.112*volumeOut*Math.exp(-distance/9);
      for(const [j,hz] of [738,1493,2228].entries())tone(hz,pan,gain/(1+j),2.1,j*.014);
      localBell=now+3.1+Math.random()*3;
    }
    air.gain.gain.setTargetAtTime(.117*strength,now,.22);
    air.filter.frequency.setTargetAtTime(280+310*strength,now,.29);
    air.panner.pan.setTargetAtTime(.48*wind*(.96*Math.cos(yaw)-.28*Math.sin(yaw)),now,.32);
    leaves.gain.gain.setTargetAtTime(.032*strength*(1+Math.min(1,Math.abs(a.y)/31)),now,.14);
    shower.gain.gain.setTargetAtTime(.104*rain,now,.28);
    if(now>drip&&rain>.12){
      rustle(2270+4400*Math.random(),.063*rain,Math.random()*1.8-.9,0,.098);
      drip=now+.06+Math.random()*.23;
    }
    river.gain.gain.setTargetAtTime((.016+.146*nearWater)*volumeOut*rush,now,.23);
    river.filter.frequency.setTargetAtTime(340+3010*volumeOut,now,.24);
    river.panner.pan.setTargetAtTime(Math.tanh((sim.river(a.x)-a.y)*.4)*Math.cos(yaw)*.86,now,.18);
    if(now>chirp&&rain<.58){
      const night=phase<6||phase>19,hz=night?3950:1610+Math.random()*1260, pan=Math.random()*1.7-.85;
      for(let j=0;j<(night?5:3);j++)tone(hz*(j%2?1.13:1),pan,(night?.018:.039)*volumeOut,night?.066:.185,j*.132,hz*(night?.98:1.51));
      chirp=now+(night?1.2:3)+Math.random()*3;
    }
    if(now>bell&&strength>.54){
      const l=.076*strength*Math.exp(-Math.hypot(a.x-42,a.y-22)/43);
      for(const [j,hz] of [587,880,1174].entries())tone(hz,Math.tanh(((22-a.y)*Math.cos(yaw)-(42-a.x)*Math.sin(yaw))*.19),l/(1+j),2.8,j*.31);
      bell=now+7+Math.random()*8;
    }
    const panOf=p=>Math.tanh(((p.y-a.y)*Math.cos(yaw)-(p.x-a.x)*Math.sin(yaw))*.66);
    const dog=actors[1],panDog=panOf(dog);
    const proximity=Math.exp(-Math.hypot(dog.x-a.x,dog.y-a.y)/6);
    if(sim.readState(55)!==shakeCount){
      shakeCount=sim.readState(55);
      if(sim.readState(52)===5)for(let k=0;k<8;k++)
        rustle(2200+180*(k%3),.19*proximity*(1-k/11),panDog,k*.105,.23);
    }
    if(sim.readState(57)>.65&&now>nextSniff){
      rustle(1250,.069*proximity,panDog,0,.19);
      rustle(1680,.056*proximity,panDog,.24,.14);
      nextSniff=now+1.35;
    }
    actors.forEach((p,i)=>{
      const contact=sim.readState(71+i);
      if(contact>.055&&now>=nextBrush[i]){
        rustle(1580+530*contact,.095*contact*Math.exp(-Math.hypot(p.x-a.x,p.y-a.y)/5),panOf(p),0,.135);
        nextBrush[i]=now+.094;
      }
      const count=Math.floor(p.stride/Math.PI);
      if(steps[i]===count)return;
      steps[i]=count;if(!count)return;
      const wet=p.z<-.01,pan=panOf(p);
      const level=(i?.069:.16)*Math.exp(-Math.hypot(p.x-a.x,p.y-a.y)/5);
      const wood=sim.room(i)>=2||Math.abs(p.x+49)<1.6&&Math.abs(p.y+2.66)<8.5;
      if(wood)tone(i?348:270,pan,level*.47,.103,0,166);
      const shot=noise(wet?3600:wood?1180:740,level,false,pan);
      shot.gain.gain.exponentialRampToValueAtTime(.0001,now+(wet?.36:.18));shot.sound.stop(now+.4);
      tone(wet?660:130,pan,level*.7,.104,0,wet?340:60);
    });
  }
  return {toggle,bind,get active(){return enabled&&running()},update,riverScene,cue(kind,pan=0){
    if(!enabled||!ctx||paused)return;
    if(kind==='keys'){
      rustle(610,.31,-.13,0,.135);
      for(const [delay,hz] of [[.008,2170],[.041,3420],[.084,1860],[.17,2910]]){
        tone(hz,-.13,.098,.28,delay,hz*.97);
        rustle(3950,.18,-.13,delay,.073);
      }
    }
    if(kind==='bark')for(const s of [0,.28]){tone(530,pan,.22,.11,s,240);rustle(1140,.24,pan,s,.12)}
    if(kind==='click')rustle(2300,.26,0,0,.082);
    if(kind==='bell')for(const f of [660,1330,1890])tone(f,0,.125,1.52,0,f);
  },pause(x){if(paused!==x){paused=x;fade();if(!x)ready()}},whistle(){tone(1080,.12,.17,.22,0,1550);tone(1540,.12,.11,.32,.18,1080)}};
}
