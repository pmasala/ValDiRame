# Engine3D 0.66.0 · Moduli per il web

Estensione sperimentale per renderer WebGL 2 e runtime C++17. Le dieci funzioni sono indipendenti dalla scena. La camera, il rig, gli asset, il caricamento e lo stato della simulazione restano di chi usa la libreria. Le funzioni cromatiche sono modelli pittorici approssimati, con RGB in spazio di visualizzazione. La libreria serve per integrare queste funzioni in un motore esistente.

## Uso da JavaScript

Copia la cartella web su un server statico. Il codice chiamante decide come caricare il binario. Questa inizializzazione compila soltanto una volta.

```js
import {createEngine} from './web/engine.js'
const response = await fetch(new URL('./web/engine.wasm', import.meta.url))
if (!response.ok) throw Error(response.statusText)
const engine = createEngine(await WebAssembly.compile(await response.arrayBuffer()))
const input = Float32Array.of(.075,1,1, 0,.3,0,0,-1)
const weights = new Float32Array(12)
engine.batch('rig', input, weights)
console.log(weights[0], weights[1]) // occhi in movimento, testa ancora ferma
```

Un'istanza possiede il proprio spazio di lavoro. Si possono inviare più record contigui per chiamata. Il codice spezza automaticamente i blocchi sopra 2048 record. Riutilizzare un Float32Array separato come uscita evita di allocare il vettore dei risultati a ogni fotogramma. Gli ingressi devono essere finiti. Per ogni riga, i campi seguono esattamente questo ordine.

| batch | Struttura di un record di ingresso | Risultato per record |
|---|---|---|
| rig | secondi dall'evento, direzione −1…1, intensità, sorriso, ascolto, risata, chiusura, lato −1…1 | occhi, testa, inclinazione, battito, allerta, rilassamento, sorriso, ascolto, risata, chiusura, sopracciglio, guancia |
| ribbon | ascissa radice–punta 0…1, fase in radianti, riccio, bagnato, vento, coseno di vista | fattore larghezza, scarto laterale, rilievo, caduta, fattore luce |
| spring | valore, velocità, bersaglio, Δt in secondi, frequenza in Hz, smorzamento 0,05…1 | valore, velocità da riportare nel passo successivo |
| skin | RGB, luce, guancia, cavità, calore | RGB |
| hair | RGB, luce, tangente · semivettore, u, v, densità, bagnato | RGB |
| cornea | RGB, luce, x, y locali all'iride, apertura, intensità del riflesso | RGB |

RGB contiene tre componenti. Luce comprende quattro prodotti scalari della normale con direzione della sorgente, vista, semivettore e asse verticale. Normalizzare prima i vettori. Sorriso, ascolto, risata, apertura, allerta, umidità e maschere sono pesi 0…1. Consentire i valori RGB oltre l'unità prima della compressione tonale. Le deformazioni dei nastri sono frazioni di lunghezza, ogni spostamento va sommato alla posa di riposo già animata. A ogni nuovo stimolo ripartire dal tempo locale zero e raccordare le pose se lo stimolo precedente era ancora attivo. Applicare separatamente i due lati del viso. I coefficienti di orientamento vanno moltiplicati per i limiti angolari del rig.

## Uso nativo

Aggiungere include agli header del progetto. Ogni header si compila da solo. engine3d::portrait espone skin, hair e cornea. engine3d::acting espone orient, mix, Spring e follow, risposta libera a impulso per scorrere avanti e indietro sulla timeline. engine3d::fibres espone ribbon. La libreria non impone un asse verticale o una scala dell'oggetto.

## Invio a WebGL 2

- bands.js · gridAtlas(pitch, rows, tile, group). pitch conta i vertici di una riga, rows le righe di celle in una fascia. La larghezza in celle e rows devono essere divisibili per tile, a sua volta multiplo di group. Servono al massimo 65535 vertici inclusa la riga comune. Caricare indices una volta. locate(x,y) riceve gli indici riga e colonna allineati e restituisce band, base in vertici e start in indici. Spostare l'origine degli attributi di base × stride byte per fascia. Conservare il numero di riga globale per gli shader che usano gl_VertexID. Controllare le dimensioni del buffer vertici nel chiamante.
- diamonds.js · diamondField(pitch). Chiamare measure(altezze, origine) sul blocco da 26 × 26 campioni, poi write(indici, inizio, tolleranza, base). Riservare fino a 3750 elementi Uint16 o Uint32 per blocco. Il bordo mantiene la risoluzione di partenza. La tolleranza usa l'unità delle quote.
- bands.js · rangeQueue(gl, capacità, 2 oppure 4). push(inizio, fineEsclusa) in indici, flush prima di cambiare stato, VAO, fascia o passaggio. Le chiamate aggiuntive per fascia vanno profilate sulla GPU di destinazione.
- transfer.js · arrayRuns(gl, capacità). add(primoVertice, numeroVertici), flush. Triangoli consecutivi, con fallback quando WEBGL_multi_draw è assente.
- transfer.js · streamHead(gl, buffer, limiteInParole). upload(vista, paroleStabili) memorizza il prefisso confrontato bit a bit. La coda viene sempre inviata. Buffer dedicato già allocato, vista allineata a 4 byte. Chiamare reset dopo riallocazione o modifiche esterne, ricreare l'istanza dopo perdita del contesto.
- lens.js · inserire lensGLSL in uno shader di frammento GLSL ES 3 dopo aver definito float depthAt(vec2 uv) e vec3 colourAt(vec2 uv). Usare una texture di ingresso separata dal bersaglio, profondità lineare positiva e UV normalizzate. Passare opticalResolve(rgb, uv, 1.0 / risoluzione, profondità, distanzaFuoco, guadagno) prima dell'interfaccia. focalStrength(focalePx, altezzaPx, qualità) restituisce un guadagno 0…1. La qualità zero preserva il colore. Nei ritratti si possono eseguire dieci letture aggiuntive per colore e dieci per profondità sullo sfondo. Il filtro è spaziale e non sostituisce un antialiasing temporale.

## Riproduzione

Eseguire bash check.sh con C++17 e Node 20 o superiore. Per rigenerare il binario usare bash bridge/build.sh con Zig 0.13.0 e ripetere i test. Il kit non richiede pacchetti npm, asset o credenziali. Il test indipendente del filtro su GPU richiede un contesto GLES 3 e fa parte del banco di prova esterno. Componenti originali e adattamenti di codice interno. Nessun asset di terzi incluso.
