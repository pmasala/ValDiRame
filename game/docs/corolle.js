import {flora,fade} from './lod.js?v=23';
// Canonical models, metres relative to mature height. Local X and Y are
// expressed in units of crown width. Each branch has its own spring index.
const pi=Math.PI, tau=2*pi;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>s*v),unit=a=>mul(a,1/Math.max(1e-8,Math.hypot(...a)));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const xyz=(a,r,h=0)=>[Math.cos(a)*r,Math.sin(a)*r,h];
const z=[0,0,1];
const rgb=h=>[h>>16,h>>8&255,h&255].map(k=>k/255);
const blend=(a,b,f)=>add(mul(a,1-f),mul(b,f));
const colors=[0x9eb437,0xacc956,0x6da347,0x81b44a,0x77a63a,0x599552,0x9ec751,0x87a93b,0x77a644,0x8db435,
  0x578338,0xbdc091,0x709a3c,0x497039,0x62974c,0x789641,0x92ad53,0x628c40,0x77a075,0x819944];
// One shared curved surface tessellator for tepals, leaflets and folded petals.
export function herb(id,reduced=false){
 const k=id-20,V=[],indices=[],volumes=[],green=rgb(colors[k]);
 // Each row contracts onto an existing row of the very same organ. Both
 // parent maps use canonical vertex IDs so that the second contraction
 // starts precisely where the first one ended.
 const middle=[],outer=[],far=[];
 function grid(start,n,m,midRows,midCols,endRows,endCols,loop=false){
   const stride=m+Number(!loop);
   for(let j=0;j<=n;j++)for(let i=0;i<stride;i++){
     const v=start+j*stride+i;
     const r=Math.round(j*midRows/n),c=Math.round(i*midCols/m);
     const anchor=(a,b)=>start+Math.round(a*n/midRows)*stride+(Math.round(b*m/midCols)%stride);
     middle[v]=anchor(r,c);
     outer[v]=anchor(Math.round(Math.round(r*endRows/midRows)*midRows/endRows),
                     Math.round(Math.round(c*endCols/midCols)*midCols/endCols));
     // Last cut contracts only the interior rows of a curved surface.
     // Preserve organ endpoints, crease and joint. Never merge across organs.
     const rows=Math.min(2,endRows);
     const row=Math.round(r*endRows/midRows);
     const fr=Math.round(Math.round(row*rows/endRows)*endRows/rows);
     far[v]=loop?outer[v]:anchor(Math.round(fr*midRows/endRows),
                  Math.round(Math.round(c*endCols/midCols)/endCols)*midCols);
   }
 }
 let seed=8733141+1037*k,slot=0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function tri(a,b,c){indices.push(a,b,c)}
 function point(p,normal,c,u,v,material){
   const h=Math.min(5,Math.max(0,Math.floor(p[2]*6))),i=slot*6+h;
   let cell=volumes[i]??(volumes[i]={x:0,y:0,z:0,n:0,points:[]});
   cell.x+=p[0];cell.y+=p[1];cell.z+=p[2];cell.n++;cell.points.push(p);
   V.push(...p,...normal,...c,u,v,material,slot);return V.length/13-1;
 }
 // A ruled strip with a real folded midrib. Edge, base and tip shades
 // are anchored to the plant rather than the camera.
 function blade(origin,dir,across,bend,color,type=1,segments=3,cup=.18,shape=.7){
   const w=Math.hypot(...across),up=unit(cross(dir,across)),curve=unit(add(up,mul(unit(dir),.11)));
   const soft=type===2,wide=soft||type===4,steps=soft&&!reduced?(k===14?7:4):2;
   if(!reduced&&!soft&&segments<5&&(k===3||k===6))segments=5;
   if(soft)segments=(k===12||k===18)?7:k===14?16:10;
   if(reduced)segments=soft?4:(type===1&&segments<=2?2:Math.min(3,segments));
   const first=V.length/13;
   let before;
   for(let j=0;j<=segments;j++){
     let t=j/segments;
     if(soft)t=(1-Math.cos(pi*t))*.5;
     let radius=Math.pow(Math.max(.0001,Math.sin(pi*Math.pow(t,shape))),.68);
     if(soft)radius=Math.pow(Math.max(.0001,Math.sin(pi*t**1.25)),k===11?.55:k===14?.56:.39);
     if(type===4)radius=.12+.88*Math.sin(t*pi*.73);
     let row=[];
     for(let v=0;v<=steps;v++){
       const s=v*2/steps-1;
       let u=t;
       if(!soft)u*=1-.071*s*s*t;
       // Meet at one tip. Let both margins roll towards it instead
       // of folding a long line of coincident vertices back on itself.
       if(soft)u*=1.-radius*t*(.051*s*s+.034*Math.cos(4*s+.6)*t);
       let pivot=add(add(origin,mul(dir,u)),mul(bend,u*u));
       let tangent=add(dir,mul(bend,2*u));
       let axis=unit(cross(tangent,across));
       const serration=soft?.94+.096*Math.sin(13*t+3*s+k):1.+.051*Math.sin(t*21.+k-2.*s);

       let roll=wide?s*s*cup*(1+.29*Math.sin(t*7.4+s*4.3))+.09*s*Math.sin(7*t):Math.abs(s)*cup;
       let p=add(add(pivot,mul(across,s*radius*serration)),mul(curve,w*roll*radius));
       let normal=unit(add(axis,mul(unit(across),-s*cup*1.72)));
       if(soft){
         const wave=5*t+k*.47+slot*1.37+dir[2]*8;
         // Paper-thin asymmetric rim with pleats held by the central rib.
         const twist=.088*Math.sin(wave)+.058*Math.sin(13*t+2.6*s);
         const flute=Math.sin(s*8+wave*.7);
         p=add(p,mul(curve,w*radius*(s*twist+.042*s*s*flute)));
         normal=unit(add(normal,mul(unit(across),-.61*twist-.113*s*flute)));
       }
       let tone=soft?(.62+.442*t)*(1.02-.094*s+.047*Math.cos(6*s+t)):
         (.67+.39*t)*(s===0?1.063:s<0?1.02:.93);
       row.push(point(p,normal,mul(color,tone),s,t,type));
     }
     if(before)for(let l=0;l<steps;l++){
       tri(before[l],row[l],row[l+1]);tri(before[l],row[l+1],before[l+1]);
     }
     before=row;
   }
   const rows=soft?Math.min(6,segments):Math.min(segments,segments>4?4:3);
   grid(first,segments,steps,rows,soft?Math.min(steps,4):2,soft?4:2,soft||type===4||segments>3?2:1);
   // Both margins meet at a point at the base and tip. Contract just
   // these microscopic edges on the last indexed cut. Keep full-width
   // needles and every bend joint, before and after the contraction.
   if(type!==4)for(let i=first;i<V.length/13;i++){
     const v=far[i],row=Math.floor((v-first)/(steps+1));
     if(row===0||row===segments){
       const left=first+row*(steps+1),a=13*v,b=13*left;
       if(Math.hypot(V[a]-V[b],V[a+1]-V[b+1],V[a+2]-V[b+2])<.003)far[i]=left;
     }
   }
 }
 function stem(a,b,r,tone,d=r*.75,faces=3){
   const dir=unit(sub(b,a)),right=unit(cross(dir,Math.abs(dir[2])>.94?[1,0,0]:z)),up=cross(dir,right);
   const vert=(theta,end)=>{
     const n=add(mul(right,Math.cos(theta)),mul(up,Math.sin(theta)));
     return point(add(end?b:a,mul(n,end?d:r)),n,tone,0,end,0);
   };
   const first=V.length/13;
   for(let end=0;end<2;end++)for(let i=0;i<faces;i++)vert(i*tau/faces,end);
   for(let i=0;i<faces;i++){
     const u=first+i,v=first+(i+1)%faces;
     tri(u,v,u+faces);tri(u+faces,v,v+faces);
   }
   grid(first,1,faces,1,Math.min(faces,4),1,3,true);
   // Collapse subpixel stamens to their own centreline. Both endpoints
   // of the transition have the same joint and colour neighbourhood.
   if(r<.009)for(let i=0;i<faces*2;i++)far[first+i]=first+(i>=faces?faces:0);
 }
 function bud(p,r,c,elong=1){
   let last,first=V.length/13;
   const sides=reduced?(k===14?6:4):r>.023?9:k===14?8:5,levels=reduced?(k===14?3:2):r>.023||k===14?5:3;
   for(let i=0;i<=levels;i++){
     let a=pi*(i/levels-.5);
     const ring=Array.from({length:sides},(_,j)=>{
       const n=xyz(j*tau/sides,Math.cos(a),Math.sin(a));
       // Paired pollen sacs. Keep the tapered tip on the same joint
       // as the filament, across all three levels of detail.
       const split=k===14&&r<.016;
       const pinch=split?1-.34*Math.cos(2*j*tau/sides)**4:1;
       const shape=[n[0],n[1]*pinch,n[2]*elong];
       if(split){shape[2]*=1.28;shape[0]+=.29*shape[2]*Math.sin(first)}
       return point(add(p,mul(shape,r)),n,mul(c,(.87+.16*Math.sin(a))*pinch),j/sides,i/levels,3);
     });
     if(last)for(let j=0;j<sides;j++){
       const v=(j+1)%sides;tri(last[j],last[v],ring[j]);tri(ring[j],last[v],ring[v]);
     }
     last=ring;
   }
   grid(first,levels,sides,Math.min(levels,3),Math.min(sides,5),2,3,true);
   if(r<.039)for(let i=first;i<V.length/13;i++)far[i]=first;
   if(r<.022)for(let i=first;i<V.length/13;i++){
     outer[i]=first;
     if(r<.01)middle[i]=first;
   }
 }
 function leaf(p,a,l,h,w,c=green,fall=.21,detail=3){
   blade(p,xyz(a,l,h),xyz(a+pi/2,w),xyz(a+.5,.045*l,-fall),c,1,detail,-.29);
 }
 function rosette(count,h,l,w){
   for(let i=0;i<count;i++){
     slot=i;
     let a=2.39996*i+rand()*.31,f=.69+rand()*.38;
     leaf([0,0,-.013],a,l*f,h*(.78+rand()*.43),w*f,mul(green,.74+.33*rand()),h*(.2+.65*rand()),4);
   }
 }
 if(k<7){
   const n=[10,11,15,8,9,10,9][k];
   for(let i=0;i<n;i++){
     slot=i;
     const a=i*2.39996+rand()*.43,outer=Math.pow((i+.3)/n,.81);
     let r=.05+outer*.56,reach=.85+.25*rand(),fall=.16+1.06*outer;
     if(k===2){
       leaf([0,0,-.025],a,r,(1.08+.24*outer)*reach,.045+.03*rand(),mul(green,.78+.34*rand()),fall*.86,7);
       continue;
     }
     const spine=t=>xyz(a+.092*t,r*(t*.43+.57*t*t),reach*t*(1.145+fall*(.75-t*1.56))-.029);
     let count=[11,13,9,7,9,10,6][k];
     let last=spine(0);
     for(let j=1;j<=count;j++){
       const t=j/count,p=spine(t);
       const color=mul(green,.63+.35*t+.26*rand());
       stem(last,p,.006*(1.11-t*.79),k===6?rgb(0x392d33):color);
       if(t>.18){
         for(let s of [-1,1]){
           const spread=(.043+.081*Math.sin(pi*(t-.1)))*(.74+rand()*.34);
           const along=unit(sub(p,last)),side=xyz(a+s*1.571,1);
           const d=mul(add(mul(side,k===6?.87:1),mul(along,.26+t*.37)),spread);
           const width=mul(along,k===6?.064:k===3?.053:k===1?.013:.024);
           const turn=xyz(a+s*1.33,.012,-(.15+.19*outer)*spread);
           // Alternating leaflets on a forked, tapering rachis.
           blade(blend(last,p,s>0?.91:.58),d,width,turn,color,k===6?4:1,2,-.18,k===3?1.3:.89);
         }
       }
       last=p;
     }
   }
 }else if(k<10){
   for(let i=0;i<(k===7?4:k===8?11:8);i++){
     slot=i;
     let a=i*2.4,r=.04+.31*rand(),h=.52+.47*rand();
     const path=t=>xyz(a,r*(.66+.44*t*t),h*t-.014);
     let bridge=-1;
     for(let j=0;j<7;j++){
       const start=V.length/13;
       let p=path(j/7),q=path((j+1)/7),width=k===8?.019:.009;
       stem(p,q,width,green,width*.91,4);
       if(k===8){
         stem(q,add(q,[0,0,.015]),width*1.13,rgb(0x383526));
         // On a thin rush contract pairs of neighbouring segments along
         // the same stem, retaining the final dark head. Each short marker
         // retracts to its own root as the viewing angle shrinks.
         if(!(j%2)&&j<6){
           bridge=start;
           for(let v=0;v<4;v++)far[start+4+v]=far[start+v];
           for(let v=start+8;v<V.length/13;v++)far[v]=start;
         }else if(j%2){
           for(let v=0;v<4;v++)far[start+v]=far[bridge+v];
         }
         continue
       }
       for(let s=0;s<(k===7?8:6);s++){
         let phi=s*2.4+j,t=(j+1)/7;
         let tip=xyz(phi,k===7?.214*(1-t*.58):.08,k===7?.057:.19);
         blade(q,tip,xyz(phi+1.57,k===7?.009:.019),[0,0,k===7?-.133:-.059],mul(green,.87+.4*rand()),1,2);
       }
     }
     bud(path(1),k===8?.032:.019,rgb(k===9?0xd4a341:0x8a6030),2.6);
   }
 }else{
   const i=k-10;
   const petalColors=[0x375beb,0xfff8d7,0xf5a01d,0xf74388,0x9775e8,0xec6a93,0xffd725,0x8570f9,0xf892c5,0xfff5dd];
   const petals=[5,9,14,5,5,6,5,5,6,7][i],heads=[6,3,4,8,4,5,4,5,5,3][i];
   const radius=[.173,.206,.179,.124,.206,.181,.177,.149,.143,.223][i];
   rosette(i===3?14:10,i===0||i===6?.46:.34,i===3?.45:.365,i===8?.04:.089);
   for(let j=0;j<heads;j++){
     slot=16+j;
     let a=j*2.39996+rand()*.48,f=j/heads;
     let r=radius*(.86+.25*rand()),height=(.84-.35*f+.095*rand());
     const petal=mul(rgb(petalColors[i]),.94+.14*rand());
     const root=xyz(a,.04,-.017),reach=(.058+.31*Math.sqrt(f));
     const nod=i===5||i===7||i===4;
     let p=xyz(a,reach,height-(nod?.087:.018));
     let s1=xyz(a+.46,reach*.34,height*.39);
     let s2=xyz(a-.15,reach*.67,height*(nod?1:.8));
     let c=mul(green,.84);
     stem(root,s1,.0095,c);stem(s1,s2,.008,c);stem(s2,p,.0067,c);
     for(let u=0;u<(i===3?6:3);u++){
       let angle=a+u*2.39996;
       leaf(blend(s1,s2,.81*u/(i===3?6:3)),angle,i===3?.156:.114,.134,i===8?.02:.046,green,.076,2);
     }
     // Vary corolla presentation without changing the layout or the simulation seed.
     const axis=i===4?unit(xyz(a+.15,1,[.19,-.17,-.46,-.19][j])):unit(xyz(a,nod?.75:.19+rand()*.76,nod?-1.27:.92));
     const side=xyz(a+pi/2,1),front=unit(cross(axis,side));
     const radial=phi=>add(mul(side,Math.cos(phi)),mul(front,Math.sin(phi)));
     const bell=i===0||i===7||i===3||i===4,hook=i===5;
     const count=petals;
     for(let b=0;b<count;b++){
       const phi=b*tau/count+.22*j;
       const out=radial(phi),right=radial(phi+pi/2);
       let width=r*[.56,.237,.17,.56,.495,.274,.56,.52,.33,.442][i];
       const tint=mul(petal,.88+rand()*.19);
       let dir=add(mul(out,r*(i===4?.66:bell?.315:hook?1.18:.91)),mul(axis,r*(i===4?1.51:bell?1.25:hook?.97:i===9?.63:.36)));
       let bend=add(mul(out,r*(i===4?.34:bell?.55:.13)),mul(axis,-r*(hook?1.78:i===4?.65:bell?.22:.19+.32*rand())));
       if(i!==4)blade(p,dir,mul(right,width),bend,tint,2,hook?6:4,.36);
       if(i===4){
         // Five flared sepals alternate with the five spurred petals.
         const e=radial(phi+pi/5),t=radial(phi+pi/5+pi/2);
         blade(p,add(mul(axis,.915*r),mul(out,.825*r)),mul(right,.478*r),add(mul(out,.37*r),mul(axis,-.676*r)),tint,2,5,.34);
         blade(p,add(mul(axis,1.08*r),mul(e,.96*r)),mul(t,.371*r),add(mul(e,-.43*r),mul(axis,-.16*r)),blend(tint,rgb(0xfde4ff),.47),2,6,.47);
         let prev=add(p,mul(e,.245*r));
         const segments=reduced?3:6;
         for(let m=1;m<=segments;m++){
            const l=m/segments;
            const spur=add(p,add(mul(axis,-.872*r*l),mul(e,r*(.245+.545*l-.567*l*l))));
            stem(prev,spur,r*(.15-.124*(m-1)/segments),mul(tint,.81+.32*l),r*(.15-.124*l),reduced?3:6);
            prev=spur;
         }
         if(!reduced)bud(prev,.042*r,tint);
       }
       if(i===8)for(let h=-2;h<=2;h++){
         let tip=add(p,add(mul(dir,.81),mul(bend,.66)));
         blade(tip,add(mul(out,.367*r),mul(right,h*.15*r)),mul(right,.05*r),mul(axis,.073*r),petal,2,2);
       }
     }
     const heart=add(p,mul(axis,r*(bell?.55:.094)));
     if(!bell)bud(heart,r*.289,rgb(i===6?0xffefe0:0xd67415),.88);
     for(let b=0;b<(i===2||i===9||i===4?14:6);b++){
       const ray=radial(b*2.4),l=r*(hook?1.08:i===4?.43+.086*Math.sin(1.7*b+j):bell?.39:.18);
       const end=add(heart,add(mul(ray,r*(hook?.295:i===4?.094+.134*Math.sin(.63*b)**2:.202)),mul(axis,l*(.93+.26*rand()))));
       if(reduced&&b>(i===4?5:2))continue;
       if(i===4&&!reduced){
         const elbow=add(blend(p,end,.61),add(mul(ray,.059*r),mul(axis,.026*r*Math.cos(b))));
         stem(p,elbow,.0029,rgb(0xd47e2a),.00215,5);
         stem(elbow,end,.00215,rgb(0xffd77e),.00138,5);
       }else if(hook||bell)stem(p,end,i===4?.0038:.0047,rgb(0xffd77e));
       bud(end,r*(hook?.076:i===4?.043:.058),rgb(hook?0x9f3416:i===4?0xffb636:0xffdd7e),hook?1.91:1.04);
     }
   }
 }
 // Fuse the vertices of each organ into at most six height bands. The
 // dynamic collision proxy and rendering then use exactly the same joints.
 const lobes=[];
 for(let i=0;i<volumes.length;i++){
   let c=volumes[i];if(!c)continue;
   let x=c.x/c.n,y=c.y/c.n,h=c.z/c.n,r=0,half=0;
   for(let p of c.points){r=Math.max(r,Math.hypot(p[0]-x,p[1]-y));half=Math.max(half,Math.abs(p[2]-h))}
   lobes.push(x,y,h,Math.max(.019,r*.81),Math.max(.063,half),Math.floor(i/6));
 }
 return {id,indices:new Uint16Array(indices),vertices:new Float32Array(V),lobes:new Float32Array(lobes),
   far:Uint16Array.from(far),middle:Uint16Array.from(middle),outer:Uint16Array.from(outer)};
}

