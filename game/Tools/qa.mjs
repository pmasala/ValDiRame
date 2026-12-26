import {qaIO} from "./prova.mjs";
import {gunzipSync} from 'node:zlib'
import {loadVillage} from '../docs/paese.js'
import {createCanvas,ImageData,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
const {context}=process.env.CPU?{}:await import('./gl.mjs')
const base='../docs/'
const {paintTrees}=await import(base+'botany.js'), {createRenderer}=await import(base+'gpu.js'),{views}=await import(base+'viste.js')
globalThis.document={createElement:()=>createCanvas(512,512)}
export const w=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL(base+'ford.wasm',import.meta.url)))).exports
w._initialize();w.reset();
export const north=process.env.CONCA?(await (await import('./Rilievo.mjs')).survey(w)):null;
if(north&&process.env.CPU){const p=w.northAtlas();new Uint8Array(w.memory.buffer,p,north.pixels.length).set(north.pixels)}
w.prepare()
if(process.env.STREAM_62){
 const {beginVillage}=await import('../docs/quartieri62.js')
 const part=key=>gunzipSync(readFileSync(new URL(base+'quartieri/'+key+'.vdr',import.meta.url)))
 beginVillage(w,part('base'),async key=>part(key))
}else await loadVillage(w,()=>gunzipSync(readFileSync(new URL(base+"paese.vdr",import.meta.url))))
await paintTrees(w,src=>loadImage(new URL(base+src,import.meta.url).pathname))
export const W=+(process.env.W||960),H=+(process.env.H||540)
if(process.env.CPU==='mesh')(await import('../docs/corolle.js')).softwarePlants(w);
export let gl=process.env.CPU?null:context(W,H), render=gl&&createRenderer(gl,w,qaIO,process.env.VDR_COMPARE==="1",north)
const raw=Buffer.alloc(W*H*4),frame=Buffer.alloc(raw.length)
export function draw(y,p,z,dt=0){
 if(gl){
  render(W,H,y,p,z,dt);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw)
  for(let i=0;i<H;i++)raw.copy(frame,(H-1-i)*W*4,i*W*4,(i+1)*W*4)
 } else {let ptr=w.frame(W,H,y,p,z,dt);frame.set(new Uint8Array(w.memory.buffer,ptr,W*H*4))}
 return frame;
}
export function shot(name,view=1,hour,cam=views[view-1],meteo=0,sec=0){
 w.preset(view);if(hour)w.setHour(hour);if(cam[4])w.lens(cam[4])
 if(meteo)w.weather(meteo)
 for(let i=0;i<sec*30;i++)w.step(0,0,0,1/30,1)
 draw(...cam.slice(0,3))
 let canvas=createCanvas(W,H)
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame),W,H),0,0)
 writeFileSync(name+'.png',canvas.toBuffer('image/png'))
}
if(process.argv[2])for(let a of JSON.parse(process.argv[2]))shot('build/'+a[0],...a.slice(1))
