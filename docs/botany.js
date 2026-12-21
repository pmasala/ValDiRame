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
      dab(x,y,1.56*w,h*1.39,-.1,colors[Math.max(0,shade)]);
      for(let j=0;j<90;j++){
        const a=rnd()*Math.PI*2,l=Math.sqrt(rnd());
        const dx=l*Math.cos(a),dy=l*Math.sin(a);
        const u=x+w*dx,v=y+h*dy;
        const level=Math.min(6,Math.max(0,Math.floor(shade+.83-dy*1.97+dx*.74+rnd()*1.32)));
        dab(u,v,w*(.14+rnd()*.42),h*(.21+rnd()*.37),rnd()-.59,colors[level]);
        if(rnd()<.84)dab(u+w*.13,v-h*.22,w*(.05+rnd()*.19),h*.12,rnd()*2-1,colors[Math.min(6,level+1)]);
      }
    }
    if(id<3){
      const offset=(rnd()-.5)*53;
      for(let i=0;i<5;i++){
        const x=254+offset*i/5+Math.sin(i)*6, u=254+offset*(i+1)/5+Math.sin(i+1)*6;
        branch(x,517-i*73,u,517-(i+1)*73,32-4*i,'#372629');
        branch(x+8-i,517-i*73,u+7-i,517-(i+1)*73,6,'#70442b');
        branch(x-11+i,517-i*73,u-11+i,517-(i+1)*73,8,'#251f22');
      }
      const crowns=[];
      for(let i=0;i<26;i++){
        const a=(i*.382%1)*Math.PI*2,r=Math.sqrt(rnd());
        const x=251+180*Math.cos(a)*r,y=191+116*Math.sin(a)*r;
        const sx=255+offset*.45,sy=298+rnd()*113;
        branch(sx,sy,(x+sx)*.5,(sy+y)*.5,4+rnd()*7,'#32222a');
        branch((x+sx)*.5,(sy+y)*.5,x,y,2+rnd()*4,'#42312a');
        crowns.push([x,y,51+rnd()*43,36+rnd()*30,Math.floor((300-y)/81)]);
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
      for(let j=0;j<27;j++){
        let x=74+rnd()*366; crown(x,219+rnd()*179+Math.abs(x-256)*.45,55+rnd()*56,65+rnd()*62,j%3);
      }
    }else{
      const tones=[['#1f3934','#414c2c','#666a38','#967532'],['#535a28','#95812d','#b58a25','#ebb840'],['#263b26','#4a602f','#7a8136','#988441'],['#3a472b','#737033','#a38838','#dcaa56']][id-6];
      for(let i=0;i<138;i++){
        const x=9+rnd()*488, h=(.46+.47*Math.sin(x/512*Math.PI))*(130+359*rnd());
        const end=x+(rnd()-.5)*80;
        g.fillStyle=choose(tones); g.beginPath();g.moveTo(x-3-rnd()*7,512);
        g.lineTo(x+7,512);g.lineTo((x+end)*.5+3,512-h*.66);g.lineTo(end,512-h);
        g.lineTo((x+end)*.5-2,512-h*.66);g.fill();
      }
      if(id===9)for(let i=0;i<13;i++){
        let x=29+rnd()*444,y=36+rnd()*277;
        branch(x+16,512,x,y,3,'#69642d');
        for(let j=0;j<4;j++)dab(x+Math.cos(j*1.57)*6,y+Math.sin(j*1.57)*10,11,15,j*1.57,choose(['#ffcf53','#fbe4b6','#ffb04e']));
      }
    }
    if(id>=6){
      g.resetTransform();
      g.globalCompositeOperation="destination-out";
      for(let x=0;x<512;x+=4){
        const lift=2+rnd()*40+Math.pow(Math.abs(x-256)/256,3)*79;
        g.fillRect(x,512-lift,4,lift);
      }
      g.globalCompositeOperation="source-over";
    }
    g.resetTransform();
    new Uint8Array(wasm.memory.buffer,wasm.texture(id),512*512*4).set(g.getImageData(0,0,512,512).data);
  }
}
