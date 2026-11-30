// Disegno della Torre di Sushi: sushi kawaii vettoriali, sfondi e piatto in pixel art
// (immagini di Tripo ingrandite senza sfumature), testi in un font pixel 5x7.
// Tutte le funzioni lavorano in coordinate di mondo (larghezza 360) con il contesto
// gia' scalato di v.k; solo i testi si disegnano in pixel interi del dispositivo.
(function () {
  'use strict';

  var T = window.TORRE = window.TORRE || {};
  var D = T.disegno = {};

  var OL = '#4a2c2a';      // contorno dei sushi
  var PXOL = '#2a1a1e';    // contorno dell'interfaccia pixel
  var PX = 1.5;            // unita' di mondo per pixel delle immagini (240 px = 360)

  function aGriglia(y) { return Math.round(y / PX) * PX; }
  D.aGriglia = aGriglia;

  // ---------- forme ----------

  function rr(c, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function riempi(c, fill, lw) {
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = lw || 2.5;
    c.strokeStyle = OL;
    c.stroke();
  }

  function hash(n) {
    var s = Math.sin(n * 127.1 + 31.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // ---------- sushi kawaii ----------

  function nigiri(c, x, y, w, h, pesce, lucido, strisce) {
    rr(c, x + 2, y + h * 0.42, Math.max(1, w - 4), h * 0.58, h * 0.28);
    riempi(c, '#fffaf1');
    rr(c, x, y, w, h * 0.5, h * 0.24);
    c.save();
    c.fillStyle = pesce;
    c.fill();
    c.clip();
    if (strisce) {
      c.strokeStyle = lucido;
      c.lineWidth = 3;
      for (var sx = x - h; sx < x + w + h; sx += 12) {
        c.beginPath();
        c.moveTo(sx, y + h * 0.5);
        c.lineTo(sx + h * 0.5, y);
        c.stroke();
      }
    } else {
      c.fillStyle = lucido;
      c.fillRect(x, y, w, h * 0.13);
    }
    c.restore();
    rr(c, x, y, w, h * 0.5, h * 0.24);
    c.lineWidth = 2.5;
    c.strokeStyle = OL;
    c.stroke();
  }

  function stellina(c, x, y, r) {
    c.fillStyle = '#fff3b0';
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y);
    c.quadraticCurveTo(x, y, x, y - r);
    c.fill();
  }

  var CORPI = {
    salmone: function (c, x, y, w, h) { nigiri(c, x, y, w, h, '#ff9a76', '#ffd3bf', true); },
    tonno: function (c, x, y, w, h) { nigiri(c, x, y, w, h, '#ff6b81', '#ff9aa9', false); },
    tamago: function (c, x, y, w, h) {
      nigiri(c, x, y, w, h, '#ffd95e', '#ffeb9a', false);
      rr(c, x + w * 0.12, y - 1, Math.min(14, w * 0.3), h + 1, 3);
      riempi(c, '#2e4a3c', 2);
    },
    maki: function (c, x, y, w, h) {
      var b = Math.min(5, w * 0.1);
      rr(c, x, y + 1, w, h - 1, h * 0.45);
      c.save();
      c.fillStyle = '#2e5a45';
      c.fill();
      c.clip();
      c.fillStyle = '#41805f';
      c.fillRect(x, y + 1, w, h * 0.24);
      c.fillStyle = '#fffaf1';
      c.fillRect(x, y + h * 0.3, b, h * 0.45);
      c.fillRect(x + w - b, y + h * 0.3, b, h * 0.45);
      c.restore();
      rr(c, x, y + 1, w, h - 1, h * 0.45);
      c.lineWidth = 2.5;
      c.strokeStyle = OL;
      c.stroke();
    },
    uramaki: function (c, x, y, w, h) {
      rr(c, x, y + 1, w, h - 1, h * 0.4);
      c.save();
      c.fillStyle = '#fffaf1';
      c.fill();
      c.clip();
      c.fillStyle = '#ff8a3d';
      c.fillRect(x, y + h * 0.74, w, h * 0.3);
      var n = Math.floor(w / 7);
      for (var i = 0; i < n; i++) {
        c.fillStyle = i % 3 ? '#3b2a20' : '#e0c78a';
        c.beginPath();
        c.ellipse(x + 4 + i * 7 + hash(i) * 3, y + 4 + hash(i + 9) * (h * 0.55), 1.7, 1, 0.5, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      rr(c, x, y + 1, w, h - 1, h * 0.4);
      c.lineWidth = 2.5;
      c.strokeStyle = OL;
      c.stroke();
    },
    wasabi: function (c, x, y, w, h) {
      c.beginPath();
      c.moveTo(x + 2, y + h);
      c.quadraticCurveTo(x, y + h * 0.4, x + w * 0.3, y + h * 0.35);
      c.quadraticCurveTo(x + w * 0.45, y - h * 0.2, x + w * 0.62, y + h * 0.3);
      c.quadraticCurveTo(x + w, y + h * 0.3, x + w - 2, y + h);
      c.closePath();
      riempi(c, '#9ccc65');
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.ellipse(x + w * 0.42, y + h * 0.3, 3, 5, -0.4, 0, Math.PI * 2);
      c.fill();
    },
    bacchette: function (c, x, y, w, h) {
      rr(c, x, y + h * 0.3, w, 6, 3);
      riempi(c, '#f6c945', 2);
      rr(c, x + 5, y + h * 0.6, w - 5, 6, 3);
      riempi(c, '#f6c945', 2);
      stellina(c, x + w * 0.8, y + h * 0.12, 4);
      stellina(c, x + w * 0.2, y + h * 0.95, 3);
    }
  };

  var NIGIRI = { salmone: 1, tonno: 1, tamago: 1 };

  function faccia(c, p) {
    var w = p.w, h = p.h;
    if (w < 18 || p.tipo === 'bacchette') return;
    var s = (h / 30) * Math.min(1, w / 70);
    var cx = p.x + w / 2 + (p.tipo === 'tamago' ? w * 0.08 : 0);
    var cy = p.y + (NIGIRI[p.tipo] ? h * 0.68 : p.tipo === 'wasabi' ? h * 0.66 : h * 0.5);
    var ink = p.tipo === 'maki' ? '#ffffff' : OL;
    var dx = 8 * s, r = 2.8 * s;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = Math.max(1.2, 2 * s);

    if (w >= 30) {
      c.fillStyle = 'rgba(255,120,150,0.55)';
      c.beginPath();
      c.ellipse(cx - dx - 6 * s, cy + 3 * s, 3.6 * s, 2.2 * s, 0, 0, Math.PI * 2);
      c.ellipse(cx + dx + 6 * s, cy + 3 * s, 3.6 * s, 2.2 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
    }

    var umore = p.umore || 'neutro';
    [-1, 1].forEach(function (sg) {
      var ex = cx + sg * dx;
      if (umore === 'felice') {
        c.beginPath();
        c.arc(ex, cy + r * 0.6, r * 1.1, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      } else if (umore === 'paura') {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(ex, cy - r * 0.3, r * 1.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = ink === '#ffffff' ? OL : ink;
        c.beginPath();
        c.arc(ex, cy - r * 0.3, r * 0.6, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = ink;
      } else if (umore === 'stordito') {
        c.beginPath();
        c.moveTo(ex - r, cy - r); c.lineTo(ex + r, cy + r);
        c.moveTo(ex + r, cy - r); c.lineTo(ex - r, cy + r);
        c.stroke();
      } else {
        c.beginPath();
        c.ellipse(ex, cy, r, r * 1.15, 0, 0, Math.PI * 2);
        c.fill();
        if (ink !== '#ffffff') {
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(ex - r * 0.35, cy - r * 0.45, r * 0.4, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = ink;
        }
      }
    });

    var my = cy + 4.5 * s;
    if (umore === 'felice') {
      c.beginPath();
      c.arc(cx, my - 1 * s, 3.4 * s, 0, Math.PI);
      c.closePath();
      c.fillStyle = '#e8566b';
      c.fill();
      c.stroke();
    } else if (umore === 'paura') {
      c.beginPath();
      c.ellipse(cx, my + 0.5 * s, 1.8 * s, 2.4 * s, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#8fd3ff';
      c.strokeStyle = OL;
      c.lineWidth = 1.2;
      var gx = p.x + w - Math.max(8, w * 0.12), gy = p.y + h * 0.3;
      c.beginPath();
      c.moveTo(gx, gy - 5 * s);
      c.quadraticCurveTo(gx + 3.5 * s, gy + 1 * s, gx, gy + 2.5 * s);
      c.quadraticCurveTo(gx - 3.5 * s, gy + 1 * s, gx, gy - 5 * s);
      c.fill();
      c.stroke();
    } else if (umore === 'stordito') {
      c.beginPath();
      c.moveTo(cx - 4 * s, my);
      c.quadraticCurveTo(cx - 2 * s, my - 2.5 * s, cx, my);
      c.quadraticCurveTo(cx + 2 * s, my + 2.5 * s, cx + 4 * s, my);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(cx - 1.8 * s, my - 1 * s, 1.8 * s, 0.1, Math.PI - 0.1);
      c.arc(cx + 1.8 * s, my - 1 * s, 1.8 * s, 0.1, Math.PI - 0.1);
      c.stroke();
    }
    c.restore();
  }

  // p: {tipo, x, y, w, h, umore, rot, senzaFaccia} in coordinate dello schermo (mondo)
  D.pezzo = function (c, p) {
    if (p.w <= 0.5) return;
    c.save();
    if (p.rot) {
      var mx = p.x + p.w / 2, my = p.y + p.h / 2;
      c.translate(mx, my);
      c.rotate(p.rot);
      c.translate(-mx, -my);
    }
    (CORPI[p.tipo] || CORPI.salmone)(c, p.x, p.y, p.w, p.h);
    if (!p.senzaFaccia) faccia(c, p);
    c.restore();
  };

  // bagliore dorato attorno al pezzo che arrivera' perfetto (bacchette d'oro)
  D.aura = function (c, p, t) {
    c.save();
    c.globalAlpha = 0.45 + 0.3 * Math.sin(t * 8);
    c.lineWidth = 4;
    c.strokeStyle = '#ffd84a';
    rr(c, p.x - 5, p.y - 5, p.w + 10, p.h + 10, 12);
    c.stroke();
    c.restore();
  };

  // ---------- font pixel 5x7 ----------

  var F = {
    A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110',
    C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110',
    E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
    G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001',
    I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100',
    K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
    M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001',
    O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
    Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
    S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
    U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100',
    W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
    Y: '10001100011000101010001000010000100', Z: '11111000010001000100010001000011111',
    '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110',
    '2': '01110100010000100010001000100011111', '3': '11111000100010000010000011000101110',
    '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
    '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
    '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
    '!': '00100001000010000100001000000000100', '?': '01110100010000100010001000000000100',
    '.': '00000000000000000000000000110001100', ',': '00000000000000000000011000010001000',
    ':': '00000011000110000000011000110000000', "'": '00100001000100000000000000000000000',
    '-': '00000000000000011111000000000000000', '/': '00001000010001000100010001000010000',
    ' ': '00000000000000000000000000000000000'
  };

  function pulisci(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  }

  function glifi(c, s, x0, y0, q, col) {
    c.fillStyle = col;
    for (var i = 0; i < s.length; i++) {
      var g = F[s[i]];
      if (!g) continue;
      for (var r = 0; r < 7; r++) {
        for (var k = 0; k < 5; k++) {
          if (g[r * 5 + k] === '1') c.fillRect(x0 + (i * 6 + k) * q, y0 + r * q, q, q);
        }
      }
    }
  }

  // testo centrato su x; y = bordo alto; cella = pixel del font in unita' di mondo
  function testo(c, v, s, x, y, cella, col, bordo) {
    s = pulisci(s);
    var q = Math.max(1, Math.round(cella * v.k));
    var w = (s.length * 6 - 1) * q;
    var x0 = Math.round(x * v.k - w / 2), y0 = Math.round(y * v.k);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (bordo) {
      for (var dx = -1; dx <= 1; dx++) {
        for (var dy = -1; dy <= 1; dy++) {
          if (dx || dy) glifi(c, s, x0 + dx * q, y0 + dy * q, q, bordo);
        }
      }
    }
    glifi(c, s, x0, y0, q, col);
    c.restore();
  }
  D.testo = testo;

  // ---------- immagini ----------

  // banco = frazione dell'altezza dell'immagine dove sta il piano del bancone;
  // cielo = colore sopra l'immagine quando la torre sale oltre
  var SFONDI = {
    mattina: { banco: 0.80, cielo: '#5a3018' },
    kaiten: { banco: 0.84, cielo: '#532d1d' },
    tramonto: { banco: 0.83, cielo: '#4e3371' },
    fiume: { banco: 0.81, cielo: '#3a222e' }
  };
  var IMG = {}, PIATTO = null, SUPERFICIE = 12; // px dal bordo alto del piatto al piano

  function carica(src) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };
      im.src = src;
    });
  }

  D.carica = function () {
    return Promise.all(Object.keys(SFONDI).map(function (n) {
      return carica('img/sfondi/' + n + '.png').then(function (im) { IMG[n] = im; });
    }).concat([carica('img/piatto.png').then(function (im) { PIATTO = im; })]));
  };

  function altezzaImg(im) { return im.naturalHeight * PX; }
  function altezzaPiatto() { return PIATTO ? (PIATTO.naturalHeight - SUPERFICIE) * PX : 24; }

  // y (schermo, a telecamera ferma) del piano del piatto su cui poggia la torre
  D.base = function (v, nome) {
    var im = IMG[nome];
    if (!im) return v.H - 76;
    var ih = altezzaImg(im);
    return aGriglia(v.H - ih + SFONDI[nome].banco * ih) - altezzaPiatto();
  };

  D.sfondo = function (c, v, nome, cam) {
    var im = IMG[nome];
    if (!im) {
      c.fillStyle = '#2b1a36';
      c.fillRect(0, 0, v.W, v.H);
      return;
    }
    var ih = altezzaImg(im), top = aGriglia(v.H - ih + (cam || 0) * 0.4);
    if (top > 0) {
      c.fillStyle = SFONDI[nome].cielo;
      c.fillRect(0, 0, v.W, top + 1);
    }
    if (top < v.H) {
      c.imageSmoothingEnabled = false;
      c.drawImage(im, 0, top, v.W, ih);
      c.imageSmoothingEnabled = true;
    }
  };

  D.piatto = function (c, v, y) {
    if (!PIATTO) {
      rr(c, v.W / 2 - 130, y, 260, 15, 6);
      riempi(c, '#c98552');
      return;
    }
    var pw = PIATTO.naturalWidth * PX, ph = PIATTO.naturalHeight * PX;
    c.imageSmoothingEnabled = false;
    c.drawImage(PIATTO, aGriglia((v.W - pw) / 2), y - SUPERFICIE * PX, pw, ph);
    c.imageSmoothingEnabled = true;
  };

  D.velo = function (c, v, a) {
    c.fillStyle = 'rgba(20,10,24,' + a + ')';
    c.fillRect(0, 0, v.W, v.H);
  };

  // ---------- interfaccia pixel ----------

  function cornice(c, x, y, w, h, fondo, luce, ombra) {
    c.fillStyle = PXOL;
    c.fillRect(x - 3, y - 3, w + 6, h + 6);
    c.fillStyle = fondo;
    c.fillRect(x, y, w, h);
    if (luce) { c.fillStyle = luce; c.fillRect(x, y, w, 3); }
    if (ombra) { c.fillStyle = ombra; c.fillRect(x, y + h - 3, w, 3); }
  }

  var TONI = {
    rosso: ['#e0405a', '#ff7088', '#9a2238', '#ffffff'],
    oro: ['#f6c945', '#fff0a0', '#b8860b', PXOL],
    scuro: ['#4a3a52', '#6a5a72', '#2a1f30', '#ffffff']
  };

  // pulsante pixel; restituisce il rettangolo toccabile
  D.pulsante = function (c, v, s, x, y, w, h, tono) {
    var t = TONI[tono || 'rosso'];
    x = aGriglia(x); y = aGriglia(y);
    cornice(c, x, y, w, h, t[2]);
    c.fillStyle = t[0];
    c.fillRect(x, y, w, h - 4.5);
    c.fillStyle = t[1];
    c.fillRect(x, y, w, 3);
    var cella = Math.min(2.4, (w - 16) / (pulisci(s).length * 6));
    testo(c, v, s, x + w / 2, y + (h - 4.5) / 2 - cella * 3.5, cella, t[3], t[3] === '#ffffff' ? PXOL : null);
    return { x: x - 3, y: y - 3, w: w + 6, h: h + 6 };
  };

  D.popup = function (c, v, s, x, y, age) {
    if (age > 0.7 && Math.floor(age * 20) % 2) return;
    var salto = age < 0.12 ? 4 : 0;
    testo(c, v, s, x, y - age * 30 - 22 - salto, 3.2, '#ffffff', PXOL);
  };

  // in alto: pezzi / obiettivo, barra di avanzamento, record; restituisce il tasto pausa
  D.hud = function (c, v, punti, obiettivo, record, conPausa) {
    testo(c, v, punti + ' / ' + obiettivo, v.W / 2, 18, 4.5, '#ffffff', PXOL);
    var bw = 198, bx = aGriglia((v.W - bw) / 2), by = 60;
    cornice(c, bx, by, bw, 9, '#2a1f30');
    var f = aGriglia(bw * Math.min(1, punti / obiettivo));
    if (f > 0) {
      c.fillStyle = '#f6c945';
      c.fillRect(bx, by, f, 9);
      c.fillStyle = '#fff0a0';
      c.fillRect(bx, by, f, 3);
    }
    testo(c, v, 'record ' + record, v.W / 2, 78, 1.6, '#f0c987', PXOL);
    return conPausa ? D.pulsante(c, v, 'II', v.W - 48, 16, 34, 34, 'scuro') : null;
  };

  // pannello centrale; restituisce la y dove mettere i pulsanti
  D.pannello = function (c, v, titolo, righe, colTitolo) {
    D.velo(c, v, 0.45);
    var w = 294, h = 96 + righe.length * 24 + 64;
    var x = aGriglia((v.W - w) / 2), y = aGriglia(Math.max(100, v.H * 0.3));
    cornice(c, x, y, w, h, '#f2efe0', '#ffffff', '#c9c4ad');
    testo(c, v, titolo, v.W / 2, y + 20, Math.min(4.2, (w - 24) / (pulisci(titolo).length * 6)), colTitolo || '#e0405a', null);
    righe.forEach(function (r, i) { testo(c, v, r, v.W / 2, y + 72 + i * 24, 2, PXOL, null); });
    return y + h - 62;
  };

  function lucchetto(c, cx, cy) {
    c.fillStyle = PXOL;
    c.fillRect(cx - 13.5, cy - 24, 27, 21);
    c.fillStyle = '#c9c4ad';
    c.fillRect(cx - 9, cy - 19.5, 18, 16.5);
    c.fillStyle = PXOL;
    c.fillRect(cx - 4.5, cy - 15, 9, 12);
    c.fillRect(cx - 18, cy - 6, 36, 27);
    c.fillStyle = '#f6c945';
    c.fillRect(cx - 15, cy - 3, 30, 21);
    c.fillStyle = '#fff0a0';
    c.fillRect(cx - 15, cy - 3, 30, 3);
    c.fillStyle = PXOL;
    c.fillRect(cx - 1.5, cy + 3, 3, 9);
  }

  function cartolina(c, v, x, y, w, h, L, aperto, rec) {
    x = aGriglia(x); y = aGriglia(y);
    var ih = aGriglia(h - 48), im = IMG[L.sfondo];
    cornice(c, x, y, w, h, '#f2efe0');
    if (im) {
      var sh = 240 * ih / w, sy = Math.max(0, Math.min(im.naturalHeight - sh, im.naturalHeight * 0.42 - sh / 2));
      c.imageSmoothingEnabled = false;
      c.drawImage(im, 0, sy, 240, sh, x, y, w, ih);
      c.imageSmoothingEnabled = true;
    }
    c.fillStyle = PXOL;
    c.fillRect(x, y + ih, w, 3);
    c.fillStyle = '#ffffff';
    c.fillRect(x, y + ih + 3, w, 3);
    testo(c, v, L.n + ' ' + L.nome, x + w / 2, y + ih + 12, 2.2, PXOL, null);
    var riga = !aperto ? 'bloccato' : rec >= L.obiettivo ? 'completato!' : 'record ' + (rec || 0) + ' / ' + L.obiettivo;
    testo(c, v, riga, x + w / 2, y + ih + 33, 1.6, aperto && rec >= L.obiettivo ? '#2f8f4f' : '#7a5a50', null);
    if (!aperto) {
      c.fillStyle = 'rgba(20,10,24,0.62)';
      c.fillRect(x, y, w, ih);
      lucchetto(c, x + w / 2, y + ih / 2 + 4);
    }
  }

  // menu: restituisce le zone toccabili [{x,y,w,h,azione}]
  D.menu = function (c, v, dati, t) {
    var zone = [];
    D.sfondo(c, v, 'mattina', 0);
    D.velo(c, v, 0.5);

    D.pezzo(c, { tipo: 'salmone', x: 14, y: 50 + Math.sin(t * 2) * 3, w: 64, h: 30, umore: 'felice' });
    D.pezzo(c, { tipo: 'maki', x: v.W - 78, y: 50 + Math.sin(t * 2 + 1.5) * 3, w: 64, h: 30, umore: 'neutro' });
    testo(c, v, 'torre', v.W / 2, 22, 6.5, '#ffffff', PXOL);
    testo(c, v, 'di sushi', v.W / 2, 78, 4.4, '#ffd36a', PXOL);

    var top = 130, basso = 84, gap = 15;
    var cw = 160, ch = Math.min(196, (v.H - top - basso - gap) / 2);
    var x0 = (v.W - cw * 2 - gap) / 2;
    T.LIVELLI.forEach(function (L, i) {
      var x = x0 + (i % 2) * (cw + gap), y = top + Math.floor(i / 2) * (ch + gap);
      var aperto = L.n <= dati.sbloccato;
      cartolina(c, v, x, y, cw, ch, L, aperto, dati.record[L.n] || 0);
      if (aperto) zone.push({ x: x, y: y, w: cw, h: ch, azione: { tipo: 'livello', n: L.n } });
    });

    var yb = top + 2 * ch + gap + 22;
    if (dati.buono) {
      zone.push(Object.assign(D.pulsante(c, v, 'il premio', 14, yb, 180, 44, 'oro'), { azione: { tipo: 'buono' } }));
      zone.push(Object.assign(D.pulsante(c, v, dati.suono ? 'suono si' : 'suono no', 206, yb, 140, 44, 'scuro'), { azione: { tipo: 'suono' } }));
    } else {
      zone.push(Object.assign(D.pulsante(c, v, dati.suono ? 'suono si' : 'suono no', (v.W - 170) / 2, yb, 170, 44, 'scuro'), { azione: { tipo: 'suono' } }));
    }
    return zone;
  };

  // ---------- buono premio: scontrino del sushi bar ----------

  function rett(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(aGriglia(x), aGriglia(y), aGriglia(w), aGriglia(h));
  }
  function larghezza(s, cella) { return (pulisci(s).length * 6 - 1) * cella; }
  function aSinistra(c, v, s, x, y, cella, col) { testo(c, v, s, x + larghezza(s, cella) / 2, y, cella, col, null); }
  function aDestra(c, v, s, x, y, cella, col) { testo(c, v, s, x - larghezza(s, cella) / 2, y, cella, col, null); }
  function tratteggio(c, x, y, w, col) {
    for (var i = 0; i < w; i += 9) rett(c, x + i, y, Math.min(4.5, w - i), 1.5, col);
  }

  var FRASE = ['ora che ti sei dimostrata', 'una maestra di sushi,', 'devi offrire una cena', 'a chi ti ha dato quel', 'biscotto della fortuna!'];
  var ALTO_SCONTRINO = 484;

  // disegna lo scontrino-premio; restituisce la y sotto lo scontrino
  D.buono = function (c, v) {
    D.sfondo(c, v, 'fiume', 0);
    D.velo(c, v, 0.55);
    var w = 276, h = ALTO_SCONTRINO, x = aGriglia((v.W - w) / 2);
    var y = aGriglia(Math.max(16, (v.H - h - 80) / 2));
    var carta = '#fbf8f0', inchiostro = PXOL, grigio = '#8a7a70', righe = '#b9ab9a';
    rett(c, x + 6, y + 6, w, h, 'rgba(0,0,0,0.35)');
    rett(c, x, y, w, h, carta);
    for (var i = 0; i < w; i += 12) {                 // bordi strappati a zig-zag
      rett(c, x + i, y - 3, 6, 3, carta);
      rett(c, x + i + 6, y + h, 6, 3, carta);
    }

    var L = x + 18, R = x + w - 18, yy = y + 20;
    D.pezzo(c, { tipo: 'maki', x: v.W / 2 - 22, y: yy, w: 44, h: 26, umore: 'felice' });
    yy += 38;
    testo(c, v, 'sushi bar la torre', v.W / 2, yy, 2.1, inchiostro, null);
    testo(c, v, 'scontrino n. 000' + T.LIVELLI.length, v.W / 2, yy + 20, 1.4, grigio, null);
    yy += 42;
    tratteggio(c, L, yy, R - L, righe);
    yy += 12;
    var pezzi = T.LIVELLI.reduce(function (n, L) { return n + L.obiettivo; }, 0);
    [['livelli', T.LIVELLI.length + ' / ' + T.LIVELLI.length], ['torre di sushi', 'ok'],
     ['pezzi impilati', String(pezzi)], ['maestra di sushi', 'si']].forEach(function (r) {
      aSinistra(c, v, r[0], L, yy, 1.6, inchiostro);
      aDestra(c, v, r[1], R, yy, 1.6, inchiostro);
      yy += 20;
    });
    tratteggio(c, L, yy + 2, R - L, righe);
    yy += 16;
    aSinistra(c, v, 'totale', L, yy, 3, inchiostro);
    aDestra(c, v, '1 cena', R, yy, 3, '#c8304b');
    yy += 36;
    tratteggio(c, L, yy, R - L, righe);
    yy += 14;
    FRASE.forEach(function (r) {
      testo(c, v, r, v.W / 2, yy, 1.5, inchiostro, null);
      yy += 18;
    });
    yy += 10;
    var bx = L + 20;                                   // codice a barre
    for (i = 0; bx < R - 20; i++) {
      var bw = 1.5 * (1 + (i * 7 % 3));
      if (i % 2 === 0) rett(c, bx, yy, bw, 34, inchiostro);
      bx += bw;
    }
    yy += 44;
    testo(c, v, 'grazie e buon appetito', v.W / 2, yy, 1.4, grigio, null);
    yy += 26;                                          // timbro
    rett(c, v.W / 2 - 78, yy - 3, 156, 36, '#c8304b');
    rett(c, v.W / 2 - 75, yy, 150, 30, carta);
    testo(c, v, 'da offrire', v.W / 2, yy + 8, 2.2, '#c8304b', null);
    return y + h;
  };

  var COLORI = ['#e0405a', '#f6c945', '#7ec8ff', '#9ccc65', '#ff9a76', '#ffffff', '#c88cff'];
  D.nuoviCoriandoli = function (v, n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({
        x: Math.random() * v.W, y: -20 - Math.random() * v.H * 0.6,
        vy: 60 + Math.random() * 90, f: Math.random() * 6, col: COLORI[i % COLORI.length],
        s: 4.5 + Math.floor(Math.random() * 3) * 1.5
      });
    }
    return out;
  };
  D.coriandoli = function (c, lista, t) {
    lista.forEach(function (p) {
      c.fillStyle = p.col;
      var x = aGriglia(p.x + Math.sin(t * 3 + p.f) * 12);
      c.fillRect(x, aGriglia(p.y), p.s, Math.abs(Math.sin(t * 5 + p.f)) * p.s + 1.5);
    });
  };
})();
