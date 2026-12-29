// Suoni costruiti campione per campione, niente file audio.
// La materia (lamina, cartoncino) e' fatta di tanti piccoli scrocchi che risuonano,
// le note sono lamelle con un riverbero. L'audio parte dopo il primo tocco.
const SINTESI = (sr => {
  const caso = (a, b) => a + Math.random() * (b - a), PI2 = Math.PI * 2;
  const vuoto = s => new Float32Array(Math.round(s * sr));
  const campana = (t, picco, fine) => t < picco ? Math.sin(t / picco * Math.PI / 2) ** 2 : Math.max(0, Math.cos((t - picco) / (fine - picco) * Math.PI / 2)) ** 2;
  function livella(d, picco = .9) { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < d.length; i++) d[i] *= picco / m; return d; }
  // uno scrocchio: una risonanza cortissima; gira = scrive in tondo, per i suoni che si ripetono
  function scrocchio(d, t, freq, coda, forza, gira) {
    const n = Math.min(coda * 6 * sr, 6000), da = Math.round(t * sr), fase = caso(0, PI2), w = PI2 * freq / sr, k = Math.exp(-1 / (coda * sr));
    let e = forza;
    for (let i = 0; i < n; i++, e *= k) {
      let j = da + i; if (j >= d.length) { if (!gira) return; j %= d.length; }
      d[j] += Math.sin(fase + w * i) * e;
    }
  }
  // fruscio di cartoncino: rumore filtrato (basso e alto) con un inviluppo
  function striscio(d, da, durata, picco, grave, acuto, forza) {
    let a = 0, b = 0, c = 0; const n = Math.round(durata * sr), i0 = Math.round(da * sr);
    for (let i = 0; i < n && i0 + i < d.length; i++) {
      const t = i / sr, e = campana(t, picco, durata), k = 1 - Math.exp(-PI2 * (grave + (acuto - grave) * e) / sr);
      a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; c += (b - c) * .035;
      d[i0 + i] += (b - c) * e * forza;
    }
  }
  function tonfo(d, t, da, a, coda, forza) {
    let fase = 0; const n = Math.round(coda * 6 * sr), i0 = Math.round(t * sr);
    for (let i = 0; i < n && i0 + i < d.length; i++) {
      const s = i / sr; fase += PI2 * (a + (da - a) * Math.exp(-s / .02)) / sr;
      d[i0 + i] += Math.sin(fase) * Math.exp(-s / coda) * Math.min(1, s / .002) * forza;
    }
  }
  // una carta che si posa: corpo del tavolo, cartoncino e un filo di schiocco
  function posa(d, t, forza) {
    tonfo(d, t, 260, 130, .022, .5 * forza);
    scrocchio(d, t, caso(620, 760), .007, .4 * forza); scrocchio(d, t + .001, caso(1500, 1900), .003, .28 * forza);
    striscio(d, t, .05, .004, 900, 3200, .9 * forza);
  }
  // seno per ricorrenza: una moltiplicazione a campione, leggero anche sui telefoni lenti
  function seno(d, i0, n, freq, fase, forma) {
    const w = PI2 * freq / sr, c = 2 * Math.cos(w); let y1 = Math.sin(fase - w), y2 = Math.sin(fase - 2 * w);
    for (let i = 0; i < n && i0 + i < d.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i0 + i] += y * forma(i); }
  }
  function lamella(d, t, freq, forza, coda) {
    [[1, 1, 1], [2.003, .22, .55], [3.01, .07, .3], [5.42, .05, .07]].forEach(([m, v, c]) => {
      const q = coda * c, k = Math.exp(-1 / (q * sr)), sale = .006 * sr; let e = v * forza;
      seno(d, Math.round(t * sr), Math.round(q * 6 * sr), freq * m, 0, i => (e *= k) * (i < sale ? i / sale : 1));
    });
  }
  function velluto(d, t, freq, forza, sale, durata) { // accordo morbido che si gonfia
    const n = Math.round(durata * sr), forma = new Float32Array(n);
    for (let i = 0; i < n; i++) forma[i] = campana(i / sr, sale, durata) * forza * .5;
    [-.0016, .0016].forEach(scarto => [[1, 1], [2, .2], [3, .06]].forEach(([m, v]) =>
      seno(d, Math.round(t * sr), n, freq * m * (1 + scarto), caso(0, 6), i => forma[i] * v)));
  }
  // carta secca e lucida che schiocca
  function schiocco(d, t, forza) {
    scrocchio(d, t, caso(1900, 2500), .0035, .7 * forza); scrocchio(d, t + .0008, caso(3800, 5200), .0016, .5 * forza);
    scrocchio(d, t, caso(850, 1000), .005, .35 * forza); striscio(d, t, .03, .002, 2000, 7000, .7 * forza);
  }
  return {
    lamina() { // si ripete finche' il dito tira: scrocchi fitti e denti dello strappo
      const d = vuoto(1.5);
      for (let i = 0; i < 4200; i++) scrocchio(d, caso(0, 1.5), 2000 * 4.2 ** Math.random(), caso(.0003, .0014), Math.random() ** 3, true);
      for (let t = 0; t < 1.48; t += caso(.004, .008)) striscio(d, t, .006, .001, 3500, 9000, .8);
      return livella(d);
    },
    apertura() { // l'ultimo pezzo cede di colpo
      const d = vuoto(.5);
      for (let i = 0; i < 600; i++) { const t = .16 * Math.random() ** .6; scrocchio(d, t, 2000 * 4.2 ** Math.random(), caso(.0003, .0014), Math.random() ** 3 * (.5 + t * 5)); }
      for (let t = 0; t < .16; t += caso(.004, .008)) striscio(d, t, .006, .001, 3500, 9000, .7 + t * 3);
      schiocco(d, .17, 1.8); return livella(d);
    },
    gira() { const d = vuoto(.6); striscio(d, 0, .26, .13, 500, 3600, 1.5); scrocchio(d, .012, 1250, .004, .22); posa(d, .25, .8); return livella(d); },
    via() { const d = vuoto(.3); striscio(d, 0, .19, .04, 1200, 6500, 1.4); return livella(d); },
    tocco() { const d = vuoto(.15); schiocco(d, .002, 1); return livella(d); },
    rara() { // lamelle che salgono in fretta
      const d = vuoto(2.2); [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => lamella(d, i * .07, f, .7, i === 5 ? .7 : .3)); return livella(d);
    },
    speciale() { // il soffio cresce mentre la carta gira, poi il colpo (a 0,9 secondi, come le scintille nel motore) e il brillio
      const d = vuoto(5); striscio(d, 0, .95, .85, 200, 5000, 1.5); tonfo(d, .9, 150, 42, .22, 1.6);
      for (let i = 0; i < 260; i++) scrocchio(d, .92 + Math.random() ** 1.6 * 2.2, caso(3200, 8200), caso(.008, .035), Math.random() ** 2 * .45);
      [[146.83, .5], [220, .4], [369.99, .25]].forEach(([f, v]) => velluto(d, .9, f, v, .5, 3.8));
      return livella(d);
    },
    stanza() { // riverbero caldo: le alte si spengono prima
      const n = Math.round(2.2 * sr), due = [new Float32Array(n), new Float32Array(n)];
      due.forEach(d => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (Math.random() * 2 - 1 - a) * (.5 * Math.exp(-t * 2.2) + .04); d[i] = a * Math.exp(-t * 2.6) * Math.min(1, t / .012); } });
      return due;
    }
  };
})(44100);

