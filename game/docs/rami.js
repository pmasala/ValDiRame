import {instancePage} from './engine3d/residency.js';
import {habit} from './chiome.js';
import {flora} from './lod.js?v=23';
// Near-field models. Three branching patterns per species, independently oriented and
// proportioned per instance. Bark, root buttresses, limbs and bent sprays all
// live in local 3-space. Foliage is sampled from the matching crown.
const TAU=Math.PI*2;
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,k)=>a.map(x=>x*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/Math.hypot(...a));
const at=(a,r,h)=>[r*Math.cos(a),r*Math.sin(a),h];
const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
export function model(id,variant=0,shoots=null){
  let vertices=[];
  let seed=id*309637+3567+variant*172123;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const conifer=id<4;
  const bend=[.005,.006,.029,.012,.078,.033,.024,.035,.038,.045][id];
  // Shade-grown trees lean into a clearing. A common low-frequency axis
  // displaces adjoining forks together, without moving the collision root.
  const bias=variant*2.33+id*.91;
  const lean=(conifer?.013:.049)*[.56,1.3,1][variant];
  const spine=z=>add(at(bias,lean*z*z,z),[bend*Math.sin(z*8+variant*.82)*z,bend*Math.sin(z*6-variant*.61)*z,0]);
  const diameter=[.023,.022,.021,.023,.022,.018,.024,.024,.018,.022][id];
  function tube(a,b,ra,rb,n,v0,v1,trunk=false){
    const t=norm(sub(b,a)),x=norm(cross(t,Math.abs(t[2])>.88?[0,1,0]:[0,0,1])),y=cross(t,x);
    const vert=(j,k)=>{
      const phi=TAU*j/n,normal=trunk?at(phi,1,0):add(mul(x,Math.cos(phi)),mul(y,Math.sin(phi)));
      let r=(k?rb:ra)*(1+.065*Math.sin(phi*4+id));
      if(trunk){
        const z=k?v1:v0;
        r*=1.+(.15*Math.cos(6*phi+variant)+.06*Math.sin(10*phi+z*2))*(1-Math.min(1,z*4));
      }
      const p=add(k?b:a,mul(normal,r));
      const value=trunk?.72+.28*Math.min(1,Math.max(0,p[2]*8)):(conifer?.84:.88);
      vertices.push(...p,...normal,j/n,k?v1:v0,vertices===shoots?-2:-1,value);
    };
    for(let i=0;i<n;i++){vert(i,0);vert(i+1,0);vert(i,1);vert(i,1);vert(i+1,0);vert(i+1,1)}
  }
  // Trunk rings with continuous radius and texture coordinates.
  let last=-.045,rad=diameter*1.9;
  for(let z of [.015,.048,.12,.22,.33,.42,.52,.62,.75,.86,.956]){
    let r=z<.02?diameter*1.22:diameter*(1-.91*z);
    tube(spine(last),spine(z),rad,r,20,last,z,true);
    rad=r;last=z;
  }
  for(let j=0;j<6;j++){
    const a=TAU*(j+rnd()*.9)/6;
    const knee=at(a,.029+rnd()*.01,.004);
    tube(at(a,.013,.032+rnd()*.016),knee,.009,.013,5,0,.048);
    tube(knee,at(a+.28*rnd(),.048+rnd()*.036,-.018),.013,.002,5,.048,.114);
  }
  // Curved terminal bough with independently moving tips, cropped to just
  // the top of the original crown, no repeated trunk geometry.
  function spray(p,a,w,h,tilt,value,tip,mirror){
    const dx=at(a,w,0),dy=at(a+Math.PI*.5,h*Math.sin(tilt),h*Math.cos(tilt));
    const normal=norm(cross(dx,dy));
    const vert=(u,v)=>{
      let pt=add(add(p,mul(dx,u-.5)),mul(dy,v-.30));
      let dip=.58*(u-.5)**2;
      pt[2]-=h*dip;
      vertices.push(...pt,...normal,mirror?1-u:u,1-v,tip,value);
    };
    for(const l of [0,.5]){
      vert(l,0);vert(l+.5,0);vert(l,1);vert(l,1);vert(l+.5,0);vert(l+.5,1);
    }
  }
  // The outermost shoots carry folded leaves in 3D. A second sequence
  // keeps mature branches, contacts and the silhouette independent of detail.
  let budSeed=seed;
  const pick=()=>((budSeed=Math.imul(budSeed,1664525)+1013904223>>>0)/4294967296);
  function shoot(p,az,light){
    const base=vertices;
    if(shoots)vertices=shoots;
    const a=az+(pick()-.5)*1.44;
    const q=add(p,at(a,.058+.064*pick(),(pick()-.36)*.084));
    tube(p,q,.00177,.00038,3,0,.12);
    for(let i=0;i<6;i++){
      const u=(i+1)/6;
      const root=mix(p,q,u),dir=a+(i%2?-1:1)*(.68+.69*pick())*(1.-u*.61);
      let s=(.013+.014*pick())*(id===5?.78:1);
      const width=s*[.16,.19,.15,.25,.31,.36,.33,.51,.24,.39][id];
      const tip=add(root,at(dir,s,s*(pick()-.67)));
      const rib=mix(root,tip,.43);
      rib[2]+=s*.15;
      const k=(pick()-.5)*.8;
      const dx=at(dir+Math.PI*.5,width,width*k);
      const n=norm(cross(sub(tip,root),dx)),lum=light*(.88+.3*pick());
      function v(p,x,y){vertices.push(...p,...n,x,y,2.1,lum)}
      for(let l of [-1,1]){
        const edge=add(rib,mul(dx,l));edge[2]-=.39*width;
        v(root,0,1);v(edge,l,.57);v(rib,0,.57);
        v(rib,0,.57);v(edge,l,.57);v(tip,0,0);
      }
    }
    if(shoots){
      // A folded secondary whorl. Its generator never advances the primary
      // branch sequence, so the parent and tip endpoints remain registered.
      const turn=a+2.18;
      const apex=add(q,at(turn,.036,conifer?-.044:.032));
      tube(q,apex,.00074,.00013,3,0,.063);
      for(let j=0;j<5;j++){
        const root=mix(q,apex,.2+j*.2),azimuth=turn+j*2.39;
        const tip=add(root,at(azimuth,conifer?.012:.017,.009*Math.sin(azimuth)));
        const middle=mix(root,tip,.45),axis=at(azimuth+1.57,conifer?.002:.006,.0018);
        const normal=norm(cross(sub(tip,root),axis));
        const v=(p,u,t)=>vertices.push(...p,...normal,u,t,2.4,light*(1.02+.11*Math.sin(azimuth)));
        for(const sign of [-1,1]){
          const wing=add(middle,mul(axis,sign));wing[2]-=.0019;
          v(root,0,1);v(wing,sign,.54);v(middle,0,.54);
          v(middle,0,.54);v(wing,sign,.54);v(tip,0,0);
        }
      }
    }
    vertices=base;
  }
  // A low scaffold on deciduous trees carries two to four unequal fans.
  // Separate shoot RNG prevents the trunk changing when adding fine leaves.
  if(!conifer){
    const count=id===4?3:2+variant;
    for(let i=0;i<count;i++){
      const a=bias+i*2.4+.46*pick(),z=(id===4?.36:.17)+.105*pick()+.045*i;
      const r=.009+.005*pick(),spread=(id===4?.27:.22)+.078*pick();
      const p=spine(z),elbow=add(p,at(a-.28,.082,.113+.11*pick()));
      const q=add(elbow,at(a,spread*.46,.081+.09*pick()));
      const tip=add(q,at(a+.55,.068,id===5?-.038:.094));
      tube(p,elbow,r,r*.79,6,0,.17);
      tube(elbow,q,r*.83,r*.46,5,.17,.33);
      tube(q,tip,r*.5,.0012,4,.33,.46);
      const fork=add(q,at(a-1.09,.113,(pick()-.48)*.128));
      tube(mix(elbow,q,.57),fork,r*.44,.0016,4,.24,.4);
      const w=.193+.082*pick(),h=id===5?.205:id===4?.103:.15;
      for(const [b,t] of [[tip,a],[fork,a-1.09]]){
        spray(b,t,w,h,-.33,.81,1.15,i%2);
        spray(b,t+1.23,w*.88,h*.94,.81,.87,1.07,i%2);
        shoot(b,t,.97);
      }
    }
  }
  const n=[38,36,29,30,17,20,23,19,17,20][id]+[0,-2,3][variant];
  const low=[.21,.23,.29,.26,.56,.34,.29,.30,.29,.23][id];
  for(let i=0;i<n;i++){
    const q=(i+rnd()*.68)/n,az=2.399963*i+rnd()*.65;
    const z=low+q*(.90-low);
    const extension=conifer?
      (id===3?.35*Math.pow(1-q,.53):.36*(1-.82*q)):
      (id===4?.36:.335)*Math.pow(1-q,.44);
    const lobe=Math.sin(az*3.+bias+.95*q)+.67*Math.cos(az*5.-q*1.7);
    const exposure=Math.cos(az-bias);
    const scale=1+(conifer?.075:.124)*lobe+(conifer?.07:.105)*exposure;
    const len=extension*(.71+.43*rnd())*scale;
    let rise=conifer?[-.036,-.007,-.048,.043][id]+q*.061:
      (id===4?.06:id===5?.13:.158)*(.85+.5*rnd())*(1.-q*.69);
    rise+=(conifer?.018:.051)*lobe*(1.-q);
    const base=spine(z),knee=add(base,at(az+.185+.17*exposure,len*.48,rise*.55+(conifer?-.021:.043)));
    const end=add(base,at(az,len,rise));
    let r=(conifer?.0065:.0115)*(1-.68*q);
    tube(base,knee,r,r*.65,5,0,len*.6);
    tube(knee,end,r*.69,.0018,4,len*.6,len);
    const size=(.73+.43*rnd())*(1-.33*q)*(.64+.36*scale);
    const w=(conifer?.376:id===4?.42:.43)*size;
    const h=(conifer?[.152,.129,.125,.23][id]:id===4?.15:id===5?.36:.269)*size;
    const bright=.74+.32*q+.16*rnd()+.07*exposure;
    let centre=mix(knee,end,.67);
    if(!conifer||i%2===0)shoot(end,az,bright);
    if(!conifer)shoot(centre,az-1.11,bright);
    spray(centre,az+1.57,w,h,(conifer?-.85:-.48)+rnd()*.59,bright,1,i%2);
    spray(mix(knee,end,.44),az,w*.9,h*.88,.37+rnd()*.6,bright*.96,.86,i%3);
    for(let b=0;b<3;b++){
      const side=b%2?1:-1;
      const pos=add(mix(knee,end,.35+b*.30),at(az+1.57,side*w*(.082+.11*rnd()),(-.05+rnd()*.22)*h));
      spray(pos,az+side*(.4+rnd()*1.23),w*(.41+.24*rnd()),h*(.62+.25*rnd()),-.55+rnd()*1.3,bright*(.88+.22*rnd()),1.41,side>0);
    }
    // Pendulous branchlets break up the underside of spruces, larches
    // and birches. Anchor both the wood and the loose end to the bough.
    if((id===0||id===2||id===5)&&q<.81&&i%3!==1){
      const droop=add(end,at(az+.53,.033+.028*pick(),-(.038+pick()*.071)*(1-q*.45)));
      tube(end,droop,.00184,.00062,3,0,.105);
      spray(mix(end,droop,.65),az+.95,w*.39,h*.76,-.22,.78+.17*q,1.34,i%2);
    }
    if(!conifer||id===2){
      const another=add(knee,at(az+.88,len*.51,rise*.21));
      tube(knee,another,r*.61,.0011,4,0,len*.48);
      if(!conifer)shoot(another,az+.88,bright);
      spray(another,az+.43,w*.71,h*.86,id===5?.02:.32,bright*.93,.93,i%2);
    }
  }
  for(let i=0;i<3;i++)spray(spine(.916),i*1.047,(conifer?.14:.33),.175,.23,1.08,1.15,i%2);
  return new Float32Array(vertices);
}

