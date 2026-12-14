/* Suoni dei fiori, sintetizzati con WebAudio (nessun file audio):
   campanelle in scala pentatonica, piu' acute in alto sullo schermo. */
(function () {
  'use strict';

  // do re mi sol la su due ottave e mezza
  const SCALA = [0, 2, 4, 7, 9];
  let ac = null, uscita = null;

  function prepara() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    // un'eco leggera rende le note piu' "di vetro"
    uscita = ac.createGain();
    uscita.gain.value = 0.5;
    const eco = ac.createDelay(1);
    eco.delayTime.value = 0.23;
    const ritorno = ac.createGain();
    ritorno.gain.value = 0.32;
    const filtro = ac.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 2600;
    uscita.connect(ac.destination);
    uscita.connect(eco);
    eco.connect(filtro);
    filtro.connect(ritorno);
    ritorno.connect(eco);
    ritorno.connect(ac.destination);
    return true;
  }

  function nota(grado, volume, ritardo) {
    if (!ac) return;
    const ottava = Math.floor(grado / SCALA.length);
    const semitoni = SCALA[((grado % SCALA.length) + SCALA.length) % SCALA.length] + 12 * ottava;
    const f = 523.25 * Math.pow(2, semitoni / 12); // dal do centrale in su
    const t = ac.currentTime + (ritardo || 0);
    for (const [molt, v] of [[1, 1], [2.01, 0.25], [3, 0.08]]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = f * molt;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((volume || 0.18) * v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 / molt);
      o.connect(g);
      g.connect(uscita);
      o.start(t);
      o.stop(t + 1.7);
    }
  }

  // altezza sullo schermo (0 in alto, 1 in basso) -> grado della scala
  const grado = y => Math.round((1 - Math.max(0, Math.min(1, y))) * 11);

  window.Suono = {
    prepara,
    tocco(y) { if (!prepara()) return; const g = grado(y); nota(g, 0.2); nota(g + 2, 0.12, 0.05); nota(g + 4, 0.08, 0.1); },
    sfiora(y) { if (!prepara()) return; nota(grado(y), 0.07); },
    cambio() { if (!prepara()) return; [0, 2, 4, 7].forEach((g, i) => nota(g + 3, 0.1, i * 0.09)); },
  };
})();
