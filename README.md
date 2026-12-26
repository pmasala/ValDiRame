# Val di Rame · Il guado

Un viandante e il suo San Bernardo raggiungono un'ansa del fiume poco prima del tramonto. Puoi attraversare il guado, seguire il corso d'acqua verso il lago o esplorare il borgo. La prima area misura 250 × 250 metri.

## [Engine3D 0.86](Engine3D/motion/)

Le librerie per C++17 e WebAssembly sono in [Engine3D](Engine3D/). Il modulo Motion aggiunge appoggi, movimento secondario, sguardo, resa delle fibre e camera predittiva. Con Zig 0.13.0 e gli strumenti indicati nel [manuale](Engine3D/README.md), `bash Engine3D/verify.sh` compila e verifica tutte le estensioni, inclusa la [0.76](Engine3D/studio/). Queste librerie sono sperimentali e separate dal gioco qui sotto.

## [Sorgenti del gioco 0.65](game/)

La nuova cartella contiene la simulazione e i dieci capitoli con nomi di fantasia. Per provare percorsi, regole e salvataggi senza risorse grafiche eseguire `bash game/Tests/source.sh`. Le risorse artistiche richieste dal nuovo client restano esterne.

## Gioca nel browser · versione 0.7

Premi **5** per guardare il Ponte degli aceri dallo stagno, oppure **7** per partire all’imbocco. Avanza con **W**, poi tieni premuto **Maiusc** per passare alla corsa. Il San Bernardo ti affianca quando c’è spazio. Con **C** puoi guidarlo e osservare il passaggio dal trotto al galoppo. Attiva l’audio con **B** per sentire il legno sotto i passi.

Con **6** riparti nel prato in aria calma. Attraversalo al passo, poi di corsa. Guarda come si scostano le porzioni di erba e arbusti toccate da gambe e zampe, poi si rialzano. Per provare un solo personaggio alla volta, lascia il compagno in attesa con **Q** e richiamalo con **E**.

Per osservare la luce sulle creste, premi **1**, nascondi i comandi con **I** e trascina leggermente il paesaggio. Avvicinati con la rotellina, poi inverti il vento con **L**. Guarda come si muovono il bordo del mantello e il pelo del cane. Premi **3** per entrare nel guado e osservare il fondo in acqua bassa e le scie che si allargano nella corrente.

La veduta di partenza abbraccia le due rive. Con **I** nascondi i comandi e con **F** passi allo schermo intero. Al primo passo la camera si avvicina. Premi **V** per riprendere la visuale panoramica. Con **N** fai arrivare la pioggia e con **L** inverti il vento. Le transizioni richiedono qualche secondo.

Per conoscere il San Bernardo, parti dalla riva con **1**. Attiva l'audio con **B** e premi **G**. Il cane si allontana di qualche metro e si ferma ad annusare. Fischia con **E** e, quando ti ha raggiunto, premi **P** per accarezzarlo. Poi attraversa il guado e fermati sull'altra riva per vederlo scrollarsi l'acqua di dosso.

La [versione web](docs/) è pronta per un server statico. Per provarla con Python su Windows, apri PowerShell ed esegui

```powershell
git clone https://github.com/pmasala/ValDiRame.git
Set-Location ValDiRame
py -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Apri [Val di Rame in locale](http://127.0.0.1:8080/). Sul computer usa **WASD** e trascina per guardarti intorno. Sul telefono usa la leva a sinistra e trascina lo scenario con l'altro dito. Tocca l'altoparlante per attivare i suoni.

| Comando web | Azione |
| --- | --- |
| 1 / 2 / 3 / 4 | Riva al tramonto / Bosco / Guado / Borgo di notte |
| 5 / 6 / 7 | Ponte degli aceri / Erba alta / Sul ponte |
| Maiusc | Corri |
| C | Passa dal viandante al San Bernardo |
| Q / E | Attendi o segui / Richiama |
| G | Lascia esplorare il cane o fallo tornare al tuo fianco |
| P | Accarezza il cane quando sei vicino a lui sulla terraferma |
| H / T premuto | Cambia ora / Accelera il tempo |
| V / Rotellina | Alterna visuale vicina, ampia e panoramica / Regola la distanza |
| N | Meteo variabile, pioggia, nuvoloso, sereno |
| L | Vento di valle, inverso, calma |
| I | Nascondi o mostra i comandi |
| M / B / F | Mappa / Audio / Schermo intero |
| Esc / R | Pausa e guida / Riparti dal guado |

La simulazione in C++ è condivisa con il progetto Unreal. Il browser sceglie WebGL 2 per ombre, riflessi e luce nella foschia. Se manca il supporto grafico, il gioco continua con il renderer software in WebAssembly. Premi **Esc** per controllare il renderer, il dispositivo segnalato dal browser o il motivo del passaggio alla CPU. In pausa puoi anche cambiare il meteo, il vento e la visuale, oppure ripartire da una delle sette vedute. Ogni veduta ripristina anche il compagno e l'orario. Consulta le [istruzioni di compilazione e distribuzione](Web/README.md) e lo [stato delle verifiche](STATO.md).

### Misura gli FPS a 1080p

Da **Esc** apri [Prova prestazioni · 1080p](docs/prova.html) e lascia la scheda visibile. Su un server locale puoi anche [aprire direttamente la prova](http://127.0.0.1:8080/prova.html). Il gioco adatta la risoluzione allo schermo e al carico. La prova la blocca a **1920 × 1080** e percorre il guado, il bosco sotto la pioggia e il borgo di notte. Mostra gli FPS e i tempi al 95° percentile, con la possibilità di scaricare i dati. L'obiettivo di 60 FPS su GPU fisica resta da verificare sul PC di riferimento.

## Progetto Unreal Engine 5.5

La compilazione nell'editor e la verifica grafica su PC restano aperte. Le sagome, i materiali e gli effetti della versione Unreal sono provvisori.

### Avvio di Unreal in Windows

Servono Unreal Engine 5.5 e gli strumenti C++ per Unreal di Visual Studio 2022 con Windows SDK. Nella cartella del progetto, da PowerShell esegui

```powershell
.\Tools\Play.ps1
```

Per una cartella diversa da quella predefinita usa `-EngineRoot "D:\Epic Games\UE_5.5"`. L'opzione `-BuildOnly` si ferma dopo la compilazione. In alternativa genera i file per Visual Studio da `ValDiRame.uproject`, compila **Development Editor / Win64**, apri il progetto e premi **Play**. La mappa Entry è vuota fino all'avvio della partita.

### Prova il guado in Unreal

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
- [Compagno](Web/Companion.h) e [percorsi](Web/Trail.h) gestiscono le interazioni e il movimento autonomo nella versione web.
- [Geometria](Source/ValDiRame/Private/FordMesh.h) costruisce terreno, vegetazione, personaggi ed effetti di superficie.
- [Integrazione con Unreal](Source/ValDiRame/Private/RameGameMode.cpp) gestisce comandi, illuminazione, camera, materiali e conversione in centimetri.
- [Stato delle prove](STATO.md) indica i limiti e il prossimo intervento.
- [Direzione artistica e specifica completa](Val_di_Rame.md) descrive il risultato atteso. Il riferimento visivo privato è facoltativo e va conservato in locale in `Riferimenti/background.webp`.

Il codice genera le forme originali del prototipo e impiega risorse di base del motore installato. L'immagine di riferimento non è inclusa nella build e non va redistribuita.
