# HostClick Manager Web App
Versione 1.1.6 — Build 31. Per aggiornare, chiudere tutte le schede e riaprire lo stesso indirizzo nello stesso browser. La copia IndexedDB della Build 27 rimane intatta.

## Pubblicazione su GitHub Pages
1. Crea un repository separato, ad esempio hostclick-web-test. Su GitHub Free il repository deve essere pubblico: non caricare dati degli ospiti, backup o credenziali.
2. Estrai lo ZIP e carica tutti i file nella radice del nuovo repository, non il file ZIP. La radice deve contenere index.html, manifest.webmanifest, sw.js e i file JavaScript/CSS.
3. In Settings → Pages, seleziona Deploy from a branch, main, / (root); salva e attendi la pubblicazione.
4. Apri l'URL indicato da Pages in Safari oppure Chrome. Per l'installazione usa Aggiungi a schermata Home oppure Installa app, se disponibile.

## Note per il collaudo
Questa versione è separata dalle app Android/iOS e non modifica il loro codice o i loro abbonamenti. È una web app di collaudo senza login e senza Firebase. Il sito pubblico non è protetto da password. È richiesto ai motori di non indicizzarlo, ma questo non garantisce riservatezza.
I dati restano nell'archivio IndexedDB del browser. Esporta periodicamente il JSON e verifica che sia salvato su un supporto o cloud personale. Il manifest e il service worker predispongono l'uso offline dopo il primo caricamento online. La cancellazione dei dati del browser può cancellare l'archivio. Verifica con dati fittizi tutte le funzioni prima di usare dati reali.
La protezione biometrica e gli abbonamenti degli store sono funzioni delle app native e non di questa copia web.
