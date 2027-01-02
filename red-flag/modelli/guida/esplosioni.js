// Effetti del tiro: fumo e fuoco, traccianti, vampa, crateri, bossoli, schegge, alberi che cadono. Tutto generato, nessuna immagine esterna.
import * as T from 'three'; import { conFoschia, uni } from './cielo.js'
const caso = (a = 1) => (Math.random() - .5) * 2 * a, M4 = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion()

/** Quattro sbuffi diversi in una sola trama, con bordi irregolari. */
function sbuffi(L = 128) {
  const d = new Uint8Array(L * L * 16), W = L * 2, h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v) }, n = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h(i, j, s) * (1 - u) + h(i + 1, j, s) * u) * (1 - v) + (h(i, j + 1, s) * (1 - u) + h(i + 1, j + 1, s) * u) * v }
  for (let q = 0; q < 4; q++) for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const x = (i + .5) / L * 2 - 1, y = (j + .5) / L * 2 - 1, r = Math.hypot(x, y); let f = 0, a = .5, p = 3; for (let o = 0; o < 5; o++) { f += a * n(x * p + 9, y * p + 9, q * 5 + o); a *= .5; p *= 2.1 } const e = Math.min(1, Math.max(0, (1 - r * 1.06 + (f - .5) * .95) * 1.5)), bordo = Math.min(1, Math.max(0, (1 - r) * 6)), k = ((j + (q > 1 ? L : 0)) * W + i + (q % 2 ? L : 0)) * 4; d[k] = 255 * Math.min(1, .55 + .7 * f); d[k + 1] = 255 * f; d[k + 2] = 0; d[k + 3] = 255 * e * e * (3 - 2 * e) * bordo }
  const t = new T.DataTexture(d, W, W); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t
}
/** Nuvole orientate verso la telecamera. Fumo e fuoco stanno nella stessa chiamata: il fuoco si somma, il fumo copre. */
export class Fumi {
  constructor(n = 1500) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.s = Array.from({ length: n }, () => ({ vita: 0 })); this.vivi = 0; const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    for (const [k, a, m] of [['iP', this.p, 3], ['iC', this.c, 3], ['iD', this.d, 4]]) g.setAttribute(k, new T.InstancedBufferAttribute(a, m).setUsage(T.DynamicDrawUsage)); g.instanceCount = n; this.trama = sbuffi(); this.u = { uM: { value: this.trama }, uL: { value: new T.Color(1, 1, 1) }, uSole: uni.uSole }
    this.o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      vertexShader: 'attribute vec3 iP, iC; attribute vec4 iD; varying vec2 vU, vQ; varying vec3 vC; varying vec4 vD; varying vec3 vS; uniform vec3 uSole; void main(){ if(iD.z < .003){ gl_Position = vec4(2., 2., 2., 1.); return; } float s = sin(iD.y), c = cos(iD.y); vec2 q = position.xy; vec4 v = modelViewMatrix * vec4(iP, 1.); v.xy += mat2(c, s, -s, c) * q * iD.x; float k = mod(floor(iD.y * 7.3 + 40.), 4.); vU = (q + .5 + vec2(mod(k, 2.), floor(k / 2.))) * .5; vQ = mat2(c, s, -s, c) * q * 2.; vC = iC; vD = iD; vD.z *= smoothstep(.4, 2.4, -v.z); vS = (viewMatrix * vec4(uSole, 0.)).xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 vU, vQ; varying vec3 vC, vS; varying vec4 vD; uniform sampler2D uM; uniform vec3 uL; void main(){ vec4 t = texture2D(uM, vU); float a = t.a * vD.z; if(a < .003) discard; vec3 n = vec3(vQ, sqrt(max(.05, 1. - dot(vQ, vQ)))); float l = .66 + .44 * dot(normalize(n + (t.g - .5) * .8), vS); gl_FragColor = vec4(vC * mix(uL * l * t.r * 1.25, vec3(.6 + t.r), vD.w), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb *= a; gl_FragColor.a = a * (1. - vD.w); }' })); this.o.frustumCulled = false; this.o.renderOrder = 10
  }
  /** o: r raggio, cresce m/s, vita, a opacita', col, fuoco 0-1, freno, sale (m/s2, negativo cade), entra (quota della vita in cui compare). */
  emetti(x, y, z, vx, vy, vz, o) { const k = this.i = (this.i + 1) % this.n, s = this.s[k]; this.p[k * 3] = x; this.p[k * 3 + 1] = y; this.p[k * 3 + 2] = z; s.vx = vx; s.vy = vy; s.vz = vz; s.r = o.r * 2; s.cresce = (o.cresce || 0) * 2; s.vita = s.tutta = o.vita; s.a = o.a; s.col = o.col; s.fuoco = o.fuoco || 0; s.freno = o.freno ?? 1.5; s.sale = o.sale || 0; s.rot = Math.random() * 6.28; s.gira = caso(o.gira ?? .5); s.entra = o.entra ?? .06; s.suolo = o.suolo }
  passo(dt, vento = [0, 0]) {
    const { p, c, d } = this; this.vivi = 0; for (let k = 0; k < this.n; k++) { const s = this.s[k]; if (s.vita <= 0) { d[k * 4 + 2] = 0; continue } s.vita -= dt; this.vivi++; const f = Math.exp(-s.freno * dt), t = Math.max(0, s.vita / s.tutta), q = 1 - f; s.vx = s.vx * f + vento[0] * q * (1 - s.fuoco); s.vz = s.vz * f + vento[1] * q * (1 - s.fuoco); s.vy = s.vy * f + s.sale * dt; s.r += s.cresce * dt * (.35 + .65 * t); s.rot += s.gira * dt * (.3 + t)
      p[k * 3] += s.vx * dt; p[k * 3 + 1] += s.vy * dt; p[k * 3 + 2] += s.vz * dt; if (s.suolo !== undefined && p[k * 3 + 1] < s.suolo + s.r * .12) { p[k * 3 + 1] = s.suolo + s.r * .12; s.vy = Math.abs(s.vy) * .1 } const F = s.fuoco, e = Math.min(1, (1 - t) / s.entra); d[k * 4] = s.r; d[k * 4 + 1] = s.rot; d[k * 4 + 2] = s.a * e * (F ? t * (2 - t) : t < .55 ? t / .55 * (1.55 - .55 * t / .55) / 1 : 1); d[k * 4 + 3] = F
      c[k * 3] = s.col[0] * (F ? .3 + .7 * t : 1); c[k * 3 + 1] = s.col[1] * (F ? .12 + .88 * t * t : 1); c[k * 3 + 2] = s.col[2] * (F ? t * t * t : 1) }
    this.o.visible = this.vivi > 0; if (this.vivi || this._u) for (const k of ['iP', 'iC', 'iD']) this.g.attributes[k].needsUpdate = true; this._u = this.vivi
  }
  chiudi() { this.g.dispose(); this.o.material.dispose(); this.trama.dispose() }
}
/** Segmenti luminosi con larghezza minima in pixel: traccianti e scintille. */
export class Scie {
  constructor(n = 220) {
    this.n = n; this.k = 0; const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new Float32Array(n * 3); this.b = new Float32Array(n * 3); this.c = new Float32Array(n * 4); for (const [k, v, m] of [['iA', this.a, 3], ['iB', this.b, 3], ['iC', this.c, 4]]) g.setAttribute(k, new T.InstancedBufferAttribute(v, m).setUsage(T.DynamicDrawUsage)); this.u = { uPix: { value: .001 } }
    this.o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: this.u, side: T.DoubleSide, vertexShader: 'attribute vec3 iA, iB; attribute vec4 iC; uniform float uPix; varying vec2 vU; varying vec3 vC; void main(){ vec3 a = (modelViewMatrix * vec4(iA, 1.)).xyz, b = (modelViewMatrix * vec4(iB, 1.)).xyz; if(a.z > -.2 && b.z < -.2) a = mix(a, b, (a.z + .2) / (a.z - b.z)); else if(b.z > -.2 && a.z < -.2) b = mix(b, a, (b.z + .2) / (b.z - a.z)); vec3 p = mix(a, b, position.x), d = normalize(b - a + 1e-5), s = cross(d, normalize(p)); s /= max(length(s), .02); float w = max(iC.w, uPix * -p.z * 1.4); vU = vec2(position.x, position.y); vC = iC.rgb * min(1., iC.w / w * 1.6 + .35); gl_Position = projectionMatrix * vec4(p + s * position.y * w + d * (position.x - .5) * w, 1.); }', fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float k = exp(-vU.y * vU.y * 3.2) * smoothstep(0., .9, vU.x) * (1. - smoothstep(.97, 1., vU.x) * .5); gl_FragColor = vec4(vC * k, 1.);\n#include <colorspace_fragment>\n }' })); this.o.frustumCulled = false; this.o.renderOrder = 11; this.f = []
  }
  inizia() { this.k = 0 }
  segna(a, b, col, w) { if (this.k >= this.n) return; const k = this.k++; this.a.set(a, k * 3); this.b.set(b, k * 3); this.c.set([...col, w], k * 4) }
  /** Scintille: vivono poco e cadono. */
  sprizza(p, n, quante, forza, col = [3, 1.5, .4]) { for (let i = 0; i < quante && this.f.length < 130; i++) { const v = [n[0] * forza * Math.random() + caso(forza * .6), n[1] * forza * Math.random() + Math.random() * forza * .5, n[2] * forza * Math.random() + caso(forza * .6)]; this.f.push({ p: [...p], v, vita: .15 + Math.random() * .5, col }) } }
  finisci(dt, pix) { for (const s of this.f) { const a = s.p.slice(); s.vita -= dt; s.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; const l = Math.min(1, s.vita * 5); this.segna(a.map((x, i) => x - s.v[i] * .012), s.p, s.col.map(c => c * l), .008) } this.f = this.f.filter(s => s.vita > 0); this.g.instanceCount = this.k; this.o.visible = this.k > 0; this.u.uPix.value = pix; if (this.k) for (const k of ['iA', 'iB', 'iC']) this.g.attributes[k].needsUpdate = true }
  chiudi() { this.g.dispose(); this.o.material.dispose() }
}
/** Pezzi solidi che volano, rimbalzano e si fermano: bossoli, schegge di roccia, rottami. */
export class Rottami {
  constructor(geo, mat, n, o = {}) { this.o = new T.InstancedMesh(geo, mat, n); this.o.instanceMatrix.setUsage(T.DynamicDrawUsage); this.o.frustumCulled = false; this.o.castShadow = o.ombra ?? true; this.o.receiveShadow = true; this.n = n; this.i = 0; this.q = Array.from({ length: n }, () => null); this.cfg = { rimbalzo: .35, raggio: .02, ...o }; M4.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.o.setMatrixAt(i, M4); if (o.colori) for (let i = 0; i < n; i++) this.o.setColorAt(i, new T.Color(1, 1, 1)); this.vivi = 0 }
  lancia(p, v, scala = 1, vita = 12, giri = 14, colore) { const k = this.i = (this.i + 1) % this.n; this.q[k] = { p: [...p], v: [...v], s: scala, vita, r: new T.Quaternion().setFromEuler(new T.Euler(caso(3), caso(3), caso(3))), a: new T.Vector3(caso(), caso(), caso()).normalize(), w: giri * (.4 + Math.random()), fermo: false }; if (colore) { this.o.setColorAt(k, colore); this.o.instanceColor.needsUpdate = true } return this.q[k] }
  passo(dt, T_, tocco) {
    let v = 0; for (let k = 0; k < this.n; k++) { const s = this.q[k]; if (!s) continue; s.vita -= dt; if (s.vita <= 0) { this.q[k] = null; M4.makeScale(0, 0, 0); this.o.setMatrixAt(k, M4); v++; continue } if (s.fermo && s.vita > 1) continue; v++
      if (!s.fermo) { s.v[1] -= 9.81 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; s.r.premultiply(Q.setFromAxisAngle(s.a, s.w * dt)); const h = T_.altezza(s.p[0], s.p[2]) + this.cfg.raggio * s.s; if (s.p[1] < h && s.v[1] < 0) { s.p[1] = h; const n = T_.normale(s.p[0], s.p[2]), b = this.cfg.rimbalzo, vn = s.v[0] * n[0] + s.v[1] * n[1] + s.v[2] * n[2]; if (vn < 0) for (let i = 0; i < 3; i++) s.v[i] = (s.v[i] - vn * n[i]) * .55 - vn * n[i] * b; s.w *= .55; if (vn < -1.2) tocco?.(s, -vn); if (Math.hypot(...s.v) < .35) s.fermo = true } }
      const e = s.s * Math.min(1, s.vita); M4.compose(V.set(...s.p), s.r, new T.Vector3(e, e, e)); this.o.setMatrixAt(k, M4) }
    if (v) this.o.instanceMatrix.needsUpdate = true
  }
  chiudi() { this.o.dispose() }
}
/** Segni bruciati a terra, uno per colpo. */
export class Crateri {
  constructor(n = 90) {
    const L = 64, d = new Uint8Array(L * L * 4); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const x = (i + .5) / L * 2 - 1, y = (j + .5) / L * 2 - 1, r = Math.hypot(x, y), a = Math.atan2(y, x), b = .62 + .16 * Math.sin(a * 5 + 1) + .11 * Math.sin(a * 11) + .08 * Math.sin(a * 23 + 2), k = Math.max(0, Math.min(1, (b - r) / .34 + .35)) * (r < .97 ? 1 : 0), o = (j * L + i) * 4, c = r < .30 ? 26 : 12; d[o] = c * 1.15; d[o + 1] = c; d[o + 2] = c * .9; d[o + 3] = 225 * k * k }
    this.im = new T.DataTexture(d, L, L); this.im.magFilter = T.LinearFilter; this.im.minFilter = T.LinearMipmapLinearFilter; this.im.generateMipmaps = true; this.im.needsUpdate = true; this.g = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.m = new T.MeshStandardMaterial({ map: this.im, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); this.m.onBeforeCompile = conFoschia; this.o = new T.InstancedMesh(this.g, this.m, n); this.o.frustumCulled = false; this.o.receiveShadow = true; this.o.renderOrder = 2; this.n = n; this.i = 0; M4.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.o.setMatrixAt(i, M4)
  }
  segna(p, n, r) { this.i = (this.i + 1) % this.n; M4.compose(V.set(p[0] + n[0] * .04, p[1] + n[1] * .04, p[2] + n[2] * .04), Q.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...n)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.random() * 6.28)), new T.Vector3(r, 1, r)); this.o.setMatrixAt(this.i, M4); this.o.instanceMatrix.needsUpdate = true }
  chiudi() { this.g.dispose(); this.m.dispose(); this.im.dispose(); this.o.dispose() }
}
/** Vampa alla bocca: stella frontale, lingua in avanti e due sfoghi laterali del freno di bocca. */
export class Vampa {
  constructor(scala = 1) {
    this.o = new T.Group(); this.t = 0; this.u = { uF: { value: 0 }, uS: { value: 0 } }; const m = this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float uF, uS; void main(){ vec2 q = vU * 2. - 1.; float r = length(q), a = atan(q.y, q.x); float s = .55 + .25 * sin(a * 5. + uS) + .20 * sin(a * 9. - uS * 2.3); float k = pow(max(0., 1. - r / max(.15, s)), 1.7) + exp(-r * r * 26.); k *= smoothstep(1., .8, r); gl_FragColor = vec4(mix(vec3(2.4, .75, .16), vec3(3.4, 2.7, 1.7), smoothstep(.12, .75, k)) * k * uF, 1.);\n#include <colorspace_fragment>\n }' })
    this.g = new T.PlaneGeometry(1, 1); const metti = (sx, sy, x, z, ry, rx = 0) => { const p = new T.Mesh(this.g, m); p.scale.set(sx * scala, sy * scala, 1); p.position.set(x * scala, 0, z * scala); p.rotation.set(rx, ry, 0); p.renderOrder = 12; p.frustumCulled = false; this.o.add(p); return p }
    this.stella = metti(1.5, 1.5, .1, 0, Math.PI / 2); metti(2.6, .75, .85, 0, 0); metti(2.6, .75, .85, 0, 0, Math.PI / 2); if (scala > .6) for (const s of [-1, 1]) { metti(1.3, .6, -.12, s * .5, -s * 1.25); metti(1.3, .6, -.12, s * .5, -s * 1.25, Math.PI / 2) } this.o.visible = false
  }
  accendi() { this.t = 1; this.u.uS.value = Math.random() * 50; this.o.rotation.x = Math.random() * 6.28; this.o.scale.setScalar(.8 + Math.random() * .45) }
  passo(dt) { this.o.visible = this.t > .02; this.u.uF.value = this.t; this.t *= Math.exp(-dt * 34) }
  chiudi() { this.g.dispose(); this.m.dispose() }
}
/** Alberi abbattuti: cadono dal punto colpito, rimbalzano sul terreno e restano a terra. */
export class Cadute {
  constructor() { this.o = new T.Group(); this.L = []; this.gc = new T.CylinderGeometry(1, 1.12, 1, 9); this.gt = new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2); this.mc = new T.MeshStandardMaterial({ color: new T.Color(.14, .09, .06), roughness: .95 }); this.ml = new T.MeshStandardMaterial({ color: new T.Color(.55, .40, .24), roughness: .9 }); for (const m of [this.mc, this.ml]) m.onBeforeCompile = conFoschia }
  /** a viene da Mondo.abbatti, dir e' la spinta del colpo. */
  abbatti(a, s, dir, T_, fine) {
    const g = new T.Group(), taglio = Math.min(1.1, .5 + .15 * s.h / 8), P = new T.Vector3(s.x, s.y + taglio, s.z), im = new T.InstancedBufferAttribute(new Float32Array(16), 16), ic = new T.InstancedBufferAttribute(new Float32Array(a.colore), 3); a.m4.toArray(im.array); im.array[12] = 0; im.array[13] = -taglio; im.array[14] = 0; const libera = []; for (const [geo, mat] of a.parti) { const o = new T.InstancedMesh(geo, mat, 0); o.instanceMatrix = im; o.instanceColor = ic; o.count = 1; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); libera.push(o) } g.position.copy(P); this.o.add(g)
    const c = new T.Mesh(this.gc, this.mc), t = new T.Mesh(this.gt, this.ml), r = s.r * .72; c.scale.set(r, taglio + .5, r); c.position.set(s.x, s.y + (taglio - .5) / 2, s.z); t.scale.setScalar(r * .98); t.position.set(s.x, s.y + taglio + .003, s.z); c.castShadow = c.receiveShadow = true; this.o.add(c, t)
    // cade verso dove spinge il colpo, e si ferma quando la cima tocca terra
    const l = Math.hypot(dir[0], dir[2]) || 1, d = [dir[0] / l, dir[2] / l], H = s.h, giu = T_.altezza(s.x + d[0] * H * .8, s.z + d[1] * H * .8) - (s.y + taglio), max = Math.PI / 2 - Math.atan2(giu + .35, H * .8); this.L.push({ g, c, t, libera, d, H, max: Math.min(2.2, Math.max(1.1, max)), a: .02, w: .28, asse: new T.Vector3(d[1], 0, -d[0]), giu: false, fine, s, taglio })
    if (this.L.length > 40) this.togli(this.L.shift())
  }
  passo(dt) { for (const k of this.L) { if (k.fermo) continue; k.w += (1.5 * 9.81 / k.H * Math.sin(k.a) - k.w * .10) * dt; k.a += k.w * dt; if (k.a > k.max) { k.a = k.max; if (!k.giu) { k.giu = true; k.fine?.(k) } k.w = k.w > .22 ? -k.w * .20 : 0; if (!k.w) k.fermo = true } k.g.quaternion.setFromAxisAngle(k.asse, k.a) } }
  togli(k) { this.o.remove(k.g, k.c, k.t); k.libera.forEach(o => o.dispose()); k.addio?.() }
  chiudi() { this.L.forEach(k => this.togli(k)); this.L = []; this.gc.dispose(); this.gt.dispose(); this.mc.dispose(); this.ml.dispose() }
}

