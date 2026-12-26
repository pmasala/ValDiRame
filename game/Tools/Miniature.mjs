import {w,W,H,gl,render,draw} from './qa.mjs'
import {stops} from '../docs/visita.js'
import {views} from '../docs/viste.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {writeFileSync,mkdirSync} from 'node:fs'
const canvas=createCanvas(W,H),c=canvas.getContext('2d')
mkdirSync('docs/luoghi',{recursive:true})
for(const id of [0,...stops.map(s=>s.id)]){
 const n=!id?1:id===2?8:views.findIndex(v=>v[3]===stops.find(s=>s.id===id).name)+1
 if(n<1)throw Error('Missing view')
 w.preset(n)
 const camera=views[n-1].slice(0,3)
 render.resetHistory()
 const pixels=draw(...camera,1/30)
 if(gl.getError())throw Error('render '+id)
 c.putImageData(new ImageData(new Uint8ClampedArray(pixels),W,H),0,0)
 writeFileSync('docs/luoghi/'+(id?'casa'+id:'1')+'.jpg',pixelsOnly(canvas.toBuffer('image/jpeg',90)))
}
// Do not include encoder-specific color profile or comment segments.
function pixelsOnly(b){
 const parts=[b.subarray(0,2)]
 let i=2
 while(i<b.length && b[i]===255 && b[i+1]!==218){
  const n=2+b.readUInt16BE(i+2)
  if((b[i+1]<225 || b[i+1]>=240) && b[i+1]!==254)parts.push(b.subarray(i,i+n))
  i+=n
 }
 return Buffer.concat([...parts,b.subarray(i)])
}
