// La pista e il canyon come pura matematica: nessuna grafica, si prova con node.
// Assi: x a est, z a sud, y in alto, metri. Un angolo a guarda verso (cos a, sin a); a cresce girando a destra.

// x, z, quota della strada, mezza larghezza del corridoio tra le pareti
const PUNTI = [
  [0, 0, 0, 42], [160, 6, 0, 40], [325, -28, 1, 30], [465, -118, 0, 17], [538, -255, -3, 14], [500, -398, 1, 14], [575, -520, 10, 17], [715, -562, 21, 26],
  [838, -478, 29, 30], [842, -335, 30, 26], [735, -238, 25, 18], [698, -104, 17, 16], [806, -6, 12, 18], [866, 142, 8, 26], [772, 276, 5, 24], [610, 276, 4, 17],
  [482, 186, 7, 15], [340, 206, 10, 17], [284, 342, 7, 24], [362, 470, 2, 34], [300, 606, 0, 42], [128, 616, 0, 40], [48, 490, 3, 24], [104, 346, 9, 16],
  [16, 226, 13, 16], [-134, 262, 12, 20], [-256, 184, 7, 26], [-262, 48, 2, 34], [-142, -12, 0, 42],
]
export const STRADA = 7                       // mezza larghezza della strada battuta
export const PASSO = 2
const lim = (v, a, b) => v < a ? a : v > b ? b : v
const liscio = (a, b, v) => { v = lim((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
export const mescola = (a, b, t) => a + (b - a) * t
export { lim, liscio }

function caso(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function rumore(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  const p = caso(i, j), q = caso(i + 1, j), r = caso(i, j + 1), s = caso(i + 1, j + 1)
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b
}
const frattale = (x, z, n) => { let s = 0, a = .5, t = 0; for (let k = 0; k < n; k++) { s += a * rumore(x, z); t += a; a *= .5; const y = x * 1.62 - z * 1.18; z = x * 1.18 + z * 1.62; x = y + 17.3 } return s / t }
const gradini = (v, n) => { const k = v * n, i = Math.floor(k); return (i + liscio(.42, .92, k - i)) / n }

// ---- linea di mezzeria: Catmull-Rom chiusa, ricampionata a passo costante ----
function traccia() {
  const n = PUNTI.length, fitti = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => PUNTI[(i + k + n) % n])
    for (let k = 0; k < 60; k++) {
      const t = k / 60, t2 = t * t, t3 = t2 * t
      fitti.push(b.map((_, m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)))
    }
  }
  const cum = [0]; for (let i = 1; i <= fitti.length; i++) { const p = fitti[i - 1], q = fitti[i % fitti.length]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])) }
  const L = cum[fitti.length], N = Math.round(L / PASSO), h = L / N, X = new Float64Array(N), Z = new Float64Array(N), Y = new Float64Array(N), W = new Float64Array(N)
  for (let i = 0, k = 0; i < N; i++) {
    while (cum[k + 1] < i * h) k++
    const t = (i * h - cum[k]) / (cum[k + 1] - cum[k]), p = fitti[k], q = fitti[(k + 1) % fitti.length]; X[i] = mescola(p[0], q[0], t); Z[i] = mescola(p[1], q[1], t); Y[i] = mescola(p[2], q[2], t); W[i] = mescola(p[3], q[3], t)
  }
  const A = new Float64Array(N), K = new Float64Array(N), g = i => (i + N) % N
  for (let i = 0; i < N; i++) A[i] = Math.atan2(Z[g(i + 1)] - Z[g(i - 1)], X[g(i + 1)] - X[g(i - 1)])
  for (let i = 0; i < N; i++) { let d = A[g(i + 4)] - A[g(i - 4)]; d = Math.atan2(Math.sin(d), Math.cos(d)); K[i] = d / (8 * h) }
  return { L, N, h, X, Y, Z, W, A, K }
}
const T = traccia()
export const LUNGHEZZA = T.L

