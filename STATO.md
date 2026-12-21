# Val di Rame · versione web 0.7

## Ponte degli aceri e andature · 21 dicembre 2026

La partenza resta sul guado. La veduta **5** mostra lo stagno, l’arco vermiglio e il padiglione sopra la sponda. Con **7** si parte all’imbocco del ponte, con **6** nel prato, al riparo dal vento. Il ponte usa 15.966 vertici statici insieme al giardino. La fotografia e il riferimento pittorico sono rimasti privati. La geometria, il colore, il movimento e l’audio sono generati dal gioco.

Su terreno asciutto il viandante e il San Bernardo controllati dal giocatore raggiungono rispettivamente 7,2 e 8,4 m/s, con un passo di 2,45 m/s per entrambi. Il movimento effettivo dopo le collisioni determina la fase dei piedi e delle zampe. Il compagno sceglie una traiettoria parallela quando c’è spazio. Al contatto con un ostacolo si percorre prima il tratto libero, poi si usa la parte residua dello spostamento per scorrere lungo il bordo.

La vegetazione usa due piani da 16 fasce per ciuffo. Il test di contatto tiene conto delle zone trasparenti, della quota, del vento e del movimento degli arti. La base resta ancorata. Il ritorno è più lento quando la pianta è bagnata. I tronchi restano rigidi. Il modello approssima gli ingombri di gambe, busto, zampe, petto e muso. Foglie singole, coda e lembi del mantello non hanno collisori individuali.

| Prova | Evidenza della 0.7 | Limite o controllo ancora aperto |
|---|---|---|
| 01 · Riva | Ispezionate le catture a 1920 × 1080 all’alba, al tramonto e di notte, il ponte, le chiome e i riflessi. Corretta una chioma del giardino che copriva la gola dalla veduta 1 | Ricontrollare la composizione su telefono in verticale |
| 02 · Raffica | Inversione e ripari superati. Con sagome opache di controllo, dopo 38 passi di simulazione, il viandante ha mosso solo una parte di 43 ciuffi lasciandone 21 vicini intatti. Per il cane i conteggi sono 60 e 11. Con sagome trasparenti nessuna deformazione. Verificati anche ritorno e silenzio da fermi | Con le vere pennellate, due ruoli e due velocità, picco di 170 righe attive su 256. In caso di saturazione si ignorano nuovi contatti fino al rilascio di una riga |
| 03 · Guado | Verificati andata e ritorno, nuoto, scie, uscita e scrollata in entrambi i ruoli | Da riascoltare le transizioni in cuffia |
| 04 · Compagno | 240 richiami riusciti, 85 deviazioni e 133.376 passi controllati. Sul ponte verificati attesa, richiamo asciutto, quota, parapetti e cambio di guida. Corretto il cane che tagliava la strada. Affiancamento verificato a 30, 60 e 120 Hz | I parapetti bloccano anche l’accesso dall’acqua sotto l’arco |
| 05 · Fauna | Pesci e fauna restano nella simulazione esistente | Da misurare fuga e ritorno alla calma di una specie per ambiente |
| 06 · Notte e ascolto | Controllati passaggio della mezzanotte, ciclo meteo, borgo e cattura notturna. Sintesi differente per legno ed erba | La verifica tecnica dell’audio non misura l’orientamento percepito |
| 07 · Mappa | Sette partenze ripetibili. Indicati ponte e posizione sulla mappa. In Chrome verificati menu, tasti 5–7, corsa e cambio di personaggio nel percorso CPU | Area di 250 × 250 m, padiglione esterno. Restano da chiudere i due anelli di esplorazione |
| 08 · Prestazioni | Prova completa a 1080p su driver software, 720 campioni e 90 di riscaldamento. Verificato il JSON versione 0.7 | Il traguardo dei 60 fps richiede ancora una prova su GPU fisica |

### Verifiche e misure

Rigenerato `docs/ford.wasm` con Zig 0.13.0. Superati i controlli sintattici JavaScript, `bash Tests/check.sh` e `node Web/check.mjs`, comprese le prove di [vegetazione e andature](Web/vegetazione.mjs). Picco di 46.617 vertici dinamici sulle sette vedute e di 49.053 su 65.536 ruotando la camera. Memoria lineare fissa di 52.166.656 byte. Unreal Editor non disponibile. La nuova scena e le andature riguardano il gioco web.

