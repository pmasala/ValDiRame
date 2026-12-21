# Val di Rame

## Incarico per Codex

Crea un mondo 3D originale e liberamente esplorabile in terza persona. Il titolo di lavoro è *Val di Rame*. Agisci come responsabile tecnico e artistico del progetto. Lavora direttamente nei file, realizza gli asset che puoi produrre, compila, avvia, osserva il risultato e correggilo. Dopo una breve ricognizione passa subito all'implementazione. Se il lavoro è già avviato, leggi lo stato di avanzamento e prosegui dalla prima prova ancora da superare.

Il riferimento visivo è `Riferimenti/background.webp` oppure l'immagine allegata alla conversazione. Guardala prima di progettare la scena. Se manca, usa le indicazioni visive qui sotto e segnala che il confronto diretto resta da fare. Conserva l'immagine fuori dai contenuti distribuiti con il gioco.

Voglio provare la curiosità di vedere cosa c'è oltre una cresta, il piacere di cambiare strada per seguire un animale e la quiete di fermarmi ad ascoltare. Di Zelda mi interessa questa sensazione di libertà e scoperta. Inventa geografia, personaggi, architettura, simboli, suoni, musica e interfaccia. Evita citazioni riconoscibili della serie.

## Il primo minuto giocabile

Si comincia sotto gli alberi, alla fine di un pomeriggio. Tra i tronchi si scorge una lama di luce color rame. Ho già il controllo. Camminando, esco dall'ombra e scopro un prato che digrada verso un corso d'acqua. Oltre le anse si apre un lago. Due pareti di roccia inquadrano il sole basso. Per qualche passo il riflesso sembra un sentiero che posso seguire.

Una raffica attraversa il prato da sinistra a destra. Prima si piega l'erba sulla sponda opposta, poi si increspa l'acqua, infine si solleva il bordo del mio mantello. Da dietro gli alberi arriva il tintinnio di piccole campane di rame. Il San Bernardo alza la testa verso il suono. Posso seguirlo verso il villaggio, entrare nel guado o restare a guardare.

Se entro in acqua, ogni passo spezza il riflesso. Un banco di pesci si apre. Il cane sceglie un ingresso più dolce, mi raggiunge e, una volta sulla riva, si scrolla. Se resto immobile, i cerchi si attenuano, i pesci si riavvicinano e tornano a sentirsi gli insetti.

Costruisci questo momento con sistemi che funzionino ovunque. Lasciami cambiare tempi, direzione e punto di vista. Se arrivo qui di notte o con il vento opposto, devono cambiare anche luce, suono e comportamento degli animali. Niente sequenza precalcolata o telecamera forzata.

## Direzione artistica

Punta alla qualità di produzione di un titolo AAA stilizzato. Giudica ogni scelta dalla scena in movimento, dalla continuità delle animazioni e dalla coerenza fra i sensi. La priorità è che sembri di camminare **dentro un acquerello**.

- **Composizione.** Nella vista panoramica di riferimento, usa chiome scure ai due lati e in alto, rive asimmetriche, acqua a serpentina, una piccola figura poco a destra del centro e un varco luminoso fra grandi masse verticali. Il paesaggio deve dominare l'inquadratura. In esplorazione avvicina la camera quanto basta per leggere i gesti del cane e i piedi del viandante. Consenti di tornare liberamente alla vista ampia.
- **Profondità.** Separa tre piani. In primo piano usa bordi spezzati, ombre profonde e ciuffi leggibili. Nel piano intermedio alterna grandi macchie d'erba e riflessi semplici. In lontananza riduci contrasto, dettaglio e saturazione con velature malva e pesca. Quando ci si avvicina, le masse lontane devono rivelare sentieri, pareti e alberi reali.
- **Materia.** Dipingi le grandi variazioni cromatiche prima dei piccoli dettagli. Usa pennellate orientate sulla forma, pigmento irregolare ai bordi e transizioni morbide fra luce e ombra. Ancora i segni alle superfici e verifica che restino stabili nei movimenti di camera. Riserva la grana di carta a un contributo molto sottile. Evita il filtro uniforme, i contorni neri continui, la plastica lucida e le facce triangolari in evidenza.
- **Vegetazione.** Costruisci chiome per masse sovrapposte, con spazi di cielo fra i rami. Riserva singole foglie e fili d'erba alle distanze ravvicinate. Varia altezza, inclinazione, densità e colore secondo umidità, quota ed esposizione. Lascia zone di riposo visivo.
- **Luce e acqua.** Al tramonto conserva il contrasto fra riflessi freddi e cielo caldo. Spezza le bande di luce con corrente, vento e onde locali. Di notte conserva la leggibilità dei sentieri attraverso valori tonali, lucciole rare e punti di luce del villaggio. Evita l'effetto di un giorno tinto di blu.

