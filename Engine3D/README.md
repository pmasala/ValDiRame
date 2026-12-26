# Engine3D · 0.86

Biblioteca C++17, JavaScript e GLSL per applicazioni web 3D. Le tre estensioni si possono provare separatamente dall'applicazione ospite.

| Versione | Funzioni |
|---|---|
| [Motion 0.86](motion/) | Contatti, movimento secondario, espressioni, pelle e fibre, filtro direzionale e camera predittiva |
| [Studio 0.76](studio/) | Posa, superfici, stabilità e composizione |
| [Next 0.66](next/) | Rig, materiali, geometria e trasferimenti |

## Compilazione da sorgente

Dalla radice del repository eseguire `bash Engine3D/verify.sh` con Bash, un compilatore C++17, Python 3, Node 24, GNU coreutils e Zig 0.13.0 nel PATH. Il comando esegue le prove di isolamento e ricostruisce i tre moduli WebAssembly prima dei test. I file .wasm sono prodotti locali della compilazione. In seguito si può ripetere la sola prova di Motion con `bash Engine3D/motion/check.sh`.

Le estensioni sperimentali sono disponibili come librerie. La loro pubblicazione lascia invariata la versione giocabile sul ramo principale.

---

# 0.54 · Ricostruzione dei dettagli

Il filtro finale in [history.js](web/history.js) usa il colore al centro, quattro vicini sugli assi, quattro diagonali e quattro diagonali più distanti. Applica la correzione di luminanza entro i limiti cromatici locali e non la reinserisce nello storico. Il chiamante imposta motionGain fra zero e uno. La riproiezione usa solo le matrici della camera. La stima del movimento dei personaggi resta nell'adattatore del gioco.

---

# 0.53 · Risposta dei materiali e campionamento

[surface.js](web/surface.js) aggiunge una funzione di riflessione dielettrica con rugosità limitata e una perturbazione locale della normale. È un'approssimazione su colori già convertiti per lo schermo. [history.js](web/history.js) campiona quattro diagonali nella presentazione e riduce la correzione sui bordi continui. La storia rimane separata dall'immagine così filtrata. Il chiamante imposta il campionatore sul colore alla stessa risoluzione e con bordo bloccato. La generazione delle piante, la selezione degli attori e le pose restano nel gioco.

---

# 0.52 · Trasporto diffuso e storia temporale

[radiance.js](web/radiance.js) espone funzioni GLSL indipendenti per stabilizzare la proiezione solare, filtrare mappe di profondità e stimare un rimbalzo della luce. La vista usa assi ortonormali, proiezione prospettica e metri. [history.js](web/history.js) conserva una copia della base precedente e scarta la storia dopo uno stacco o durante la sospensione. Il canale alfa conserva log2(1 + profondità) / 10. I colori sono già passati dalla curva di risposta. Il passaggio di presentazione restituisce alfa uno.

Il chiamante crea due framebuffer di solo colore con device.framebuffer(width,height,false,restore,true), alterna lettura e scrittura e li libera all'uscita e al ridimensionamento. Il passaggio finale riusa le unità della riflessione e delle piante quando la scena è completa. La regia specifica e le maschere di reattività appartengono all'adattatore del gioco.

---

# Engine3D · Ottica e mezzi partecipanti

[optics.js](web/optics.js) calcola il piano di fuoco assiale e fornisce funzioni GLSL per profondità, sfocatura, occlusione locale e risposta tonale. Richiede sceneColour e sceneDepth dall'adattatore. [medium.js](web/medium.js) fornisce trasmissione per canale, riflessione radente e risposta speculare. Tutte le distanze sono espresse in metri. I colori sono quelli del target a otto bit e la media ottica approssima la linearizzazione con gamma 2. La distribuzione della 0.51 è dist/luce.

---

# Engine3D · modulo autonomo

Il codice che gestisce geometria, rendering di base, movimento e camera vive qui. Il gioco costruisce una scena e chiama le API del motore. Il motore ignora nomi, ambientazione, eventi di trama, file e interfaccia. Ogni vista possiede il proprio stato. Il modulo non richiede un account, una GPU, il gioco o un SDK esterno per il test autonomo.

## Prova minima

