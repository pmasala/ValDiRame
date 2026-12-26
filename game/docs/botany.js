import {remember} from './chiome.js';
// Painted cutouts generated locally. The landscape renderer projects them at
// their real positions and tests every opaque stroke against the depth buffer.
async function decode(src){const img=new Image();img.src=src;await img.decode();return img;}
export function fetchTrees(reader=decode){
  return Promise.all(Array.from({length:40},(_,i)=>reader('./flora/'+(i<10?'chioma'+i:10+i)+'.png')));
}
export async function paintTrees(wasm,reader=decode,alpine=fetchTrees(reader)) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const g=tile.getContext('2d',{willReadFrequently:true});
  let seed=365782;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const choose=list=>list[Math.floor(rnd()*list.length)];
  const dab=(x,y,w,h,ang,color)=>{
    const a=Math.cos(ang),b=Math.sin(ang);
    g.setTransform(a,b,-b,a,x,y);
    g.fillStyle=color;
    g.beginPath();g.moveTo(-w*.54,-h*.21);g.lineTo(-w*.12,-h*.56);
    g.lineTo(w*.21,-h*.33);g.lineTo(w*.39,-h*.45);g.lineTo(w*.44,-h*.28);
    g.lineTo(w*.57,-h*.23);g.lineTo(w*.49,h*.09);g.lineTo(w*.25,h*.13);
    g.lineTo(w*.11,h*.52);g.lineTo(-w*.12,h*.31);g.lineTo(-w*.45,h*.34);g.fill();
    g.globalAlpha=.72;
    g.fillRect(-w*.59,-h*.17,w*.19,h*.16);
    g.fillRect(-w*.46,-h*.51,w*.21,h*.14);
    g.fillRect(w*.56,-h*.21,w*.12,h*.21);
    g.globalAlpha=1;
  };
  const branch=(x,y,u,v,r,c)=>{
    g.resetTransform();g.strokeStyle=c;g.lineWidth=r;g.lineCap='round';
    g.beginPath();g.moveTo(x,y);g.lineTo((x+u)*.5+(rnd()-.5)*8,(y+v)*.5);g.lineTo(u,v);g.stroke();
  };
  // The four historical tree IDs now use full botanical species. No
  // need to generate their old 512px dabs at startup.
  for(let id=4;id<10;id++){
    if(id===6)seed=3465643723; // Retain the established grass & twig patterns.
    g.resetTransform();g.clearRect(0,0,512,512);
    if(id<6){
      // Low woody stems with overlapping, two-tone leaves, buds and
      // occasional fruit. Draw the shadow layer first and leave gaps
      // between fans. A private seed keeps grass and tree art unchanged.
      let q=id*9107703;
      const next=()=>((q=Math.imul(q,1664525)+1013904223>>>0)/4294967296);
      const paint=id===4?['#132c2c','#204638','#3b632f','#618338','#89a447','#cbce71','#f2d879']:
        ['#3b2229','#722b2a','#9b3820','#bf521e','#de7825','#ec9b37','#ffd968'];
      function leaflet(x,y,az,len,index){
        const c=Math.cos(az),s=Math.sin(az),w=len*(.26+.21*next());
        g.setTransform(c,s,-s,c,x,y);
        g.fillStyle=paint[index];
        g.beginPath();g.moveTo(-1,0);g.quadraticCurveTo(len*.34,-1.34*w,len*.81,-w*.44);
        g.lineTo(len,.03*w);g.quadraticCurveTo(.57*len,1.31*w,-1,0);g.fill();
        g.fillStyle=paint[index+1];g.beginPath();g.moveTo(0,0);
        g.quadraticCurveTo(len*.24,-1.03*w,len*.73,-.37*w);
        g.lineTo(len*.96,.021*w);g.lineTo(len*.45,-.04*w);g.fill();
      }
      const sticks=[];
      for(let j=0;j<23;j++){
        const side=j%2?1:-1,x=259+side*(14+191*next()),y=97+next()*169+Math.abs(x-251)*.55;
        const u=.47*x+134,v=y*.51+243;
        branch(257+(next()-.5)*76,521,u,v,5,'#352424');
        branch(u,v,x,y,2.7,'#704431');
        for(let l=0;l<6;l++){
          const f=.24+.76*l/5,dx=(l%2?1:-1)*(21+next()*41);
          const ax=u+(x-u)*f,ay=v+(y-v)*f;
          const bx=Math.min(491,Math.max(21,ax+dx)),by=ay-45*next()-16;
          sticks.push({ax,ay,bx,by,f,k:next()});
        }
      }
      sticks.sort((a,b)=>a.k-b.k);
      for(const {ax,ay,bx,by,f,k} of sticks){
        branch(ax,ay,bx,by,1.85,'#604421');
        for(let i=0;i<8;i++){
          const t=i/7,x=ax+(bx-ax)*t,y=ay+(by-ay)*t;
          const az=Math.atan2(by-ay,bx-ax)+(i%2?1:-1)*(.59+.75*next())*(1.-t*.52);
          const L=Math.min(5,Math.max(0,Math.floor(.55+1.87*f+1.02*k+.93*t+1.03*next()-.004*y)));
          leaflet(x,y,az,12+18*next(),L);
        }
        if(k>.82&&f>.45){
          g.resetTransform();
          for(let j=0;j<4;j++){
            const cx=bx+next()*12-6,cy=by+next()*12;
            g.fillStyle=id===4?'#ac3226':'#70253a';g.beginPath();g.ellipse(cx,cy,2.65,4.36,-.43,0,6.284);g.fill();
            g.fillStyle=id===4?'#ff8b38':'#f6bb5e';g.fillRect(cx-.8,cy-3.1,1.77,2.15);
          }
        }
      }
    }else{
      const tones=[['#1f3934','#414c2c','#666a38','#967532'],['#535a28','#95812d','#b58a25','#ebb840'],['#263b26','#4a602f','#7a8136','#988441'],['#3a472b','#737033','#a38838','#dcaa56']][id-6];
      // Broken dry-brush fans grow from several clumps rather than a
      // straight strip of cut grass. Their low strokes overlap the soil.
      for(let j=0;j<8;j++){
        const cx=57+rnd()*379,tip=110+rnd()*324;
        const lean=(rnd()-.5)*162;
        for(let i=0;i<11;i++){
          const x=cx+(rnd()-.5)*97,h=tip*(.4+rnd()*.7),end=x+lean+(x-cx)*1.01;
          const tone=choose(tones);
          g.resetTransform();g.fillStyle=tone;g.beginPath();g.moveTo(x-3-rnd()*9,517);
          g.lineTo(x+7,517);g.lineTo((x+end)*.5+5,512-h*.66);g.lineTo(end,512-h);
          g.lineTo((x+end)*.5-2,512-h*.66);g.fill();
          if(i%4===0)dab(end,512-h,10+rnd()*14,14+rnd()*36,lean*.003,tone);
        }
        dab(cx,453,117,43,-.21,tones[0]);
      }
      if(id===9)for(let i=0;i<9;i++){
        let x=55+rnd()*394,y=36+rnd()*277;
        branch(x+16,512,x,y,3,'#69642d');
        for(let j=0;j<4;j++)dab(x+Math.cos(j*1.57)*7,y+Math.sin(j*1.57)*11,13,16,j*1.57,choose(['#ffcf53','#fbe4b6','#ffb04e']));
      }
    }
    g.resetTransform();
    new Uint8Array(wasm.memory.buffer,wasm.texture(id),512*512*4).set(g.getImageData(0,0,512,512).data);
  }
  const layers=await alpine;
  remember(wasm,layers);
  for(let i=0;i<layers.length;i++){
    g.resetTransform();g.clearRect(0,0,512,512);
    if(i<10)g.drawImage(layers[i],7,7,158,158,0,0,512,512);
    else if(i<30)g.drawImage(layers[i],0,0,512,512);
    else{
      // Branch-scale textures, in three overlapping fans. Keep the 10 species
      // separate. Vary the angle and reflection on either side of the rachis.
      const needle=i<=33,n=needle?5:4;
      const paint=(x,y,w,h,angle,mirror)=>{
        g.save();g.translate(x,y);g.rotate(angle);g.scale(mirror?-1:1,1);
        g.drawImage(layers[i],-.5*w,-.52*h,w,h);g.restore();
      };
      branch(248,478,259,71,needle?4:7,'#59422b');
      for(let j=0;j<n;j++){
        let q=j/n,y=354-252*q,r=(152-70*q)*(needle?.97:1);
        for(let side of [-1,1]){
          let u=254+side*r*(.8+.24*rnd()),v=y-48*rnd();
          branch(249+9*q,y+69,u,v,3,'#55432a');
          let sz=needle?172:210;
          paint(u,v,sz*(.74+.23*rnd()),sz*(.87+.22*rnd()),side*(.44+.56*rnd())-(needle?-.9:.56),side<0);
        }
      }
      for(let j=0;j<6;j++){
        let x=257+Math.sin(j*2.7)*(12+69*rnd()),y=411-64*j;
        paint(x,y,176+72*rnd(),171+51*rnd(),.6*rnd()-(needle?-1:.89),j%2);
      }
    }
    const raw=g.getImageData(0,0,512,512).data;
    new Uint8Array(wasm.memory.buffer,wasm.texture(i+10),raw.length).set(raw);
  }
  wasm.silhouettes();
}
