# Torre di Sushi — piano di implementazione

> **Per chi esegue:** passi con checkbox (`- [ ]`). Eseguito in sessione (superpowers:executing-plans):
> il codice di disegno riprende quello gia' scritto e provato nell'anteprima degli stili.

**Goal:** sotto-sito `torre-sushi/` giocabile da telefono: 4 livelli con obiettivo, pezzi speciali,
salvataggio, buono finale per Pier.

**Architecture:** script classici senza build sotto il namespace `TORRE`. La logica pura
(`regole.js`) non tocca DOM ne' canvas, riceve il caso come funzione `rnd` ed e' testata con
`node --test`. Disegno, audio, salvataggio e ciclo di gioco stanno in file separati e si verificano
nel browser.

**Tech Stack:** HTML5 canvas, JavaScript ES2017 (niente moduli), WebAudio, Node 24 (`node --test`),
Python 3.13 + Pillow solo per convertire gli asset.

**Spec:** `docs/superpowers/specs/2026-11-30-torre-di-sushi-design.md`

---

## File

| File | Responsabilita' |
|---|---|
| `torre-sushi/js/regole.js` | livelli, costanti, stato partita, `nuovaPartita`, `tocca`, `passo`, eventi |
| `torre-sushi/test/regole.test.js` | test delle regole |
| `torre-sushi/js/salvataggio.js` | `carica()`, `salva()`, `#reset`, `#livello4` |
| `torre-sushi/js/disegno.js` | sushi kawaii, sfondo/piatto pixel, font 5x7, HUD, pannelli, menu, buono, coriandoli |
| `torre-sushi/js/audio.js` | effetti e jingle WebAudio, on/off |
| `torre-sushi/js/gioco.js` | canvas, resize, loop, input, telecamera, detriti, schermate, pulsanti |
| `torre-sushi/index.html` | pagina a schermo intero |
| `torre-sushi/img/sfondi/{mattina,kaiten,tramonto,fiume}.png`, `img/piatto.png` | asset |
| `torre-sushi/tools/asset_pixel.py` | conversione degli originali Tripo in `ref/` |
| `README.md` | sezione del sotto-sito |

Da eliminare a fine lavoro: `anteprima.html`, `js/stile-*.js`, `js/demo.js`, `img/pixel/*` (tranne il
piatto, spostato), `img/sfondi/<n>.png`, `img/sfondo-*.{png,webp}`.

## API di `regole.js`

```js
TORRE.C        // costanti: W 360, H_PEZZO 36, W_INIZIO 200, STACCO 70, GRAVITA 2600,
               // PERFETTO 5, ALLARGA 10, GIGANTE 40, P_SPECIALE 0.12, WASABI_S 3
TORRE.LIVELLI  // [{n, nome, sfondo, obiettivo, vel, acc, velMax, speciali:[...], cambio}]
TORRE.nuovaPartita(n, rnd) -> s   // y del mondo: 0 = piano del piatto, verso l'alto negativo
TORRE.tocca(s)                    // 'gioca' -> 'cade' (con bacchette: si allinea alla cima)
TORRE.passo(s, dt)                // avanza; aggiunge eventi in s.eventi
// s.stato: 'gioca' | 'cade' | 'crollo' | 'vinto'
// eventi: {tipo:'caduta'} {tipo:'perfetto', combo} {tipo:'taglio', detrito:{tipo,x,y,w,h,ox,ow}}
//         {tipo:'speciale', nome} {tipo:'crollo'} {tipo:'vittoria'}
// pezzi: {tipo, x, y, w, h, umore, umoreT, sqT, gigante?}
```

## Chunk 1: regole (TDD)

### Task 1: test delle regole