// Shared branch edges are equal only when all ten float32 attributes match.
// Reuse that vertex in all passes, preserving seams and triangle order.
export function indexedTree(mesh){
  const words=new Uint32Array(mesh.buffer,mesh.byteOffset,mesh.length);
  const buffer=new Uint32Array(words.length);
  let cap=1;while(cap<mesh.length/5)cap*=2;
  const slots=new Uint32Array(cap),indices=new Uint16Array(mesh.length/10);
  let count=0;
  for(let i=0;i<mesh.length;i+=10){
    let hash=0x811c9dc5;
    for(let k=i;k<i+10;k++)hash=Math.imul(hash^words[k],16777619);
    let at=(hash^(hash>>>16))&(cap-1);
    while(slots[at]){
      const j=(slots[at]-1)*10;
      let k=0;
      while(k<10&&buffer[j+k]===words[i+k])k++;
      if(k===10)break;
      at=(at+1)&(cap-1);
    }
    if(!slots[at]){
      if(count>=65535)throw Error('Troppi vertici per un albero');
      for(let k=0;k<10;k++)buffer[10*count+k]=words[i+k];
      slots[at]=++count;
    }
    indices[i/10]=slots[at]-1;
  }
  return {vertices:new Float32Array(buffer.buffer,0,count*10),indices};
}

