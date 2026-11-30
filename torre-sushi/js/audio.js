// Suoni sintetizzati con WebAudio (nessun file audio). Partono dopo il primo tocco.
(function () {
  'use strict';

  var T = window.TORRE = window.TORRE || {};
  var ctx = null;

  // ogni nota: [frequenza, durata, ritardo]; scivola = rapporto di frequenza a fine nota
  var SUONI = {
    caduta: { onda: 'sine', vol: 0.22, scivola: 0.55, note: [[560, 0.12, 0]] },
    taglio: { onda: 'triangle', vol: 0.2, scivola: 0.6, note: [[320, 0.12, 0]] },
    perfetto: { onda: 'sine', vol: 0.2, note: [[660, 0.1, 0], [880, 0.1, 0.07], [1320, 0.2, 0.14]] },
    posato: { onda: 'sine', vol: 0.2, scivola: 1.5, note: [[380, 0.16, 0]] },
    speciale: { onda: 'sine', vol: 0.16, note: [[1046, 0.08, 0], [1318, 0.08, 0.06], [1568, 0.14, 0.12]] },
    crollo: { onda: 'triangle', vol: 0.22, scivola: 0.92, note: [[440, 0.18, 0], [349, 0.18, 0.16], [262, 0.45, 0.32]] },
    vittoria: {
      onda: 'triangle', vol: 0.2,
      note: [[523, 0.14, 0], [659, 0.14, 0.14], [784, 0.14, 0.28], [1046, 0.3, 0.42], [784, 0.12, 0.74], [1046, 0.6, 0.86]]
    },
    clic: { onda: 'sine', vol: 0.12, note: [[880, 0.05, 0]] }
  };

  T.audio = {
    attivo: true,

    sblocca: function () {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },

    // alza: moltiplica le frequenze (il "Perfetto!" sale di tono con la combo)
    suona: function (nome, alza) {
      var spec = SUONI[nome];
      if (!this.attivo || !ctx || !spec) return;
      var now = ctx.currentTime, k = alza || 1;
      spec.note.forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        var t0 = now + n[2], d = n[1], f = n[0] * k;
        o.type = spec.onda;
        o.frequency.setValueAtTime(f, t0);
        if (spec.scivola) o.frequency.exponentialRampToValueAtTime(f * spec.scivola, t0 + d);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(spec.vol, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + d + 0.03);
      });
    }
  };
})();