export function installVolumes(w,models){
 for(const {id,lobes} of models){
   const ptr=w.organMap(id,lobes.length/6);
   if(!ptr)throw Error('Profilo fuori limite '+id);
   new Float32Array(w.memory.buffer,ptr,lobes.length).set(lobes);
 }
}

// The previous atlas used unrelated silhouettes. Instead make smaller
// index buffers by contracting edges on the actual curved petals and stems.
export function levels(m,distant=false){
 distant=distant===true;
 const {vertices,indices,middle,outer}=m;
 const make=(from,to)=>{
   const ids=new Map(),points=[],target=[],triangles=[];
   function retain(i){
     if(!ids.has(i)){
       ids.set(i,ids.size);
       const j=to?to[i]:i;
       for(let k=0;k<13;k++){points.push(vertices[13*i+k]);target.push(vertices[13*j+k])}
     }
     return ids.get(i);
   }
   for(let j=0;j<indices.length;j+=3){
     let a=indices[j],b=indices[j+1],c=indices[j+2];
     if(from){a=from[a];b=from[b];c=from[c]}
     if(a===b||b===c||a===c)continue;
     triangles.push(retain(a),retain(b),retain(c));
   }
   return {id:m.id,vertices:Float32Array.from(points),target:Float32Array.from(target),indices:Uint16Array.from(triangles)};
 };
 return distant?[make(null,middle),make(middle,outer),make(outer,m.far),make(m.far,null)]:
    [make(null,middle),make(middle,outer),make(outer,null)];
}
// Separate cost of the silhouette, pollen and curvature. The two
// ends of each interval coincide with the next indexed rest shape.
export function floralCut(px){
 if(px>=85)return fade(85,158,px)
 if(px>=42)return 1+fade(42,80,px)
 return 2+fade(19,38,px)
}
export const plantScale=height=>Math.min(1.46,Math.max(.82,.61+height*.66));
export function refinement(range,height,out=[]){
 const d=range/plantScale(height);
 const lod=d<flora.flower[1]?0:d<flora.spray[1]?1:2;
 out[0]=lod;out[1]=lod===2?0:1-fade(...(lod?flora.spray:flora.flower),d);out[2]=fade(...flora.herbs,range);
 return out;
}
// Keep the same sequence of connected meshes in every pass. The light
// projects metres onto its own orthographic grid, independently of zoom.
export function projectedLevel(pixels){
 if(pixels>=46)return fade(46,78,pixels);
 return 1+fade(16,35,pixels);
}