- [ ] Scrivere `test/regole.test.js` con `node:test` e `assert`, caricando `../js/regole.js` (che
  esporta `module.exports = TORRE` se `module` esiste). Helper: `cadi(s)` = `tocca` + `passo(s, 1/60)`
  finche' lo stato e' `'cade'` (max 300 passi). Casi:
  1. partita nuova: 1 pezzo base largo 200 centrato (x 80), mobile largo 200, stato `gioca`.
  2. caduta allineata: evento `perfetto`, combo 1, punti 1, nuovo mobile sopra la torre.
  3. caduta spostata di 30: evento `taglio`, cima larga 170, detrito largo 30, combo 0.
  4. caduta fuori dalla torre: stato `crollo`, evento `crollo`.
  5. tre perfetti di fila su torre larga 150: la terza cima e' larga 160.
  6. al pezzo numero `obiettivo` lo stato diventa `vinto` con evento `vittoria`.
  7. livello 1 con `rnd = () => 0`: mai pezzi speciali; livello 2 con `rnd = () => 0`: il secondo
     mobile e' un uramaki gigante (largo min(200, cima + 40)).
  8. bacchette (livello 3): dopo averle posate, il pezzo seguente atterra perfetto anche se spostato.
  9. wasabi posato: `s.wasabi` = 3 e cala con `passo`; le facce della torre diventano `stordito`.
  10. livello 4 con cambio forzato: il mobile inverte la direzione una volta.
  11. velocita': `vel + acc * punti`, mai oltre `velMax`.
- [ ] `node --test torre-sushi/test` -> FAIL (regole.js non esiste).

### Task 2: `regole.js`

- [ ] Implementare l'API sopra (logica portata da `js/demo.js` dell'anteprima, con livelli, speciali,
  vittoria e `rnd` iniettato). Ordine delle chiamate a `rnd` in `nuovoMobile`: tipo, poi (se ammesso)
  probabilita' speciale e scelta dello speciale, poi (livello 4) cambio e istante del cambio.
- [ ] `node --test torre-sushi/test` -> PASS.
- [ ] Commit "Torre di Sushi: regole con test".

## Chunk 2: asset, salvataggio, audio, disegno

### Task 3: asset finali
- [ ] `tools/asset_pixel.py`: aggiungere l'uscita con i nomi finali (`img/sfondi/mattina.png` da
  `ref/sfondo-pixel-1.png`, `kaiten` da `-4`, `tramonto` da `-5`, `fiume` da `-9`; `img/piatto.png`).
- [ ] Eseguire lo script; controllare dimensioni (240x420, piatto 176x52).

### Task 4: `salvataggio.js`
- [ ] `TORRE.salvataggio.carica()` -> `{sbloccato, record, buono, suono}` con default; `salva(d)`;
  gestione di `#reset` e `#livello4` (poi l'hash viene tolto con `history.replaceState`).

### Task 5: `audio.js`
- [ ] `TORRE.audio.sblocca()`, `suona(nome)` per caduta/taglio/perfetto/crollo/speciale/vittoria,
  `attivo` on/off. Suoni morbidi dell'anteprima, jingle di vittoria a 6 note.

### Task 6: `disegno.js`
- [ ] Portare dall'anteprima: corpi e faccine kawaii (`stile-kawaii.js`), sfondo/piatto pixel e font
  5x7 (`stile-misto.js`). Aggiungere: HUD con `n / obiettivo` e barra, pannelli con pulsanti,
  cartoline del menu, buono, coriandoli. Ogni funzione riceve `(c, v, ...)` con `v = {W, H, k}`.

## Chunk 3: gioco e consegna

### Task 7: `gioco.js` + `index.html`
- [ ] Canvas a schermo intero (DPR max 2), mondo largo 360, telecamera che segue la cima.
- [ ] Stati: `menu` -> `gioco` -> (`fine` | `festa`) -> `menu`/livello dopo; `buono`.
- [ ] Pulsanti come rettangoli toccabili restituiti dal disegno; tocco/clic/spazio.
- [ ] Eventi delle regole -> suoni, popup "Perfetto!", detriti animati, tremolio del wasabi.
- [ ] Vittoria: aggiorna record e `sbloccato`; dopo il livello 4 `buono = true` e schermata buono.
- [ ] Buono: PNG da un canvas fuori schermo, `navigator.share({files})` se possibile, altrimenti download.

### Task 8: pulizia, README, verifica
- [ ] Eliminare i file dell'anteprima e gli asset non usati; `.gitignore` gia' esclude `ref/`.
- [ ] README: sezione "Torre di Sushi".
- [ ] `node --test torre-sushi/test`; browser in vista telefono: menu, livello 1 completo, crollo,
  riprova, sblocco, `#livello4`, buono, ricarica con salvataggio. Console senza errori.
- [ ] Commit; link Tailscale per la prova sul telefono.