const suono = (() => {
  const SR = 44100, pronti = {};
  let ac, asciutto, bagnato, tiro;
  // i suoni si preparano uno alla volta mentre la busta e' ancora chiusa, senza fermare l'animazione
  const coda = Object.keys(SINTESI);
  const dammi = nome => pronti[nome] ||= SINTESI[nome]();
  (function prepara() { const n = coda.shift(); if (n) { dammi(n); setTimeout(prepara, 60); } })();
  function buffer(canali) { const b = ac.createBuffer(canali.length, canali[0].length, SR); canali.forEach((d, i) => b.getChannelData(i).set(d)); return b; }

  function pronto() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const fine = ac.createDynamicsCompressor(), volume = ac.createGain();
        fine.threshold.value = -10; fine.ratio.value = 4; volume.gain.value = .8;
        asciutto = ac.createGain(); bagnato = ac.createGain();
        const stanza = ac.createConvolver(); stanza.buffer = buffer(dammi('stanza'));
        asciutto.connect(fine); bagnato.connect(stanza).connect(fine); fine.connect(volume).connect(ac.destination);
      }
      if (ac.state !== 'running') ac.resume();
      return true;
    } catch (e) { return false; }
  }
  const memoria = {};
  function suona(nome, volume, { ritardo = 0, eco = .06, varia = 0 } = {}) {
    if (!pronto()) return;
    const s = ac.createBufferSource(), g = ac.createGain(), e = ac.createGain();
    s.buffer = memoria[nome] ||= buffer([dammi(nome)]);
    s.playbackRate.value = 1 + (Math.random() * 2 - 1) * varia; // mai due volte identico
    g.gain.value = volume; e.gain.value = eco;
    s.connect(g); g.connect(asciutto); g.connect(e).connect(bagnato);
    s.start(ac.currentTime + ritardo);
  }
  return {
    pronto,
    fruscio(forza) { // un solo suono continuo che cresce con la velocita' del dito e si spegne quando si ferma
      if (!pronto()) return;
      if (!tiro) {
        const s = ac.createBufferSource(), g = ac.createGain();
        s.buffer = buffer([dammi('lamina')]); s.loop = true; g.gain.value = 0;
        s.connect(g).connect(asciutto); s.start(); tiro = { s, g };
      }
      const t = ac.currentTime, v = tiro.g.gain;
      v.cancelScheduledValues(t); v.setTargetAtTime(.14 + forza * .46, t, .02); v.setTargetAtTime(0, t + .09, .05);
      tiro.s.playbackRate.setTargetAtTime(.85 + forza * .35, t, .04);
    },
    strappo() {
      if (tiro) { tiro.g.gain.cancelScheduledValues(ac.currentTime); tiro.g.gain.setTargetAtTime(0, ac.currentTime, .02); tiro.s.stop(ac.currentTime + .2); tiro = null; }
      suona('apertura', .7, { eco: .1 });
    },
    gira() { suona('gira', .5, { varia: .06 }); },
    via() { suona('via', .42, { varia: .08 }); },
    tocco() { suona('tocco', .3, { varia: .06 }); },
    tutte(n) { for (let k = 0; k < n; k++) suona('tocco', .24 + Math.random() * .16, { ritardo: .1 + k * .05, varia: .12, eco: .1 }); },
    rara() { suona('rara', .4, { ritardo: .26, eco: .45 }); },
    speciale() { suona('speciale', .5, { eco: .45 }); }
  };
})();