// Position and joint are the only vertex data needed to draw a shadow.
// Keep them in one contiguous block, preserving all thirteen float values.
export function flowerStreams(v){
 const n=v.length/13,shape=new Float32Array(4*n),surface=new Float32Array(9*n);
 for(let i=0;i<n;i++){
   for(let j=0;j<3;j++)shape[4*i+j]=v[13*i+j];
   shape[4*i+3]=v[13*i+12];
   for(let j=0;j<9;j++)surface[9*i+j]=v[13*i+j+3];
 }
 return {shape,surface};
}
// Poles of seed heads share a position, but keep different colour and UV
// attributes. Remove a triangle only when one edge is zero at BOTH ends
// of the transition and its two corners always use the same bend joint.
export function drawableFaces({indices,vertices,target}){
 const result=new Uint16Array(indices.length);
 let count=0;
 function same(a,b){
   a*=13;b*=13;
   return vertices[a]===vertices[b]&&vertices[a+1]===vertices[b+1]&&
     vertices[a+2]===vertices[b+2]&&vertices[a+12]===vertices[b+12]&&
     target[a]===target[b]&&target[a+1]===target[b+1]&&
     target[a+2]===target[b+2]&&target[a+12]===target[b+12];
 }
 for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   if(same(a,b)||same(b,c)||same(a,c))continue;
   result[count++]=a;result[count++]=b;result[count++]=c;
 }
 return result.subarray(0,count);
}
// Each plant has one reference texel and 24 independent articulations.
// IDs are stable as membership changes. Only plants in range are submitted.
export const jointStride=25;
export function flowers(gl,w,info,shared=false){
 const plants=Array.from({length:20},(_,i)=>herb(i+20));
 const stride=shared?4:3;
 const models=plants.flatMap(m=>levels(m,shared));
 // Bound the actual source geometry, including all contraction targets.
 const extents=plants.map(({vertices:v})=>{
   let radius=0,min=0,max=0;
   for(let j=0;j<v.length;j+=13){
     radius=Math.max(radius,Math.hypot(v[j],v[j+1]));
     min=Math.min(min,v[j+2]);max=Math.max(max,v[j+2]);
   }
   return {radius,min,max};
 });
 const n=w.plantCount(1),pos=w.plants(1),mem=w.memory.buffer;
 const data=new Float32Array(mem,pos,7*n),kind=new Int32Array(mem,pos,7*n);
 const cells=new Map(),counts=new Int32Array(20),address=new Uint32Array(n);
 let entries=0;
 for(let i=0;i<n;i++)if(kind[i*7+6]>=20){
   counts[kind[7*i+6]-20]++;
   address[i]=shared?65536+jointStride*entries++:i;
   const code=Math.floor(data[7*i]/8)*128+Math.floor(data[7*i+1]/8);
   if(!cells.has(code))cells.set(code,[]);
   cells.get(code).push(i);
 }
 const state=[];
 const pose=shared?new Float32Array(6*entries):null;
 let poseVAO,poseBuffer,poseCount=0,dirtyPose=false;
 if(shared){
   poseVAO=gl.createVertexArray();gl.bindVertexArray(poseVAO);
   // A non-instanced slot is required by WebGL even for a point pass.
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:jointStride},(_,i)=>i),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,4,0);
   poseBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,poseBuffer);
   gl.bufferData(gl.ARRAY_BUFFER,pose.byteLength,gl.DYNAMIC_DRAW);
   for(let j=0;j<2;j++){
     gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,j?2:4,gl.FLOAT,false,24,j*16);
     gl.vertexAttribDivisor(j,1);
   }
 }
 function fixed(values){
   const buffer=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
   return buffer;
 }
 function upload(v){
   const {shape,surface}=flowerStreams(v);
   return {shape:fixed(shape),surface:fixed(surface)};
 }
 function attributes({shape,surface},first){
   gl.bindBuffer(gl.ARRAY_BUFFER,shape);
   gl.enableVertexAttribArray(first);gl.vertexAttribPointer(first,4,gl.FLOAT,false,16,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,surface);
   for(let j=0;j<3;j++){
     gl.enableVertexAttribArray(first+1+j);
     gl.vertexAttribPointer(first+1+j,3,gl.FLOAT,false,36,j*12);
   }
 }
 const batches=models.map((m,index)=>{
   const child=upload(m.vertices),parent=index%stride===stride-1?child:upload(m.target);
   const elements=gl.createBuffer(),faces=drawableFaces(m);
   // Only the instance lists can differ across light, reflection and eye.
   // Keep separate versions so a stable list never gets uploaded again.
   return Array.from({length:3},(_,pass)=>{
     const vao=gl.createVertexArray();gl.bindVertexArray(vao);
     attributes(child,0);attributes(parent,7);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
     if(!pass)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);
     const buffer=gl.createBuffer(),instances=new Float32Array(13*counts[m.id-20]);
     gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW);
     for(const [slot,n,offset] of [[4,3,0],[5,4,12],[6,3,28],[11,2,40],[12,1,48]]){
       gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,n,gl.FLOAT,false,52,offset);
       gl.vertexAttribDivisor(slot,1);
     }
     return {buffer,instances,vao,size:faces.length,count:0,dirty:false,changing:false,fade:false};
   });
 });
 installVolumes(w,plants);
 // Before any camera, determine candidates once using
 // the real eye even when a plant is seen only on the river surface.
 const ids=new Uint32Array(n),bounds=new Float64Array(4*n),refine=new Float32Array(2*n);
 const mirrorIndex=new Uint8Array(n),mirrorMorph=new Float32Array(n);
 const mask=new Uint8Array(n),modelIndex=new Uint8Array(n),shadowIndex=new Uint8Array(n),shadowMorph=new Float32Array(n);
 const depthGroups=Array.from({length:4},()=>[]);
 const stats={cuts:[0,0,0,0],triangles:[0,0,0],changes:0};
 const prior=new Uint8Array(n).fill(255);
 draw.stats=stats;
 let active=0;
 function prepare(scene,cover,flow,focal,texels,view,reflected){
   active=0;stats.cuts.fill(0);stats.triangles.fill(0);stats.changes=0;
   const ex=scene[0],ey=scene[1],ez=scene[2];
   const cx=Math.floor(ex/8),cy=Math.floor(ey/8);
   const span=Math.ceil(flora.herbs[1]/8);
   const air=Math.abs(flow)*(.21+.26*cover+.84);
   for(let x=cx-span;x<=cx+span;x++)for(let y=cy-span;y<=cy+span;y++){
     const cell=cells.get(x*128+y);if(!cell)continue;
     for(let id of cell){
       const j=7*id,a=data[j],b=data[j+1],z=data[j+2],h=data[j+3];
       const d=(a-ex)**2+(b-ey)**2+(z-ez)**2;
       if(d>=flora.herbs[1]**2)continue;
       const species=kind[j+6]-20,box=extents[species];
       const reach=info[id*3+2]>.5?.65:0;
       // Bounds of both horizontal components of herbVertex for every
       // possible wave phase. Shelter can only decrease the magnitude.
       const strength=species===13?.1:species<10?.19:.265;
       // A wave only leans downwind. Centre the interval between a
       // sheltered root and its strongest possible gust. Flick is signed.
       const wave=.5*air*1.34*strength;
       bounds[id*4]=(box.radius*data[j+4]+.96*wave+.035*air)*h+reach+.04;
       bounds[id*4+1]=z+.5*h*(box.min+box.max-.123)-.017;
       bounds[id*4+2]=.5*h*(box.max-box.min+.123)+reach+.04;
       bounds[id*4+3]=Math.sign(flow)*wave*h;
       // Collect visibility once, before producing the joint atlas. A
       // plant may be completely outside the view and still cast a shadow.
       if(view){
         const x=a+.28*bounds[id*4+3],y=b+.96*bounds[id*4+3];
         const radius=bounds[id*4],mid=bounds[id*4+1],span=bounds[id*4+2];
         let passes=(!view.casts||view.casts(x,y,mid,radius,span,scene))?4:0;
         if(view.visible(x,y,mid,radius,span)&&view.visible(a,b,z+h*.51,h*1.22+.43,h*.77+.23)&&
            !view.behind?.(x,y,mid,radius,span)&&!view.hidden?.(x,y,mid+span,radius))passes|=1;
         if(reflected&&reflected.visible(x,y,-mid,radius,span)&&
            reflected.visible(a,b,-(z+h*.51),h*1.22+.43,h*.77+.23))passes|=2;
         if(!passes)continue;
         mask[id]=passes;
       }
       refinement(Math.sqrt(d),h,state);
       if(!shared){
         modelIndex[id]=shadowIndex[id]=species*3+state[0];
         refine[id*2]=shadowMorph[id]=state[1];refine[id*2+1]=state[2];
         ids[active++]=id;continue;
       }
       const depth=(a-ex)*scene[3]+(b-ey)*scene[4]+(z-ez)*scene[5];
       const size=h*Math.max(1,data[j+4]);
       // Use the nearest extent, independently of contact activation.
       // Crossing the near plane restores the distance-based mesh.
       const near=depth-size;
       const original=state[0]+state[1];
       const pixels=near>0&&focal>0?size*focal/near:Infinity;
       // Spend vertices on curvature at the scale of the individual organ.
       // Stabilise both knees at their common parent topology.
       const projected=floralCut(pixels*.64);
       const level=Math.max(original,projected);
       // The shadow map has fixed world-space density. Retain the
       // near silhouette even under a grazing light or an extreme zoom.
       // An object behind the eye may cast into the shot but its screen
       // diameter is not infinite. Use the actual light footprint.
       const footprint=Math.max(size*texels,mask[id]&3?Math.min(pixels*.11,size*texels*1.4):0);
       const shadow=floralCut(footprint*.76);
       // The reflection is half-size. Use mirrored depth, including plants
       // behind the eye of the main camera, rather than a full-res substitute.
       const zMirror=near-2*z*scene[5];
       const water=Math.max(original,floralCut(zMirror>0?.32*size*focal/zMirror:Infinity));
       mirrorIndex[id]=species*stride+Math.floor(water);
       mirrorMorph[id]=water-Math.floor(water);
       const light=texels>0?Math.max(level,shadow):level;
       if(mask[id]&1){
         const band=Math.floor(level);stats.cuts[band]++;
         if(prior[id]!==255&&prior[id]!==band)stats.changes++;
         prior[id]=band;
       }
       modelIndex[id]=species*stride+Math.floor(level);
       shadowIndex[id]=species*stride+Math.floor(light);
       shadowMorph[id]=light-Math.floor(light);
       refine[id*2]=level-Math.floor(level);refine[id*2+1]=state[2];
       {
         const q=6*active,row=info[id*3+2];
         if(pose[q+4]!==address[id]||pose[q+5]!==row){
           dirtyPose=true;
           pose[q]=a;pose[q+1]=b;pose[q+2]=h;pose[q+3]=strength;
           pose[q+4]=address[id];pose[q+5]=row;
         }
       }
       ids[active++]=id;
     }
   }
 }
 draw.rows=2**Math.ceil(Math.log2(Math.max(1,Math.ceil(entries*jointStride/256))));
 draw.pose=(scene,cover,flow,focal,texels,view,reflected)=>{
   prepare(scene,cover,flow,focal,texels,view,reflected);
   if(!active)return;
   gl.bindVertexArray(poseVAO);
   if(dirtyPose||active>poseCount){
     gl.bindBuffer(gl.ARRAY_BUFFER,poseBuffer);
     gl.bufferSubData(gl.ARRAY_BUFFER,0,pose.subarray(0,6*active));
     dirtyPose=false;
   }
   poseCount=active;
   gl.drawArraysInstanced(gl.POINTS,0,jointStride,active);
 };
 return draw;
 function draw(view,scene,pass,cover,flow,select,focal=0,texels=0){
   if(!shared&&pass===2)prepare(scene,cover,flow,focal,texels);
   for(let k=0;k<active;k++){
     const id=ids[k],j=7*id;
     if(shared){
       if(!(mask[id]&(1<<pass)))continue;
     }else{
       const a=data[j],b=data[j+1];
       const radius=bounds[id*4],mid=bounds[id*4+1],span=bounds[id*4+2];
       const x=a+.28*bounds[id*4+3],y=b+.96*bounds[id*4+3];
       if(pass===2){
         if(view.casts&&!view.casts(x,y,mid,radius,span,scene))continue;
       }else{
         const sign=pass===1?-1:1,h=data[j+3];
         if(!view.visible(x,y,sign*mid,radius,span))continue;
         if(!view.visible(a,b,sign*(data[j+2]+h*.51),h*1.22+.43,h*.77+.23))continue;
         if(pass===0&&(view.behind?.(x,y,mid,radius,span)||view.hidden?.(x,y,mid+span,radius)))continue;
       }
     }
     const morph=pass===2?shadowMorph[id]:shared&&pass===1?mirrorMorph[id]:refine[id*2];
     const g=batches[pass===2?shadowIndex[id]:shared&&pass===1?mirrorIndex[id]:modelIndex[id]][pass],q=g.count++*13,v=g.instances;
     if(morph!==0)g.changing=true;
     if(refine[id*2+1]!==1)g.fade=true;
     // Identity, contact row and both blend factors fully determine an
     // instance. The root, orientation and proportions never change.
     if(v[q+12]===address[id]&&v[q+6]===kind[j+6]&&v[q+9]===info[id*3+2]&&
        v[q+10]===morph&&v[q+11]===refine[id*2+1])continue;
     g.dirty=true;
     for(let t=0;t<6;t++)v[q+t]=data[j+t];
     v[q+6]=kind[j+6];
     for(let t=0;t<3;t++)v[q+7+t]=info[id*3+t];
     v[q+10]=morph;v[q+11]=refine[id*2+1];v[q+12]=address[id];
   }
   // Only the depth pass is order independent. Group by shader so it
   // uses at most four program changes, even with 60 active batches.
   if(pass===2){
     for(const group of batches){
       const g=group[pass];
       if(g.count)depthGroups[(g.changing?1:0)+(g.fade?2:0)].push(g);
     }
     for(const list of depthGroups){
       for(const g of list)issue(g);
       list.length=0;
     }
   }else for(const group of batches)if(group[pass].count)issue(group[pass]);
   function issue(g){
     select?.(g.changing,g.fade);
     g.changing=g.fade=false;
     gl.bindVertexArray(g.vao);
     if(g.dirty){
       gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
       gl.bufferSubData(gl.ARRAY_BUFFER,0,g.instances.subarray(0,g.count*13));
       g.dirty=false;
     }
     stats.triangles[pass]+=g.size*g.count/3;
     gl.drawElementsInstanced(gl.TRIANGLES,g.size,gl.UNSIGNED_SHORT,0,g.count);
     g.count=0;
   }
 };
}

