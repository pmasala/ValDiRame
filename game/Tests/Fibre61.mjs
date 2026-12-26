import {readFileSync as file} from 'node:fs'
import {flatten,stripCut} from '../docs/engine3d/strips.js'
import assert from 'node:assert/strict'
const w=new WebAssembly.Instance(new WebAssembly.Module(file('docs/ford.wasm'))).exports
w._initialize();w.reset();w.prepare()
const memory=w.memory.buffer
const dst=new Uint32Array(851968)
let strokes=0,poses=0
let buffer,uploads=0
const order=[]
const gl={createBuffer(){return 'reduced'},bindBuffer(_,id){buffer=id},bufferData(){},
 bufferSubData(_,offset,data){uploads++;assert.equal(buffer,'reduced')},
 drawElements(_,size,type,start){order.push([buffer,size,start])}}
const proxy=stripCut(gl)
for(const [id,chapter] of [[10,3],[1,4],[1,34]]){
 w.reset();w.chooseDog(0);w.preset(id);w.pairOnly();w.stageStart(chapter)
 for(let tick=0;tick<30;tick++){
   w.direct(chapter===34?3:chapter,chapter===34?4:0,1,1,12+tick/12,0,0,0,0)
   w.step(0,0,0,1/30,1)
   const n=w.sharedFrame(1113,528,-1.28,-.255,6.25,1/30)
   assert.ok(n>0&&w.railCount()>0)
   const src=new (n<65535?Uint16Array:Uint32Array)(memory,w.actorData(),w.actorElements())
   const runs=new Uint32Array(memory,w.railRuns(),w.railCount()*2)
   let saved=0
   for(let j=0;j<runs.length;j+=2){
    for(let i=runs[j];i<runs[j+1];i+=12){
     assert.ok(src[i+1]===src[i+3]&&src[i+2]===src[i+5]&&src[i+6]===src[i+1]&&src[i+4]===src[i+8]&&src[i+4]===src[i+11]&&src[i+7]===src[i+9])
     saved+=6;strokes++
    }
   }
   const length=flatten(src,runs,dst)
   assert.equal(length,src.length-saved)
   proxy.update(src,runs);const frozen=uploads;proxy.update(src,runs);assert.equal(frozen,uploads)
   for(const secondary of [true,false]){
     buffer='main';order.length=0;proxy.draw('main',src.length,0,secondary)
     assert.equal(order.reduce((n,r)=>n+r[1],0),secondary?length:src.length)
     assert.equal(buffer,'main')
   }
   poses++
 }
}
console.log('PASS',poses,'poses',strokes,'strips, full primary, exact edges, stable buffers')
