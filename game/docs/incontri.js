// Memory keys are stable across save versions. A location can be crossed
// without listening, and meeting a person does not complete the next walk.
const moments={
 '2.1':{id:1,pose:2,
  opening:'Fornaia  «Quella zampina la conosco. Guarda chi ha il pane, poi lo chiede a te.»',
  options:[
   ['Mostra le tasche','Elio  «Vuote, signorina. Oggi hai scelto male.»','Fornaia  «Tieni questo sacchetto per Alba. Io chiudo alle sette e mezza. La barca parte alle sette e mezza.»','La fornaia mi ha dato il pane per Alba. Chiude quando la barca parte.'],
   ['Offri il ginocchio','Fornaia  «Con me ci ha provato una volta sola. Da te torna ogni giorno.»','Elio  «Stasera vieni con noi?»   «Se il forno impara a chiudersi da solo.»','Al profumo di pane, la zampina è finita sul mio ginocchio. Chi chiude il forno non prende la barca.']
  ]},
 '3.1':{id:2,pose:3,
  opening:'Custode  «Guarda un po’ chi ha fatto uscire dal suo angolo. Fino a ieri non giocava con nessuno.»',
  options:[
   ['Lascia giocare','Elio  «È quello che le abbaiava contro?»   «Proprio lui. Si chiama Pino.»','Custode  «Lei gli ha messo il bastone davanti. Adesso è lui che glielo porta fin giù all’acqua.»','Pino le abbaiava. Lei gli ha lasciato il bastone. Adesso giocano insieme.'],
   ['Chiedi di Alba','Custode  «È passata prima del temporale. Si è seduta là, accanto a Pino.»','Elio  «Per quanto?»   «Finché lui è venuto fuori. Poi ha preso la via fra gli alberi.»','Alba si è seduta con Pino, il nuovo arrivato, finché ha trovato il coraggio di uscire.']
  ]},
 '5.1':{id:3,pose:4,
  opening:'Tac. Tac. Si ferma il vento e smette anche il rumore.',
  options:[
   ['Sfiora il legno','Elio  «Un altro dei tuoi marchingegni, Aldo?»','Sotto la traversa, due iniziali sullo stesso legno. Una è incisa molto più in basso.','Una mano piccola e una grande hanno firmato il richiamo di legno.'],
   ['Ascolta ancora','Un colpo qui. Due più in alto. Poi un terzo, oltre il bosco.','Elio  «Ah, ho capito. Anche con la nebbia, uno risponde all’altro.»','Sul sentiero i legni si rispondono anche quando la nebbia nasconde le case.']
  ]},
 '6.2':{id:4,pose:4,
  opening:'Aldo  «Fermi tutti. Quel pezzo di faggio mi è costato tre domeniche.»',
  options:[
   ['Fai la finta','Elio  «Pronta? Uno, due…»   Aldo  «Se lo lanci, ti ci mando a nuoto.»','Mirtilla controlla la mano. Aldo apre il pugno. «Eravamo in due a non cascarci.»','Ho fatto il gesto del lancio. Nessuno dei due ci è cascato.'],
   ['Aspetta Aldo','Aldo  «Con tutta la montagna che ha, deve trovare proprio il perno dell’ombrello.»','Elio  «Tieni. Vado piano?»   «Vai al tuo passo. Ogni tanto però voltati.»','Ho aspettato Aldo. Mi ha detto di camminare al mio passo e di voltarmi ogni tanto.']
  ]},
 '6.4':{id:5,pose:6,
  opening:'Il vento si porta via la pista. Sotto il nastro rosso, tre tacche nel legno.',
  options:[
   ['Libera il nastro','Il nodo si scioglie. Lo stesso suono del bosco, più sottile.','Aldo, da oltre il dosso  «Così va meglio. Adesso vi sento anch’io.»','Sotto la neve, il nastro e le tre tacche. Aldo ci ha sentiti arrivare.'],
   ['Rispondi con due colpi','Elio batte sul palo. Per un momento si sente soltanto il suo fiato.','Dall’altra parte del dosso, due colpi identici. Poi una risata.','Due colpi da una parte del dosso e due dall’altra. Era Aldo.']
  ]},
 '7.3':{id:6,pose:5,
  opening:'Aldo  «Lo senti anche tu, piccola? Ne manca uno.»',
  options:[
   ['Aspetta il secondo','Elio  «Magari si è dimenticato.»   Aldo  «Neri? Ti prego.»','Aldo si sfila un guanto. «Per tirare quella corda servono due mani.»','Una campana sola. Per tirare la seconda corda a Neri servono due mani.'],
   ['Chiama Neri','Elio  «Neri!»   Dal lago torna il suo nome, un po’ più piccolo.','Aldo  «Neanche un fischio. Andiamo a vedere, piccola.»','Dal lago ci è tornata soltanto la nostra voce.']
  ]},
 '10.1':{id:7,pose:2,
  opening:'Fornaia  «Sono arrivata camminando. Non sapevo nemmeno che colore avesse il lago a quest’ora.»',
  options:[
   ['E il secondo ombrello?','Fornaia  «Per la ragazza del turno dopo il mio. Domani facciamo la strada insieme.»','Elio  «Aldo dovrà rimandare il mare.»   «Oppure comprarsi un banco sulla spiaggia.»','Il secondo ombrello è per chi domani chiuderà il forno.'],
   ['Guardate il lago','Fornaia  «Dal forno vedevo solo una striscia, fra due comignoli.»','Per un momento nessuno guarda l’orologio. Poi, dal ponte, un passo sul legno.','Siamo rimasti a guardare il lago. Per la prima volta la fornaia aveva tempo.']
  ]}
}
export const moment=q=>moments[q.n+'.'+q.leg]
export function opening(q,m){
 const d=q.found||{}
 if(m.id===5&&d[3]===1)return 'Tac. Tac. Il richiamo del bosco, quasi sepolto. Sul palo spunta un filo rosso.'
 if(m.id===7&&d[1]===0)return 'Fornaia  «Ce l’hai ancora il sacchetto? Lasciamelo portare. Stasera posso arrivare al molo a piedi.»'
 if(m.id===7&&d[1]===1)return 'Fornaia  «Indovina? Ho chiuso io il forno. E stavolta la barca era ancora lì.»'
 if(m.id===4&&q.choices?.[6])return 'Aldo  «Dal costone si vede tutto. Tranne il perno che mi è appena caduto.»'
 return m.opening
}
export function notes(q,lines){
 for(const [key,m] of Object.entries(moments)){
   const answer=m.options[q.found?.[m.id]],i=Number(key.split('.')[0])-2
   if(answer&&lines[i])lines[i]+=' '+answer[3]
 }
}

