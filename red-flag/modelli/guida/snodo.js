// Veicoli articolati: due corpi rigidi, ognuno con le sue ruote e le sue sospensioni, uniti da uno snodo che si piega, si torce e beccheggia.
// Non ci sono ruote che sterzano, due cilindri piegano il mezzo. Senza snodo in guida.json si usa il veicolo normale.
import { Veicolo, datiCompleti } from './fisica.js'
const g0 = 9.81, GRADO = Math.PI / 180, stringi = (x, a, b) => x < a ? a : x > b ? b : x
const croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const gira = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]
/** Inverso dell'inerzia applicato a un vettore del mondo. */
const leggero = (c, v) => { const R = c.R, I = c.I, l = [0, 1, 2].map(i => (R[i] * v[0] + R[3 + i] * v[1] + R[6 + i] * v[2]) / I[i]); return gira(R, l) }
/** Rotazione di matrice R come vettore asse per angolo, nel riferimento di chi sta davanti. */
function meta(G, dietro, quota) {
  const D = datiCompleti(G), x = G.snodo.punto[0], qui = p => dietro ? p[0] < x : p[0] >= x, taglia = L => { const q = L.filter(qui).map(p => [...p]); return q }, bordo = dietro ? [G.min[0], x - .25] : [x + .25, G.max[0]]
  // il fondo scocca di fisica.js vuole il primo e l'ultimo punto agli estremi del corpo: si ricampiona su otto stazioni
  const F = [], n = 8, vicino = (L, X, s) => L.filter(p => Math.sign(p[2]) === s || (!s && !p[2])).reduce((m, p) => !m || Math.abs(p[0] - X) < Math.abs(m[0] - X) ? p : m, null), T = taglia(G.tetto), U = taglia(G.fondo); for (let i = 0; i < n; i++) for (const s of [-1, 0, 1]) { const X = bordo[0] + (bordo[1] - bordo[0]) * i / (n - 1), v = vicino(U, X, s) || U[0]; F.push([X, v[1], s * Math.abs(G.semilarghezza * .85)]) }
  const dati = { ...G.dati, massa: D.massa * quota, potenza: D.potenza * quota, velocita: D.velocita, baricentro: D.baricentro, avanti: 0 }
  return { ...G, dati, ruote: G.ruote.filter(r => !!r.dietro === dietro).map(r => ({ ...r, sterza: false })), fondo: F, tetto: T.length ? T : G.tetto, min: [bordo[0], G.min[1], G.min[2]], max: [bordo[1], G.max[1], G.max[2]] }
}

