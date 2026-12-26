import {readFileSync} from 'node:fs';
import {views} from '../docs/viste.js';
import assert from 'node:assert/strict';
const module=new WebAssembly.Module(readFileSync(new URL('../docs/ford.wasm',import.meta.url)));
function boot(){
  const w=new WebAssembly.Instance(module).exports;
  w._initialize();w.reset();w.prepare();
  return w;
}
const a=boot(),b=boot();
let expanded=0,compact=0;
for(let id=0;id<6;id++){
  for(const w of [a,b])w.chooseDog(id);
  for(const j of [1,3,7,9,10,11]){
    for(const w of [a,b]){w.preset(j);w.step(.9,0,1,.05,1)}
    const camera=[390,760,...views[j-1].slice(0,3),1/60];
    const an=a.expandedFrame(...camera),bn=b.sharedFrame(...camera);
    const p=b.actorStart(),n=b.actorElements();
    assert.ok(an>0&&bn>0&&p<=bn&&an===p+n&&p%3===0&&n%3===0);
    const old=new Uint32Array(a.memory.buffer,a.triangles(),an*6);
    const data=new Uint32Array(b.memory.buffer,b.triangles(),bn*6);
    const indices=new (bn<65535?Uint16Array:Uint32Array)(b.memory.buffer,b.actorData(),n);
    for(let i=0;i<an;i++){
      const index=i<p?i:indices[i-p];
      if(index>=bn)assert.fail('actor index exceeds buffer');
      for(let k=0;k<6;k++)if(data[index*6+k]!==old[i*6+k])assert.fail('actor stream changed');
    }
    expanded+=an*24;compact+=bn*24+indices.byteLength;
  }
}
assert.ok(compact<expanded);
console.log('PASS 36 bitwise identical actor streams. Uploaded bytes',compact,'of',expanded);