### Palette della veduta al tramonto

Questi campioni sRGB provengono dall'immagine fornita. Confrontali con il fotogramma finale dopo illuminazione e trattamento del colore. Sono riferimenti di atmosfera, da modulare con l'ora e il meteo.

| Zona | Colore |
|---|---|
| Sottobosco in ombra | `#20251E` |
| Prato in ombra | `#4A4427` |
| Erba in controluce | `#DF9315` |
| Acqua sotto la riva | `#2A4144` |
| Acqua aperta | `#4E6372` |
| Riflesso ramato | `#A85C40` |
| Montagna in ombra | `#64636A` |
| Roccia nella foschia | `#B98366` |
| Cielo acceso | `#FE9040` |

Salva una posizione di camera di sviluppo chiamata `Riva_Tramonto`, con ora e vento ripetibili. Confronta la vista con il riferimento a colori, in scala di grigi e in miniatura. Ruota poi la camera di 180 gradi e percorri la riva opposta. La qualità deve reggere anche lì. Non usare il dipinto come fondale, cielo, texture proiettata o superficie animata.

## I due protagonisti

Il viandante ha la sagoma minuta che si distingue nell'immagine. Per i dettagli lasciati aperti dal dipinto, disegna un cappello da viaggio a tesa irregolare, un mantello corto color terra bruciata e una borsa di tela. Il San Bernardo è grande e pesante, con petto bianco, chiazze fulve, maschera scura, orecchie morbide e passo riconoscibile. Mantieni silhouette distinte anche in controluce.

- Fai controllare il viandante con mouse e tastiera o gamepad. Implementa camminata, corsa, salto, superamento di piccoli ostacoli, salita, guado e nuoto. Cura accelerazione, frenata, appoggio dei piedi, allineamento al pendio, peso del mantello e passaggio tra le andature. La camera evita gli ostacoli, lascia visibile il compagno e permette di guardarsi intorno da fermi.
- Dai al cane un proprio percorso e un proprio ritmo. Può precedere, aspettare, annusare, voltarsi, reagire ai richiami, nuotare e uscire dall'acqua. Usa appoggi delle zampe, trasferimento del peso e movimento secondario di orecchie e pelo. Evita scivolamenti, attraversamenti del corpo del giocatore e teletrasporti visibili.
- Offri richiamo, attesa, via libera e una carezza contestuale. Con un comando dedicato consenti di passare al controllo diretto del cane e tornare al viandante. Chi non è controllato segue o aspetta in modo sicuro. Conserva posizione, velocità e orientamento nel cambio. Adatta l'altezza della camera senza strappi.
- Entrambi devono poter raggiungere tutte le regioni. Dove uno dei due non supera un ostacolo, progetta un'alternativa naturale, come una sponda bassa o un tornante. Verifica anche il ritorno.

## Geografia e orientamento

Disegna a mano la struttura della valle prima di distribuire i dettagli procedurali. Un fiume nasce sulle montagne a nord, attraversa un bosco, riceve un affluente nella pianura e alimenta il lago principale. Un emissario scende verso il villaggio dei ponti. Un sentiero di crinale conduce a un secondo lago alpino e torna alla sorgente. Controlla quote, affluenti, sponde e direzione delle correnti.

Collega pianura, villaggio, bosco, fiumi, laghi e montagne in una sola mappa continua. Crea almeno due itinerari ad anello, uno lungo l'acqua e uno in quota. Rendi accessibili le cime che invitano alla scoperta. Delimita il mondo con forme naturali leggibili. Evita corridoi invisibili, fondali irraggiungibili che sembrano percorribili e caricamenti che interrompono la camminata.

