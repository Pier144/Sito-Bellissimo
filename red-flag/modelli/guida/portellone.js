// Rampe e portelli: dalla posa chiusa e da quella aperta si ricava la cerniera, poi il pezzo ci gira attorno.
import * as T from 'three'
const A = new T.Matrix4(), DURATA = 2.1
export class Portellone {
  /** chiusa e' la matrice che porta il pezzo dalla posa aperta, quella del modello, a quella chiusa. */
  constructor(gruppo, chiusa) {
    this.g = gruppo; this.s = 1; this.meta = 1; const q = new T.Quaternion(), t = new T.Vector3(), M = new T.Matrix4().fromArray(chiusa); M.decompose(t, q, new T.Vector3()); const a = this.a = 2 * Math.acos(T.MathUtils.clamp(q.w, -1, 1)), n = this.n = new T.Vector3(q.x, q.y, q.z).normalize()
    // punto fermo della rotazione: c = t/2 + cotangente(a/2) n x t / 2, tolta la parte lungo l'asse
    const p = t.clone().addScaledVector(n, -t.dot(n)); this.c = a > .01 ? p.clone().multiplyScalar(.5).add(new T.Vector3().crossVectors(n, p).multiplyScalar(.5 / Math.tan(a / 2))) : p.set(0, 0, 0); this.posa()
  }
  vai(apri) { this.meta = apri ? 0 : 1 }
  posa() { const k = this.s * this.s * (3 - 2 * this.s); this.g.matrix.makeTranslation(this.c.x, this.c.y, this.c.z).multiply(A.makeRotationAxis(this.n, this.a * k)).multiply(A.makeTranslation(-this.c.x, -this.c.y, -this.c.z)); this.g.matrixWorldNeedsUpdate = true }
  passo(dt, fine) { if (this.s === this.meta) return; const d = Math.sign(this.meta - this.s); this.s += d * dt / DURATA; if (d * (this.meta - this.s) <= 0) { this.s = this.meta; fine?.() } this.posa() }
}
