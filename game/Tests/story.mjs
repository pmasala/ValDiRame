import assert from 'node:assert/strict'
import {chapters,initial,load,save,next,race} from '../docs/viaggio.js'
assert.equal(chapters.length,10)
for (const replay of [false,true]) {
  const slots = new Map()
  const store = {getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)}
  let q=initial(),extra=false
  for(let i=0;i<100&&!q.done;i++){
    const n=q.n,b=q.b,film=q.film
    if(!film&&n===9&&b===2){
      assert.ok(next(q,0))
      assert.equal(q.b,b)
    }
    const playAgain=n===3&&b===3&&replay&&!extra
    if(playAgain)extra=true
    next(q,n===9&&b===2||n===3&&b===3&&!playAgain?1:0)
    if(film){
      assert.equal(q.diary.length,n)
      assert.equal(q.n,Math.min(n+1,10))
      assert.deepEqual(q.inventory, n>=5&&n<8?['ombrello']:[])
    }
    assert.ok(save(store,q))
    assert.deepEqual(load(store),q)
    q=load(store)
  }
  assert.ok(q.done)
  assert.deepEqual(q.diary,chapters.map(c=>c[0]))
  const last=structuredClone(q)
  next(q)
  assert.deepEqual(q,last)
  slots.set('rame.viaggio.1.'+(q.serial%2),'{')
  assert.equal(load(store).serial,q.serial-1)
}
for (const hz of [30,60,120]){
  const q=initial()
  for(let i=1;i<=6*hz;i++)
    assert.equal(race(q,1/hz,0,false,false),i===2*hz?'bark':i===6*hz?'retry':undefined)
}
console.log('PASS 10 chapter states, replay, inventory, recovery and chase timers')
