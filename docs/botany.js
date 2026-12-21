// Painted cutouts generated locally. The landscape renderer projects them at
// their real positions and tests every opaque stroke against the depth buffer.
export function paintTrees(wasm) {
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
  const palettes=[
    ['#15232a','#1a2c28','#223626','#30412a','#48542d','#69622e','#a37832'],
    ['#1a2625','#233331','#334431','#4c5433','#65552d','#925a2a','#c7803c'],
    ['#252b2a','#41342b','#56382a','#73452c','#9e562d','#cc733c','#eea449'],
    ['#19292a','#24362e','#2a3930','#344432','#494f34','#74602f','#966934'],
    ['#172c26','#22372a','#374b2a','#49612c','#6a682d','#8b7b2e','#d39a43'],
    ['#22292a','#3e3924','#5b462b','#755425','#aa5e2a','#ce7e35','#fdba57']
  ];
  for(let id=0;id<10;id++){
    g.resetTransform();g.clearRect(0,0,512,512);
    const colors=palettes[id];
    function crown(x,y,w,h,shade){
      // Each bough has heavy dark paint underneath and a broken sunward rim.
      // Leave space for the outermost brush tip on the atlas tile.
      x=Math.max(42,Math.min(470,x));y=Math.max(37,y);
      w=Math.min(w,Math.min(x-5,507-x)*.66);
      h=Math.min(h,(y-5)*.57);
      const tilt=(rnd()-.55)*.32;
      dab(x,y,w*1.68,h*1.38,tilt,colors[Math.max(0,shade)]);
      for(let j=0;j<68;j++){
        const a=rnd()*Math.PI*2,l=Math.sqrt(rnd());
        const dx=l*Math.cos(a),dy=l*Math.sin(a);
        const u=x+w*dx,v=y+h*(dy+tilt*dx-.22*dx*dx);
        const level=Math.min(6,Math.max(0,Math.floor(shade+.76-dy*1.43+dx*.53+rnd()*1.23)));
        const alpha=tilt+(rnd()-.58)*.76;
        dab(u,v,w*(.12+rnd()*.44),h*(.21+rnd()*.45),alpha,colors[level]);
        if(rnd()<.6)dab(u+w*.13,v-h*.19,w*(.05+rnd()*.19),h*.14,alpha-.12,colors[Math.min(6,level+1)]);
        if(j%4===0){
          for(let t=0;t<6;t++){
            const du=rnd()-.5,dv=rnd()-.5;
            dab(u+du*w*.72,v+dv*h*.91,3+9*rnd(),3+6*rnd(),alpha+dv,colors[Math.min(6,level+(dv<0?1:0))]);
          }
        }
      }
    }
    if(id<3){
      // A forked trunk carries uneven shelves of foliage. The junctions
      // belong to the same skeleton, leaving glimpses of open sky.
      const fork=[282,319,261][id],lean=[-21,24,7][id];
      const bark=(x,y,u,v,r)=>{
        branch(x,y,u,v,r,'#2c2324');
        branch(x+.25*r,y,u+.25*r,v,.39*r,'#54342a');
        if(r>10)branch(x+.38*r,y,u+.35*r,v,r*.105,'#925531');
      };
      let x=256,y=519;
      for(let i=1;i<=5;i++){
        const u=256+lean*i/5+Math.sin(i*1.36)*5,v=519+(fork-519)*i/5;
        bark(x,y,u,v,26-i*2.35);
        x=u;y=v;
      }
      const crowns=[];
      const branches=[
        [[80,164,1],[147,70,.95],[336,96,1.24],[406,202,.84],[278,55,.91],[193,184,.75]],
        [[81,251,.84],[138,145,1.02],[306,73,1],[421,141,.73],[234,115,1.14],[353,209,.56]],
        [[103,121,.95],[362,164,.94],[329,86,.88],[240,60,.88],[194,188,.64],[414,92,.61]]
      ];
      for(const [u,v,r] of branches[id]){
        const midX=.7*x+.3*u,midY=.46*fork+.54*v;
        bark(x,fork,midX,midY,9*r);
        bark(midX,midY,u,v,6*r);
        const shade=Math.max(0,Math.floor((250-v)/88));
        for(let i=0;i<5;i++){
          const dx=(i-2)*32*r,dy=(rnd()-.56)*69*r+Math.abs(dx)*.24;
          branch(u,v+5,u+dx,v+dy,2+2*rnd(),'#34272a');
          crowns.push([u+dx,v+dy,(37+rnd()*28)*r,(19+29*rnd())*r,shade]);
        }
        // Twigs and detached strokes break up the underside of the crown.
        const end=Math.max(49,Math.min(463,u+(u<x?-1:1)*56));
        branch(midX,midY,end,v+66,3,'#382528');
        branch(end,v+66,end+9,v+46,2,'#382528');
        for(let t=0;t<21;t++)dab(end+(rnd()-.5)*68,v+45+rnd()*27,5+16*rnd(),3+10*rnd(),rnd()-.68,colors[Math.floor(rnd()*4)]);
      }
      crowns.sort((a,b)=>b[1]-a[1]).forEach(args=>crown(...args));
      for(let j=0;j<9;j++)branch(256,469,222+rnd()*71,511,2+rnd()*7,'#30252a');
    }else if(id===3){
      branch(256,510,256,58,18,'#382328');
      for(let i=0;i<23;i++){
        const y=441-17*i;
        const w=y*.36+rnd()*50;
        for(let side of [-1,1]){
          branch(256,y-42,256+side*w,y,5,'#302a25');
          for(let t=0;t<32;t++){
            let u=rnd();
            dab(256+side*w*u,y+u*42-46+rnd()*31,21+27*rnd(),8+26*rnd(),side*.4,choose(colors.slice(side<0?0:1,side<0?3:5)));
          }
        }
      }
    }else if(id<6){
      for(let j=0;j<15;j++){
        let x=55+rnd()*395;
        const y=235+117*rnd()+Math.abs(x-280)*.32;
        branch(251,522,x,y,7,'#312a22');
        crown(x,y,43+rnd()*61,48+rnd()*70,j%3);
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
  wasm.silhouettes();
}