Dai al villaggio tetti bassi, intonaci caldi, passerelle di legno e sottili campane di rame appese alle gronde. Le loro note, diverse secondo dimensione e vento, aiutano a trovare la strada anche di notte. Dal belvedere si devono riconoscere il guado iniziale e il percorso già fatto. Mantieni lo schermo libero durante l'esplorazione.

## Un ambiente che reagisce

Usa un orologio comune, un campo di vento variabile nello spazio e nel tempo e contatti localizzati. Usa gli stessi dati per la grafica, le animazioni, le decisioni degli animali e i suoni. Se una zampa entra in acqua, posizione, istante e intensità del contatto devono guidare onda, spruzzo, suono e reazione dei pesci.

| Sistema | Comportamento osservabile |
|---|---|
| Vento | Le raffiche viaggiano nella valle. Rocce, case e tronchi creano riparo. Erba, rami, mantello, pelo, campane e acqua reagiscono con inerzie differenti. |
| Vegetazione | Le gambe e il corpo del cane aprono l'erba al passaggio. I fili si rialzano gradualmente. Le felci si scostano e le foglie secche si sollevano. Intensità e ampiezza dipendono da massa, direzione e velocità. |
| Acqua e terreno | Distingui corrente del fiume, calma del lago e frangia sulla riva. Somma scie, increspature e spruzzi dei due protagonisti. Modula galleggiamento e resistenza con la profondità. All'uscita lascia orme umide e fai asciugare progressivamente tessuto e pelo. |
| Terra | Caprioli ai margini del bosco, lepri nella pianura e volpi al crepuscolo si alimentano, riposano, percepiscono il movimento e fuggono verso un riparo. |
| Cielo | Rondini sul lago e rapaci sulle creste alternano battito, planata e posa. Gli uccelli vicini si alzano se il cane corre fra i cespugli. |
| Acqua viva | Banchi di pesci evitano ostacoli e zone asciutte. Reagiscono alle vibrazioni, si disperdono e si ricompongono quando torna la calma. |
| Tempo | Fai scorrere alba, giorno, tramonto e notte senza salti. Rendi configurabile la durata del ciclo, inizialmente 60 minuti reali per 24 ore di gioco. Sincronizza sole, luna, stelle, ombre, nebbia, finestre illuminate e attività degli animali. |

### Paesaggio sonoro

Usa sorgenti tridimensionali per rapide, campane, animali e contatti. Lungo il fiume, fai provenire il rumore dell'acqua dal tratto di corrente più vicino a chi ascolta. Differenzia spazi aperti, chioma del bosco, vicoli e pareti rocciose con attenuazione, occlusione, riverbero e transizioni graduali. Se la camera passa sott'acqua, cambia timbro e livello dei suoni esterni.

Sincronizza passi e zampe con i contatti reali su erba, ghiaia, legno, fango e acqua. Alterna campioni e intensità in base all'andatura. Lascia spazio al silenzio. Rendi riconoscibili i luoghi anche a occhi chiusi. L'eventuale musica deve essere originale, discreta e disattivabile separatamente.

## Come sviluppare

