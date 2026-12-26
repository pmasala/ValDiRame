import {moment,opening,bearing,scentPoint} from './incontri.js?v=57'
import {walks,journal,cartography,echoes} from './sentiero.js?v=57'
import {meadowShot} from './radura.js?v=44'
import {chapters,initial,load,save,next,race,track} from './viaggio.js?v=57'
export function racconto(w,controls,h){
 let store;try{store=localStorage}catch{}
 if(h.prato){
  // The separate rehearsal keeps the campaign save slots intact.
  const data=new Map()
  store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  save(store,{...initial(),n:3,trust:1})
 }
 let close=0,departed=false,marked=false
 let q=load(store),active=false,time=0,waiting=0,warning='',line='',checkpoint=0,alt=false,sail=0
 const hiking=()=>q.leg!=null&&!!walks[q.n]?.[q.leg]
 if(!hiking())delete q.leg
 let atlas=cartography(q),guiding=false,delay=0,echoTime=0
 const r=w.readState, panel=document.createElement('section')
 panel.id='racconto';panel.hidden=true;panel.innerHTML='<small></small><p aria-live="polite"></p><div></div>'
 document.body.append(panel)
 const [title,subtitle,actions]=panel.children
 const entry=()=>chapters[q.n-1],vehicle=()=>!hiking()&&(q.n===6||q.n===8)
 function position(){
   if(w.room(0)>=2||w.room(1)>=2)return null
   return [r(4),r(5),r(7),r(10),r(11),r(13),r(2),r(1),r(69),h.angle()]
 }
 function record(){
   const k=4+6*r(2)
   atlas.point(r(k),r(k+1))
 }
 function commit(){
   record()
   if(active){
     q.elapsed=time;q.sailing=!!sail
     if(hiking())q.here=position()||q.here
     if(!hiking()&&!q.film&&(q.n===3&&q.b===4&&!marked||q.n===4&&q.b>0||q.n===10&&q.b>0&&!q.done))
       q.crossing={pose:position(),departed,close,waiting}
     else delete q.crossing
   }else if(q.outside)q.roam=position()||q.roam
   if(!save(store,q))h.toast('Salvataggio locale non disponibile')
   else atlas.flush()
 }
 function restore(pos){
   if(!Array.isArray(pos)||pos.length!==10||!pos.every(Number.isFinite))return false
   if(!w.resumeTrail(...pos.slice(0,7)))return false
   w.setHour(pos[7]);w.weather(pos[8]);h.face?.(pos[9]);return true
 }
 function place(id,yaw){h.place(id,yaw);if(!q.done)w.pairOnly()}
 const neutral=()=>{meadowShot(w,false);w.direct(0,0,0,0,0,0,0,0,0)}
 function trailStart(){
   const origin={2:109,3:20,5:1,6:26,7:74,8:27,10:29}[q.n]
   // The house preset leaves both feet on the raised floor. An outdoor
   // restore must start with the outside surface contacts instead.
   const outdoors=q.n===2&&!!q.here
   place(outdoors?20:origin,chapters[q.n-2][2]);neutral()
   if(restore(q.here))return
   if(q.n===2){if(outdoors)place(origin,chapters[0][2]);controls.leave()}
   if(q.n===5)w.stageStart(43)
   if(q.n===7){w.direct(6,0,0,0,0,39,0,0,0);neutral()}
 }
 function follow(i){
   if(!active||!hiking()||guiding&&controls.walking())return
   if(r(2))w.step(0,0,2,0,1)
   if(r(3)||r(53))w.step(0,0,8,0,1)
   if(w.room(0)>=2){controls.leave();return}
   const mark=walks[q.n][q.leg],p=i?mark[4]:mark
   controls.go(p[0],p[1]);guiding=true;delay=0;draw()
 }
 // The first beat belongs to Mirtilla. Moving past an encounter is always
 // possible. The diary records only the conversations the player chose.
 let signal=null,phase='',spent=0
 function clearSignal(){
   signal=null;phase='';spent=0
   w.scent(0,0,0,0,0,0,0,0,0,0,0)
 }
 function reply(which){
   const m=moment(q),v=q.meet
   if(!active||!hiking()||!m||!v||v.id!==m.id||v.answer!=null||!v.ready)return
   v.answer=which;v.after=0
   ;(q.found??={})[m.id]=which
   if(m.id===2&&!which||m.id===4&&which)q.trust=Math.min(q.trust+1,4)
   if(m.id===5)h.sound.cue('click')
   if(m.id===6&&which)h.sound.whistle()
   commit();phase='reply';draw()
 }
 function localScene(dt,row){
   const m=moment(q),p=q.meet
   if(m&&!p&&q.found?.[m.id]==null&&w.room(0)<2&&time<2&&r(62)<.24&&r(63)<.35){
     const at=scentPoint(w,r(7),m.id)||scentPoint(w,bearing(w,row),m.id)
     if(at){q.meet={id:m.id,at,age:0,after:0};commit()}
   }
   const v=q.meet
   if(v&&m){
     const [, ,mx,my]=v.at
     const away=Math.hypot(r(4)-mx,r(5)-my)
     if(away>6.8&&!v.over){
       v.over=true;signal=null;phase='';commit();draw()
     }
     if(!v.over){
       const old=v.age,prev=v.after
       v.age+=dt
       if(v.answer!=null)v.after+=dt
       if(old<1.6&&v.age>=1.6){
         if(m.id===2)h.sound.cue('bark',.39)
         if([3,4,5,7].includes(m.id))h.sound.cue('click')
       }
       if(m.id===3&&old<2.1&&v.age>=2.1||m.id===5&&prev<.38&&v.after>=.38)h.sound.cue('click')
       if(m.id===5&&v.answer===1&&prev<3.55&&v.after>=3.55)h.sound.cue('click')
       const knee=m.id===1&&v.answer===1
       const back=(v.age>2.66&&(!v.ready||v.age-v.ready<.72))||knee||m.id===4&&v.answer===0&&v.after<2.1||v.age%4.6>2.66&&v.age%4.6<4.07
       const at=v.at.slice()
       if(knee){
         const yaw=Math.atan2(my-r(5),mx-r(4))
         at[0]=r(4)+.79*Math.cos(yaw);at[1]=r(5)+.79*Math.sin(yaw)
       }
       const pose=v.answer===0&&m.id===4?5:v.answer===0&&m.id===2?3:m.pose
       w.scent(pose,m.id,...at,v.age,+back,(v.answer??-1)+1,v.after)
       // Let the turn finish on uneven ground before the first subtitle.
       // Picking up the controls, waiting the dog or a blocked approach
       // must never strand a conversation.
       if(!v.ready&&v.age>=3.45){
         const yaw=Math.atan2(r(5)-r(11),r(4)-r(10))
         const facing=Math.cos(yaw-r(13))>.98&&Math.abs(r(113))<.25
         if((r(112)&&r(115)&&facing)||v.age>=5.2)v.ready=v.age
       }
       const screen=!v.ready?'notice':v.answer==null?'ask':v.after<3.75?'reply':v.after<7.85?'answer':'done'
       if(screen==='done'){
          v.over=true;signal=null;phase='';spent=time=0;commit();draw()
       }else{
          if(phase!==screen){phase=screen;draw()}
          return true
       }
     }
   }
   if(v?.over){v.age+=dt;if(v.answer!=null)v.after+=dt}
   const still=!controls.walking()&&!r(2)&&!r(3)&&!r(53)&&!r(88)&&r(62)<.22&&w.room(0)<2
   if(!still){signal=null;spent=0}
   else{
     spent+=dt
     if(!signal&&spent>.12){
       const choice=row[4]&&q.n===3&&q.found?.[2]===1?row[4]:row
       signal=scentPoint(w,bearing(w,choice),0)
       if(!signal)spent=-.65
     }
   }
   const guest=v&&Math.hypot(r(4)-v.at[2],r(5)-v.at[3])<12?v.id:0
   const aim=signal||[r(10),r(11),r(4),r(5),0]
   const back=spent%5.3>2.35&&spent%5.3<3.86
   // An actor stays at their original mark while the dog's gaze moves on.
   const sceneMark=guest?v.at.slice(2):aim.slice(2)
   w.scent(signal?1:0,guest,aim[0],aim[1],...sceneMark,spent,+back,(v?.answer??-1)+1,v?.after||0,
     aim[2],aim[3],v?.age||0)
   if(phase==='quiet'&&time>=2.45){phase='';draw()}
   return false
 }
 function trailStep(dt){
   w.direct(0,1,0,+(q.trust>1),0,0,0,0,0)
   const row=walks[q.n][q.leg]
   const near=p=>p&&Math.hypot(r(4)-p[0],r(5)-p[1])<1.32
   const other=near(row[4])
   if((near(row)||other)&&w.room(0)<2){
     controls.reset();guiding=false
     if(row[4]){
       q.choices??={}
       q.choices[q.n]=other?1:0
     }
     if(q.n===3&&q.leg===0)h.sound.cue('bark',-.33)
     if(q.n===7&&q.leg===2)h.sound.cue('bell')
     if(q.n===6&&q.leg===2)w.weather(1)
     if(q.n===7&&q.leg===1)w.weather(0)
     delete q.meet;clearSignal()
     q.leg++;time=echoTime=0
     if(!hiking()){
       delete q.leg;delete q.here
       location()
     }
     commit();draw()
   }else if(localScene(dt,row)){
     // Dialogue has its own timing.
   }else if(guiding&&!controls.walking()){guiding=false;draw()}
   else if(echoTime>0){
     echoTime-=dt
     if(echoTime<=0)message('')
   }else{
     if(guiding?(delay+=dt)>2.8:time>8)message('')
     if(time>2.8){
       const i=echoes.findIndex(([n,l,x,y,radius],k)=>n===q.n&&l===q.leg&&!q.memories?.includes(k)&&Math.hypot(r(4)-x,r(5)-y)<radius)
       if(i>=0){
         q.memories??=[];q.memories.push(i)
         echoTime=5.8;message(echoes[i][5]);commit()
       }
     }
   }
   if(checkpoint>3){checkpoint=0;commit()}
 }

 const btn=(s,fn)=>{const a=document.createElement('button');a.textContent=s;a.onclick=fn;actions.append(a)}
 function message(s){if(line!==s){subtitle.textContent=line=s;subtitle.hidden=!s}}
 function draw(){
  const [name,,,,beats,script]=entry(),state=beats[q.b]
  if(hiking()){
    const mark=walks[q.n][q.leg]
    title.hidden=true;title.textContent='';actions.replaceChildren()
    const m=moment(q),v=q.meet
    if(m&&v&&!v.over){
      if(!v.ready){message('');return}
      if(v.answer==null){
        message(opening(q,m))
        m.options.forEach(([label],i)=>btn(label,()=>reply(i)))
      }else message(m.options[v.answer][v.after<3.75?1:2])
      return
    }
    if(!guiding&&(m&&!v&&q.found?.[m.id]==null&&time<2||time<2.45)){
      phase='quiet';message('');return
    }
    message(mark[2])
    if(!guiding){
      btn(mark[3],()=>follow(0))
      if(mark[4])btn(mark[4][2],()=>follow(1))
    }
    return
  }
  title.textContent=q.done?'Val di Rame  ·  Fine':q.film?'':name
  title.hidden=!!q.film||!!(q.n===10&&q.b&&!q.done)
  message(q.done?'Il secondo ombrello può aspettare domani.':q.film?script[0]:q.n===4&&q.b===1&&q.trust>1?'Mirtilla ti precede e torna a cercare il tuo ginocchio.':state[0])
  actions.replaceChildren()
  document.body.classList.toggle('scena',q.film)
  document.body.classList.toggle('mezzo',vehicle()&&!q.film)
  document.body.classList.toggle('silenzio',q.n===10&&q.b>0&&!q.film&&!q.done)
  if(q.done){btn('Esplora la valle',explore);return}
  if(q.film){btn('Salta',finish);return}
  if(q.n===10&&q.b)return
  if(q.n===6&&sail){message('');return}
  if(q.n===8&&sail){message('Trascina Cammina in avanti per remare. Lascia i remi oltre la boa.');return}
  state.slice(1).forEach((a,i)=>btn(a,()=>choose(i)))
 }
 function location(){
  const [name,preset,yaw]=entry()
  let loc=preset,az=yaw
  if(q.n===3&&(q.b===4||q.film)){loc=1;az=-1.28}
  if(q.n===10&&(q.film||q.done)){loc=109;az=1.75}
  close=0;departed=false;marked=q.n===3&&q.b===4
  place(loc,az);w.stageStart(marked?34:q.n);controls.reset()
  if(q.n===1)w.setHour(q.b?18.9:7.35)
  if(q.n===6||q.n===5)w.weather(1)
  if(q.n===9||q.n===10)w.setHour(19.73)
  if(q.n===10&&!q.film&&!q.done&&q.b)controls.go(-48.9,-6.32)
  if(q.n===4&&q.b===1)controls.go(-2,3.8)
  if(q.n===4&&q.b===2&&!q.film)w.stageStart(42)
  if(q.n===4&&q.film)w.stageStart(43)
  if(q.n===3&&q.b===3)w.offerBranch(0)
 }
 function enter(fresh=false,boot=false){
  if(fresh){const serial=q.serial;q=initial();q.serial=serial;atlas=cartography(q)}
  controls.reset()
  clearSignal();guiding=false;checkpoint=echoTime=0
  active=true;panel.hidden=false;waiting=0;warning='';alt=false
  time=Number.isFinite(q.elapsed)?q.elapsed:0
  sail=q.sailing?1:0
  if(hiking())trailStart()
  else location()
  if(!hiking()&&q.n===1&&q.film&&w.room(0)>=2)controls.leave()
  if(!hiking()&&q.crossing&&restore(q.crossing.pose)){
    const c=q.crossing
    close=c.close;departed=c.departed;waiting=c.waiting
    if(q.n===3){marked=false;controls.go(-10.08,3.3)}
    if(q.n===4&&q.b===2&&departed)controls.go(1,-5.7)
  }
  if(!hiking()&&vehicle())w.direct(q.n,q.b,+q.film,+(q.trust>1),time,q.s,q.lane,track(q.s),0)
  if(boot&&q.outside){
    active=false;panel.hidden=true;controls.reset();neutral()
    if(!restore(q.roam)&&!hiking()&&q.n===8)place(q.s>24?29:27,1.56)
  }else{
    q.outside=false;delete q.roam
    draw()
  }
  commit()
 }
 function leave(){
  if(!active)return
  commit()
  clearSignal();active=false;guiding=false;h.sound.riverScene?.(0,false,0,0);panel.hidden=true;controls.reset()
  document.body.classList.remove('scena','mezzo','silenzio')
  neutral()
 }
 function explore(){
   if(!active){enter();return}
   leave()
   q.outside=true
   // Leave a boat at a bank, and a conversation outside the meeting room.
   if(!hiking()&&q.n===8)place(q.s>24?29:27,1.56)
   if(!hiking()&&q.n===9)place(29,-1.7)
   if(q.n===1&&q.film&&w.room(0)>=2)controls.leave()
   commit()
 }
 function finish(){
  if(!active||!q.film)return
  const old=q.n
  clearSignal();delete q.meet
  next(q);time=waiting=sail=0;warning='';guiding=false;checkpoint=0
  if(!q.done&&walks[q.n]){
    q.leg=0;delete q.here
    document.body.classList.remove('scena','mezzo','silenzio')
    neutral()
    if(old===9){place(29,-1.7);w.setHour(19.75)}
    if(old!==1)controls.reset()
    if(old===1&&w.room(0)>=2&&!controls.walking())controls.leave()
    if(old===6)w.weather(1)
  }else location()
  commit();draw()
 }
 function choose(i){
  if(!active||q.done||q.film||time<.3||sail||hiking())return
  if(q.n===6||q.n===8&&!q.b){sail=1;commit();draw();return}
  if(q.n===3&&q.b===3&&r(88)){message('Il bastone le piace ancora.');return}
  if(q.n===3&&q.b===1&&time<2.23||q.n===3&&q.b===2&&time<1.38)return
  if(q.n===3&&q.b===4&&!marked){
    if(!controls.walking())controls.go(-10.08,3.3)
    message('Segui il sentiero fino alla riva.');return
  }
  if(q.n===3&&q.b===2){const res=w.offerBranch(h.angle());if(res<=0){place(10,0);w.offerBranch(0)}}
  if(q.n===4&&q.b){
   if(q.b===2&&!departed||q.b===1&&close<1)return
   if(controls.walking()){message('Il sentiero serpeggia tra i sassi.');return}
   const [tx,ty]=q.b===1?[-2,3.8]:[1,-5.7]
   if(Math.hypot(r(4)-tx,r(5)-ty)>1.32){controls.go(tx,ty);message('Riprendi il sentiero lungo i sassi.');return}
  }
  if(q.n===2&&q.b===2)h.sound.whistle()
  if(q.n===7&&q.b<2){if(r(88))w.stopPlay();w.throwToy(2,h.angle())}
  const before=q.b,notice=next(q,i)
  if(notice){message(notice);return}
  if(q.n===3&&q.b===4&&!q.film){
    marked=false;controls.go(-10.08,3.3);h.sound.cue('bark',-.44)
  }
  if(q.n===1&&q.b===1)w.setHour(18.9)
  if(q.n===1&&before===1)h.sound.cue('keys')
  if(q.n===1&&q.film)controls.leave()
  if(q.n===4&&q.b===1){controls.go(-2,3.8);if(q.trust>1)w.step(0,0,16,0,1)}
  if(q.n===4&&q.b===2&&!q.film){controls.reset();departed=false}
  if(q.n===5&&q.b>=3)h.sound.cue('click')
  if(q.n===7&&before===2)w.stopPlay()
  if(q.n===10)controls.go(-48.9,-6.32)
  if(q.n===9&&q.film)h.sound.cue('bell')
  time=waiting=0;commit();draw()
 }
 function step(dt,x,y,side,back){
  record()
  if(!active){
    if((checkpoint+=dt)>3){checkpoint=0;if(q.outside||atlas.flush())commit()}
    return
  }
  const before=time
  time+=dt;checkpoint+=dt
  if(hiking()){trailStep(dt);return}
  if(q.n===3&&q.b===4&&!marked&&!q.film){
    message('Fra gli alberi, due abbai e un tonfo.')
    if(Math.hypot(r(4)+10.08,r(5)-3.30)<.88){
      controls.reset();marked=true;w.stageStart(34);draw()
    }
  }
  if(q.n===4&&!q.film){
    if(q.b===1&&Math.hypot(r(4)+2,r(5)-3.8)<1.32&&!controls.walking())close=Math.min(1,close+dt/(q.trust>1?.68:1.48))
    if(q.b===2&&!departed&&time>=1.8){departed=true;controls.go(1,-5.7)}
  }
  if(q.n===3&&q.film||q.n===4)h.sound.riverScene?.(q.n,q.film,before,time)
  else h.sound.riverScene?.(0,false,0,0)
  if(checkpoint>3){checkpoint=0;if(sail||q.film||atlas.flush())commit()}
  if(q.film){
   const lines=entry()[5],duration=entry()[3]
   message(q.n===3?(time>13.7&&time<15.45?'«Grazie, eh.»':''):lines[Math.min(lines.length-1,Math.floor(time/duration*lines.length))])
   if(time>=duration){finish();return}
  }else if(!q.done){
   if(q.n===5&&q.b===1&&time>1.3&&!alt){alt=true;h.sound.cue('bark',.14)}
   if(q.n===6&&sail){
    const event=race(q,dt,-side,back>.38)
    const dir=track(q.s)>q.lane?-1:1
    if(event==='bark')h.sound.cue('bark',dir)
    if(event==='retry'){warning='Di nuovo ai larici';time=0}
    if(event==='end'){next(q);time=sail=0;commit();draw()}
    else message(q.miss>=2?(dir>0?'Due abbai  →':'←  Due abbai'):time<1?warning:'')
   }else if(q.n===8&&sail){
    q.s=Math.min(48,q.s+Math.max(0,-back)*dt*6.4)
    q.lane=Math.max(-4,Math.min(4,q.lane+side*dt*2.7))
    if(q.s>24)message('La boa è alle spalle. Si sente una voce fra i remi.')
    if(q.s>24&&Math.abs(back)<.08){sail=time=0;next(q);commit();draw()}
   }else if(q.n===10&&q.b){
    const gap=Math.hypot(r(4)+49,r(5)+1.56)
    if(gap<4&&!controls.walking()&&Math.hypot(x,y)<.03)waiting+=dt
    else waiting=0
    q.s=Math.min(1,Math.max(0,(waiting-1.6)/1.6))
    if(waiting>3.32){next(q);time=0;location();commit();draw()}
   }
  }
  meadowShot(w,q.n===3&&!q.film&&!marked)
  w.direct(q.n,q.b,+q.film,+(q.trust>1),time,q.n===4&&q.b===1?close:q.n===3&&q.b===4?+marked:q.s,q.lane,track(q.s),+(q.miss>=2))
 }
 return {get active(){return active},get vehicle(){return active&&vehicle()},get film(){return active&&q.film},get silence(){return active&&q.n===10&&q.b&&!q.film},
   get encounter(){return active&&hiking()?q.meet:null},get posing(){return active&&!hiking()&&!q.film&&((q.n===3&&(q.b<3||q.b===4&&marked))||(q.n===4&&q.b===2&&!departed))},get chapter(){return hiking()?0:q.n},get walkingStory(){return hiking()},get atlas(){return atlas.map},
   get exploring(){return !active},get done(){return q.done},
   enter,leave,step,explore,flush:commit,primary(){actions.firstElementChild?.click()},
   get diary(){return journal(q)},get current(){return hiking()?'In cammino':entry()[0]}}
}
