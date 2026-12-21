# Val di Rame · versione web 0.2

L'area del guado resta di 250 × 250 metri. Il browser preferisce WebGL 2 e passa alla rasterizzazione software se necessario. I tasti 1–4 o la pausa ripristinano quattro punti di partenza. La [guida web](Web/README.md) descrive i due percorsi. Tutte le nuove superfici, le geometrie e le pennellate sono procedurali. Il riferimento visivo resta fuori dalla distribuzione.

## Controlli del 21 dicembre 2026

- Rigenerato `docs/ford.wasm` con Zig 0.13.0. Superati i test di `bash Tests/check.sh`, `node Web/check.mjs` e la verifica sintattica dei moduli JavaScript. Il test di 144 posizioni della camera su quattro scenari ha osservato un massimo di 56.811 vertici su 65.536. Per ciascuna veduta il ripristino riproduce gli stessi triangoli dopo spostamento e cambio di ruolo.
- Nel browser di anteprima senza WebGL 2 sono stati provati comandi da tastiera, accesso alle vedute dal menu, mappa, attivazione audio, pausa e cambio personaggio. Non è stato eseguito un test fisico su telefono o su PC con GPU.
- Il codice grafico di `gpu.js` e gli shader di `luce.js` sono stati eseguiti separatamente con un adattatore di test per OpenGL ES 3 su Mesa llvmpipe. Ispezionati fotogrammi delle quattro vedute, anche in verticale e in orizzontale. Questo controllo software non copre il driver WebGL del dispositivo.
- Tre catture a 1280 × 720 mostrano la stessa riva alle 06:27, 17:27 e 22:00. La sequenza di 12 secondi contiene 288 fotogrammi del gioco a passo fisso, con attraversamento guidato da input riproducibili. L'audio stereo è generato con lo stesso modulo Web Audio in un contesto offline, con guadagno di esportazione di 11 dB. La cadenza del video non misura le prestazioni del browser.

| Prova | Evidenza | Controllo aperto |
| --- | --- | --- |
| 01 · Riva | Riflessi planari, ombre direzionali, luce nella foschia e quattro viste ispezionate | Stabilità dei bordi in movimento su GPU fisica |
| 02 · Raffica | Oscillazione delle piante e piegamento al passaggio dei due corpi | Inversione del vento e riparo dietro muri |
| 03 · Guado | Test di attraversamento, onde e galleggiamento differenziato superati. Video dei due protagonisti dalla riva al prato opposto | Movimenti del nuoto e contatto con il terreno |
| 04 · Compagno | Scambio, attesa e richiamo superati | Percorso fra ostacoli e passerella |
| 05 · Fauna | Pesci distribuiti lungo la corrente, uccelli e cervi presenti | Risposte al rumore e ritorno alla calma |
| 06 · Notte e ascolto | Ciclo e cambio giorno verificati. Controllate le finestre illuminate e la presenza di audio stereo nel video | Ascolto in cuffia e transizioni fra zone |
| 07 · Mappa | Mappa e salti ripetibili verificati | I due itinerari completi e i rilievi percorribili mancano |
| 08 · Prestazioni | Misure software sotto riportate | Prova a 1080p su hardware identificato |

## Tempi software

Tre traversate da 240 passi a 30 Hz per risoluzione su Linux, AMD EPYC 9V74, Node 24.24 e WebAssembly con vegetazione inizializzata. Dalla veduta 1, direzione (0,8, −0,6), corsa, camera fissa rispetto al viandante. Sono cronometrati `step` e `frame`, esclusi caricamento, audio e presentazione nel browser. Memoria lineare del modulo di 48.431.104 byte. Nella parte centrale, fra i passi 81 e 160, il p95 a 720p è risultato di 51,0–51,4 ms nelle tre prove.

| Risoluzione | Intervallo delle mediane | Intervallo dei percentili 95 |
| --- | --- | --- |
| 960 × 540 | 24,9–25,3 ms | 29,1–30,7 ms |
| 1280 × 720 | 40,1–41,4 ms | 46,4–49,7 ms |

