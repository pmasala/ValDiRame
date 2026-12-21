# Val di Rame nel browser

I file in [docs](../docs/) costituiscono l'intero gioco web. Sono autosufficienti e non scaricano asset, librerie o font da servizi esterni.

## Esecuzione

Servi la cartella `docs` su HTTP o HTTPS. Per una prova locale su Windows, dalla radice del progetto usa `py -m http.server 8080 --bind 127.0.0.1 --directory docs`. Su Linux e macOS sostituisci `py` con `python3`. Apri [la pagina locale](http://127.0.0.1:8080/). Aprendo il file HTML con un doppio clic, il browser potrebbe bloccare il caricamento del modulo WebAssembly.

## Quattro vedute ripetibili

Apri la pausa o usa i tasti numerici della fila superiore. La destinazione riavvia la simulazione, compresi ruolo, attesa, tempo, onde e direzione della camera. Puoi muoverti subito dopo il salto.

| Tasto | Vista | Ora iniziale | Cosa osservare |
| --- | --- | --- | --- |
| 1 | Riva al tramonto | 17:27 | Luce nella gola, riflesso del sole e ombre lunghe |
| 2 | Bosco | 08:39 | Sottobosco, profondità e luce fra i rami |
| 3 | Guado | 15:48 | Onde attorno ai due corpi e riflessi in movimento |
| 4 | Borgo di notte | 21:24 | Finestre, strada e silhouette |

Il parametro `?vista=3` apre direttamente il guado. Per confrontare il percorso software usa `?vista=3&renderer=cpu`. In pausa leggi la modalità, la risoluzione interna e gli fps stimati dopo il primo intervallo di misura. La risoluzione varia in funzione dei tempi dei fotogrammi. La velocità di rendering non modifica il periodo nominale del giorno, pari a un'ora reale.

## Il San Bernardo

Con **G** o **Esplora** il cane sceglie punti asciutti ai lati del sentiero e si ferma ad annusare. Se ti allontani, recupera terreno. Premi di nuovo **G** per tenerlo al fianco. **E** interrompe sia l'esplorazione sia l'attesa e richiama il compagno. **Q** alterna attesa e seguito. **C** scambia i ruoli lasciando entrambi sul posto.

Il comando **P** o **Carezza** è disponibile quando guidi il viandante, entrambi avete i piedi fuori dall'acqua, la distanza è al massimo di 2,15 m e il passaggio è libero. Se il cane si sta scrollando, attendi che abbia finito. La visuale si avvicina al gesto e si riallarga da sola. Puoi interrompere la carezza muovendoti. Premi **B** per sentire il fischio, i passi, il cane che annusa e l'acqua che si scrolla di dosso.

## Struttura

- [ford.cpp](ford.cpp) usa [Ford.h](../Source/ValDiRame/Private/Ford.h) per il terreno, l'acqua, l'orologio e l'avanzamento a piccoli passi. Nel gioco web entrambi i protagonisti risolvono le collisioni prima di aggiornare l'andatura e generare onde. Unreal mantiene il movimento preesistente.
- [Trail.h](Trail.h) ricava cerchi per i tronchi e rettangoli per le case dalla stessa scena usata per il disegno. Quando la linea diretta è ostruita, A* cerca una deviazione su una griglia di 249 × 249 punti a un metro di distanza. Ogni scorciatoia e ogni spostamento vengono controllati lungo il segmento. I due centri restano ad almeno 94 cm. Gli ingombri semplificati consentono ancora contatti visivi di arti e accessori.
- [Companion.h](Companion.h) gestisce destinazioni, accelerazione, frenata e interazioni. Se conviene, il cane devia verso il guado vicino. In acqua profonda entrambi possono nuotare. Le pose di [Actors.h](Actors.h) dipendono da distanza percorsa, velocità, quota e stato. Le transizioni fra passo, corsa e nuoto sono graduali.
- In `step` i bit di valore 16 e 32 richiedono esplorazione e carezza. Gli indici 52–56 di `readState` espongono azione, esplorazione libera, disponibilità della carezza, numero di scrollate e ricerche A*. Gli indici 57–61 misurano il gesto di annusare, la carezza, il pelo bagnato e l'intensità del nuoto dei due protagonisti. Gli ultimi due, 62 e 63, indicano le velocità in m/s.
- [Raster.h](Raster.h) proietta le coordinate in metri sul piano immagine e verifica la visibilità di ogni pixel con un buffer di profondità. [Landscape.h](Landscape.h), [Actors.h](Actors.h) e [View.h](View.h) costruiscono il paesaggio e gli attori, calcolano luce e acqua e seguono il personaggio selezionato.
- [botany.js](../docs/botany.js) genera localmente le pennellate degli alberi e dei prati. [gioco.js](../docs/gioco.js) gestisce comandi, tempo, qualità adattiva, interfaccia e aggiornamento della tela HTML. [suoni.js](../docs/suoni.js) sintetizza l'ambiente in Web Audio dopo l'attivazione esplicita.
- [gpu.js](../docs/gpu.js) legge la griglia e la vegetazione una volta. Per ogni fotogramma WebAssembly aggiorna le pose e i triangoli mobili, i colori, la camera e la luce. Le funzioni `gpuFrame` e `frame` seguono la stessa simulazione. Il massimo di 65.536 vertici riguarda lo stream dinamico, separato da terreno e piante.
- [luce.js](../docs/luce.js) contiene gli shader GLSL ES 3.00. La scena usa una mappa delle ombre da 1536 × 1536, una vista specchiata a metà risoluzione per asse, l'acqua con increspature e un passaggio finale per la grana e la luce nella foschia. La vegetazione combina tronchi geometrici, piani incrociati e pennellate istanziate. Le chiome e l'erba usano texture procedurali con trasparenza.
- In assenza di WebGL 2, se il contesto si perde o se la compilazione dei programmi fallisce, il renderer software scrive un buffer RGBA. Conserva movimento, vento, orologio, suoni e le quattro vedute con ombre e riflessi semplificati. Ricaricando la pagina si ritenta WebGL 2. La versione web è indipendente dall'installazione di Unreal.

## Compilazione e verifiche

Con Zig 0.13.0 e Bash, dalla radice del progetto esegui

```bash
bash Web/build.sh
node Web/check.mjs
bash Tests/check.sh
```

Per indicare un'altra posizione dell'eseguibile usa `ZIG=/percorso/zig bash Web/build.sh`. Il primo comando rigenera `docs/ford.wasm` per wasm32-wasi in modalità reactor, con zero importazioni esterne. Includi il modulo aggiornato insieme alle modifiche C++. Con Node 24, il test verifica simulazione, fotogrammi, dimensioni, dati delle istanze e ripetibilità dei triangoli dopo un cambio di ruolo. Non compila gli shader. Per validare WebGL 2 su un PC, controlla il nome del renderer in pausa, percorri le quattro viste, ripeti il guado con C e verifica le transizioni fra le ore con H. Ripeti con `?renderer=cpu`. La prova in browser serve anche per texture, comandi, controlli touch e audio.

[TrailTests.cpp](../Tests/TrailTests.cpp) verifica il contatto con pareti e tronchi, lo scorrimento, le deviazioni, una zona chiusa, la scelta del guado e i passi bloccati. [companion.mjs](companion.mjs) viene eseguito da `node Web/check.mjs` sul modulo distribuito. Prova anche 240 richiami in tre zone con entrambi i ruoli, controllando a 60 Hz gli spostamenti, le distanze e la posizione rispetto agli ostacoli. Per ripetere a mano una prova, premi **4**, lascia il compagno in attesa con **Q**, gira intorno a una casa, fermati e richiamalo con **E**. Ripeti dopo **C**.

## Distribuzione

Per servire il gioco da un sottopercorso, conserva la struttura completa della cartella `docs`, compreso il file binario. Il server deve restituire il file WASM senza sostituirlo con una pagina HTML. Il gioco è per un giocatore, senza account interni o salvataggi su server. Ricaricando la pagina si torna al guado.