Chrome remoto non offriva WebGL 2. Gli shader del gioco sono stati eseguiti separatamente con OpenGL ES 3, Mesa llvmpipe LLVM 19.1.7 su CPU. La prova della pagina prestazioni, avviata tramite adattatore locale con sincronizzazione a ogni fotogramma, ha condiviso la macchina con la registrazione. Media di 2,8 fps, p95 complessivo di 583,0 ms. P95 di 455,4 ms al guado, 667,9 ms nel bosco con pioggia e 425,3 ms nel borgo. Timer hardware assente. I dati servono per controllare il percorso di disegno e la raccolta dei campioni. Non stimano la frequenza su un PC con accelerazione grafica.

Ripetuto il bosco piovoso senza registrazione concorrente, con lettura dei pixel dopo ogni disegno. Su 40 fotogrammi dopo 15 di riscaldamento, mediana di 282,6 ms e p95 di 449,7 ms. Il protocollo differisce dalla prova completa. Non si può attribuire lo scarto a un singolo intervento.

La registrazione di gioco dura 21 secondi. Mostra panorama, attraversamento al passo e di corsa, prato e guado. Le immagini provengono dal renderer in esecuzione. Il video è campionato a 30 fotogrammi al secondo di simulazione, con audio stereo sintetizzato a 48 kHz. Questa cadenza appartiene al filmato esportato.

**Prossimo intervento**. Ripetere la misura a 1080p su una GPU fisica, poi controllare l’appoggio di piedi e zampe riprendendo di lato la discesa dall’arco. Verificare anche la visibilità degli arti dietro il parapetto e il contatto in pendenza prima di ampliare il percorso.

## Storico della versione web 0.6

## Il guado in acquerello · 21 dicembre 2026

La partenza è rimasta sulla stessa sponda, alla stessa ora e con la stessa camera. Quattro profili distinti di roccia inquadrano il riflesso ramato. Gruppi di rami più aperti, ombre di contatto, pennellate sulle chiome, erbe e sassi interrompono le superfici uniformi. Il mantello ha pieghe con un ritardo crescente verso il bordo. Le ciocche del San Bernardo seguono il corpo, il vento e la bagnatura. Grafica e suoni sono generati dal progetto. Il riferimento pittorico rimane privato.

| Prova | Evidenza della 0.6 | Controllo aperto |
| --- | --- | --- |
| 01 · Riva | Confrontati 0.5 e 0.6 al tramonto, anche in scala di grigi e in miniatura. Ispezionati alba, notte, pioggia e vista opposta. Corretti una trama a strisce all'alba e un bordo verticale nella chioma sotto la pioggia | Controllare su dispositivo fisico le foglie di taglio e i cambi di distanza |
| 02 · Raffica | Inversione verificata fra le sponde e riparo alla prima casa. Filmato con due cambi di vento, mantello, sciarpa e pelo | Le pietre basse sono dettagli visivi senza riparo aerodinamico |
| 03 · Guado | Superati guado di andata e ritorno, nuoto e scrollata. Controllate le scie nel filmato. WebGL differenzia corrente, acqua bassa e lago | Verificare appoggi e scivolamento sulle rive ripide. La trasparenza dipende da una stima della profondità |
| 04 · Compagno | 240 richiami riusciti con entrambi i ruoli, 56 deviazioni, 128.868 passi, rientro massimo in 357 passi a 60 Hz | Mancano la passerella e la prova di richiamo fra le sue due estremità |
| 05 · Fauna | Nessuna modifica comportamentale. Catture al guado e nel bosco | Estendere la reazione all'avvicinamento e misurare il ritorno alla calma per ambiente |
| 06 · Notte e ascolto | Passaggio della mezzanotte verificato. Catture notturne alla riva e nel borgo. Audio stereo del gioco nel filmato | Valutare dal vivo la posizione delle campane e l'acustica sotto le chiome |
| 07 · Mappa | Quattro partenze e griglia di 62.500 celle. Controllati 99.735 vertici di pietre visibili in 40 proiezioni dirette e specchiate | L'area è ancora di 250 × 250 m. Cime e anelli escursionistici restano da realizzare |
| 08 · Prestazioni | Controllati risoluzione e geometria. La prova a 1080p distingue la 0.6 anche nel JSON | Il traguardo dei 60 FPS resta da misurare su GPU fisica |

### Costi grafici a 1920 × 1080