Nel browser remoto il pannello ha indicato circa 2 fps in modalità software a 961 × 660, con 33 ms medi di lavoro fra inizio e fine dell'aggiornamento. Questa misura dipende anche dalla cadenza dei callback del browser. Il rendering software ora adatta la risoluzione al tempo di lavoro effettivo. Il prossimo controllo consiste nel ripetere la traversata in un browser con WebGL 2 attivo, confrontando tempi, ombre, riflessi e fluidità con la modalità software. Poi viene la navigazione del compagno fra case e alberi.

## Storico della versione web 0.1
Il guado, la radura, il bosco, un primo borgo e il lago sono esplorabili nella [build web](docs/). I due protagonisti condividono la simulazione C++ con Unreal. Il rendering, gli animali, la vegetazione dipinta, i controlli touch, la mappa e i suoni sintetizzati nel browser appartengono alla versione web.

| Verifica | Esito |
| --- | --- |
| Avvio browser | Il primo fotogramma compare in un browser senza WebGL 2 |
| Movimento e guado | Movimento, increspature e cambio personaggio osservati nel browser. Il test Node conferma che entrambi raggiungono l'altra riva |
| Mappa e tempo | Verificati mappa, pausa, alba, tramonto e notte. I due indicatori sono distanziati quando i personaggi sono vicini |
| Schermi | Prova di layout in finestre 390 × 844 e 844 × 390. Verificati il controllo virtuale e il pulsante del cane in verticale. Nessuna prova fisica su iPhone |
| WebAssembly | Test Node superati per le quattro ore del giorno a tre risoluzioni, rotazione della camera, ritorno dalla pausa del compagno e richiamo |
| Audio | Verificata l'attivazione del comando. La qualità d'ascolto e il bilanciamento stereo restano da valutare |

Il prototipo è per un giocatore. La qualità varia con la CPU. Le montagne delimitano il panorama, le case non hanno interni, il compagno può attraversare ostacoli e la fauna ha comportamenti semplici. La camera può nascondere oggetti vicini. La simulazione di acqua e vento e il trattamento pittorico sono ancora in sviluppo. Il prossimo controllo web riguarda la navigazione del compagno nel borgo e tra i tronchi.

## Progetto Unreal e test C++

- Le 12 verifiche C++ della simulazione sono passate con GCC 14.2 su Linux. Includono guado, attesa, richiamo, controllo del cane, galleggiamento differenziato, scadenza delle onde, passo a 30 e 120 Hz, ciclo giornaliero e limiti.
- Il test geometrico ha verificato 176.982 triangoli statici e 200 aggiornamenti delle geometrie mobili. Controlla superfici mancanti, valori non finiti, facce degeneri e presenza delle onde.
- L'inquadratura è stata ispezionata separatamente in Blender sulla geometria esportata dal C++. È una verifica delle proporzioni. Mancano ancora compilazione del modulo Unreal, avvio di una partita, verifica di luci, comandi, materiali e prestazioni sul PC di destinazione.

## Prima verifica da eseguire in Unreal

1. Compilare e avviare con `Tools/Play.ps1`. Annotare versione, esito ed eventuale primo errore nel log. Confermare che compaia `ValDiRame: ford scene initialized`.
2. Verificare che entrambe le sagome e la superficie dell'acqua siano visibili. Usare V e ruotare la visuale. Controllare le normali delle superfici, il colore dei materiali e le transizioni della camera.
3. Provare W+A, Q, E e C per attraversare il guado nei due sensi, anche con il cane. Tenere premuto T per osservare un ciclo e usare R per ripetere la prova.
4. Acquisire tre fotogrammi reali dalla stessa sponda e riportare i tempi CPU e GPU. Confrontare con le prove 01, 03, 04 e 06 della specifica.

## Limiti del prototipo Unreal

Il terreno è un campo di altezza con confini provvisori. Gli alberi non hanno collisioni e la camera può attraversarli. L'inseguitore procede in linea retta. Il galleggiamento limita la profondità e la velocità, le sagome non hanno ancora uno scheletro per il nuoto. Il vento muove un prato locale. L'acqua è opaca con una prima simulazione visiva di onde e scintillii. Le montagne sono volumi di studio.

Restano da sviluppare materiali pittorici, effetti d'acqua, animazioni, percorsi del compagno, fauna, paesaggio sonoro, villaggio, percorsi in quota, mappa completa e supporto gamepad. Nessuna delle otto prove artistiche e di gioco è ancora chiusa.