export function punto(s, lato = 0) {
  s = ((s % T.L) + T.L) % T.L; const k = s / T.h, i = Math.floor(k) % T.N, j = (i + 1) % T.N, t = k - Math.floor(k)
  let da = T.A[j] - T.A[i]; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI
  const a = T.A[i] + da * t
  return { x: mescola(T.X[i], T.X[j], t) - Math.sin(a) * lato, z: mescola(T.Z[i], T.Z[j], t) + Math.cos(a) * lato, y: mescola(T.Y[i], T.Y[j], t), a, k: mescola(T.K[i], T.K[j], t), w: mescola(T.W[i], T.W[j], t) }
}

// ---- punto della pista piu' vicino, con una griglia di indici ----
const CELLA = 10, RAGGIO = 86, x0 = Math.min(...T.X) - 100, z0 = Math.min(...T.Z) - 100, NX = Math.ceil((Math.max(...T.X) + 100 - x0) / CELLA), NZ = Math.ceil((Math.max(...T.Z) + 100 - z0) / CELLA)
const vicino = new Int16Array(NX * NZ).fill(-1)
{ const d = new Float32Array(NX * NZ).fill(1e9), r = Math.ceil(RAGGIO / CELLA)
  for (let i = 0; i < T.N; i += 2) { const cx = Math.floor((T.X[i] - x0) / CELLA), cz = Math.floor((T.Z[i] - z0) / CELLA)
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = cx + a, v = cz + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const q = (x0 + (u + .5) * CELLA - T.X[i]) ** 2 + (z0 + (v + .5) * CELLA - T.Z[i]) ** 2; if (q < d[v * NX + u] && q < RAGGIO * RAGGIO) { d[v * NX + u] = q; vicino[v * NX + u] = i } } } }
const LONTANO = { s: 0, lato: 1e3, d: 1e3, y: 0, w: 20 }
/** lato > 0 a destra del senso di marcia; d = distanza dalla mezzeria (1000 se la pista e' lontana) */
export function sullaPista(x, z, r = {}) {
  const u = Math.floor((x - x0) / CELLA), v = Math.floor((z - z0) / CELLA), i0 = u < 0 || v < 0 || u >= NX || v >= NZ ? -1 : vicino[v * NX + u]
  if (i0 < 0) return Object.assign(r, LONTANO)
  let m = 1e18, b = 0, bt = 0
  for (let k = -9; k <= 9; k++) {
    const i = (i0 + k + T.N) % T.N, j = (i + 1) % T.N, ex = T.X[j] - T.X[i], ez = T.Z[j] - T.Z[i], t = lim(((x - T.X[i]) * ex + (z - T.Z[i]) * ez) / (ex * ex + ez * ez), 0, 1), q = (x - T.X[i] - ex * t) ** 2 + (z - T.Z[i] - ez * t) ** 2
    if (q < m) { m = q; b = i; bt = t }
  }
  const j = (b + 1) % T.N, d = Math.sqrt(m), ex = T.X[j] - T.X[b], ez = T.Z[j] - T.Z[b]
  r.s = (b + bt) * T.h; r.d = d; r.lato = (z - T.Z[b]) * ex - (x - T.X[b]) * ez >= 0 ? d : -d; r.y = mescola(T.Y[b], T.Y[j], bt); r.w = mescola(T.W[b], T.W[j], bt); return r
}

// ---- rampe di legno: salgono sempre piu' ripide fino al ciglio, poi il vuoto ----
export const RAMPE = [330, 1856, 3147, 4256], RAMPA = { lunga: 16, alta: 1.8, dopo: 6, larga: 5.6 }
export function rampa(s, lato) {
  const a = Math.abs(lato); if (a > 8.4) return 0
  for (const r of RAMPE) { const d = s - r; if (d > -RAMPA.lunga && d < RAMPA.dopo) return RAMPA.alta * (d <= 0 ? ((d + RAMPA.lunga) / RAMPA.lunga) ** 2 : 1 - liscio(0, RAMPA.dopo, d)) * (1 - liscio(RAMPA.larga, 8.4, a)) }
  return 0
}

