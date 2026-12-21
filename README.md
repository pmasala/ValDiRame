# Val di Rame · Il guado

Prototipo in terza persona per Unreal Engine 5.5 e PC Windows. Il viandante e il suo San Bernardo raggiungono un'ansa del fiume poco prima del tramonto. La prima area di prova misura 250 × 250 metri.

**Stato del progetto** · Test C++ superati su Linux. La compilazione in Unreal e la prova a schermo sono ancora da verificare.

Il codice genera lo scenario all'avvio. I volumi colorati servono a verificare dimensioni, movimento, acqua e inquadratura. Il trattamento ad acquerello e gli asset definitivi restano da realizzare.

## Avvio in Windows

Servono Unreal Engine 5.5 e gli strumenti C++ per Unreal di Visual Studio 2022 con Windows SDK. Per scaricare, compilare e avviare il prototipo con Git e PowerShell, esegui

```powershell
git clone https://github.com/pmasala/ValDiRame.git
Set-Location ValDiRame
.\Tools\Play.ps1
```

Per una cartella diversa da quella predefinita usa `-EngineRoot "D:\Epic Games\UE_5.5"`. L'opzione `-BuildOnly` si ferma dopo la compilazione. In alternativa genera i file per Visual Studio da `ValDiRame.uproject`, compila **Development Editor / Win64**, apri il progetto e premi **Play**. La mappa Entry è vuota fino all'avvio della partita.

## Prova il guado

Con la visuale iniziale, procedi in diagonale con **W + A** per raggiungere la parte bassa del fiume. Guardati intorno e osserva le onde ai piedi del viandante e del cane. Prova a lasciare il compagno su una sponda, raggiungi l'altra e richiamalo. Verso l'allargamento del fiume l'acqua diventa abbastanza profonda da far galleggiare i personaggi.

| Comando | Azione |
| --- | --- |
| WASD, Maiusc sinistro | Muovi, corri |
| Mouse, frecce destra e sinistra | Orienta la camera |
| C | Passa dal viandante al cane e viceversa |
| Q, E | Attendi o riprendi, richiama |
| V | Alterna camera vicina e panoramica |
| T premuto | Accelera il ciclo luce di 180 volte |
| R | Ripristina la scena al tramonto |

## Test del codice indipendente dal motore

In Linux o WSL, con Bash e un compilatore C++17, esegui `bash Tests/check.sh`. Le prove usano le stesse funzioni di simulazione e generazione della geometria chiamate dal modulo Unreal. La compilazione di Unreal e la verifica grafica richiedono un passaggio separato.

## Dove intervenire

- [Simulazione](Source/ValDiRame/Private/Ford.h) contiene il terreno, il tempo e il movimento dei due personaggi. Le misure sono in metri e secondi.
- [Geometria](Source/ValDiRame/Private/FordMesh.h) costruisce terreno, vegetazione, personaggi ed effetti di superficie.
- [Integrazione con Unreal](Source/ValDiRame/Private/RameGameMode.cpp) gestisce comandi, illuminazione, camera, materiali e conversione in centimetri.
- [Stato delle prove](STATO.md) indica i limiti e il prossimo intervento.
- [Direzione artistica e specifica completa](Val_di_Rame.md) descrive il risultato atteso. Il riferimento visivo privato è facoltativo e va conservato in locale in `Riferimenti/background.webp`.

Il codice genera le forme originali del prototipo e impiega risorse di base del motore installato. L'immagine di riferimento non è inclusa nella build e non va redistribuita.
