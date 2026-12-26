// Fixed dimensions from the phone trace. Symmetric order limits the effect
// of one-time compilation, thermal drift and background load on the comparison.
export const versions=['Separato','Condiviso'];
export const mobileRuns=[0,1,1,0].map((version,i)=>({
  name:'Prato · '+versions[version]+' · '+(i+1)+'/4',
  view:10,frames:96,cam:[0,-.35,6.9],walk:true,reference:version===0
}));

export function byVersion(runs){
  if(runs.length!==mobileRuns.length)throw Error('Confronto incompleto.');
  return versions.map((name,i)=>{
    const selected=runs.filter((set,k)=>mobileRuns[k].reference===(i===0));
    const data={name};
    for(const key of ['intervals','cpu','gpu'])data[key]=selected.flatMap(s=>s[key]);
    return data;
  });
}
