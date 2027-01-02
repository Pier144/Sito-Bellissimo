// Poligono mobile: sagome d'acciaio che si abbattono e si rialzano, droni in volo e cataste di fusti. Seguono il veicolo mentre viaggia.
import * as T from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { conFoschia } from './cielo.js'; import { incontro, vicinanza } from './balistica.js'
const caso = (a = 1) => (Math.random() - .5) * 2 * a, MINIO = [.72, .115, .035], BIANCO = [.80, .79, .74], NERO = [.045, .047, .048], GRIGIO = [.20, .205, .21]
const tinta = (g, c) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); if (!q.attributes.uv) q.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); return q }
const box = (w, h, d, x, y, z, c, rz = 0) => tinta(new T.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c), cil = (r, l, x, y, z, c, asse = 'y', r2 = r, n = 20) => { const g = new T.CylinderGeometry(r2, r, l, n); if (asse === 'z') g.rotateX(Math.PI / 2); if (asse === 'x') g.rotateZ(Math.PI / 2); return tinta(g.translate(x, y, z), c) }
const CERNIERA = .42

/** Sagoma di un blindato visto di fronte alla mira: la piastra guarda verso x positivo. */
function geoSagoma() {
  const s = new T.Shape([[-1.75, 0], [1.75, 0], [1.85, .22], [1.85, .62], [1.55, .92], [.92, .98], [.80, 1.46], [.70, 1.54], [-.70, 1.54], [-.80, 1.46], [-.92, .98], [-1.55, .92], [-1.85, .62], [-1.85, .22]].map(p => new T.Vector2(...p))), piastra = tinta(new T.ExtrudeGeometry(s, { depth: .028, bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 2 }).rotateY(Math.PI / 2).translate(-.014, .06, 0), MINIO)
  const P = [piastra, ...[[.44, BIANCO], [.31, MINIO], [.18, BIANCO], [.07, NERO]].map(([r, c], i) => cil(r, .012, .026 + i * .010, .60, 0, c, 'x', r, 40)), box(.05, .10, 3.5, -.035, .10, 0, GRIGIO)]; for (const z of [-1.3, -.45, .45, 1.3]) P.push(box(.045, .92, .07, -.045, .52, z, GRIGIO)); for (const z of [-1.4, -.5, .5, 1.4]) P.push(cil(.05, .22, 0, 0, z, NERO, 'z')); for (const [y, z] of [[.22, -1.55], [.22, 1.55], [.80, -1.2], [.80, 1.2], [1.42, -.5], [1.42, .5]]) P.push(cil(.022, .02, .03, y, z, GRIGIO, 'x', .022, 6))
  const B = []; for (const z of [-1.15, 1.15]) { B.push(box(2.3, .10, .14, -.25, -.02, z, GRIGIO), box(.12, 1.1, .12, -1.2, -.5, z, GRIGIO), box(.12, 1.1, .12, .7, -.5, z, GRIGIO), box(.10, .44, .16, 0, .22, z, GRIGIO), box(.62, .06, .08, -.27, .20, z, GRIGIO, .72)) } B.push(box(.10, .10, 2.4, -1.3, .0, 0, GRIGIO), box(.10, .10, 2.4, .82, .0, 0, GRIGIO), cil(.028, 3.3, 0, CERNIERA, 0, NERO, 'z'), box(.42, .26, .5, -.55, .15, 0, NERO), cil(.035, .55, -.30, .30, 0, BIANCO, 'x'), box(.06, .22, 2.6, .86, .10, 0, MINIO)); return [mergeGeometries(B), mergeGeometries(P)]
}
function geoDrone() {
  const L = [tinta(new T.CapsuleGeometry(.20, .52, 6, 16).rotateZ(Math.PI / 2).scale(1, .62, 1), NERO), box(.40, .05, .24, -.02, .135, 0, MINIO), box(.30, .12, .20, 0, -.16, 0, GRIGIO), tinta(new T.SphereGeometry(.09, 16, 12).translate(.30, -.15, 0), GRIGIO), cil(.05, .04, .375, -.15, 0, NERO, 'x')], E = []
  for (const [x, z] of [[.72, .72], [.72, -.72], [-.72, .72], [-.72, -.72]]) { const a = Math.atan2(-z, x); L.push(tinta(new T.CylinderGeometry(.026, .034, .82, 10).rotateZ(-Math.PI / 2).translate(.55, .02, 0).rotateY(a), NERO), cil(.06, .12, x, .06, z, GRIGIO), cil(.066, .03, x, .0, z, MINIO)); E.push([x, .135, z]) } for (const s of [-1, 1]) L.push(tinta(new T.CylinderGeometry(.014, .014, .5, 8).rotateZ(Math.PI / 2).translate(0, -.36, s * .30), NERO), ...[-.16, .16].map(x => tinta(new T.CylinderGeometry(.012, .012, .26, 8).rotateX(s * -.5).translate(x, -.25, s * .24), NERO))); return [mergeGeometries(L), E]
}
const geoFusto = () => { const p = [[0, 0], [.27, 0], [.29, .015], [.29, .28], [.302, .295], [.29, .31], [.29, .58], [.302, .595], [.29, .61], [.29, .87], [.285, .885], [.27, .87], [0, .865]].map(q => new T.Vector2(...q)), g = tinta(new T.LatheGeometry(p, 24), MINIO), f = tinta(new T.CylinderGeometry(.2925, .2925, .10, 24, 1, true).translate(0, .45, 0), BIANCO); return mergeGeometries([g, f, cil(.03, .02, .15, .875, 0, GRIGIO)]) }

