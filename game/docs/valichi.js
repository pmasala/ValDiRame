import {diamondField} from './engine3d/diamonds.js';
import {rangeQueue} from './engine3d/residency.js';
// One immutable height buffer feeds the vertex stream, touch picking and
// footsteps. Distant tiles keep every metre of their shared boundary.
export function highlands(gl,w,north=false){
 const ranges=rangeQueue(gl);
 const E=w.extent(),side=E*2+1;
 const land=new Float32Array(w.memory.buffer,w.relief(),side*side);
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 function upload(slot,data,size,type,normalised){
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(slot);
   gl.vertexAttribPointer(slot,size,type,normalised,0,0);
 }
 upload(0,land,1,gl.FLOAT,false);
 const lighting=new Uint8Array(4*land.length);
 for(let i=side+1;i<land.length-side-1;i++){
   const x=.5*(land[i-side]-land[i+side]),y=.5*(land[i-1]-land[i+1]);
   const len=127/Math.hypot(x,y,1);
   lighting[i*4]=128+x*len;lighting[i*4+1]=128+y*len;lighting[i*4+2]=128+len;
   const cavity=.25*(land[i-1]+land[i+1]+land[i-side]+land[i+side])-land[i];
   lighting[i*4+3]=Math.min(255,Math.max(0,128+cavity*216));
 }
 upload(1,lighting,4,gl.UNSIGNED_BYTE,true);
 const indices=new Uint32Array(land.length*11),tiles=[];
 let n=0;
 for(let x=-E;x<E;x+=25)for(let y=-E;y<E;y+=25){
   if(Math.max(Math.abs(x+12),Math.abs(y+12))<125||Math.hypot(x+12,y+12)>466)continue;
   const start=n,origin=(x+E)*side+y+E;
   let lo=Infinity,hi=-Infinity;
   // Contiguous five-metre windows let us replace just the near face.
   // Their coarse edges still use exactly the one-metre terrain triangles.
   for(let tx=0;tx<25;tx+=5)for(let ty=0;ty<25;ty+=5){
     for(let i=tx;i<=tx+5;i++)for(let j=ty;j<=ty+5;j++){
       const a=origin+i*side+j;
       lo=Math.min(lo,land[a]);hi=Math.max(hi,land[a]);
       if(i===tx+5||j===ty+5)continue;
       indices[n++]=a;indices[n++]=a+side;indices[n++]=a+side+1;
       indices[n++]=a;indices[n++]=a+side+1;indices[n++]=a+1;
     }
   }
   tiles.push({x:x+12.5,y:y+12.5,z:(lo+hi)*.5,h:(hi-lo)*.5,origin,start,near:true});
 }
 function windows(tile){
   if(tile.windows)return tile.windows;
   const cells=[];
   for(let i=0;i<25;i+=5)for(let j=0;j<25;j+=5){
     const origin=tile.origin+i*side+j;
     let lo=Infinity,hi=-Infinity;
     for(let u=0;u<=5;u++)for(let v=0;v<=5;v++){
       const z=land[origin+u*side+v];lo=Math.min(lo,z);hi=Math.max(hi,z);
     }
     cells.push({origin,x:tile.x-10+i,y:tile.y-10+j,z:(lo+hi)*.5,h:(hi-lo)*.5,start:tile.start+150*cells.length});
   }
   return tile.windows=cells;
 }
 const diamonds=diamondField(side);
 for(const tile of tiles){
   diamonds.measure(land,tile.origin);
   for(const tier of [0,1]){
     const page=diamonds.write(indices,n,tier?.18:.39);
     // Identical counts imply the same nested cut. Alias it, including
     // the fine fallback, instead of allocating a redundant index span.
     if(tier&&page.end-n===tile.stop-tile.far){
       tile.middle=tile.far;tile.middleStop=tile.stop;tile.residual=tile.error;
       continue
     }
     const useful=page.end-n<3600;
     const begin=useful?n:tile.start,end=useful?page.end:tile.start+3750,err=useful?page.error:0;
     if(!tier){tile.far=begin;tile.stop=end;tile.error=err}
     else{tile.middle=begin;tile.middleStop=end;tile.residual=err}
     if(useful)n=page.end;
   }
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,n),gl.STATIC_DRAW);
 // Stream one compact descriptor per visible square metre instead of an
 // expanded vertex buffer per 5x5 window. All cells at one level share an
 // index grid. Allocate each grid only on the first frame that needs it.
 const levels=[],stride=60,capacity=1536; // bounding square of radius 16 m
 const demand=new Float32Array(64*64),stamp=new Uint32Array(64*64);
 let tick=0;
 const stats={multi:ranges.multi,indexBytes:n*4,medium:0,saved:0,fine:0,parent:0,maxParentPx:0,cells:new Uint16Array(6),triangles:0,bytes:0,draws:0,grids:0};
 function grid(level){
   if(levels[level])return levels[level];
   const steps=1<<level,row=steps+1,idx=new Uint16Array(6*steps*steps);
   let k=0;
   for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
     const a=i*row+j;
     idx[k++]=a;idx[k++]=a+row;idx[k++]=a+row+1;
     idx[k++]=a;idx[k++]=a+row+1;idx[k++]=a+1;
   }
   const data=new ArrayBuffer(capacity*stride);
   const v={vao:gl.createVertexArray(),buffer:gl.createBuffer(),count:idx.length,
     f:new Float32Array(data),u:new Uint8Array(data),words:new Uint32Array(data),last:new Uint32Array(0),steps,allocated:0};
   gl.bindVertexArray(v.vao);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ARRAY_BUFFER,v.buffer);
   const bind=(slot,size,type,offset)=>{
     gl.vertexAttribPointer(slot,size,type,type===gl.UNSIGNED_BYTE,stride,offset);
     gl.enableVertexAttribArray(slot);gl.vertexAttribDivisor(slot,1);
   };
   bind(2,3,gl.FLOAT,0);bind(3,4,gl.FLOAT,12);
   for(let q=0;q<4;q++)bind(4+q,4,gl.UNSIGNED_BYTE,28+q*4);
   bind(8,4,gl.FLOAT,44);
   // gl_VertexID supplies local grid coordinates. WebGL also requires
   // an enabled attribute with zero divisor for instanced indexed draws.
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(row*row),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,1,gl.UNSIGNED_BYTE,false,0,0);
   gl.bindVertexArray(vao);
   stats.grids++;
   return levels[level]=v;
 }
 function gap2(c,s,r){
   const dx=Math.max(0,Math.abs(c.x-s[0])-r),dy=Math.max(0,Math.abs(c.y-s[1])-r);
   const dz=Math.max(0,Math.abs(c.z-s[2])-c.h);
   return dx*dx+dy*dy+dz*dz;
 }
 // Demand is evaluated at shared world vertices. The same edge gets the
 // same density from either side, also in the mirrored view.
 function density(x,y,id,scene,focal){
   const key=(x&63)*64+(y&63);
   if(stamp[key]===tick)return demand[key];
   stamp[key]=tick;
   const z=land[id],up=(lighting[id*4+2]-128)/127;
   const dx=x-scene[0],dy=y-scene[1],dz=z-scene[2];
   const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
   const cliff=Math.min(1,Math.max(0,(.94-up)*3.1));
   const altitude=Math.min(1,Math.max(0,(z-5)/16),Math.max(0,(136-z)/20));
   const footprint=focal*(.4+.88*cliff)/Math.sqrt(1.48+dist*dist);
   // Concentrate samples on eroded faces. The shared corner function
   // remains identical for any pair of patches, including reflected passes.
   const detail=Math.log2(Math.max(1,footprint/(17-4.1*cliff)));
   const taper=Math.max(0,Math.min(1,(15.8-dist)/5));
   demand[key]=Math.min(5,detail)*taper*altitude*Math.min(1,cliff*3);
   return demand[key];
 }
 function refine(c,scene,focal,view,pass){
   for(let i=0;i<5;i++)for(let j=0;j<5;j++){
     const x=c.x-2.5+i,y=c.y-2.5+j,a=c.origin+i*side+j;
     const b=a+side,d=b+1,e=a+1;
     const hi=Math.max(land[a],land[b],land[d],land[e]),lo=Math.min(land[a],land[b],land[d],land[e]);
     if(!view.visible(x+.5,y+.5,(pass===1?-.5:.5)*(hi+lo),.94,(hi-lo)*.5+.44))continue;
     const l0=density(x,y,a,scene,focal),l1=density(x+1,y,b,scene,focal);
     const l2=density(x+1,y+1,d,scene,focal),l3=density(x,y+1,e,scene,focal);
     const level=Math.ceil(Math.max(l0,l1,l2,l3)),v=grid(level);
     const k=stats.cells[level]++*15;
     if(k>=v.f.length)throw Error('Superata la finestra del terreno');
     const f=v.f;
     f[k]=x;f[k+1]=y;f[k+2]=v.steps;
     f[k+3]=land[a];f[k+4]=land[b];f[k+5]=land[d];f[k+6]=land[e];
     const j4=4*k+28;
     for(let q=0;q<4;q++){
       v.u[j4+q]=lighting[a*4+q];v.u[j4+4+q]=lighting[b*4+q];
       v.u[j4+8+q]=lighting[d*4+q];v.u[j4+12+q]=lighting[e*4+q];
     }
     f[k+11]=l0;f[k+12]=l1;f[k+13]=l2;f[k+14]=l3;
   }
 }
 function draw(view,scene,pass,focal=742){
   tick++;stats.saved=stats.medium=stats.parent=stats.fine=stats.maxParentPx=0;stats.cells.fill(0);stats.triangles=stats.bytes=stats.draws=0;
   gl.bindVertexArray(vao);
   let a=-1,b=0;
   function span(start,end){
     if(a>=0&&b!==start){ranges.push(a,b);a=-1}
     if(a<0)a=start;
     b=end;
   }
   for(const tile of tiles){
     if(!view.visible(tile.x,tile.y,pass===1?-tile.z:tile.z,13,tile.h+.51))continue;
     if(gap2(tile,scene,12.5)<256){
       for(const cell of windows(tile)){
         if(!view.visible(cell.x,cell.y,pass===1?-cell.z:cell.z,3,cell.h+.51))continue;
         if(gap2(cell,scene,2.5)<256)refine(cell,scene,focal,view,pass);
         else span(cell.start,cell.start+150);
       }
       continue;
     }
     // Estimate error in screen pixels, anchored on the direct eye even
     // during reflection. Only evaluate newly visible tiles, once each.

     const scale=focal/Math.sqrt(gap2(tile,scene,12.5));
     const projected=tile.error*scale;
     const protect=north&&tile.y>180&&tile.z+tile.h>68;
     tile.near=protect||projected>(tile.near?.78:.97);
     const medium=tile.residual*scale;
     tile.full=protect||tile.middle===tile.start||medium>(tile.full?.79:.97);
     if(!tile.near){
       stats.parent++;stats.saved+=1250-(tile.stop-tile.far)/3;
       stats.maxParentPx=Math.max(stats.maxParentPx,projected);span(tile.far,tile.stop);
     }else if(!tile.full){
       stats.medium++;stats.saved+=1250-(tile.middleStop-tile.middle)/3;
       stats.maxParentPx=Math.max(stats.maxParentPx,medium);span(tile.middle,tile.middleStop);
     }else{stats.fine++;span(tile.start,tile.start+3750);}
   }
   if(a>=0)ranges.push(a,b);
   ranges.flush();
   for(let level=0;level<6;level++){
     const count=stats.cells[level];
     if(!count)continue;
     const v=levels[level];
     gl.bindVertexArray(v.vao);gl.bindBuffer(gl.ARRAY_BUFFER,v.buffer);
     if(count>v.allocated){
       v.allocated=Math.min(capacity,Math.max(32,2**Math.ceil(Math.log2(count))));
       gl.bufferData(gl.ARRAY_BUFFER,v.allocated*stride,gl.DYNAMIC_DRAW);
       v.last=new Uint32Array(v.allocated*15);v.previous=0;
     }
     // Preserve resident descriptors when the eye remains still. Comparing
     // packed words also covers lighting bytes that happen to form NaNs.
     let changed=count!==v.previous;
     for(let j=0;!changed&&j<count*15;j++)changed=v.last[j]!==v.words[j];
     if(changed){
       gl.bufferSubData(gl.ARRAY_BUFFER,0,v.u.subarray(0,count*stride));
       v.last.set(v.words.subarray(0,count*15));v.previous=count;
       stats.bytes+=count*stride;
     }
     gl.drawElementsInstanced(gl.TRIANGLES,v.count,gl.UNSIGNED_SHORT,0,count);
     stats.draws++;stats.triangles+=count*v.count/3;
   }
 }
 // Clip each tile against the same orthographic box as lightSpace().
 // Reuse static metre indices and combine consecutive spans. No extra
 // grid uploads or dependence on which side the player is looking at.
 draw.cast=(centre,scene)=>{
   const x=scene[12],y=scene[13],z=Math.max(.27,scene[14]);
   const len=Math.hypot(x,y,z),xz=Math.hypot(x,z);
   const xx=z/xz,xz0=-x/xz,yx=-y*x/(len*xz),yy=xz/len,yz=-y*z/(len*xz);
   gl.bindVertexArray(vao);
   let a=-1,b=0;
   for(const t of tiles){
     const u=t.x-centre[0],v=t.y-centre[1],w=t.z-centre[2];
     const h=t.h+.21;
     if(Math.abs(xx*u+xz0*w)>38+13*xx+h*Math.abs(xz0)||
        Math.abs(yx*u+yy*v+yz*w)>38+13*(Math.abs(yx)+yy)+h*Math.abs(yz)||
        Math.abs(x*u+y*v+z*w)>88*len+13*(Math.abs(x)+Math.abs(y))+h*z)continue;
     if(a>=0&&b!==t.start){ranges.push(a,b);a=-1}
     if(a<0)a=t.start;
     b=t.start+3750;
   }
   if(a>=0)ranges.push(a,b);
   ranges.flush();
 };
 draw.stats=stats;
 draw.inView=view=>tiles.some(t=>t.z+t.h>12&&view.visible(t.x,t.y,t.z,13,t.h+.51));
 draw.needsStone=(view,scene)=>{
   if(Math.max(Math.abs(scene[0]),Math.abs(scene[1]))<100)return false;
   for(const tile of tiles){
     if(gap2(tile,scene,12.5)>24*24||tile.z+tile.h<6||!view.visible(tile.x,tile.y,tile.z,13,tile.h+.51))continue;
     for(const c of windows(tile)){
       if(c.z+c.h>=6&&c.h>.45&&gap2(c,scene,2.5)<24*24&&view.visible(c.x,c.y,c.z,3,c.h+.51))return true;
     }
   }
   return false;
 };
 return draw;
}
// Scatter small outcrops in 8 m patches. Reuse the same 49 buffer slots
// while walking. A change of cell replaces only the newly visible fringe.
export function scree(gl,w,geometry){
 const size=7,capacity=32*45,slots=new Int32Array(size*size).fill(-1);
 const mesh=geometry(size*size*capacity*24,24);
 const batch=new Float32Array(capacity*6);
 let lastX,lastY;
 function patch(i,j){
   const key=(i+80)*256+j+80,slot=((i+77)%size)*size+(j+77)%size;
   if(slots[slot]===key)return;
   slots[slot]=key;
   let seed=Math.imul(key,1299877)^0xbcede;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   let count=0;
   const point=(p,c,l)=>{batch[count++]=p[0];batch[count++]=p[1];batch[count++]=p[2];
     batch[count++]=c[0]*l;batch[count++]=c[1]*l;batch[count++]=c[2]*l;};
   for(let b=0;b<4;b++){
     const x=8*(i+rand()),y=8*(j+rand()),z=w.height(x,y);
     if(Math.max(Math.abs(x),Math.abs(y))<132||z<4||z>119||w.coverAt(x,y)>.68*rand())continue;
     const slope=Math.hypot(w.height(x+.5,y)-w.height(x-.5,y),w.height(x,y+.5)-w.height(x,y-.5));
     if(slope>1.06)continue;
     const scatter=rand()*6.283;
     for(let k=0;k<8;k++){
       const u=x+(rand()-.5)*3,v=y+(rand()-.5)*2;
       const dx=w.height(u+.25,v)-w.height(u-.25,v),dy=w.height(u,v+.25)-w.height(u,v-.25);
       const grade=2*Math.hypot(dx,dy);
       if(grade>1.06)continue;
       const a=grade<.32?scatter:Math.atan2(dx,-dy)+.085*(scatter-3.14);
       const co=Math.cos(a),si=Math.sin(a);
       const s=k===0?.12+.25*rand():.026+.111*rand(),h=(.018+.27*s)*(1-.24*grade);
       const centre=[u,v,w.height(u,v)+h],edge=[],shade=.51+.52*rand(),rust=23*rand();
       const bed=z+.176*u-.094*v+2.6*Math.sin(.042*u+.019*v)+.73*Math.sin(.061*v-.074*u);
       const rock=Math.sin(.016*u-.009*v)+.54*Math.sin(.041*bed+.013*v)+.24*Math.cos(.052*u+.032*v);
       const c=z>91||rock<-.39?[147,161,182]:rock>.37?[191+rust,157+.6*rust,135]:[198,188,171];
       for(let m=0;m<5;m++){
         const t=1.256637*m+.33*rand(),p=Math.cos(t)*s,q=Math.sin(t)*s*.62;
         const X=u+p*co-q*si,Y=v+p*si+q*co;
         edge.push([X,Y,w.height(X,Y)+h*(.27+.54*rand())]);
       }
       for(let m=0;m<5;m++){
         const p=edge[m],q=edge[(m+1)%5],l=shade*(.77+.28*rand());
         point(centre,c,l);point(p,c,l);point(q,c,l);
         const foot=[p[0],p[1],p[2]-h-.13],toe=[q[0],q[1],q[2]-h-.13];
         point(p,c,l*.62);point(foot,c,l*.31);point(q,c,l*.62);
         point(foot,c,l*.31);point(toe,c,l*.31);point(q,c,l*.62);
       }
     }
   }
   batch.fill(0,count);
   gl.bufferSubData(gl.ARRAY_BUFFER,slot*capacity*24,batch);
 }
 return scene=>{
   if(Math.max(Math.abs(scene[0]),Math.abs(scene[1]))<102)return;
   const a=Math.floor(scene[0]/8),b=Math.floor(scene[1]/8);
   gl.bindVertexArray(mesh.vao);
   if(a!==lastX||b!==lastY){
     gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
     for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++)patch(i,j);
     lastX=a;lastY=b;
   }
   gl.drawArrays(gl.TRIANGLES,0,size*size*capacity);
 };
}
