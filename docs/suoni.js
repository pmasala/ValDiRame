// Local synthesis. The sound stage follows the same positions as the camera.
export function soundscape(){
  let ctx,volume,river,air,shower,leaves,buffer,enabled=false;
  const nextBrush=[0,0];
  let drip=0,chirp=0,bell=0,steps=[0,0],paused=false,shakeCount=0,nextSniff=0;
  function channel(level,pan=0){
    const gain=ctx.createGain(),panner=ctx.createStereoPanner();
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
    if(ctx)volume.gain.setTargetAtTime(enabled&&!paused?.52:0,ctx.currentTime,.12);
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
  function toggle(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      ctx=new Audio();volume=ctx.createGain();volume.gain.value=0;volume.connect(ctx.destination);
      buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
      const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      river=noise(3350,.01);air=noise(410,.04);
      shower=noise(7200,0,true,.21);leaves=noise(1540,0,true,-.33);
    }
    enabled=!enabled;
    if(enabled)ctx.resume().catch(()=>{});
    fade();return enabled;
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
  function update(sim,actors,active,yaw){
    if(!ctx||!enabled||paused)return;
    const a=actors[active],now=ctx.currentTime;
    const t=sim.readState(0),phase=sim.readState(1);
    const nearWater=Math.exp(-Math.max(0,sim.bank(a.x,a.y))*.12);
    const rain=sim.readState(65),wind=sim.currentAt(a.x,a.y),strength=Math.abs(wind);
    air.gain.gain.setTargetAtTime(.117*strength,now,.22);
    air.filter.frequency.setTargetAtTime(280+310*strength,now,.29);
    air.panner.pan.setTargetAtTime(.48*wind*(.96*Math.cos(yaw)-.28*Math.sin(yaw)),now,.32);
    leaves.gain.gain.setTargetAtTime(.032*strength*(1+Math.min(1,Math.abs(a.y)/31)),now,.14);
    shower.gain.gain.setTargetAtTime(.104*rain,now,.28);
    if(now>drip&&rain>.12){
      rustle(2270+4400*Math.random(),.063*rain,Math.random()*1.8-.9,0,.098);
      drip=now+.06+Math.random()*.23;
    }
    river.gain.gain.setTargetAtTime(.016+.146*nearWater,now,.23);
    river.panner.pan.setTargetAtTime(Math.tanh((sim.river(a.x)-a.y)*.4)*Math.cos(yaw)*.86,now,.18);
    if(now>chirp&&rain<.58){
      const night=phase<6||phase>19,hz=night?3950:1610+Math.random()*1260, pan=Math.random()*1.7-.85;
      for(let j=0;j<(night?5:3);j++)tone(hz*(j%2?1.13:1),pan,night?.018:.039,night?.066:.185,j*.132,hz*(night?.98:1.51));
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
      const wood=Math.abs(p.x+49)<1.6&&Math.abs(p.y+2.66)<8.5;
      if(wood)tone(i?348:270,pan,level*.47,.103,0,166);
      const shot=noise(wet?3600:wood?1180:740,level,false,pan);
      shot.gain.gain.exponentialRampToValueAtTime(.0001,now+(wet?.36:.18));shot.sound.stop(now+.4);
      tone(wet?660:130,pan,level*.7,.104,0,wet?340:60);
    });
  }
  return {toggle,update,pause(x){paused=x;fade()},whistle(){tone(1080,.12,.17,.22,0,1550);tone(1540,.12,.11,.32,.18,1080)}};
}
