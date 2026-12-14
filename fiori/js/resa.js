/* Resa dei fiori: prende il disegno vettoriale (Disegni) da una tela nascosta
   e lo ridisegna, a ogni fotogramma, come caratteri ASCII colorati oppure come
   nuvola di punti con fibre e linee. Tutto scritto a mano in un ImageData:
   niente fillText per fotogramma, così regge anche sul telefono. */
(function () {
  'use strict';

  const D = window.Disegni;
  const MANICO_Y = 905; // dove si raccolgono i gambi, nel disegno
  const CARATTERI = '.,:;\'-~=+*!ilcrxoeasz%#&@WMB8$';

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  function Resa(tela, bagliore) {
    const ctx = tela.getContext('2d');
    const gctx = bagliore.getContext('2d');
    const fonte = document.createElement('canvas');
    const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cssW = 0, cssH = 0, dpr = 1, W = 0, H = 0;
    let img = null, d = null, d32 = null;
    let margini = { alto: 0, basso: 0 };
    let tipo = 'mazzo', modo = 'ascii';
    let fonteDati = null, bbox = null;
    let el = null;          // elementi visibili (celle o punti)
    let glifi = null;       // maschere dei caratteri per la dimensione attuale
    let tInizio = 0;        // inizio dell'animazione d'ingresso
    let spegni = 0;         // inizio della dissolvenza prima di cambiare mazzo
    let prossimo = null;    // cambio in attesa della dissolvenza
    let t = 0, tPrec = 0;
    let stelle = [];
    const dito = { x: 0, y: 0, vx: 0, vy: 0, attivo: false, ultimo: 0 };

    /* ---------- dimensioni ---------- */

    function misura() {
      const r = tela.getBoundingClientRect();
      cssW = Math.max(1, r.width);
      cssH = Math.max(1, r.height);
      // al massimo ~3,2 milioni di pixel: oltre, il telefono arranca
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (cssW * cssH)));
      W = Math.round(cssW * dpr);
      H = Math.round(cssH * dpr);
      tela.width = W;
      tela.height = H;
      bagliore.width = Math.max(1, W >> 2);
      bagliore.height = Math.max(1, H >> 2);
      img = ctx.createImageData(W, H);
      d = img.data;
      d32 = new Uint32Array(d.buffer);
      creaStelle();
    }

    function creaStelle() {
      stelle = [];
      const n = Math.round(cssW * cssH / 5200);
      for (let i = 0; i < n; i++) {
        stelle.push({ x: Math.random() * cssW, y: Math.random() * cssH, v: 4 + Math.random() * 10, f: Math.random() * 6.3, c: Math.random() < 0.8 ? 0 : 1 });
      }
    }

    /* ---------- disegno sorgente ---------- */

    function preparaFonte() {
      D.disegna(tipo, fonte);
      const fx = fonte.getContext('2d', { willReadFrequently: true });
      fonteDati = fx.getImageData(0, 0, D.LARGO, D.ALTO).data;
      // rettangolo che contiene davvero il disegno
      let x0 = D.LARGO, y0 = D.ALTO, x1 = 0, y1 = 0;
      for (let y = 0; y < D.ALTO; y += 2) {
        for (let x = 0; x < D.LARGO; x += 2) {
          if (fonteDati[(y * D.LARGO + x) * 4 + 3] > 20) {
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
      }
      bbox = { x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 };
    }

    // da coordinate del disegno a pixel CSS dello schermo
    function adattamento() {
      const alto = margini.alto, areaH = Math.max(100, cssH - margini.alto - margini.basso);
      const k = Math.min(cssW * 0.96 / bbox.w, areaH / bbox.h);
      const ox = (cssW - bbox.w * k) / 2 - bbox.x * k;
      const oy = alto + (areaH - bbox.h * k) / 2 - bbox.y * k;
      return { k, ox, oy, manicoY: oy + MANICO_Y * k, cimaY: oy + bbox.y * k, centroX: ox + D.LARGO / 2 * k };
    }

    function alfa(x, y) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= D.LARGO || y >= D.ALTO) return 0;
      return fonteDati[(y * D.LARGO + x) * 4 + 3];
    }

    /* ---------- caratteri ---------- */

    function preparaGlifi(gw, gh) {
      const c = document.createElement('canvas');
      c.width = gw; c.height = gh;
      const x = c.getContext('2d', { willReadFrequently: true });
      const corpo = Math.max(6, Math.round(gh * 0.9));
      x.font = `bold ${corpo}px ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff';
      const lista = [];
      for (const ch of CARATTERI) {
        x.clearRect(0, 0, gw, gh);
        x.fillText(ch, gw / 2, gh / 2 + gh * 0.05);
        const px = x.getImageData(0, 0, gw, gh).data;
        const m = new Uint8Array(gw * gh);
        let somma = 0;
        for (let i = 0; i < m.length; i++) { m[i] = px[i * 4 + 3]; somma += m[i]; }
        if (somma > 0) lista.push({ ch, m, somma });
      }
      lista.sort((a, b) => a.somma - b.somma);
      const glitch = [];
      for (const ch of '|/\\-_=') {
        x.clearRect(0, 0, gw, gh);
        x.fillText(ch, gw / 2, gh / 2 + gh * 0.05);
        const px = x.getImageData(0, 0, gw, gh).data;
        const m = new Uint8Array(gw * gh);
        for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3];
        glitch.push(m);
      }
      return { gw, gh, maschere: lista.map(g => g.m), glitch };
    }

    /* ---------- costruzione degli elementi ---------- */

    function base(n) {
      return {
        n,
        hx: new Float32Array(n), hy: new Float32Array(n),   // posizione di riposo
        sx: new Float32Array(n), sy: new Float32Array(n),   // partenza dell'ingresso
        ox: new Float32Array(n), oy: new Float32Array(n),   // spostamento (molla)
        vx: new Float32Array(n), vy: new Float32Array(n),
        x: new Float32Array(n), y: new Float32Array(n),     // posizione disegnata
        r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n),
        q: new Uint8Array(n),                               // carattere o grandezza del punto
        rit: new Float32Array(n),                           // ritardo d'ingresso
        fase: new Float32Array(n),
        alt: new Float32Array(n),                           // 0 al manico, 1 in cima
      };
    }

    function costruisciAscii(a) {
      const larghezza = bbox.w * a.k;
      const cw0 = clamp(larghezza / 125, 3, 7);
      const gw = Math.max(4, Math.round(cw0 * dpr));
      const gh = Math.max(6, Math.round(cw0 * 1.55 * dpr));
      const cw = gw / dpr, ch = gh / dpr;
      glifi = preparaGlifi(gw, gh);
      const nG = glifi.maschere.length;
      const cols = Math.ceil(larghezza / cw), rows = Math.ceil(bbox.h * a.k / ch);
      const x0 = a.ox + bbox.x * a.k, y0 = a.oy + bbox.y * a.k;
      const celle = [];
      const passo = Math.max(1, Math.floor(cw / a.k / 4));
      for (let rI = 0; rI < rows; rI++) {
        for (let cI = 0; cI < cols; cI++) {
          const sx0 = (x0 + cI * cw - a.ox) / a.k, sy0 = (y0 + rI * ch - a.oy) / a.k;
          const sx1 = sx0 + cw / a.k, sy1 = sy0 + ch / a.k;
          let sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
          for (let y = sy0 | 0; y < sy1; y += passo) {
            if (y < 0 || y >= D.ALTO) continue;
            for (let x = sx0 | 0; x < sx1; x += passo) {
              n++;
              if (x < 0 || x >= D.LARGO) continue;
              const j = (y * D.LARGO + x) * 4, al = fonteDati[j + 3];
              if (!al) continue;
              sr += fonteDati[j] * al; sg += fonteDati[j + 1] * al; sb += fonteDati[j + 2] * al; sa += al;
            }
          }
          if (!n) continue;
          const cop = sa / (n * 255);
          if (cop < 0.07) continue;
          let R = sr / sa, G = sg / sa, B = sb / sa;
          const mx = Math.max(R, G, B);
          const v = Math.pow(cop, 0.7) * (0.25 + 0.75 * mx / 255);
          const sp = 1.12; // un filo piu' vivi
          celle.push([x0 + (cI + 0.5) * cw, y0 + (rI + 0.5) * ch, Math.min(255, R * sp), Math.min(255, G * sp), Math.min(255, B * sp), clamp(Math.round(v * (nG - 1)), 0, nG - 1)]);
        }
      }
      const e = base(celle.length);
      e.tipo = 'ascii';
      riempi(e, celle, a, (i, c) => { e.q[i] = c[5]; });
      // ingresso: crescono dal manico verso l'alto, cadendo un poco a posto
      for (let i = 0; i < e.n; i++) {
        e.rit[i] = (movimentoRidotto ? 0.3 : 1.25) * e.alt[i] + Math.random() * 0.35;
        e.sx[i] = e.hx[i] + (Math.random() - 0.5) * 90;
        e.sy[i] = e.hy[i] + 30 + Math.random() * 70;
      }
      return e;
    }

    function costruisciPunti(a) {
      // quanti pixel del disegno sono pieni
      let pieni = 0;
      for (let y = bbox.y; y < bbox.y + bbox.h; y += 2) {
        for (let x = bbox.x; x < bbox.x + bbox.w; x += 2) if (alfa(x, y) > 40) pieni += 4;
      }
      const areaCss = pieni * a.k * a.k;
      const N = clamp(Math.round(areaCss / 4.2), 6000, 42000);
      const passo = Math.sqrt(pieni / N);
      const punti = [], fibre = [];
      for (let y = bbox.y; y < bbox.y + bbox.h; y += passo) {
        for (let x = bbox.x; x < bbox.x + bbox.w; x += passo) {
          const px = x + Math.random() * passo, py = y + Math.random() * passo;
          const al = alfa(px, py);
          if (al < 30 || Math.random() * 255 > al + 60) continue;
          const j = ((py | 0) * D.LARGO + (px | 0)) * 4;
          let R = fonteDati[j], G = fonteDati[j + 1], B = fonteDati[j + 2];
          // bordo: dove l'alfa cambia in fretta escono le fibre
          const gx = alfa(px + 3, py) - alfa(px - 3, py), gy = alfa(px, py + 3) - alfa(px, py - 3);
          const forza = Math.hypot(gx, gy) / 510;
          const grande = Math.random() < 0.07 ? 2 : 1;
          const idx = punti.length;
          punti.push([a.ox + px * a.k, a.oy + py * a.k, Math.min(255, R * 1.2), Math.min(255, G * 1.2), Math.min(255, B * 1.2), grande]);
          if (forza > 0.22 && Math.random() < 0.8) {
            const quante = Math.random() < 0.35 ? 2 : 1;
            for (let f = 0; f < quante; f++) {
              const ang = Math.atan2(-gy, -gx) + (Math.random() - 0.5) * 0.9;
              const l = (4 + Math.random() * 14) * a.k * (0.6 + forza);
              // fibre chiare, tra il colore del petalo e il bianco
              fibre.push(idx, Math.cos(ang) * l, Math.sin(ang) * l, (R + 255 * 1.2) / 2.2, (G + 255 * 1.2) / 2.2, (B + 255 * 1.2) / 2.2);
            }
          }
        }
      }
      const e = base(punti.length);
      e.tipo = 'punti';
      riempi(e, punti, a, (i, c) => { e.q[i] = c[5]; });
      const nf = fibre.length / 6;
      e.fibre = { n: nf, p: new Uint32Array(nf), dx: new Float32Array(nf), dy: new Float32Array(nf), r: new Uint8Array(nf), g: new Uint8Array(nf), b: new Uint8Array(nf) };
      for (let i = 0; i < nf; i++) {
        const o = i * 6;
        e.fibre.p[i] = fibre[o]; e.fibre.dx[i] = fibre[o + 1]; e.fibre.dy[i] = fibre[o + 2];
        e.fibre.r[i] = Math.min(255, fibre[o + 3]); e.fibre.g[i] = Math.min(255, fibre[o + 4]); e.fibre.b[i] = Math.min(255, fibre[o + 5]);
      }
      // ingresso: uno sciame da tutto lo schermo che si posa sul mazzo
      for (let i = 0; i < e.n; i++) {
        e.rit[i] = movimentoRidotto ? Math.random() * 0.2 : Math.random() * 0.55 + e.alt[i] * 0.6;
        e.sx[i] = Math.random() * cssW;
        e.sy[i] = Math.random() * cssH;
      }
      return e;
    }

    function riempi(e, lista, a, extra) {
      const alto = Math.max(1, a.manicoY - a.cimaY);
      for (let i = 0; i < lista.length; i++) {
        const c = lista[i];
        e.hx[i] = c[0]; e.hy[i] = c[1];
        e.r[i] = c[2]; e.g[i] = c[3]; e.b[i] = c[4];
        e.fase[i] = Math.random() * Math.PI * 2;
        e.alt[i] = clamp((a.manicoY - c[1]) / alto, 0, 1);
        extra(i, c);
      }
      e.adatta = a;
    }

    function costruisci() {
      const a = adattamento();
      el = modo === 'ascii' ? costruisciAscii(a) : costruisciPunti(a);
      tInizio = t;
      spegni = 0;
    }

    /* ---------- movimento ---------- */

    function aggiorna(dt) {
      const e = el, a = e.adatta;
      const durata = e.tipo === 'ascii' ? 0.9 : 1.7;
      const tt = t - tInizio;
      // il mazzo oscilla tutto insieme attorno al manico, piu' un tremolio in cima
      const ampiezza = movimentoRidotto ? 0.2 : 1;
      const ang = ampiezza * (0.018 * Math.sin(t * 0.62) + 0.008 * Math.sin(t * 1.37 + 1));
      const raggio = 78, r2 = raggio * raggio;
      const dAttivo = dito.attivo && t - dito.ultimo < 0.25;
      const K = 55, C = 7.5;
      for (let i = 0; i < e.n; i++) {
        const p = clamp((tt - e.rit[i]) / durata, 0, 1);
        const k = easeOut(p);
        const hx = e.hx[i], hy = e.hy[i];
        const bx = e.sx[i] + (hx - e.sx[i]) * k;
        const by = e.sy[i] + (hy - e.sy[i]) * k;
        // vento
        const leva = a.manicoY - hy;
        const tremo = ampiezza * e.alt[i] * e.alt[i] * 1.6 * Math.sin(t * 1.9 + hx * 0.035 + e.fase[i] * 0.2);
        const wx = ang * leva + tremo;
        const wy = -ang * (hx - a.centroX) * 0.3;
        // molla verso il riposo, il dito spinge via
        let fx = -K * e.ox[i] - C * e.vx[i];
        let fy = -K * e.oy[i] - C * e.vy[i];
        if (dAttivo) {
          const dx = bx + e.ox[i] - dito.x, dy = by + e.oy[i] - dito.y;
          const q = dx * dx + dy * dy;
          if (q < r2) {
            const dd = Math.sqrt(q) || 1, f = 1 - dd / raggio;
            const spinta = 5200 * f * f;
            fx += dx / dd * spinta + dito.vx * 9 * f;
            fy += dy / dd * spinta + dito.vy * 9 * f;
          }
        }
        e.vx[i] += fx * dt; e.vy[i] += fy * dt;
        e.ox[i] += e.vx[i] * dt; e.oy[i] += e.vy[i] * dt;
        e.x[i] = bx + wx + e.ox[i];
        e.y[i] = by + wy + e.oy[i];
      }
    }

    // spinta forte (tocco veloce): i fiori si sparpagliano e tornano
    function scoppio(x, y, forza) {
      if (!el) return;
      const e = el, R = 150;
      for (let i = 0; i < e.n; i++) {
        const dx = e.x[i] - x, dy = e.y[i] - y, dd = Math.hypot(dx, dy) || 1;
        if (dd > R) continue;
        const f = (1 - dd / R) * (forza || 900) * (0.6 + Math.random() * 0.8);
        e.vx[i] += dx / dd * f + (Math.random() - 0.5) * 120;
        e.vy[i] += dy / dd * f + (Math.random() - 0.5) * 120;
      }
    }

    /* ---------- scrittura nei pixel ---------- */

    function punto(px, py, s, r, g, b) {
      px |= 0; py |= 0;
      if (px < 0 || py < 0 || px + s > W || py + s > H) return;
      for (let yy = 0; yy < s; yy++) {
        let j = ((py + yy) * W + px) * 4;
        for (let xx = 0; xx < s; xx++, j += 4) {
          d[j] += r; d[j + 1] += g; d[j + 2] += b;
        }
      }
    }

    // linea con alfa che sfuma da a0 ad a1 (pixel del dispositivo)
    function linea(x0, y0, x1, y1, r, g, b, a0, a1) {
      const dx = x1 - x0, dy = y1 - y0;
      const passi = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
      if (passi < 1) return;
      const ix = dx / passi, iy = dy / passi, ia = (a1 - a0) / passi;
      let x = x0, y = y0, al = a0;
      for (let s = 0; s <= passi; s++, x += ix, y += iy, al += ia) {
        const px = x | 0, py = y | 0;
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const j = (py * W + px) * 4;
        d[j] += r * al; d[j + 1] += g * al; d[j + 2] += b * al;
      }
    }

    function glifo(m, px, py, r, g, b) {
      const gw = glifi.gw, gh = glifi.gh;
      px = Math.round(px - gw / 2); py = Math.round(py - gh / 2);
      if (px < 0 || py < 0 || px + gw > W || py + gh > H) return;
      for (let yy = 0, k = 0; yy < gh; yy++) {
        let j = ((py + yy) * W + px) * 4;
        for (let xx = 0; xx < gw; xx++, k++, j += 4) {
          const v = m[k];
          if (v) { d[j] += (r * v) >> 8; d[j + 1] += (g * v) >> 8; d[j + 2] += (b * v) >> 8; }
        }
      }
    }

    function luceGenerale() {
      // dissolvenza prima di un cambio di mazzo
      return spegni ? clamp(1 - (t - spegni) / 0.45, 0, 1) : 1;
    }

    // banda di "scansione" che ogni tanto attraversa il mazzo
    function scansione() {
      if (movimentoRidotto || !el) return null;
      const ciclo = 9, u = ((t - tInizio - 2.5) % ciclo) / 2.4;
      if (t - tInizio < 2.5 || u < 0 || u > 1) return null;
      const a = el.adatta;
      const sx = a.ox + bbox.x * a.k - 80, larg = bbox.w * a.k + 160;
      return { x: sx + larg * u, banda: 34 };
    }

    function disegnaStelle(dt) {
      for (const s of stelle) {
        s.y -= s.v * dt;
        if (s.y < -4) { s.y = cssH + 4; s.x = Math.random() * cssW; }
        const l = 0.25 + 0.25 * Math.sin(t * 1.3 + s.f);
        const c = s.c ? [255, 200, 220] : [200, 210, 255];
        if (modo === 'ascii' && glifi) glifo(glifi.maschere[0], s.x * dpr, s.y * dpr, c[0] * l, c[1] * l, c[2] * l);
        else punto(s.x * dpr, s.y * dpr, Math.max(1, Math.round(dpr)), c[0] * l, c[1] * l, c[2] * l);
      }
    }

    function disegnaAscii() {
      const e = el, luce = luceGenerale(), tt = t - tInizio;
      const nG = glifi.maschere.length;
      const sc = scansione();
      for (let i = 0; i < e.n; i++) {
        const p = (tt - e.rit[i]) / 0.9;
        if (p <= 0) continue;
        let m = glifi.maschere[e.q[i]];
        let br = luce * (0.86 + 0.14 * Math.sin(t * 2.2 + e.fase[i]));
        // in volo: caratteri a caso che si fermano sul loro
        if (p < 1) {
          if (Math.random() > p) m = glifi.maschere[(Math.random() * nG) | 0];
          br *= Math.min(1, p * 2.2);
        }
        // spostati dal dito: si accendono un poco
        const sp = Math.abs(e.ox[i]) + Math.abs(e.oy[i]);
        if (sp > 3) br *= 1 + Math.min(0.6, sp / 40);
        let x = e.x[i];
        if (sc) {
          const dx = Math.abs(x - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            if (Math.random() < f * 0.7) m = glifi.glitch[(Math.random() * glifi.glitch.length) | 0];
            br *= 1 + f * 0.9;
            x -= f * 6;
          }
        }
        glifo(m, x * dpr, e.y[i] * dpr, e.r[i] * br, e.g[i] * br, e.b[i] * br);
      }
    }

    function disegnaPunti() {
      const e = el, luce = luceGenerale(), tt = t - tInizio;
      const sc = scansione();
      const s1 = Math.max(1, Math.round(dpr)), s2 = Math.max(2, Math.round(dpr * 1.8));
      for (let i = 0; i < e.n; i++) {
        const p = (tt - e.rit[i]) / 1.7;
        if (p <= 0) continue;
        let br = luce * (0.82 + 0.18 * Math.sin(t * 2.6 + e.fase[i]));
        if (p < 1) br *= 0.35 + 0.65 * p;
        const x = e.x[i] * dpr, y = e.y[i] * dpr;
        const R = e.r[i] * br, G = e.g[i] * br, B = e.b[i] * br;
        punto(x, y, e.q[i] === 2 ? s2 : s1, R, G, B);
        // scie: chi si muove in fretta lascia una riga
        const vx = e.vx[i], vy = e.vy[i];
        const vel = Math.abs(vx) + Math.abs(vy);
        if (vel > 60) {
          const lun = Math.min(0.09, vel / 9000);
          linea(x, y, x - vx * lun * dpr, y - vy * lun * dpr, (R + 200) / 2, (G + 200) / 2, (B + 200) / 2, 0.7, 0);
        } else if (p < 1 && p > 0.05) {
          // durante l'ingresso, filamenti di luce dietro i punti in volo
          const k = easeOut(clamp(p, 0, 1)), k2 = easeOut(clamp(p - 0.06, 0, 1));
          const qx = (e.sx[i] + (e.hx[i] - e.sx[i]) * k2) * dpr, qy = (e.sy[i] + (e.hy[i] - e.sy[i]) * k2) * dpr;
          if (k - k2 > 0.004) linea(x, y, qx, qy, R, G, B, 0.5, 0);
        }
        if (sc && (i & 3) === 0) {
          const dx = Math.abs(e.x[i] - sc.x);
          if (dx < sc.banda) {
            const f = 1 - dx / sc.banda;
            // righe orizzontali grigio-perla, solo un punto su quattro
            const l = (18 + 50 * (e.fase[i] / 6.3)) * f * dpr;
            linea(x, y, x - l, y, R * 0.25 + 150, G * 0.25 + 150, B * 0.25 + 155, 0.32 * f * luce, 0);
          }
        }
      }
      // fibre sui bordi dei petali
      const f = e.fibre;
      for (let i = 0; i < f.n; i++) {
        const pi = f.p[i];
        const p = (tt - e.rit[pi]) / 1.7;
        if (p <= 0.6) continue;
        const ondeggia = 1 + 0.18 * Math.sin(t * 1.8 + e.fase[pi]);
        const x = e.x[pi] * dpr, y = e.y[pi] * dpr;
        const al = luce * Math.min(1, (p - 0.6) * 2.5) * 0.5;
        linea(x, y, x + f.dx[i] * ondeggia * dpr, y + f.dy[i] * ondeggia * dpr, f.r[i], f.g[i], f.b[i], al, 0);
      }
    }

    /* ---------- ciclo ---------- */

    function fotogramma(ora) {
      t = ora / 1000;
      const dt = Math.min(0.05, Math.max(0.001, t - tPrec));
      tPrec = t;
      if (prossimo && t - spegni > 0.45) {
        tipo = prossimo.tipo; modo = prossimo.modo; prossimo = null;
        preparaFonte();
        costruisci();
      }
      d32.fill(0xff000000);
      disegnaStelle(dt);
      if (el) {
        aggiorna(dt);
        el.tipo === 'ascii' ? disegnaAscii() : disegnaPunti();
      }
      ctx.putImageData(img, 0, 0);
      // bagliore: copia piccola e sfocata, ingrandita sopra con "screen"
      gctx.clearRect(0, 0, bagliore.width, bagliore.height);
      gctx.filter = 'blur(2px) saturate(1.3)';
      gctx.drawImage(tela, 0, 0, bagliore.width, bagliore.height);
      gctx.filter = 'none';
      requestAnimationFrame(fotogramma);
    }

    /* ---------- verso la pagina ---------- */

    function mostra(nuovoTipo, nuovoModo) {
      if (el && !spegni) {
        spegni = t;
        // i vecchi fiori si disperdono mentre si spengono
        for (let i = 0; i < el.n; i++) {
          el.vx[i] += (Math.random() - 0.5) * 500;
          el.vy[i] += -Math.random() * 300 - 100;
        }
      }
      prossimo = { tipo: nuovoTipo || tipo, modo: nuovoModo || modo };
      if (!el) spegni = t - 1; // primo avvio: subito
    }

    function ridimensiona(nuoviMargini) {
      if (nuoviMargini) margini = nuoviMargini;
      misura();
      if (fonteDati) costruisci();
    }

    function muoviDito(x, y, attivo) {
      const ora = performance.now() / 1000;
      const dt = Math.max(0.008, ora - (dito.ultimo || ora));
      if (dito.attivo && attivo) {
        dito.vx = dito.vx * 0.5 + (x - dito.x) / dt * 0.5;
        dito.vy = dito.vy * 0.5 + (y - dito.y) / dt * 0.5;
      } else {
        dito.vx = dito.vy = 0;
      }
      dito.x = x; dito.y = y; dito.attivo = attivo; dito.ultimo = ora;
      dito.vx = clamp(dito.vx, -1500, 1500); dito.vy = clamp(dito.vy, -1500, 1500);
    }

    // immagine da salvare: il fotogramma attuale col suo bagliore
    function foto() {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#000';
      x.fillRect(0, 0, W, H);
      x.drawImage(tela, 0, 0);
      x.globalCompositeOperation = 'screen';
      x.globalAlpha = 0.85;
      x.drawImage(bagliore, 0, 0, W, H);
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
      return { canvas: c, dpr };
    }

    misura();
    requestAnimationFrame(o => { tPrec = o / 1000; fotogramma(o); });

    return {
      mostra,
      ridimensiona,
      muoviDito,
      scoppio,
      foto,
      get tipo() { return prossimo ? prossimo.tipo : tipo; },
      get modo() { return prossimo ? prossimo.modo : modo; },
      get quanti() { return el ? el.n : 0; },
    };
  }

  window.Resa = Resa;
})();
