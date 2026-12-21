# Val di Rame nel browser

I file in [docs](../docs/) costituiscono l'intero gioco web. Sono autosufficienti e non scaricano asset, librerie o font da servizi esterni.

## Esecuzione

Servi la cartella `docs` su HTTP o HTTPS. Per una prova locale su Windows, dalla radice del progetto usa `py -m http.server 8080 --bind 127.0.0.1 --directory docs`. Su Linux e macOS sostituisci `py` con `python3`. Apri [la pagina locale](http://127.0.0.1:8080/). Aprendo il file HTML con un doppio clic, il browser potrebbe bloccare il caricamento del modulo WebAssembly.

## Struttura

- [ford.cpp](ford.cpp) usa direttamente [Ford.h](../Source/ValDiRame/Private/Ford.h) per il movimento dei due protagonisti, le onde generate dai passi, la quota dell'acqua e l'orologio. I vincoli per tronchi e case del mondo web si applicano al personaggio controllato.
- [Raster.h](Raster.h) proietta le coordinate in metri sul piano immagine e verifica la visibilità di ogni pixel con un buffer di profondità. [Landscape.h](Landscape.h), [Actors.h](Actors.h) e [View.h](View.h) costruiscono il paesaggio e gli attori, calcolano luce e acqua e seguono il personaggio selezionato.
- [botany.js](../docs/botany.js) genera localmente le pennellate degli alberi e dei prati. [gioco.js](../docs/gioco.js) gestisce comandi, tempo, qualità adattiva, interfaccia e aggiornamento della tela HTML. [suoni.js](../docs/suoni.js) sintetizza l'ambiente in Web Audio dopo l'attivazione esplicita.
- Il renderer software lavora sulla CPU e produce un buffer RGBA. Non richiede WebGL, un server con GPU o una copia di Unreal Engine. I due renderer hanno geometrie e materiali diversi.

## Compilazione e verifiche

Con Zig 0.13.0 e Bash, dalla radice del progetto esegui

```bash
bash Web/build.sh
node Web/check.mjs
bash Tests/check.sh
```

Per indicare un'altra posizione dell'eseguibile usa `ZIG=/percorso/zig bash Web/build.sh`. Il primo comando rigenera `docs/ford.wasm` per wasm32-wasi in modalità reactor, con zero importazioni esterne. Includi il modulo aggiornato insieme alle modifiche C++. Il test Node verifica simulazione, fotogrammi e dimensioni. La prova in browser serve anche per texture, comandi, controlli touch e audio.

## Distribuzione

Per servire il gioco da un sottopercorso, conserva la struttura completa della cartella `docs`, compreso il file binario. Il server deve restituire il file WASM senza sostituirlo con una pagina HTML. Il gioco è per un giocatore, senza account interni o salvataggi su server. Ricaricando la pagina si torna al guado.
