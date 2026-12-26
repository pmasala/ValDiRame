// Populate 4-metre ground tiles from the very triangles rasterised by
// groundPatches. Each random sequence is a function of its tile or parent tree.
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
// Copy slopes directly from the same world grid as the GPU vertex stream.
function fringe(w){
 if(!w.relief)return ()=>null;
 const e=w.extent(),side=2*e+1;
 const data=new Float32Array(w.memory.buffer,w.relief(),side*side);
 return (x,y)=>{
   if(x*x+y*y>425*425)return null;
   const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
   const k=(a+e)*side+b+e,z=data[k],r=data[k+side],s=data[k+1],d=data[k+side+1];
   const sx=u>=v?r-z:d-s,sy=u>=v?d-r:s-z;
   return [x,y,z+u*sx+v*sy,sx,sy];
 };
}
export function groundCover(w){
 const outside=fringe(w);
 const mem=w.memory.buffer,land=new Float32Array(mem,w.groundBuffer(),251*251*9);
 const trees=new Float32Array(mem,w.plants(0),w.plantCount(0)*7);
 const id=new Int32Array(mem,w.plants(0),trees.length),litter=new Map();
 function base(x,y){
   const gx=Math.floor(x),gy=Math.floor(y),u=x-gx,v=y-gy;
   const i=((gx+125)*251+gy+125)*9;
   const a=land[i+2],b=land[i+2261],d=land[i+11],c=land[i+2270];
   const sx=u>=v?b-a:c-d,sy=u>=v?c-b:d-a;
   return [x,y,a+u*sx+v*sy,sx,sy];
 }
 for(let i=0;i<trees.length;i+=7){
   const k=id[i+6];if(k<15&&k!==1&&k!==2&&k!==12)continue;
   const rnd=random(i*8797+38317),h=trees[i+3];
   const pool=k===17||k===1||k===2?54:30;
   for(let j=0;j<pool;j++){
     let angle=rnd()*Math.PI*2,r=.46+(.17+.22*rnd())*h*rnd();
     const x=trees[i]+r*Math.cos(angle),y=trees[i+1]+r*Math.sin(angle);
     if(Math.max(Math.abs(x),Math.abs(y))>124||!w.grassy(x,y))continue;
     const tile=Math.floor(x/4)*256+Math.floor(y/4);
     if(!litter.has(tile))litter.set(tile,[]);
     const airborne=j<2?h*(.36+.19*rnd()):0;
     const size=(k===12?.042:.078)*(.5+.75*rnd());
     litter.get(tile).push(...base(x,y),size,rnd(),airborne);
   }
 }
 function tile(i,j){
   const grass=[],leaves=litter.get(i*256+j)||[],rnd=random(Math.imul(i,1848683)^Math.imul(j,11283683)^1235821);
   for(let n=0;n<210;n++){
     // Stratification avoids bald holes and regular rows even at grazing angles.
     let x=i*4+4*(n%15+rnd())/15,y=j*4+4*(Math.floor(n/15)+rnd())/14;
     const radius=Math.max(Math.abs(x),Math.abs(y));
     let foot;
     if(radius<=124){if(!w.grassy(x,y))continue}
     else {
       foot=radius<125?base(x,y):outside(x,y);
       if(!foot||foot[2]<.48||foot[2]>48||rnd()>w.coverAt(x,y))continue;
     }
     const cover=Math.sin(x*1.11+y*.63)+.69*Math.sin(y*2.7-x*1.9);
     const thinning=x*x+y*y>86*86?.42+.58*w.coverAt(x,y):1;
     const patch=.67*Math.sin(.53*x+.83*y+1.24*Math.sin(.67*x))+.33*Math.sin(.73*y-1.42*x);
     const height=(.106+.157*rnd())*(1.09+.196*cover+.20*patch)*thinning;
     // A short sward down the middle of the glade, with light on taller margins.
     const path=x>-23&&x<-9&&Math.abs(y-21.92)<.71;
     // Tufted hairgrass, in drift-like groups. A hash, rather than a
     // second call to rnd(), preserves the next plant's exact root.
     const soil=foot||base(x,y),seed=rnd(),luck=seed*297.31%1;
     const maturity=Math.max(0,Math.min(1,.54+.53*patch+.17*cover));
     const head=!path&&soil[2]<30&&thinning>.62&&height>.108&&luck<.023+.216*maturity*maturity?
       (.31+.47*(seed*77.47%1)+.22*maturity)*thinning:0;
     grass.push(...soil,height*(path?.76:1.11),seed,head);
   }
   // One box for the tile. Rejecting a complete slope is cheaper than
   // walking its blades for the main and reflection passes.
   let lo=Infinity,hi=-Infinity;
   for(let j=2;j<grass.length;j+=8){lo=Math.min(lo,grass[j]);hi=Math.max(hi,grass[j])}
   return {grass:Float32Array.from(grass),leaves,x:i*4+2,y:j*4+2,z:(lo+hi)*.5,h:(hi-lo)*.5};
 }
 return tile;
}
export function undergrowth(gl,w){
 const tile=groundCover(w),cache=new Map();
 // The driver can still be reading a reflected or near meadow while we
 // prepare the next one. Use disjoint streams and upload only changed spans.
 const v=new Float32Array(11*186000);
 // A blade's two upper corners coincide because (1-t*t) is zero.
 // Never send that triangle. The other three reuse the middle pair.
 const folds=Uint16Array.from([...Array.from({length:21},(_,i)=>i),...
   Array.from({length:7},(_,i)=>[0,1,2,0,2,5,5,2,8].map(j=>21+i*12+j)).flat()])
 const blades=gl.createBuffer()
 gl.bindVertexArray(null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,blades)
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,folds,gl.STATIC_DRAW)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null)
 function stream(){
   const vao=gl.createVertexArray(),buffer=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   for(let a=0;a<3;a++){
     gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,a===2?3:4,gl.FLOAT,false,44,a*16);gl.vertexAttribDivisor(a,1);
   }
   let previous=new Float32Array(0),last=0;
   return (start,end,vertices)=>{
     const n=end-start;
     gl.bindVertexArray(vao);
     if(n>previous.length){
       previous=new Float32Array(Math.max(1024,Math.ceil(n*1.25)));last=0;
       gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
       gl.bufferData(gl.ARRAY_BUFFER,previous.byteLength,gl.DYNAMIC_DRAW);
     }
     let lo=0,hi=n;
     while(lo<last&&lo<n&&previous[lo]===v[start+lo])lo++;
     if(n===last)while(hi>lo&&previous[hi-1]===v[start+hi-1])hi--;
     if(hi>lo){
       const changes=v.subarray(start+lo,start+hi);
       previous.set(changes,lo);
       gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,lo*4,changes);
     }
     last=n;
     if(vertices===105){
       gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,blades)
       gl.drawElementsInstanced(gl.TRIANGLES,folds.length,gl.UNSIGNED_SHORT,0,n/11)
     }else gl.drawArraysInstanced(gl.TRIANGLES,0,vertices,n/11);
   };
 }
 const streams=Array.from({length:10},stream);
 const land=new Float32Array(w.memory.buffer,w.groundBuffer(),251*251*9);
 function area(i,j){
   // The plane through any three of these terrain samples lies between
   // the minimum and maximum sampled height. No blades are generated yet.
   let lo=Infinity,hi=-Infinity;
   for(let x=Math.max(0,i*4+125);x<=Math.min(250,i*4+129);x++)
     for(let y=Math.max(0,j*4+125);y<=Math.min(250,j*4+129);y++){
       const z=land[9*(251*x+y)+2];lo=Math.min(lo,z);hi=Math.max(hi,z);
     }
   const radius=Math.max(Math.abs(i*4+2),Math.abs(j*4+2));
   if(w.relief&&radius>=123&&radius<428){
     const height=w.height(i*4+2,j*4+2);
     if(height>57)return {h:-1};
     lo=Math.min(lo,height-9);hi=Math.max(hi,height+9);
   }
   return {i,j,x:i*4+2,y:j*4+2,z:(lo+hi)*.5,h:(hi-lo)*.5,content:null};
 }
 let key;
 return function(view,scene,pass,prog){
   const cx=Math.floor(scene[0]/4),cy=Math.floor(scene[1]/4);
   if(key!==cx*256+cy){
     key=cx*256+cy;
     const visible=new Set();
     for(let i=cx-12;i<=cx+12;i++)for(let j=cy-12;j<=cy+12;j++){
       let id=i*256+j;
       visible.add(id);if(!cache.has(id))cache.set(id,area(i,j));
     }
     for(const id of cache.keys())if(!visible.has(id))cache.delete(id);
   }
   const batch=pass*4;
   // The reflection has half the axial resolution. Keep the primary
   // four blades, fold in secondary ones with the same width integral.
   const density=pass===1?2:1;
   const seedRange=19**2/density**2;
   const ex=scene[0],ey=scene[1],sign=pass===1?-1:1;
   const split=11*15000,horizon=11*65000;
   const heads=11*166000;
   let near=0,far=split,outer=horizon,ear=heads;
   const actor=4,companion=10;
   const ax=w.readState(actor),ay=w.readState(actor+1),bx=w.readState(companion),by=w.readState(companion+1);
   for(const area of cache.values()){
     const dx=ex-area.x,dy=ey-area.y;
     if(dx*dx+dy*dy>51*51||area.h<0)continue;
     if(!area.content&&!view.visible(area.x,area.y,(area.z+.21)*sign,3.23,.83+area.h))continue;
     const cell=area.content??=tile(area.i,area.j);
     const data=cell.grass;
     if(!data.length||!view.visible(cell.x,cell.y,(cell.z+.21)*sign,3.23,.83+cell.h))continue;
     // Footprint memory is exhausted after 2.17 seconds. Keep both actors
     // and their trails, even with the long lens facing away from the dog.
     const stamps=Math.min((cell.x-ax)**2+(cell.y-ay)**2,(cell.x-bx)**2+(cell.y-by)**2)<26*26;
     for(let i=0;i<data.length;i+=8){
       const x=data[i],y=data[i+1],z=data[i+2],d=(x-ex)**2+(y-ey)**2;
       const span=data[i+7]>.0?.92:.62;
       if(d>=48*48||!view.visible(x,y,(z+.21)*sign,span,span))continue;
       if(pass===0&&view.behind?.(x,y,z+.21,span,span))continue;
       // All wind and bend terms keep a vanished blade at zero width.
       // Use the upper scatter bound, never guess which seed is lit.
       const scaled=d*density*density,jitter=(data[i+6]-.5)*3+1.01;
       if(d>(45.51+jitter)**2)continue;
       const band=scaled<(9.96+.42*jitter)**2?0:scaled<(25.51+jitter)**2?1:2;
       const q=band===0?near:band===1?far:outer;
       const packed=stamps?w.grassStamp(x,y):0;
       for(let j=0;j<8;j++)v[q+j]=data[i+j];
       v[q+8]=packed?((packed>>16)-127)/126:0;
       v[q+9]=packed?(((packed>>8)&255)-127)/126:0;
       v[q+10]=(packed&255)/255;
       if(d<seedRange&&data[i+7]>0&&d*density*density<(16.01+2.5*data[i+6])**2){
         for(let j=0;j<11;j++)v[ear++]=v[q+j];
       }
       if(band===0)near+=11;else if(band===1)far+=11;else outer+=11;
     }
   }
   if(near>split||far>horizon||outer>heads||ear>v.length)throw Error('Capacità del prato superata');
   prog.send('uniform1i','leafPass',0);
   if(near)streams[batch](0,near,105);
   if(far>split)streams[batch+1](split,far,21);
   if(outer>horizon)streams[batch+2](horizon,outer,12);
   if(ear>heads){
     prog.send('uniform1i','leafPass',2);
     streams[8+pass](heads,ear,114);
   }
   let n=0;
   for(const area of cache.values()){
     const dx=ex-area.x,dy=ey-area.y;
     if(dx*dx+dy*dy>19*19||area.h<0)continue;
     const cell=area.content??=tile(area.i,area.j);
     const group=cell.leaves;
     for(let i=0;i<group.length;i+=8){
       const x=group[i],y=group[i+1],z=group[i+2],drop=group[i+7];
       if((x-ex)**2+(y-ey)**2>(drop?256:196))continue;
       if(!view.visible(x,y,(z+drop*.5)*sign,drop?2.3:.42,drop*.5+.37))continue;
       for(let j=0;j<8;j++)v[n++]=group[i+j];
       const packed=w.grassStamp(x,y);
       v[n++]=packed?((packed>>16)-127)/126:0;
       v[n++]=packed?(((packed>>8)&255)-127)/126:0;
       v[n++]=(packed&255)/255;
     }
   }
   if(!n)return;
   prog.send('uniform1i','leafPass',1);
   streams[batch+3](0,n,36);
 };
}

// Keep at most one pollinator per 4 m flower patch. Choose actual flower
// positions, excluding paths and water, and upload the small list just once.
export function meadowLife(gl,herbs){
 const cells=new Set(),origins=[];
 for(let i=0;i<herbs.length;i+=7){
   if(herbs[i+6]<30)continue;
   const key=Math.floor(herbs[i]/4)*256+Math.floor(herbs[i+1]/4);
   if(cells.has(key))continue;
   cells.add(key);
   origins.push(herbs[i],herbs[i+1],herbs[i+2],herbs[i+3]);
 }
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(origins),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);
 gl.vertexAttribDivisor(0,1);
 return ()=>{gl.bindVertexArray(vao);gl.drawArraysInstanced(gl.TRIANGLES,0,96,origins.length/4)};
}
