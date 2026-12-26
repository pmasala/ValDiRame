import {Window} from 'happy-dom'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {readFileSync as file} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {loadVillage} from '../docs/paese.js'
import {racconto} from '../docs/racconto.js'
import {initial,next,load,save,chapters,track,race} from '../docs/viaggio.js'
const win=new Window(),D=win.document
Object.assign(globalThis,{window:win,location:win.location,document:D,matchMedia:win.matchMedia.bind(win),innerWidth:844,innerHeight:390,ImageData,localStorage:win.localStorage})
win.HTMLCanvasElement.prototype.getContext=function(){return createCanvas(this.width,this.height).getContext('2d')}
win.HTMLCanvasElement.prototype.toDataURL=()=>'/'
const {controls}=await import('../docs/facile.js')
const w=new WebAssembly.Instance(new WebAssembly.Module(file('docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare();await loadVillage(w,()=>gunzipSync(file('docs/paese.vdr')))
const r=w.readState
let a,story
D.body.innerHTML='<canvas id="cv"></canvas>'
const ctl=controls(w,{selected:0,name:'Mirtilla'},D.getElementById('cv'),{get yaw(){return a},get journey(){return story},toast:console.log,follow(){}})
function boot(){D.getElementById('racconto')?.remove();story=racconto(w,ctl,{toast:console.log,place(v,yaw){a=yaw;w.chooseDog(0);w.preset(v)},angle:()=>a,sound:{whistle(){},cue(){}}});story.enter(false)}
// Re-enter from the same two-slot journal before and after the cuts.
// Trust is set at the start of the test only. No spatial commands are injected.
for(const initialTrust of [0,3])for(const skip of [false,true])for(const reload of ['mai','prima','durante','dopo']){
 localStorage.clear()
 save(localStorage,{...initial(),n:3,trust:initialTrust})
 boot()
 const seen=new Set(),resumed=new Set()
 let shots=0,iter=0,age=0,last='',knee=0
 const dt=1/30
 for(;iter<6000;iter++){
   const q=load(localStorage)
   const key=[q.n,q.b,q.film].join('/')
   if(q.n===5&&q.leg!=null){
    assert(story.walkingStory)
    if(iter%15===0)story.primary()
    const [u,v,z]=ctl.step(dt)||[0,0,false]
    story.step(dt,u,v,0,0);w.step(u,v,+z,dt,1)
    continue
   }
   if(q.n===5){
    assert.deepEqual(q.diary,['Un altro lancio','Il guado'])
    assert.equal(q.trust,initialTrust)
    assert.equal(q.b,0);assert(!q.film)
    if(reload==='dopo'){story.leave();boot();assert.equal(story.chapter,5)}
    break
   }
   if(key!==last){last=key;age=0;seen.add(key)}
   age++
   if(!resumed.has(key)&&age===6&&(
      reload==='prima'&&!q.film&&q.b===chapters[q.n-1][4].length-1||
      reload==='durante'&&q.film||reload==='dopo'&&q.n===4&&!q.b)){
     resumed.add(key);story.leave();boot()
     assert.equal(story.chapter,q.n);assert.equal(story.film,q.film)
   }
   if(q.n===4&&q.b===1)knee++
   if(age%12===0&&(!q.film||skip)){
     let btn=D.querySelectorAll('#racconto button')
     const alt=!q.film&&q.n===3&&q.b>=3
     if(btn.length)btn[alt?1:0].click()
   }
   let [x,y,z]=ctl.step(dt)||[0,0,false]
   if(story.posing||story.film)x=y=z=0
   story.step(dt,x,y,0,0)
   w.step(x,y,+z,dt,1)
   if(age===9){
     assert(w.sharedFrame(844,390,a,-.24,6.1,dt)>0)
     if(q.film)shots++
   }
 }
 assert(iter<6000,last);assert.equal(shots,2);assert.equal(seen.size,10)
 console.log('PASS',initialTrust,skip?'salta':'guarda',reload,iter,'passi, attesa ginocchio',knee*dt,'s',resumed.size,'riprese intermedie')
 story.leave()
}
