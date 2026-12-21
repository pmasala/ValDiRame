# Prima iterazione · Il guado

## Versione web giocabile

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