export function treeDetail(gl,w){
  const n=w.plantCount(0),addr=w.plants(0),buf=w.memory.buffer;
  const trees=new Float32Array(buf,addr,n*7),kinds=new Int32Array(buf,addr,n*7);
  const idBase=w.plantCount(1);
  const stats={trees:0,tips:0,triangles:0,uploaded:0,allPassBytes:0,models:0};
  function resident(mesh){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    const {vertices,indices}=indexedTree(mesh)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    for(let j=0;j<3;j++){
      gl.enableVertexAttribArray(j)
      gl.vertexAttribPointer(j,j===2?4:3,gl.FLOAT,false,40,j*12)
    }
    for(const slot of [3,4,12]){
      gl.enableVertexAttribArray(slot);gl.vertexAttribDivisor(slot,1)
    }
    stats.models++
    return {vao,pages:[],size:indices.length,vertices}
  }
  const batches=Array.from({length:30},(_,i)=>{
    const tips=[],trunk=model(i%10,Math.floor(i/10),tips)
    // Keep a single ordered index stream. A distant crown draws only
    // the prefix. For a close group the same call includes the fine tips.
    const all=new Float32Array(trunk.length+tips.length)
    all.set(trunk);all.set(tips,trunk.length)
    const main=resident(all),{vertices}=main,base=trunk.length/10
    main.vertices=null
    let radius=0,lo=0,hi=0;
    for(let i=0;i<vertices.length;i+=10){
      radius=Math.max(radius,Math.hypot(vertices[i],vertices[i+1]));
      lo=Math.min(lo,vertices[i+2]);hi=Math.max(hi,vertices[i+2]);
    }
    const extra={vao:main.vao,pages:[],size:main.size-base}
    return {main,base,extra,data:new Float32Array(256),close:new Float32Array(128),radius,lo,hi,nt:0,count:0};
  });
  function submit(mesh,data,count,pass,size,offset=0){
    const page=mesh.pages[pass]??=instancePage(gl,8)
    const bytes=page.update(data,count)
    stats.allPassBytes+=bytes
    if(!pass){stats.uploaded+=bytes;stats.triangles+=count*size/3}
    gl.bindVertexArray(mesh.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,page.buffer)
    gl.vertexAttribPointer(3,3,gl.FLOAT,false,32,0)
    gl.vertexAttribPointer(4,4,gl.FLOAT,false,32,12)
    gl.vertexAttribPointer(12,1,gl.FLOAT,false,32,28)
    gl.drawElementsInstanced(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,2*offset,count)
  }
  function draw(view,scene,centre,pass,focal=640){
    if(pass===2)stats.allPassBytes=0
    if(!pass)stats.trees=stats.tips=stats.uploaded=stats.triangles=0
    for(const b of batches)b.nt=b.count=0;
    for(let j=0;j<trees.length;j+=7){
      const legacy=kinds[j+6]<4;
      const kind=legacy?[19,16,17,11][kinds[j+6]]:kinds[j+6];
      if(kind<10||kind>19)continue;
      const x=trees[j],y=trees[j+1],z=trees[j+2],h=trees[j+3];
      const dx=x-scene[0],dy=y-scene[1],dz=z-scene[2];
      if(dx*dx+dy*dy+dz*dz>flora.tree[1]**2)continue;
      const variant=habit(x,y);
      const b=batches[kind-10+variant*10];
      const width=legacy?Math.min(.94,trees[j+4]):trees[j+4];
      const radius=h*(b.radius*Math.max(1,width)+.088+.054*b.hi*b.hi)+.025;
      const mid=z+.5*h*(b.hi+b.lo),span=h*(.5*(b.hi-b.lo)+.033)+.025;
      if(pass===2&&view.casts&&!view.casts(x,y,mid,radius,span,scene))continue;
      if(pass!==2&&(!view.visible(x,y,(pass===1?-1:1)*(z+h*.5),h*.79+.5,h*.65+.2)||
         !view.visible(x,y,pass===1?-mid:mid,radius,span)))continue;
      if(pass===0&&view.behind?.(x,y,mid,radius,span))continue;
      const i=8*b.count++;
      if(i>=b.data.length){const grown=new Float32Array(b.data.length*2);grown.set(b.data);b.data=grown}
      b.data[i+7]=idBase+j/7;
      b.data.set(trees.subarray(j,j+6),i);b.data[i+6]=legacy?kind+20:kind;
      if(legacy){
        b.data[i+4]=Math.min(.94,b.data[i+4]);
        b.data[i+5]*=.79;
      }
      if(h*focal>106*Math.sqrt(dx*dx+dy*dy+dz*dz)){
        if(8*b.nt>=b.close.length){const grown=new Float32Array(b.close.length*2);grown.set(b.close);b.close=grown}
        b.close.set(b.data.subarray(i,i+8),8*b.nt++)
      }
    }
    for(const b of batches)if(b.count){
      submit(b.main,b.data,b.count,pass,b.nt===b.count?b.main.size:b.base)
      if(!pass){stats.trees+=b.count;stats.tips+=b.nt}
      if(b.nt&&b.nt<b.count)submit(b.extra,b.close,b.nt,pass,b.extra.size,b.base)
    }
  }
  draw.stats=stats
  return draw
}
