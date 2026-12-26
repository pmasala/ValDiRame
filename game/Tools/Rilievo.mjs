import {readFileSync} from 'node:fs';
import {pigment} from '../docs/conca.js';
export async function survey(w){
  return pigment(w,new Uint8Array(readFileSync(new URL('../docs/conca/profilo.bin',import.meta.url))));
}
export async function core(){
  const w=(await WebAssembly.instantiate(readFileSync(new URL('../docs/ford.wasm',import.meta.url)))).instance.exports;
  w._initialize();w.reset();let atlas=await survey(w);w.prepare();w.chooseDog(0);
  return {w,atlas};
}