export class Articolato extends Veicolo {
  constructor(G, T) {
    const q = G.snodo, s = G.dati.snodo || {}, m = s.massa_dietro ?? .5; super(meta(G, false, 1 - m), T); this.coda = new Veicolo(meta(G, true, m), T); this.snodato = this.coda.snodato = true; this._misure = datiCompleti(G); this.piegaMax = (s.piega ?? 38) * GRADO; this.torceMax = (s.torsione ?? 15) * GRADO; this.beccaMax = (s.beccheggio ?? 14) * GRADO
    this.jA = q.punto.map((v, i) => v - this.cg[i]); this.jB = q.punto.map((v, i) => v - this.coda.cg[i]); this.passo = this.cg[0] - this.coda.cg[0]; this.piega = this.torce = this.becca = 0; this.nMotrici += 0
  }
  get tutte() { return this._tutte ||= [...this.ruote, ...this.coda.ruote] }
  get misure() { return this._misure }
  metti(x, z, yaw) { super.metti(x, z, yaw); const c = this.coda; if (!c) return; const d = c.cg[0] - this.cg[0]; c.metti(x + Math.cos(yaw) * d, z - Math.sin(yaw) * d, yaw); this.piega = this.torce = this.becca = 0 }
  passoFisico(dt, com) {
    const A = this, B = this.coda, v = Math.abs(this.avanti), mu = Math.min(this.muMedio || 1, this.aiuti ? this.gLat : 9), max = Math.min(this.piegaMax, this.passo * mu * g0 * (this.aiuti ? .80 : 1.2) / Math.max(4, v * v) + .02), rate = (.62 - .30 * Math.min(1, v / 20)) * dt
    B.aiuti = A.aiuti; B.ostacoli = A.ostacoli; const st = this.sterzo + stringi(com.sterzo * max - this.sterzo, -rate, rate), fermo = Math.abs(com.sterzo) > .03 || Math.abs(st) > .01 && Math.abs(st - this.piega) > .03, c = { ...com, sterzo: 0, piega: fermo }; super.passoFisico(dt, c); if (com.marcia) B.marcia = com.marcia; B.passoFisico(dt, c); this.sterzo = st
    for (let k = 0; k < 4; k++) this.unisci(dt, k === 0)
    this.colpo = Math.max(this.colpo, B.colpo); B.colpo = 0; this.striscia = Math.max(this.striscia, B.striscia); if (!this.fermo) B.fermo = null; else if (!B.fermo) this.fermo = null
  }
  /** Impulsi che tengono insieme i due corpi: tre per il punto comune, poi piega comandata e fine corsa di torsione e beccheggio. */
  unisci(dt, angoli) {
    const A = this, B = this.coda, ra = gira(A.R, A.jA), rb = gira(B.R, A.jB), e = [0, 1, 2].map(i => A.p[i] + ra[i] - B.p[i] - rb[i]), va = croce(A.w, ra), vb = croce(B.w, rb), dv = [0, 1, 2].map(i => A.v[i] + va[i] - B.v[i] - vb[i] + stringi(e[i] * .18 / dt, -3, 3)), K = new Float64Array(9)
    for (let j = 0; j < 3; j++) { const u = [0, 0, 0]; u[j] = 1; const a = croce(leggero(A, croce(ra, u)), ra), b = croce(leggero(B, croce(rb, u)), rb); for (let i = 0; i < 3; i++) K[i * 3 + j] = (i === j ? 1 / A.M + 1 / B.M : 0) + a[i] + b[i] }
    const [a, b, c, d, f, g, h, k, l] = K, D = a * (f * l - g * k) - b * (d * l - g * h) + c * (d * k - f * h), r = dv, J = [-(r[0] * (f * l - g * k) - b * (r[1] * l - g * r[2]) + c * (r[1] * k - f * r[2])) / D, -(a * (r[1] * l - g * r[2]) - r[0] * (d * l - g * h) + c * (d * r[2] - r[1] * h)) / D, -(a * (f * r[2] - r[1] * k) - b * (d * r[2] - r[1] * h) + r[0] * (d * k - f * h)) / D]
    this.spinta(A, J, ra, 1); this.spinta(B, J, rb, -1); if (!angoli) return
    // orientamento di chi sta dietro visto da chi sta davanti
    const m = (i, j) => A.R[i] * B.R[j] + A.R[3 + i] * B.R[3 + j] + A.R[6 + i] * B.R[6 + j]; this.piega = Math.atan2(m(2, 0), m(0, 0)); this.becca = Math.asin(stringi(m(1, 0), -1, 1)); this.torce = Math.atan2(-m(1, 2), m(1, 1))
    const asse = i => [B.R[i], B.R[3 + i], B.R[6 + i]], frena = (n, vuole, forza) => { const w = punto(A.w, n) - punto(B.w, n), q = punto(leggero(A, n), n) + punto(leggero(B, n), n), j = stringi((vuole - w) / q, -forza * dt, forza * dt), x = leggero(A, n), y = leggero(B, n); for (let i = 0; i < 3; i++) { A.w[i] += x[i] * j; B.w[i] -= y[i] * j } }, F = (A.M + B.M) * g0 * this.passo
    frena(asse(1), stringi((this.sterzo - this.piega) * 9, -.9, .9), F * .55); const fc = (x, lim) => Math.abs(x) > lim ? -(x - Math.sign(x) * lim) * 8 : null
    const t = fc(this.torce, this.torceMax), z = fc(this.becca, this.beccaMax); frena(asse(0), t === null ? 0 : -t, t === null ? F * .012 : F); frena(asse(2), z === null ? 0 : -z, z === null ? F * .016 : F)
  }
  spinta(c, J, r, s) { const l = leggero(c, croce(r, J)); for (let i = 0; i < 3; i++) { c.v[i] += s * J[i] / c.M; c.w[i] += s * l[i] } }
}
export const creaVeicolo = (G, T) => G.snodo ? new Articolato(G, T) : new Veicolo(G, T)