Linux, Intel Xeon Platinum 8573C, Node 24.24 e Mesa llvmpipe su CPU. Stesso itinerario della 0.5, veduta 1 e 480 passi di corsa verso (0,8, −0,6), camera a 8,5 m e angoli −0,15 e −0,126. Memoria lineare WASM di 50.135.040 byte. Il banco di prova locale alterna le versioni e ripristina le texture di ciascuna prima di misurare.

| Misura sul guado | 0.5 | 0.6 |
| --- | ---: | ---: |
| Simulazione e geometria WASM, mediana | 0,332 ms | 0,362 ms |
| Simulazione e geometria WASM, p95 | 0,839 ms | 0,933 ms |
| Vertici inviati per fotogramma, media con indici e istanze | 382.576 | 404.835 |
| Dati dinamici per fotogramma, byte medi | 1.154.482 | 1.220.768 |
| Chiamate di disegno per fotogramma, media | 32 | 36 |
| Disegno OpenGL ES 3 su CPU, mediana | 146,8 ms | 152,6 ms |
| Disegno OpenGL ES 3 su CPU, p95 | 184,9 ms | 210,9 ms |

La misura WASM include solo `step` e `gpuFrame` per tre traversate. Il disegno include la preparazione della geometria e termina con una sincronizzazione per fotogramma, in 40 coppie campionate ogni 12 passi. Il tratto con la media più alta in questa prova è il primo quarto, da 163,2 a 170,0 ms. I dettagli aggiuntivi della 0.6 costano il 5,8% di vertici in più e circa il 4% sul tempo mediano di disegno. Il p95 cresce del 14%. Si tratta di una prova su CPU condivisa, soggetta alla variabilità del carico. Non consente di dedurre la frequenza su GPU.

### Verifiche e prossimo intervento

Ricompilato con Zig 0.13.0. Superati i controlli sintattici JavaScript, `bash Tests/check.sh` (12 prove di simulazione, 7 di navigazione, 176.982 triangoli e 200 aggiornamenti) e `node Web/check.mjs`. Picco di 46.581 vertici dinamici su 65.536 nel test di rotazione originale e 49.167 nel nuovo test di attraversamento con vento inverso, pioggia e rotazione in formato verticale e orizzontale. Due esecuzioni hanno prodotto la stessa geometria finale.

Il browser remoto ha avviato il gioco in modalità CPU. Verificati cambio di personaggio, pausa, collegamento alla prova 0.6 e avviso di WebGL 2 non disponibile. La parte grafica WebGL è stata eseguita separatamente con il modulo WASM e gli shader del progetto tramite adattatore OpenGL ES 3 su CPU. Unreal non era disponibile e non è stato modificato.

La prova automatica ha completato 720 fotogrammi a 1920 × 1080 e 90 di riscaldamento. Sono stati controllati i campioni nel JSON, i quattro tratti del guado, il numero di fotogrammi per scena e il campo GPU vuoto in assenza del timer. La sequenza completa includeva un altro rendering in parallelo e serve qui a verificare il funzionamento del rapporto. Per il confronto dei tempi è stata usata la prova separata a coppie.

Le catture della stessa riva all'alba, al tramonto e di notte e il filmato di 17 secondi provengono dal motore di gioco. Il filmato è una ripresa offline a 24 fotogrammi al secondo, con audio del progetto tramite Web Audio a 48 kHz, guadagno di esportazione di 9 dB e dissolvenza finale. La cadenza del filmato non misura gli FPS in gioco.

**Prossima prova**. Sul PC di riferimento, ripetere tre volte la [misura Full HD](Web/README.md) in una scheda in primo piano e annotare GPU e frequenza dello schermo. Controllare media e p95 per scena rispetto ai 16,67 ms disponibili. Se il guado rallenta, confrontare i quattro tratti e le colonne CPU e GPU prima di modificare ancora gli shader. Dopo la misura, dare priorità al percorso pedonale e alla passerella fra guado e borgo.

## Storico della versione web 0.5

## Ottimizzazione del renderer web · 21 dicembre 2026

**Obiettivo aperto.** Il limite precedente di 1.980.000 pixel impediva di renderizzare a 1920 × 1080 in partita. Il nuovo limite WebGL 2 è di 2.073.600 pixel. Il gioco adatta ancora la risoluzione. La [prova prestazioni](docs/prova.html) la mantiene fissa per tutta la misura. Il server di verifica è privo di GPU fisica e il browser remoto non ha fornito WebGL 2. Rimangono da misurare i 60 FPS sul PC di riferimento.