Copia la sola cartella Engine3D. Con C++17, Bash, Node 24 e Python 3 esegui `bash check.sh`. Lo script compila ciascuna intestazione e un programma di esempio in una directory temporanea, esegue i moduli ES senza DOM e verifica che le dipendenze vietate siano respinte. Gli esempi eseguibili sono [smoke.cpp](tests/smoke.cpp) e [smoke.mjs](tests/smoke.mjs).

## Confini e contratti

| API pubblica | Responsabilità del motore | Responsabilità del chiamante |
| --- | --- | --- |
| [Geometry.h](include/engine3d/Geometry.h) | Vettori, colori, proiezione, visibilità, trasformazioni | Spazio destrorso in metri, angoli in radianti, focale in pixel. A orientamento nullo si guarda lungo +X, destra +Y, alto +Z. |
| [Raster.h](include/engine3d/Raster.h) | Rasterizzazione, profondità reciproca, scrittura limitata di vertici e indici | Fornire memoria, dimensioni, copertura e funzione di ombreggiatura. Il rifiuto di un frammento conserva entrambi i buffer. |
| [Chase.h](include/engine3d/Chase.h) | Distanza, anticipazione, occultamento, continuità del lato e riaggancio | Un oggetto Chase per vista. A ogni passo fornire nuova posa desiderata, Tracking, ingombri validi per la chiamata e politica di collisione. Il risultato modifica occhio, angoli e focale. |
| [Turn.h](include/engine3d/Turn.h) | Inerzia, arco e verso della svolta | Fornire un punto 2D con x, y, length(), somma e prodotto per scalare. L'appoggio e la posa restano nel rig. |
| [device.js](web/device.js), [display.js](web/display.js) | Programmi, uniformi, buffer, superfici, selezione del contesto, risoluzione | Iniettare canvas o contesto WebGL 2, sorgenti shader, unità texture e dati. Il proprietario chiama dispose sulle superfici dismesse. |
| [visibility.js](web/visibility.js), [occlusion.js](web/occlusion.js) | Frustum, griglie, occultamento conservativo | Fornire geometria, passaggi opachi, coordinate e dimensioni. |
| [orbit.js](web/orbit.js), [follow.js](web/follow.js) | Orbita, inseguimento, anticipo del percorso | Trasmettere gesti già interpretati, preferenze, destinazione e orologio. |
| [quality.js](web/quality.js), [metrics.js](web/metrics.js) | Transizioni, budget e misure dei tempi | Decidere la qualità dei singoli asset, raccogliere e presentare i campioni. |

Per un mondo vuoto usare OpenSpace. Un ambiente con ostacoli fornisce collect, columns, elevation e solid. Le funzioni steer, exit e limit consentono di gestire passaggi speciali. Il chiamante rispetta la capacità comunicata da collect. Un nuovo incontro, edificio o animale va descritto nell'adattatore del gioco. Una primitiva riusabile richiede un caso sintetico qui.

## Integrazione nel repository

Il codice C++ si include con `-IEngine3D/include` e `#include <engine3d/Chase.h>`. I moduli web sono importabili singolarmente. Le intestazioni sono compilate nello stesso WASM del gioco per conservare le chiamate dirette e il layout dei dati. La separazione è a livello di sorgenti e dipendenze. Non esiste un secondo processo e non occorre caricare un secondo modulo WASM.

Da game eseguire `bash Web/build.sh`, poi `bash Web/candidato.sh`. La cartella docs/engine3d è una copia generata di web. Qualunque modifica va fatta in Engine3D. Lo script Web/engine.sh --check confronta i moduli e l'impronta di motore, script di compilazione e binario registrata in Web/engine.lock.json. Una rinomina richiede di rimuovere esplicitamente le copie obsolete. Il controllo segnala file extra e non elimina modifiche locali.

I materiali della valle, gli shader artistici, i passaggi di disegno, i modelli, gli elementi interattivi e la composizione narrativa restano al livello superiore. L'adattatore GPU è docs/gpu.js. Web/Raster.h gestisce materiali software e memoria. Web/Camera.h descrive gli ostacoli. Web/Turn.h conserva le zampe. Il collegamento fra stato di gioco e WebAssembly rimane in Web/ford.cpp. Nessun componente del motore dipende da Unreal.
