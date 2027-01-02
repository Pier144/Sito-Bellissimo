// Cingoli: ogni maglia e' una copia della prima e scorre lungo il percorso esportato, che si piega con le ruote portanti.
import * as T from 'three'
const stringi = (x, a, b) => x < a ? a : x > b ? b : x
export class Cingoli {
  /** maglia: gruppo con le mesh della maglia di stampo, gia' al suo posto. folli: gruppi delle ruote che girano senza portare peso. */
  constructor(G, maglia, folli) {
    const c = this.c = G.cingoli; this.G = G; this.folli = folli; this.o = new T.Group(); this.n = c.maglie; const P = c.via, N = this.N = P.length; this.via = P
    const x = G.ruote.map(r => r.centro[0]), zm = G.ruote[0].centro[1]; this.xs = [...new Set(x.map(v => v.toFixed(2)))].map(Number).sort((a, b) => a - b); const x0 = this.xs[0], x1 = this.xs.at(-1), fo = c.folli.filter(f => f.raggio > .15).map(f => f.centro[0]), f0 = Math.min(...fo), f1 = Math.max(...fo)
    // ogni punto del ramo basso segue le ruote vicine; oltre l'ultima ruota lo spostamento si spegne verso motrice e tendicingolo
    this.pesi = P.map(([px, py]) => { if (py > zm + .32) return null; const q = stringi(px, x0, x1); let i = 0; while (i < this.xs.length - 2 && q > this.xs[i + 1]) i++; const t = (q - this.xs[i]) / (this.xs[i + 1] - this.xs[i]), k = px > x1 ? stringi(1 - (px - x1) / (f1 - x1), 0, 1) : px < x0 ? stringi(1 - (x0 - px) / (x0 - f0), 0, 1) : 1; return [i, t, k] })
    this.lati = [-1, 1].map(s => ({ s, ruote: this.xs.map(v => G.ruote.findIndex(r => r.centro[2] * s > 0 && Math.abs(r.centro[0] - v) < .06)), pt: new Float32Array(N * 2), lu: new Float32Array(N + 1) }))
    this.lati.forEach(l => this.piega(l, null)); this.M0 = this.posa(this.lati[0], 0, new T.Matrix4()).invert()
    // la maglia di stampo sta sul lato sinistro (z negativo); quella destra e' la stessa spostata, perche' e' simmetrica
    this.pezzi = maglia.children.map(m => { const g = m.geometry.clone(), k = g.attributes.cotto; if (k) { const f = k.normalized ? 255 : 1; for (let i = 0; i < k.count; i++) k.array[i * k.itemSize] = Math.min(f, Math.round((.45 * f + .55 * k.array[i * k.itemSize]) * 100) / 100) } const I = new T.InstancedMesh(compatta(g), m.material, this.n * 2); I.frustumCulled = false; I.receiveShadow = true; I.name = m.name; I.userData = m.userData; I.instanceMatrix.setUsage(T.DynamicDrawUsage); this.o.add(I); return I })
    this.A = new T.Matrix4(); this.B = new T.Matrix4(); this.S = new T.Matrix4()
  }
  piega(l, a) {
    const { via, pesi, N } = this, p = l.pt; for (let i = 0; i < N; i++) { const w = pesi[i]; let y = via[i][1]; if (w && a) { const u = a.ruote[l.ruote[w[0]]], v = a.ruote[l.ruote[w[0] + 1]], du = stringi(u.d, -u.giu, u.su), dv = stringi(v.d, -v.giu, v.su); y += (du + (dv - du) * w[1]) * w[2] } p[i * 2] = via[i][0]; p[i * 2 + 1] = y }
    l.lu[0] = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N; l.lu[i + 1] = l.lu[i] + Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]) }
  }
  punto(l, s, o) { const { N } = this, L = l.lu[N]; s = ((s % L) + L) % L; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (l.lu[m] <= s) a = m; else b = m } const t = (s - l.lu[a]) / Math.max(1e-6, l.lu[a + 1] - l.lu[a]), j = (a + 1) % N, p = l.pt; o[0] = p[a * 2] + (p[j * 2] - p[a * 2]) * t; o[1] = p[a * 2 + 1] + (p[j * 2 + 1] - p[a * 2 + 1]) * t; return o }
  /** Terna della maglia a distanza s lungo il percorso: x lungo la marcia, y verso l'interno dell'anello. */
  posa(l, s, M) { const c = this.punto(l, s, this._c ||= []), a = this.punto(l, s - .045, this._a ||= []), b = this.punto(l, s + .045, this._b ||= []); let x = b[0] - a[0], y = b[1] - a[1]; const n = Math.hypot(x, y) || 1; x /= n; y /= n; return M.set(x, -y, 0, c[0], y, x, 0, c[1], 0, 0, 1, 0, 0, 0, 0, 1) }
  passo(a) {
    const { A, B, S, c } = this; this.lati.forEach((l, j) => {
      this.piega(l, a); const g = a.piste[j].giro, L = l.lu[this.N], pa = L / this.n, q = g / c.passo, fr = (q - Math.floor(q)) * pa; S.makeTranslation(0, 0, j ? 2 * c.mezzeria : 0)
      for (let i = 0; i < this.n; i++) { A.copy(S).multiply(this.posa(l, i * pa + fr * this.verso(), B)).multiply(this.M0); for (const p of this.pezzi) p.setMatrixAt(j * this.n + i, A) }
    }); for (const p of this.pezzi) p.instanceMatrix.needsUpdate = true
    this.folli.forEach((g, k) => { const f = c.folli[k], [x, y, z] = f.centro, giro = a.piste[z > 0 ? 1 : 0].giro / f.raggio; g.matrix.makeTranslation(x, y, z).multiply(B.makeRotationZ(-(giro % (2 * Math.PI)))).multiply(A.makeTranslation(-x, -y, -z)); g.matrixWorldNeedsUpdate = true })
  }
  /** Marciando avanti il ramo basso resta fermo a terra, quindi rispetto allo scafo scorre all'indietro. */
  verso() { if (this._v) return this._v; const y = Math.min(...this.via.map(p => p[1])), i = this.via.findIndex((p, k) => Math.abs(p[1] - y) < .01 && Math.abs(this.via[(k + 1) % this.N][1] - y) < .01); return this._v = this.via[(i + 1) % this.N][0] < this.via[i][0] ? 1 : -1 }
  chiudi() { for (const p of this.pezzi) { p.geometry.dispose(); p.dispose() } }
}
/** Tiene solo i vertici usati: la maglia arriva con gli attributi di tutto il gruppo ruote. */
function compatta(g) { const I = g.index.array, m = new Map(), J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { let k = m.get(I[i]); if (k === undefined) m.set(I[i], k = m.size); J[i] = k } const o = new T.BufferGeometry(); for (const n in g.attributes) { const a = g.attributes[n], q = a.itemSize, V = new a.array.constructor(m.size * q); for (const [da, k] of m) for (let j = 0; j < q; j++) V[k * q + j] = a.array[da * q + j]; o.setAttribute(n, new T.BufferAttribute(V, q, a.normalized)) } o.setIndex(new T.BufferAttribute(J, 1)); g.dispose(); return o }
