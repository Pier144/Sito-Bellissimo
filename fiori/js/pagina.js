/* La pagina: dedica dal link, scelta del fiore e dello stile, dito, biglietto, foto.
   Parametri del link (tutti facoltativi):
     ?per=Nome      a chi e' dedicato il mazzo
     &msg=...       testo del biglietto (compare il 💌)
     &da=...        firma del biglietto
     &fiore=giglio  mazzo iniziale (mazzo, solare, rosebianche, giglio, rosa, ragno, girasole, lavanda, ortensia)
     &modo=punti    stile iniziale (ascii o punti)
     &solo=1        mostra solo quel fiore, senza la scelta degli altri
   Effetti, tutti accesi tranne foto; si spengono con =0 (motore=cpu):
     &motore=cpu    disegno a mano invece che con la scheda grafica (WebGL)
     &fine=0        meno dettaglio (con la scheda grafica: caratteri piccoli, piu' punti)
     &forma=0       ASCII senza i caratteri orientati - / | \ sui contorni
     &profondita=0  il mazzo non si sposta inclinando il telefono (o col mouse)
     &petali=0      niente petali che cadono
     &suono=0       niente campanelle
     &foto=1        usa img/<fiore>.webp|png|jpg al posto del disegno, se c'e'
     &debug=1       fps e numeri in alto a sinistra (vedi prove.html)
   I link si preparano comodamente con crea.html. */