Il renderer esclude il terreno e le creste fuori campo. Per le piante calcola separatamente visibilità, riflesso e proiezione delle ombre. Il passaggio delle ombre scrive soltanto la profondità. La vista specchiata esclude le righe che l'acqua non campiona e somma le onde ancora attive. Il modulo WASM riusa seno e coseno degli anelli delle articolazioni. Restano le stesse texture procedurali di pigmento, la grana, la luce diffusa nella foschia, le ombre a 1536 × 1536 e i riflessi a metà risoluzione per asse.

| Prova | Evidenza della 0.5 | Controllo aperto |
| --- | --- | --- |
| 01 · Riva | 18 catture Full HD identiche alla 0.4 sullo stesso renderer software, fra cui alba, tramonto, notte e pioggia | Controllare sulle GPU reali le chiome in movimento e la continuità del riflesso durante le rotazioni |
| 02 · Raffica | Superati i controlli dell'ordine di propagazione sulle rive, del riparo dietro la casa e delle onde in aria calma | Riparo dietro le rocce e transizioni ai margini del bosco |
| 03 · Guado | Superati andata, ritorno e nuoto. Controllate le immagini della traversata con pioggia e cane | Verificare appoggio di piedi e zampe sui pendii ripidi |
| 04 · Compagno | 240 richiami riusciti, 54 deviazioni in 128.858 passi. Rientro più lungo in 357 passi a 60 Hz | Verifica visiva delle occlusioni in gioco e realizzazione della passerella |
| 05 · Fauna | Nessuna modifica al comportamento degli animali. I controlli di geometria e il confronto delle viste sono superati | Manca una prova completa di avvicinamento e ritorno alla calma per ambiente |
| 06 · Notte e ascolto | Passaggio della mezzanotte verificato. Catture notturne e filmato con due canali audio a 48 kHz | Ascolto in cuffia su dispositivo reale e transizioni di ambiente |
| 07 · Mappa | Quattro partenze ripetibili. Controllate tutte le 62.500 celle del terreno e 58.030 punti visibili in 64 proiezioni dirette e riflesse | Le montagne restano di sfondo e i due anelli sono da completare |
| 08 · Prestazioni | Misurati il carico della geometria e i tempi CPU. Completata la sequenza di 720 fotogrammi tramite adattatore OpenGL ES 3 su CPU | Misurare FPS e p95 su GPU fisica identificata, poi ripetere sul telefono |

### Misure sul guado a 1920 × 1080

Linux, Intel Xeon Platinum 8573C, Node 24.24, WebAssembly con Zig 0.13.0. Memoria lineare del modulo di 50.135.040 byte in entrambe le versioni. Il percorso parte dalla veduta 1 e prosegue di corsa per 480 passi di 1/60 s, direzione (0,8, −0,6), angoli −0,15 e −0,126 radianti, distanza 8,5 m. Le due serie di tempi qui sotto esaminano parti diverse della stessa pipeline e non si sommano.

| Misura | 0.4 | 0.5 |
| --- | ---: | ---: |
| Simulazione e geometria WASM, mediana | 0,620 ms | 0,306 ms |
| Simulazione e geometria WASM, p95 | 1,187 ms | 0,666 ms |
| Vertici inviati per fotogramma, media con indici e istanze | 1.115.127 | 382.576 |
| Aggiornamenti dinamici per fotogramma, byte medi | 1.324.513 | 1.154.482 |
| Chiamate di disegno per fotogramma, media | 18 | 32 |
| Disegno OpenGL ES 3 su CPU, mediana | 172,7 ms | 155,6 ms |
| Disegno OpenGL ES 3 su CPU, p95 | 211,7 ms | 187,7 ms |

- **WASM**. Dopo 60 chiamate di riscaldamento, misurati insieme `step` e `gpuFrame` per tre traversate, alternando l'ordine delle versioni a ogni passo. Esclusi gli invii WebGL e il disegno. Il massimo nel test separato di rotazione della camera scende da 58.029 a 43.863 vertici dinamici su 65.536 disponibili.
- **Carico grafico**. Conteggiate tutte le chiamate delle varie viste, incluse ombre e riflessi, ogni 12 passi. Il 65,7% in meno di vertici comporta più chiamate per i gruppi visibili. Su altre dieci vedute la media passa da 1.103.969 a 416.269 vertici. Questi conteggi non misurano il tempo GPU.
- **Disegno in software**. Dopo cinque fotogrammi iniziali per versione, 40 coppie di campioni ogni 12 passi nello stesso contesto Mesa llvmpipe, ordine alternato. Tempo da ingresso nel renderer a `gl.finish()` una volta per fotogramma. La 0.5 è più rapida in 34 coppie su 40. Il tratto mediamente più lento in entrambe le versioni va dal passo 241 al 360 e scende da 186,2 a 170,8 ms. Le prime misure separate con attese fra i passaggi grafici hanno dato risultati misti, compreso un peggioramento del p95. L'host è condiviso. I valori sono indicativi e non prevedono la velocità su una scheda video.

