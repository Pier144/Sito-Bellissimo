// Mira e balistica della torretta. Nessuna dipendenza dalla grafica: la usano la pagina e prove/torretta.mjs.
// Assi del mondo come in fisica.js: x, y in alto, z. Gli angoli sono in radianti, l'azimut gira attorno a y.
import { dentro } from './ostacoli.js'
export const GRAVITA = 9.81, GRADO = Math.PI / 180
const stringi = (x, a, b) => x < a ? a : x > b ? b : x, giro = a => Math.atan2(Math.sin(a), Math.cos(a))

export const ARMI = {   // cadenza in colpi al secondo, dispersione in radianti, rinculo in N s
  cannone: { nome: 'Cannone da 30 mm', v0: 900, cadenza: 3.6, colpi: 150, ricarica: 5.2, danno: 40, raggio: 3.2, dispersione: .0005, rinculo: 1500, tracciante: 1, spoletta: 2.4 },
  coassiale: { nome: 'Mitragliatrice', v0: 820, cadenza: 12.5, colpi: 800, ricarica: 4.2, danno: 6, raggio: 0, dispersione: .0016, rinculo: 14, tracciante: 3, spoletta: 0 },
}

/** Ogni veicolo puo' cambiare nome e dati delle sue armi con la voce `armi` di guida. Facoltativi: corsa del rinculo, vampa, tono e scoppio. */
export const armamento = o => Object.fromEntries(Object.entries(ARMI).map(([k, a]) => [k, { ...a, ...o?.[k] }]))

/** Motore di puntamento: velocita' e accelerazione limitate, si ferma sul bersaglio senza superarlo. */
export class Servo {
  constructor(a, vmax, amax) { this.a = a; this.w = 0; this.vmax = vmax; this.amax = amax; this.prima = null }
  passo(dt, bers, circolare) {
    const e = circolare ? giro(bers - this.a) : bers - this.a, m = this.prima === null ? 0 : (circolare ? giro(bers - this.prima) : bers - this.prima) / dt; this.prima = bers
    // il moto del bersaglio si insegue in anticipo: e' la stabilizzazione, tiene la canna ferma mentre lo scafo si muove
    const segue = Math.abs(e) < .15 ? stringi(m, -this.vmax, this.vmax) : 0, vuole = stringi(segue + Math.sign(e) * Math.min(Math.sqrt(1.3 * this.amax * Math.abs(e)), 16 * Math.abs(e)), -this.vmax, this.vmax)
    this.w += stringi(vuole - this.w, -this.amax * dt, this.amax * dt); this.a += this.w * dt; if (circolare) this.a = giro(this.a); return e
  }
}

/** Direzione di tiro da p verso b, con la caduta del colpo e il moto del veicolo (v). */
export function soluzione(p, b, v0, v = [0, 0, 0]) {
  let x = b[0] - p[0], y = b[1] - p[1], z = b[2] - p[2], t = Math.hypot(x, y, z) / v0, l = 1; for (let i = 0; i < 4; i++) { x = b[0] - p[0] - v[0] * t; y = b[1] - p[1] - v[1] * t + .5 * GRAVITA * t * t; z = b[2] - p[2] - v[2] * t; l = Math.hypot(x, y, z) || 1; t = l / v0 } return { dir: [x / l, y / l, z / l], tempo: t }
}
/** Tiro ad arco: l'alzo e' quello voluto e la carica, cioe' la velocita', si adatta alla distanza. `canna` e' la lunghezza dal perno alla bocca. */
export function soluzioneArco(p, b, v0max, v = [0, 0, 0], alzo = 52 * GRADO, canna = 0) {
  let t = 0, dir = [1, 0, 0], v0 = v0max, fuori = false; for (let i = 0; i < 7; i++) {
    const q = [0, 1, 2].map(k => p[k] + dir[k] * canna * (i ? 1 : 0)), x = b[0] - q[0] - v[0] * t, z = b[2] - q[2] - v[2] * t, h = b[1] - q[1] - v[1] * t, d = Math.max(4, Math.hypot(x, z)); let a = Math.max(alzo, Math.min(80 * GRADO, Math.atan2(h, d) + 14 * GRADO)); const k = c => GRAVITA * d * d / (2 * Math.cos(c) ** 2 * (d * Math.tan(c) - h)); let v2 = k(a); fuori = false
    if (!(v2 > 0) || v2 > v0max ** 2) { a = 45 * GRADO; v2 = k(a); if (!(v2 > 0) || v2 > v0max ** 2) { fuori = true; v2 = v0max ** 2 } } v0 = Math.sqrt(v2); t = d / (v0 * Math.cos(a)); dir = [x / d * Math.cos(a), Math.sin(a), z / d * Math.cos(a)] }
  return { dir, tempo: t, v0, fuori }
}
/** Dove cade un colpo sparato adesso da p lungo d. */
export function caduta(T, p, d, v0, v = [0, 0, 0], max = 60) { const q = [...p], w = d.map((x, i) => x * v0 + v[i]), h = 1 / 25; for (let t = 0; t < max; t += h) { const y = q[1]; w[1] -= GRAVITA * h; for (let i = 0; i < 3; i++) q[i] += w[i] * h; q[1] += .5 * GRAVITA * h * h; const s = T.altezza(q[0], q[2]); if (w[1] < 0 && q[1] < s) { const f = Math.min(1, (s - q[1]) / Math.max(.01, y - q[1])); for (const i of [0, 2]) q[i] -= w[i] * h * f; q[1] = T.altezza(q[0], q[2]); return { p: q, t: t + h * (1 - f) } } } return null }
/** Da direzione del mondo ad azimut e alzo nel riferimento del veicolo. R e' la matrice 3x3 per righe di fisica.js. */
export function angoli(R, d) { const x = R[0] * d[0] + R[3] * d[1] + R[6] * d[2], y = R[1] * d[0] + R[4] * d[1] + R[7] * d[2], z = R[2] * d[0] + R[5] * d[1] + R[8] * d[2]; return [Math.atan2(-z, x), Math.asin(stringi(y, -1, 1))] }
export const verso = (az, al) => [Math.cos(al) * Math.cos(az), Math.sin(al), -Math.cos(al) * Math.sin(az)]
/** Alzo minimo in quella direzione: sul tetto ci sono casse e periscopi. */
export function minimo(tab, az, base = -8 * GRADO) { if (!tab) return base; const n = tab.length, k = ((az / (2 * Math.PI) * n) % n + n) % n, i = Math.floor(k), f = k - i, a = tab[i % n], b = tab[(i + 1) % n]; return Math.max(base, Math.max(a + (b - a) * f, f < .5 ? a : b) * GRADO) }

