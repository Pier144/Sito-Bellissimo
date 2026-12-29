// Dal pacchetto chiuso alle carte: strappo, uscita, una carta alla volta, tutte insieme.
// Ogni pagina definisce prima PACCHETTO (testi, carte, colori) e DISEGNO (stampa e retro).
(async () => {
  const $ = id => document.getElementById(id);
  const scena = $('scena'), mazzo = $('mazzo'), azione = $('azione'), dito = $('dito');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lerp = (a, b, k) => a + (b - a) * k;
  const morbido = t => 1 - Math.pow(1 - t, 3);
  const P = PACCHETTO;

  if (P.cifrato) {
    $('titolo').textContent = 'Un pacchetto per te'; $('sotto').textContent = 'Sta arrivando';
    azione.hidden = true; scena.style.visibility = 'visible';
    try { P.carte = await apriCarte(); }
    catch (e) {
      const rete = e.rete || e instanceof TypeError;
      $('titolo').textContent = rete ? 'Non riesco a caricarlo' : 'Questo pacchetto è chiuso';
      $('sotto').textContent = rete ? 'Controlla la connessione e ricarica la pagina' : 'Si apre solo con il link completo, copialo di nuovo per intero';
      return;
    }
  }
  const N = P.carte.length;

  // I caratteri servono prima di disegnare la stampa; se non arrivano si va avanti.
  await Promise.race([
    Promise.all(P.caratteri.map(f => document.fonts.load(f, 'Aà6'))).catch(() => {}),
    new Promise(r => setTimeout(r, 2500))
  ]);

  // ---------- carte ----------
  const retro = document.createElement('canvas'); retro.width = 500; retro.height = 700;
  DISEGNO.retro(retro.getContext('2d'), 500, 700);
  const carte = P.carte.map((d, i) => {
    const el = document.createElement('div');
    el.className = 'carta ' + (d.tipo || '');
    el.innerHTML = '<div class="gira"><div class="faccia retro"></div><div class="faccia fronte"><div class="foto"></div>' +
      '<div class="foil"></div><div class="luce"></div><div class="numero"></div><div class="didascalia"><b></b><span></span></div></div></div>';
    const copia = document.createElement('canvas'); copia.width = 500; copia.height = 700;
    copia.getContext('2d').drawImage(retro, 0, 0);
    el.querySelector('.retro').append(copia);
    if (d.foto) { const im = new Image(); im.src = d.foto; im.alt = d.titolo || 'Foto ' + (i + 1); im.draggable = false; if (d.posizione) im.style.objectPosition = d.posizione; el.querySelector('.foto').append(im); }
    else el.querySelector('.foto').append(segnaposto(d.scena ?? i, P.colori));
    if (d.titolo) {
      el.querySelector('b').textContent = d.titolo;
      el.querySelector('.didascalia span').textContent = d.testo;
      el.querySelector('.numero').textContent = (i + 1) + '/' + N;
    } else { // senza titolo la carta e' solo la foto
      el.classList.add('muta');
      el.querySelector('.didascalia').remove(); el.querySelector('.numero').remove();
    }
    el.style.zIndex = N - i;
    mazzo.append(el);
    // posizione corrente e posizione da raggiungere
    return { el, d, x: 0, y: 0, r: 0, s: 1, rx: 0, ry: 0, z: 0, m: { x: 0, y: 0, r: 0, s: 1, z: 0 }, k: .16 };
  });

  // ---------- busta ----------
  const stampa = document.createElement('canvas'); stampa.width = 720; stampa.height = 1124;
  DISEGNO.stampa(stampa.getContext('2d'), 720, 1124);
  let tela = $('busta'), busta;
  try { busta = new Busta(tela, stampa); }
  catch (e) {
    const nuova = tela.cloneNode(); tela.replaceWith(nuova); tela = nuova;
    busta = new BustaPiatta(tela, stampa);
  }
  const b = {};
  let W, H, cw, y0;
  function misura() {
    W = scena.clientWidth; H = scena.clientHeight;
    cw = carte[0].el.offsetWidth; y0 = H * -.03; // il centro del mazzo sta al 47%
    b.w = cw * 1.16; b.h = b.w * 1.561;
    busta.ridimensiona(W, H);
    const d = Math.min(devicePixelRatio || 1, 2);
    pt.width = W * d; pt.height = H * d; pc.setTransform(d, 0, 0, d, 0, 0);
    disponi();
  }

  // ---------- scintille ----------
  const pt = $('scintille'), pc = pt.getContext('2d');
  let parti = [];
  function scoppio(n, x, y, forza) {
    if (calmo) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = forza * (.3 + Math.random());
      parti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - forza * .5, r: Math.random() * 6.3, vr: (Math.random() - .5) * .3, s: 5 + Math.random() * 9, t: 0, vita: 60 + Math.random() * 70, tipo: i });
    }
  }

  // ---------- stati ----------
  let stato, i, girata, grande, puntatore = null, inizio = 0, mirino = { x: 0, y: 0, tel: false };
  const INGRANDITA = 1.08; // la carta in mano e' un po' piu' grande che nella busta
  function scrivi(titolo, sotto, tasto) {
    $('titolo').textContent = titolo; $('sotto').textContent = sotto; azione.textContent = tasto;
  }
  function ricomincia() {
    stato = 'chiusa'; i = 0; girata = false; grande = null; inizio = performance.now();
    Object.assign(b, { x: 0, y: 0, rx: 0, ry: 0, strappo: 0, meta: 0, verso: 1, volo: 0, giu: 0, auto: false });
    scena.className = '';
    carte.forEach(c => { c.el.classList.remove('girata'); c.el.style.visibility = 'visible'; c.k = 1; });
    scrivi('Un pacchetto per te', P.invito, 'Strappa la busta');
    disponi();
  }
  function disponi() {
    carte.forEach((c, k) => {
      const m = c.m;
      if (stato === 'chiusa' || stato === 'esce') Object.assign(m, { x: 0, y: stato === 'chiusa' ? cw * .09 : -cw * .98, r: 0, s: .985, z: -k * .5 });
      else if (stato === 'carte') {
        const q = k - i;
        if (q < 0) return;
        Object.assign(m, { x: q * 1.5, y: q * -5, r: q ? ((k * 37) % 5 - 2) * .9 : 0, s: INGRANDITA - q * .012, z: -q * 6 });
      } else if (stato === 'fine') {
        const col = N <= 4 ? 2 : 3, righe = Math.ceil(N / col), largo = Math.min(W - 20, H * .58), passo = largo / col;
        const s = Math.min((passo - 8) / cw, H * .6 / righe / (cw * 1.4)), py = cw * 1.4 * s + 10;
        const riga = Math.floor(k / col), inRiga = Math.min(col, N - riga * col);
        Object.assign(m, { x: (k % col - (inRiga - 1) / 2) * (cw * s + 8), y: (riga - (righe - 1) / 2) * py + H * .03, r: ((k * 53) % 5 - 2) * .8, s, z: 0 });
        if (grande === k) Object.assign(m, { x: 0, y: 0, r: 0, s: Math.min(1.2, (W - 24) / cw), z: 200 });
      }
    });
  }

  function apri() { // la striscia e' staccata
    if (stato !== 'chiusa') return;
    stato = 'esce'; b.strappo = 1.25; inizio = performance.now();
    suono.strappo(); navigator.vibrate?.(30);
    scoppio(70, W / 2, H / 2 + y0 - b.h * .37, 7);
    scrivi('', '', 'Un attimo');
    scena.classList.add('strappata');
    setTimeout(() => { carte.forEach(c => c.k = .11); disponi(); }, calmo ? 0 : 280);
    setTimeout(() => { b.giu = 1; }, calmo ? 0 : 1050);
    setTimeout(() => {
      stato = 'carte'; scena.classList.add('aperta'); carte.forEach(c => c.k = .13);
      disponi(); aggiorna();
    }, calmo ? 50 : 1350);
  }
  const descrivi = k => P.carte[k].titolo ? P.carte[k].titolo + '. ' + P.carte[k].testo : 'Foto ' + (k + 1) + ' di ' + N;
  function aggiorna() {
    const c = carte[i], speciale = c.d.tipo === 'unica';
    scena.classList.toggle('speciale', speciale);
    scrivi(girata ? c.d.titolo || '' : speciale ? P.ultima : 'Carta ' + (i + 1) + ' di ' + N, '', girata ? (i < N - 1 ? 'Prossima carta' : 'Guardale tutte') : 'Gira la carta');
    $('annuncio').textContent = girata ? descrivi(i) : '';
  }
  function gira() {
    girata = true; carte[i].el.classList.add('girata');
    const t = carte[i].d.tipo;
    if (t !== 'unica') suono.gira();
    if (t === 'rara') { suono.rara(); scoppio(34, W / 2, H / 2 + y0, 6); }
    if (t === 'unica') { suono.speciale(); navigator.vibrate?.([15, 885, 70]); setTimeout(() => scoppio(130, W / 2, H / 2 + y0, 10), 900); }
    aggiorna();
  }
  function prossima(verso = 1) {
    if (i === N - 1) return tutte();
    const c = carte[i]; suono.via();
        Object.assign(c.m, { x: verso * (W * .5 + cw), y: c.m.y - 40, r: verso * 22, z: 60 }); c.k = .14;
    i++; girata = false; disponi(); aggiorna();
  }
  function tutte() {
    stato = 'fine'; scena.classList.remove('speciale'); scena.classList.add('fine');
    suono.tutte(N);
    carte.forEach(c => { c.k = .1; c.el.classList.add('girata'); });
    scrivi(P.finale, P.finaleSotto, 'Richiudi il pacchetto'); $('annuncio').textContent = '';
    disponi();
  }
  function ingrandisci(k) {
    grande = k; scena.classList.toggle('ingrandita', k !== null); suono.tocco();
    azione.textContent = k === null ? 'Richiudi il pacchetto' : 'Torna alle carte';
    $('annuncio').textContent = k === null ? '' : descrivi(k);
    disponi();
  }
  function avanti() {
    suono.pronto();
    if (stato === 'chiusa') b.auto = true;
    else if (stato === 'carte') girata ? prossima() : gira();
    else if (stato === 'fine') grande !== null ? ingrandisci(null) : ricomincia();
  }

  // ---------- tocchi ----------
  azione.addEventListener('click', avanti);
  addEventListener('keydown', e => { if (e.key === 'ArrowRight') avanti(); if (e.key === 'Escape' && grande !== null) ingrandisci(null); });
  scena.addEventListener('pointerdown', e => {
    if (e.target === azione || !e.isPrimary) return;
    suono.pronto();
    puntatore = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, base: b.meta, mosso: false };
    try { scena.setPointerCapture(e.pointerId); } catch (_) {}
  });
  addEventListener('pointermove', e => {
    mirino = { x: e.clientX / W * 2 - 1, y: e.clientY / H * 2 - 1, tel: false };
    if (!puntatore || !e.isPrimary) return;
    const dx = e.clientX - puntatore.x0, vel = Math.abs(e.clientX - puntatore.x);
    puntatore.x = e.clientX; puntatore.y = e.clientY;
    if (Math.hypot(dx, e.clientY - puntatore.y0) > 8) puntatore.mosso = true;
    if (stato === 'chiusa' && puntatore.mosso && !b.auto) {
      if (b.meta < .02) b.verso = dx < 0 ? -1 : 1;
      const nuovo = puntatore.base + dx * b.verso / (b.w * .85);
      if (nuovo > b.meta) { b.meta = nuovo; if (Math.random() < .6) suono.fruscio(Math.min(1, vel / 20)); }
    }
  });
  function lascia(e) {
    if (!puntatore || !e.isPrimary) return;
    const p = puntatore, dx = p.x - p.x0; puntatore = null;
    if (e.type === 'pointercancel') return;
    if (stato === 'chiusa') { if (!p.mosso) b.auto = true; else if (b.meta > .02) $('sotto').textContent = 'Ancora un po\u2019'; }
    else if (stato === 'carte') {
      if (!p.mosso) avanti();
      else if (girata && Math.abs(dx) > cw * .22) prossima(Math.sign(dx));
    } else if (stato === 'fine' && !p.mosso) {
      if (grande !== null) return ingrandisci(null);
      const px = p.x - W / 2, py = p.y - H * .47;
      const k = carte.findIndex(c => Math.abs(px - c.m.x) < cw * c.m.s / 2 && Math.abs(py - c.m.y) < cw * .7 * c.m.s);
      if (k >= 0) ingrandisci(k);
    }
  }
  addEventListener('pointerup', lascia); addEventListener('pointercancel', lascia);
  // Le carte seguono il telefono (dove non serve un permesso, come su Android). Conta quanto
  // lo si muove rispetto a come lo si tiene: la posizione di riposo si riadatta in pochi secondi.
  // Si passa dalla gravita' perche' beta e gamma saltano quando il telefono e' in verticale.
  const stringi = v => Math.max(-1, Math.min(1, v)), PIENO = .24; // 14 gradi per l'inclinazione massima
  let riposo = null;
  addEventListener('deviceorientation', e => {
    if (e.gamma == null || e.beta == null || puntatore) return;
    const be = e.beta * Math.PI / 180, ga = e.gamma * Math.PI / 180;
    const lato = Math.asin(stringi(Math.cos(be) * Math.sin(ga))), alto = Math.atan2(Math.sin(be), Math.cos(be) * Math.cos(ga));
    riposo ||= { lato, alto };
    const dl = lato - riposo.lato, da = Math.atan2(Math.sin(alto - riposo.alto), Math.cos(alto - riposo.alto));
    riposo.lato += dl * .004; riposo.alto += da * .004;
    mirino = { x: stringi(dl / PIENO), y: stringi(da / PIENO), tel: true };
  });

  // ---------- un fotogramma ----------
  let prima = performance.now();
  function passo(ora) {
    // il primo fotogramma puo' avere un orario precedente a `prima`: mai tempo negativo, o le posizioni diventano NaN
    const f = Math.max(0, Math.min(3, (ora - prima) / 16.67)); prima = ora;
    const kk = k => 1 - Math.pow(1 - k, f), t = (ora - inizio) / 1000;
    const onda = calmo ? 0 : 1;
    const tel = mirino.tel && !calmo, piegaX = tel ? .44 : .2, piegaY = tel ? .62 : .3;

    // busta
    if (b.giu < 2) {
      if (b.auto && stato === 'chiusa') { const era = b.meta; b.meta += calmo ? 1 : .02 * f; if (Math.floor(era * 24) !== Math.floor(b.meta * 24)) suono.fruscio(.5); }
      b.strappo = Math.max(b.strappo, lerp(b.strappo, b.meta, kk(.35)));
      const fermo = b.meta > .01 ? .25 : 1;
      b.rx = lerp(b.rx, (-mirino.y * (tel ? .32 : .2) + Math.sin(ora / 1300) * .05 * onda) * fermo, kk(.08));
      b.ry = lerp(b.ry, (mirino.x * (tel ? .5 : .34) + Math.sin(ora / 1700) * .13 * onda) * fermo, kk(.08));
      if (stato === 'chiusa' && b.strappo > .9) apri();
      if (stato !== 'chiusa') { b.volo = Math.min(1, b.volo + .021 * f); b.rx = lerp(b.rx, 0, kk(.12)); b.ry = lerp(b.ry, 0, kk(.12)); }
      if (b.giu) { b.y += (6 + b.y * .09) * f; if (b.y > H) b.giu = 2; }
      const entra = calmo ? 1 : morbido(Math.min(1, t / .9));
      const arrivo = stato === 'chiusa' ? (1 - entra) * H * .8 : 0;
      const respiro = stato === 'chiusa' && b.meta < .01 ? Math.sin(ora / 900) * 5 * onda : 0;
      busta.disegna({ ...b, y: y0 + b.y + arrivo + respiro });
      if (stato === 'chiusa') carte.forEach(c => { c.y = c.m.y + arrivo + respiro; c.rx = b.rx; c.ry = b.ry; });
      // il dito mostra il gesto finche' non si e' toccato niente
      const g = (t - 1.6) % 2.8, mostra = stato === 'chiusa' && !puntatore && b.meta < .01 && !b.auto && t > 1.6 && g < 1.6;
      dito.style.opacity = mostra ? Math.sin(g / 1.6 * Math.PI) : 0;
      if (mostra) dito.style.transform = `translate(${W / 2 + (morbido(g / 1.6) - .5) * b.w * .92}px, ${H / 2 + y0 + respiro - b.h * (.5 - TAGLIO)}px)`;
    }

    // carte
    const trascina = puntatore && puntatore.mosso && stato === 'carte' && girata;
    carte.forEach((c, k) => {
      const m = c.m, q = kk(c.k), davanti = (stato === 'carte' && k === i) || grande === k;
      // col telefono il mazzo si apre a ventaglio: davanti si sposta di piu', dietro di meno
      const segue = tel && stato === 'carte' && k >= i ? 16 - (k - i) * 7 : 0;
      const tx = m.x + (trascina && k === i ? puntatore.x - puntatore.x0 : 0) + mirino.x * segue;
      c.x = lerp(c.x, tx, trascina && k === i ? .6 : q);
      if (stato !== 'chiusa') c.y = lerp(c.y, m.y + mirino.y * segue * .7, q);
      c.r = lerp(c.r, m.r + (trascina && k === i ? (puntatore.x - puntatore.x0) * .05 : 0), q);
      c.s = lerp(c.s, m.s, q); c.z = lerp(c.z, m.z, q);
      if (stato !== 'chiusa') {
        const trema = davanti && c.d.tipo === 'unica' && !girata && stato === 'carte' ? Math.sin(ora / 38) * .7 * onda : 0;
        const quanto = davanti ? 1 : tel && (stato === 'carte' || (stato === 'fine' && grande === null)) ? .6 : 0;
        c.rx = lerp(c.rx, -mirino.y * piegaX * quanto + (davanti ? Math.sin(ora / 1500) * .05 * onda : 0), kk(tel ? .16 : .1));
        c.ry = lerp(c.ry, mirino.x * piegaY * quanto + (davanti ? Math.sin(ora / 1900) * .09 * onda : 0), kk(tel ? .16 : .1));
        c.r += trema * .3;
      }
      c.el.style.transform = `translate3d(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px,${c.z.toFixed(1)}px) scale(${c.s.toFixed(4)}) rotate(${c.r.toFixed(2)}deg) rotateX(${c.rx.toFixed(4)}rad) rotateY(${c.ry.toFixed(4)}rad)`;
      if (davanti || (tel && stato === 'fine')) { c.el.style.setProperty('--mx', (.5 + c.ry * (tel ? .8 : 1.6)).toFixed(3)); c.el.style.setProperty('--my', (.5 - c.rx * (tel ? 1.1 : 1.8)).toFixed(3)); }
      if (stato === 'carte' && k < i - 1) c.el.style.visibility = 'hidden';
      if (stato === 'fine') { c.el.style.visibility = 'visible'; }
      c.el.style.zIndex = grande === k ? 99 : stato === 'carte' && k === i - 1 ? 98 : N - k;
    });

    // scintille
    if (parti.length || pt.sporco) {
      pc.clearRect(0, 0, W, H); pt.sporco = parti.length > 0;
      parti = parti.filter(p => (p.t += f) < p.vita);
      for (const p of parti) {
        p.vx *= Math.pow(.965, f); p.vy = p.vy * Math.pow(.965, f) + .07 * f; p.x += p.vx * f; p.y += p.vy * f; p.r += p.vr * f;
        pc.save(); pc.globalAlpha = Math.min(1, (p.vita - p.t) / 25); pc.translate(p.x, p.y); pc.rotate(p.r); pc.scale(1, .45 + .55 * Math.abs(Math.sin(p.t * .09 + p.tipo)));
        DISEGNO.scintilla(pc, p.s, p.tipo); pc.restore();
      }
    }
    requestAnimationFrame(passo);
  }

  ricomincia(); misura();
  addEventListener('resize', misura);
  scena.style.visibility = 'visible'; azione.hidden = false;
  inizio = performance.now();
  requestAnimationFrame(passo);
})();