### Controlli eseguiti e prossima prova

Ricompilato il modulo. Superati i controlli sintattici JavaScript, `bash Tests/check.sh` (12 prove di simulazione, 7 di navigazione, 176.982 triangoli e 200 aggiornamenti) e `node Web/check.mjs`. Il test di visibilità comprende le piante che proiettano ombre da fuori campo e i passaggi fra zone di prato. I casi di timer GPU assente, ritardato e invalidato sono simulati. Nel browser remoto sono stati verificati l'accesso dalla pausa e il messaggio per WebGL 2 assente. Unreal non è disponibile e non è stato modificato.

Il confronto binario interessa dieci viste e otto istanti del guado. Le immagini e i 288 fotogrammi del filmato di 12 secondi provengono dal renderer del progetto eseguito tramite OpenGL ES 3 su CPU. La registrazione è a passo fisso, con Web Audio offline, guadagno di esportazione di 9 dB e dissolvenza finale. La sua cadenza di 24 FPS non è una misura del gioco. Il dipinto di riferimento resta privato.

**Prossima prova**. Sul PC di riferimento, seguire la [procedura Full HD](Web/README.md), registrare GPU e frequenza dello schermo, scaricare tre rapporti e confrontare il p95 con i 16,67 ms disponibili. Esaminare la scena peggiore e i quattro tratti del guado, poi ripetere la traversata interattiva a schermo intero con audio. Verificare da **Esc** la risoluzione effettiva.

## Storico della versione web 0.4

## Acquerello e meteo · 21 dicembre 2026

La visuale iniziale si apre sulla valle con il viandante e il San Bernardo appena a destra del riflesso. La luce sul fiume è più stretta e le chiome scure incorniciano la gola. La versione web genera superfici, pennellate e suoni localmente. Il dipinto di riferimento resta privato. Il progetto Unreal non è stato modificato né avviato in questa iterazione.

| Prova | Evidenza della 0.4 | Controllo aperto |
| --- | --- | --- |
| 01 · Riva | Confrontati tramonto precedente e attuale, miniatura e scala di grigi. Ispezionati anche vista opposta, alba, notte, pioggia e passaggio alla camera vicina | Affinare i profili dei monti e verificare la stabilità delle pennellate in movimento su GPU fisica |
| 02 · Raffica | Inversione dell'ordine fra le due rive e riparo di una casa verificati. Il vento interessa vegetazione, tessuto, acqua e suono. In calma rimangono le onde dei passi | Controllare le transizioni al margine dei boschi e il riparo delle rocce. Il modello attuale considera case e tronchi |
| 03 · Guado | Test di andata e ritorno, nuoto e scrollata superati. Filmato di attraversamento sotto la pioggia | Migliorare il contatto fra piedi, zampe e pendio |
| 04 · Compagno | 240 richiami riusciti, 54 con deviazione, in 128.858 passi di verifica. Rientro più lungo in 357 passi a 60 Hz | Controllare gli ostacoli visivi fra le chiome. La passerella manca ancora |
| 05 · Fauna | Con pioggia intensa si diradano i richiami degli uccelli. Pesci, cervi e uccelli rimangono nella scena | Completare la risposta degli animali al maltempo e ai movimenti dei protagonisti |
| 06 · Notte e ascolto | Audio stereo con pioggia, fruscio e campane. Verificati cambio di ora e presenza dei due canali | Verificare in cuffia le distanze e la transizione fra bosco e spazio aperto |
| 07 · Mappa | Quattro partenze ripetibili nell'area di 250 × 250 m | Le cime rimangono di sfondo. Mancano ancora i percorsi ad anello |
| 08 · Prestazioni | Confronto CPU a due risoluzioni e indicazione del renderer nel menu di pausa | Prova a 1080p su hardware identificato e verifica fisica sul telefono |