// Sample the first reachable bend rather than the direct line through a wall.
// Both the leash and the player use the ordinary world-space path planner.
export function bearing(w,target){
 const n=w.plan(target[0],target[1],0,-1),r=w.readState
 const path=new Float64Array(w.memory.buffer,w.routeData(),2*n)
 for(let i=0;i<path.length;i+=2){
    const x=path[i]-r(4),y=path[i+1]-r(5)
    if(Math.hypot(x,y)>.4)return Math.atan2(y,x)
 }
 return Math.atan2(target[1]-r(5),target[0]-r(4))
}
export function scentPoint(w,angle,guest){
 const r=w.readState,x=r(4),y=r(5)
 const side=Math.cos(angle)*(r(11)-y)-Math.sin(angle)*(r(10)-x)<0?-1:1
 for(const range of [3.15,2.55,1.9,1.35]){
   for(const a of guest?[...(guest===4?[.94,-.94]:[]),.49,-.49,.78,-.78,.22,-.22,1.14,-1.14,0,1.42,-1.42,1.79,-1.79]:[0,.21,-.21,.38,-.38]){
     const yaw=angle+a*side,c=Math.cos(yaw),s=Math.sin(yaw)
     const mx=x+c*range,my=y+s*range
     const inset=guest===4?.99:guest?.77:.29
     const dx=x+c*(range-inset),dy=y+s*(range-inset)
     if(!w.openScent(mx,my)||!w.openScent(dx,dy))continue
     if(guest===2&&!w.openScent(mx-.89*s,my+.89*c))continue
     if(Math.abs(w.walkHeight(mx,my)-w.walkHeight(dx,dy))>.58)continue
     return [dx,dy,mx,my,yaw+Math.PI]
   }
 }
 return null
}
