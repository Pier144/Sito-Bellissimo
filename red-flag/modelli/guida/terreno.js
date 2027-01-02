// Mondo procedurale come funzione pura: stesso seme, stesso mondo. Nessuna dipendenza, lo usano pagina, operai e prove.
// Assi della pagina: x avanti, y in alto, z a destra, metri. Il mondo non ha confini.

import { altoDi } from './ostacoli.js'

export const BIOMI = {
  altopiano: {
    fango: .85, pista: [.36, .20, .11], fangoColore: [.185, .088, .046], affonda: .015,
    nome: 'Altopiano roccioso', suolo: 'Terra battuta', aderenza: .72, cedevole: .035, polvere: [.62, .42, .28], densita: 1,
    monti: 330, forma: 'mesa', colline: 9, asperita: .30, grana: [.42, .24, .135], grana2: [.54, .345, .21], roccia: [.44, .225, .125], roccia2: [.62, .375, .235], cima: [.60, .40, .26], quota: 9999, strati: 1,
    alberi: 0, conifere: 0, cespugli: .55, erba: .5, massi: 1.0, fiori: 0, foglia: [.30, .29, .14], erbaColore: [.55, .44, .22], foschia: [.80, .68, .56],
  },
  valle: {
    fango: 1, pista: [.165, .112, .068], fangoColore: [.070, .045, .026], affonda: .03,
    nome: 'Valle verde', suolo: 'Prato', aderenza: .62, cedevole: .045, polvere: [.40, .33, .22], densita: .45,
    monti: 430, forma: 'dolce', colline: 14, asperita: .20, grana: [.058, .092, .024], grana2: [.150, .158, .052], roccia: [.30, .30, .28], roccia2: [.42, .41, .37], cima: [.36, .37, .33], quota: 210, strati: .15,
    alberi: 1, conifere: .35, cespugli: .5, erba: 1, massi: .3, fiori: .18, foglia: [.13, .21, .045], erbaColore: [.15, .20, .055], foschia: [.66, .74, .82],
  },
  vulcano: {
    fango: .85, pista: [.078, .062, .054], fangoColore: [.030, .024, .021], affonda: .035,
    nome: 'Terre del vulcano', suolo: 'Cenere lavica', aderenza: .60, cedevole: .055, polvere: [.16, .145, .135], densita: .8,
    monti: 420, forma: 'cono', colline: 11, asperita: .34, grana: [.050, .044, .041], grana2: [.105, .085, .072], roccia: [.045, .040, .040], roccia2: [.17, .085, .060], cima: [.20, .10, .075], quota: 230, strati: .2,
    alberi: 0, conifere: .12, cespugli: .5, erba: .45, massi: 1.2, fiori: .9, foglia: [.15, .19, .05], erbaColore: [.42, .37, .15], foschia: [.70, .72, .76],
  },
  neve: {
    fango: .9, pista: [.40, .385, .37], fangoColore: [.125, .100, .080], affonda: .085,
    nome: 'Passo innevato', suolo: 'Neve', aderenza: .42, cedevole: .065, polvere: [.93, .95, .98], densita: 1.1,
    monti: 460, forma: 'alpi', colline: 12, asperita: .22, grana: [.80, .84, .90], grana2: [.90, .92, .95], roccia: [.17, .175, .19], roccia2: [.30, .30, .315], cima: [.93, .95, .98], quota: 0, strati: .1,
    alberi: 0, conifere: 1.25, cespugli: .12, erba: .12, massi: .55, fiori: 0, foglia: [.075, .115, .07], erbaColore: [.42, .37, .24], foschia: [.80, .86, .93],
  },
}
export const STRADA = { passo: 2400, mezza: 4.2, corsia: 1.9 }, PISTA = { passo: 1300, mezza: 3.0, solco: 1.05, bordo: 6.4 }
export const liscia = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export function casuale(n) { let a = n >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export const semeCella = (s, i, j, k = 0) => Math.imul(Math.imul(i | 0, 73856093) ^ Math.imul(j | 0, 19349663) ^ Math.imul(k + 1, 83492791), 2654435761) ^ s

/** opz.fossi: fossati di traverso sulle piste, per chi porta un ponte. */
export function creaTerreno(seme, nome, opz = {}) {
  const B = BIOMI[nome] || BIOMI.valle, P = new Uint8Array(512), caso = casuale(seme * 7919 + 13); for (let i = 0; i < 256; i++) P[i] = i
  for (let i = 255; i > 0; i--) { const j = caso() * (i + 1) | 0, t = P[i]; P[i] = P[j]; P[j] = t } for (let i = 0; i < 256; i++) P[i + 256] = P[i]
  const GX = new Float64Array(32), GY = new Float64Array(32); for (let i = 0; i < 32; i++) { GX[i] = Math.cos(i * Math.PI / 16) * 1.45; GY[i] = Math.sin(i * Math.PI / 16) * 1.45 }
  // rumore di Perlin, circa tra -1 e 1
  function n(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, X = xi & 255, Y = yi & 255, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10)
    const p0 = P[X] + Y, p1 = P[X + 1 & 255] + Y, g0 = P[p0] & 31, g1 = P[p1] & 31, g2 = P[p0 + 1 & 511] & 31, g3 = P[p1 + 1 & 511] & 31
    const c = GX[g0] * a + GY[g0] * b, d = GX[g1] * (a - 1) + GY[g1] * b, e = GX[g2] * a + GY[g2] * (b - 1), f = GX[g3] * (a - 1) + GY[g3] * (b - 1), l = c + (d - c) * u; return l + (e + (f - e) * u - l) * v
  }
  // assi delle strade: asfalto da ovest a est, sterrati da nord a sud
  const asseStrada = (k, x) => k * STRADA.passo + 165 * n(x / 1450, k * 7.31 + .5) + 58 * n(x / 440, k * 3.17 + 40.5)
  const assePista = (k, z) => k * PISTA.passo + 640 + 120 * n(k * 5.13 + 80.5, z / 900) + 34 * n(k * 2.71 + 120.5, z / 310)
  const pendenza = (f, k, t) => (f(k, t + 1) - f(k, t - 1)) / 2
  function vicinaStrada(x, z) { const k = Math.round(z / STRADA.passo), e = z - asseStrada(k, x); if (Math.abs(e) > 900) return Math.abs(e); const m = pendenza(asseStrada, k, x); return Math.abs(e) / Math.sqrt(1 + m * m) }
  let pk = 0, ps = 0   // ultima pista vicina e scostamento laterale con segno
  function vicinaPista(x, z) { const k = pk = Math.round((x - 640) / PISTA.passo), e = x - assePista(k, z); if (Math.abs(e) > 640) return Math.abs(ps = e); const m = pendenza(assePista, k, z); ps = e / Math.sqrt(1 + m * m); return Math.abs(ps) }
  // ---------- piste sterrate: fango, solchi, buche e pozze ----------
  const fangoLungo = (k, z) => liscia(.0, .40, n(z / 83 + 11.5, k * 9.7 + 3.5) + .25 * n(z / 21, k * 4.1 + 60.5)) * B.fango
  const rocciaLungo = (k, z) => liscia(-.05, .40, n(z / 105 + 9.5, k * 3.3 + 7.5)) * (1 - .8 * fangoLungo(k, z))
  function pozzaLungo(k, x, z, f) { if (f < .5) return 0; const g = Math.abs(quotaBase(x, z + 6) - quotaBase(x, z - 6)) / 12; return liscia(.5, .85, f) * (1 - liscia(.022, .05, g)) }
  const LIV = -.19
  /** Profilo trasversale della pista rispetto al suolo liscio: s laterale, z lungo la pista. */
  function profilo(k, s, z, f, po) {
    const q = Math.abs(s), lato = s < 0 ? 0 : 1, in_ = 1 - liscia(2.7, 4.2, q), G = (c, w) => { const e = (q - c) / w; return Math.exp(-e * e) }
    let y = in_ * (.15 * n(z / 5.3, k * 3.7 + lato * 5.5 + .5) * liscia(.15, .8, q) + .11 * n(z / 13.5 + 3.3, k * 2.2 + .5) + .045 * n(s / .9 + 20.5, z / 1.15))
    y -= (.07 + .14 * f + .06 * (.5 + .5 * n(z / 17, k + 30.5))) * G(PISTA.solco, .42); y += .05 * (1 - .8 * f) * G(0, .38); y += (.10 + .12 * f) * G(3.15, .6) * (.65 + .6 * n(z / 3.7, lato * 9.5 + k + .3))
    y -= in_ * .22 * liscia(.22, .68, n(s / 1.7 + 70.5, z / 2.3 + k * 1.3)) * (1 - .5 * f); return y - po * .34 * (1 - liscia(1.8, 3.3, q))
  }
  const quotaBase = (x, z) => 58 * n(x / 2300 + 9.2, z / 2300 + 3.1) + 19 * n(x / 860 + 31.7, z / 860 + 17.9)
  function monti(x, z) {
    const f = B.forma; let r = 0
    if (f === 'mesa') { const q = .5 + .5 * n(x / 760 + 5.5, z / 760 + 2.5) + .16 * n(x / 210, z / 210) + .05 * n(x / 63, z / 63), s = q * 4.2, k = Math.floor(s), t = s - k; r = (k + liscia(.52, .86, t) * .82 + t * .18) / 4.2; r = Math.max(0, r - .16) * 1.15; return r + .012 * n(x / 27, z / 27) }
    if (f === 'cono') { const c = n(x / 1250 + 1.5, z / 1250 + 8.5); r = Math.pow(Math.max(0, .42 + .72 * c), 1.7); const col = (1 - Math.abs(n(x / 190, z / 190))) * .10 + .03 * n(x / 55, z / 55); return r * (1 + col) + r * .05 }
    let a = f === 'alpi' ? .62 : .5, fr = 1 / (f === 'alpi' ? 1000 : 1250), w = 1; for (let i = 0; i < (f === 'alpi' ? 5 : 4); i++) { let c = n(x * fr + i * 17.3, z * fr + i * 9.1); c = f === 'alpi' ? (1 - Math.abs(c)) ** 2 : .5 + .5 * c; r += a * c * w; w = f === 'alpi' ? Math.min(1, c * 1.35) : 1; a *= f === 'alpi' ? .48 : .40; fr *= 2.13 }
    return Math.max(0, r - (f === 'alpi' ? .22 : .30)) * 1.25
  }
  // ---------- fossati: uno ogni 260 m circa, tagliano la pista e una quarantina di metri ai lati ----------
  const FOSSO = { passo: 260, mezzo: 4.3, sponda: 1.25, fondo: 3.1, lato: 42 }
  /** Quota lungo la pista k del fossato numero i, oppure null dove l'asfalto e' vicino. */
  function fosso(k, i) { const z = (i + .5) * FOSSO.passo + 34 * n(i * 3.7 + .5, k * 5.3 + 90.5); return vicinaStrada(assePista(k, z), z) < 75 ? null : z }
  /** Primo fossato dopo z lungo la pista k. */
  function prossimoFosso(k, z) { for (let i = Math.floor(z / FOSSO.passo) - 1; ; i++) { const f = fosso(k, i); if (f !== null && f > z) return f } }
  /** Quanto scava qui il fossato, tra 0 e 1. */
  function scavo(k, s, z) { if (!opz.fossi || Math.abs(s) > FOSSO.lato + 14) return 0; const f = fosso(k, Math.floor(z / FOSSO.passo)); if (f === null) return 0; const e = Math.abs(z - f - 1.1 * n(s / 14 + 6.5, f / 7) * liscia(3, 9, Math.abs(s))); return (1 - liscia(FOSSO.mezzo, FOSSO.mezzo + FOSSO.sponda, e)) * (1 - liscia(FOSSO.lato, FOSSO.lato + 14, Math.abs(s))) }
  /** Quota del suolo, strade comprese. Scrive in `fuori` le distanze da asfalto e sterrato quando serve. */
  function altezza(x, z, fuori, liscia_) {
    const d = vicinaStrada(x, z), t = vicinaPista(x, z), m = Math.min(d, t + 4); let h = quotaBase(x, z); const K = pk, s = ps; if (fuori) { fuori[0] = d; fuori[1] = t; fuori[2] = 0 }
    const lontano = liscia(45, 820, m); if (lontano > 0) h += monti(x, z) * B.monti * lontano
    const colle = liscia(9, 150, m); if (colle > 0) h += B.colline * (n(x / 170 + 3.3, z / 170) + .42 * n(x / 61, z / 61 + 7.7)) * colle
    const fuoriStrada = liscia(6, 20, d) * (.12 + .88 * liscia(3, 10, t)); if (fuoriStrada > 0) h += B.asperita * (1.15 * n(x / 19, z / 19) + .42 * n(x / 7.3, z / 7.3 + 5.5)) * fuoriStrada
    if (d < 13) h += .34 * (1 - liscia(4.9, 8.2, d)) - .20 * liscia(6.8, 9, d) * (1 - liscia(10, 13, d))          // rilevato e fossetto
    if (t < PISTA.bordo && d > 9) { const f = fangoLungo(K, z), a = liscia(9, 20, d), po = pozzaLungo(K, x, z, f) * a, h0 = h; if (!liscia_) h += profilo(K, s, z, f, po) * a * (1 - liscia(4.6, PISTA.bordo, t)); if (fuori) { fuori[2] = f * a * (1 - liscia(2.9, 4.2, t)); if (po > .3 && t < 3.6 && h < h0 + LIV * a) fuori[2] = 1 + (h0 + LIV * a - h) } }
    if (opz.fossi && t < 60 && d > 40) { const c = scavo(K, s, z); if (c > 0) { h -= FOSSO.fondo * c; if (fuori && t < PISTA.bordo && c > .5) fuori[2] = c > .9 ? 1.32 : .8 } }
    return h
  }
  const _d = [0, 0, 0]
  function suolo(x, z) {
    altezza(x, z, _d); if (_d[0] < STRADA.mezza + .15) return ASFALTO; if (_d[1] < PISTA.mezza + .7 && _d[0] > 6) { const f = _d[2], w = f > 1 ? 1 : f; return w < .12 ? STERRATO : { nome: f > 1.03 ? 'Guado nel fango' : w > .4 ? 'Fango' : 'Sterrato bagnato', aderenza: STERRATO.aderenza * (1 - .42 * w), cedevole: .026 + .115 * w, affonda: .02 + .10 * w, dura: false, polvere: 0, fango: w, acqua: f > 1 ? f - 1 : 0 } } return NATURA
  }
  const ASFALTO = { nome: 'Asfalto', aderenza: nome === 'neve' ? .86 : 1, cedevole: .012, affonda: 0, dura: true, polvere: 0 }, STERRATO = { nome: nome === 'neve' ? 'Neve battuta' : 'Sterrato', aderenza: nome === 'neve' ? .5 : .74, cedevole: .026, affonda: .015, dura: false, polvere: 1 }, NATURA = { nome: B.suolo, aderenza: B.aderenza, cedevole: B.cedevole, affonda: B.affonda, dura: false, polvere: B.densita }
  function normale(x, z, e = .5) { const a = altezza(x - e, z) - altezza(x + e, z), b = altezza(x, z - e) - altezza(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l] }

  // ---------- tessere di terreno (64 celle per lato piu' la gonna) ----------
  const N = 64
  function tessera(x0, z0, lato) {
    const s = lato / N, L = N + 3, H = new Float64Array(L * L), D = new Float32Array(L * L * 3), f = [0, 0, 0]
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const k = j * L + i; H[k] = altezza(x0 + (i - 1) * s, z0 + (j - 1) * s, f, true); D[k * 3] = f[0]; D[k * 3 + 1] = f[1]; D[k * 3 + 2] = Math.min(1, f[2]) }
    const V = N + 1, G = V * V, tot = G + 4 * V, p = new Float32Array(tot * 3), nr = new Float32Array(tot * 3), st = new Float32Array(tot * 3); let lo = 1e9, hi = -1e9
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const k = (j + 1) * L + i + 1, o = j * V + i, a = H[k - 1] - H[k + 1], b = H[k - L] - H[k + L], l = Math.hypot(a, 2 * s, b), d = D[k * 3], t = D[k * 3 + 1]; let y = H[k]
      if (d < STRADA.mezza + .75 * (s - 1)) y -= .16 + .11 * (s - 1)          // sotto l'asfalto il terreno scende, cosi' il nastro resta sempre sopra
      if (lato <= 128 && t < PISTA.bordo - .6 - s * .5) y -= .75          // qui la pista ha una mesh sua, molto piu' fitta
      p[o * 3] = i * s; p[o * 3 + 1] = y; p[o * 3 + 2] = j * s; nr[o * 3] = a / l; nr[o * 3 + 1] = 2 * s / l; nr[o * 3 + 2] = b / l; st[o * 3] = Math.min(60, d); st[o * 3 + 1] = Math.min(60, t); st[o * 3 + 2] = D[k * 3 + 2]; if (y < lo) lo = y; if (y > hi) hi = y
    }
    for (let e = 0; e < 4; e++) for (let i = 0; i < V; i++) { const o = e === 0 ? i : e === 1 ? N * V + i : e === 2 ? i * V : i * V + N, q = G + e * V + i; for (let c = 0; c < 3; c++) { p[q * 3 + c] = p[o * 3 + c]; nr[q * 3 + c] = nr[o * 3 + c] } p[q * 3 + 1] -= .4 + s * 1.6; for (let c = 0; c < 3; c++) st[q * 3 + c] = st[o * 3 + c] }
    return { p, n: nr, s: st, lo: lo - .4 - s * 1.6, hi }
  }
  function indici() { const V = N + 1, I = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1; I.push(a, c, b, b, c, d) }
    for (let e = 0; e < 4; e++) for (let i = 0; i < N; i++) { const o = k => e === 0 ? k : e === 1 ? N * V + k : e === 2 ? k * V : k * V + N, a = o(i), b = o(i + 1), c = V * V + e * V + i, d = c + 1; if (e === 0 || e === 3) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d) } return new Uint16Array(I) }

  // ---------- nastro d'asfalto, a tratti lunghi 256 m lungo x ----------
  const TRATTO = 256
  function nastro(k, i) {
    const passo = 4, M = TRATTO / passo + 1, C = [-STRADA.mezza, -2.1, 0, 2.1, STRADA.mezza], p = new Float32Array(M * 5 * 3), nr = new Float32Array(M * 5 * 3), uv = new Float32Array(M * 5 * 2), x0 = i * TRATTO, z0 = k * STRADA.passo; let o = 0
    for (let j = 0; j < M; j++) { const x = x0 + j * passo, z = asseStrada(k, x), m = pendenza(asseStrada, k, x), l = Math.hypot(1, m); for (const c of C) { const X = x - m / l * c, Z = z + c / l, q = normale(X, Z, 1.2); p[o * 3] = X - x0; p[o * 3 + 1] = altezza(X, Z) + .004; p[o * 3 + 2] = Z - z0; nr[o * 3] = q[0]; nr[o * 3 + 1] = q[1]; nr[o * 3 + 2] = q[2]; uv[o * 2] = c; uv[o * 2 + 1] = x - Math.floor(x0 / 960) * 960; o++ } }
    return { p, n: nr, uv }
  }

  // ---------- mesh fitta della pista, a tratti di 64 m lungo z ----------
  const COL = [-7.2, -6.4, -5.6, -4.9, -4.3]; for (let c = -3.9; c <= 3.901; c += .17) COL.push(+c.toFixed(2)); COL.push(4.3, 4.9, 5.6, 6.4, 7.2); const SENTIERO = { lungo: 64, righe: 161, colonne: COL.length }
  function sentiero(k, i) {
    const { lungo, righe: M, colonne: C } = SENTIERO, z0 = i * lungo, x0 = Math.round(assePista(k, z0 + lungo / 2)), W = C, Q = M + 2, H = new Float64Array(Q * W * 3), f = [0, 0, 0], tot = M * C, p = new Float32Array(tot * 3), nr = new Float32Array(tot * 3), st = new Float32Array(tot * 3); let lo = 1e9, hi = -1e9; const D = new Float32Array(Q * W * 3)
    for (let r = 0; r < Q; r++) { const z = z0 + (r - 1) * lungo / (M - 1), x = assePista(k, z), m = pendenza(assePista, k, z), l = Math.hypot(1, m); for (let c = 0; c < W; c++) { const s = COL[c], X = x + s / l, Z = z - m * s / l, o = (r * W + c) * 3; let y = altezza(X, Z, f); if (f[2] > 1) y += f[2] - 1; if (c === 0 || c === W - 1) y -= .8; else if (c === 1 || c === W - 2) y -= .03; else y += .012; if (f[0] < STRADA.mezza + .6) y -= .22; H[o] = X - x0; H[o + 1] = y; H[o + 2] = Z - z0; D[o] = Math.min(60, f[0]); D[o + 1] = f[1]; D[o + 2] = f[2] } }
    for (let r = 0; r < M; r++) for (let c = 0; c < C; c++) { const o = (r * C + c) * 3, h = ((r + 1) * W + c) * 3, a = ((r + 1) * W + Math.max(1, c - 1)) * 3, b = ((r + 1) * W + Math.min(W - 2, c + 1)) * 3, d = h - W * 3, e = h + W * 3, ux = H[b] - H[a], uy = H[b + 1] - H[a + 1], uz = H[b + 2] - H[a + 2], vx = H[e] - H[d], vy = H[e + 1] - H[d + 1], vz = H[e + 2] - H[d + 2]; let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; for (let q = 0; q < 3; q++) { p[o + q] = H[h + q]; st[o + q] = D[h + q] } nr[o] = nx / l; nr[o + 1] = ny / l; nr[o + 2] = nz / l; const y = H[h + 1]; if (y < lo) lo = y; if (y > hi) hi = y }
    return { p, n: nr, s: st, lo, hi, x0, z0 }
  }
  function indiciSentiero() { const { righe: M, colonne: C } = SENTIERO, I = []; for (let r = 0; r < M - 1; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c; I.push(a, a + C, a + 1, a + 1, a + C, a + C + 1) } return new Uint16Array(I) }

  // ---------- vegetazione, massi e paletti ----------
  /** Ostacoli in mezzo alla pista k, nel tratto j lungo 32 m: pietraie, tronchi di traverso, massi che stringono il passaggio. */
  function ostacoliPista(k, j) {
    const r = casuale(semeCella(seme, k, j, 3)), out = [], z0 = j * 32, zm = z0 + 16; if (vicinaStrada(assePista(k, zm), zm) < 34) return out; if (opz.fossi) { const f = fosso(k, Math.floor(zm / FOSSO.passo)); if (f !== null && Math.abs(f - zm) < 46) return out } const ro = rocciaLungo(k, zm) * Math.sqrt(Math.max(.4, B.massi)), dove = (s, z) => { const m = pendenza(assePista, k, z), l = Math.hypot(1, m); return [assePista(k, z) + s / l, z - m * s / l] }
    for (let q = Math.floor(ro * 13 + r() * 1.6); q > 0; q--) { const b = r(), [x, z] = dove((r() - .5) * 5.4, z0 + r() * 32), s = .20 + b * b * .52; out.push([2, x, altezza(x, z) - s * .30, z, s, r() * 6.283, r(), 0, 0]) }
    if (r() < .10 + .42 * ro) { const [x, z] = dove((r() < .5 ? -1 : 1) * (3.5 + r() * 1.3), z0 + r() * 32), s = .75 + r() * .85; out.push([2, x, altezza(x, z) - s * .28, z, s, r() * 6.283, r(), 0, 0]) }
    if (r() < (B.conifere + B.alberi > .3 ? .26 : .07)) { const z1 = z0 + 6 + r() * 20, [x, z] = dove((r() - .5) * 1.2, z1), s = .55 + r() * .65; let y = -1e9; for (const u of [-1.6, -.8, 0, .8, 1.6]) { const [a, b] = dove(u, z1); y = Math.max(y, altezza(a, b)) } out.push([8, x, y + .05 * s, z, s, (r() - .5) * .7, r(), 0, 0]) }
    return out
  }
  /** Celle grandi (128 m): alberi e massi, con gli ostacoli. Ogni elemento: tipo, x, y, z, scala, giro, tinta, raggio dell'ostacolo, altezza. */
  function boschi(i, j, lato = 128) {
    const r = casuale(semeCella(seme, i, j, 1)), out = [], f = [0, 0, 0], prova = Math.round(lato * lato / 95)
    for (let q = 0; q < prova; q++) {
      const x = (i + r()) * lato, z = (j + r()) * lato, a = r(), b = r(), c = r(), g = r() * 6.283, macchia = .5 + .5 * n(x / 135 + 50.5, z / 135 + 20.5) + .22 * n(x / 38, z / 38)
      const con = B.conifere * liscia(.42, .72, macchia) * .75, alb = B.alberi * liscia(.52, .80, 1 - macchia * .75) * .30, mas = B.massi * .035; if (a > con + alb + mas) continue
      const h = altezza(x, z, f), nm = normale(x, z, 1.5), tipo = a < con ? 0 : a < con + alb ? 1 : 2; if (opz.fossi && f[1] < 60 && (vicinaPista(x, z), scavo(pk, ps, z - 3) + scavo(pk, ps, z + 3) + scavo(pk, ps, z) > 0)) continue; if (f[0] < (tipo === 2 ? 12 : 13) || f[1] < 7.4) continue
      if (tipo < 2 && (nm[1] < .82 || h > B.quota + 150 && B.quota > 0)) continue
      if (tipo === 0) { const s = .62 + b * .85; out.push([0, x, h - .15, z, s, g, c, .26 * s, 11 * s]) } else if (tipo === 1) { const s = .7 + b * .65; out.push([1, x, h - .1, z, s, g, c, .30 * s, 8 * s]) } else { const s = .28 + b * b * b * 3.0; out.push([2, x, h - s * .26, z, s, g, c, 0, 0]) }
    }
    for (let k = Math.round((i * lato - 640) / PISTA.passo) - 1; k <= Math.round((i * lato - 640) / PISTA.passo) + 1; k++) { if (Math.abs(assePista(k, (j + .5) * lato) - (i + .5) * lato) > lato * 1.2) continue; for (let q = Math.floor(j * lato / 32) - 1; q <= Math.floor((j + 1) * lato / 32); q++) for (const e of ostacoliPista(k, q)) if (Math.floor(e[1] / lato) === i && Math.floor(e[3] / lato) === j) out.push(e) }
    return out
  }
  /** Celle piccole (32 m): erba, cespugli, sassi e paletti della strada. */
  function sottobosco(i, j, lato = 32) {
    const r = casuale(semeCella(seme, i, j, 2)), out = [], f = [0, 0, 0], X = i * lato, Z = j * lato
    for (let q = 0; q < 210; q++) {
      const x = X + r() * lato, z = Z + r() * lato, a = r(), b = r(), c = r(), g = r() * 6.283, m = .5 + .5 * n(x / 23 + 11.5, z / 23 + 70.5), er = B.erba * liscia(.25, .75, m) * .85, ce = er + B.cespugli * .035 * (.4 + m), fi = ce + B.fiori * .06 * liscia(.35, .6, m), sa = fi + .07 * B.massi; if (a > sa) continue
      const h = altezza(x, z, f); if (opz.fossi && f[1] < 60 && (vicinaPista(x, z), scavo(pk, ps, z) > 0)) continue; if (f[0] < 5.4 || f[1] < PISTA.mezza + (a < er ? .5 : 1.2)) continue; if (a < fi && normale(x, z, 1)[1] < .80) continue
      if (a < er) out.push([3, x, h - .03, z, .55 + b * .8, g, c]); else if (a < ce) out.push([4, x, h - .05, z, .5 + b * .8, g, c]); else if (a < fi) out.push([5, x, h - .05, z, .5 + b * .75, g, c]); else out.push([6, x, h - .02, z, .04 + b * b * .13, g, c])
    }
    const k = Math.round((Z + lato / 2) / STRADA.passo); for (let x = Math.ceil(X / 32) * 32; x < X + lato; x += 32) for (const s of [-1, 1]) { const m = pendenza(asseStrada, k, x), l = Math.hypot(1, m), px = x - m / l * 5.3 * s, pz = asseStrada(k, x) + 5.3 / l * s; if (pz >= Z && pz < Z + lato && vicinaPista(px, pz) > 6) out.push([7, px, altezza(px, pz) - .02, pz, 1, -Math.atan(m) + (s > 0 ? 0 : Math.PI), .5]) }
    return out
  }
  return { B, nome, seme, opz, FOSSO, fosso, prossimoFosso, scavo, N, TRATTO, n, altezza, normale, suolo, vicinaStrada, vicinaPista, asseStrada, assePista, pendenza, tessera, indici, nastro, sentiero, indiciSentiero, SENTIERO, ostacoliPista, fangoLungo, rocciaLungo, boschi, sottobosco }
}
/** Le istanze viaggiano come matrici gia' pronte, una lista per tipo, relative all'angolo della cella. */
export function impacca(lista, x0, z0) {
  const per = {}; for (const e of lista) (per[e[0]] ||= []).push(e); const out = {}
  for (const t in per) { const L = per[t], m = new Float32Array(L.length * 16), c = new Float32Array(L.length * 3); L.forEach(([ty, x, y, z, s, g, k], i) => { const a = Math.cos(g), b = Math.sin(g), sy = altoDi(ty, s, k), o = i * 16; m[o] = a * s; m[o + 2] = -b * s; m[o + 5] = sy; m[o + 8] = b * s; m[o + 10] = a * s; m[o + 12] = x - x0; m[o + 13] = y; m[o + 14] = z - z0; m[o + 15] = 1; const v = .78 + .44 * k; c[i * 3] = v * (.96 + .1 * ((k * 13.7) % 1)); c[i * 3 + 1] = v; c[i * 3 + 2] = v * .97 }); out[t] = { m, c } } return out
}