// ---- conche di fango: s del centro; il fango arriva a 'livello' sotto la strada, il fondo a 'fonda' ----
export const CONCHE = [1330, 2100, 3820], CONCA = { lunga: 15, larga: 8.8, fonda: .55, livello: .20 }
/** 1 al centro di una conca, 0 fuori; il bordo e' irregolare */
export function conca(s, lato) {
  for (const c of CONCHE) { const d = s - c; if (Math.abs(d) > CONCA.lunga * 1.3 || Math.abs(lato) > CONCA.larga * 1.3) continue; return 1 - liscio(.5, 1, Math.hypot(d / CONCA.lunga, lato / CONCA.larga) + (rumore(d / 4 + c, lato / 4 + 20) - .5) * .32) }
  return 0
}

// ---- terreno ----
const APERTI = [[-60, 20, 330], [235, 590, 250], [845, -420, 170], [860, 170, 150]]      // zone larghe, senza pareti alte
export function carattere(x, z) { let a = 1; for (const [p, q, r] of APERTI) a = Math.min(a, liscio(r * .55, r * 1.25, Math.hypot(x - p, z - q))); return mescola(.10, 1, a) }
/** altopiano, ignorando la strada */
export function altopiano(x, z) {
  const f = Math.hypot(x - 300, z - 20), lontano = liscio(700, 1500, f), A = carattere(x, z)
  const n = lim((frattale(x / 170 + 5, z / 170 + 9, 4) - .28) * 2.1, 0, 1), g = gradini(n, 4)
  return 5 + A * (17 + 50 * g) + 7 * frattale(x / 46, z / 46, 3) * (.5 + A) + lontano * 95 * gradini(lim((frattale(x / 420 + 31, z / 420, 3) - .3) * 2.4, 0, 1), 3) - (1 - A) * 5
}
const R = {}
export function quota(x, z, r) {
  const p = r || sullaPista(x, z, R); if (p.d > 85) return altopiano(x, z)
  const fuori = Math.max(0, p.d - STRADA), dossi = (rumore(x / 9, z / 9) - .5) * .5 + (rumore(x / 27 + 4, z / 27) - .5) * 1.7, base = p.y + dossi * liscio(0, 12, fuori) + (rumore(x / 13 + 8, z / 13) - .5) * .16 + fuori * .015 + rampa(p.s, p.lato) - CONCA.fonda * conca(p.s, p.lato)
  // la parete: contrafforti che sporgono, gole che rientrano (mai verso la strada), e cenge a gradoni irregolari
  const A = carattere(x, z), w = p.w + (rumore(x / 19, z / 19 + 40) - .5) * 9 * liscio(0, 20, p.w - 12 + 6); if (p.d < w - 1) return base
  const gola = 1 - Math.abs(rumore(x / 12.5 + 60, z / 12.5) * 2 - 1), crepa = 1 - Math.abs(rumore(x / 5.2, z / 5.2 + 80) * 2 - 1), d = p.d - A * (gola ** 3 * 8.5 + crepa ** 3 * 2.6 - .6), largo = mescola(30, 10 + 7 * rumore(x / 33 + 3, z / 33), A)
  let t = lim((d - w) / largo, 0, 1); if (t <= 0) return base
  const n = 4.2, k = t * n + (rumore(x / 48 + 11, z / 48) - .5) * 1.1 * liscio(0, .15, t) * (1 - liscio(.85, 1, t)), g = Math.floor(k), cengia = lim((g + liscio(.34, .86, k - g)) / n, 0, 1)
  t = mescola(liscio(0, 1, t), cengia, .86 * A); return mescola(base, altopiano(x, z) + A * (crepa - .5) * 2.4 * liscio(0, .4, t), Math.min(1, t))
}
export const TRATTO = T
/** quota della strada in un punto detto lungo la pista */
export const quotaA = (s, lato = 0) => { const p = punto(s, lato); return quota(p.x, p.z) }
/** quello che distingue questa mappa nel gioco */
export const MAPPA = { id: 'canyon', frana: 'Frana!', chiuso: 'Il canyon non si è aperto', brano: 'deserto_b', vortici: [[190, -64], [2960, 72], [4130, -66]] }
export const ZONA_FRANA = { da: 2340, a: 2690, pilastro: 2655, torre: true }
