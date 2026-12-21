# Prima iterazione · Il guado

## Risultati ottenuti

- Le 12 verifiche C++ della simulazione sono passate con GCC 14.2 su Linux. Includono guado, attesa, richiamo, controllo del cane, galleggiamento differenziato, scadenza delle onde, passo a 30 e 120 Hz, ciclo giornaliero e limiti.
- Il test geometrico ha verificato 176.982 triangoli statici e 200 aggiornamenti delle geometrie mobili. Controlla superfici mancanti, valori non finiti, facce degeneri e presenza delle onde.
- L'inquadratura è stata ispezionata separatamente in Blender sulla geometria esportata dal C++. È una verifica delle proporzioni. Mancano ancora compilazione del modulo Unreal, avvio di una partita, verifica di luci, comandi, materiali e prestazioni sul PC di destinazione.

## Prima verifica da eseguire in Unreal

1. Compilare e avviare con `Tools/Play.ps1`. Annotare versione, esito ed eventuale primo errore nel log. Confermare che compaia `ValDiRame: ford scene initialized`.
2. Verificare che entrambe le sagome e la superficie dell'acqua siano visibili. Usare V e ruotare la visuale. Controllare le normali delle superfici, il colore dei materiali e le transizioni della camera.
3. Provare W+A, Q, E e C per attraversare il guado nei due sensi, anche con il cane. Tenere premuto T per osservare un ciclo e usare R per ripetere la prova.
4. Acquisire tre fotogrammi reali dalla stessa sponda e riportare i tempi CPU e GPU. Confrontare con le prove 01, 03, 04 e 06 della specifica.

## Limiti del prototipo

Il terreno è un campo di altezza con confini provvisori. Gli alberi non hanno collisioni e la camera può attraversarli. L'inseguitore procede in linea retta. Il galleggiamento limita la profondità e la velocità, le sagome non hanno ancora uno scheletro per il nuoto. Il vento muove un prato locale. L'acqua è opaca con una prima simulazione visiva di onde e scintillii. Le montagne sono volumi di studio.

Restano da sviluppare materiali pittorici, effetti d'acqua, animazioni, percorsi del compagno, fauna, paesaggio sonoro, villaggio, percorsi in quota, mappa completa e supporto gamepad. Nessuna delle otto prove artistiche e di gioco è ancora chiusa.
