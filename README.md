# Sito-Bellissimo

Scherzo tra amici. Finto gioco "Safari Hunter": nella savana passa una zebra
alla volta (ogni tanto cambia idea e torna indietro) e bisogna abbatterne 6.
Dalla prima alla quinta vanno sempre più veloci; la sesta è la foto
scontornata (`assets/ultima-zebra.webp`), che corre alla velocità della
seconda. Presa quella, compare "Caccia completata!".

Pagina singola, zero dipendenze: apri `index.html`. Funziona con mouse e
touch (pensato soprattutto per il telefono).

Le zebre sono disegnate in SVG dentro la pagina e non con l'emoji 🦓, perché
l'emoji guarda in versi diversi a seconda del telefono. L'unico suono è lo
sparo, sintetizzato con WebAudio.

Sotto il pulsante "Caccia!" e sotto "Rigioca" c'è la sezione "Gli altri
mini-siti" con i link a tutte le cartelle qui sotto. Per aggiungerne uno basta
una riga nella lista `SITES` in fondo a `index.html`.

## Scherzi precedenti

Ripristinati così com'erano, ognuno nella sua cartella con i suoi file:

- `premio/`: finto sito "HAI VINTO!!!" (ruota truccata, captcha con gli
  iPhone, termini con l'addebito di 1799,99€ e ka-ching finale).
- `verifica/`: finta verifica anti-bot, 30 clic poi gif "Puzzona" a schermo
  intero col vine boom.

## Aula

`aula/`: finto video verticale. Si preme play (serve anche a sbloccare
l'audio), una lezione in cerchio in aula con 20 compagni disegnati in SVG e
lei al centro del fondo come foto scontornata (`aula/assets/lei.webp`). Dopo
8 secondi tutti si girano verso di lei, la camera zooma con l'occhio di bue
e parte `aula/assets/audio.mp3` (audio del TikTok, tagliato prima della
sigla finale, normalizzato e spinto oltre il 100% con WebAudio).

## Anime Studio (`anime-runner/`)

Pagina per telefono per generare immagini di personaggi anime con **ComfyUI**.
Si sceglie un personaggio (Gojo, Sung Jin-Woo o "Custom" con descrizione
libera), lo stile, il formato (da 9:16 a 16:9) e si tocca "Genera". La pagina
manda il workflow a ComfyUI (`POST /prompt`), controlla `GET /history/<id>`
finché l'immagine è pronta e la mostra da `/view`.

- **Anime**: MILF-Soup v3, base Anima (30 passi, cfg 4,5, er_sde), ~1,2 MP.
  Con lo stile Anime, se la descrizione nomina Jin-Woo si aggiunge da solo il
  LoRA `jin-woo-sung-s2-anima-lora-nochekaiser` (Civitai 2946262, per Anima)
  con la sua parola chiave `jin-woo sung` (lista `LORAS` nella pagina).
- **Realistico**: LUSTIFY Krea2 fp8 (8 passi, cfg 1), ~1,5 MP.

"Genera" si può premere più volte di fila: ogni pressione aggiunge una
generazione alla **coda** (anche con personaggio, stile o formato diversi).
ComfyUI le fa una alla volta; nella sezione "Coda" ognuna mostra il suo stato
(in coda con la posizione, in corso coi secondi, fatta, annullata, errore),
con ✕ per toglierla dalla coda o interromperla se è già partita. Toccando una
finita la si rivede in grande; "Pulisci" toglie dalla lista quelle finite. La
lista vive solo nella pagina: ricaricando sparisce (le immagini restano nella
galleria).

I due workflow sono in `buildWorkflow()` (solo nodi base di ComfyUI) e salvano
in `output/Anime Studio/` sul PC.

Sotto il risultato c'è "Le tue immagini": tutte le immagini già salvate in
quella cartella, dalla più recente, con anteprime leggere (24 alla volta,
"Mostra altre" per le precedenti). Toccandone una si apre a schermo intero
con "Salva" e "Togli dalla galleria": l'immagine sparisce dalla pagina ma
resta sul PC, spostata in `output/Anime Studio/Tolte dalla galleria/` (da lì
la pagina non la può più vedere). L'elenco viene dalla cartella sul PC:
nessuna cronologia salvata a parte.

Collegamento: la pagina (https su GitHub Pages) parla con un piccolo
intermediario sul PC esposto con Tailscale Funnel. L'intermediario lascia
passare solo `system_stats`, `galleria`, `nascondi`, `coda`, `annulla`, `prompt` (solo i nodi di questi workflow e solo
salvataggi in `Anime Studio/`), `history` e `view` delle immagini di quella
cartella, e risponde solo se nel percorso c'è la chiave. L'indirizzo completo
(con la chiave) è già nel codice (`DEFAULT_URL`), quindi la pagina si collega
da sola; nel campo sotto ⚙️ se ne può mettere un altro, che resta nel
`localStorage` del telefono. Se la chiave cambia sul PC va aggiornato
`DEFAULT_URL`. Sul PC devono essere accesi ComfyUI e
l'intermediario.

(La cartella conserva il vecchio nome `anime-runner/` così i link già
condivisi restano validi; prima era un runner a corsie, ora sostituito.)

## L'Oracolo (`oracolo/`)

Biscotto della fortuna sotto un cielo stellato. Si tocca il biscotto, che
trema, si spezza col "crack" (sintetizzato con WebAudio) e tira fuori il
bigliettino; sotto compare la pergamena con la profezia e tre voti a stelle.

Le profezie del biscotto sono nella
lista `PROFEZIE` in fondo a `oracolo/index.html`: il primo giorno esce la prima,
poi una a caso al giorno (la stessa per tutto il giorno, mai uguale a quella
del giorno prima), con voti di Amore, Soldi e Salute sempre diversi. Il giorno
del primo accesso resta nel `localStorage`.

Dal 30 novembre 2026 il biscotto contiene la "Profezia speciale": annuncia una
grande sfida con un premio e ha il pulsante "Accetta la sfida" che porta alla
Torre di Sushi. Resta finche' non si accetta la sfida; il giorno dopo
l'accettazione tornano le profezie normali.

Le profezie per un giorno preciso (sorprese, compleanni) stanno in `SPECIALI`, con
la data come chiave: valgono solo quel giorno e hanno la precedenza sulla sfida.

Per ricominciare dalla prima profezia (e riproporre la sfida): apri `oracolo/#reset` e ricarica.

## Torre di Sushi (`torre-sushi/`)

Gioco "stacker" per telefono: un sushi kawaii scorre avanti e indietro, si tocca
per farlo cadere sulla torre e la parte che sporge viene tagliata. Centrandolo
bene esce "Perfetto!": dalla terza combo di fila la torre si riallarga.
Quattro livelli con obiettivo, ognuno col suo ristorante in pixel art:
Mattina (12 pezzi), Kaiten (16, uramaki gigante), Tramonto (20, wasabi che fa
tremare tutto e bacchette d'oro che regalano un perfetto) e Fiume (25, il pezzo
a volte cambia direzione). Superato l'ultimo si sblocca il premio: uno
scontrino del "Sushi bar la Torre" con "totale 1 cena" da offrire a chi le ha
dato il biscotto della fortuna, da condividere come immagine.

Sfondi e piatto generati con Tripo Studio (originali in `torre-sushi/ref/`,
fuori da git) e ridotti a 240 px da `tools/asset_pixel.py`; sushi, testi in
font pixel 5x7 e interfaccia disegnati in canvas; suoni con WebAudio.
Progressi nel `localStorage`. La logica e' in `js/regole.js`, testata con
`node --test "torre-sushi/test/*.test.js"`.

Per ricominciare da zero: `torre-sushi/#reset`. Per provare subito il finale:
`torre-sushi/#livello4` (apre tutti i livelli).

## Red Flag Rally (`red-flag/`)

Gioco di guida in 3D per telefono e PC. Un giro di circa 3 minuti in un canyon
con il KARST X4 (dalla raccolta Veicoli) per prendere 4 bandiere rosse. L'auto
accelera e frena da sola, si sterza trascinando il pollice o con le frecce.
Le bandiere stanno ferme ma non si possono mancare: passandoci accanto, a
qualunque distanza, volano da sole sul portapacchi e ci restano. Al traguardo
arrivano i complimenti (nel circo con la frase `esito` di `MAPPA`).
Ci sono quattro rampe (la seconda bandiera si prende in volo), un nitro che si
carica tenendo stretta la curva e parte raddrizzando, con le fiamme da sotto
l'auto, il sole che tramonta
durante il giro e una musica che aggiunge uno strumento a ogni bandiera. A meta'
giro, nella gola, parte una frana: massi da schivare, altri che saltano sopra il
tetto e un pilastro che crolla dietro l'auto, ripreso al rallentatore. Tre conche di
fango riempiono i tratti vuoti: rallentano poco, schizzano e sporcano l'auto fino al
traguardo. Presa l'ultima bandiera il nitro resta acceso fino all'arrivo.

- `js/pista.js`: tracciato (lista `PUNTI`), rampe (`RAMPE`), fango (`CONCHE`) e terreno, solo calcoli; `js/guida.js`:
  fisica, salti, turbo e bandiere (lista `BANDIERE`, `VMAX` per la durata del giro).
- `js/frana.js`: quando e dove cade ogni masso (solo calcoli), `js/crollo.js` la parte visiva.
- `js/mondo.js` canyon e cielo, `js/auto.js` veicolo, `js/effetti.js` bandiere e
  particelle, `js/suono.js` suoni sintetizzati, `js/cambio.js` marce simulate per
  il motore, `js/brani.js` la musica da file (`deserto_b`,
  surf rock), `js/musica.js` quella sintetizzata di riserva se i file non si caricano, `js/gioco.js` tutto il resto.
- Musica generata in locale: `strumenti/musica_ai.py` la chiede a ComfyUI (ACE-Step 1.5),
  `strumenti/prepara_musica.py` ne ricava un giro senza giunta diviso in 4 strati in
  `musica/`. Il brano si sceglie con `usaBrano` in fondo a `js/gioco.js`.
  `strumenti/prepara_finale.py` ricava dalle ultime battute dello stesso brano la chiusura del
  traguardo (`_fine.mp3`), che entra a tempo; i complimenti compaiono sull'ultimo colpo.
- Sul telefono il primo tocco apre il gioco a schermo intero. Su iPhone Safari non lo
  permette, li' serve aggiungere la pagina alla schermata Home.
- `lib/` contiene three.js r183 (licenza MIT), servito da qui. Unico mini-sito con una libreria.
- `dati/karst.bin.gz` e' la versione leggera dell'auto (1,5 MB). Per rifarla, o per
  un altro veicolo, si usa `strumenti/esporta_leggera.py` con Blender (istruzioni in
  testa al file) e poi si comprime il risultato con `gzip -9`. Il vecchio `esporta_auto.py` non porta le parti mobili.

### La scelta del veicolo

La pagina principale e' il garage: prima di partire si sceglie tra undici veicoli della
raccolta e una macchina da clown. Il vecchio indirizzo `red-flag/garage/` rimanda qui e si porta dietro il veicolo. Aggiungendo
`#fendente`, `#onagro` e cosi' via si apre la pagina con quel veicolo gia' pronto;
senza, torna l'ultimo usato. Si cambia anche dalla pausa e dal traguardo.

- `js/veicoli.js`: elenco, testi e carattere di ognuno (velocita', presa, fuoristrada,
  fango, ingombro, peso). Chi ha `peso` da 3 in su sbriciola i massi della frana.
- `dati/<id>.bin.gz`: modelli da 1,1-1,5 MB, scaricati solo quando si scelgono. Si rifanno con
  `strumenti/esporta_leggera.py`, che parte da `web/modello_tel.glb` del veicolo, piu' `gzip -9`.
- `dati/pieni/<id>.bin.gz`: gli stessi veicoli senza semplificazioni, solo per i computer. Si parte sempre dal modello leggero e quello
  intero lo sostituisce appena arriva, anche in corsa (`migliora` in `js/gioco.js`). Se disegnarlo costa piu' di 13 ms si torna al leggero
  fino alla chiusura della scheda, `?leggeri` nell'indirizzo lo impone. Il telefono non li scarica mai. Si rifanno con lo stesso
  `esporta_leggera.py` e la parola `pieno` in fondo, che toglie solo i triangoli invisibili da fuori. La Pernacchia ha un modello solo.
- Le torrette a tiro diretto si modellano un po' di lato, e l'esportatore le raddrizza: in corsa puntano avanti.
- La CIRCO Pernacchia (`#clown`) nasce tutta da `strumenti/clown.py`, che scrive modello e profilo. `clown: true`
  le da' trombetta, pernacchia del nitro, coriandoli e molleggio; chiavetta e palloncini sono i `mobili` del file.
- `js/aerodinamica.js` muove le parti mobili (ala della Fendente, snorkel della KARST X4, scudi dello Scuto, drone del Velite
  e cosi' via) secondo velocita', freno, nitro, terreno, buio e soste. `servo()` in `js/suono.js` ne fa il ronzio. E' una copia di
  quello in `Veicoli/visualizzatore/pagina/guida/`, i due vanno tenuti uguali. Le parti sono la voce `aero` del file del modello.
- `img/garage/<id>.webp`: profili tutti alla stessa scala.
- A ogni pubblicazione si alza `?v=` in `index.html` e `circo/index.html` di `red-flag/`, altrimenti
  per dieci minuti il browser puo' mescolare file vecchi e nuovi. Una prova controlla che siano uguali.
- `js/motore.js` viene dal visualizzatore dei Veicoli e `js/voce.worker.js` ne ricava i giri di
  motore di V12, V8 e diesel. Le KARST, il Velite e il MAGLIO usano la voce a scoppi del gioco.

### I modelli da vicino (`red-flag/modelli/`)

Il visualizzatore dei Veicoli in versione fissa, senza server: si arriva dal garage con "Guarda il modello da vicino" e si torna
con "Torna al gioco", sempre con lo stesso veicolo. Dentro ci sono interni, animazioni, argilla e prova di guida. Mancano
topologia, mondi e texture di ComfyUI, che peserebbero troppo.

- **Non si modifica a mano.** Nasce tutto da `strumenti/porta_modelli.py`, che legge la cartella `Veicoli`. Dopo un cambio al
  visualizzatore `python red-flag/strumenti/porta_modelli.py VERSIONE pagina`, dopo un cambio a un veicolo lo stesso comando con il nome della
  cartella al posto di `pagina`. VERSIONE e' lo stesso numero di `?v=` delle altre pagine.
- Ogni veicolo pesa circa 11 MB. Modello e luce sono compressi con gzip e li apre `sito.js` nel browser.
- `CARTELLE` in `js/veicoli.js` dice a quale cartella corrisponde ogni veicolo del gioco. La Pernacchia non ce l'ha e il collegamento sparisce.

### Il gran circo (`red-flag/circo/`)

La seconda mappa, un tendone largo 690 metri con la strada che sale a spirale fino a 61 metri
passando sopra se stessa. Si sceglie dal garage con "Canyon" e "Gran circo". La pagina e' quella
del garage: cambia solo la mappa dei moduli, che mette `js/circo/` al posto di `pista.js`, `mondo.js` e `crollo.js`.

- `js/circo/pista.js`: tracciato, rampe (`RAMPE`, le quattro in quota hanno sotto una rete), torte alla panna
  (`CONCHE`), gobbe e zona dei giocolieri (`ZONA_FRANA`, con la logica di `js/frana.js` senza la torre). La strada piu' vicina si
  cerca attorno a dove si e' gia', altrimenti si finirebbe sul piano sbagliato.
- `js/circo/mondo.js`: tendone, pubblico disegnato nello shader, strade, luci e scenografie in movimento.
  `js/circo/crollo.js`: le palle giganti dei giocolieri.
- `dati/circo.bin.gz` nasce da `strumenti/circo.py` (faccione, giocolieri, animali, giostra, ruota panoramica).
  `strumenti/forme.py` ha le forme in comune con `clown.py`.
- Due scene speciali, il cannone che spara l'auto e il buio in sala. `js/circo/scene.js` ha la logica (si prova
  con node), `js/circo/teatro.js` camere, luci e suoni. Nel canyon `js/scene.js` e' un segnaposto vuoto.
- La musica e' `gran_circo`. Divisa in strati suonava male, quindi `strumenti/prepara_intero.py` la tiene intera,
  la equalizza e a ogni bandiera aggiunge percussioni; la chiusura la ricava `prepara_finale.py`.
- `MAPPA` in ogni `pista.js` dice al gioco brano, scritte e suoni; `LUCE` e `TINTA` in ogni `mondo.js` luci e colori.

Serve un server, anche locale (`python -m http.server`): aprendo il file a mano i
moduli non partono. Prove con piloti automatici, compreso uno che schiva le
bandiere: `node --test "red-flag/test/*.test.mjs"`.

## Fiori (`fiori/`)

Un mazzo di fiori "scritto in codice" da regalare. I fiori sono disegnati in
canvas (`js/disegni.js`: gigli, rose, gigli ragno, girasoli, lavanda, ortensie,
un mazzo misto e due bouquet incartati, uno di girasoli con margherite, grano,
eucalipto e nebbiolina e uno di rose bianche, avorio e cipria con boccioli) su una tela nascosta, che `js/resa.js` ridisegna a ogni
fotogramma in due stili:

- **ASCII**: caratteri colorati, piu' fitti dove il fiore e' piu' pieno e
  luminoso; all'ingresso crescono dal manico verso l'alto rimescolandosi.
- **Punti**: nuvola di punti che arriva a sciame da tutto lo schermo, con le
  fibre chiare sui bordi dei petali.

Il mazzo ondeggia al vento, il dito (o il mouse) spinge via i caratteri e i
punti che poi tornano a posto lasciando le scie, un tocco veloce li fa
sparpagliare e ogni tanto una "scansione" di righe lo attraversa. 📷 salva (o
condivide dal telefono) l'immagine con la dedica. Da PC: frecce per cambiare
fiore, spazio per cambiare stile.

Il pulsante con i quattro angoli mette il mazzo **a schermo intero**: spariscono
scritte e pulsanti, il mazzo si ingrandisce (puo' sfiorare i bordi) e, dove il
browser lo permette (Android, PC; non iPhone), spariscono anche le sue barre.
Si esce col pulsante in alto a destra, con Esc o col tasto indietro; da PC `F`
entra ed esce.

La dedica si scrive nel link, cosi' ognuna ha il suo:

- `fiori/?per=Nome` mette il nome sotto "un mazzo per";
- `&msg=...` aggiunge il biglietto 💌 (a capo con `%0A`), `&da=...` la firma;
- `&fiore=` sceglie il mazzo iniziale (`mazzo`, `solare` = bouquet di
  girasoli, `rosebianche`, `giglio`, `rosa`, `ragno`, `girasole`, `lavanda`, `ortensia`) e `&modo=punti` lo stile iniziale;
- `&solo=1` mostra solo quel fiore: sparisce la scelta degli altri mazzi.

Per non scrivere i parametri a mano c'e' **`fiori/crea.html`**: si scrivono
nome, fiore, stile, biglietto e firma, si vede l'anteprima (toccabile) in un
telefono finto e si copia il link o lo si manda con WhatsApp/Condividi. La
firma resta salvata nel `localStorage` per la volta dopo.

Esempio: `fiori/?per=Nome&fiore=giglio&msg=Questi%20non%20appassiscono&da=Firma`.

### Effetti (`fiori/prove.html`)

Tutti **accesi per tutti** tranne le foto; ognuno si spegne dal link con `=0`
(`motore=cpu` per il motore a mano). `prove.html` apre il mazzo spegnendo un
effetto alla volta, in ASCII e in Punti, con `debug=1` che mostra fps,
millisecondi di calcolo e numero di elementi.

- **motore WebGL** (`PennelloGL` in `js/resa.js`) al posto dei pixel scritti a
  mano (`PennelloCPU`), con bagliore vero a piu' passate. Se WebGL manca si
  torna da soli al motore a mano, e allora il dettaglio in piu' resta spento.
- `fine`: caratteri piu' piccoli e ~2,5 volte i punti (solo con WebGL).
- `forma`: in ASCII, sui contorni caratteri orientati `- \ | /` (Sobel sui valori delle celle).
- `profondita`: piccola rotazione 3D del mazzo (circa 11 gradi di lato e 7 in
  avanti/indietro, con prospettiva) seguendo il giroscopio, o il mouse in modo
  piu' leggero. Ogni elemento ha una profondita' a cupola: le corolle al centro
  sporgono e i bordi arretrano. Su iPhone i dati arrivano dopo il permesso,
  chiesto al primo tocco.
- `petali`: petali che si staccano e cadono, altri a ogni tocco.
- `suono`: campanelle pentatoniche sintetizzate (`js/suono.js`) al tocco e trascinando.
- `foto=1` (spento): usa `img/<fiore>.webp|png|jpg` al posto del disegno
  (sfondo nero tolto da solo; istruzioni in `fiori/img/LEGGIMI.md`).

## Sbusta (`sbusta/`)

Un pacchetto di carte fatte con foto. Si scorre il dito lungo il bordo (o si
tocca) e la busta si strappa, le carte escono, si girano una alla volta e alla
fine restano tutte sul tavolo, da toccare per rivederle in grande.

Ogni pacchetto e' una sottocartella con un nome difficile da indovinare e il suo
indirizzo; le pagine non si citano tra loro e non stanno nella lista `SITES`.
**Il repository e' pubblico: niente foto o testi personali in queste cartelle.**

- `sbusta/<codice>/index.html`: colori, testi e carte (lista `PACCHETTO.carte`).
  Una carta senza `foto` usa un'illustrazione segnaposto. `tipo` puo' essere
  `rara` (riflessi) o `unica` (foto a tutta carta, di solito l'ultima).
  Con `cifrato: true` al posto di `carte`, le carte arrivano da `carte.bin`.
- `sbusta/<codice>/disegno.js`: stampa della busta, retro delle carte, scintille.
- `sbusta/js/busta.js`: la lamina in WebGL2 (pieghe, riflessi, strappo che segue
  il dito); senza WebGL2 resta una busta piatta che si apre lo stesso.
- `sbusta/js/motore.js`: gesti, carte e passaggi; `suono.js`: suoni con WebAudio.

Carte vere, cifrate: foto, titoli e testi stanno in `sbusta/<codice>/carte.bin`
(AES-256-GCM, `js/apri.js` lo apre nel browser). La chiave sta solo nel link, dopo
il `#`; senza, la pagina dice che il pacchetto e' chiuso.
Gli originali, `carte.json` e `chiave.txt` stanno in `_privato/sbusta/<codice>/`,
fuori da git. Dopo ogni modifica: `python sbusta/strumenti/cifra.py <codice>`
(servono Pillow e cryptography; toglie i metadati, riusa la chiave esistente).
In `carte.json` ogni carta ha `foto` e, se servono, `titolo` e `testo` (senza, la carta
e' solo la foto), `tipo`, `posizione` del ritaglio e `ruota` in gradi.