/** Primo ostacolo lungo il segmento a-b: terreno, tronchi degli alberi, massi. `vicini(x, z, r)` da' i solidi attorno a un punto. */
const _f = [0, 0, 0, 0]
export function incontro(T, vicini, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); let t = 2, chi = null, n = null
  const q = Math.max(1, Math.ceil(L / 5)); let prima = 0; for (let i = 1; i <= q; i++) { const s = i / q; if (a[1] + dy * s < T.altezza(a[0] + dx * s, a[2] + dz * s)) { let u = prima, w = s; for (let k = 0; k < 9; k++) { const m = (u + w) / 2; if (a[1] + dy * m < T.altezza(a[0] + dx * m, a[2] + dz * m)) w = m; else u = m } t = w; chi = 'terra'; break } prima = s }
  if (vicini && L > 0) for (const o of vicini((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, L / 2 + 1)) {
    const fx = a[0] - o.x, fz = a[2] - o.z, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - o.r * o.r, D = B * B - A * C; if (D < 0 || A < 1e-9) continue; const r = Math.sqrt(D), t0 = Math.max(0, (-B - r) / A), t1 = Math.min(1, (-B + r) / A); if (t0 > t1 || t0 >= t) continue
    if (o.tipo < 2) { const y = a[1] + dy * t0; if (y > o.y - .5 && y < o.y + o.h * .8) { t = t0; chi = o; n = [fx + dx * t0, 0, fz + dz * t0] } continue }
    const m = Math.max(2, Math.ceil((t1 - t0) * L / .12)); for (let i = 0; i <= m; i++) { const s = t0 + (t1 - t0) * i / m; if (s >= t) break; if (dentro(o, a[0] + dx * s, a[1] + dy * s, a[2] + dz * s, _f)) { t = s; chi = o; n = [_f[1], _f[2], _f[3]]; break } }
  }
  if (!chi) return null; const p = [a[0] + dx * t, a[1] + dy * t, a[2] + dz * t]; if (!n) n = T.normale(p[0], p[2]); const l = Math.hypot(...n) || 1; return { t, p, n: n.map(v => v / l), chi, dist: L * t }
}
/** Telemetro: distanza lungo la linea di mira. `altri(a, b)` aggiunge i bersagli e rende { t } oppure null. */
export function telemetro(T, vicini, p, d, max = 1400, altri) {
  let s = 0; while (s < max) { const x = p[0] + d[0] * s, y = p[1] + d[1] * s, z = p[2] + d[2] * s, h = y - T.altezza(x, z), passo = Math.min(max - s, 36), a = [x, y, z], b = [x + d[0] * passo, y + d[1] * passo, z + d[2] * passo], u = altri?.(a, b), i = h > 260 ? null : incontro(T, vicini, a, b); if (u && (!i || u.t < i.t)) return { dist: s + u.t * passo, p: [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * u.t), bersaglio: u.chi }; if (i) return { dist: s + i.t * passo, p: i.p, chi: i.chi }; s += passo } return { dist: max, p: [0, 1, 2].map(k => p[k] + d[k] * max), vuoto: true }
}
/** Punto del segmento a-b piu' vicino a c: [frazione, distanza]. */
export function vicinanza(a, b, c) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = dx * dx + dy * dy + dz * dz || 1e-9, t = stringi(((c[0] - a[0]) * dx + (c[1] - a[1]) * dy + (c[2] - a[2]) * dz) / q, 0, 1); return [t, Math.hypot(a[0] + dx * t - c[0], a[1] + dy * t - c[1], a[2] + dz * t - c[2])] }
/** Il contraccolpo passa allo scafo come impulso vero nel punto di tiro. */
export function contraccolpo(auto, p, d, J) {
  const r = [0, 1, 2].map(i => p[i] - auto.p[i]), f = d.map(v => -v * J), R = auto.R, Q = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], L = [0, 1, 2].map(i => (R[i] * Q[0] + R[3 + i] * Q[1] + R[6 + i] * Q[2]) / auto.I[i]); for (let i = 0; i < 3; i++) { auto.v[i] += f[i] / auto.M; auto.w[i] += R[i * 3] * L[0] + R[i * 3 + 1] * L[1] + R[i * 3 + 2] * L[2] }
}
/** Quanto regge un elemento del paesaggio prima di cadere o spaccarsi. */
export const resistenza = o => o.tipo === 0 ? 70 + 260 * o.r : o.tipo === 1 ? 80 + 260 * o.r : o.tipo === 8 ? 110 + 200 * o.R : 60 + 170 * o.sx ** 2
