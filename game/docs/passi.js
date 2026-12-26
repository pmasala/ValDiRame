// Use the same camera and physical movement as the manual controls.
import {houses as existing} from './case.js';
import {lodges} from './libro.js';
const houses=existing.concat(lodges);
export function screenPoint(w,W,H,x,y,z){
  const c=new Float32Array(w.memory.buffer,w.sceneData(),12);
  const component=j=>(x-c[0])*c[j]+(y-c[1])*c[j+1]+(z-c[2])*c[j+2];
  const depth=component(3);
  if(depth<=.08)return null;
  const f=w.readState(83)/depth;
  return [W/2+component(6)*f,H/2-component(9)*f];
}
export function groundPoint(w,W,H,u,v,requireHit=false){
  const r=w.readState,f=r(83);
  if(!f)return null;
  const c=new Float32Array(w.memory.buffer,w.sceneData(),12);
  const [dx,dy,dz]=[0,1,2].map(j=>c[j+3]+(u-.5)*W/f*c[j+6]+(.5-v)*H/f*c[j+9]);
  const i=r(2),k=4+6*i,room=w.room(i)>=2,z=r(k+2);
  // Intersect the actual slope outside and the current floor inside.
  for(let t=.12;t<(room||(requireHit&&dz>0)?85:840);t+=t<85?.12:.36){
    const x=c[0]+t*dx,y=c[1]+t*dy;
    if(c[2]+t*dz<=(room?z:Math.max(w.walkHeight(x,y),0)))return [x,y];
  }
  return requireHit?null:[c[0]+dx*36,c[1]+dy*36];
}
const red={id:2,x:-49,y:22,z:3.5,s:1,b:0,u:0,a:4.1};
const homes=[red,...houses];
function entrance(h){
  return {x:h.x-h.s*h.u,y:h.y-h.s*h.b,s:h.s,id:h.id};
}
export function entry(w,yaw){
  const r=w.readState,k=4+6*r(2),x=r(k),y=r(k+1);
  if(w.room(r(2))>=2)return null;
  let choice=null,best=Infinity;
  for(const house of homes){
    const h=entrance(house),dx=h.x-x,dy=h.y-y,d=Math.hypot(dx,dy);
    if(d>15.5||dy*h.s< -1.35)continue;
    const facing=yaw===undefined?dy*h.s:(dx*Math.cos(yaw)+dy*Math.sin(yaw));
    if(d>6.8&&facing<d*.36)continue;
    const score=d+.9*(d-facing);
    if(score<best){best=score;choice=h}
  }
  return choice;
}
export function exitNear(w){
  const r=w.readState;
  if(w.room(r(2))<2)return null;
  return entrance(houses[r(84)]||red);
}
// Intersect the actual viewing ray with the nearest wall or roof. Discard
// buildings behind a hill and points on the path in front of the building.
export function pickHouse(w,W,H,u,v){
  const r=w.readState,f=r(83);
  if(!f||w.room(r(2))>=2)return null;
  const c=new Float32Array(w.memory.buffer,w.sceneData(),12);
  const d=[0,1,2].map(j=>c[j+3]+(u-.5)*W/f*c[j+6]+(.5-v)*H/f*c[j+9]);
  let best=67,result=null;
  for(const h of homes){
    const y=h===red?24.65:h.y,b=h===red?2.65:h.b;
    let near=.06,far=best;
    const box=[[h.x-h.a,h.x+h.a],[y-b,y+b],[h.z-.12,h.z+([2,5,6,7,8].includes(h.id)?6.2:4.1)]];
    for(let i=0;i<3;i++){
      const lo=box[i][0]-c[i],hi=box[i][1]-c[i];
      if(Math.abs(d[i])<1e-6){if(lo>0||hi<0)far=-1;continue}
      near=Math.max(near,Math.min(lo/d[i],hi/d[i]));
      far=Math.min(far,Math.max(lo/d[i],hi/d[i]));
    }
    if(far<=near||near<.1)continue;
    const x=c[0]+near*d[0];
    const roof=Math.max(0,c[2]+near*d[2]-h.z-([2,5,6,7,8].includes(h.id)?4.5:2.6));
    if(Math.abs(x-h.x)>h.a*(1-roof*.45))continue;
    best=near;result=entrance(h);
  }
  if(result)for(let t=.5;t<best-.18;t+=.42){
    if(c[2]+t*d[2]<Math.max(0,w.walkHeight(c[0]+t*d[0],c[1]+t*d[1]))-.12)return null;
  }
  return result;
}
const stairs={2:[[1,3.96],[3,.78]],5:[[-2.77,2.6],[-2.77,-2.05]],6:[[-2.59,2.83],[-2.59,-2.12]],7:[[1.92,-1.92],[-3.63,-3.65]],8:[[1.7,2.44],[1.7,-2.5]]};
export function stair(w){
  const h=exitNear(w);
  if(!h||!stairs[h.id])return null;
  const down=w.room(w.readState(2))===5,house=homes.find(t=>t.id===h.id);
  const [u,v]=stairs[h.id][+down];
  const [a,b,z]=({2:[3,2.4,1.3],5:[-2.77,.25,1.7],6:[-2.59,0,1.3],8:[1.7,0,1.62]})[h.id]||[0,0,0];
  const middle=[house.x-house.s*a,house.y+house.s*b,house.z+z];
  return {x:house.x-house.s*u,y:house.y+house.s*v,id:h.id,down,middle};
}
export function navigation(w){
  let goal=null,stuck=0,time=0,best=Infinity,stages=[],path=[],stage=null,retries=0;
  const r=w.readState;
  function cancel(){goal=stage=null;stages=[];path=[]}
  function plan(){
    const n=w.plan(stage.x,stage.y,stage.id||0,stage.floor??-1);
    // Copy immediately. Both actors reuse the planner on the next step.
    const data=new Float64Array(w.memory.buffer,w.routeData(),n*2);
    path=Array.from({length:n},(_,i)=>({x:data[2*i],y:data[2*i+1]}));
    if(!stages.length&&n)Object.assign(goal,path[n-1]);
    stuck=0;best=Infinity;
  }
  function next(){stage=stages.shift();retries=0;plan()}
  function start(points,door=null){
    if(r(88))w.stopPlay();
    goal={...points.at(-1),door};stages=points;time=0;next();
  }
  function walker(){
    if(r(2))w.step(0,0,2,0,1);
    if(r(3)||r(53))w.step(0,0,8,0,1);
  }
  function go(x,y){
    const k=4+6*r(2),dx=x-r(k),dy=y-r(k+1),home=exitNear(w);
    const scale=Math.max(1,Math.hypot(dx,dy)/(home?6:818));
    start([{x:r(k)+dx/scale,y:r(k+1)+dy/scale,id:home?.id}]);
  }
  function enter(h){
    walker();
    const d=(h.y-r(5))*h.s,offset=Math.abs(r(4)-h.x),approach=h.id===3?5.65:3.76;
    const points=[];
    if(d>approach+.18||offset>.43){
      const close=Math.abs(d)<approach+.55&&offset<7.3;
      points.push({x:h.x,y:h.y-h.s*approach,id:close?h.id:0,floor:0});
    }
    points.push({x:h.x,y:h.y+h.s*(h.id===2?2.36:h.id===8?3.36:2.55),id:h.id,floor:0});
    start(points,h);
  }
  function leave(h){
    walker();
    // Finish beyond the porch camera, with enough space to see both actors.
    const d=h.id===3?7.2:h.id===7?6.32:5.52;
    const points=[{x:h.x,y:h.y-h.s*d,id:h.id,floor:0}];
    if(h.id===3)points.push({x:h.x,y:h.y-h.s*8.68});
    start(points,h);
  }
  function handle(t){
    const h=exitNear(w);if(!h)return;
    walker();
    if(t.door){
      if(t.key===1){
        start([{x:-47,y:r(5)>24.7?24:25.7,id:2,floor:0}],h);
      }else if(t.internal){
        const {x,y}=t.internal;
        start([{x,y,id:h.id,floor:+(w.room(0)===5)}],h);
      }else leave(h);
    }else if(!w.useWindow(t.key)){
      start([{x:t.x,y:t.y,id:h.id,key:t.key,floor:+(w.room(0)===5)}],h);
    }
  }
  function climb(s){walker();start([{...s,floor:+!s.down}],s)}
  function bridge(targetY){
    const y=r(5+6*r(2)),onDeck=Math.abs(y+2.66)<8.55;
    const s=onDeck&&Number.isFinite(targetY)?(targetY>y?1:-1):(y< -2.66?1:-1),points=[];
    if(Math.abs(y+2.66)>8.55||Math.abs(r(4+6*r(2))+49)>1.24)
      points.push({x:-49,y:-2.66-s*9.67});
    points.push({x:-49,y:-2.66+s*10.48});start(points);
  }
  function drive(dt){
    if(!goal)return null;
    const k=4+6*r(2);
    time+=dt;
    while(path.length){
      const a=path[0].x-r(k),b=path[0].y-r(k+1),d=Math.hypot(a,b);
      const fine=!!stage.id,corner=path.length>1;
      if(d<(corner?(fine?.045:.115):.145)){
        path.shift();stuck=0;best=Infinity;
        if(!path.length){
          if(!stages.length){
            const ok=stage.key===undefined||w.useWindow(stage.key);
            cancel();return ok?null:'blocked';
          }
          next();
        }
        continue;
      }
      if(d<best-.017){best=d;stuck=0}else stuck+=dt;
      if(time>520){cancel();return 'blocked'}
      if(fine&&w.openAhead(path[0].x,path[0].y)){stuck=0;return [0,0,false]}
      if(stuck>.65){
        if(++retries>2)break;
        plan();return [0,0,false];
      }
      const speed=Math.min(1,d/Math.max(fine?.325:.49,dt*3.5));
      return [speed*a/d,speed*b/d,!fine&&d>3.2];
    }
    cancel();return 'blocked';
  }
  return {go,cancel,enter,leave,climb,handle,bridge,drive,get goal(){return goal},get path(){return path}};
}
export function pickHandle(w,W,H,u,v,width,height){
  const n=w.handles(),data=new Float64Array(w.memory.buffer,w.handlesData(),7*n);
  let picked=null,best=Infinity;
  for(let i=0;i<n;i++){
    const [key,x,y,z,standX,standY,door]=data.subarray(7*i,7*i+7);
    const screen=screenPoint(w,W,H,x,y,z);
    if(!screen)continue;
    const d=Math.hypot((screen[0]/W-u)*width,(screen[1]/H-v)*height);
    const reach=Math.hypot(x-w.readState(4),y-w.readState(5));
    const radius=Math.min(.18*width,Math.max(40,.33*height/Math.max(1,reach)));
    if(d>radius||d+reach*4>=best)continue;
    best=d+reach*4;picked={key,x:standX,y:standY,door};
    if(door&&key>=12){
      const h=houses[w.readState(84)];
      if(h&&(h.id===4||h.id===5)&&Math.abs(y-h.y)<.6){
        const r=w.readState;
        picked.internal=h.id===4?{x:x+(r(4)>x?-.93:.93),y}:{x,y:y+(r(5)>y?-.93:.93)};
      }
    }
  }
  return picked;
}
