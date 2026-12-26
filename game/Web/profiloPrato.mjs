import assert from 'node:assert/strict';
import {gpuTimer} from '../docs/misura.js';
import {mobileRuns} from '../docs/confronto.js';
import {newTrace,tracePasses,reportPasses} from '../docs/tempi-prato.js';

function walk({gpu=true,mirror=true,disjoint=false}={}){
  let tick=0,active=null,time=0;
  const driver={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
    getExtension:()=>gpu?{TIME_ELAPSED_EXT:3,GPU_DISJOINT_EXT:4}:null,
    getParameter:()=>disjoint&&tick>300,
    createQuery:()=>({}),deleteQuery(){},
    beginQuery(type,q){
      assert.equal(active,null,'nested timer');
      q.start=time;active=q;
    },
    endQuery(){
      assert(active);active.result=(time-active.start)*1e6;
      active.ready=tick+3;active=null;
    },
    getQueryParameter(q,p){
      if(p===1)return tick>=q.ready;
      assert(tick>=q.ready);return q.result;
    }
  };
  const sets=[],timer=gpuTimer(driver),profile=tracePasses(timer,()=>time);
  const mark=profile.stage;
  for(const [index,run] of mobileRuns.entries()){
    const set={trace:newTrace(),gpu:[],intervals:[]};
    sets.push(set);
    for(let i=0;i<run.frames;i++){
      tick++;timer.poll();
      profile.begin(i,index,set);
      time+=1;mark(0);time+=1;mark.group(1);time+=3;mark.group(2);time+=run.reference?8:5;
      if(mirror){mark(1);time+=3}
      mark(2);time+=2;mark.group(1);time+=4;mark.group(2);time+=10;mark.group(3);time+=2;
      mark(3);time+=6;mark(4);profile.end();
      set.intervals.push(50);assert.equal(active,null);
    }
  }
  tick+=3;timer.poll();const invalid=timer.close();
  assert.equal(invalid,disjoint);
  return {sets,rows:reportPasses(sets,invalid)};
}
const {sets,rows}=walk();
assert.deepEqual(rows[1].parts.map(p=>p.gpu.median),[1,9,3,18,6,1,3,5,2,4,10,2]);
assert.deepEqual(rows[0].parts.map(p=>p.gpu.median),[1,12,3,18,6,1,3,8,2,4,10,2]);
for(const [i,set] of sets.entries()){
  assert.equal(set.gpu.length,24);
  assert(set.gpu.every(ms=>ms===(mobileRuns[i].reference?40:37)));
  assert(set.trace.every(p=>p.gpu.length===6&&p.cpu.length===96));
}
assert.deepEqual(rows.map(r=>[r.peak,r.shadowPeak,r.scenePeak]),[[3,7,10],[3,7,10]]);
assert.throws(()=>reportPasses(sets.slice(1),false));
sets[2].trace[4].gpu.length=2;
assert.equal(reportPasses(sets,false)[1].peak,null);
console.log('PASS profile schedule, delayed results, no overlap, subgroup timing and incomplete sample rejection');
const dry=walk({mirror:false});
assert.equal(dry.rows[0].parts[2].gpu,null);
assert.equal(dry.rows[1].parts[2].cpu,null);
assert.equal(dry.rows[1].parts[1].gpu.median,9);
assert.equal(dry.rows[1].peak,3);
for(const test of [{gpu:false},{disjoint:true}]){
  const result=walk(test);
  for(const row of result.rows){
    assert.equal(row.peak,null);assert(row.parts.every(p=>!p.gpu&&p.cpu));
    assert(result.sets.every(s=>!s.gpu.length&&s.trace.every(p=>!p.gpu.length)));
  }
}
console.log('PASS dry view, CPU-only fallback and full removal of disjoint GPU timings');
