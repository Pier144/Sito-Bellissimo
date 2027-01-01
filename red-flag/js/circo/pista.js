// La pista del circo come pura matematica, a piu' piani: la strada passa sopra se stessa, quindi il punto piu' vicino
// si cerca sempre attorno a dove si e' gia'. Stesse funzioni di ../pista.js, che nella pagina del circo viene sostituita da questa.
// Assi: x a est, z a sud, y in alto, metri. Un angolo a guarda verso (cos a, sin a); a cresce girando a destra.

// x, z, quota, mezza larghezza del corridoio tra le sponde
const PUNTI = [
  [-40, 200, 0, 15.5], [70, 196, 0, 17], [158, 134, 0, 20], [196, 24, 1, 15], [160, -84, 6, 13], [66, -112, 11, 13], [-20, -58, 16, 13], [-84, 20, 20, 13],
  [-162, 52, 23, 13], [-208, -14, 26, 14], [-176, -108, 29, 16], [-92, -164, 31, 17], [28, -182, 32, 17], [130, -154, 33, 17], [186, -72, 36, 13], [156, 24, 41, 13],
  [62, 56, 46, 13], [-28, 18, 50, 13], [-104, -50, 53, 13], [-186, -40, 56, 13], [-204, 52, 58, 13], [-136, 122, 60, 13], [-20, 132, 61, 13], [86, 112, 61, 13],
  [164, 30, 60, 13], [168, -90, 57, 13], [86, -196, 50, 13], [-30, -240, 41, 13], [-148, -214, 29, 13], [-232, -112, 17, 13], [-250, 20, 8, 13], [-204, 136, 2, 17], [-128, 190, 0, 18],
]
export const STRADA = 7, PASSO = 2, SPONDA = 2.35      // la sponda sta a w - SPONDA dalla mezzeria
const lim = (v, a, b) => v < a ? a : v > b ? b : v
const liscio = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
export const mescola = (a, b, t) => a + (b - a) * t
export { lim, liscio }
function caso(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function rumore(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = caso(i, j), q = caso(i + 1, j), r = caso(i, j + 1), s = caso(i + 1, j + 1)
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b
}

// ---- linea di mezzeria: Catmull-Rom chiusa, ricampionata a passo costante ----
const T = (() => {
  const n = PUNTI.length, fitti = []
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => PUNTI[(i + k + n) % n]); for (let k = 0; k < 60; k++) { const t = k / 60, t2 = t * t, t3 = t2 * t; fitti.push(b.map((_, m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))) } }
  const cum = [0]; for (let i = 1; i <= fitti.length; i++) { const p = fitti[i - 1], q = fitti[i % fitti.length]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])) }
  const L = cum[fitti.length], N = Math.round(L / PASSO), h = L / N, V = () => new Float64Array(N), X = V(), Z = V(), Y = V(), W = V(), A = V(), K = V(), B = V(), g = i => (i + N) % N
  for (let i = 0, k = 0; i < N; i++) { while (cum[k + 1] < i * h) k++; const t = (i * h - cum[k]) / (cum[k + 1] - cum[k]), p = fitti[k], q = fitti[(k + 1) % fitti.length]; X[i] = mescola(p[0], q[0], t); Z[i] = mescola(p[1], q[1], t); Y[i] = Math.max(0, mescola(p[2], q[2], t)); W[i] = mescola(p[3], q[3], t) }
  for (let i = 0; i < N; i++) A[i] = Math.atan2(Z[g(i + 1)] - Z[g(i - 1)], X[g(i + 1)] - X[g(i - 1)])
  for (let i = 0; i < N; i++) { const d = A[g(i + 4)] - A[g(i - 4)]; K[i] = Math.atan2(Math.sin(d), Math.cos(d)) / (8 * h) }
  // le curve in quota sono inclinate verso l'interno
  for (let i = 0; i < N; i++) { let m = 0; for (let k = -12; k <= 12; k++) m += K[g(i + k)] / 25; B[i] = lim(m * 6.5, -.11, .11) * liscio(1, 6, Y[i]) }
  return { L, N, h, X, Y, Z, W, A, K, B }
})()
export const TRATTO = T, LUNGHEZZA = T.L

