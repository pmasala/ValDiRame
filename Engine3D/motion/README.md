# Engine3D Motion 0.86.0

Estensione sperimentale indipendente per C++17 e WebAssembly. Le unità sono metri, secondi e radianti. L'asse verticale è Z. Il chiamante fornisce lo scheletro, le maschere del materiale, i tempi di contatto, le posizioni previste e la camera già risolta contro le collisioni. La libreria non esegue I/O di scena e non dipende da contenuti o da un'applicazione.

## Integrazione

In C++ includere Kinetics.h, PortraitFlow.h o Forecast.h mettendo include/engine3d nel percorso degli header. Conservare Secondary e Attention per attore e Forecast per vista. Avanzare una sola volta per campione, prima delle passate di ombra e riflesso. Azzerare gli stati su salto temporale o cambio di attore. Il campionamento delle funzioni di materiale e di trasferimento è puro.

Nel browser importare performer da web/motion.js e passargli il modulo WebAssembly compilato o i byte di web/motion.wasm. Il modulo non richiede import. Ogni istanza conserva uno stato separato. Tutti i metodi accettano array piatti, opzionalmente seguiti dal buffer Float32Array di uscita. In assenza del buffer viene restituita una copia. reset() azzera gli stati.

| Versione e funzione | Ingresso | Risultato |
|---|---|---|
| 77 swing | fase normalizzata, tempo, decollo, atterraggio, corsa, alzata | avanzamento normalizzato, distanza verticale, angolo della punta |
| 77 settle | peso di riposo, tempo, decollo, atterraggio programmato | peso attenuato negli ultimi 135 ms dei passi lunghi. Usare solo durante il volo, con un contatto futuro valido |
| 78 ground | gradiente locale XYZ, pressione, rotazione, dx, dy, peso, limite | quota additiva. Il piano viene espresso negli assi della suola |
| 79 chain | quota anteriore e posteriore, angolo, dt, taglio 0 o 1 | quote filtrate e tre correzioni di collo e appendici |
| 80 attend(id, dati) | direzione, elevazione, urgenza 0–1, dt. Cambiare ID solo al nuovo stimolo | rotazioni orizzontale e verticale degli occhi, testa, inclinazione, spalle, sopracciglio e palpebra |
| 81 portrait | RGB, coordinate locali normalizzate x e y, guancia, cavità, raccordo, protezione del dettaglio, prodotti scalari con luce, alto e vista | RGB della pelle |
| 82 cornea | RGB, disco u e v, incidenza, apertura, riflesso | RGB dell'iride |
| 83 strand | RGB, assi longitudinale e trasversale, periodo proiettato in pixel, acqua, incidenza, vista, semivettore, alto | RGB della ciocca. pendulum in C++ regola le punte |
| 84 coat | centro XYZ, semilarghezza XYZ, tangente XYZ, normale XYZ, u, fase, acqua, canale di scolo, pixel, ampiezza | centro e semilarghezza aggiornati, fattori di bordo e luce |
| 85 resolveGLSL | incorporare dopo colourAt(uv) e depthAt(uv) in metri. Inviare focusMotion con focusParams(distanza, isolato, giorno, qualità) | paintMotion(colore, uv, passo pixel, profondità, piano focale, peso soggetto). Con qualità ≤ 0,45 salta il filtro direzionale |
| 86 compose(dati, manuale) | occhio XYZ, yaw, pitch, focale in pixel, larghezza, altezza, dt, due volumi di sei numeri ciascuno, margini sinistra, destra, alto, basso. Aggiungere fino a 14 volumi futuri seguiti ciascuno da tempo relativo | occhio invariato, yaw, pitch, focale. Ogni volume contiene centro XYZ e semiassi XYZ |

Per il colore usare cifre normalizzate nello spazio di visualizzazione, eseguire la compressione delle alte luci a valle. Le funzioni non sostituiscono il tracciamento di ogni ciocca o un sistema di illuminazione fisica. La camera agisce sul campo e sull'orientamento, il controllo dei solidi rimane al chiamante. Il limite di variazione della focale cede se si sta perdendo il soggetto.

## Verifica e ricostruzione

Eseguire bash check.sh in una directory estratta con C++17 e Node 24. Per rigenerare il modulo eseguire bash bridge/build.sh con Zig 0.13 nel PATH. Il controllo della libreria include due istanze WASM indipendenti. La compilazione di resolveGLSL e la convalida visiva richiedono il renderer ospite. Il kit non contiene asset, catture o percorsi del banco di prova.