### Risultati

- Ricompilato il modulo con Zig 0.13.0. Superati i controlli sintattici JavaScript, le 12 prove della simulazione e le 7 di navigazione di `bash Tests/check.sh`, oltre alla verifica di 176.982 triangoli e 200 aggiornamenti. `node Web/check.mjs` ha registrato un massimo di 58.029 vertici dinamici su 65.536.
- Il test meteo a 30 e 120 Hz conferma che la copertura precede le gocce e il terreno rimane umido dopo la schiarita. A 60 Hz, con campioni a 12 m di distanza sulle due sponde, il verso di propagazione si inverte. Il rapporto fra velocità media assoluta sottovento e sopravento alla prima casa è 0,136 in un verso e 0,236 nell'altro.
- Il browser remoto non ha fornito un contesto WebGL 2. In modalità software sono stati verificati i pulsanti di pausa, il cambio di visuale, la pioggia, l'inversione del vento, la tastiera, l'attivazione audio, l'interfaccia nascosta e il ripristino. Letture puntuali fra 2 e 19 fps con risoluzione adattiva. Il test iniziale ha rilevato che i pulsanti di pausa chiudevano il menu senza cambiare le impostazioni. Corretto il problema e verificati di nuovo tutti e tre i pulsanti.
- Il codice grafico della build e gli shader sono stati eseguiti tramite un adattatore OpenGL ES 3 su Mesa llvmpipe, con la simulazione WebAssembly. Le catture a 1440 × 810 mostrano la stessa riva. Il filmato di 20 secondi usa 480 fotogrammi a passo fisso, audio del gioco in Web Audio offline a 48 kHz, guadagno di esportazione di 9 dB e dissolvenza finale. La sua cadenza non misura le prestazioni di gioco.

### Confronto software

Linux, Intel Xeon Platinum 8573C, Node 24.24, memoria WASM della 0.4 pari a 50.135.040 byte. Un percorso di 240 passi a 30 Hz per risoluzione, con le build alternate a ogni passo sullo stesso host condiviso. Partenza dalla veduta 1, corsa in direzione (0,8, −0,6), camera mantenuta a 8,5 m con angoli −0,15 e −0,126 radianti per entrambe le versioni. Tempi di `step` e `frame` con texture pronte, senza audio e presentazione nel browser.

| Risoluzione | Mediana 0.3 | Mediana 0.4 | p95 0.3 | p95 0.4 |
| --- | --- | --- | --- | --- |
| 960 × 540 | 50,2 ms | 44,6 ms | 81,1 ms | 67,0 ms |
| 1280 × 720 | 86,5 ms | 74,5 ms | 144,7 ms | 116,5 ms |

Il tratto centrale della 0.4, fra i passi 81 e 160, raggiunge 121,5 ms al p95 a 720p. I tempi dipendono dal carico dell'host e non sono confrontabili direttamente con quelli del server precedente. La CPU disegna prima il primo piano per evitare di colorare il cielo nascosto. Il renderer WebGL limita i ciuffi inviati alla GPU alla zona intorno alla camera.

Il prossimo controllo è ripetere la traversata con WebGL 2 su una GPU fisica e misurare il tratto centrale. Usare **Esc** per annotare renderer, risoluzione e fps. Controllare in particolare i bordi delle chiome, le rocce nel riflesso e i passaggi in cui un tronco nasconde il compagno.

## Storico della versione web 0.3

## Il San Bernardo · 21 dicembre 2026

La [versione web](docs/) aggiunge esplorazione libera, carezza, animazioni articolate e percorsi fra gli ostacoli. Il viandante e il San Bernardo si alternano alla guida nella stessa area di 250 × 250 m. Le istruzioni per la prova nel borgo sono nella [guida web](Web/README.md). La versione Unreal mantiene il comportamento precedente. La scena è ancora un prototipo, con montagne di sfondo e case senza interni.

