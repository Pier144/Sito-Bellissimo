// Lo spettacolo dei giocolieri: palle giganti che rimbalzano sulla pista e una torre di sgabelli, con un elefante in cima,
// che crolla dietro l'auto. Stessa logica della frana del canyon (../frana.js), altri oggetti.
import * as T from 'three'
import { SCHEGGE, PEZZI, ALTO, PIEDE, OSTACOLI } from '../frana.js'
const PASTELLI = [[1, .62, .02], [.95, .10, .06], [.05, .30, .95], [.05, .60, .16], [.90, .16, .55]]
export function crollo(scena, sole, ricco, mondo) {
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), { G, mod } = mondo, rp = G.palla.userData.r, palle = new T.InstancedMesh(G.palla, mod, OSTACOLI.length + SCHEGGE + 3); palle.castShadow = palle.receiveShadow = true; palle.frustumCulled = false; palle.instanceMatrix.setUsage(T.DynamicDrawUsage); scena.add(palle)
  const perno = new T.Group(); perno.position.set(PIEDE.x, PIEDE.y, PIEDE.z); perno.rotation.order = 'YXZ'; perno.rotation.y = -PIEDE.a; scena.add(perno); const h = ALTO / PEZZI
  const tronconi = Array.from({ length: PEZZI }, (_, i) => { const g = new T.Group(), m = new T.Mesh(G.sgabello, mod), k = 1 - i * .11; m.scale.set(k, h / 6.8, k).multiplyScalar(G.sgabello.userData.r); m.rotation.y = i * .7; m.castShadow = m.receiveShadow = true; g.add(m); if (i === PEZZI - 1) { const e = new T.Mesh(G.elefante, mod); e.scale.setScalar(G.elefante.userData.r * .62); e.position.y = h / 2; e.rotation.y = -Math.PI / 2; e.castShadow = true; g.add(e) } perno.add(g); return g })
  const chi = f => [...f.ostacoli, ...f.schegge, ...f.volanti]
  return {
    passo(f) {
      chi(f).forEach((m, i) => palle.setMatrixAt(i, M.compose(P.set(m.x, m.y, m.z), Q.setFromEuler(E.set(m.rx, i, m.rz)), S.setScalar(m.stato && m.stato < 3 ? m.r * rp : .0001)))); palle.instanceMatrix.needsUpdate = true
      const p = f.pilastro, a = p.angolo, c = Math.cos(a), s = Math.sin(a); perno.rotation.x = a; tronconi.forEach((m, i) => { const z = p.pezzi[i]; m.position.set(0, (i + .5) * h + z.y * c, -z.y * s); m.rotation.x = z.a })
    },
    troncone(i, v) { return tronconi[i].getWorldPosition(v) }
  }
}
/** sbuffo di segatura chiara e coriandoli */
export function nuvolone(P, x, y, z, n, largo, dim, l, vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * largo, k = 1.5 + Math.random() * 5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (i % 2) P.nasce(px, y + Math.random(), pz, vx + Math.cos(a) * k * 1.3, 3 + Math.random() * 6, vz + Math.sin(a) * k * 1.3, ...PASTELLI[Math.random() * 5 | 0], 1, .18 + Math.random() * .16, 1.6 + Math.random() * 1.4, 0, 1, 7); else P.nasce(px, y + Math.random() * 1.4, pz, vx + Math.cos(a) * k, Math.random() * 3.4, vz + Math.sin(a) * k, 1 * l, .86 * l, .72 * l, .22 + Math.random() * .16, dim * (.6 + Math.random() * .7), 1.1 + Math.random(), dim * 1.5) } }
