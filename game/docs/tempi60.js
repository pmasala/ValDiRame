export function measure(data){
 if(!data.length||data.some(x=>!Number.isFinite(x)||x<=0))throw Error('Misura non valida')
 const a=data.slice().sort((x,y)=>x-y),samples=a.length,at=p=>a[Math.ceil(p*samples)-1]
 const fps=samples*1000/a.reduce((s,n)=>s+n,0),p95=at(.95),p99=at(.99)
 return {fps,p95,p99,max:a.at(-1),samples,ok:fps>=30&&p95<=33.4&&p99<=50}
}