// A reduced mesh also closes the blind spot in the software lens.
// Upload only on CPU fallback, never allocate geometry during stepping.
export function softwarePlants(w){
 // Legacy stands use the same alder, beech, maple and fir as the branch
 // renderer. Compensate for the original broad, landscape-format crowns.
 const pixels=k=>new Uint32Array(w.memory.buffer,w.texture(k),512*512);
 [19,16,17,11].forEach((species,k)=>{
   const src=pixels(species),dst=pixels(k),scale=[.89,.65,.78,1][k];
   dst.fill(0);
   for(let x=0;x<512;x++){
     const sx=Math.floor(256+(x-255.5)/scale);
     if(sx<0||sx>=512)continue;
     for(let y=0;y<512;y++){
       const raw=src[y*512+sx];
       // The glade recolours foliage by red reflectance. Map the painted
       // tile's luminance to the narrower range of the old ochre ramp.
       let q=raw;
       if(k===1||k===2){
         const r=raw&255,g=(raw>>>8)&255,b=(raw>>>16)&255;
         const red=k===1?.36*r+.22*g+.08*b:.62*r+.12*g;
         q=(raw&0xff000000)|(Math.round(.76*b)<<16)|(Math.round(.78*g)<<8)|Math.round(red);
       }
       dst[y*512+x]=q;
     }
   }
 });
 const models=Array.from({length:20},(_,i)=>herb(i+20,true));
 for(const m of models){
   const ptr=w.leafGeometry(m.id,m.vertices.length/13,m.indices.length);
   if(!ptr)throw Error('Modello oltre il limite '+m.id);
   new Float32Array(w.memory.buffer,ptr,m.vertices.length).set(m.vertices);
   new Uint16Array(w.memory.buffer,w.leafFaces(m.id),m.indices.length).set(m.indices);
   new Uint16Array(w.memory.buffer,w.leafParents(m.id),m.outer.length).set(m.outer);
   if(!w.leafBake(m.id))throw Error('Indici botanici non validi '+m.id);
 }
 installVolumes(w,models);
}
