// Optional local diagnostic. Never changes the chosen cut or the camera.
export function monitor(){
 const box=document.createElement('details')
 box.style.cssText='position:fixed;z-index:9;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);border-radius:14px;background:#102822ed;color:#fff4db;font:12px/1.45 system-ui;font-variant-numeric:tabular-nums;max-height:58dvh;overflow:auto;max-width:90vw'
 box.innerHTML='<summary style="cursor:pointer;padding:7px 13px;white-space:nowrap">LOD · <span>Attesa</span></summary><section style="padding:0 12px 10px;width:210px"><canvas width="250" height="250" style="display:block;width:145px;height:145px;margin:auto"></canvas><div style="font-size:11px;text-align:center"><b style="color:#ffb968">■ Vicino</b>　<b style="color:#72dbcc">■ Semplificato</b></div><div style="line-height:1.55;white-space:pre;margin-top:8px"></div><a style="color:#ffce90" href="./prova65.html">Prova sul dispositivo</a></section>'
 document.body.append(box)
 const title=box.querySelector('span'),canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d')
 const text=box.querySelector('div+div')
 let next=0
 return (now,r,fps)=>{
   if(now<next)return
   next=now+250
   if(!r?.inspectGround){title.textContent='Richiede WebGL 2';return}
   const homes=r.resident.buildings,net=homes.network;const g=r.ground,t=r.resident.trees,a=r.pages
   title.textContent=(fps?fps+' fps · ':'')+g.maxError.toFixed(2).replace('.',',')+' px'
   if(!box.open)return
   const {pages,cut}=r.inspectGround()
   ctx.fillStyle='#192e29';ctx.fillRect(0,0,250,250)
   for(let i=0;i<pages.length;i++){
     ctx.fillStyle=['#354942','#ffb968','#72dbcc'][cut[i]]
     ctx.fillRect(122.5+pages[i].x,122.5-pages[i].y,4,4)
   }
   text.textContent=['Terreno fine / ridotto    '+g.fine+' / '+g.parent,
     'Test terreno evitati    '+g.gpuSkipped,'Cambi di livello    '+g.changes,'Errore stimato    '+g.maxError.toFixed(2)+' px',
     'Chiome fini    '+t.tips+' / '+t.trees,
     'Piante per livello    '+(r.petals?.cuts.join(' · ')||'—'),
     'Pagine nascoste    '+homes.blocked,
     'Borgo    '+(net?(net.bytes/1e6).toFixed(2)+' MB · '+net.pending+' in corso':'completo'),
     'Rinvii per carico    '+homes.pacing.deferrals,'Livelli in attesa    '+homes.backlog,
     'Indici riusati    '+(r.strips.retained||0).toLocaleString('it'),
     'Rocce    '+(a.l1+a.l2)+' / '+a.visible,
     'Selezione    '+(a.gpuCut?'WebGPU + CPU':'CPU')].join('\n')
 }
}
