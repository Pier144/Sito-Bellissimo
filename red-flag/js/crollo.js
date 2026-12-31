// La frana vista e sentita: massi, pilastro, polvere, scosse. La logica sta in frana.js.
import * as T from 'three'
import { materialeSuolo, scheggia } from './mondo.js'
import { SCHEGGE, PEZZI, ALTO, PIEDE, OSTACOLI } from './frana.js'
import { rumore, quota } from './pista.js'

export function crollo(scena, sole, ricco) {
  const mat = materialeSuolo('mobile'), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), n = OSTACOLI.length + SCHEGGE + 3, forme = [scheggia(1, .85, .95, 16), scheggia(.95, 1, .8, 11)]
  const gruppi = forme.map((g, k) => { const m = new T.InstancedMesh(g, mat, Math.ceil(n / 2)); g.setAttribute('aIst', new T.InstancedBufferAttribute(new Float32Array(Math.ceil(n / 2) * 3).fill(.7), 3)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scena.add(m); return m })
  // il pilastro: cinque tronconi che combaciano finche' non si spezza
  const perno = new T.Group(); perno.position.set(PIEDE.x, PIEDE.y, PIEDE.z); perno.rotation.order = 'YXZ'; perno.rotation.y = -PIEDE.a; scena.add(perno); const h = ALTO / PEZZI, luce = sole(PIEDE.x, PIEDE.y + 18, PIEDE.z)
  const tronconi = Array.from({ length: PEZZI }, (_, i) => { const pr = []; const r = y => (3.3 - 1.5 * y / ALTO) * (.86 + .34 * rumore(y * .55, 3.3)) + (y > ALTO - 5 ? 1.1 : 0); for (let k = 0; k <= 6; k++) pr.push(new T.Vector2(r((i + k / 6) * h), (k / 6 - .5) * h)); pr.unshift(new T.Vector2(.01, -h / 2)); pr.push(new T.Vector2(.01, h / 2)); let g = new T.LatheGeometry(pr, 15); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), y = p.getY(k) + (i + .5) * h, a = Math.atan2(z, x), f = .80 + .42 * rumore(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + y * .23) + .12 * rumore(a * 3, y * .9); p.setX(k, x * f); p.setZ(k, z * f) } g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('aIst', new T.InstancedBufferAttribute(new Float32Array(luce), 3)); const m = new T.InstancedMesh(g, mat, 1); m.setMatrixAt(0, M.identity()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; perno.add(m); return m })
  const chi = f => [...f.ostacoli, ...f.schegge, ...f.volanti]
  return {
    passo(f) {
      chi(f).forEach((m, i) => { const g = gruppi[i % 2], k = i >> 1; M.compose(P.set(m.x, m.y, m.z), Q.setFromEuler(E.set(m.rx, i, m.rz)), S.setScalar(m.stato ? m.r : .0001)); g.setMatrixAt(k, M); if (m.stato && m.luce !== m.s) { m.luce = m.s; const a = g.geometry.attributes.aIst; a.array.set(sole(m.fx ?? m.bx, (m.fy ?? m.by) + 1.5, m.fz ?? m.bz), k * 3); a.needsUpdate = true } }); for (const g of gruppi) g.instanceMatrix.needsUpdate = true
      const p = f.pilastro, a = p.angolo, c = Math.cos(a), s = Math.sin(a); perno.rotation.x = a; tronconi.forEach((m, i) => { const z = p.pezzi[i]; m.position.set(0, (i + .5) * h + z.y * c, -z.y * s); m.rotation.x = z.a })
    },
    /** dove sta adesso un troncone, per far partire la polvere */
    troncone(i, v) { return tronconi[i].getWorldPosition(v) }
  }
}
/** nuvola di polvere ampia, a terra o a mezz'aria */
export function nuvolone(P, x, y, z, n, largo, dim, l, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * largo, k = 1.5 + Math.random() * 5; P.nasce(x + Math.cos(a) * r, y + Math.random() * 1.4, z + Math.sin(a) * r, vx + Math.cos(a) * k, Math.random() * 3.4, vz + Math.sin(a) * k, .80 * l, .57 * l, .41 * l, .34 + Math.random() * .22, dim * (.6 + Math.random() * .7), 1.3 + Math.random() * 1.5, dim * 1.7) } }
