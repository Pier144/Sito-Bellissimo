// Registra tre giri di motore fuori dalla pagina, cosi' la scelta del veicolo non si inceppa.
import { Motore, VOCI } from './motore.js'
const SR = 32000
/** un tratto ripetibile senza giunta: la coda sfuma nell'inizio */
export function registra(nome, regimi) {
  const M = VOCI[nome].massimo, minimo = VOCI[nome].minimo
  return regimi.map(([r, k]) => {
    const m = new Motore(nome, SR), b = new Float32Array(128), giri = Math.max(minimo, r / 6000 * M), ciclo = 120 / giri * SR, n = Math.round(Math.ceil(1.5 * SR / ciclo) * ciclo), x = Math.round(ciclo * Math.ceil(.12 * SR / ciclo)), d = new Float32Array(n + x + 128)
    for (let i = 0; i < 150; i++) m.riempi(b, giri, k); for (let i = 0; i + 128 <= d.length; i += 128) { m.riempi(b, giri, k); d.set(b, i) }
    const o = d.slice(0, n); let e = 0; for (let i = 0; i < x; i++) { const t = i / x; o[i] = d[i] * Math.sin(t * 1.5708) + d[n + i] * Math.cos(t * 1.5708) } for (let i = 0; i < n; i++) e += o[i] * o[i]; const g = .26 / Math.sqrt(e / n); for (let i = 0; i < n; i++) o[i] = Math.max(-1, Math.min(1, o[i] * g)); return o
  })
}
if (typeof self !== 'undefined' && typeof document === 'undefined') self.onmessage = e => { const s = registra(e.data.nome, e.data.regimi); self.postMessage({ n: e.data.n, sr: SR, strati: s }, s.map(a => a.buffer)) }
