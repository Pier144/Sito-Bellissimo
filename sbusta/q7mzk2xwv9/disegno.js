// Stampa della busta, retro delle carte e scintille: un girasole.
const DISEGNO = (() => {
  function petali(c, n, r1, r2, largo, col, vena, giro) {
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate(i / n * Math.PI * 2 + giro);
      const l = r2 * (.93 + (i * 7 % 5) * .035);
      c.beginPath(); c.moveTo(r1, 0);
      c.bezierCurveTo(r1 + (l - r1) * .35, -largo, r1 + (l - r1) * .8, -largo * .7, l, 0);
      c.bezierCurveTo(r1 + (l - r1) * .8, largo * .7, r1 + (l - r1) * .35, largo, r1, 0);
      const g = c.createLinearGradient(r1, 0, l, 0); g.addColorStop(0, vena); g.addColorStop(.45, col); g.addColorStop(1, col);
      c.fillStyle = g; c.fill();
      c.strokeStyle = vena; c.lineWidth = r2 * .008; c.beginPath(); c.moveTo(r1, 0); c.lineTo(l * .86, 0); c.stroke();
      c.restore();
    }
  }
  function girasole(c, x, y, r) {
    c.save(); c.translate(x, y);
    petali(c, 19, r * .36, r, r * .17, '#f59a0c', '#c9560a', .1);
    petali(c, 19, r * .34, r * .9, r * .155, '#ffc21a', '#ec8a0e', .265);
    c.fillStyle = '#3a1c08'; c.beginPath(); c.arc(0, 0, r * .44, 0, 7); c.fill();
    for (let i = 1; i < 420; i++) { // semi a spirale
      const d = Math.sqrt(i / 420) * r * .42, a = i * 2.39996;
      c.fillStyle = d > r * .3 ? '#a8561a' : d > r * .16 ? '#6d3510' : '#8a8a2a';
      c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, r * .0085 + d * .012, 0, 7); c.fill();
    }
    c.restore();
  }
  return {
    stampa(c, w, h) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2563f'); g.addColorStop(1, '#ff8a4a');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffffff1f';
      for (let i = 0; i < 24; i += 2) { c.beginPath(); c.moveTo(w * .5, h * .64); c.arc(w * .5, h * .64, h, i / 24 * 6.283, (i + 1) / 24 * 6.283); c.fill(); }
      girasole(c, w * .5, h * .66, w * .56);
      c.fillStyle = '#d43c2c'; c.fillRect(0, 0, w, h * .062); c.fillRect(0, h * .938, w, h * .062);
      c.textAlign = 'center'; c.fillStyle = '#fff6d8';
      c.font = '148px "Yeseva One", Georgia, serif'; c.fillText('Complici', w / 2, h * .285);
      c.font = '600 34px Figtree, sans-serif'; c.fillText(PACCHETTO.carte.length + ' carte, una sola edizione', w / 2, h * .335);
    },
    retro(c, w, h) {
      c.fillStyle = '#ffc21a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e5503c'; c.beginPath(); c.roundRect(22, 22, w - 44, h - 44, 20); c.fill();
      c.save(); c.clip(); girasole(c, w / 2, h / 2, w * .4);
      [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => girasole(c, x, y, w * .27)); c.restore();
    },
    scintilla(c, s, k) { // petalo
      c.fillStyle = ['#ffc21a', '#ffe08a', '#f59a0c', '#ff8a5a'][k % 4];
      c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * .8, s, 0); c.quadraticCurveTo(0, s * .8, -s, 0); c.fill();
    }
  };
})();
