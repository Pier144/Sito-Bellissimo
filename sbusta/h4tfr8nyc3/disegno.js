// Stampa della busta, retro delle carte e scintille: due comete che si incrociano.
const DISEGNO = (() => {
  function stella(c, x, y, r, col, punte = 5, dentro = .5, giro = 0) {
    c.save(); c.translate(x, y); c.rotate(giro); c.fillStyle = col; c.beginPath();
    for (let i = 0; i < punte * 2; i++) { const a = i / punte * Math.PI - Math.PI / 2, q = i % 2 ? r * dentro : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    c.closePath(); c.fill(); c.restore();
  }
  function cometa(c, x, y, r, giro, colori) { // coda a strisce che si allarga dietro la stella
    c.save(); c.translate(x, y); c.rotate(giro);
    colori.forEach((col, i) => {
      const n = colori.length, a = (i / n - .5) * 1.5 * r, b = ((i + 1) / n - .5) * 1.5 * r;
      c.fillStyle = col; c.beginPath(); c.moveTo(0, a); c.quadraticCurveTo(-r * 3, a * 1.1, -r * 8, a * 2.6); c.lineTo(-r * 8, b * 2.6); c.quadraticCurveTo(-r * 3, b * 1.1, 0, b); c.fill();
    });
    c.restore();
    stella(c, x + r * .07, y + r * .09, r * 1.28, '#17117a', 5, .52, giro + .3);
    stella(c, x, y, r * 1.2, '#ffe14d', 5, .52, giro + .3);
    stella(c, x - r * .06, y - r * .08, r * .62, '#fff6b8', 5, .52, giro + .3);
  }
  const CODA1 = ['#ffe14d', '#ff9a3d', '#ffffff', '#4a3df0'], CODA2 = ['#4a3df0', '#6fd8ff', '#ffffff', '#ffe14d'];
  return {
    stampa(c, w, h) {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff3d63'); g.addColorStop(1, '#ff7a9c');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) stella(c, i * 211 % w, h * .4 + i * 167 % (h * .55), 9 + i % 4 * 6, '#ffffff66', 4, .3);
      cometa(c, w * .7, h * .52, w * .15, -.72, CODA1);
      cometa(c, w * .32, h * .62, w * .17, -Math.PI + .72, CODA2);
      c.fillStyle = '#17117a'; c.fillRect(0, 0, w, h * .062); c.fillRect(0, h * .938, w, h * .062);
      c.textAlign = 'center'; c.font = '124px "Bowlby One", Impact, sans-serif';
      c.fillStyle = '#17117a'; c.fillText('Noi due', w / 2 + 7, h * .275 + 8);
      c.fillStyle = '#fff'; c.fillText('Noi due', w / 2, h * .275);
      c.font = '600 34px Figtree, sans-serif'; c.fillText(PACCHETTO.carte.length + ' carte, una sola edizione', w / 2, h * .33);
    },
    retro(c, w, h) {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4a3df0'; c.beginPath(); c.roundRect(22, 22, w - 44, h - 44, 20); c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 22; i++) stella(c, i * 173 % w, i * 127 % h, 6 + i % 3 * 5, '#ffffff55', 4, .3);
      cometa(c, w * .6, h * .4, w * .21, -.85, ['#ffe14d', '#ff9a3d', '#ffffff', '#6fd8ff', '#ff4766']);
      c.restore();
    },
    scintilla(c, s, k) { stella(c, 0, 0, s, ['#ffe14d', '#fff', '#6fd8ff', '#ff9fb6'][k % 4], k % 2 ? 4 : 5, k % 2 ? .3 : .5); }
  };
})();
