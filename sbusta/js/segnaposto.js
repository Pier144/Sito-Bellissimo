// Illustrazioni al posto delle foto finche' una carta non ha il campo `foto`.
// p = colori del pacchetto: [cielo alto, cielo basso, lontano, vicino, scuro, luce]
function segnaposto(n, p) {
  const W = 500, H = 700, tela = document.createElement('canvas');
  tela.width = W; tela.height = H;
  const c = tela.getContext('2d');
  const [alto, basso, lontano, vicino, scuro, luce] = p;
  const cielo = (a, b, fin = H) => { const g = c.createLinearGradient(0, 0, 0, fin); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  const cerchio = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const colle = (y, amp, fase, col, passo = 90) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 5) c.lineTo(x, y + Math.sin(x / passo + fase) * amp + Math.sin(x / passo * 2.1 + fase) * amp * .3); c.lineTo(W, H); c.fill(); };
  const picco = (x, y, l, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - l, H); c.lineTo(x, y); c.lineTo(x + l, H); c.fill(); };
  const scene = [
    () => { // tramonto sul mare
      cielo(alto, basso, 430); cerchio(250, 380, 96, luce);
      c.fillStyle = vicino; c.fillRect(0, 400, W, 300);
      c.fillStyle = luce; for (let i = 0; i < 9; i++) { const l = 170 - i * 11 + (i % 2) * 34; c.beginPath(); c.roundRect(250 - l / 2, 414 + i * 24, l, 7, 4); c.fill(); }
      c.fillStyle = scuro; c.beginPath(); c.moveTo(338, 420); c.lineTo(452, 420); c.lineTo(428, 446); c.lineTo(358, 446); c.fill();
      c.beginPath(); c.moveTo(392, 410); c.lineTo(392, 300); c.lineTo(450, 410); c.fill(); c.beginPath(); c.moveTo(384, 410); c.lineTo(384, 322); c.lineTo(346, 410); c.fill();
    },
    () => { // strada tra le colline
      cielo(basso, luce, 420); cerchio(380, 170, 48, '#fff');
      colle(330, 34, 1, lontano, 120); colle(420, 30, 3.4, vicino);
      c.fillStyle = luce; c.beginPath(); c.moveTo(262, 432); c.bezierCurveTo(360, 500, 90, 540, 150, 700); c.lineTo(360, 700); c.bezierCurveTo(230, 560, 430, 500, 274, 432); c.fill();
      [[70, 440, 1], [118, 455, .8], [430, 455, 1.2], [385, 470, .8]].forEach(([x, y, s]) => { c.fillStyle = scuro; c.beginPath(); c.ellipse(x, y - 46 * s, 17 * s, 62 * s, 0, 0, 7); c.fill(); });
    },
    () => { // montagne e luna
      cielo(scuro, alto, 560); cerchio(350, 150, 62, luce); cerchio(326, 138, 56, scuro);
      for (let i = 0; i < 40; i++) cerchio(i * 137 % W, i * 89 % 330, i % 3 ? 1.6 : 3, '#fff');
      picco(130, 300, 260, lontano); picco(400, 260, 280, lontano); picco(270, 390, 300, vicino);
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(400, 260); c.lineTo(350, 339); c.lineTo(384, 326); c.lineTo(404, 350); c.lineTo(424, 324); c.lineTo(451, 340); c.fill();
      c.fillStyle = luce; c.beginPath(); c.moveTo(210, 620); c.lineTo(262, 540); c.lineTo(314, 620); c.fill(); c.fillStyle = scuro; c.beginPath(); c.moveTo(246, 620); c.lineTo(262, 580); c.lineTo(278, 620); c.fill();
    },
    () => { // citta' di sera
      cielo(alto, basso, 520); cerchio(120, 250, 66, luce);
      [[0, 330, 90], [84, 260, 76], [170, 370, 90], [262, 220, 84], [350, 310, 80], [432, 270, 80]].forEach(([x, y, w]) => { c.fillStyle = lontano; c.fillRect(x, y, w, H); });
      [[-20, 440, 110], [100, 390, 96], [206, 480, 100], [318, 410, 92], [420, 460, 110]].forEach(([x, y, w], k) => {
        c.fillStyle = scuro; c.fillRect(x, y, w, H); c.fillStyle = luce;
        for (let r = 0; r < 9; r++) for (let q = 0; q < 3; q++) if ((r * 3 + q * 5 + k) % 4) c.fillRect(x + 16 + q * 27, y + 22 + r * 34, 13, 18);
      });
    },
    () => { // due tazze sul tavolo
      cielo(basso, luce, 700); c.fillStyle = alto; c.beginPath(); c.roundRect(70, 70, 360, 330, 20); c.fill(); cerchio(330, 190, 46, luce);
      c.fillStyle = lontano; c.beginPath(); c.ellipse(180, 440, 190, 120, 0, Math.PI, 0); c.fill(); c.fillStyle = basso; c.fillRect(0, 400, W, 60); c.fillRect(242, 70, 16, 340);
      c.fillStyle = vicino; c.fillRect(0, 450, W, 250);
      [[165, '#fff'], [335, scuro]].forEach(([x, col], k) => { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 18, 590, 78, 18, 0, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 15; c.beginPath(); c.arc(x + (k ? 64 : -64), 520, 26, 0, 7); c.stroke(); c.fillStyle = col; c.beginPath(); c.roundRect(x - 62, 466, 124, 124, [6, 6, 46, 46]); c.fill(); c.fillStyle = alto; c.beginPath(); c.ellipse(x, 470, 54, 11, 0, 0, 7); c.fill(); });
    },
    () => { // fuochi d'artificio
      cielo(scuro, alto, 700);
      [[150, 200, 120, luce], [360, 150, 90, basso], [330, 360, 130, lontano], [110, 420, 80, '#fff']].forEach(([x, y, r, col]) => {
        c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; c.lineWidth = i % 2 ? 4 : 7; const f = i % 2 ? .72 : 1; c.beginPath(); c.moveTo(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3); c.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * r * f); c.stroke(); }
      });
      colle(600, 14, 1, scuro);
      [[222, 1], [276, .92]].forEach(([x, s]) => { cerchio(x, 540 - (s - 1) * 60, 21, luce); c.fillStyle = luce; c.beginPath(); c.roundRect(x - 26, 564 + (1 - s) * 60, 52, 90, [24, 24, 0, 0]); c.fill(); });
      c.fillStyle = scuro; c.fillRect(0, 640, W, 60);
    }
  ];
  scene[n % scene.length]();
  return tela;
}
