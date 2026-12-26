# Dieci iterazioni sul motore web

Una sola interfaccia fra una scena ospite e il motore. I dati della scena entrano come vertici, pesi, pose e campi di profondità. Ogni componente resta utilizzabile senza l'editor, i modelli, gli shader o i nomi dei file di un titolo. Le prove con un titolo reale usano copie temporanee. Il pacchetto contiene solo moduli, istruzioni ed esempi indipendenti.

| Ciclo | Funzione portabile | Prova di uscita |
|---|---|---|
| 01 | Atlante di indici a 16 bit, origine mobile, tagli adattivi | Parità di 14 viste prima del lavoro artistico. Nessun indice riservato. Meno di 20 MB sul rilievo di prova |
| 02 | Intervalli di disegno e trasferimenti parziali | Confrontare i dati inviati con e senza estensione. Stesso ordine, zero aggiornamenti statici |
| 03 | Risposta della pelle alla luce laterale e colore dei lineamenti | Misurare i limiti cromatici e controllare i due ritratti |
| 04 | Riflessi lungo la fibra e ciocche ancorate alle radici | Verificare continuità, rotazione e stabilità del materiale |
| 05 | Cornea, iride e luci riflesse | Segnalare ipotesi e controllare occhio chiuso, curva di luce, dimensione del bulbo |
| 06 | Miscelazione di espressioni, sopracciglia e sorriso | Verificare pesi e tempi diversi fra muscoli, al riposo e nel sorriso |
| 07 | Direzione dello sguardo, battito e attenzione | Gli occhi anticipano la testa. Campioni coincidenti a 30, 60 e 120 Hz |
| 08 | Moto secondario di appendici e punte | Soluzione smorzata stabile al variare del passo. Nessuna deriva della radice |
| 09 | Pelo a nastri, punte, umidità e coesione | Conservare radici, indici, appoggi e budget. Confrontare asciutto e bagnato |
| 10 | Profondità selettiva e resa dei toni in tempo reale | Ridurre la competizione del fondo col soggetto. Due sequenze allineate e prova di un altro progetto |

Sono controlli tecnici locali. La qualità al primo sguardo richiede anche il giudizio indipendente. Misurare i tempi su hardware reale prima di promuovere a predefinito.

## Stato tecnico del ciclo 0.66.0

Implementati 01–10. La distribuzione contiene il binario Wasm e i sorgenti per ricompilarlo. Verifiche isolate con 3 reticoli, 796 intervalli, 300 sequenze di scrittura, 726 campioni di animazione, 40.401 casi di luce e fibra, 6 operazioni su due istanze e 4.105 record per operazione. Prova esterna del filtro su scena sintetica a due profondità. Il confronto visivo e il rapporto di integrazione sono conservati nel laboratorio dell'applicazione ospite. Le verifiche su GPU fisica, la parità estetica e il costo delle chiamate aggiuntive restano aperti.