const tra = (V, i, j, t) => V[i] + (V[j] - V[i]) * t
export function punto(s, lato = 0) {
  s = ((s % T.L) + T.L) % T.L; const k = s / T.h, i = Math.floor(k) % T.N, j = (i + 1) % T.N, t = k - Math.floor(k)
  let da = T.A[j] - T.A[i]; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI
  const a = T.A[i] + da * t; return { x: tra(T.X, i, j, t) - Math.sin(a) * lato, z: tra(T.Z, i, j, t) + Math.cos(a) * lato, y: tra(T.Y, i, j, t), a, k: tra(T.K, i, j, t), w: tra(T.W, i, j, t), b: tra(T.B, i, j, t) }
}
// ---- il punto piu' vicino, cercato solo attorno al piano su cui ci si trova ----
let qui = 0
/** r.s, se c'e', dice da dove cercare; senza, si cerca attorno all'ultimo posto in cui era l'auto */
export function sullaPista(x, z, r = {}) {
  const auto = r.s !== undefined, i0 = Math.round((auto ? r.s : qui) / T.h), R = auto ? 30 : 62; let m = 1e18, b = 0, bt = 0
  for (let k = -R; k <= R; k++) { const i = (i0 + k + 4 * T.N) % T.N, j = (i + 1) % T.N, ex = T.X[j] - T.X[i], ez = T.Z[j] - T.Z[i], t = lim(((x - T.X[i]) * ex + (z - T.Z[i]) * ez) / (ex * ex + ez * ez), 0, 1), q = (x - T.X[i] - ex * t) ** 2 + (z - T.Z[i] - ez * t) ** 2; if (q < m) { m = q; b = i; bt = t } }
  const j = (b + 1) % T.N, ex = T.X[j] - T.X[b], ez = T.Z[j] - T.Z[b]; r.d = Math.sqrt(m); r.s = (b + bt) * T.h; if (auto) qui = r.s
  r.lato = (z - T.Z[b]) * ex - (x - T.X[b]) * ez >= 0 ? r.d : -r.d; r.y = tra(T.Y, b, j, bt); r.w = tra(T.W, b, j, bt); r.b = tra(T.B, b, j, bt); return r
}

// ---- le tre scene da confrontare: cannone, elefante, buio. Stanno in punti diversi, quindi possono esserci tutte ----
// Si scelgono dall'indirizzo, ?scena=cannone oppure ?scena=elefante,buio; senza niente ci sono tutte. Con &prova=1 si parte poco prima.
const chieste = (globalThis.location ? new URLSearchParams(location.search).get('scena') : globalThis.SCENE_PROVA) ?? 'cannone,elefante,buio'
export const SCENE = new Set(chieste.split(',').filter(s => ['cannone', 'elefante', 'buio'].includes(s)))
/** tratto di pista di ogni scena: da dove si parte e dove finisce la prova */
export const TRATTI = { cannone: [1574, 1866], elefante: [1890, 2262], buio: [2262, 2700] }

// ---- rampe, torte, gobbe ----
export const RAMPE = [88, 690, ...(SCENE.has('cannone') ? [] : [1738]), 2190, 2890, 3496], RAMPA = { lunga: 16, alta: 1.8, dopo: 6, larga: 5.6 }
export function rampa(s, lato) {
  const a = Math.abs(lato); if (a > 8.4) return 0
  for (const r of RAMPE) { const d = s - r; if (d > -RAMPA.lunga && d < RAMPA.dopo) return RAMPA.alta * (d <= 0 ? ((d + RAMPA.lunga) / RAMPA.lunga) ** 2 : 1 - liscio(0, RAMPA.dopo, d)) * (1 - liscio(RAMPA.larga, 8.4, a)) }
  return 0
}
/** torte alla panna grandi come piscine: si comportano come le conche di fango del canyon */
export const CONCHE = [375, 1548, 2480], CONCA = { lunga: 15, larga: 8, fonda: .55, livello: .14 }
export function conca(s, lato) { for (const c of CONCHE) { const d = s - c; if (Math.abs(d) < CONCA.lunga * 1.1 && Math.abs(lato) < CONCA.larga * 1.1) return 1 - liscio(.86, 1, Math.hypot(d / CONCA.lunga, lato / CONCA.larga)) } return 0 }
export const GOBBE = [[470, 540], [2590, 2670]]
const gobba = s => { for (const [a, b] of GOBBE) if (s > a && s < b) return .30 * (1 - Math.cos((s - a) / (b - a) * 10 * Math.PI)) / 2 * 1.5; return 0 }
/** quello che distingue questa mappa nel gioco */
export const MAPPA = { id: 'circo', frana: 'Giocolieri!', chiuso: 'Il tendone non si è montato', brano: 'gran_circo', palle: true, polvere: .38, pubblico: true, vortici: [] }
/** dove i giocolieri lanciano le palle e crolla la torre di sgabelli */
export const ZONA_FRANA = { da: 900, a: 1250, pilastro: 1215, scoppia: .3, torre: false }

/** quota della strada in un punto detto lungo la pista */
export const quotaA = (s, lato = 0) => { const p = punto(s); return p.y - p.b * lim(lato, -p.w, p.w) + rampa(s, lato) + gobba(s) - CONCA.fonda * conca(s, lato) }
const R = {}
export function quota(x, z, r) {
  let p = r; if (!p) { R.s = undefined; p = sullaPista(x, z, R) } const y = p.y - p.b * lim(p.lato, -p.w, p.w); if (p.d > p.w + 1.5) return p.y < 1 ? 0 : Math.max(0, y - 9 - (p.d - p.w) * 2)
  return y + rampa(p.s, p.lato) + gobba(p.s) - CONCA.fonda * conca(p.s, p.lato)
}
/** quanto e' coperto un punto dai piani di sopra: 0 cielo aperto, 1 in pieno sotto una strada */
export function coperto(x, z, y) { let m = 0; for (let i = 0; i < T.N; i += 3) { const dy = T.Y[i] - y; if (dy < 5) continue; const q = (x - T.X[i]) ** 2 + (z - T.Z[i]) ** 2, w = T.W[i]; if (q < (w + 8) ** 2) m = Math.max(m, (1 - liscio(w - 5, w + 8, Math.sqrt(q))) * (1 - liscio(10, 46, dy) * .6)) } return m }
