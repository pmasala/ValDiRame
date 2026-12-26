import {stops} from './visita.js?v=28'
import {sites} from './sentiero.js?v=57'

// No quest data enters this renderer. World X points north, Y points east.
export function drawAtlas(el,w,atlas,az,wide){
 const g=el.getContext('2d'),size=640,m=320,k=4+6*w.readState(2)
 const x=w.readState(k),y=w.readState(k+1),{tracks,names}=atlas
 const known=names.map(i=>sites[i])
 let lo=x,hi=x,left=y,right=y
 if(wide)for(const [a,b] of [...tracks,...known]){
   lo=Math.min(lo,a);hi=Math.max(hi,a);left=Math.min(left,b);right=Math.max(right,b)
 }
 const cx=(lo+hi)/2,cy=(left+right)/2,s=wide?498/Math.max(58,hi-lo,right-left):12
 const uv=(a,b)=>[m+(b-cy)*s,m-(a-cx)*s]
 const e=w.extent(),side=2*e+1,h=new Float32Array(w.memory.buffer,w.relief(),side*side)
 const coverage=new Uint8Array(size*size),image=g.createImageData(size,size),data=image.data
 // Fade the edge of each explored patch. Never interpolate between visits.
 const stamps=new Set()
 for(const [a,b] of [...tracks,...known,[x,y]]){
   const key=Math.round(a/2)+','+Math.round(b/2)
   if(stamps.has(key))continue
   stamps.add(key)
   const [u,v]=uv(a,b),r=15*s
   for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(size-1,v+r);j++){
     const dy=(j-v)**2
     for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(size-1,u+r);i++){
       const z=j*size+i
       if(coverage[z]<255)coverage[z]=Math.max(coverage[z],Math.min(255,450*(1-(dy+(i-u)**2)/(r*r))))
     }
   }
 }
 const water=[92,147,153],low=[163,179,128],forest=[119,153,119],rock=[184,157,126],snow=[226,231,221]
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const p=j*size+i,b=4*p,X=Math.round(cx+(m-j)/s),Y=Math.round(cy+(i-m)/s)
   const n=(X+e)*side+Y+e,ink=Math.abs(X)<e&&Math.abs(Y)<e?coverage[p]/255:0
   const z=ink?h[n]:0,c=z<=0?water:z<7?low:z<40?forest:z<115?rock:snow
   const grain=((i*93+j*59+i*j*7)%17-8)*.72-(i%64===0||j%64===0?9:0)
   const shade=ink?Math.max(-30,Math.min(28,14*(h[n+side]-h[n+1])))-(z>3&&z%6<.27?10:0):0
   for(let l=0;l<3;l++)data[b+l]=[244,232,201][l]*(1-ink)+(c[l]+shade)*ink+grain
   data[b+3]=255
 }
 g.putImageData(image,0,0)
 g.save()
 const dot=(u,v,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(u,v,r,0,Math.PI*2);g.fill()}
 // Footprints are clipped to explored ground and have no navigation action.
 for(const house of stops){
   const [u,v]=uv(house.x,house.y),a=(house.b||3.4)*s,b=(house.a||3.1)*s
   if(u<a||u>639-a||v<b||v>639-b)continue
   if([[u-a,v-b],[u+a,v-b],[u-a,v+b],[u+a,v+b]].some(([x,y])=>coverage[Math.round(y)*size+Math.round(x)]<155))continue
   g.fillStyle='#59482a59';g.fillRect(u-a+2,v-b+3,2*a,2*b)
   g.fillStyle='#f9ebc8';g.fillRect(u-a-1,v-b-1,2*a+2,2*b+2)
   g.fillStyle='#b8734b';g.fillRect(u-a,v-b,2*a,b)
   g.fillStyle='#8c503a';g.fillRect(u-a,v,2*a,b)
 }
 for(const [a,b] of tracks)dot(...uv(a,b),Math.max(1.7,.54*s),'#a34c29')
 const [px,py]=uv(x,y)
 g.textAlign='center';g.fillStyle='#445441';g.font='bold 20px Georgia';g.fillText('N',39,35)
 g.beginPath();g.moveTo(39,42);g.lineTo(47,71);g.lineTo(39,64);g.lineTo(31,71);g.fill()
 const boxes=[[px-21,py-23,px+21,py+23],[0,0,55,80]]
 const labels=[]
 const points=known.map(([a,b])=>uv(a,b))
 for(const [u,v] of points)boxes.push([u-9,v-9,u+9,v+9])
 g.font='bold 21px Georgia';g.lineJoin='round'
 for(const [a,b,name] of known){
   const [u,v]=uv(a,b)
   if(u<5||v<5||u>635||v>635)continue
   const away=u<px?-1:1
   const half=g.measureText(name).width/2+6
   const offsets=[[0,-23],[0,37]]
   for(const dy of [7,-23,37,-53,67,-83,97])
     for(const side of [away,-away])offsets.push([side*(half+15+Math.abs(dy-7)*.4),dy])
   for(const [dx,dy] of offsets){
     const t=Math.max(half+6,Math.min(634-half,u+dx)),l=v+dy
     const f=[t-half,l-21,t+half,l+7]
     if(l<27||l>627||boxes.some(([a,b,c,d])=>f[0]<c&&f[2]>a&&f[1]<d&&f[3]>b))continue
     boxes.push(f);labels.push([name,t,l])
     if(Math.abs(dx)>0||Math.abs(t-u)>15){
       g.beginPath();g.moveTo(u,v);g.lineTo(Math.max(t-half+4,Math.min(t+half-4,u)),l-6)
       g.strokeStyle='#fff0d6';g.lineWidth=4;g.stroke()
       g.strokeStyle='#74502c';g.lineWidth=1.6;g.stroke()
     }
     break
   }
 }
 for(const [u,v] of points)if(Math.hypot(u-px,v-py)>14){dot(u,v,7,'#fff5d8');dot(u,v,4,'#532c22')}
 for(const args of labels){g.strokeStyle='#fcf1d9';g.lineWidth=5;g.strokeText(...args);g.fillStyle='#382f24';g.fillText(...args)}
 g.translate(px,py);g.rotate(az)
 g.beginPath();g.moveTo(0,-18);g.lineTo(12,13);g.lineTo(0,8);g.lineTo(-12,13);g.closePath()
 g.strokeStyle='#fffae8';g.lineWidth=6;g.stroke();g.fillStyle='#174856';g.fill();g.restore()
 el.setAttribute('aria-label','La tua posizione e il cammino percorso. '+known.map(p=>p[2]).join(', '))
 return labels.map(l=>l[0])
}
