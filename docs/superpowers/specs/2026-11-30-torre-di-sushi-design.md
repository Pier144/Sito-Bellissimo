# Torre di Sushi — design

Sotto-sito in `torre-sushi/` (Safari Hunter resta su `index.html`).
Gioco "stacker" per telefono: un sushi scorre avanti e indietro, si tocca per
farlo cadere sulla torre; la parte che sporge viene tagliata. Quattro livelli
con obiettivo; superato l'ultimo si sblocca un buono: chi vince offre una cena
a chi le ha dato il biscotto della fortuna (l'Oracolo).

## Vincoli

- Zero dipendenze esterne: `torre-sushi/index.html` + script in `js/` +
  immagini in `img/`. Funziona aperto da GitHub Pages o da un server statico.
- Pensato per il telefono in verticale; da PC si gioca con clic e barra spaziatrice.
- Nessun log, nessuna telemetria, nessuna stampa in console.
- Suoni sintetizzati con WebAudio, nessun file audio.
- Progressi in `localStorage` (con try/catch: se manca, si riparte da zero).

## Stile grafico (scelto con l'anteprima)

- **Pezzi**: sushi kawaii vettoriali disegnati in canvas, con faccine che
  cambiano umore (neutro, felice sul "Perfetto!", paura quando vengono tagliati
  o la torre crolla, stordito col wasabi). Si disegnano a qualsiasi larghezza.
- **Sfondi e piatto**: pixel art generata con Tripo Studio, ridotta a 240 px di
  larghezza (1 px = 1,5 unita' di mondo) e ingrandita senza sfumature.
- **Testi**: font pixel 5x7 disegnato in codice, con celle intere in pixel del
  dispositivo (nitido). Punteggio, scritte, menu, buono.
- Mondo largo 360 unita'; altezza dal rapporto dello schermo.

## Livelli

| # | Ristorante (sfondo) | Obiettivo | Velocita' (unita'/s) | Novita' |
|---|---|---|---|---|
| 1 | Mattina | 12 pezzi | 140, +6 a pezzo, max 240 | solo i 5 sushi base |
| 2 | Kaiten | 16 | 160, +7, max 280 | uramaki gigante |
| 3 | Tramonto | 20 | 180, +8, max 310 | + wasabi, bacchette d'oro |
| 4 | Fiume (romantico, a lume di candela) | 25 | 200, +8, max 340 | + cambio di direzione |

Il livello 1 e' sempre aperto; ogni livello superato apre il successivo.

## Regole

- Pezzo alto 36, torre che parte larga 200, sul piatto poggiato al bancone
  dello sfondo (frazione `banco` misurata a mano per ogni sfondo).
- Il pezzo scorre tra -30% e +70% della propria larghezza fuori dallo schermo e
  rimbalza ai bordi. Tocco = cade.
- Atterraggio: sovrapposizione col pezzo sotto. Nessuna sovrapposizione = crollo.
  Scarto entro 5 unita' = **Perfetto**: si allinea, combo +1, dalla terza combo
  di fila la torre si riallarga di 10 (max 200). Altrimenti si taglia: resta la
  parte sovrapposta, quella che sporge cade di lato; combo a zero.
- **Pezzi speciali** (dal livello indicato, ~12% di probabilita', mai due di fila,
  mai il primo pezzo):
  - *Uramaki gigante* (dal 2): arriva largo quanto la torre +40 (max 200).
  - *Wasabi* (dal 3): appena posato, per 3 s lo schermo trema (oscillazione di
    qualche unita' su torre e pezzo mobile); faccine stordite.
  - *Bacchette d'oro* (dal 3): il pezzo successivo atterra sempre Perfetto.
- **Cambio di direzione** (livello 4): il 25% dei pezzi inverte la corsa una
  volta, in un punto a caso.
- **Crollo**: animazione di caduta, "Crollata!", record del livello; Riprova o Menu.
- **Vittoria**: al pezzo numero `obiettivo` parte la festa (coriandoli pixel e
  jingle), si sblocca il livello successivo; Avanti o Menu. Dopo il livello 4
  la festa porta al **buono**.

## Schermate (tutte disegnate nel canvas)

- **Menu**: titolo "Torre di Sushi" in font pixel, 4 cartoline con lo sfondo in
  miniatura, nome, obiettivo e record; quelle bloccate sono scure con lucchetto.
  Quando sbloccato, il biglietto del buono. Interruttore del suono.
- **Partita**: in alto il numero di pezzi e l'obiettivo (`7 / 12`) con una barra
  di avanzamento pixel; pulsante pausa/menu nell'angolo.
- **Fine livello**: pannello pixel con titolo, pezzi, record e due pulsanti.
- **Buono**: scontrino pixel del "Sushi bar la Torre" (scelto tra 5 varianti):
  livelli 4/4, pezzi impilati, "TOTALE 1 CENA", il messaggio "Ora che ti sei
  dimostrata una maestra di sushi, devi offrire una cena a chi ti ha dato quel
  biscotto della fortuna!", codice a barre e timbro "DA OFFRIRE".
  Pulsante "Salva / Condividi": crea un PNG del buono e usa la condivisione
  nativa del telefono (Web Share con file) se c'e', altrimenti lo scarica.

## Salvataggio (`localStorage`, chiave `torre-sushi`)

`{ sbloccato: 1..4, record: {1: n, ...}, buono: bool, suono: bool }`.
`#reset` nell'URL azzera tutto. `#livello4` apre tutti i livelli (per provare il finale).

## Struttura del codice

Script classici senza build, namespace globale `TORRE`.

- `js/regole.js` — logica pura, nessun DOM: configurazione dei livelli, stato
  della partita, avanzamento (`passo(stato, dt)`), tocco, atterraggio con
  taglio/perfetto/combo, speciali, vittoria/crollo. Il caso e' iniettato
  (funzione `rnd`), cosi' i test sono deterministici. Esportato anche per Node.
- `js/salvataggio.js` — lettura/scrittura del salvataggio, reset.
- `js/disegno.js` — sushi kawaii, sfondi, piatto, font 5x7, HUD, pannelli,
  menu, buono, coriandoli.
- `js/audio.js` — effetti (caduta, taglio, perfetto, crollo, speciale) e jingle.
- `js/gioco.js` — canvas, ridimensionamento, ciclo, input, telecamera, macchina
  a stati delle schermate e pulsanti (zone toccabili).
- `test/regole.test.js` — `node --test`.

Asset: `img/sfondi/{mattina,kaiten,tramonto,fiume}.png` (240 px), `img/piatto.png`.
Gli originali di Tripo restano in `torre-sushi/ref/` (ignorato da git) con lo
script `tools/asset_pixel.py` che li converte. L'anteprima degli stili e gli
asset non usati si eliminano a lavoro finito.

## Verifica

- `node --test torre-sushi/test` per le regole.
- Browser in vista telefono: menu, livello 1 completo, crollo, sblocco, finale
  con `#livello4`, buono e salvataggio dopo ricarica.
- Link Tailscale (`tailscale serve` sulla 8444) per la prova sul telefono vero.