export class Bersagli {
  /** opz: quanti ne vuole per tipo (drone, sagoma, fusti), lontani per chi tira ad arco. */
  constructor(leggero, opz = {}) {
    this.o = new T.Group(); this.L = []; this.attivi = true; this.voglio = leggero ? { sagoma: 3, drone: 2, fusti: 2 } : { sagoma: 5, drone: 3, fusti: 3 }; for (const k in this.voglio) if (k in opz) this.voglio[k] = leggero ? Math.ceil(opz[k] * .6) : opz[k]; this.stormo = this.voglio.drone > 4; this.lontani = !!opz.lontani; this.m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: .25 }); this.m.onBeforeCompile = conFoschia; this.mr = new T.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }); this.ml = new T.MeshBasicMaterial({ color: new T.Color(6, .5, .2) }); this.mf = new T.MeshStandardMaterial({ color: 0x070707, roughness: .9 })
    ;[this.gb, this.gp] = geoSagoma(); [this.gd, this.eliche] = geoDrone(); this.gf = geoFusto(); this.gr = new T.CircleGeometry(.47, 28).rotateX(-Math.PI / 2); this.gl = new T.SphereGeometry(.035, 8, 6); this.gh = new T.CircleGeometry(1, 12).rotateY(Math.PI / 2); this.tempo = 0
  }
  /** Cerca un posto davanti al veicolo, libero, quasi piano e visibile dalla torretta. */
  posto(tipo, T_, vicini, occhio, rotta) {
    const a = rotta + caso(tipo === 'drone' ? 1.5 : 1.15), d = this.lontani && tipo !== 'drone' ? 260 + Math.random() * 640 : tipo === 'fusti' ? 70 + Math.random() * 170 : tipo === 'drone' ? 90 + Math.random() * (this.stormo ? 260 : 130) : 110 + Math.random() * 230, x = occhio[0] + Math.cos(a) * d, z = occhio[2] - Math.sin(a) * d, y = T_.altezza(x, z)
    if (tipo === 'drone') return [x, y + 16 + Math.random() * (this.stormo ? 85 : 18), z]; if (T_.normale(x, z, 2)[1] < .93 || T_.vicinaStrada(x, z) < 12 || T_.vicinaPista(x, z) < 9 || this.L.some(b => Math.hypot(b.p[0] - x, b.p[2] - z) < 26)) return null; if (vicini(x, z, 4).length) return null; if (this.lontani) return [x, y, z]
    if (incontro(T_, vicini, occhio, [x, y + 1.3, z]) || incontro(T_, null, occhio, [x, y + .5, z])) return null; return this.coperto(vicini, occhio, [x, y, z], d) ? null : [x, y, z]
  }
  /** Le chiome non fermano i colpi ma nascondono: tra la torretta e il bersaglio non ce ne devono essere. */
  coperto(vicini, a, b, d) { const ux = (b[0] - a[0]) / d, uz = (b[2] - a[2]) / d; for (let s = 6; s < d; s += 24) for (const o of vicini(a[0] + ux * s, a[2] + uz * s, 16)) if (o.tipo < 2) { const dx = o.x - a[0], dz = o.z - a[2], t = dx * ux + dz * uz; if (t > 3 && t < d + 4 && Math.abs(dx * uz - dz * ux) < o.r * (o.tipo ? 9 : 9.5) + 1.6) return true } return false }
  nasce(tipo, p, T_, occhio) {
    const g = new T.Group(), b = { tipo, p, g, nata: 0 }; g.position.set(...p); this.o.add(g); const mesh = (geo, m = this.m, dove = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; dove.add(o); return o }
    if (tipo === 'sagoma') { b.giro = Math.atan2(-(occhio[2] - p[2]), occhio[0] - p[0]) + caso(.25); g.rotation.y = b.giro; g.position.y += .06; p[1] += .06; mesh(this.gb); b.piastra = new T.Group(); b.piastra.position.y = CERNIERA; g.add(b.piastra); mesh(this.gp, this.m, b.piastra); b.fori = new T.InstancedMesh(this.gh, this.mf, 26); b.fori.count = 0; b.fori.frustumCulled = false; b.piastra.add(b.fori); b.nf = 0; b.vita = 70; b.a = 1.45; b.w = 0; b.stato = 'sale'; b.centro = [p[0], p[1] + 1.1, p[2]] }
    if (tipo === 'drone') { mesh(this.gd); b.rot = this.eliche.map(e => { const o = mesh(this.gr, this.mr); o.castShadow = false; o.position.set(...e); return o }); for (const s of [-1, 1]) { const l = mesh(this.gl, this.ml); l.castShadow = false; l.position.set(-.36, .06, s * .10) } b.vita = 14; b.v = [0, 0, 0]; b.casa = [...p]; b.fase = Math.random() * 99; b.passo = (this.stormo ? .26 : .16) + Math.random() * .16; b.largo = (this.stormo ? 30 : 18) + Math.random() * 26; b.centro = b.p }
    if (tipo === 'fusti') { const n = 4 + (Math.random() * 3 | 0), D = [[0, 0, 0], [.64, 0, .05], [.30, 0, .58], [.94, 0, .62], [.32, .885, .22], [1.25, 0, .08]]; b.pezzi = D.slice(0, n).map(([x, y, z]) => { const o = mesh(this.gf), X = p[0] + x, Z = p[2] + z; o.position.set(x, y + T_.altezza(X, Z) - p[1] - .03, z); o.rotation.y = Math.random() * 6; return o }); b.vita = 16; b.centro = [p[0] + .5, p[1] + .7, p[2] + .3] }
    this.L.push(b); return b
  }
  /** Primo bersaglio lungo il segmento, oppure null. */
  tocca(a, b, spoletta = 0) {
    let m = null; for (const k of this.L) { if (k.morto) continue; const lim = k.tipo === 'sagoma' ? 3.2 : 2.4, [t, d] = vicinanza(a, b, k.centro); if (d > lim + spoletta) continue
      if (k.tipo === 'drone') { if (d < .75) { if (!m || t < m.t) m = { t, chi: k, n: [0, 1, 0] } } else if (spoletta && d < spoletta && t < 1 && (!m || t < m.t)) m = { t, chi: k, vicino: true, n: [0, 1, 0] }; continue }
      if (k.tipo === 'fusti') { if (d < .85 && (!m || t < m.t)) m = { t, chi: k, n: [0, 1, 0] }; continue }
      if (k.a > .5) continue; const c = Math.cos(k.giro), s = Math.sin(k.giro), loc = q => { const x = q[0] - k.p[0], z = q[2] - k.p[2]; return [x * c - z * s, q[1] - k.p[1] - CERNIERA, x * s + z * c] }, A = loc(a), B = loc(b), dx = B[0] - A[0]; if (A[0] * B[0] > 0 || Math.abs(dx) < 1e-6) continue; const u = -A[0] / dx, y = A[1] + (B[1] - A[1]) * u - .06, z = Math.abs(A[2] + (B[2] - A[2]) * u); if (y < 0 || y > 1.54 || z > (y < .92 ? 1.85 : .86)) continue; if (!m || u < m.t) m = { t: u, chi: k, n: [c * Math.sign(A[0]), 0, -s * Math.sign(A[0])], qui: [y + .06, A[2] + (B[2] - A[2]) * u] } }
    return m
  }
  /** Toglie vita; rende vero se il bersaglio cade adesso. */
  ferisci(k, danno, dir, qui, grande) {
    if (k.morto) return false; k.vita -= danno; if (qui && k.fori) { const M = new T.Matrix4().makeScale(1, grande ? .085 : .034, grande ? .085 : .034); M.setPosition(.034, qui[0], qui[1]); k.fori.setMatrixAt(k.nf++ % 26, M); k.fori.count = Math.min(26, k.nf); k.fori.instanceMatrix.needsUpdate = true }
    if (k.tipo === 'sagoma' && k.vita > 0) k.scossa = Math.min(.12, (k.scossa || 0) + danno * .0012); if (k.vita > 0) return false; k.morto = true; k.quando = this.tempo; if (k.tipo === 'sagoma') { k.stato = 'cade'; k.w = 1.2 + danno * .03 } if (k.tipo === 'drone') { k.v = [k.v[0] + dir[0] * 4, k.v[1] + 1, k.v[2] + dir[2] * 4]; k.gira = [caso(7), caso(9), caso(7)] } return true
  }
  togli(k) { this.o.remove(k.g); k.fori?.dispose(); this.L.splice(this.L.indexOf(k), 1) }
  svuota() { while (this.L.length) this.togli(this.L[0]) }
  /** dire(evento, bersaglio) avverte chi fa effetti e suoni. */
  passo(dt, T_, vicini, occhio, rotta, auto, dire) {
    this.tempo += dt; if (!this.attivi) { if (this.L.length) this.svuota(); return }
    this._c = (this._c || 0) + dt; if (this._c > .12) { this._c = 0; for (const t in this.voglio) if (this.L.filter(b => b.tipo === t).length < this.voglio[t]) { for (let i = 0; i < 8; i++) { const p = this.posto(t, T_, vicini, occhio, rotta); if (p) { this.nasce(t, p, T_, occhio); break } } break } }
    for (const k of [...this.L]) {
      k.nata += dt; const lontano = Math.hypot(k.p[0] - auto.p[0], k.p[2] - auto.p[2]); if (lontano > (k.tipo === 'drone' ? 420 : this.lontani ? 1150 : 520)) { this.togli(k); continue }
      if (k.tipo === 'sagoma') {
        if (k.stato === 'cade') { k.w += 9.81 / 1.0 * Math.sin(Math.max(.12, k.a)) * dt; k.a += k.w * dt; if (k.a > 1.45) { k.a = 1.45; if (k.w > 1) dire('piastra', k); k.w = k.w > .8 ? -k.w * .22 : 0; if (!k.w) k.stato = 'giu' } }
        else if (k.stato === 'giu') { if (this.tempo - k.quando > 13 && !k.travolta) k.stato = 'sale' } else if (k.stato === 'sale') { k.w = Math.min(.9, k.w < 0 ? 0 : k.w + dt * 1.2); k.a = Math.max(0, k.a - Math.min(k.w, .15 + k.a * 1.6) * dt); if (k.a <= 0) { k.stato = 'su'; k.w = 0; k.morto = false; k.vita = 70; k.nf = 0; k.fori.count = 0 } }
        k.scossa = (k.scossa || 0) * Math.exp(-dt * 5); k.piastra.rotation.z = k.a + (k.stato === 'su' ? k.scossa * Math.sin(this.tempo * 55) : 0)
        if (!k.travolta && lontano < 3.6 && auto.velocita > 1) { k.travolta = true; k.morto = true; k.stato = 'cade'; k.w = 3; k.quando = this.tempo; dire('travolta', k) }
      } else if (k.tipo === 'fusti') { if (lontano < 3.4 && auto.velocita > 3) { k.morto = true; dire('fusti', k) } if (k.morto) this.togli(k) }
      else if (!k.morto) {
        const t = this.tempo * k.passo + k.fase, X = k.casa[0] + Math.sin(t) * k.largo, Z = k.casa[2] + Math.sin(t * 1.7 + 1) * k.largo * .8, Y = Math.max(T_.altezza(k.p[0], k.p[2]) + 11, k.casa[1] + Math.sin(t * 2.3) * 5), q = [X, Y, Z]; for (let i = 0; i < 3; i++) { const a = Math.max(-9, Math.min(9, (q[i] - k.p[i]) * 1.6 - k.v[i] * 1.5)); k.v[i] += a * dt; k.p[i] += k.v[i] * dt } const vo = Math.hypot(k.v[0], k.v[2]); if (vo > .5) { const r = Math.atan2(-k.v[2], k.v[0]), d = Math.atan2(Math.sin(r - (k.r || 0)), Math.cos(r - (k.r || 0))); k.r = (k.r || 0) + d * Math.min(1, dt * 1.8) } k.g.position.set(...k.p); k.g.rotation.set(0, k.r || 0, -Math.min(.35, vo * .035), 'YZX'); for (const o of k.rot) o.rotation.y += dt * 40
      } else { k.v[1] -= 9.81 * dt; for (let i = 0; i < 3; i++) { k.v[i] *= 1 - .12 * dt; k.p[i] += k.v[i] * dt } k.g.position.set(...k.p); k.g.rotation.x += k.gira[0] * dt; k.g.rotation.y += k.gira[1] * dt; k.g.rotation.z += k.gira[2] * dt; dire('cade', k, dt); if (k.p[1] < T_.altezza(k.p[0], k.p[2]) + .2) { dire('schianto', k); this.togli(k) } }
    }
  }
  /** Con la camera termica le cose calde diventano chiare. */
  caldo(si) { this.m.emissive.setRGB(si ? 3 : 0, si ? 3 : 0, si ? 3 : 0) }
  chiudi() { this.svuota(); for (const k of ['gb', 'gp', 'gd', 'gf', 'gr', 'gl', 'gh', 'm', 'mr', 'ml', 'mf']) this[k].dispose() }
}
