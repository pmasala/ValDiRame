# Val di Rame nel browser

I file in [docs](../docs/) costituiscono l'intero gioco web. Sono autosufficienti e non scaricano asset, librerie o font da servizi esterni.

## Esecuzione

Servi la cartella `docs` su HTTP o HTTPS. Per una prova locale su Windows, dalla radice del progetto usa `py -m http.server 8080 --bind 127.0.0.1 --directory docs`. Su Linux e macOS sostituisci `py` con `python3`. Apri [la pagina locale](http://127.0.0.1:8080/). Aprendo il file HTML con un doppio clic, il browser potrebbe bloccare il caricamento del modulo WebAssembly.

## Sette vedute ripetibili

Apri la pausa o usa i tasti numerici della fila superiore. La destinazione riavvia la simulazione, compresi ruolo, attesa, tempo, onde e direzione della camera. Puoi muoverti subito dopo il salto.

| Tasto | Vista | Ora iniziale | Cosa osservare |
| --- | --- | --- | --- |
| 1 | Riva al tramonto | 17:27 | Luce nella gola, riflesso del sole e ombre lunghe |
| 2 | Bosco | 08:39 | Sottobosco, profondità e luce fra i rami |
| 3 | Guado | 15:48 | Onde attorno ai due corpi e riflessi in movimento |
| 4 | Borgo di notte | 21:24 | Finestre, strada e silhouette |
| 5 | Ponte degli aceri | 15:27 | Arco rosso, padiglione, riflessi e chiome d’autunno |
| 6 | Erba alta | 16:45 | Contatto di gambe e zampe, recupero, arresto al tronco in assenza di vento |
| 7 | Sul ponte | 15:27 | Attraversamento affiancato con W, cambio d’andatura con Maiusc e suono del legno |

Il parametro `?vista=3` apre direttamente il guado. Per confrontare il percorso software usa `?vista=3&renderer=cpu`. In pausa leggi la modalità, la risoluzione interna e gli fps stimati dopo il primo intervallo di misura. La risoluzione varia in funzione dei tempi dei fotogrammi. La velocità di rendering non modifica il periodo nominale del giorno, pari a un'ora reale.

## Luce, vento e pioggia

Le viste **1** e **5** iniziano in panoramica. Al primo movimento o alla prima carezza lo zoom si avvicina al personaggio. **V** alterna tre distanze. **I** nasconde o mostra i comandi e **Esc** li ripristina. Su uno schermo tattile si possono cambiare visuale e condizioni atmosferiche dal menu di pausa.

- **N** alterna meteo variabile, pioggia, nuvoloso e sereno. La modalità variabile percorre un ciclo di 300 secondi di simulazione. La copertura cresce prima della pioggia, le superfici si asciugano più lentamente. **T** accelera le ore del giorno. Il vento e la precipitazione seguono invece il tempo del movimento.
- **L** alterna vento di valle, inverso e calma. Per una prova sulla riva usa **1**, attiva l'audio con **B** e inverti il vento. Dopo un secondo passaggio di **L** lascia smorzare la raffica e cammina nell'acqua per osservare le onde dei passi.
- [Weather.h](Weather.h) aggiorna il fronte di vento e prepara due mappe di attenuazione per case e alberi. Il modulo esporta le funzioni `weather`, `breeze`, `currentAt` e `shelter`. Gli indici 64–70 di `readState` corrispondono a copertura, intensità di pioggia, umidità residua, direzione e intensità del flusso di base, distanza percorsa dal fronte, modalità meteo e modalità del vento.
- [pigmento.js](../docs/pigmento.js) genera una trama ripetibile di pennellate, velature, grana e fibre. Gli shader la orientano secondo roccia, terreno, chioma o acqua. Le gocce WebGL usano la profondità della scena e le increspature sull'acqua dipendono dalla pioggia. Il percorso CPU semplifica la pittura delle superfici, le gocce e i riflessi.

### Verifica visiva della 0.7

- **Veduta 1**. Le quattro creste sono definite in [Landscape.h](Landscape.h) come profili angolari in funzione della distanza. Le pareti e le loro velature si muovono in prospettiva. Con **H** osserva lo stesso panorama in ore diverse. All'alba controlla il fogliame in alto a destra, dove una proiezione fissa della trama poteva allungare le pennellate in strisce.
- **Veduta 2**. In [botany.js](../docs/botany.js) i rami reggono gruppi di foglie di altezze diverse. La trama in WebGL è legata alle coordinate locali di ciascun ramo. Inverti il vento con **L** e osserva anche le pieghe del mantello e le orecchie del San Bernardo.
- **Veduta 3**. [riva.js](../docs/riva.js) genera sul client piccoli gruppi di pietre una sola volta dalle quote reali di entrambe le sponde e ne limita il disegno alle sezioni visibili. Sono dettagli visivi senza collisioni dedicate. In WebGL l'acqua usa la distanza dalla riva e la posizione del guado per stimare la trasparenza. Il flusso deforma le onde dei passi e si attenua verso il lago. È un'approssimazione grafica.
- **Veduta 4**. Il terreno riceve ombre di contatto vicino ai piedi e alle zampe. Guarda i personaggi da entrambi i lati con la rotellina e il trascinamento. Con il renderer CPU rimangono i modelli, il vento, le nuove sagome e la vegetazione. Le pietre di riva e la resa completa di pigmenti, trasparenze e riflessi richiedono WebGL 2.

- **Vedute 5 e 7**. Con **5** inquadra il ponte di lato, con **7** procedi con **W**. [Garden.h](Garden.h) modella il fondo e il piano di camminata. [Bridge.h](Bridge.h) costruisce il ponte, il padiglione e le rocce. Il piano segue una parabola di 17 metri. Le spallette fermano il personaggio anche dal lato del fiume. Il passaggio a nuoto sotto l’arco e l’interno del padiglione restano esclusi.
- **Veduta 6**. Lascia il compagno in attesa con **Q** e avanza. Ripeti cambiando ruolo con **C**. Per isolare il movimento prodotto dai corpi la vista inizia senza vento. Riattivalo con **L**. Il fruscio da contatto si interrompe da fermi.

## Andatura e vegetazione

Il passo resta a 2,45 m/s. La corsa su terreno asciutto raggiunge 7,2 m/s guidando il viandante e 8,4 m/s guidando il cane. Il compagno automatico può raggiungere 8,65 m/s per recuperare terreno e 8,85 m/s su richiamo. In acqua restano i limiti di guado e nuoto. [Gait.h](Gait.h) usa la distanza effettiva per stabilire l’appoggio e la fase aerea. L’animazione aggiorna le pose agli stessi intervalli della simulazione, fino a 1/60 s per passo di integrazione. Le zampe passano dalla sequenza laterale alle diagonali del trotto e alle coppie sfasate del galoppo.

[Contact.h](Contact.h) indicizza i ciuffi in celle di due metri. Per ciascun corpo usa il percorso delle parti articolate tra la posa precedente e quella corrente. Ogni pianta ha due piani incrociati di orientamento fisso e 16 fasce per piano. La trasparenza delle pennellate esclude le zone vuote. La spinta locale dipende da penetrazione e velocità. Le radici restano ferme e un ritorno smorzato, più lento sulla vegetazione bagnata, riporta gli steli verso il vento corrente. La discretizzazione approssima gruppi di steli, senza simulare ogni foglia.

Sono disponibili 256 righe di molle attive o in recupero. Solo questi ciuffi vengono suddivisi per il disegno. WebGL riceve le deformazioni in una texture a virgola mobile, condivisa da vista, riflessi e ombre. Il percorso CPU semplifica la proiezione. In `readState` gli indici 71–72 misurano il fruscio, 73–74 le piante in contatto, 75–76 la transizione alla corsa e 77 il trotto del cane.

## Come controllare la GPU

Il gioco chiede un contesto WebGL 2 con preferenza per le prestazioni, poi riprova con la scelta standard se il browser non lo concede. La scelta effettiva del dispositivo spetta al browser. Nel menu **Esc**, accanto a modalità grafica e fotogrammi al secondo, compare il nome del renderer quando il browser lo espone. Il dato resta nella pagina. Alcuni driver software, come SwiftShader e llvmpipe, sono riconosciuti per nome. La sola dicitura WebGL 2 non garantisce l'uso di una GPU fisica.

Se leggi **CPU · WebAssembly**, controlla il motivo indicato nel menu. Per testare il percorso principale riapri la pagina senza `?renderer=cpu` in un browser con accelerazione grafica attiva. In caso di perdita del contesto, ricaricare riavvia l'intera partita.

### Misura ripetibile a 1920 × 1080

Da **Esc** scegli **Prova prestazioni · 1080p** o apri [la prova locale](http://127.0.0.1:8080/prova.html). Per confrontare due build usa la stessa macchina, browser, frequenza del monitor e alimentazione. Ferma gli altri carichi grafici. La prova parte automaticamente. Mantieni la scheda in primo piano e annota il nome del dispositivo, se visibile. Ripeti tre volte. Se il browser non offre WebGL 2, riduce la risoluzione, perde il contesto o nasconde la pagina, la prova si ferma.

In partita il limite WebGL sale da 1.980.000 a 2.073.600 pixel e la risoluzione resta adattiva. La prova usa sempre un buffer di 1920 × 1080, anche se la superficie visualizzata è più piccola. Esegue lo stesso modulo WASM e lo stesso renderer del gioco, senza audio, comandi e interfaccia di gioco. Il passo di simulazione è fisso a 1/60 s. La prova scarta 30 fotogrammi iniziali per scena e misura il tempo effettivo fra due chiamate a `requestAnimationFrame` per ogni fotogramma successivo.

| Scena | Fotogrammi misurati | Movimento e condizioni |
| --- | --- | --- |
| Guado al tramonto | 480 | Veduta 1, corsa lungo (0,8, −0,6), camera a 8,5 m, angoli −0,15 e −0,126 radianti |
| Pioggia nel bosco | 120 | Veduta 2, pioggia avviata sette secondi di simulazione prima del riscaldamento |
| Borgo di notte | 120 | Veduta 4, camera ferma vicino alle luci delle case |

Gli **FPS** corrispondono al numero di intervalli diviso per la loro durata complessiva in secondi. Il valore **Frame** è il 95° percentile degli intervalli. A 60 FPS il tempo disponibile è circa 16,67 ms. La frequenza del monitor e la pianificazione del browser condizionano anche questo dato. Confronta le singole scene, il p95 e il conteggio degli intervalli oltre 25 ms per individuare gli scatti che la media nasconde.

**CPU** comprende simulazione, geometria e invio dei comandi, incluse eventuali attese del driver. **GPU** usa `EXT_disjoint_timer_query_webgl2` con richieste asincrone ogni quattro fotogrammi, se supportate. I campioni mancanti rimangono vuoti e una discontinuità del timer invalida le letture GPU della prova. Evita di sommare le due colonne perché il lavoro può sovrapporsi.

**Scarica i dati** genera in locale `ValDiRame_1080p.json`. Include i campioni, il dispositivo segnalato dal browser, le statistiche per scena, il dettaglio del guado in quattro tratti da 120 fotogrammi e la memoria lineare WASM in byte. La memoria WASM esclude risorse grafiche, heap JavaScript e altri processi. Nessun dato di misura viene inviato in rete.

## Il San Bernardo

Con **G** o **Esplora** il cane sceglie punti asciutti ai lati del sentiero e si ferma ad annusare. Se ti allontani, recupera terreno. Premi di nuovo **G** per tenerlo al fianco. **E** interrompe sia l'esplorazione sia l'attesa e richiama il compagno. **Q** alterna attesa e seguito. **C** scambia i ruoli lasciando entrambi sul posto.

Il comando **P** o **Carezza** è disponibile quando guidi il viandante, entrambi avete i piedi fuori dall'acqua, la distanza è al massimo di 2,15 m e il passaggio è libero. Se il cane si sta scrollando, attendi che abbia finito. La visuale si avvicina al gesto e si riallarga da sola. Puoi interrompere la carezza muovendoti. Premi **B** per sentire il fischio, i passi, il cane che annusa e l'acqua che si scrolla di dosso.

## Struttura

- [ford.cpp](ford.cpp) usa [Ford.h](../Source/ValDiRame/Private/Ford.h) per il terreno, l'acqua, l'orologio e l'avanzamento a piccoli passi. Nel gioco web entrambi i protagonisti risolvono le collisioni prima di aggiornare l'andatura e generare onde. Unreal mantiene il movimento preesistente.
- [Trail.h](Trail.h) ricava cerchi per i tronchi e rettangoli per le case dalla stessa scena usata per il disegno. Quando la linea diretta è ostruita, A* cerca una deviazione su una griglia di 249 × 249 punti a un metro di distanza. Ogni scorciatoia e ogni spostamento vengono controllati lungo il segmento. I due centri restano ad almeno 94 cm. Gli ingombri semplificati consentono ancora contatti visivi di arti e accessori.
- [Companion.h](Companion.h) gestisce destinazioni, accelerazione, frenata e interazioni. Se conviene, il cane devia verso il guado vicino. In acqua profonda entrambi possono nuotare. Le pose di [Actors.h](Actors.h) dipendono da distanza percorsa, velocità, quota e stato. Le transizioni fra passo, corsa e nuoto sono graduali.
- In `step` i bit di valore 16 e 32 richiedono esplorazione e carezza. Gli indici 52–56 di `readState` espongono azione, esplorazione libera, disponibilità della carezza, numero di scrollate e ricerche A*. Gli indici 57–61 misurano il gesto di annusare, la carezza, il pelo bagnato e l'intensità del nuoto dei due protagonisti. Gli indici 62 e 63 indicano le velocità in m/s.
- [Raster.h](Raster.h) proietta le coordinate in metri sul piano immagine e verifica la visibilità di ogni pixel con un buffer di profondità. [Landscape.h](Landscape.h), [Actors.h](Actors.h) e [View.h](View.h) costruiscono il paesaggio e gli attori, calcolano luce e acqua e seguono il personaggio selezionato.
- [botany.js](../docs/botany.js) genera localmente le pennellate degli alberi e dei prati. [gioco.js](../docs/gioco.js) gestisce comandi, tempo, qualità adattiva, interfaccia e aggiornamento della tela HTML. [suoni.js](../docs/suoni.js) sintetizza l'ambiente in Web Audio dopo l'attivazione esplicita.
- [gpu.js](../docs/gpu.js) legge la griglia e la vegetazione una volta. Per ogni fotogramma WebAssembly aggiorna le pose e i triangoli mobili, i colori, la camera e la luce. Le funzioni `gpuFrame` e `frame` seguono la stessa simulazione. Il massimo di 65.536 vertici riguarda lo stream dinamico, separato da terreno, giardino e piante.
- [visibilita.js](../docs/visibilita.js) suddivide il terreno in blocchi da 25 m senza cambiare la triangolazione. Seleziona le piante per vista diretta, riflesso e ombra, conservando quelle che proiettano ombre da fuori campo. I gruppi invariati riutilizzano i dati già inviati.
- [luce.js](../docs/luce.js) contiene gli shader GLSL ES 3.00. La scena usa una mappa delle ombre da 1536 × 1536, una vista specchiata a metà risoluzione per asse, l'acqua con increspature e un passaggio finale per la grana e la luce nella foschia. La vegetazione combina tronchi geometrici, piani incrociati e pennellate istanziate. Le chiome e l'erba usano texture procedurali con trasparenza.
- In assenza di WebGL 2, se il contesto si perde o se la compilazione dei programmi fallisce, il renderer software scrive un buffer RGBA. Conserva movimento, vento, orologio, suoni e le sette vedute con ombre e riflessi semplificati. Ricaricando la pagina si ritenta WebGL 2. La versione web è indipendente dall'installazione di Unreal.

## Compilazione e verifiche

Con Zig 0.13.0 e Bash, dalla radice del progetto esegui

```bash
bash Web/build.sh
node Web/check.mjs
bash Tests/check.sh
```

Per indicare un'altra posizione dell'eseguibile usa `ZIG=/percorso/zig bash Web/build.sh`. Il primo comando rigenera `docs/ford.wasm` per wasm32-wasi in modalità reactor, con zero importazioni esterne. Includi il modulo aggiornato insieme alle modifiche C++. Con Node 24, il test verifica simulazione, fotogrammi, dimensioni, dati delle istanze e ripetibilità dei triangoli dopo un cambio di ruolo. Non compila gli shader. Per validare WebGL 2 su un PC, controlla il nome del renderer in pausa, percorri le sette viste, ripeti il guado con C e verifica le transizioni fra le ore con H. Ripeti con `?renderer=cpu`. La prova in browser serve anche per texture, comandi, controlli touch e audio.

[TrailTests.cpp](../Tests/TrailTests.cpp) verifica il contatto con pareti e tronchi, lo scorrimento, le deviazioni, una zona chiusa, la scelta del guado e i passi bloccati. [companion.mjs](companion.mjs) viene eseguito da `node Web/check.mjs` sul modulo distribuito. Prova anche 240 richiami in tre zone con entrambi i ruoli, controllando a 60 Hz gli spostamenti, le distanze e la posizione rispetto agli ostacoli. Per ripetere a mano una prova, premi **4**, lascia il compagno in attesa con **Q**, gira intorno a una casa, fermati e richiamalo con **E**. Ripeti dopo **C**.

[weather.mjs](weather.mjs), eseguito da `node Web/check.mjs`, verifica le transizioni a 30 e 120 Hz, il ciclo automatico, il ripristino, il ritardo fra rive nei due versi, il riparo della prima casa e le onde prodotte camminando in aria calma.

[performance.mjs](performance.mjs) controlla i limiti di risoluzione, la copertura della griglia, le proiezioni dirette e riflesse, le piante visibili e le ombre da fuori campo. Prova anche il calcolo degli intervalli e simula timer GPU assenti, in ritardo o invalidati. La misura su hardware richiede [prova.html](../docs/prova.html).

[riva.mjs](riva.mjs) ricostruisce le due sponde, controlla il disegno delle pietre in 40 viste dirette e specchiate e ripete una traversata con rotazione della camera, vento inverso e pioggia. Verifica coordinate finite, ripetibilità e limite dello stream dinamico anche passando dalla vista verticale alla risoluzione Full HD.

[vegetazione.mjs](vegetazione.mjs) misura la velocità, le quote del ponte, la distanza laterale a tre frequenze, il richiamo sull’altra sponda e la corsa contro i parapetti. Una sagoma trasparente e una opaca permettono di provare separatamente il filtro di copertura, il contatto parziale, i punti fuori traiettoria, il ritorno a riposo e l’azzeramento dei dati.

## Distribuzione

Per servire il gioco da un sottopercorso, conserva la struttura completa della cartella `docs`, compreso il file binario. Il server deve restituire il file WASM senza sostituirlo con una pagina HTML. Il gioco è per un giocatore, senza account interni o salvataggi su server. Ricaricando la pagina si torna al guado.