| Prova | Evidenza della 0.3 | Controllo aperto |
| --- | --- | --- |
| 01 · Riva | Catture sulla stessa sponda all'alba, al tramonto e di notte. Dettaglio della carezza | Verificare luce e stabilità dei riflessi su GPU fisica |
| 02 · Raffica | Erba influenzata dal vento e dai due protagonisti | Coordinare le raffiche e il riparo dietro muri e alberi |
| 03 · Guado | Andata e ritorno in acqua bassa. Prova di nuoto con entrambi i ruoli e una scrollata a ogni uscita | Controllare i contatti di zampe e piedi sulle rive ripide |
| 04 · Compagno | 240 richiami riusciti, 55 con ricerca di un percorso. Provati annusata, attesa, cambio sul posto, carezza e blocco della carezza in acqua | Ridurre gli ostacoli visivi nei passaggi stretti. Mancano le prove sulla passerella |
| 05 · Fauna | Restano cervi, pesci e uccelli della 0.2 | Reazioni ai rumori e ritorno alla calma |
| 06 · Notte e ascolto | Ciclo giorno e notte. Passi, annusata e scrollata nel modulo audio stereo | Valutare in cuffia le distanze e le transizioni fra zone |
| 07 · Mappa | Ripristino delle quattro vedute verificato anche dopo un cambio di ruolo | Completare gli itinerari e rendere percorribili i rilievi |
| 08 · Prestazioni | Misure software sotto riportate | Misurare i tempi a 1080p su un PC con WebGL 2 e provare i comandi su telefono fisico |

### Verifiche ripetibili

- `bash Tests/check.sh` ha superato le 12 verifiche della simulazione e le 7 di navigazione. Verificati anche 176.982 triangoli statici e 200 aggiornamenti della geometria mobile. Le 7 prove di navigazione sono passate anche con AddressSanitizer e UndefinedBehaviorSanitizer. Il controllo delle perdite era disabilitato perché LeakSanitizer non funzionava sotto ptrace.
- `node Web/check.mjs` ha verificato il modulo ricompilato con Zig 0.13.0. Il massimo osservato è di 58.065 vertici dinamici su 65.536. La verifica sintattica dei moduli JavaScript è passata.
- Per ciascuna delle tre partenze da riva, bosco e borgo sono stati provati 40 itinerari per ruolo. Nei 128.866 passi campionati a 60 Hz i centri dei due corpi sono rimasti fuori dagli ingombri previsti per case e tronchi e distanti almeno 94 cm. Il rientro più lento entro 1,60 m ha richiesto 357 passi, pari a 5,95 s simulati. Il test copre questi percorsi. Arti e accessori possono ancora intersecare visivamente gli ostacoli.
- Nel browser di anteprima sono stati provati attivazione dell'audio, esplorazione, richiamo, attesa, cambio personaggio, pausa, carezza sulla riva e indisponibilità al guado. Mancano una prova fisica su iPhone e la compilazione nell'editor Unreal.
- Per l'ispezione visiva sono stati eseguiti il modulo WebAssembly e il codice grafico tramite un adattatore OpenGL ES 3 su Mesa llvmpipe. Il filmato di 21 secondi è composto da 504 fotogrammi a passo fisso, con audio generato da `suoni.js` in un contesto Web Audio offline e guadagno di esportazione di 10 dB. La cadenza del filmato è indipendente dai tempi del browser.

### Tempi software della 0.3

Tre prove per risoluzione su Linux, AMD EPYC 9V74, Node 24.24 e memoria WASM di 50.003.968 byte. Per ogni prova, dalla veduta 1, 240 passi a 30 Hz di corsa in direzione (0,8, −0,6), con le texture della vegetazione già pronte. I tempi comprendono `step` e `frame` ed escludono audio e presentazione nel browser.

| Risoluzione | Intervallo delle mediane | Intervallo dei percentili 95 |
| --- | --- | --- |
| 960 × 540 | 24,9–25,8 ms | 27,5–32,7 ms |
| 1280 × 720 | 40,4–41,4 ms | 46,2–56,2 ms |

Il pannello del browser remoto ha indicato circa 7 fps a 961 × 660 in una singola osservazione in modalità software. La priorità è ripetere il percorso su WebGL 2 con accelerazione hardware e controllare la camera fra i tronchi. Il passo successivo proposto per la 0.4 riguarda vento e meteo.

## Storico della versione web 0.2

L'area del guado resta di 250 × 250 metri. Il browser preferisce WebGL 2 e passa alla rasterizzazione software se necessario. I tasti 1–4 o la pausa ripristinano quattro punti di partenza. La [guida web](Web/README.md) descrive i due percorsi. Tutte le nuove superfici, le geometrie e le pennellate sono procedurali. Il riferimento visivo resta fuori dalla distribuzione.

### Controlli del 21 dicembre 2026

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

### Tempi software della 0.2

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
