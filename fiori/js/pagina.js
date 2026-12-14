/* La pagina: dedica dal link, scelta del fiore e dello stile, dito, biglietto, foto.
   Parametri del link (tutti facoltativi):
     ?per=Nome      a chi e' dedicato il mazzo
     &msg=...       testo del biglietto (compare il 💌)
     &da=...        firma del biglietto
     &fiore=giglio  mazzo iniziale (mazzo, giglio, rosa, ragno, girasole, lavanda, ortensia)
     &modo=punti    stile iniziale (ascii o punti)
     &solo=1        mostra solo quel fiore, senza la scelta degli altri
   I link si preparano comodamente con crea.html. */
(function () {
  'use strict';

  const FIORI = [
    ['mazzo', 'Mazzo misto'],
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

  /* ---------- dedica ---------- */

  if (per) {
    $('titolo').innerHTML = '';
    const em = document.createElement('em');
    em.textContent = per;
    $('titolo').appendChild(em);
    document.title = 'Fiori per ' + per;
  }

  /* ---------- resa ---------- */

  const resa = window.Resa($('tela'), $('bagliore'));

  function margini() {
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
  }

  /* ---------- dito ---------- */

  const tela = $('tela');
  let giu = null;
  tela.addEventListener('pointerdown', e => {
    giu = { x: e.clientX, y: e.clientY, t: performance.now(), mosso: false };
    tela.setPointerCapture(e.pointerId);
    resa.muoviDito(e.clientX, e.clientY, true);
    nascondiSuggerimento();
  });
  tela.addEventListener('pointermove', e => {
    // col mouse i fiori reagiscono anche solo passandoci sopra
    const attivo = !!giu || e.pointerType === 'mouse';
    if (giu && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 10) giu.mosso = true;
    resa.muoviDito(e.clientX, e.clientY, attivo);
  });
  const fine = e => {
    if (giu && !giu.mosso && performance.now() - giu.t < 300) resa.scoppio(e.clientX, e.clientY);
    giu = null;
    resa.muoviDito(e.clientX, e.clientY, e.pointerType === 'mouse');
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

  /* ---------- tastiera (da PC) ---------- */

  addEventListener('keydown', e => {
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
