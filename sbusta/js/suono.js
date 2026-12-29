// Suoni sintetizzati, niente file audio. L'audio parte solo dopo il primo tocco.
const suono = (() => {
  let ac, fuori, rum;
  function pronto() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        fuori = ac.createGain(); fuori.gain.value = .55; fuori.connect(ac.destination);
        rum = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = rum.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
      return true;
    } catch (e) { return false; }
  }
  function soffio(freq, durata, volume, q = .8, freqFine = freq, ritardo = 0) {
    if (!pronto()) return;
    const t = ac.currentTime + ritardo, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = rum; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freqFine, t + durata);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + durata);
    s.connect(f).connect(g).connect(fuori); s.start(t, Math.random() * .5, durata);
  }
  function nota(freq, ritardo, volume = .16, durata = 1.4) {
    if (!pronto()) return;
    const t = ac.currentTime + ritardo;
    [[1, 1], [2.76, .25]].forEach(([m, v]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume * v, t + .008);
      g.gain.exponentialRampToValueAtTime(.0005, t + durata / m);
      o.connect(g).connect(fuori); o.start(t); o.stop(t + durata);
    });
  }
  const LA = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.5];
  return {
    pronto,
    fruscio(forza) { soffio(3200 + Math.random() * 2600, .05, .12 + forza * .5, 1.4); },
    strappo() { soffio(5200, .28, .7, .6, 1400); LA.slice(0, 4).forEach((n, i) => nota(n, .12 + i * .06, .09)); },
    gira() { soffio(700, .2, .4, .7, 2400); },
    via() { soffio(2200, .16, .28, .7, 600); },
    rara() { LA.slice(1, 5).forEach((n, i) => nota(n, .18 + i * .07, .12)); },
    speciale() { LA.forEach((n, i) => nota(n, .3 + i * .08, .14, 2.2)); LA.slice(0, 3).forEach(n => nota(n * 2, .85, .07, 2.6)); }
  };
})();