(function () {
  'use strict';

  const FIORI = [
    ['mazzo', 'Mazzo misto'],
    ['solare', 'Bouquet di girasoli'],
    ['rosebianche', 'Rose bianche'],
    ['giglio', 'Gigli'],
    ['rosa', 'Rose'],
    ['ragno', 'Gigli ragno'],
    ['girasole', 'Girasoli'],
    ['lavanda', 'Lavanda'],
    ['ortensia', 'Ortensie'],
  ];

  const $ = id => document.getElementById(id);
  const parametri = new URLSearchParams(location.search);
  const pulito = s => (s || '').trim().slice(0, 600);
  const per = pulito(parametri.get('per')).slice(0, 40);
  const msg = pulito(parametri.get('msg'));
  const da = pulito(parametri.get('da')).slice(0, 40);
  let fiore = FIORI.some(f => f[0] === parametri.get('fiore')) ? parametri.get('fiore') : 'mazzo';
  let modo = parametri.get('modo') === 'punti' ? 'punti' : 'ascii';
  const solo = parametri.get('solo') === '1';
  if (solo) document.body.classList.add('solo');
  // acceso se manca dal link, spento con =0
  const acceso = nome => parametri.get(nome) !== '0';
  const si = nome => parametri.get(nome) === '1';
  const opzioni = {
    motore: parametri.get('motore') === 'cpu' ? 'cpu' : 'gl',
    fine: acceso('fine'), forma: acceso('forma'), profondita: acceso('profondita'), petali: acceso('petali'), foto: si('foto'),
  };
  const suono = acceso('suono') && window.Suono;

  /* ---------- dedica ---------- */

  if (per) {
    $('titolo').innerHTML = '';
    const em = document.createElement('em');
    em.textContent = per;
    $('titolo').appendChild(em);
    document.title = 'Fiori per ' + per;
  }

  /* ---------- resa ---------- */

  const resa = window.Resa($('tela'), $('bagliore'), opzioni);

  function margini() {
    // a schermo intero il mazzo prende tutto lo spazio
    if (document.body.classList.contains('pieno')) return { alto: 14, basso: 14, pieno: true };
    const testa = $('testa').getBoundingClientRect();
    const piede = $('piede').getBoundingClientRect();
    return { alto: testa.bottom + 4, basso: window.innerHeight - piede.top + 26 };
  }

  /* ---------- scelte ---------- */

  const lista = $('fiori');
  for (const [id, nome] of FIORI) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.fiore = id;
    b.textContent = nome;
    b.addEventListener('click', () => scegli(id, modo));
    lista.appendChild(b);
  }
  document.querySelectorAll('.modi button').forEach(b => {
    b.addEventListener('click', () => scegli(fiore, b.dataset.modo));
  });

  function aggiornaBottoni() {
    lista.querySelectorAll('button').forEach(b => {
      const si = b.dataset.fiore === fiore;
      b.setAttribute('aria-pressed', si);
      if (si) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    });
    document.querySelectorAll('.modi button').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === modo));
  }

  function scegli(f, m) {
    if (f === fiore && m === modo) return;
    fiore = f; modo = m;
    aggiornaBottoni();
    resa.mostra(fiore, modo);
    if (suono) suono.cambio();
  }

  /* ---------- dito ---------- */

  const tela = $('tela');
  // col mouse gli effetti sono piu' leggeri che col dito
  const FORZA_MOUSE = 0.3;    // fiori che si scostano passandoci sopra
  const INCLINA_MOUSE = 0.55; // inclinazione del mazzo che segue il puntatore (era 1,6)
  let giu = null;
  tela.addEventListener('pointerdown', e => {
    giu = { x: e.clientX, y: e.clientY, t: performance.now(), mosso: false };
    tela.setPointerCapture(e.pointerId);
    resa.muoviDito(e.clientX, e.clientY, true);
    nascondiSuggerimento();
    if (suono) suono.prepara();
    if (opzioni.profondita) chiediGiroscopio();
  });
  tela.addEventListener('pointermove', e => {
    // col mouse i fiori reagiscono anche solo passandoci sopra
    const attivo = !!giu || e.pointerType === 'mouse';
    if (giu && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 10) giu.mosso = true;
    resa.muoviDito(e.clientX, e.clientY, attivo, giu ? 1 : FORZA_MOUSE);
    // trascinando si suonano le note, una ogni tanto
    if (suono && giu && giu.mosso) {
      const ora = performance.now();
      if (!giu.nota || (ora - giu.nota > 110 && Math.hypot(e.clientX - giu.nx, e.clientY - giu.ny) > 22)) {
        giu.nota = ora; giu.nx = e.clientX; giu.ny = e.clientY;
        suono.sfiora(e.clientY / innerHeight);
      }
    }
    // col mouse, senza giroscopio, l'inclinazione segue il puntatore
    if (opzioni.profondita && e.pointerType === 'mouse' && !giroscopioAttivo) {
      resa.inclina((e.clientX / innerWidth - 0.5) * INCLINA_MOUSE, (e.clientY / innerHeight - 0.5) * INCLINA_MOUSE);
    }
  });
  const fine = e => {
    if (giu && !giu.mosso && performance.now() - giu.t < 300) {
      resa.scoppio(e.clientX, e.clientY);
      if (suono) suono.tocco(e.clientY / innerHeight);
    }
    giu = null;
    resa.muoviDito(e.clientX, e.clientY, e.pointerType === 'mouse', FORZA_MOUSE);
  };
  tela.addEventListener('pointerup', fine);
  tela.addEventListener('pointercancel', fine);
  tela.addEventListener('pointerleave', e => { if (!giu) resa.muoviDito(e.clientX, e.clientY, false); });

  const sugg = $('suggerimento');
  let suggTimer = setTimeout(() => sugg.classList.add('on'), 3200);
  function nascondiSuggerimento() {
    clearTimeout(suggTimer);
    sugg.classList.remove('on');
  }
  setTimeout(nascondiSuggerimento, 9000);

  /* ---------- schermo intero ---------- */

  const fsElemento = () => document.fullscreenElement || document.webkitFullscreenElement;
  function riadatta() {
    misure = [innerWidth, innerHeight];
    resa.ridimensiona(margini());
  }
  function entraPieno() {
    document.body.classList.add('pieno');
    nascondiSuggerimento();
    // dove si puo' (Android, PC) spariscono anche le barre del browser;
    // su iPhone Safari non lo permette e resta il mazzo senza scritte e bottoni
    const r = document.documentElement;
    const richiedi = r.requestFullscreen || r.webkitRequestFullscreen;
    if (richiedi) {
      try { const p = richiedi.call(r); if (p && p.catch) p.catch(() => {}); } catch (err) {}
    }
    setTimeout(riadatta, 80);
  }
  function esciPieno() {
    document.body.classList.remove('pieno');
    if (fsElemento()) {
      const esci = document.exitFullscreen || document.webkitExitFullscreen;
      try { const p = esci.call(document); if (p && p.catch) p.catch(() => {}); } catch (err) {}
    }
    setTimeout(riadatta, 80);
  }
  $('pieno').addEventListener('click', entraPieno);
  $('esci').addEventListener('click', esciPieno);
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(ev, () => {
      // uscito col tasto indietro o Esc: torno anche alla vista normale
      if (!fsElemento() && document.body.classList.contains('pieno')) document.body.classList.remove('pieno');
      setTimeout(riadatta, 200);
    });
  }

  /* ---------- giroscopio ---------- */

  let giroscopioAttivo = false, inAscolto = false, base = null;
  function ascoltaGiroscopio() {
    if (inAscolto) return;
    inAscolto = true;
    addEventListener('deviceorientation', e => {
      if (e.gamma == null || e.beta == null) return;
      giroscopioAttivo = true;
      // la posizione in cui si tiene il telefono all'inizio e' lo "zero"
      if (base == null) base = e.beta;
      base += (e.beta - base) * 0.004; // lo zero segue piano piano la mano
      resa.inclina(e.gamma / 22, (e.beta - base) / 22);
    });
  }
  // in ascolto da subito: dove serve il permesso (iPhone, alcuni Chrome) i dati
  // arrivano solo dopo averlo dato, e lo si puo' chiedere solo dopo un tocco
  let chiesto = false;
  function chiediGiroscopio() {
    if (chiesto) return;
    chiesto = true;
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try { DOE.requestPermission().catch(() => {}); } catch (err) {}
    }
  }
  if (opzioni.profondita) ascoltaGiroscopio();

  /* ---------- diagnostica ---------- */

  if (si('debug')) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top) + 6px);z-index:20;font:11px/1.35 ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.6);padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre';
    document.body.appendChild(box);
    setInterval(() => {
      const s = resa.statistiche;
      // senza scheda grafica il dettaglio in piu' resta spento
      const accese = Object.entries(opzioni).filter(([k, v]) => v === true && !(k === 'fine' && s.motore !== 'gl')).map(([k]) => k).concat(suono ? ['suono'] : []);
      box.textContent = `${s.motore} ${Math.round(s.fps)} fps  ${s.ms.toFixed(1)} ms\n${s.n} elementi${s.fibre ? ' + ' + s.fibre + ' fibre' : ''}  dpr ${s.dpr.toFixed(2)}${s.foto ? '  foto' : ''}\n${accese.join(' ') || 'base'}${opzioni.profondita ? `  incl ${s.incl[0].toFixed(2)} ${s.incl[1].toFixed(2)}` : ''}`;
    }, 500);
  }

  /* ---------- tastiera (da PC) ---------- */

  addEventListener('keydown', e => {
    if (e.key === 'f' || e.key === 'F') { document.body.classList.contains('pieno') ? esciPieno() : entraPieno(); return; }
    if (e.key === 'Escape' && document.body.classList.contains('pieno')) { esciPieno(); return; }
    if ($('biglietto').classList.contains('on')) {
      if (e.key === 'Escape') chiudiBiglietto();
      return;
    }
    const i = FIORI.findIndex(f => f[0] === fiore);
    if (solo && e.key.startsWith('Arrow')) return;
    if (e.key === 'ArrowRight') scegli(FIORI[(i + 1) % FIORI.length][0], modo);
    else if (e.key === 'ArrowLeft') scegli(FIORI[(i + FIORI.length - 1) % FIORI.length][0], modo);
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); scegli(fiore, modo === 'ascii' ? 'punti' : 'ascii'); }
  });

  /* ---------- biglietto ---------- */

  const bottoneBiglietto = $('apriBiglietto');
  if (msg) {
    $('bigliettoA').textContent = per ? 'Per ' + per + ',' : 'Per te,';
    $('bigliettoMsg').textContent = msg;
    $('bigliettoDa').textContent = da ? '— ' + da : '';
    bottoneBiglietto.hidden = false;
    // dopo che il mazzo e' sbocciato il bottone chiama un po'
    setTimeout(() => bottoneBiglietto.classList.add('chiama'), 4200);
  }
  bottoneBiglietto.addEventListener('click', () => {
    bottoneBiglietto.classList.remove('chiama');
    $('biglietto').classList.add('on');
  });
  function chiudiBiglietto() { $('biglietto').classList.remove('on'); }
  $('biglietto').addEventListener('click', e => {
    if (e.target.id === 'biglietto' || e.target.classList.contains('chiudi')) chiudiBiglietto();
  });

  /* ---------- foto ---------- */

  $('salva').addEventListener('click', async () => {
    const { canvas, dpr } = resa.foto();
    const x = canvas.getContext('2d');
    // la dedica scritta sopra, come nella pagina
    x.textAlign = 'center';
    x.fillStyle = '#a69c95';
    x.font = `${Math.round(11 * dpr)}px -apple-system, "Segoe UI", sans-serif`;
    const testa = $('titolo').getBoundingClientRect();
    x.fillText('U N   M A Z Z O   P E R', canvas.width / 2, Math.max(14 * dpr, testa.top * dpr - 10 * dpr));
    x.fillStyle = '#ffd6e6';
    x.font = `italic ${Math.round(testa.height * 0.82 * dpr)}px "Instrument Serif", Georgia, serif`;
    x.textBaseline = 'middle';
    x.fillText(per || 'te', canvas.width / 2, (testa.top + testa.height / 2) * dpr);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    if (!blob) return;
    const nome = 'fiori' + (per ? '-' + per.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '') + '.png';
    const file = new File([blob], nome, { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  });

  /* ---------- avvio e ridimensionamento ---------- */

  let misure = [innerWidth, innerHeight];
  let timer = 0;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // la barra del browser che compare e sparisce non deve ricostruire tutto
      const [w, h] = misure;
      if (innerWidth === w && Math.abs(innerHeight - h) < 90) return;
      misure = [innerWidth, innerHeight];
      resa.ridimensiona(margini());
    }, 200);
  });

  function avvia() {
    aggiornaBottoni();
    resa.ridimensiona(margini());
    resa.mostra(fiore, modo);
  }
  // aspetto il font del titolo, cosi' i margini sono quelli giusti
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))]).then(avvia);
  } else {
    avvia();
  }
})();
