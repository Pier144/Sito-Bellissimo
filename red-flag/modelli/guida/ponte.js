// Gittaponte: due campate ripiegate sul tetto. La bassa gira attorno al muso, l'alta si apre a forbice, poi il ponte scende sulle sponde e resta li' come suolo vero.
import * as T from 'three'; import { pontile, tieniCentro } from './ostacoli.js'
const Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0), A = new T.Matrix4(), B = new T.Matrix4(), DURATA = 12, GIRO = .80, SPESS = .15, liscio = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10) }

export class Ponte {
  constructor(guida, G, a, b) {
    this.g = guida; this.G = G; this.a = a; this.b = b; this.casa = a.parent; this.stato = 'su'; this.k = 0; const P = this.P = G.perno, C = this.C = G.cerniera
    // misure del ponte steso, nel riferimento del veicolo: inizio, fine, quota del piano di marcia, mezza larghezza
    this.x0 = 2 * P[0] - G.a.max[0]; this.x1 = 2 * P[0] - 2 * C[0] + G.b.max[0] - .25; this.piano = 2 * P[1] - G.a.min[1]; this.mezza = Math.max(-G.a.min[2], G.a.max[2]); this.L = this.x1 - this.x0; this.posa()
  }
  /** Vero mentre il ponte si muove: il veicolo deve restare fermo. */
  get impegnato() { return this.stato === 'stende' || this.stato === 'ripiega' }
  /** Matrici delle campate rispetto al veicolo, con la bassa girata di al e l'alta che resta indietro a meta' corsa. */
  forbice(al) {
    const { P, C } = this, Ma = new T.Matrix4().makeTranslation(...P).multiply(B.makeRotationAxis(Z, -al)).multiply(B.makeTranslation(-P[0], -P[1], -P[2])), c = new T.Vector3(...C).applyMatrix4(Ma), Mb = new T.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(B.makeRotationAxis(Z, -.55 * Math.sin(al))).multiply(B.makeTranslation(-C[0], -C[1], -C[2])); return [Ma, Mb]
  }
  quota(x, z, d) { const t = this.g.mondo.T, w = this.mezza * .75; return Math.max(...[-w, 0, w].map(s => t.altezza(x - d[1] * s, z + d[0] * s))) }
  /** Dove poggerebbe il ponte adesso: rende la posa oppure il motivo per cui non si puo'. */
  prova() {
    const a = this.g.auto, R = a.R, l = Math.hypot(R[0], R[6]) || 1, d = [R[0] / l, R[6] / l], s = this.x0 - a.cg[0], n = [a.p[0] + d[0] * s, a.p[2] + d[1] * s], f = [n[0] + d[0] * this.L, n[1] + d[1] * this.L], yn = this.quota(...n, d) + SPESS, yf = this.quota(...f, d) + SPESS, t = this.g.mondo.T; let da = null, a_ = null
    for (let i = 0; i <= 52; i++) { const u = i / 52, h = t.altezza(n[0] + (f[0] - n[0]) * u, n[1] + (f[1] - n[1]) * u); if (h < Math.min(yn, yf) - .75) { da ??= u * this.L; a_ = u * this.L } }
    if (da === null) return 'Qui non c’è un fossato da superare'; if (da < .5) return 'Troppo vicino al bordo, arretra un poco'; if (a_ > this.L - .7) return da > 2.2 ? 'Avvicinati ancora al bordo' : 'La luce è troppo larga per il ponte'; if (Math.abs(yf - yn) > 2.1) return 'Le due sponde sono a quote troppo diverse'
    for (let i = 14; i <= 38; i++) { const u = i / 52, h = t.altezza(n[0] + (f[0] - n[0]) * u, n[1] + (f[1] - n[1]) * u); if (h > yn + (yf - yn) * u - .45) return 'In mezzo c’è un rilievo che tocca il ponte' }
    return { n: [n[0], yn, n[1]], f: [f[0], yf, f[1]] }
  }
  /** Matrice del mondo che porta il ponte steso con l'inizio in n e la fine in f. */
  mondo({ n, f }) { const dx = f[0] - n[0], dz = f[2] - n[2], l = Math.hypot(dx, dz); return new T.Matrix4().makeTranslation(...n).multiply(A.makeRotationAxis(Y, Math.atan2(-dz, dx))).multiply(A.makeRotationAxis(Z, Math.atan2(f[1] - n[1], l))).multiply(A.makeTranslation(-this.x0, -this.piano, 0)) }
  aziona() {
    const g = this.g, a = g.auto; if (this.impegnato) return
    if (this.stato === 'su') { if (a.velocita > .5) return g.nota('Fermati prima di stendere il ponte'); const r = this.prova(); if (typeof r === 'string') return g.nota(r); this.dove = r; this.W = this.mondo(r); this.stato = 'stende'; this.k = 0; this.suona = 0; g.nota('Il ponte si sta stendendo'); return }
    const { n, f } = this.dove, R = a.R, l = Math.hypot(R[0], R[6]) || 1, d = [R[0] / l, R[6] / l], m = [a.p[0] + d[0] * (this.x0 - a.cg[0]), a.p[2] + d[1] * (this.x0 - a.cg[0])], u = [(f[0] - n[0]) / this.L, (f[2] - n[2]) / this.L], vede = d[0] * u[0] + d[1] * u[1], di = e => Math.hypot(e[0] - m[0], e[2] - m[1])
    if (Math.min(di(n), di(f)) > 130) { this.ritira(); return g.nota('A bordo c’è un ponte nuovo') } if (a.velocita > .5) return g.nota('Fermati prima di riprendere il ponte')
    const qui = vede > .88 && di(n) < 4 ? { n, f } : vede < -.88 && di(f) < 4 ? { n: f, f: n } : null; if (!qui) return g.nota('Per riprendere il ponte metti il muso davanti a una delle estremità'); this.dove = qui; this.W = this.mondo(qui); this.togliSolido(); this.stato = 'ripiega'; this.k = 1; this.suona = 0; g.nota('Il ponte sta tornando a bordo')
  }
  /** Correzione di sterzo sul ponte steso, che lascia pochi centimetri per lato. */
  centra() { return this.o ? tieniCentro(this.o, this.g.auto) : 0 }
  togliSolido() { const L = this.g.mondo?.fissi, i = L ? L.indexOf(this.o) : -1; if (i >= 0) L.splice(i, 1); this.o = null }
  /** Rimette il ponte sul tetto senza animazione. */
  ritira() { this.togliSolido(); this.stato = 'su'; this.k = 0; this.posa() }
  posa() { for (const [o, M] of [[this.a, this.forbice(0)[0]], [this.b, this.forbice(0)[1]]]) { if (o.parent !== this.casa) this.casa.add(o); o.matrix.copy(M); o.matrixWorldNeedsUpdate = true } }
  /** Mv e' la matrice del veicolo nella scena, O l'origine del mondo. */
  passo(dt, Mv, O) {
    if (this.stato === 'su') return; const g = this.g; if (this.impegnato) {
      this.k += (this.stato === 'stende' ? 1 : -1) * dt / DURATA; if ((this.suona -= dt) <= 0) { this.suona = 2; g.suono?.idraulica?.(this.stato === 'stende') }
      if (this.k >= 1) { this.k = 1; this.stato = 'steso'; const { n, f } = this.dove, l = Math.hypot(f[0] - n[0], f[2] - n[2]); this.o = pontile((n[0] + f[0]) / 2, (n[1] + f[1]) / 2, (n[2] + f[2]) / 2, Math.atan2(-(f[2] - n[2]), f[0] - n[0]), (f[1] - n[1]) / l, l / 2 + .1, this.mezza, SPESS); g.mondo.fissi.push(this.o); g.suono?.colpo(5); g.scuoti(.35); g.sbuffo(n); g.sbuffo(f); g.nota('Il ponte è steso, puoi passare') } else if (this.k <= 0 && this.stato === 'ripiega') { this.ritira(); g.suono?.colpo(3); g.scuoti(.15); g.nota('Ponte a bordo'); return }
    }
    const W = A.makeTranslation(-O.x, 0, -O.y).multiply(this.W), s = liscio((this.k - GIRO) / (1 - GIRO)), [Ma, Mb] = this.forbice(Math.PI * liscio(this.k / GIRO)), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Vector3(), p2 = new T.Vector3(), q2 = new T.Quaternion(), M = new T.Matrix4()
    // la discesa si interpola attorno al centro del ponte steso, non attorno all'origine del veicolo
    const cen = new T.Vector3((this.x0 + this.x1) / 2, this.piano, 0), c1 = cen.clone().applyMatrix4(Mv), c2 = cen.clone().applyMatrix4(W); Mv.decompose(p, q, e); W.decompose(p2, q2, e); q.slerp(q2, s); M.makeRotationFromQuaternion(q); const c = cen.applyMatrix4(M); M.setPosition(c1.lerp(c2, s).sub(c))
    for (const [o, m] of [[this.a, Ma], [this.b, Mb]]) { if (o.parent !== g.S) g.S.add(o); o.matrix.multiplyMatrices(M, m); o.matrixWorldNeedsUpdate = true }
  }
  chiudi() { this.togliSolido(); this.a.removeFromParent(); this.b.removeFromParent() }
}
