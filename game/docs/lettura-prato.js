const $=id=>document.getElementById(id);
const fmt=x=>x==null?'—':x.toFixed(1).replace('.',',');
function entry(tag,text,parent){
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
function comparisonTable(parent,rows,source,heading,first,end){
  const table=entry('table','',parent);
  entry('caption',heading,table);
  const tr=entry('tr','',entry('thead','',table));
  for(const name of ['Passaggio','Separato','Condiviso'])entry('th',name,tr).scope='col';
  const body=entry('tbody','',table);
  const samples=rows.map(row=>row.parts.slice(first,end).map(p=>p[source]?.median));
  const maximum=Math.max(.001,...samples.flat().filter(Number.isFinite));
  for(let i=first;i<end;i++){
    const line=entry('tr','',body);
    entry('th',rows[0].parts[i].name,line).scope='row';
    for(let k=0;k<rows.length;k++){
      const n=samples[k][i-first],cell=entry('td',fmt(n),line);
      if(Number.isFinite(n))cell.style.setProperty('--share',(n*100/maximum).toFixed(2)+'%');
    }
  }
}
function mainFinding(row){
  if(row.peak==null)return 'I campioni GPU sono insufficienti per ordinare i passaggi.';
  const i=row.peak,key=i===1?row.shadowPeak:i===3?row.scenePeak:null;
  const phase=row.parts[i];
  const lead='Con il calcolo condiviso il passaggio più lungo è «'+phase.name+'» con '+fmt(phase.gpu.median)+' ms di mediana.';
  if(key==null)return lead;
  const part=row.parts[key];
  return lead+' Al suo interno pesa di più «'+part.name+'» con '+fmt(part.gpu.median)+' ms.';
}
export function showReport(profile,rows,device,invalid){
  const gpu=profile.some(row=>row.parts.some(p=>p.gpu));
  const source=gpu?'gpu':'cpu',label=gpu?'GPU':'Invio CPU';
  const detail=gpu?mainFinding(profile[1]):
    (invalid?'Il timer GPU è stato invalidato durante la prova. ':'Il browser non espone il timer GPU. ')+
    'I dati CPU misurano il tempo per preparare e inviare i comandi. Il costo sulla GPU resta sconosciuto.';
  $('finding').textContent=detail;
  const title=label+' · mediane in ms';
  comparisonTable($('phases'),profile,source,title,0,5);
  comparisonTable($('groups'),profile,source,'Scena · '+title,8,12);
  comparisonTable($('groups'),profile,source,'Ombre · '+title,5,8);
  $('diagnosis').hidden=false;
  const lines=[
    'Val di Rame 0.40 · Prato · 1113 × 528 · 192 fotogrammi per modalità',
    device.software?'Driver software':'Test nel browser',
    ...rows.map(({name,stats:s})=>name+' · '+fmt(s.fps)+' FPS · P95 '+fmt(s.frame.p95)+' ms · CPU mediana '+fmt(s.cpu.median)+' ms · GPU mediana '+fmt(s.gpu?.median)+' ms · '+s.stalls+' oltre 25 ms'),
    detail,
    title+' · prima separato, poi condiviso'
  ];
  for(const [name,start,end] of [['Passaggi',0,5],['Scena',8,12],['Ombre',5,8]]){
    lines.push(name);
    for(let i=start;i<end;i++){
      const numbers=profile.map(p=>fmt(p.parts[i][source]?.median));
      lines.push(profile[0].parts[i].name+'  '+numbers.join(' / '));
    }
  }
  const button=$('copy'),area=$('plain');
  button.hidden=false;
  button.onclick=async()=>{
    const text=lines.join('\n');
    try{
      await navigator.clipboard.writeText(text);
      $('copied').textContent='Risultati copiati. Puoi incollarli in chat.';
    }catch{
      area.value=text;area.hidden=false;area.focus();area.select();
      $('copied').textContent='Copia il testo selezionato e incollalo in chat.';
    }
  };
}
