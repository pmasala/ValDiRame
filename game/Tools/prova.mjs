import {gunzipSync} from 'node:zlib'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync} from 'node:fs'
export const qaIO={
 dolomite(){return gunzipSync(readFileSync(new URL('../docs/dolomia.bin',import.meta.url)))},
 calcite(){return gunzipSync(readFileSync(new URL('../docs/calcite.bin',import.meta.url)))},
 read(id){const b=gunzipSync(readFileSync(new URL('../docs/soglie/'+id+'.bin',import.meta.url)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)},
 async jpg(key,size){const image=await loadImage(readFileSync(new URL('../docs/soglie/'+key+'.jpg',import.meta.url)));
 const x=size||image.width,y=size||image.height,c=createCanvas(x,y),g=c.getContext('2d');g.drawImage(image,0,0,x,y);
 return {x,y,pixels:new Uint8Array(g.getImageData(0,0,x,y).data.buffer)}}
}