1. **Verifica il progetto.** Leggi le istruzioni locali, esamina repository, strumenti, motore, asset e hardware disponibili. Per un progetto nuovo usa Unreal Engine 5 su PC Windows. Scrivi i sistemi di gioco in C++ ed esponi i parametri artistici nei Blueprint e nei materiali. Se il repository contiene già un progetto 3D funzionante, conservane il motore e adatta il piano. Registra versione effettiva e comandi di avvio. Evita conversioni distruttive e dipendenze a pagamento non autorizzate.
2. **Costruisci la prima area giocabile.** Parti da circa 250 × 250 metri attorno al guado. Rendi subito percorribile il tratto fra il bosco e l'altra riva con il viandante e il cane, poi perfeziona la scena per passaggi successivi. Includi il margine del bosco, il prato, il tratto di fiume, la vista sul lago e sulle montagne, una passerella con campane, i due protagonisti e almeno una specie per terra, cielo e acqua. Implementa il primo minuto e rendilo ripetibile. Prova anche la stessa traversata sotto la luna. Dedica la prima iterazione a questa esperienza completa prima di moltiplicare le zone.
3. **Estendi il mondo.** Dopo aver verificato il guado, completa il villaggio, i due itinerari, la fauna e il ciclo giornaliero su tutta la mappa. Procedi finché l'ambiente lo consente. Mantieni sempre una versione avviabile. Se lavori in più sessioni, riprendi dall'ultima prova incompleta, senza ricominciare il progetto.
4. **Rendi il lavoro riproducibile.** Separa dati artistici, simulazione e presentazione. Esponi palette, vento, densità, tempi di recupero, profili acustici e orari delle specie in configurazioni modificabili. Usa un seme ripetibile per la distribuzione procedurale. Per mappe e risorse binarie usa gli strumenti del motore o script di generazione eseguibili. Non creare file binari fittizi.
5. **Cura gli asset.** Crea contenuti originali o impiega risorse con licenza verificata. Registra provenienza e licenza. Se manca un modello, un'animazione o una registrazione, usa una risorsa provvisoria chiaramente identificata e indica come sostituirla. Mantieni distinta una prova tecnica dalla qualità artistica finale.
6. **Misura le prestazioni.** Punta a 60 fps a 1080p su un PC di riferimento da identificare. Misura tempi CPU e GPU, percentile 95 dei tempi per fotogramma, memoria e scatti durante l'attraversamento. Usa livelli di dettaglio, istanze, caricamento progressivo e simulazione semplificata a distanza solo dove utili. Conserva la continuità dei movimenti, delle ombre e del suono.

Se mancano l'editor, una GPU o strumenti per l'audio, produci comunque le parti eseguibili, gli script di costruzione della scena e i test possibili. Indica con precisione cosa richiede una macchina attrezzata. Non dichiarare compilazioni, ascolti, immagini o misure che non hai ottenuto.

## Prove di accettazione

Esegui le prove applicabili a ogni iterazione. Mantieni una tabella con esito, evidenza e difetto da correggere per ciascuna. Distingui sempre i controlli automatizzati dalle valutazioni visive e di ascolto.

| Prova | Risultato atteso |
|---|---|
| 01 · Riva | Dalla camera salvata si distinguono primo piano scuro, riflesso caldo, acqua fredda e profondità della gola. Camminando e ruotando la camera, la pittura rimane aderente alle forme. |
| 02 · Raffica | Invertendo il vento, cambia l'ordine in cui reagiscono le due rive. Dietro un muro si attenuano fruscio e movimento. A vento nullo rimangono le perturbazioni dei protagonisti. |
| 03 · Guado | Entra al passo, torna di corsa, poi attraversa a nuoto con il cane. Controlla contatti, scie, suoni, pesci e uscita sulla riva. Ripeti in ordine inverso e con i ruoli scambiati. |
| 04 · Compagno | Richiama il cane dall'altro lato del ponte, fallo aspettare, riparti e cambia personaggio. Nessun blocco, salto di posizione o attraversamento di ostacoli. |
| 05 · Fauna | Osserva da fermo, avvicinati lentamente e poi corri. Registra differenze nelle reazioni e il ritorno alla calma di almeno una specie per ogni ambiente. |
| 06 · Notte e ascolto | Assisti a un ciclo intero, anche accelerato per il test. Percorri prato, bosco e villaggio senza musica. Verifica orientamento delle campane, transizioni e visibilità dei sentieri. |
| 07 · Mappa | Completa entrambi gli anelli nei due sensi, alternando il controllo. Raggiungi tutti i luoghi promessi e torna al guado senza comandi di sviluppo. |
| 08 · Prestazioni | Ripeti lo stesso itinerario con condizioni iniziali fisse. Riporta hardware, build, risoluzione e misure effettive. Individua il tratto peggiore e riprovalo dopo le correzioni. |

## Cosa consegnare a ogni sessione

Lascia il progetto e le risorse realizzate, un README breve con avvio e comandi, le prove eseguite e un file `STATO.md` che indichi il prossimo intervento concreto. Quando il motore è disponibile, allega tre catture dalla stessa riva all'alba, al tramonto e di notte, più una breve registrazione di gioco con audio che mostri il prato, il guado e il cane. Usa solo materiale acquisito dal progetto in esecuzione per documentare il risultato.

Se parti da zero, inizia dal guado. La prima dimostrazione deve permettermi di decidere se attraversare il fiume, seguire il cane o fermarmi ad ascoltare.
