// Massi, tronchi e alberi come solidi. La forma dei massi e' la stessa della mesh: una sfera tagliata da piani.
import { casuale } from './terreno.js'
export const TRONCO = { raggio: .2, lungo: 5 }
export const TAGLI = (() => { const q = casuale(5), L = []; for (let i = 0; i < 9; i++) { const a = [q() - .5, q() - .35, q() - .5], l = Math.hypot(...a); L.push([a[0] / l, a[1] / l, a[2] / l, .62 + q() * .28]) } return L })()
export const FORMA = [1.12 * 1.05, .82 * 1.05, 1.05]
/** Scala verticale di un elemento: unica formula per grafica e fisica. */
export const altoDi = (tipo, s, k) => tipo === 8 ? s : s * (.86 + .28 * k) * (tipo === 2 || tipo === 6 ? .72 + .5 * ((k * 7.3) % 1) : 1)
export function solido(e) {
  const [t, x, y, z, s, g, k, r, h] = e, o = { tipo: t, x, y, z, ca: Math.cos(g), sa: Math.sin(g) }; if (t < 2) { o.r = r; o.h = h; return o }
  if (t === 8) { o.R = TRONCO.raggio * s; o.L = TRONCO.lungo * s / 2; o.r = o.L + o.R; o.h = o.R; return o } const v = altoDi(2, s, k); o.sx = FORMA[0] * s; o.sy = FORMA[1] * v; o.sz = FORMA[2] * s; o.r = o.sx; o.h = o.sy; return o
}
/** Ponte steso: un piano inclinato lungo l'asse (ca, -sa), con le due estremita' che scendono a terra. */
export function pontile(x, y, z, giro, pendenza, L, l, spess) { return { tipo: 9, x, y, z, ca: Math.cos(giro), sa: Math.sin(giro), m: pendenza, L, l, spess, r: Math.hypot(L, l), h: 1 } }
/** Sterzo che tiene un mezzo al centro del pontile o: zero lontano, di traverso o da fermo. Vale anche in retromarcia. */
export function tieniCentro(o, a) {
  const v = a.avanti, dx = a.p[0] - o.x, dz = a.p[2] - o.z, u = dx * o.ca - dz * o.sa, w = dx * o.sa + dz * o.ca; if (Math.abs(v) < .15 || Math.abs(u) > o.L + 7 || Math.abs(w) > o.l) return 0
  const s = v < 0 ? -1 : 1, fx = a.R[0] * s, fz = a.R[6] * s, c = fx * o.ca - fz * o.sa, l = Math.hypot(fx, fz) || 1; if (Math.abs(c) / l < .9) return 0
  const m = (c < 0 ? -1 : 1) * 5, tx = o.ca * m - o.sa * w, tz = -o.sa * m - o.ca * w; return Math.max(-1, Math.min(1, Math.atan2(-tz * fx + tx * fz, tx * fx + tz * fz) * 2.2)) * s
}
/** Quota della superficie superiore sopra (X, Z), oppure -1e9 fuori dal solido. */
export function cima(o, X, Z) {
  const dx = X - o.x, dz = Z - o.z; if (dx * dx + dz * dz > o.r * o.r) return -1e9; const u = dx * o.ca - dz * o.sa, w = dx * o.sa + dz * o.ca
  if (o.tipo === 9) { const q = o.L - Math.abs(u); return q < 0 || Math.abs(w) > o.l ? -1e9 : o.y + o.m * u - o.spess * Math.max(0, 1 - q / .55) }
  if (o.tipo === 8) return Math.abs(u) > o.L || Math.abs(w) >= o.R ? -1e9 : o.y + Math.sqrt(o.R * o.R - w * w)
  const a = u / o.sx, b = w / o.sz, q = 1 - a * a - b * b; if (q <= 0) return -1e9; let su = Math.sqrt(q), giu = -su; for (const [nx, ny, nz, d] of TAGLI) { const c = d - nx * a - nz * b; if (ny > .02) { if (c / ny < su) su = c / ny } else if (ny < -.02) { if (c / ny > giu) giu = c / ny } else if (c < 0) return -1e9 } return su <= giu ? -1e9 : o.y + o.sy * su
}
/** Punto dentro il solido: profondita' e normale di uscita, scritte in f = [prof, nx, ny, nz]. */
export function dentro(o, X, Y, Z, f) {
  if (o.tipo === 9) return false
  const dx = X - o.x, dz = Z - o.z; if (dx * dx + dz * dz > o.r * o.r) return false; const u = dx * o.ca - dz * o.sa, w = dx * o.sa + dz * o.ca, v = Y - o.y; let nx, ny, nz, p
  if (o.tipo === 8) { const l = Math.hypot(w, v); if (l >= o.R || Math.abs(u) > o.L) return false; p = o.R - l; nx = 0; ny = l > 1e-4 ? v / l : 1; nz = l > 1e-4 ? w / l : 0 } else {
    const a = u / o.sx, c = v / o.sy, b = w / o.sz, l = Math.hypot(a, b, c); if (l >= 1) return false; p = 1e9; const prova = (x, y, z, d) => { const X_ = x / o.sx, Y_ = y / o.sy, Z_ = z / o.sz, m = Math.hypot(X_, Y_, Z_), e = d / m; if (e < p) { p = e; nx = X_ / m; ny = Y_ / m; nz = Z_ / m } }
    if (l > 1e-4) prova(a / l, c / l, b / l, 1 - l); for (const [x, y, z, d] of TAGLI) { const e = d - x * a - y * c - z * b; if (e <= 0) return false; prova(x, y, z, e) } }
  f[0] = p; f[1] = nx * o.ca + nz * o.sa; f[2] = ny; f[3] = -nx * o.sa + nz * o.ca; return true
}
/** Celle di solidi, con ricerca attorno a un punto. */
export class Solidi {
  constructor(lato = 128) { this.lato = lato; this.celle = new Map(); this.o = [] }
  metti(i, j, L) { this.celle.set(i + ':' + j, L) } togli(k) { this.celle.delete(k) }
  vicini(x, z, r) { const O = this.o, l = this.lato; O.length = 0; for (let j = Math.floor((z - r - 3) / l); j <= Math.floor((z + r + 3) / l); j++) for (let i = Math.floor((x - r - 3) / l); i <= Math.floor((x + r + 3) / l); i++) { const L = this.celle.get(i + ':' + j); if (L) for (const o of L) if (Math.abs(o.x - x) < r + o.r && Math.abs(o.z - z) < r + o.r) O.push(o) } return O }
}
