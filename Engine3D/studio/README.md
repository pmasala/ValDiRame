# Engine3D Studio 0.76.0

Libreria sperimentale indipendente, C++17, WebAssembly ed ES modules con shader GLSL ES 3.0. Nel repository si affianca alla 0.66. L'archivio contiene le tre intestazioni di base necessarie, il sorgente, i test e il binario senza import. Il progetto ospite conserva la simulazione, gli asset e la decisione di quando attivare un gesto. Nessun caricamento di rete interno.

## Avvio rapido

Nel kit eseguire `bash check.sh` con Node 20+ e un compilatore C++17. Per il binario serve Zig 0.13.0 e `bash bridge/build.sh`. Le API C++ si includono da include/engine3d. Nel repository sorgente aggiungere anche ../include/engine3d e ../next/include/engine3d. I test copiano in una directory temporanea i soli sorgenti richiesti.

```js
import {createStudio,frameBudget,surfaceTracks} from './web/studio.js'
const lib = createStudio(await (await fetch('./web/studio.wasm')).arrayBuffer())
const camera = [-3.1,0,1.44,.15,-.06,790]
const boxes = [0,0,.8,.3,.23,.84, -.47,1,.20,.34,.23,.22, .32,-1,.71,.26,.34,.72]
const view = lib.frame(camera,boxes,390,844,1/30)
if (view.valid && view.fit >= .999) console.log(view)
const rig = lib.gaze(1,2,.75,.22,1,.033)
const budget = frameBudget({target:30,observe:console.log})
const profile = budget.sample(32,390,844)
```

## Contratti

Una istanza WASM per soggetto o vista. Riutilizzare WebAssembly.Module. reset() azzera tutto. Coordinate destrorse in metri, +Z verticale, direzione zero +X, destra +Y. Angoli in radianti e tempi in secondi, salvo il campionatore delle prestazioni in ms.

- **0.67** frame riceve occhio XYZ, yaw, pitch e focale in pixel, poi da 1 a 32 box di centro XYZ e semiassi XYZ. Opzioni margin in frazioni sinistra, destra, alto, basso ciascuna minore di 0,5, zoom fra 1 e 1,8 e manual. Presentare solo soggetti pertinenti. Un punto di interesse può avere estensione zero. Passare sempre la camera desiderata originale di ogni passo. Con manual la camera rimane libera. Se valid è falso mantenere la vista di ingresso, se fit è sotto 1 ridurre il gruppo ai soggetti prioritari o spostare l'occhio. In C++ Composer::solve permette un arretramento se la callback autorizza lo spostamento completo in sicurezza. In WASM il punto di osservazione viene stabilito dal chiamante.
- **0.68** hierarchyGLSL espone separatePlanes. Colori RGB di visualizzazione, posizione del frammento in spazio mondo, profondità assiale positiva, distanza di fuoco, media dei campioni adiacenti e tinta dell'ambiente. Impostare studioQuality fra 0 e 1 e studioSubject come posizione e raggio. Eseguire prima dell'interfaccia.
- **0.69** gaze(id, priorità, yaw, pitch, durata, dt) accetta o rifiuta uno stimolo e avanza il tempo. Passare id −1 senza nuovi stimoli. Rinnovare lo stesso ID per seguire un bersaglio mobile. Gli occhi sono relativi alla testa, l'angolo del torace è un contributo da dosare sul rig. In C++ usare Gaze::offer e Gaze::advance separatamente.
- **0.70** C++ correct usa FaceMap in metri e Zones in [0,1]. Applicare delta alla posizione di riposo e irisCoverage alla copertura dell'iride. diagnostic restituisce colore base, normale o maschere. Patch e supportNormal raccordano giunture sotto controllo delle maschere fornite. Non sostituiscono le forme espressive del modello.
- **0.71** limb(slot, contatto, dt, dati) accetta fino a otto supporti. Dati di 11 valori con origine XYZ, obiettivo XYZ, vettore di piega XYZ e due lunghezze. Restituisce giunto, estremità ed errore residuo. Usare il riferimento solidale alla superficie, passare tutti i passi di appoggio e di volo. In C++ Balance e Support funzionano anche senza uno scheletro umano.
- **0.72** groom riceve guida animata, semilarghezza vettoriale, normale unitaria, flusso, ascissa lungo la fibra, larghezza proiettata, fase stabile, umidità e ampiezza in metri. Produce binari esterni comuni e cresta, dettaglio, copertura e numero suggerito di binari. Il chiamante seleziona la topologia. Il vento e la gravità agiscono lungo la guida.
- **0.73** material(indice, dati) usa pelle, stoffa, legno, acqua, capelli numerati da zero. Dati RGB in [0,1], prodotti della normale con luce, vista, semivettore e verticale, occlusione con 1 libero, umidità. Il risultato precede la compressione tonale. C++ supporta un Environment per vista. Luce indiretta approssimata da cielo e suolo.
- **0.74** motionField.update richiede sei punti XYZ nello stesso ordine ad ogni passo, con testa e tronco per primi. Associa now e delta a motionNow e motionDelta, motionCount a 6 o 0 quando mancano campioni. temporalGLSL include localMotionGLSL. Definire prima vec4 sceneColour(vec2). Integrare con integrate su due target RGBA8 alternati, alfa ottenuta da packDistance. Impostare oldEye, oldForward, oldRight, oldUp, oldScale (2f/w, 2f/h), historyTex e retention. Invalidate la storia dopo stacco, pausa e cambio di risoluzione. La stima del moto è locale a sei ancore. Per particelle, superfici animate e occlusioni incerte usare moving vicino a 1.
- **0.75** contactBus e surfaceTracks inoltrano un record immutabile con actor, lane, serial progressivo, seconds, surface, point, normal, impulse. Chiamare publish dal ciclo di simulazione. sample(index,seconds,out) scrive depressione, raggio d'onda, energia del getto e flessione. La callback audio riceve l'istante di simulazione. Il chiamante lo mappa sul clock audio e fornisce i campioni. contactGLSL usa quattro impronte XYZ con peso in W e richiede localMotionGLSL. Azzerare lo stato a ogni riavvio.
- **0.76** frameBudget.sample riceve intervallo presentato in ms, larghezza, altezza, tempo GPU opzionale e memoria opzionale. Espone lod, filter, passes e detail consigliati. Mantiene face e silhouette a 1. Il renderer sceglie le risorse. Saltare i tempi di sospensione e chiamare reset. Il banco usa profilo fisso per i confronti e abilita l'adattamento con render.adapt76. La prova in pagina misura una scena sintetica.

Codice originale e componenti interni di Engine3D. Nessun modello, contenuto personale o asset di altri giochi. Nessuna licenza di ridistribuzione pubblica.
