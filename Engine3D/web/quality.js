// Coverage is a function of distance, never of the direction of travel.
// Only the resource owner has hysteresis. Backtracking retraces the same fade.
export const clamp01=x=>Math.min(1,Math.max(0,x));
export function ease(x){
  const u=clamp01(x);
  return u*u*(3-2*u);
}
export const fade=(a,b,x)=>1-ease((x-a)/(b-a));
export function approach(value,target,dt){
  // A stall or a late decode cannot consume the whole transition in one tick.
  const step=Math.min(.075,Math.max(0,dt)/.76);
  return value+Math.max(-step,Math.min(step,target-value));
}

// Separate frame-cost estimation from buffer size changes. The controller
// works in relative units, including at the low end of the software budget.
export function quality(){
  let target=1,filtered,slow=0,fast=0,stressed=false,last=-Infinity;
  return {
    reset(scale){target=scale;filtered=undefined;slow=fast=0;stressed=false;last=-Infinity},
    sample(ms,fps,gpu){
      const cost=gpu?Math.max(ms,1000/Math.max(1,fps)):ms;
      const bounded=Math.min(80,cost);
      filtered=filtered===undefined?bounded:filtered*.62+bounded*.38;
      slow=filtered>(gpu?37:30)?slow+1:0;
      fast=filtered<(gpu?21:16)&&fps>46?fast+1:0;
      if(slow>=2){stressed=true;target=Math.max(gpu?.58:filtered>55?.42:.52,target*.91);slow=0}
      if(fast>=2){stressed=false;target=Math.min(1,target*1.10);fast=0}
    },
    next(scale,now,moving,still){
      if(now-last<110)return scale;
      const goal=moving&&stressed?Math.min(target,.56):still?Math.max(target,.71):target;
      if(Math.abs(goal-scale)<.00001)return scale;
      last=now;
      return Math.max(scale*.97,Math.min(scale*1.025,goal));
    }
  };
}

// Keep the unmodified controller as a virtual lower bound. Combining small
// downward steps avoids rebuilding every render target on consecutive frames.
// Never postpone a recovery or alter the software path.
export function pacedQuality(){
  const control=quality();
  let gpu=false,desired,changed=-Infinity;
  return {
    reset(scale){control.reset(scale);desired=undefined;changed=-Infinity;gpu=false},
    sample(ms,fps,onGPU){
      if(gpu!==onGPU){desired=undefined;changed=-Infinity}
      gpu=onGPU;control.sample(ms,fps,gpu);
    },
    next(current,now,moving,still){
      if(!gpu)return control.next(current,now,moving,still);
      desired=control.next(desired??current,now,moving,still);
      if(desired<current&&now-changed<430&&current-desired<.086)return current;
      if(desired!==current)changed=now;
      return desired;
    }
  };
}
