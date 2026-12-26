# Val di Rame · Sorgenti 0.65

La cagnolina Mirtilla aspetta vicino alla porta. Quando Alba tarda a rientrare, Mirtilla ed Elio si incamminano verso il borgo. I dieci capitoli sono in [viaggio.js](docs/viaggio.js). Le scelte, gli incontri e la scoperta dei luoghi sono in [racconto.js](docs/racconto.js), [incontri.js](docs/incontri.js) e [sentiero.js](docs/sentiero.js).

Questa cartella raccoglie i sorgenti del gioco, separati dal [motore condiviso](../Engine3D/). Per l'edizione giocabile già disponibile si usano le [istruzioni principali](../README.md). Il client in questa cartella richiede risorse artistiche esterne per avviarsi.

## Verifica senza immagini o modelli

Dalla radice del repository eseguire `bash game/Tests/source.sh`. Servono Bash, C++17, Zig 0.13.0 e Node 24. La prova verifica percorsi e collisioni, le transizioni dei dieci capitoli, l'inventario, il recupero dei salvataggi e i segnali dell'inseguimento. Compila la simulazione in un oggetto WebAssembly. Le prove degli stati di gioco non misurano la qualità delle animazioni né completano una partita interattiva.

## Risorse locali

| Famiglia | Provenienza e uso |
|---|---|
| Superfici e profilo della valle | I generatori in Tools producono questi dati con funzioni matematiche. Da questa cartella eseguire `python3 Tools/Profilo.py`, `python3 Tools/Calcite.py`, `python3 Tools/Dolomia.py` e `node Tools/Trame60.mjs`. Servono NumPy e SciPy. |
| Geometrie, vegetazione e texture | Per la build completa servono i pacchetti locali Web/Trio.bin, docs/paese.vdr, docs/flora e docs/soglie. Sono esclusi da questa edizione. |
| Livelli di dettaglio | Una volta disponibile il borgo, `python3 Tools/Quartieri62.py` suddivide la geometria in pagine. |
| Build del gioco | Con il pacchetto di mesh locale, `bash Web/build.sh` importa i moduli JS condivisi e collega il gioco. `bash Web/engine.sh --check` confronta la build con il motore. |
| Anteprime | Una volta pronte le risorse e la build completa, `W=432 H=243 node Tools/Miniature.mjs` renderizza le viste dal gioco. Usare le dipendenze in Tools/package.json e un ambiente EGL/GLES 3. |

La cartella Source conserva anche il progetto Unreal. I controlli indicati qui riguardano il percorso web.
