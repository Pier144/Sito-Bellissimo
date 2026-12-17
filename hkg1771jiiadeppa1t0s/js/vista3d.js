/* Vista 3D: come si guarda il modello dei girasoli (modello3d.js).
   - posa: imbardata (giro attorno all'asse verticale del mazzo) e beccheggio;
   - adatta: scala e centro perche' il mazzo stia nell'area, anche girato;
   - proietta: posizione a schermo e profondita' di ogni punto (con prospettiva);
   - luce e carattere: stile "Materia" (il carattere dice cosa si disegna, la
     luce cambia solo il colore);
   - griglia (ASCII) e visibili (punti): chi sta davanti copre chi sta dietro.
   Niente DOM: si usa dal browser (window.Vista3D) e dai test (require). */
(function (radice) {
  'use strict';

  // luce fissa rispetto a chi guarda: in alto a sinistra, davanti
  const LUCE = (() => { const v = [-0.45, 0.6, 0.66], l = Math.hypot(...v); return v.map(x => x / l); })();
  const TRATTI = ['-', '/', '|', '\\']; // 0, 45, 90, 135 gradi

  function posa(imb, becc, m) {
    return {
      cy: Math.cos(imb), sy: Math.sin(imb), cp: Math.cos(becc), sp: Math.sin(becc),
      ax: m.asse.x, az: m.asse.z, yc: (m.limiti.ymin + m.limiti.ymax) / 2,
    };
  }

  // area: { w, h, alto, basso, pieno } in pixel CSS
  function adatta(m, area) {
    const L = m.limiti, altezza = L.ymax - L.ymin;
    const areaH = Math.max(100, area.h - area.alto - area.basso);
    const D = altezza * 2.4;
    // i punti piu' vicini si ingrandiscono fino a D / (D - raggio)
    const ingr = D / (D - L.raggio);
    const k = Math.min(area.w * (area.pieno ? 1.1 : 0.96) / (2 * L.raggio), areaH / altezza) / ingr;
    const cx = area.w / 2, cy = area.alto + areaH / 2, yc = (L.ymin + L.ymax) / 2;
    return {
      k, cx, cy, D, yc,
      manicoY: cy + (yc - L.ymin) * k, cimaY: cy - (L.ymax - yc) * k,
      centroX: cx, mezzaL: L.raggio * k, sinistra: cx - L.raggio * k, larghezza: 2 * L.raggio * k,
    };
  }

  function proietta(m, po, ad, X, Y, Z) {
    const P = m.P, n = m.n, { cy, sy, cp, sp, ax, az, yc } = po, k = ad.k, D = ad.D, cx = ad.cx, cY = ad.cy;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x0 = P[j] - ax, y0 = P[j + 1] - yc, z0 = P[j + 2] - az;
      const x1 = x0 * cy + z0 * sy, z1 = -x0 * sy + z0 * cy;
      const y2 = y0 * cp - z1 * sp, z2 = y0 * sp + z1 * cp;
      const f = k * D / (D - z2);
      X[i] = cx + x1 * f;
      Y[i] = cY - y2 * f;
      Z[i] = z2;
    }
  }

  // ruota un vettore (normale, tangente, fibra): niente traslazione
  function ruota(po, x, y, z, out) {
    const x1 = x * po.cy + z * po.sy, z1 = -x * po.sy + z * po.cy;
    out[0] = x1; out[1] = y * po.cp - z1 * po.sp; out[2] = y * po.sp + z1 * po.cp;
    return out;
  }

  const tmp = [0, 0, 0];

  function luce(m, po, i) {
    const n = ruota(po, m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2], tmp);
    let s = 1;
    if (m.due[i] && n[2] < 0) s = -1; // petali e foglie: la faccia che si vede
    const d = s * (n[0] * LUCE[0] + n[1] * LUCE[1] + n[2] * LUCE[2]);
    return Math.min(1, 0.22 + 0.78 * Math.max(0, d));
  }

  function carattere(m, po, i, lum) {
    const k = m.mat[i], MAT = m.MAT;
    if (k === MAT.DISCO) {
      const s = m.seme[i];
      return s < 0.45 ? (lum > 0.55 ? '@' : 'o') : s < 0.8 ? ':' : '.';
    }
    if (k === MAT.CALICE) return lum > 0.45 ? '*' : '^';
    if (k === MAT.ANELLO) return lum > 0.5 ? '*' : '+';   // fiorellini attorno al disco
    if (k === MAT.NEBBIA) return lum > 0.45 ? '*' : '+';  // nebbiolina: stelline bianche
    // petali, gambi, foglie: un tratto lungo la loro direzione a schermo
    const t = ruota(po, m.T[i * 3], m.T[i * 3 + 1], m.T[i * 3 + 2], tmp);
    if (Math.hypot(t[0], t[1]) < 0.35) return ':'; // punta verso chi guarda
    let a = Math.atan2(t[1], t[0]);
    if (a < 0) a += Math.PI;
    return TRATTI[Math.round(a / (Math.PI / 4)) % 4];
  }

  // ASCII: per ogni cella l'indice del punto piu' vicino (o -1); ritorna le celle piene
  function griglia(X, Y, Z, on, n, cols, rows, cw, ch, vinc, prof) {
    vinc.fill(-1);
    prof.fill(-Infinity);
    let piene = 0;
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      const c = Math.floor(X[i] / cw), r = Math.floor(Y[i] / ch);
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const g = r * cols + c;
      if (Z[i] <= prof[g]) continue;
      if (vinc[g] < 0) piene++;
      vinc[g] = i;
      prof[g] = Z[i];
    }
    return piene;
  }

  // punti: visibile chi e' entro "tol" dal piu' vicino della sua cella. Ritorna
  // il buffer delle profondita', da ripassare la volta dopo
  function visibili(X, Y, Z, on, n, w, h, cella, tol, vis, buf) {
    const cols = Math.ceil(w / cella), rows = Math.ceil(h / cella), tot = cols * rows;
    if (!buf || buf.length < tot) buf = new Float32Array(tot);
    buf.fill(-Infinity, 0, tot);
    const cellaDi = i => {
      const c = Math.floor(X[i] / cella), r = Math.floor(Y[i] / cella);
      return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
    };
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      const g = cellaDi(i);
      if (g >= 0 && Z[i] > buf[g]) buf[g] = Z[i];
    }
    for (let i = 0; i < n; i++) {
      if (!on[i]) { vis[i] = 0; continue; }
      const g = cellaDi(i);
      vis[i] = g < 0 || Z[i] >= buf[g] - tol ? 1 : 0;
    }
    return buf;
  }

  const Vista3D = { LUCE, posa, adatta, proietta, ruota, luce, carattere, griglia, visibili };
  radice.Vista3D = Vista3D;
  if (typeof module === 'object' && module.exports) module.exports = Vista3D;
})(typeof window !== 'undefined' ? window : globalThis);
