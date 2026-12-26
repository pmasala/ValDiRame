// The order of these beats is also the on-disk checkpoint format.
export const chapters=[
 ['La soglia',109,1.75,6,[
 ['Una leccatina per uno, come ogni mattina. Alba è già sulla porta.','Accompagna Alba'],
 ['È quasi buio. Passi sul pianerottolo. La chiave di Alba non gira.','Posa le chiavi'],
 ['Mirtilla guarda il gancio del mantello.','Abbassati e apri la mano']],
 ['Una zampa oltre la soglia. Poi si volta.','Elio è ancora dentro. Alla fontana battono le sette.']],
 ['Il saluto',20,1.63,6,[
 ['Le signore della piazza si chinano tutte insieme. Un bambino tende la mano.','Lascia spazio','Offri la mano'],
 ['Al mercato Alba si sedeva sul gradino. Aspettava che fosse Mirtilla a presentarsi.','Segui le orecchie'],
 ['Fra tanti abbai, qualcuno fischia due volte.','Chiama Milo']],
 ['«Mirtilla! Ma come, oggi niente bastone?»','Milo indica il sentiero dei cani. «La custode è ancora al torrente.»']],
 ['Un altro lancio',10,.04,18,[
 ['«Cerca, cerca, cerca!»','Fingi il lancio'],
 ['«Ah, ci sei cascata!»','Fingi ancora'],
 ['«E adesso?»','Lancia il ramo'],
 ['Si sentono due cani e il cigolio di un cancello.','Gioca ancora','Vai alla riva'],
 ['«Alba? È salita da Aldo, al rifugio.»','Siediti sulla riva','Fai un passo indietro']],
 ['','«Grazie, eh.»']],
 ['Il guado',1,-1.05,6,[
 ['Ora l’acqua copre la voce di Elio. Più a monte affiorano le pietre.','Risali la riva'],
 ['Mirtilla ha ancora il rametto.','Offri il ginocchio'],
 ['Sull’altra riva, fra i salici…','Attraversa insieme']],
 ['Per qualche passo si sente soltanto il fiato.','Un filo di fumo sale oltre i larici.']],
 ['La casa di Aldo',26,-1.55,7,[
 ['La neve cancella la pista. Dalla casa si sente un ticchettio.','Cerca la ciotola'],
 ['Aldo si china. Per una volta il suo orologio può aspettare.','Guarda l’orologio'],
 ['«Alba è tornata indietro. Abbiamo rifatto la strada al mio passo. Un quarto d’ora.»','Apri l’ombrello'],
 ['«Tutto legno. Quando tutti in pianura ne avranno uno, me ne andrò al mare.»','Prendi il prototipo']],
 ['Clic. Clic. «Questo portalo a Neri.»','Aldo trascina fuori due slittini. «Su, finché c’è luce!»']],
 ['Due slittini',74,Math.PI,7,[
 ['Segui il berretto rosso. Trascina Cammina a destra o sinistra. Indietro per frenare.','Parti']],
 ['«Da quanto siete qui?» Elio si stacca un ramo dai capelli.','Aldo alza la tazza. «Due tazze.» In fondo alla valle luccica il lago.']],
 ['La mano di Neri',27,1.56,6,[
 ['Sul molo, un ramo levigato dall’acqua.','Lancia'],
 ['Neri posa un remo.','Ancora'],
 ['Stavolta il ramo cade da solo.','Terzo lancio'],
 ['Il mento di Mirtilla sulla mano sana. L’altra è chiusa.','Aspetta Neri']],
 ['Neri apre il pugno. Dove passa la lingua rimane un filo color rame.','«Posso remare. Ma stasera rischiamo di perdere l’ultima corsa.»']],
 ['In mezzo al lago',28,1.56,6,[
 ['La prua punta alla sponda del Consiglio.','Prendi i remi'],
 ['Nel silenzio si alza un orecchio.','Cerca la finestra'],
 ['«E se invece…» È Alba.','Consegna l’ombrello']],
 ['Neri lo mette al riparo sotto la panca.','Di là dal vetro Alba sposta una sedia.']],
 ['E se cammina?',116,-1.7,7,[
 ['Ora sei Alba. La fornaia è rimasta in piedi in fondo alla sala.','Falle posto'],
 ['«Chiudo il forno alle 19.30. A quell’ora vedo partire la barca.»','Ricorda il passo di Aldo'],
 ['Alba posa l’orologio sul tavolo. «Quanto fa, a piedi?»','19.35','19.45']],
 ['«Le diciannove e quarantacinque.» Neri suona la campana con la mano guarita.','La fornaia apre l’ombrello. «Posso ordinarne un secondo?» Sulla riva, Mirtilla drizza le orecchie.']],
 ['Il posto di Elio',7,1.57,8,[
 ['Sul ponte, due stivali che Mirtilla conosce bene.','Raggiungi Alba'],['']],
 ['','A cena una zampina sul ginocchio. Poi scava, scava, scava. Un solo giro.','Il secondo ombrello può aspettare domani.']]
]
export const initial=()=>({version:1,serial:0,n:1,b:0,film:false,done:false,trust:0,inventory:[],diary:[],s:0,lane:0,good:0,miss:0})
const key='rame.viaggio.1.'
export function load(store){
 const slots=[0,1].map(i=>{try{return JSON.parse(store.getItem(key+i))}catch{return null}})
 return slots.filter(x=>x?.version===1&&Number.isSafeInteger(x.serial)&&chapters[x.n-1]?.[4][x.b]&&Array.isArray(x.inventory)&&Array.isArray(x.diary)).sort((a,b)=>b.serial-a.serial)[0]||initial()
}
export function save(store,state){
 const record={...state,serial:state.serial+1},encoded=JSON.stringify(record),slot=key+(record.serial%2)
 try{store.setItem(slot,encoded);if(store.getItem(slot)!==encoded)return false;state.serial++;return true}catch{return false}
}
export const track=s=>2.45*Math.sin(s*.42)+.74*Math.sin(.82*s)
export function race(q,dt,steer,brake,seen){
 if(Math.abs(steer)>.12)q.guided=true
 q.s+=dt*(brake?1.52:3.64)
 q.lane=Math.max(-4.3,Math.min(4.3,q.lane+steer*5.8*dt))
 const delta=q.lane-track(q.s)
 if(Math.abs(q.lane)>=4.27){q.lane*=.76;q.s=Math.max(q.good,q.s-.57)}
 if(seen??(Math.abs(delta)<2.78&&(q.guided||q.s<5))){q.miss=0;if(Math.abs(delta)<1.65)q.good=Math.floor(q.s/6)*6}
 else{
  const prev=q.miss;q.miss+=dt
  if(q.miss>=6-1e-8){q.s=q.good;q.lane=track(q.s);q.guided=false;q.miss=0;return 'retry'}
  if(prev<2-1e-8&&q.miss>=2-1e-8)return 'bark'
 }
 if(q.s>=39&&q.miss===0)return 'end'
 if(q.s>39)q.s=39
}
export function next(q,choice=0){
 if(q.done)return
 if(q.film){
  q.diary.push(chapters[q.n-1][0])
  if(q.n===5)q.inventory.push('ombrello')
  if(q.n===8)q.inventory=[]
  q.film=false;q.s=q.lane=q.good=q.miss=0
  if(q.n===10){q.done=true;return}
  q.n++;q.b=0;return
 }
 if(q.n===9&&q.b===2&&choice===0)return 'Cinque minuti. Aldo ne ha impiegati quindici.'
 if(q.n===2&&q.b===0&&choice===1)return 'Mirtilla si sottrae alla carezza.'
 if((q.n===2&&q.b===0)||(q.n===3&&q.b===4&&!choice))q.trust++
 if(q.n===3&&q.b===3&&!choice){q.trust=Math.min(q.trust+1,4);q.b=2;return}
 if(q.b===chapters[q.n-1][4].length-1)q.film=true
 else q.b++
}
