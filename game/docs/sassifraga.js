// Small colonies on the rock shelves. The shape meshes are shared. Plant
// positions are deterministic per world cell, also on the return journey.
function colony(kind){
  let seed=341256+kind;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const data=[];
  function tip(p,c,k){data.push(...p,c[0]*k,c[1]*k,c[2]*k)}
  function leaf(x,y,z,a,r,h,width,c,shade){
    const u=Math.cos(a),v=Math.sin(a);
    const root=[x,y,z],end=[x+u*r,y+v*r,z+h];
    const l=[x+u*r*.53-v*width,y+v*r*.53+u*width,z+h*.61];
    const m=[x+u*r*.53+v*width,y+v*r*.53-u*width,z+h*.61];
    tip(root,c,shade);tip(l,c,.88);tip(m,c,.71);
    tip(l,c,.88);tip(m,c,.71);tip(end,c,1.26);
  }
  for(let i=0;i<36;i++){
    const a=2.4*i,r=.035+rand()*.138;
    const green=kind===2?[.638,.54,.213]:[.276,.472,.132];
    const ochre=[.658,.611,.241];
    leaf(0,0,-.061,a,r, .105+.085*rand()+(kind===2?.091:.022),.009+.014*rand(),rand()<.26?ochre:green,.18);
  }
  for(let i=0;i<(kind===2?5:3);i++){
    const a=2.4*i,r=.028+.074*rand(),x=r*Math.cos(a),y=r*Math.sin(a),z=.12+.14*rand()+(kind===2?.086:0);
    const stem=kind===2?[.86,.68,.269]:[.4,.51,.168];
    leaf(0,0,-.058,a,r,z+.058,.006,stem,.28);
    if(kind===2){leaf(x,y,z,a,r*.19,.067,.009,[.929,.775,.366],.62);continue;}
    const bloom=kind===0?[1.,.98,.812]:[.614,.537,.97];
    for(let k=0;k<5;k++)leaf(x,y,z,1.256637*k+a,.041,.018+rand()*.018,.015,bloom,.71);
    leaf(x,y,z+.004,a,.011,.029,.012,[1.,.633,.102],1.);
  }
  return new Float32Array(data);
}
export function fissurePlants(gl,w,geometry){
  const count=11,area=count*count,max=area*7;
  const cache=Array(area);
  const shapes=[0,1,2].map(kind=>{
    const mesh=colony(kind),{vao}=geometry(mesh,24);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,max*24,gl.DYNAMIC_DRAW);
    for(let j=2;j<4;j++){
      gl.enableVertexAttribArray(j);
      gl.vertexAttribPointer(j,3,gl.FLOAT,false,24,12*(j-2));
      gl.vertexAttribDivisor(j,1);
    }
    return {vao,buffer,n:mesh.length/6,plants:new Float32Array(max*6),visible:[],dirty:false,used:0};
  });
  const stats={patches:0,instances:0,draws:0,uploads:0};
  function cell(i,j){
    const slot=((i+220)%count)*count+(j+220)%count;
    let q=cache[slot];
    if(q&&q.i===i&&q.j===j)return q;
    q=cache[slot]={i,j,items:[]};stats.patches++;
    let seed=Math.imul(i,2654435761)^Math.imul(j,1597334677);
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    // Probe for a shelf first. A plant starts a few centimetres below
    // the height field and can never hang free on an overhanging lip.
    for(let trial=0;trial<8&&q.items.length<3;trial++){
      const x=4*(i+rand()),y=4*(j+rand()),h=w.height(x,y);
      if(h<18||h>96||Math.max(Math.abs(x),Math.abs(y))<132||w.coverAt(x,y)>.4)continue;
      const a=rand()*6.283,kind=rand()<.49?0:1;
      for(let k=0;k<6&&q.items.length<7;k++){
        const r=(rand()-.5)*1.62;
        const u=x+Math.cos(a)*r+.31*(rand()-.5),v=y+Math.sin(a)*r+.31*(rand()-.5);
        const z=w.height(u,v);
        const dx=w.height(u+.5,v)-w.height(u-.5,v),dy=w.height(u,v+.5)-w.height(u,v-.5);
        const slope=Math.hypot(dx,dy);
        if(slope<.09||slope>1.14||z>94||z<18)continue;
        const scale=(.65+rand()*.71)*Math.min(1,(94-z)/14,(z-18)/13);
        const t=rand()*6.283;
        q.items.push({kind:k%3===0?kind:2,p:[u,v,z,Math.cos(t),Math.sin(t),scale]});
      }
    }
    return q;
  }
  function draw(scene,view){
    stats.draws=stats.instances=0;
    if(Math.max(Math.abs(scene[0]),Math.abs(scene[1]))<110||scene[2]<0||scene[2]>113)return;
    for(const shape of shapes)shape.used=0;
    const x=Math.floor(scene[0]/4),y=Math.floor(scene[1]/4);
    for(let i=x-5;i<=x+5;i++)for(let j=y-5;j<=y+5;j++){
      if(Math.hypot(4*i+2-scene[0],4*j+2-scene[1])>20)continue;
      for(const {kind,p} of cell(i,j).items){
        if(!view.visible(p[0],p[1],p[2]+.18,.36,.48))continue;
        if((p[0]-scene[0])**2+(p[1]-scene[1])**2+(p[2]-scene[2])**2>16*16)continue;
        // Each candidate belongs to a cached, immutable cell. Reuse an
        // unchanged prefix even if the previous frame drew more plants.
        const s=shapes[kind];
        if(s.visible[s.used]!==p){
          s.plants.set(p,s.used*6);s.visible[s.used]=p;s.dirty=true;
        }
        s.used++;
      }
    }
    for(const s of shapes)if(s.used){
      gl.bindVertexArray(s.vao);
      if(s.dirty){
        gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,s.plants.subarray(0,s.used*6));
        s.dirty=false;stats.uploads++;
      }
      gl.drawArraysInstanced(gl.TRIANGLES,0,s.n,s.used);
      stats.draws++;stats.instances+=s.used;
    }
  }
  draw.stats=stats;
  return draw;
}