/** Regia degli effetti: chi spara chiede "impatto", "esplosione", "fumogeno" e qui si decide cosa si vede. */
export class Effetti {
  constructor(B, polvere, leggero) {
    this.B = B; this.polvere = polvere; this.k = leggero ? .5 : 1; this.o = new T.Group(); this.fumi = new Fumi(leggero ? 520 : 1700); this.scie = new Scie(); this.crateri = new Crateri(leggero ? 40 : 110); this.cadute = new Cadute(); this.vento = [.9 + Math.random(), caso(1.2)]
    const ot = new T.MeshStandardMaterial({ color: new T.Color(.72, .50, .20), metalness: 1, roughness: .28 }), gb = L => new T.LatheGeometry([[0, 0], [.0215, 0], [.0215, .006], [.019, .009], [.0215, .013], [.0205, .125], [.016, .140], [.016, .172], [.014, .172], [.014, .03], [0, .03]].map(([r, y]) => new T.Vector2(r * L, (y - .086) * L)), 14).rotateZ(Math.PI / 2); this.bossoli = new Rottami(gb(1), ot, 60, { rimbalzo: .42, raggio: .02 }); this.bossolini = new Rottami(gb(.42), ot, 90, { rimbalzo: .45, raggio: .009, ombra: false })
    const me = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: .3 }); me.onBeforeCompile = conFoschia; this.lamiere = new Rottami(new T.BoxGeometry(.34, .03, .22).toNonIndexed(), me, 90, { rimbalzo: .25, raggio: .1, colori: true }); this.mat = [ot, me]; this.o.add(this.fumi.o, this.scie.o, this.crateri.o, this.cadute.o, this.bossoli.o, this.bossolini.o, this.lamiere.o)
    this.luce = new T.PointLight(0xffa04a, 0, 60, 1.7); this.o.add(this.luce); const p = B.polvere, n = Math.max(...p); this.terra = p.map(v => v * .8 + .02); this.scura = p.map(v => v / n * .20 + .015)
  }
  /** Schegge della roccia di questo mondo, dallo stesso sasso della natura. */
  rocce(parte) { this.sassi = new Rottami(parte[0], parte[1], 110, { rimbalzo: .3, raggio: .5 }); this.o.add(this.sassi.o) }
  passo(dt, T_, pix, tocco) { this.fumi.passo(dt, this.vento); this.scie.finisci(dt, pix); this.cadute.passo(dt); this.bossoli.passo(dt, T_, (s, v) => tocco?.(s, v, 1)); this.bossolini.passo(dt, T_, (s, v) => tocco?.(s, v, .4)); this.lamiere.passo(dt, T_); this.sassi?.passo(dt, T_); this.luce.intensity *= Math.exp(-dt * 11) }
  lampo(p, k) { this.luce.position.set(p[0], p[1] + .8, p[2]); this.luce.intensity = Math.max(this.luce.intensity, k) }
  /** Colpo a segno. n normale, che cosa: terra, acqua, pietra, legno, acciaio. forza 0 per la mitragliatrice, 1 per il cannone. */
  impatto(p, n, cosa, forza, suolo) {
    const F = this.fumi, w = Math.random, [x, y, z] = p, N = Math.ceil((forza ? 9 : 2) * this.k), dur = cosa === 'pietra' || cosa === 'acciaio', col = cosa === 'legno' ? [.30, .22, .14] : cosa === 'pietra' ? [.42, .40, .37] : cosa === 'acciaio' ? [.30, .30, .30] : this.terra
    for (let i = 0; i < N; i++) { const v = forza ? 2 + w() * 6 : .8 + w() * 1.6; F.emetti(x + n[0] * .1, y + n[1] * .1, z + n[2] * .1, n[0] * v + caso(1.6 * (forza + .4)), n[1] * v + w() * 1.5, n[2] * v + caso(1.6 * (forza + .4)), { r: forza ? .35 + w() * .4 : .14 + w() * .12, cresce: forza ? 1.0 : .5, vita: (forza ? 1.3 : .6) + w() * 1.1, a: dur ? .4 : .55, col, freno: 2.2, sale: .1, suolo }) }
    if (dur) this.scie.sprizza(p, n, forza ? 16 : 5, forza ? 11 : 6)
    if (forza) { for (let i = 0; i < 5; i++) F.emetti(x + caso(.25), y + .2 + w() * .4, z + caso(.25), n[0] * 3 + caso(3), n[1] * 3 + w() * 3, n[2] * 3 + caso(3), { r: .5 + w() * .5, cresce: 3, vita: .10 + w() * .16, a: .95, col: [3.0, 1.15, .24], fuoco: .8, freno: 5, entra: .01 }); for (let i = 0; i < 5 * this.k; i++) F.emetti(x, y + .3, z, n[0] * 2 + caso(1), 1 + w() * 2, n[2] * 2 + caso(1), { r: .45 + w() * .4, cresce: .8, vita: 1.6 + w() * 1.6, a: .42, col: this.scura, freno: 1.6, sale: .35, suolo }); this.lampo(p, 160) }
    if (cosa === 'terra') { const M = forza ? 16 : 2; for (let i = 0; i < M; i++) { const v = (forza ? 5 : 2.5) * (.4 + w()); this.polvere.soffia(x, y + .1, z, n[0] * v + caso(v * .7), v * (.7 + w() * .6), n[2] * v + caso(v * .7), .02 + w() * w() * (forza ? .09 : .03), .95, .8 + w() * .7, 1) } }
  }
  /** Scoppio grande: drone, fusti di carburante, bersaglio distrutto. */
  esplosione(p, k, suolo, nera = true) {
    const F = this.fumi, w = Math.random, [x, y, z] = p, q = this.k; for (let i = 0; i < 20 * k * q + 5; i++) { const v = 2 + w() * 7 * k; F.emetti(x + caso(.4 * k), y + caso(.3 * k), z + caso(.4 * k), caso(v), w() * v * .9, caso(v), { r: (.5 + w() * .8) * k, cresce: 2.6 * k, vita: .35 + w() * .65, a: .95, col: [2.7, .85 + w() * .55, .16], fuoco: .72, freno: 3.4, sale: 2.5, entra: .02, gira: 2 }) }
    for (let i = 0; i < 22 * k * q; i++) { const v = 1 + w() * 5 * k, g = .034 + w() * .05; F.emetti(x + caso(.5 * k), y + w() * .6 * k, z + caso(.5 * k), caso(v), .5 + w() * v, caso(v), { r: (.6 + w() * .7) * k, cresce: 1.1 * k, vita: 2.2 + w() * 3.6 * k, a: .60, col: nera ? [g * 1.08, g, g * .94] : this.terra, freno: 1.7, sale: .9, suolo, entra: .16 + w() * .22 }) } this.scie.sprizza(p, [0, 1, 0], 24 * q, 15 * k); this.lampo(p, 700 * k)
  }
  /** Rottami di lamiera nei colori dati. */
  spacca(p, v, n, forza, colori) { for (let i = 0; i < n * this.k; i++) this.lamiere.lancia([p[0] + caso(.4), p[1] + caso(.3), p[2] + caso(.4)], [v[0] + caso(forza), v[1] + Math.random() * forza, v[2] + caso(forza)], .4 + Math.random() * .9, 9 + Math.random() * 6, 16, new T.Color(...colori[i % colori.length])) }
  frantuma(s, dir) { const n = Math.min(26, 8 + s.sx * 7) * this.k, r = s.sx; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.random() * r * .7; this.sassi?.lancia([s.x + Math.cos(a) * d, s.y + Math.random() * s.sy * .7, s.z + Math.sin(a) * d], [dir[0] * 4 + caso(5), 2 + Math.random() * 6, dir[2] * 4 + caso(5)], r * (.10 + Math.random() * .24), 40, 9, new T.Color(1, 1, 1)) } }
  chiudi() { for (const k of ['fumi', 'scie', 'crateri', 'cadute', 'sassi', 'lamiere', 'bossoli', 'bossolini']) this[k]?.chiudi(); this.bossoli.o.geometry.dispose(); this.bossolini.o.geometry.dispose(); this.lamiere.o.geometry.dispose(); this.mat.forEach(m => m.dispose()) }
}
