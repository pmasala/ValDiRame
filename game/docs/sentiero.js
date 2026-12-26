import {notes} from './incontri.js?v=57'
// These are world-space listening points, never pins on the player's map.
// An alternative is a second way of reaching the same encounter.
export const walks={
 2:[
  [-60,52.3,'Dietro la porta, silenzio. Più in là, acqua sulla pietra.','Segui Mirtilla'],
  [-68,49.94,'Dalla piazza qualcuno chiama ancora il suo nome.','Avvicinati']
 ],
 3:[
  [-83,17,'«Quando Alba fa tardi passa dal cancello dei cani», dice Milo.','Cerca il cancello'],
  [-53,14,'Dal cortile partono due sentieri.','Lungo l’acqua',[-64,28,'Fra gli alberi']],
  [-18.2,22.5,'Tra i fili d’erba, un bastone con i segni dei denti.','Raggiungi il prato']
 ],
 5:[
  [10,-26,'Oltre il fragore, un odore di legna. Sulla sponda asciutta Mirtilla riparte.','Segui il fumo'],
  [19,-51.7,'Il ticchettio viene da più in alto.','Verso il ticchettio']
 ],
 6:[
  [72,-67,'Aldo porta gli slittini al passo. Sotto il braccio di Elio il legno scricchiola.','Prendi il sentiero'],
  [136,-52,'Il sentiero si divide. Fra i larici Mirtilla annusa ogni tronco. Sul costone c’è più luce.','Fra i larici',[140,-28,'Sul costone']],
  [235,-35,'Aldo  «Alba mi aspettava senza guardare l’orologio.»','Cammina con Aldo'],
  [325,12,'Nella neve si perde il rumore degli scarponi.','Ascolta il vento'],
  [394,35,'Più in alto, un lampo rosso tra i larici.','Raggiungi la cresta']
 ],
 7:[
  [310,0,'Elio si toglie l’ultimo rametto. Mirtilla lo rivuole. Poco sotto, la neve finisce.','Scendi a piedi'],
  [221,-48,'A ogni tornante, il ramo gli ricompare davanti agli scarponi.','Segui il tornante'],
  [135,-65,'Dal fondovalle arriva un rintocco solo. Aldo si ferma. «Neri ne fa sempre due.»','Verso la campana'],
  [84,-38.81,'Si sente un remo che striscia sul legno. Il secondo resta fermo.','Scendi al molo']
 ],
 8:[[84,-29.4,'Neri regge di nuovo entrambi i remi. Mirtilla mette la prima zampa sulla passerella.','Sali a bordo']],
 10:[
  [68,23,'Fuori dalla sala, la campana suona due volte. Elio e Mirtilla la sentono dalla riva.','Lascia la riva'],
  [15,26,'Elio  «Hai sentito anche tu?»','Segui la corsa'],
  [-15,-12,'Dall’altra parte del torrente, un passo che conosce.','Oltre il torrente'],
  [-48.51,-12.1,'Elio rallenta. Lei ha già riconosciuto gli stivali.','Verso il legno rosso']
 ]
}
// Small memories surface in the landscape, even on an unassisted walk.
// Each is heard once per playthrough, with a lasting line in the diary.
export const echoes=[
 [3,0,-78,31,10,'Qui Alba si sedeva con il giornale. A ogni cane che passava, Mirtilla si faceva un po’ più vicina.'],
 [6,2,188,-43,26,'«Mi sono fermato a rifare un nodo.» Aldo ride. «Alba se n’è rifatti due. Portava gli stivali.»'],
 [6,3,277,-10,28,'«E se al mare piove?» Aldo si gira. «Elio. Faccio ombrelli.»'],
 [7,1,266,-24,25,'Una tazza, poi un’altra. Elio si chiede da quanto tempo quei due lo aspettassero davvero.'],
 [7,2,176,-56,24,'«Di solito batte la campana due volte. Una per me, una per lei.»'],
 [10,1,40,25,16,'Sul sedile della barca è rimasto un ricciolo. Elio se lo mette in tasca.']
]
// A name belongs to a place, not to an objective. Short radius in the village.
export const sites=[
 [-53,41,'Casa',5],[-68,50,'Fontana',5],[-83,21,'Pensione',9],[-18,22,'Prato dei larici',7],
 [-10,3,'Riva',6],[0,0,'Guado',5],[19,-58,'Rifugio',10],[394,35,'Cresta',10],
 [84,-36,'Molo',8],[86,33,'Consiglio',6],[-49,-3,'Ponte rosso',7],
 [-39,52,'Borgo Alto',7],[-34,-44,'Bosco',10],[-49,22,'Casa rossa',5],
 [105,267,'Cirmoli',14],[-221,83,'Forcella',14],[238,193,'Croda rosa',14],[-110,286,'Cengia',14],[126,-295,'Gola',14],
 [-72,65,'Locanda',7],[-57,65,'Forno',7],[-82,39,'Toelettatura',7],[-86,64,'Guaritore',7],
 [-28,40,'Tetto d’erba',6],[-9,39,'Casa del pescatore',6],[-30,65,'Casa lunga',8],[-10,65,'Chalet',7],
 [10,65,'Engadina',7],[12,40,'Baita',7],[30,65,'Maso',8],[72,32,'Rematori',7],[100,33,'Foresteria',7]
]
const memories=[
 'Sulla soglia ha aspettato che fossi io a raggiungerla.',
 'Alla fontana tutti conoscevano il suo nome. Lei ha scelto a chi avvicinarsi.',
 'La seconda volta ha guardato il pugno. In acqua ha fatto appena in tempo a cambiare idea.',
 'Sul mio ginocchio è rimasto il segno di una zampa bagnata.',
 'Alba aveva rifatto la strada al passo di Aldo. Quindici minuti.',
 'Mi hanno aspettato per due tazze. Ho ancora aghi di larice in tasca.',
 'Al terzo lancio ha lasciato il ramo per la mano di Neri.',
 'Ho posato i remi. Dal lago abbiamo sentito la voce di Alba.',
 'La fornaia ha finito di parlare. La barca ora la aspetta fino alle 19.45.',
 'Quando mi sono fermato, è venuta lei.'
]
export function journal(q){
 const lines=memories.slice(0,q.diary.length)
 if(q.choices?.[3]!=null)lines[1]+=q.choices[3]?' Siamo passati fra gli alberi.':' Abbiamo seguito il corso dell’acqua.'
 if(q.choices?.[6]!=null)lines[4]+=q.choices[6]?' Siamo saliti lungo il costone.':' Abbiamo preso la via dei larici.'
 for(const i of q.memories||[]){
   const e=echoes[i]
   if(e&&lines[e[0]-2])lines[e[0]-2]+=' '+e[5]
 }
 notes(q,lines)
 if(q.leg!=null)lines.push(walks[q.n][q.leg][2])
 else if(!lines.length)lines.push('Mirtilla dormiva fra noi. Al risveglio, prima una leccatina a Alba e poi una a me.')
 return lines.join('\n\n')
}
export function cartography(q){
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<500)
 const map=q.atlas={tracks:(q.atlas?.tracks||[]).filter(valid),names:[...new Set((q.atlas?.names||[]).filter(i=>sites[i]))]}
 // Migrate only confirmed memories from older journals. Never invent a path.
 if(!map.names.length)for(const id of [0,1,3,5,6,7,8,9,9,10].slice(0,q.diary.length))if(!map.names.includes(id))map.names.push(id)
 let last=map.tracks.at(-1),dirty=false
 const visited=new Set(map.tracks.map(([x,y])=>x+','+y))
 return {map, point(x,y){
   const p=[Math.round(x),Math.round(y)]
   if(!valid(p)||last&&last[0]===p[0]&&last[1]===p[1])return
   last=p
   const key=p.join(',')
   if(!visited.has(key)){map.tracks.push(p);visited.add(key);dirty=true}
   sites.forEach(([a,b,name,d],i)=>{
     if(Math.hypot(x-a,y-b)<d&&!map.names.includes(i)){map.names.push(i);dirty=true}
   })
 },flush(){const v=dirty;dirty=false;return v}}
}
